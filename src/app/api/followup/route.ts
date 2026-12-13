import { NextResponse } from "next/server";
import { handleRouteError, parseAndAuthorizeRoute } from "@/lib/api-helpers";
import { FollowUpRequestSchema, runFollowUpUpdate } from "@/lib/gemini-triage";

export const maxDuration = 60;

const MAX_FOLLOWUP_BODY_BYTES = 512 * 1024;
const FOLLOWUP_RATE_LIMIT = { windowMs: 60_000, maxRequests: 25 };

export async function POST(request: Request) {
  const prep = await parseAndAuthorizeRoute(request, {
    bucketPrefix: "followup",
    rateLimit: FOLLOWUP_RATE_LIMIT,
    maxBodyBytes: MAX_FOLLOWUP_BODY_BYTES,
    schema: FollowUpRequestSchema,
    validationFallback: "Invalid follow-up request.",
    missingKeyMessage:
      "Live follow-up coaching requires a Gemini API key in .env.local or session settings.",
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
