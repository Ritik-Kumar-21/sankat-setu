import { Type, type Schema } from "@google/genai";
import { IncidentCategorySchema, ResourceTagSchema } from "@/lib/types";

const ACTION_STEP_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING, description: "Short imperative action title." },
    detail: { type: Type.STRING, description: "Concrete, practical instruction." },
    rationale: { type: Type.STRING, description: "Life-safety reason for this step." },
  },
  required: ["title", "detail", "rationale"],
};

export const TRIAGE_RESPONSE_SCHEMA: Schema = {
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

export const FOLLOWUP_RESPONSE_SCHEMA: Schema = {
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
