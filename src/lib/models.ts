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

export const CLIENT_ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export const CLIENT_ALLOWED_AUDIO_MIME_TYPES = new Set([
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

export function isValidGeminiKeyFormat(raw?: string | null): raw is string {
  const trimmed = raw?.trim() ?? "";
  return trimmed.length >= 20 && trimmed.length <= 200 && !/\s/.test(trimmed);
}

/** Resolves a Gemini API key from a valid session header or server environment variables. */
export function resolveGeminiApiKey(headerValue?: string | null): string | null {
  const fromHeader = headerValue?.trim();
  if (isValidGeminiKeyFormat(fromHeader)) {
    return fromHeader;
  }
  const fromEnv = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  return isValidGeminiKeyFormat(fromEnv) ? fromEnv : null;
}

/** Validates and resolves the Gemini model identifier or returns the default model. */
export function resolveGeminiModel(requestedModel?: string | null): string {
  const trimmed = requestedModel?.trim();
  if (trimmed && /^[a-z0-9._/-]{3,80}$/i.test(trimmed)) {
    return trimmed;
  }
  const envModel = process.env.GEMINI_MODEL?.trim();
  return envModel && envModel.length > 0 ? envModel : DEFAULT_GEMINI_MODEL;
}
