import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { assertSameOriginIfPresent, handleRouteError } from "@/lib/api-helpers";
import {
  DEFAULT_GEMINI_MODEL,
  SUPPORTED_GEMINI_MODELS,
  resolveGeminiApiKey,
  resolveGeminiModel,
} from "@/lib/gemini-triage";
import { checkRateLimit, getClientIdentifier } from "@/lib/rate-limit";

const HEALTH_CHECK_RATE_LIMIT = { windowMs: 60_000, maxRequests: 30 };

export async function GET(request: Request) {
  const rawHeader = request.headers.get("x-gemini-api-key")?.trim() ?? "";
  const hasHeaderKey =
    rawHeader.length >= 20 && rawHeader.length <= 200 && !/\s/.test(rawHeader);
  const serverKey = resolveGeminiApiKey(null);
  const configured = Boolean(serverKey || hasHeaderKey);

  return NextResponse.json({
    status: "ok",
    geminiConfigured: configured,
    keySource: hasHeaderKey ? "session_header" : serverKey ? "server_env" : "none",
    defaultModel: resolveGeminiModel(DEFAULT_GEMINI_MODEL),
    supportedModels: SUPPORTED_GEMINI_MODELS,
  });
}

export async function POST(request: Request) {
  try {
    assertSameOriginIfPresent(request);
  } catch (error) {
    return handleRouteError(error, "Forbidden request origin.");
  }

  const clientId = getClientIdentifier(request);
  const limitCheck = checkRateLimit(`health:${clientId}`, HEALTH_CHECK_RATE_LIMIT);
  if (!limitCheck.allowed) {
    return NextResponse.json(
      { ok: false, error: "Too many key verification checks. Wait a moment and retry." },
      {
        status: 429,
        headers: { "Retry-After": String(limitCheck.retryAfterSeconds) },
      },
    );
  }

  const apiKey = resolveGeminiApiKey(request.headers.get("x-gemini-api-key"));
  if (!apiKey) {
    return NextResponse.json(
      { ok: false, error: "No valid Gemini API key provided." },
      { status: 400 },
    );
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const pager = await ai.models.list({ config: { pageSize: 50 } });
    const availableModels: string[] = [];

    for await (const model of pager) {
      if (model.name && model.name.includes("gemini")) {
        availableModels.push(model.name.replace(/^models\//, ""));
      }
      if (availableModels.length >= 30) break;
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
