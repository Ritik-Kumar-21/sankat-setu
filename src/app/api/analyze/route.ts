import { NextResponse } from "next/server";
import {
  assertSameOriginIfPresent,
  handleRouteError,
  parseBoundedJson,
} from "@/lib/api-helpers";
import {
  AnalyzeRequestSchema,
  DEFAULT_GEMINI_MODEL,
  resolveGeminiApiKey,
  resolveGeminiModel,
  runMultimodalTriage,
} from "@/lib/gemini-triage";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";
import { matchVerifiedResources } from "@/lib/resource-matcher";
import type { AnalyzeResponsePayload } from "@/lib/types";

export const maxDuration = 60;

const MAX_ANALYZE_BODY_BYTES = 16 * 1024 * 1024;
const ANALYZE_RATE_LIMIT = { windowMs: 60_000, maxRequests: 20 };

export async function POST(request: Request) {
  try {
    assertSameOriginIfPresent(request);
  } catch (error) {
    return handleRouteError(error, "Forbidden request origin.");
  }

  const clientId = getClientIdentifier(request);
  const limitCheck = checkRateLimit(`analyze:${clientId}`, ANALYZE_RATE_LIMIT);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: "Too many analysis requests. Please wait a moment and retry.",
        code: "RATE_LIMITED",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limitCheck.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await parseBoundedJson(request, MAX_ANALYZE_BODY_BYTES);
  } catch (error) {
    return handleRouteError(error, "Invalid request body.");
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid request parameters.";
    return NextResponse.json(
      { error: firstIssue, code: "VALIDATION_ERROR" },
      { status: 400 },
    );
  }

  const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "No Gemini API key is configured. Add GEMINI_API_KEY in .env.local or provide a session key in Gemini API settings.",
        code: "MISSING_API_KEY",
      },
      { status: 401 },
    );
  }

  const payload = parsed.data;
  const model = resolveGeminiModel(payload.model);
  const allowFallback = !payload.model || model === DEFAULT_GEMINI_MODEL;

  try {
    const { report, usedModel } = await runMultimodalTriage({
      apiKey,
      model,
      payload,
      allowFallback,
    });

    const matchedResources = matchVerifiedResources({
      region: payload.region,
      category: report.category,
      secondaryCategories: report.secondaryCategories,
      recommendedTags: report.recommendedResourceTags,
      urgency: report.urgency,
    });

    let imageCount = 0;
    let audioCount = 0;
    for (const attachment of payload.attachments) {
      if (attachment.modality === "image") imageCount += 1;
      else audioCount += 1;
    }

    const responseBody: AnalyzeResponsePayload = {
      report,
      matchedResources,
      metadata: {
        mode: "live_gemini",
        model: usedModel,
        analyzedAt: new Date().toISOString(),
        inputSummary: {
          textChars: payload.text.trim().length,
          imageCount,
          audioCount,
          region: payload.region,
          reportLanguage: payload.reportLanguage,
        },
      },
    };

    return NextResponse.json(responseBody, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "Unexpected server error during triage analysis.");
  }
}
