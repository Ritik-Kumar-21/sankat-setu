import { GoogleGenAI, Type, type Part, type Schema } from "@google/genai";
import { z } from "zod";
import { sanitizeFilename, sanitizeUserText, verifyMediaMagicBytes } from "@/lib/api-helpers";
import {
  FollowUpUpdateSchema,
  IncidentCategorySchema,
  RegionCodeSchema,
  ReportLanguageSchema,
  ResourceTagSchema,
  TriageReportSchema,
  type AnalyzeRequestPayload,
  type FollowUpUpdatePayload,
  type RegionCode,
  type ReportLanguage,
  type TriageReport,
} from "@/lib/types";

export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";

export const RESILIENT_FALLBACK_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
] as const;

export const SUPPORTED_GEMINI_MODELS = [
  {
    id: "gemini-3.1-flash-lite",
    label: "Gemini 3.1 Flash Lite",
    note: "Fast verified multimodal default for text, photos, and Hindi/English audio",
  },
  {
    id: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite",
    note: "Lightweight multimodal backup model",
  },
  {
    id: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    note: "High-capacity multimodal triage",
  },
  {
    id: "gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    note: "Balanced reasoning model",
  },
  {
    id: "gemini-4-neon",
    label: "Gemini 4 Neon",
    note: "Frontier multi-step triage reasoning",
  },
] as const;

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const ALLOWED_AUDIO_MIME_TYPES = new Set([
  "audio/webm",
  "audio/wav",
  "audio/x-wav",
  "audio/mp3",
  "audio/mpeg",
  "audio/ogg",
  "audio/opus",
  "audio/mp4",
  "audio/m4a",
  "audio/aac",
]);

const MAX_ATTACHMENTS = 6;
const MAX_TOTAL_BASE64_BYTES = 14 * 1024 * 1024; // ~10.5 MB binary payload limit

const BASE64_PATTERN = /^[A-Za-z0-9+/=\r\n]+$/;
const GEMINI_TIMEOUT_MS = 38_000;
const FALLBACK_ERROR_CODES = new Set(["SERVICE_UNAVAILABLE", "UPSTREAM_TIMEOUT", "RATE_LIMITED"]);

export const AttachmentPayloadSchema = z.object({
  id: z.string().min(1).max(120),
  name: z.string().min(1).max(200).transform(sanitizeFilename),
  modality: z.enum(["image", "audio"]),
  mimeType: z.string().min(3).max(120),
  base64Data: z
    .string()
    .min(8)
    .regex(BASE64_PATTERN, "Attachment data must be valid Base64."),
  sizeBytes: z.number().int().nonnegative().max(12 * 1024 * 1024),
});

export const AnalyzeRequestSchema = z
  .object({
    text: z.string().max(12000).default("").transform(sanitizeUserText),
    locationText: z.string().max(400).default("").transform(sanitizeUserText),
    region: RegionCodeSchema.default("IN"),
    reportLanguage: ReportLanguageSchema.default("bilingual"),
    model: z.string().max(100).optional(),
    attachments: z.array(AttachmentPayloadSchema).max(MAX_ATTACHMENTS).default([]),
  })
  .superRefine((data, ctx) => {
    if (data.text.length === 0 && data.attachments.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "Provide a text description, at least one image/screenshot, or a voice recording.",
      });
    }

    let totalBase64Length = 0;
    for (const [idx, att] of data.attachments.entries()) {
      const normalizedMime = att.mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
      const allowed =
        att.modality === "image" ? ALLOWED_IMAGE_MIME_TYPES : ALLOWED_AUDIO_MIME_TYPES;
      if (!allowed.has(normalizedMime)) {
        ctx.addIssue({
          code: "custom",
          message: `Attachment #${idx + 1} has unsupported ${att.modality} MIME type "${att.mimeType}".`,
        });
      } else if (!verifyMediaMagicBytes(normalizedMime, att.base64Data)) {
        ctx.addIssue({
          code: "custom",
          message: `Attachment #${idx + 1} binary signature does not match "${normalizedMime}".`,
        });
      }
      totalBase64Length += att.base64Data.length;
    }

    if (totalBase64Length > MAX_TOTAL_BASE64_BYTES) {
      ctx.addIssue({
        code: "custom",
        message: "Combined media attachments exceed the 10 MB request limit.",
      });
    }
  });

