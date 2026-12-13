import { NextResponse } from "next/server";
import type { z } from "zod";
import { GeminiServiceError, RequestBodyError, sanitizeTelHref } from "@/lib/errors";
import {
  DEFAULT_GEMINI_MODEL,
  resolveGeminiApiKey,
  resolveGeminiModel,
} from "@/lib/models";
import {
  checkRateLimit,
  getClientIdentifier,
  type RateLimitConfig,
} from "@/lib/rate-limit";

export { RequestBodyError, sanitizeTelHref };

function extractHostFromUrl(rawUrl: string): string {
  try {
    return new URL(rawUrl).host;
  } catch {
    return "";
  }
}

/**
 * Verifies that browser-originated POST requests match the server's Host header
 * and rejects cross-site Sec-Fetch-Site headers when present.
 */
export function assertSameOriginIfPresent(request: Request): void {
  const fetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "same-site" && fetchSite !== "none") {
    throw new RequestBodyError("Cross-site request rejected.", 403, "FORBIDDEN_ORIGIN");
  }

  const originHeader = request.headers.get("origin");
  if (!originHeader) return;

  const originHost = extractHostFromUrl(originHeader);
  if (!originHost) {
    throw new RequestBodyError("Invalid Origin header.", 403, "FORBIDDEN_ORIGIN");
  }

  const requestHost = request.headers.get("host")?.trim() || extractHostFromUrl(request.url);
  if (!requestHost || originHost !== requestHost) {
    throw new RequestBodyError("Cross-origin request rejected.", 403, "FORBIDDEN_ORIGIN");
  }
}

/**
 * Strips path separators and control characters from user-supplied attachment filenames.
 */
export function sanitizeFilename(name: string): string {
  const cleaned = name
    .replace(/[\\/\0\r\n\t<>:"|?*]+/g, "_")
    .replace(/\.{2,}/g, ".")
    .trim();
  return (cleaned || "attachment").slice(0, 120);
}

/**
 * Strips invisible control characters and directional override characters from user text inputs
 * while preserving Devanagari, punctuation, newlines, and tabs.
 */
export function sanitizeUserText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g, "")
    .trim();
}

/**
 * Verifies leading file magic bytes decoded from Base64 match the declared image/audio MIME type.
 * Prevents spoofed MIME headers (e.g., HTML/script/executable payloads disguised as image/png).
 */
export function verifyMediaMagicBytes(mimeType: string, base64Data: string): boolean {
  const cleanMime = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  const compactB64 = base64Data.replace(/[\r\n\s]/g, "").slice(0, 64);
  if (compactB64.length < 8) return false;

  let bytes: Uint8Array;
  try {
    bytes = Buffer.from(compactB64, "base64");
  } catch {
    return false;
  }

  if (bytes.length < 4) return false;

  const startsWith = (...sig: number[]) => sig.every((b, idx) => bytes[idx] === b);
  const asciiAt = (offset: number, text: string) =>
    text.split("").every((ch, idx) => bytes[offset + idx] === ch.charCodeAt(0));

  switch (cleanMime) {
    case "image/jpeg":
    case "image/jpg":
      return startsWith(0xff, 0xd8, 0xff);
    case "image/png":
      return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/gif":
      return asciiAt(0, "GIF87a") || asciiAt(0, "GIF89a");
    case "image/webp":
      return bytes.length >= 12 && asciiAt(0, "RIFF") && asciiAt(8, "WEBP");
    case "audio/wav":
    case "audio/x-wav":
      return bytes.length >= 12 && asciiAt(0, "RIFF") && asciiAt(8, "WAVE");
    case "audio/ogg":
    case "audio/opus":
      return asciiAt(0, "OggS");
    case "audio/webm":
      return startsWith(0x1a, 0x45, 0xdf, 0xa3);
    case "audio/mp3":
    case "audio/mpeg":
      return (
        asciiAt(0, "ID3") ||
        (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0)
      );
    case "audio/mp4":
    case "audio/m4a":
      return bytes.length >= 8 && asciiAt(4, "ftyp");
    case "audio/aac":
      return (
        (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xf6) === 0xf0) ||
        asciiAt(0, "ADIF")
      );
    default:
      return false;
  }
}

/**
 * Safely parses a JSON request body while streaming and enforcing a hard byte cap
 * incrementally before buffering the entire payload into memory.
 */
