import { CATEGORY_LABELS, URGENCY_META } from "@/lib/i18n";
import type { AnalyzeResponsePayload, ReportLanguage } from "@/lib/types";

/**
 * Formats an analyzed triage dossier into a clean WhatsApp/SMS dispatch note.
 * Explicitly labels AI-inferred insights and lists only verified contacts.
 */
export function formatWhatsAppDispatch(
  data: AnalyzeResponsePayload,
  language: ReportLanguage = "bilingual",
): string {
  const { report, matchedResources, metadata } = data;
  const urgencyEn = URGENCY_META[report.urgency].en.toUpperCase();
  const urgencyHi = URGENCY_META[report.urgency].hi;
  const catEn = CATEGORY_LABELS[report.category].en;
  const catHi = CATEGORY_LABELS[report.category].hi;

  const lines: string[] = [];

  if (language === "hi") {
    lines.push(`[आपात संक्षेप - ${urgencyHi}] ${report.incidentTitleHi ?? report.incidentTitle}`);
    lines.push(`श्रेणी: ${catHi} | समय सीमा: ${report.timeSensitivity}`);
    lines.push(`स्थान: ${report.locationSummary.providedLocation ?? "पुष्टि आवश्यक (संदेश में पूरा पता नहीं)"}`);
    lines.push("");
    lines.push("तुरंत करने योग्य कदम:");
    for (const [idx, step] of report.actionPlan.immediate.slice(0, 4).entries()) {
      lines.push(`${idx + 1}. ${step.title} - ${step.detail}`);
    }
  } else if (language === "bilingual") {
    lines.push(`[INCIDENT BRIEF - ${urgencyEn} / ${urgencyHi}] ${report.incidentTitle}`);
    if (report.incidentTitleHi) {
      lines.push(`शीर्षक: ${report.incidentTitleHi}`);
    }
    lines.push(`Category: ${catEn} (${catHi})`);
    lines.push(`Location: ${report.locationSummary.providedLocation ?? "Unconfirmed - verify exact landmark"}`);
    lines.push("");
    lines.push("Summary:");
    lines.push(report.executiveSummary);
    if (report.executiveSummaryHi) {
      lines.push(report.executiveSummaryHi);
    }
    lines.push("");
    lines.push("Immediate Steps (0-15 min):");
    for (const [idx, step] of report.actionPlan.immediate.slice(0, 4).entries()) {
      lines.push(`${idx + 1}. ${step.title}: ${step.detail}`);
    }
  } else {
    lines.push(`[INCIDENT BRIEF - ${urgencyEn}] ${report.incidentTitle}`);
    lines.push(`Category: ${catEn} | Window: ${report.timeSensitivity}`);
    lines.push(`Location: ${report.locationSummary.providedLocation ?? "Unconfirmed - verify exact landmark"}`);
    lines.push("");
    lines.push("Summary:");
    lines.push(report.executiveSummary);
    lines.push("");
    lines.push("Immediate Steps (0-15 min):");
    for (const [idx, step] of report.actionPlan.immediate.slice(0, 4).entries()) {
      lines.push(`${idx + 1}. ${step.title}: ${step.detail}`);
    }
  }

  lines.push("");
  lines.push(language === "hi" ? "सत्यापित सहायता संपर्क:" : "Verified Contacts:");
  for (const res of matchedResources.slice(0, 5)) {
    const contactPart = res.phone ? `Call ${res.phone}` : res.website;
    const displayName = language === "hi" ? res.nameHi : res.name;
    lines.push(`- ${displayName}: ${contactPart}`);
  }

  if (report.informationGaps.length > 0) {
    lines.push("");
    lines.push(language === "hi" ? "पुष्टि के लिए आवश्यक जानकारी:" : "Details Still Needed:");
    for (const gap of report.informationGaps.slice(0, 3)) {
      lines.push(`- ${gap}`);
    }
  }

  lines.push("");
  lines.push(
    metadata.mode === "live_gemini"
      ? "Note: Triage structured by Gemini AI from submitted media/text; verify on-ground hazards locally. Contacts are from verified directories."
      : "Note: Reference preview output. Verify all on-ground facts locally.",
  );

  return lines.join("\n");
}

