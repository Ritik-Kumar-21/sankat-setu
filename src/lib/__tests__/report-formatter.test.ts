import { describe, expect, it } from "vitest";
import { formatMarkdownReport, formatWhatsAppDispatch } from "@/lib/report-formatter";
import { SAMPLE_SCENARIOS, buildPreviewResponse } from "@/lib/sample-scenarios";
import { TriageReportSchema } from "@/lib/types";

describe("SAMPLE_SCENARIOS & report formatters", () => {
  it("validates every sample scenario previewReport against TriageReportSchema", () => {
    expect(SAMPLE_SCENARIOS.length).toBeGreaterThanOrEqual(4);
    for (const scenario of SAMPLE_SCENARIOS) {
      const parsed = TriageReportSchema.safeParse(scenario.previewReport);
      expect(parsed.success).toBe(true);
      const response = buildPreviewResponse(scenario.id);
      expect(response).not.toBeNull();
      expect(response?.matchedResources.length).toBeGreaterThan(0);
    }
  });

  it("formats WhatsApp/SMS dispatch in bilingual, English, and Hindi modes", () => {
    const response = buildPreviewResponse("flood-school", "IN", "bilingual");
    expect(response).not.toBeNull();
    if (!response) return;

    const bilingual = formatWhatsAppDispatch(response, "bilingual");
    expect(bilingual).toContain("[INCIDENT BRIEF - CRITICAL");
    expect(bilingual).toContain("112");
    expect(bilingual).toContain("1077");

    const hindi = formatWhatsAppDispatch(response, "hi");
    expect(hindi).toContain("[आपात संक्षेप");
    expect(hindi).toContain("सत्यापित सहायता संपर्क:");
  });

  it("formats structured Markdown report with evidence and limitations", () => {
    const response = buildPreviewResponse("hindi-road-accident", "IN", "bilingual");
    expect(response).not.toBeNull();
    if (!response) return;

    const md = formatMarkdownReport(response);
    expect(md).toContain("## Confirmed Evidence (Observed from Input)");
    expect(md).toContain("## AI-Inferred Risks (Requires Local Verification)");
    expect(md).toContain("## Voice Transcripts");
    expect(md).toContain("## 112 / 911 Dispatcher Call Script");
  });
});