export const FollowUpRequestSchema = z.object({
  report: TriageReportSchema,
  updateText: z.string().transform(sanitizeUserText).pipe(z.string().min(2).max(4000)),
  reportLanguage: ReportLanguageSchema.default("bilingual"),
  model: z.string().max(100).optional(),
});

export class GeminiServiceError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 500, code = "GEMINI_ERROR") {
    super(message);
    this.name = "GeminiServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function resolveGeminiApiKey(headerValue?: string | null): string | null {
  const fromHeader = headerValue?.trim();
  if (
    fromHeader &&
    fromHeader.length >= 20 &&
    fromHeader.length <= 200 &&
    !/\s/.test(fromHeader)
  ) {
    return fromHeader;
  }
  const fromEnv = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  return fromEnv && fromEnv.length >= 20 && !/\s/.test(fromEnv) ? fromEnv : null;
}

export function resolveGeminiModel(requestedModel?: string | null): string {
  const trimmed = requestedModel?.trim();
  if (trimmed && /^[a-z0-9._/-]{3,80}$/i.test(trimmed)) {
    return trimmed;
  }
  const envModel = process.env.GEMINI_MODEL?.trim();
  return envModel && envModel.length > 0 ? envModel : DEFAULT_GEMINI_MODEL;
}

const ACTION_STEP_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Short imperative action title." },
    detail: { type: Type.STRING, description: "Concrete, practical instruction." },
    rationale: { type: Type.STRING, description: "Life-safety reason for this step." },
  },
  required: ["title", "detail", "rationale"],
};

const TRIAGE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    incidentTitle: { type: Type.STRING, description: "Clear factual incident title in English." },
    incidentTitleHi: {
      type: Type.STRING,
      description: "Devanagari Hindi incident title when reportLanguage is hi or bilingual.",
    },
    detectedLanguages: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: "Languages/scripts detected across text, audio, and screenshots.",
    },
    category: {
      type: Type.STRING,
      format: "enum",
      enum: [...IncidentCategorySchema.options],
    },
    secondaryCategories: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
        format: "enum",
        enum: [...IncidentCategorySchema.options],
      },
    },
    urgency: {
      type: Type.STRING,
      format: "enum",
      enum: ["CRITICAL", "HIGH", "MODERATE", "LOW"],
    },
    urgencyRationale: {
      type: Type.STRING,
      description: "Why this urgency classification applies based strictly on observed input.",
    },
    timeSensitivity: {
      type: Type.STRING,
      description: "Action window such as 'Immediate (0-15 minutes)'.",
    },
    executiveSummary: {
      type: Type.STRING,
      description: "Concise factual summary distinguishing observed evidence from missing info.",
    },
    executiveSummaryHi: {
      type: Type.STRING,
      description: "Natural Devanagari Hindi executive summary when reportLanguage is hi or bilingual.",
    },
    locationSummary: {
      type: Type.OBJECT,
      properties: {
        providedLocation: { type: Type.STRING, nullable: true },
        extractedLandmarks: { type: Type.ARRAY, items: { type: Type.STRING } },
        needsAddressVerification: { type: Type.BOOLEAN },
      },
      required: ["providedLocation", "extractedLandmarks", "needsAddressVerification"],
    },
    audioTranscripts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          attachmentIndex: { type: Type.INTEGER },
          detectedLanguage: { type: Type.STRING },
          originalTranscript: { type: Type.STRING },
          translatedText: { type: Type.STRING },
          clarityNote: { type: Type.STRING },
        },
        required: [
          "attachmentIndex",
          "detectedLanguage",
          "originalTranscript",
          "translatedText",
          "clarityNote",
        ],
      },
    },
    visualObservations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          attachmentIndex: { type: Type.INTEGER },
          summary: { type: Type.STRING },
          observableIndicators: { type: Type.ARRAY, items: { type: Type.STRING } },
          cannotConfirmFromImage: { type: Type.STRING },
        },
        required: [
          "attachmentIndex",
          "summary",
          "observableIndicators",
          "cannotConfirmFromImage",
        ],
      },
    },
    confirmedFacts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          source: { type: Type.STRING, format: "enum", enum: ["text", "image", "audio"] },
          statement: { type: Type.STRING },
          exactEvidence: { type: Type.STRING },
        },
        required: ["source", "statement", "exactEvidence"],
      },
    },
    aiInferredRisks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          risk: { type: Type.STRING },
          severity: {
            type: Type.STRING,
            format: "enum",
            enum: ["CRITICAL", "HIGH", "MODERATE", "LOW"],
          },
          confidence: { type: Type.STRING, format: "enum", enum: ["high", "medium", "low"] },
          reasoning: { type: Type.STRING },
          verificationQuestion: { type: Type.STRING },
        },
        required: ["risk", "severity", "confidence", "reasoning", "verificationQuestion"],
      },
    },
    informationGaps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    actionPlan: {
      type: Type.OBJECT,
      properties: {
        immediate: { type: Type.ARRAY, items: ACTION_STEP_SCHEMA },
        coordination: { type: Type.ARRAY, items: ACTION_STEP_SCHEMA },
        doNotDo: { type: Type.ARRAY, items: ACTION_STEP_SCHEMA },
      },
      required: ["immediate", "coordination", "doNotDo"],
    },
    recommendedResourceTags: {
      type: Type.ARRAY,
      items: {
        type: Type.STRING,
        format: "enum",
        enum: [...ResourceTagSchema.options],
      },
    },
    authorityRolesToContact: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    dispatcherCallScript: {
      type: Type.OBJECT,
      properties: {
        english: { type: Type.STRING },
        hindi: { type: Type.STRING },
      },
      required: ["english", "hindi"],
    },
    limitationsNotice: { type: Type.STRING },
  },
  required: [
    "incidentTitle",
    "detectedLanguages",
    "category",
    "secondaryCategories",
    "urgency",
    "urgencyRationale",
    "timeSensitivity",
    "executiveSummary",
    "locationSummary",
    "audioTranscripts",
    "visualObservations",
    "confirmedFacts",
    "aiInferredRisks",
    "informationGaps",
    "actionPlan",
    "recommendedResourceTags",
    "authorityRolesToContact",
    "dispatcherCallScript",
    "limitationsNotice",
  ],
};

