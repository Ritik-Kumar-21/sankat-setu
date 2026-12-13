import { NextResponse } from "next/server";
import { handleRouteError, prepareAuthorizedPostRoute } from "@/lib/api-helpers";
import {
  DEFAULT_GEMINI_MODEL,
  FollowUpRequestSchema,
  resolveGeminiApiKey,
  resolveGeminiModel,
  runFollowUpUpdate,
} from "@/lib/gemini-triage";

export const maxDuration = 60;

const MAX_FOLLOWUP_BODY_BYTES = 512 * 1024;
const FOLLOWUP_RATE_LIMIT = { windowMs: 60_000, maxRequests: 25 };

export async function POST(request: Request) {
  const prep = await prepareAuthorizedPostRoute({
    request,
    bucketPrefix: "followup",
    rateLimit: FOLLOWUP_RATE_LIMIT,
    maxBodyBytes: MAX_FOLLOWUP_BODY_BYTES,
    schema: FollowUpRequestSchema,
    validationFallback: "Invalid follow-up request.",
    missingKeyMessage:
      "Live follow-up coaching requires a Gemini API key in .env.local or session settings.",
    resolveApiKey: resolveGeminiApiKey,
    resolveModel: resolveGeminiModel,
    defaultModel: DEFAULT_GEMINI_MODEL,
  });
  if (!prep.ok) return prep.response;

  const { payload, apiKey, model, allowFallback } = prep;

  try {
    const { update, usedModel } = await runFollowUpUpdate({
      apiKey,
      model,
      originalReport: payload.report,
      updateText: payload.updateText,
      reportLanguage: payload.reportLanguage,
      allowFallback,
    });

    return NextResponse.json({ update, model: usedModel }, { status: 200 });
  } catch (error) {
    return handleRouteError(error, "Unexpected server error during follow-up update.");
  }
}
