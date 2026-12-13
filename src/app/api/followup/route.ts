import { NextResponse } from "next/server";
import {
  assertSameOriginIfPresent,
  handleRouteError,
  parseBoundedJson,
} from "@/lib/api-helpers";
import {
  DEFAULT_GEMINI_MODEL,
  FollowUpRequestSchema,
  resolveGeminiApiKey,
  resolveGeminiModel,
  runFollowUpUpdate,
} from "@/lib/gemini-triage";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";

export const maxDuration = 60;

const MAX_FOLLOWUP_BODY_BYTES = 512 * 1024;
const FOLLOWUP_RATE_LIMIT = { windowMs: 60_000, maxRequests: 25 };

export async function POST(request: Request) {
  try {
    assertSameOriginIfPresent(request);
  } catch (error) {
    return handleRouteError(error, "Forbidden request origin.");
  }

  const clientId = getClientIdentifier(request);
  const limitCheck = checkRateLimit(`followup:${clientId}`, FOLLOWUP_RATE_LIMIT);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      {
        error: "Too many follow-up requests. Please wait before retrying.",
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
    body = await parseBoundedJson(request, MAX_FOLLOWUP_BODY_BYTES);
  } catch (error) {
    return handleRouteError(error, "Invalid request body.");
  }

  const parsed = FollowUpRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid follow-up request.",
        code: "VALIDATION_ERROR",
      },
      { status: 400 },
    );
  }

  const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          "Live follow-up coaching requires a Gemini API key in .env.local or session settings.",
        code: "MISSING_API_KEY",
      },
      { status: 401 },
    );
  }

  const model = resolveGeminiModel(parsed.data.model);
  const allowFallback = !parsed.data.model || model === DEFAULT_GEMINI_MODEL;

  try {
    const { update, usedModel } = await runFollowUpUpdate({
      apiKey,
      model,
      originalReport: parsed.data.report,
      updateText: parsed.data.updateText,
      reportLanguage: parsed.data.reportLanguage,
      allowFallback,
    });

    return NextResponse.json({ update, model: usedModel }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "Unexpected server error during follow-up update.");
  }
}
