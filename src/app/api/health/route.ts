import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import {
  DEFAULT_GEMINI_MODEL,
  SUPPORTED_GEMINI_MODELS,
  resolveGeminiApiKey,
  resolveGeminiModel,
} from "@/lib/gemini-triage";

export async function GET(request: Request) {
  const serverKey = resolveGeminiApiKey(null);
  const headerKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
  const configured = Boolean(serverKey || headerKey);

  return NextResponse.json({
    status: "ok",
    geminiConfigured: configured,
    keySource: headerKey ? "session_header" : serverKey ? "server_env" : "none",
    defaultModel: resolveGeminiModel(DEFAULT_GEMINI_MODEL),
    supportedModels: SUPPORTED_GEMINI_MODELS,
  });
}

export async function POST(request: Request) {
  const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "No Gemini API key provided." },
      { status: 400 },
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const pager = await ai.models.list({ config: { pageSize: 12 } });
    const availableModels: string[] = [];

    for await (const model of pager) {
      if (model.name && model.name.includes("gemini")) {
        availableModels.push(model.name.replace(/^models\//, ""));
      }
      if (availableModels.length >= 8) break;
    }

    return NextResponse.json({
      ok: true,
      availableModels,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "Unable to validate key with Gemini API. Check that the key is active and has permissions.",
      },
      { status: 401 },
    );
  }
}