export async function parseBoundedJson(
  request: Request,
  maxBytes: number,
): Promise<unknown> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declaredLength = Number(contentLengthHeader);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw new RequestBodyError(
        `Request payload exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
        413,
        "PAYLOAD_TOO_LARGE",
      );
    }
  }

  let rawText: string;
  if (request.body) {
    const reader = request.body.getReader();
    const decoder = new TextDecoder("utf-8", { fatal: false });
    const chunks: string[] = [];
    let totalBytes = 0;

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          totalBytes += value.byteLength;
          if (totalBytes > maxBytes) {
            await reader.cancel().catch(() => {});
            throw new RequestBodyError(
              `Request payload exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
              413,
              "PAYLOAD_TOO_LARGE",
            );
          }
          chunks.push(decoder.decode(value, { stream: true }));
        }
      }
      chunks.push(decoder.decode());
      rawText = chunks.join("");
    } catch (error) {
      if (error instanceof RequestBodyError) {
        throw error;
      }
      throw new RequestBodyError("Unable to read request body.", 400, "INVALID_BODY");
    }
  } else {
    try {
      rawText = await request.text();
    } catch {
      throw new RequestBodyError("Unable to read request body.", 400, "INVALID_BODY");
    }

    if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
      throw new RequestBodyError(
        `Request payload exceeds the ${Math.round(maxBytes / (1024 * 1024))} MB limit.`,
        413,
        "PAYLOAD_TOO_LARGE",
      );
    }
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    throw new RequestBodyError("Invalid JSON request body.", 400, "INVALID_JSON");
  }
}

/**
 * Applies unified origin verification and sliding-window rate limiting to POST API endpoints.
 * Returns a NextResponse on rejection, or null when the request may proceed.
 */
export function guardPostRequest(
  request: Request,
  bucketPrefix: string,
  rateLimit: RateLimitConfig,
): NextResponse | null {
  try {
    assertSameOriginIfPresent(request);
  } catch (error) {
    return handleRouteError(error, "Forbidden request origin.");
  }

  const clientId = getClientIdentifier(request);
  const limitCheck = checkRateLimit(`${bucketPrefix}:${clientId}`, rateLimit);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: "Too many requests. Please wait a moment before retrying.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limitCheck.retryAfterSeconds) },
      },
    );
  }

  return null;
}

/**
 * Normalizes expected domain/validation errors into safe HTTP JSON responses without stack leakage.
 */
export function handleRouteError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof RequestBodyError || error instanceof GeminiServiceError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.statusCode },
    );
  }

  return NextResponse.json(
    { error: fallbackMessage, code: "INTERNAL_ERROR" },
    { status: 500 },
  );
}

export interface RouteValidationConfig<T extends { model?: string }> {
  bucketPrefix: string;
  rateLimit: RateLimitConfig;
  maxBodyBytes: number;
  schema: z.ZodType<T>;
  validationFallback: string;
  missingKeyMessage: string;
}

/**
 * Shared guard -> bounded JSON parse -> Zod schema validation -> API key resolution pipeline
 * for authenticated Gemini POST endpoints.
 */
export async function parseAndAuthorizeRoute<T extends { model?: string }>(
  request: Request,
  config: RouteValidationConfig<T>,
): Promise<
  | { ok: true; payload: T; apiKey: string; model: string; allowFallback: boolean }
  | { ok: false; response: NextResponse }
> {
  const rejected = guardPostRequest(request, config.bucketPrefix, config.rateLimit);
  if (rejected) return { ok: false, response: rejected };

  let body: unknown;
  try {
    body = await parseBoundedJson(request, config.maxBodyBytes);
  } catch (error) {
    return { ok: false, response: handleRouteError(error, "Invalid request body.") };
  }

  const parsed = config.schema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? config.validationFallback;
    return {
      ok: false,
      response: NextResponse.json(
        { error: firstIssue, code: "VALIDATION_ERROR" },
        { status: 400 },
      ),
    };
  }

  const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
  if (!apiKey) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: config.missingKeyMessage, code: "MISSING_API_KEY" },
        { status: 401 },
      ),
    };
  }

  const model = resolveGeminiModel(parsed.data.model);
  const allowFallback = !parsed.data.model || model === DEFAULT_GEMINI_MODEL;

  return { ok: true, payload: parsed.data, apiKey, model, allowFallback };
}
