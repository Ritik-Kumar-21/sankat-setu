import { NextResponse } from "next/server";
import {
  AnalyzeRequestSchema,
  GeminiServiceError,
  resolveGeminiApiKey,
  resolveGeminiModel,
  runMultimodalTriage,
} from "@/lib/gemini-triage";
import { matchVerifiedResources } from "@/lib/resource-matcher";
import type { AnalyzeResponsePayload } from "@/lib/types";

export const maxDuration = 60;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "INVALID_JSON" },
      { status: 400 },
    );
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

  try {
    const report = await runMultimodalTriage({
      apiKey,
      model,
      payload,
    });

    const matchedResources = matchVerifiedResources({
      region: payload.region,
      category: report.category,
      secondaryCategories: report.secondaryCategories,
      recommendedTags: report.recommendedResourceTags,
      urgency: report.urgency,
    });

    const imageCount = payload.attachments.filter((a) => a.modality === "image").length;
    const audioCount = payload.attachments.filter((a) => a.modality === "audio").length;

    const responseBody: AnalyzeResponsePayload = {
      report,
      matchedResources,
      metadata: {
        mode: "live_gemini",
        model,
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
    if (error instanceof GeminiServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { error: "Unexpected server error during triage analysis.", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}
