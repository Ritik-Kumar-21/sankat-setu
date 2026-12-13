import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetRateLimitStore } from "@/lib/rate-limit";
import { SAMPLE_SCENARIOS } from "@/lib/sample-scenarios";

const generateContentMock = vi.fn();
const listModelsMock = vi.fn();

vi.mock("@google/genai", async () => {
  const actual = await vi.importActual<typeof import("@google/genai")>("@google/genai");
  return {
    ...actual,
    GoogleGenAI: class MockGoogleGenAI {
      models = {
        generateContent: generateContentMock,
        list: listModelsMock,
      };
    },
  };
});

import { POST as analyzePost } from "@/app/api/analyze/route";
import { POST as followupPost } from "@/app/api/followup/route";
import { GET as healthGet, POST as healthPost } from "@/app/api/health/route";

const VALID_API_KEY = "AIzaSyMockedValidKeyForTests123456";
const VALID_JPEG_B64 = "/9j/4AAQSkZJRgAB";

describe("API routes with mocked Gemini SDK", () => {
  beforeEach(() => {
    resetRateLimitStore();
    generateContentMock.mockReset();
    listModelsMock.mockReset();
  });

  it("POST /api/analyze transforms multimodal inputs into verified dossier", async () => {
    const sampleReport = SAMPLE_SCENARIOS[0]!.previewReport;
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify(sampleReport),
    });

    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gemini-api-key": VALID_API_KEY,
        "x-forwarded-for": "192.0.2.10",
      },
      body: JSON.stringify({
        text: "Children are stuck near the school, roads are blocked and water levels are rising.",
        locationText: "",
        region: "IN",
        reportLanguage: "bilingual",
        attachments: [
          {
            id: "img-1",
            name: "flood.jpg",
            modality: "image",
            mimeType: "image/jpeg",
            base64Data: VALID_JPEG_B64,
            sizeBytes: 1200,
          },
        ],
      }),
    });

    const res = await analyzePost(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      report: { urgency: string; locationSummary: { needsAddressVerification: boolean } };
      matchedResources: Array<{ id: string }>;
      metadata: { mode: string; inputSummary: { imageCount: number } };
    };

    expect(json.metadata.mode).toBe("live_gemini");
    expect(json.metadata.inputSummary.imageCount).toBe(1);
    expect(json.report.urgency).toBe("CRITICAL");
    expect(json.report.locationSummary.needsAddressVerification).toBe(true);
    expect(json.matchedResources.some((r) => r.id === "in-erss-112")).toBe(true);
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it("POST /api/analyze rejects malformed Base64 and spoofed binary magic bytes", async () => {
    const scriptReq = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gemini-api-key": VALID_API_KEY,
      },
      body: JSON.stringify({
        text: "Help",
        attachments: [
          {
            id: "bad-1",
            name: "bad.png",
            modality: "image",
            mimeType: "image/png",
            base64Data: "<script>alert(1)</script>",
            sizeBytes: 100,
          },
        ],
      }),
    });
    expect((await analyzePost(scriptReq)).status).toBe(400);

    const spoofReq = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gemini-api-key": VALID_API_KEY,
      },
      body: JSON.stringify({
        text: "Help",
        attachments: [
          {
            id: "bad-2",
            name: "spoof.jpg",
            modality: "image",
            mimeType: "image/jpeg",
            base64Data: Buffer.from("<html><body>fake</body></html>").toString("base64"),
            sizeBytes: 100,
          },
        ],
      }),
    });
    const spoofRes = await analyzePost(spoofReq);
    expect(spoofRes.status).toBe(400);
    expect((await spoofRes.json()).error).toContain("binary signature");
  });

  it("POST /api/analyze returns 413 when content-length exceeds 16 MB", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "content-length": String(20 * 1024 * 1024),
      },
      body: JSON.stringify({ text: "hello" }),
    });

    const res = await analyzePost(req);
    expect(res.status).toBe(413);
  });

  it("POST /api/analyze maps unexpected AI output (malformed JSON / invalid schema / empty) to 502", async () => {
    generateContentMock.mockResolvedValueOnce({ text: "{invalid-json" });
    const badJsonRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.20",
        },
        body: JSON.stringify({ text: "Emergency", attachments: [] }),
      }),
    );
    expect(badJsonRes.status).toBe(502);
    expect((await badJsonRes.json()).code).toBe("SCHEMA_VALIDATION_FAILED");

    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({ incidentTitle: "Only partial field", category: "invalid_enum" }),
    });
    const badSchemaRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.21",
        },
        body: JSON.stringify({ text: "Emergency", attachments: [] }),
      }),
    );
    expect(badSchemaRes.status).toBe(502);
    expect((await badSchemaRes.json()).code).toBe("SCHEMA_VALIDATION_FAILED");

    generateContentMock.mockResolvedValueOnce({ text: "" });
    const emptyRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.22",
        },
        body: JSON.stringify({ text: "Emergency", attachments: [] }),
      }),
    );
    expect(emptyRes.status).toBe(502);
    expect((await emptyRes.json()).code).toBe("EMPTY_RESPONSE");
  });

  it("POST /api/analyze enforces sliding-window rate limit (429)", async () => {
    const sampleReport = SAMPLE_SCENARIOS[0]!.previewReport;
    generateContentMock.mockResolvedValue({ text: JSON.stringify(sampleReport) });

    for (let i = 0; i < 20; i++) {
      const okReq = new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.99",
        },
        body: JSON.stringify({ text: "Emergency", attachments: [] }),
      });
      const okRes = await analyzePost(okReq);
      expect(okRes.status).toBe(200);
    }

    const throttledReq = new Request("http://localhost/api/analyze", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gemini-api-key": VALID_API_KEY,
        "x-forwarded-for": "192.0.2.99",
      },
      body: JSON.stringify({ text: "Emergency", attachments: [] }),
    });
    const throttledRes = await analyzePost(throttledReq);
    expect(throttledRes.status).toBe(429);
    expect(throttledRes.headers.get("Retry-After")).toBeTruthy();
  });

  it("POST /api/followup returns updated steps and bilingual call scripts", async () => {
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        updatedSituationSummary: "14 children moved to second floor; water at waist depth.",
        urgencyChangedTo: "CRITICAL",
        newImmediateSteps: [
          {
            title: "Stay on second floor",
            detail: "Keep children away from ground-level stairwells.",
            rationale: "Prevents contact with rising floodwater.",
          },
        ],
        updatedCallScript: {
          english: "14 children safe on 2nd floor, waist-deep water outside.",
          hindi: "14 बच्चे दूसरी मंजिल पर सुरक्षित हैं, बाहर कमर तक पानी है।",
        },
        clarificationAnswer: "Inform 112 of the exact floor and total headcount.",
        stillUnverified: ["Exact street landmark"],
      }),
    });

    const req = new Request("http://localhost/api/followup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-gemini-api-key": VALID_API_KEY,
        "x-forwarded-for": "192.0.2.50",
      },
      body: JSON.stringify({
        report: SAMPLE_SCENARIOS[0]!.previewReport,
        updateText: "14 children moved upstairs, what should I tell 112?",
        reportLanguage: "bilingual",
      }),
    });

    const res = await followupPost(req);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { update: { urgencyChangedTo: string } };
    expect(json.update.urgencyChangedTo).toBe("CRITICAL");
  });

  it("GET & POST /api/health report configuration status and verify keys", async () => {
    const getReq = new Request("http://localhost/api/health", {
      headers: { "x-gemini-api-key": VALID_API_KEY },
    });
    const getRes = await healthGet(getReq);
    expect(getRes.status).toBe(200);
    const getJson = (await getRes.json()) as { geminiConfigured: boolean; keySource: string };
    expect(getJson.geminiConfigured).toBe(true);
    expect(getJson.keySource).toBe("session_header");

    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = VALID_API_KEY;
    try {
      const envRes = await healthGet(new Request("http://localhost/api/health"));
      const envJson = (await envRes.json()) as { geminiConfigured: boolean; keySource: string };
      expect(envJson.geminiConfigured).toBe(true);
      expect(envJson.keySource).toBe("server_env");
    } finally {
      if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = prevKey;
    }

    listModelsMock.mockResolvedValueOnce({
      async *[Symbol.asyncIterator]() {
        yield { name: "models/gemini-4-hydrogen" };
        yield { name: "models/gemini-4-neon" };
      },
    });

    const postReq = new Request("http://localhost/api/health", {
      method: "POST",
      headers: {
        "x-gemini-api-key": VALID_API_KEY,
        "x-forwarded-for": "192.0.2.77",
      },
    });
    const postRes = await healthPost(postReq);
    expect(postRes.status).toBe(200);
    const postJson = (await postRes.json()) as { ok: boolean; availableModels: string[] };
    expect(postJson.ok).toBe(true);
    expect(postJson.availableModels).toEqual(["gemini-4-hydrogen", "gemini-4-neon"]);

    const noKeyRes = await healthPost(
      new Request("http://localhost/api/health", {
        method: "POST",
        headers: { "x-forwarded-for": "192.0.2.78" },
      }),
    );
    expect(noKeyRes.status).toBe(400);

    listModelsMock.mockRejectedValueOnce(new Error("API_KEY_INVALID"));
    const badKeyRes = await healthPost(
      new Request("http://localhost/api/health", {
        method: "POST",
        headers: {
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.79",
        },
      }),
    );
    expect(badKeyRes.status).toBe(401);
  });

  it("maps Gemini upstream 401/429/404 errors, handles 503 fallback, and validates /api/followup failures", async () => {
    generateContentMock.mockRejectedValueOnce(new Error("403 PERMISSION_DENIED api key"));
    const unauthRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.81",
        },
        body: JSON.stringify({
          text: "Flooded school",
          model: "gemini-4-neon",
          attachments: [],
        }),
      }),
    );
    expect(unauthRes.status).toBe(401);

    generateContentMock.mockRejectedValueOnce(new Error("429 RESOURCE_EXHAUSTED quota"));
    const quotaRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.82",
        },
        body: JSON.stringify({
          text: "Flooded school",
          model: "gemini-4-neon",
          attachments: [],
        }),
      }),
    );
    expect(quotaRes.status).toBe(429);

    generateContentMock.mockRejectedValueOnce(new Error("404 model not found"));
    const modelRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.83",
        },
        body: JSON.stringify({
          text: "Flooded school",
          model: "custom-unavailable-model",
          attachments: [],
        }),
      }),
    );
    expect(modelRes.status).toBe(400);

    // Resilient fallback: 503 on default model automatically falls back to next model
    generateContentMock
      .mockRejectedValueOnce(new Error("503 service unavailable"))
      .mockResolvedValueOnce({
        text: JSON.stringify(SAMPLE_SCENARIOS[0]!.previewReport),
      });
    const fallbackRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.85",
        },
        body: JSON.stringify({
          text: "Flooded school",
          attachments: [],
        }),
      }),
    );
    expect(fallbackRes.status).toBe(200);
    const fallbackJson = (await fallbackRes.json()) as { metadata: { model: string } };
    expect(fallbackJson.metadata.model).toBe("gemini-3.5-flash-lite");

    // Exhausted fallback returns 503
    generateContentMock
      .mockRejectedValueOnce(new Error("503 overloaded"))
      .mockRejectedValueOnce(new Error("503 overloaded"))
      .mockRejectedValueOnce(new Error("503 overloaded"));
    const exhaustedRes = await analyzePost(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.86",
        },
        body: JSON.stringify({ text: "Flooded school", attachments: [] }),
      }),
    );
    expect(exhaustedRes.status).toBe(503);

    const followNoKey = await followupPost(
      new Request("http://localhost/api/followup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "192.0.2.84",
        },
        body: JSON.stringify({
          report: SAMPLE_SCENARIOS[0]!.previewReport,
          updateText: "Water rising faster",
        }),
      }),
    );
    expect(followNoKey.status).toBe(401);

    const followBadValidation = await followupPost(
      new Request("http://localhost/api/followup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": VALID_API_KEY,
          "x-forwarded-for": "192.0.2.87",
        },
        body: JSON.stringify({
          report: SAMPLE_SCENARIOS[0]!.previewReport,
          updateText: "x",
        }),
      }),
    );
    expect(followBadValidation.status).toBe(400);

    const followCrossOrigin = await followupPost(
      new Request("http://localhost/api/followup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          host: "localhost",
          origin: "https://attacker.example",
        },
        body: JSON.stringify({}),
      }),
    );
    expect(followCrossOrigin.status).toBe(403);
  });
});
