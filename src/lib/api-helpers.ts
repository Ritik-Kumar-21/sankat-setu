import { NextResponse } from "next/server";
import { GeminiServiceError } from "@/lib/gemini-triage";

export class RequestBodyError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode: number, code: string) {
    super(message);
    this.name = "RequestBodyError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Verifies that browser-originated POST requests match the server's Host header.
 * Requests without an Origin header (CLI, server calls, unit tests) are allowed.
 */
export function assertSameOriginIfPresent(request: Request): void {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return;

  let originHost: string;
  try {
    originHost = new URL(originHeader).host;
  } catch {
    throw new RequestBodyError("Invalid Origin header.", 403, "FORBIDDEN_ORIGIN");
  }

  const requestHost =
    request.headers.get("host")?.trim() ||
    (() => {
      try {
        return new URL(request.url).host;
      } catch {
        return "";
      }
    })();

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
 * Safely parses a JSON request body while enforcing a hard byte limit before parsing.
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

  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    throw new RequestBodyError("Invalid JSON request body.", 400, "INVALID_JSON");
  }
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

/**
 * Strips non-dialable characters from telephone strings before rendering tel: URIs.
 */
export function sanitizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, "");
  return `tel:${cleaned}`;
}