const FOLLOWUP_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    updatedSituationSummary: { type: Type.STRING },
    urgencyChangedTo: {
      type: Type.STRING,
      format: "enum",
      enum: ["CRITICAL", "HIGH", "MODERATE", "LOW"],
      nullable: true,
    },
    newImmediateSteps: { type: Type.ARRAY, items: ACTION_STEP_SCHEMA },
    updatedCallScript: {
      type: Type.OBJECT,
      properties: {
        english: { type: Type.STRING },
        hindi: { type: Type.STRING },
      },
      required: ["english", "hindi"],
    },
    clarificationAnswer: { type: Type.STRING },
    stillUnverified: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    "updatedSituationSummary",
    "urgencyChangedTo",
    "newImmediateSteps",
    "updatedCallScript",
    "clarificationAnswer",
    "stillUnverified",
  ],
};

function buildTriageSystemInstruction(region: RegionCode, reportLanguage: ReportLanguage): string {
  const languageDirective =
    reportLanguage === "hi"
      ? "Write primary narrative fields (executiveSummary, actionPlan, urgencyRationale, informationGaps) in clear Devanagari Hindi, while keeping incidentTitle concise and providing both English and Hindi dispatcherCallScript."
      : reportLanguage === "bilingual"
        ? "Write primary narrative fields clearly in English AND populate incidentTitleHi and executiveSummaryHi in natural Devanagari Hindi. Always provide dispatcherCallScript in both English and Devanagari Hindi."
        : "Write primary narrative fields in clear English and always provide dispatcherCallScript in both English and Devanagari Hindi.";

  return [
    "You are SankatSetu, a life-safety multimodal emergency triage analyst.",
    `Target regional directory context: ${region}.`,
    languageDirective,
    "CRITICAL ACCURACY & ANTI-FABRICATION RULES:",
    "1. NEVER invent, guess, or output unverified local phone numbers, NGO mobile numbers, hospital street addresses, or shelter addresses.",
    "2. Express resource needs ONLY via recommendedResourceTags and authorityRolesToContact; verified phone numbers are matched deterministically from a separate curated database.",
    "3. Strictly separate what was directly observed from submitted text/images/audio (confirmedFacts) vs. what you infer as plausible hazards (aiInferredRisks). Every inferred risk must include a verificationQuestion.",
    "4. If location is incomplete, set locationSummary.needsAddressVerification = true and add exact missing location details to informationGaps.",
    "5. Understand English, Devanagari Hindi, and Hinglish (Romanized Hindi) equally well across text, screenshots (OCR), and voice audio attachments.",
    "6. For audio attachments, produce verbatim transcripts in originalTranscript and faithful English/Hindi translations in translatedText, referencing the exact 0-based attachmentIndex within audio attachments.",
    "7. For image attachments, reference the exact 0-based attachmentIndex within image attachments and always specify cannotConfirmFromImage honestly.",
    "8. Use calm, practical, non-alarmist instructions suited for bystanders and first responders.",
  ].join("\n");
}

