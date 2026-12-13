import { NextResponse } from "next/server";
import {
  FollowUpRequestSchema,
  GeminiServiceError,
  resolveGeminiApiKey,
  resolveGeminiModel,
  runFollowUpUpdate,
} from "@/lib/gemini-triage";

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

  try {
    const update = await runFollowUpUpdate({
      apiKey,
      model,
      originalReport: parsed.data.report,
      updateText: parsed.data.updateText,
      reportLanguage: parsed.data.reportLanguage,
    });

    return NextResponse.json({ update, model }, { status: 200 });
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }

    return NextResponse.json(
      { error: "Unexpected server error during follow-up update.", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}