/**
 * Formats an analyzed triage dossier into a structured Markdown incident report.
 */
export function formatMarkdownReport(data: AnalyzeResponsePayload): string {
  const { report, matchedResources, metadata } = data;
  const lines: string[] = [
    `# ${report.incidentTitle}`,
    "",
    `- **Urgency**: ${report.urgency} (${report.timeSensitivity}) — ${report.urgencyRationale}`,
    `- **Category**: ${CATEGORY_LABELS[report.category].en}`,
    `- **Detected Languages**: ${report.detectedLanguages.join(", ")}`,
    `- **Provided Location**: ${report.locationSummary.providedLocation ?? "Not specified (needs local verification)"}`,
    ...(report.locationSummary.extractedLandmarks.length > 0
      ? [`- **Extracted Landmarks**: ${report.locationSummary.extractedLandmarks.join(", ")}`]
      : []),
    ...(report.authorityRolesToContact.length > 0
      ? [`- **Authority Roles to Contact**: ${report.authorityRolesToContact.join(", ")}`]
      : []),
    `- **Analysis Mode**: ${metadata.mode === "live_gemini" ? `Live Gemini (${metadata.model})` : "Reference Preview"}`,
    `- **Generated At**: ${metadata.analyzedAt}`,
    "",
    "## Executive Summary",
    report.executiveSummary,
  ];

  if (report.executiveSummaryHi) {
    lines.push("", "### सारांश (Hindi)", report.executiveSummaryHi);
  }

  lines.push("", "## Confirmed Evidence (Observed from Input)");
  for (const fact of report.confirmedFacts) {
    lines.push(`- **[${fact.source.toUpperCase()}]** ${fact.statement} — _"${fact.exactEvidence}"_`);
  }

  if (report.audioTranscripts.length > 0) {
    lines.push("", "## Voice Transcripts");
    for (const t of report.audioTranscripts) {
      lines.push(
        `- **Audio #${t.attachmentIndex + 1} (${t.detectedLanguage})**: ${t.originalTranscript}`,
        `  - Translation: ${t.translatedText}`,
        `  - Clarity: ${t.clarityNote}`,
      );
    }
  }

  if (report.visualObservations.length > 0) {
    lines.push("", "## Visual Observations");
    for (const v of report.visualObservations) {
      lines.push(`- **Image #${v.attachmentIndex + 1}**: ${v.summary}`);
      for (const indicator of v.observableIndicators) {
        lines.push(`  - Indicator: ${indicator}`);
      }
      lines.push(`  - Cannot confirm from image: ${v.cannotConfirmFromImage}`);
    }
  }

  lines.push("", "## AI-Inferred Risks (Requires Local Verification)");
  for (const risk of report.aiInferredRisks) {
    lines.push(
      `- **[${risk.severity} | ${risk.confidence} confidence]** ${risk.risk}`,
      `  - Reasoning: ${risk.reasoning}`,
      `  - Verify: ${risk.verificationQuestion}`,
    );
  }

  lines.push("", "## Action Plan", "### Immediate (0–15 min)");
  for (const step of report.actionPlan.immediate) {
    lines.push(`1. **${step.title}** — ${step.detail} _(Why: ${step.rationale})_`);
  }

  lines.push("", "### Short-Term Coordination (15–60 min)");
  for (const step of report.actionPlan.coordination) {
    lines.push(`1. **${step.title}** — ${step.detail}`);
  }

  lines.push("", "### Do Not Do (Safety Guardrails)");
  for (const step of report.actionPlan.doNotDo) {
    lines.push(`- **${step.title}** — ${step.detail}`);
  }

  lines.push("", "## Verified Emergency & Relief Resources");
  for (const res of matchedResources) {
    lines.push(
      `- **${res.name}** — ${res.phone ? `Phone: ${res.phone}` : "Directory lookup"} | ${res.website} _(Source: ${res.verificationSource})_`,
    );
  }

  lines.push(
    "",
    "## 112 / 911 Dispatcher Call Script",
    `- **English**: ${report.dispatcherCallScript.english}`,
    `- **Hindi**: ${report.dispatcherCallScript.hindi}`,
    "",
    "---",
    `> ${report.limitationsNotice}`,
  );

  return lines.join("\n");
}