export function buildMultimodalParts(payload: AnalyzeRequestPayload): Part[] {
  const parts: Part[] = [];
  const headerLines = [
    `Region selection: ${payload.region}`,
    `Requested brief language: ${payload.reportLanguage}`,
    `User-provided location field: ${payload.locationText.trim() || "(not provided)"}`,
    `User-provided message / report text:\n${payload.text.trim() || "(no typed text — rely on attached media)"}`,
  ];
  parts.push({ text: headerLines.join("\n\n") });

  let imageIndex = 0;
  let audioIndex = 0;

  for (const attachment of payload.attachments) {
    const cleanMime = attachment.mimeType.split(";")[0]?.trim().toLowerCase() || attachment.mimeType;
    if (attachment.modality === "image") {
      parts.push({
        text: `[Image Attachment #${imageIndex}: ${attachment.name} (${cleanMime})]`,
      });
      imageIndex += 1;
    } else {
      parts.push({
        text: `[Audio Attachment #${audioIndex}: ${attachment.name} (${cleanMime})]`,
      });
      audioIndex += 1;
    }
    parts.push({
      inlineData: {
        mimeType: cleanMime,
        data: attachment.base64Data,
      },
    });
  }

  return parts;
}

function redactSecrets(text: string): string {
  return text.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]");
}

function normalizeGeminiError(error: unknown): GeminiServiceError {
  if (error instanceof GeminiServiceError) {
    return error;
  }

  const rawMessage = error instanceof Error ? error.message : String(error);
  const safeMessage = redactSecrets(rawMessage);
  console.error("[SankatSetu Gemini Error]", safeMessage.slice(0, 500));

  const lower = safeMessage.toLowerCase();

  if (lower.includes("api key") || lower.includes("permission_denied") || lower.includes("401") || lower.includes("403")) {
    return new GeminiServiceError(
      "Gemini API authentication failed. Verify that your GEMINI_API_KEY is valid and active.",
      401,
      "INVALID_API_KEY",
    );
  }
  if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("429") || lower.includes("resource_exhausted")) {
    return new GeminiServiceError(
      "Gemini API rate limit or quota reached. Please wait a moment and retry.",
      429,
      "RATE_LIMITED",
    );
  }
  if (lower.includes("not found") || lower.includes("404") || lower.includes("unsupported model")) {
    return new GeminiServiceError(
      "Selected Gemini model is unavailable for this API key. Try switching to another model in settings.",
      400,
      "MODEL_UNAVAILABLE",
    );
  }
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("overloaded")) {
    return new GeminiServiceError(
      "Gemini service is temporarily busy. Please retry in a few seconds.",
      503,
      "SERVICE_UNAVAILABLE",
    );
  }
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return new GeminiServiceError(
      "Gemini analysis timed out. Try compressing media or switching to a faster model.",
      504,
      "UPSTREAM_TIMEOUT",
    );
  }

  return new GeminiServiceError(
    `Unable to complete Gemini analysis: ${safeMessage.slice(0, 180)}`,
    502,
    "UPSTREAM_ERROR",
  );
}

function buildCandidateModelChain(primaryModel: string, allowFallback: boolean): string[] {
  if (!allowFallback) return [primaryModel];
  const chain = [primaryModel, ...RESILIENT_FALLBACK_MODELS];
  return Array.from(new Set(chain));
}

