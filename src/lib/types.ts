import { z } from "zod";

export const RegionCodeSchema = z.enum(["IN", "US", "GLOBAL"]);
export type RegionCode = z.infer<typeof RegionCodeSchema>;

export const ReportLanguageSchema = z.enum(["en", "hi", "bilingual"]);
export type ReportLanguage = z.infer<typeof ReportLanguageSchema>;

export const UiLocaleSchema = z.enum(["en", "hi"]);
export type UiLocale = z.infer<typeof UiLocaleSchema>;

export const UrgencyLevelSchema = z.enum(["CRITICAL", "HIGH", "MODERATE", "LOW"]);
export type UrgencyLevel = z.infer<typeof UrgencyLevelSchema>;

export const IncidentCategorySchema = z.enum([
  "flood_waterlogging",
  "road_accident",
  "medical_emergency",
  "missing_person",
  "food_shortage",
  "public_safety",
  "fire_hazard",
  "infrastructure_collapse",
  "mental_health_crisis",
  "other",
]);
export type IncidentCategory = z.infer<typeof IncidentCategorySchema>;

export const ResourceTagSchema = z.enum([
  "unified_emergency",
  "disaster_control",
  "flood_rescue",
  "medical_ambulance",
  "child_protection",
  "missing_person",
  "food_relief",
  "women_safety",
  "police_emergency",
  "fire_rescue",
  "highway_accident",
  "senior_support",
  "mental_health",
  "shelter_relief",
]);
export type ResourceTag = z.infer<typeof ResourceTagSchema>;

export const ConfidenceLevelSchema = z.enum(["high", "medium", "low"]);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const ObservedFactSchema = z.object({
  source: z.enum(["text", "image", "audio"]),
  statement: z.string().min(1),
  exactEvidence: z.string().min(1),
});
export type ObservedFact = z.infer<typeof ObservedFactSchema>;

export const InferredRiskSchema = z.object({
  risk: z.string().min(1),
  severity: UrgencyLevelSchema,
  confidence: ConfidenceLevelSchema,
  reasoning: z.string().min(1),
  verificationQuestion: z.string().min(1),
});
export type InferredRisk = z.infer<typeof InferredRiskSchema>;

export const AudioTranscriptSchema = z.object({
  attachmentIndex: z.number().int().min(0),
  detectedLanguage: z.string().min(1),
  originalTranscript: z.string().min(1),
  translatedText: z.string().min(1),
  clarityNote: z.string().min(1),
});
export type AudioTranscript = z.infer<typeof AudioTranscriptSchema>;

export const VisualObservationSchema = z.object({
  attachmentIndex: z.number().int().min(0),
  summary: z.string().min(1),
  observableIndicators: z.array(z.string().min(1)),
  cannotConfirmFromImage: z.string().min(1),
});
export type VisualObservation = z.infer<typeof VisualObservationSchema>;

export const ActionStepSchema = z.object({
  title: z.string().min(1),
  detail: z.string().min(1),
  rationale: z.string().min(1),
});
export type ActionStep = z.infer<typeof ActionStepSchema>;

export const TriageReportSchema = z.object({
  incidentTitle: z.string().min(1),
  incidentTitleHi: z.string().optional(),
  detectedLanguages: z.array(z.string().min(1)).min(1),
  category: IncidentCategorySchema,
  secondaryCategories: z.array(IncidentCategorySchema),
  urgency: UrgencyLevelSchema,
  urgencyRationale: z.string().min(1),
  timeSensitivity: z.string().min(1),
  executiveSummary: z.string().min(1),
  executiveSummaryHi: z.string().optional(),
  locationSummary: z.object({
    providedLocation: z.string().nullable(),
    extractedLandmarks: z.array(z.string()),
    needsAddressVerification: z.boolean(),
  }),
  audioTranscripts: z.array(AudioTranscriptSchema),
  visualObservations: z.array(VisualObservationSchema),
  confirmedFacts: z.array(ObservedFactSchema),
  aiInferredRisks: z.array(InferredRiskSchema),
  informationGaps: z.array(z.string().min(1)),
  actionPlan: z.object({
    immediate: z.array(ActionStepSchema),
    coordination: z.array(ActionStepSchema),
    doNotDo: z.array(ActionStepSchema),
  }),
  recommendedResourceTags: z.array(ResourceTagSchema).min(1),
  authorityRolesToContact: z.array(z.string().min(1)),
  dispatcherCallScript: z.object({
    english: z.string().min(1),
    hindi: z.string().min(1),
  }),
  limitationsNotice: z.string().min(1),
});
export type TriageReport = z.infer<typeof TriageReportSchema>;

export type ResourceType = "statutory_helpline" | "government_portal" | "verified_ngo";

export interface VerifiedResource {
  id: string;
  name: string;
  nameHi: string;
  type: ResourceType;
  region: RegionCode;
  tags: ResourceTag[];
  phone: string | null;
  phoneNote?: string;
  website: string;
  availability: string;
  coverage: string;
  description: string;
  descriptionHi: string;
  verificationSource: string;
  verificationUrl: string;
  lastVerifiedDate: string;
  requiresLocalLookup?: boolean;
}

export interface MatchedResource extends VerifiedResource {
  matchScore: number;
  matchedReasons: ResourceTag[];
}

export interface MediaAttachmentPayload {
  id: string;
  name: string;
  modality: "image" | "audio";
  mimeType: string;
  base64Data: string;
  sizeBytes: number;
}

export interface AnalyzeRequestPayload {
  text: string;
  locationText: string;
  region: RegionCode;
  reportLanguage: ReportLanguage;
  model?: string;
  attachments: MediaAttachmentPayload[];
}

export interface AnalyzeResponsePayload {
  report: TriageReport;
  matchedResources: MatchedResource[];
  metadata: {
    mode: "live_gemini" | "reference_preview";
    model: string;
    analyzedAt: string;
    inputSummary: {
      textChars: number;
      imageCount: number;
      audioCount: number;
      region: RegionCode;
      reportLanguage: ReportLanguage;
    };
  };
}

export interface FollowUpUpdatePayload {
  updatedSituationSummary: string;
  urgencyChangedTo: UrgencyLevel | null;
  newImmediateSteps: ActionStep[];
  updatedCallScript: {
    english: string;
    hindi: string;
  };
  clarificationAnswer: string;
  stillUnverified: string[];
}

export const FollowUpUpdateSchema = z.object({
  updatedSituationSummary: z.string().min(1),
  urgencyChangedTo: UrgencyLevelSchema.nullable(),
  newImmediateSteps: z.array(ActionStepSchema),
  updatedCallScript: z.object({
    english: z.string().min(1),
    hindi: z.string().min(1),
  }),
  clarificationAnswer: z.string().min(1),
  stillUnverified: z.array(z.string()),
});
