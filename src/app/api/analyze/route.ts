import { NextResponse } from "next/server";
import { handleRouteError, parseAndAuthorizeRoute } from "@/lib/api-helpers";
import { AnalyzeRequestSchema, runMultimodalTriage } from "@/lib/gemini-triage";
import { matchVerifiedResources } from "@/lib/resource-matcher";
import type { AnalyzeResponsePayload } from "@/lib/types";

export const maxDuration = 60;

const MAX_ANALYZE_BODY_BYTES = 16 * 1024 * 1024;
const ANALYZE_RATE_LIMIT = { windowMs: 60_000, maxRequests: 20 };

export async function POST(request: Request) {
  const prep = await parseAndAuthorizeRoute(request, {
    bucketPrefix: "analyze",
    rateLimit: ANALYZE_RATE_LIMIT,
    maxBodyBytes: MAX_ANALYZE_BODY_BYTES,
    schema: AnalyzeRequestSchema,
    validationFallback: "Invalid request parameters.",
    missingKeyMessage:
      "No Gemini API key is configured. Add GEMINI_API_KEY in .env.local or provide a session key in Gemini API settings.",
  });
  if (!prep.ok) return prep.response;

  const { payload, apiKey, model, allowFallback } = prep;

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
          textChars: payload.text.length,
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