export async function runMultimodalTriage(params: {
  apiKey: string;
  model: string;
  payload: AnalyzeRequestPayload;
  allowFallback?: boolean;
}): Promise<{ report: TriageReport; usedModel: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const candidates = buildCandidateModelChain(params.model, Boolean(params.allowFallback));
  let lastError: GeminiServiceError | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const candidateModel = candidates[i]!;
    try {
      const response = await ai.models.generateContent({
        model: candidateModel,
        contents: [
          {
            role: "user",
            parts: buildMultimodalParts(params.payload),
          },
        ],
        config: {
          systemInstruction: buildTriageSystemInstruction(
            params.payload.region,
            params.payload.reportLanguage,
          ),
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: TRIAGE_RESPONSE_SCHEMA,
          abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new GeminiServiceError("Gemini returned an empty response.", 502, "EMPTY_RESPONSE");
      }

      const parsedJson = JSON.parse(rawText) as unknown;
      return {
        report: TriageReportSchema.parse(parsedJson),
        usedModel: candidateModel,
      };
    } catch (error) {
      const normalized =
        error instanceof z.ZodError || error instanceof SyntaxError
          ? new GeminiServiceError(
              "Gemini returned malformed structured triage output. Retry or switch models.",
              502,
              "SCHEMA_VALIDATION_FAILED",
            )
          : normalizeGeminiError(error);

      lastError = normalized;
      const canRetryNext = i < candidates.length - 1 && FALLBACK_ERROR_CODES.has(normalized.code);
      if (!canRetryNext) {
        throw normalized;
      }
    }
  }

  throw lastError ?? new GeminiServiceError("Unable to complete Gemini analysis.", 502, "UPSTREAM_ERROR");
}

export async function runFollowUpUpdate(params: {
  apiKey: string;
  model: string;
  originalReport: TriageReport;
  updateText: string;
  reportLanguage: ReportLanguage;
  allowFallback?: boolean;
}): Promise<{ update: FollowUpUpdatePayload; usedModel: string }> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const candidates = buildCandidateModelChain(params.model, Boolean(params.allowFallback));
  let lastError: GeminiServiceError | null = null;

  for (let i = 0; i < candidates.length; i++) {
    const candidateModel = candidates[i]!;
    try {
      const response = await ai.models.generateContent({
        model: candidateModel,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: [
                  `Original triage summary: ${params.originalReport.incidentTitle}`,
                  `Current urgency: ${params.originalReport.urgency}`,
                  `Confirmed facts: ${JSON.stringify(params.originalReport.confirmedFacts)}`,
                  `Previous information gaps: ${JSON.stringify(params.originalReport.informationGaps)}`,
                  `Requested response language: ${params.reportLanguage}`,
                  `New field update or responder question:\n${params.updateText}`,
                ].join("\n\n"),
              },
            ],
          },
        ],
        config: {
          systemInstruction:
            "You are SankatSetu's follow-up responder coach. Update the situation calmly based strictly on the original report and the new update. Never invent phone numbers or street addresses. Keep dispatcher scripts concise in both English and Devanagari Hindi.",
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: FOLLOWUP_RESPONSE_SCHEMA,
          abortSignal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        throw new GeminiServiceError("Gemini returned an empty follow-up response.", 502, "EMPTY_RESPONSE");
      }

      const parsedJson = JSON.parse(rawText) as unknown;
      return {
        update: FollowUpUpdateSchema.parse(parsedJson),
        usedModel: candidateModel,
      };
    } catch (error) {
      const normalized =
        error instanceof z.ZodError || error instanceof SyntaxError
          ? new GeminiServiceError(
              "Gemini returned malformed follow-up output.",
              502,
              "SCHEMA_VALIDATION_FAILED",
            )
          : normalizeGeminiError(error);

      lastError = normalized;
      const canRetryNext = i < candidates.length - 1 && FALLBACK_ERROR_CODES.has(normalized.code);
      if (!canRetryNext) {
        throw normalized;
      }
    }
  }

  throw lastError ?? new GeminiServiceError("Unable to complete follow-up update.", 502, "UPSTREAM_ERROR");
}
