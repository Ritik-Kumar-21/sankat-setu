"use client";

import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Building2,
  Check,
  CheckSquare,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  Info,
  Loader2,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  ShieldCheck,
  Square,
} from "lucide-react";
import { VERIFIED_RESOURCES } from "@/data/verified-resources";
import { sanitizeTelHref } from "@/lib/api-helpers";
import {
  UI_COPY,
  URGENCY_META,
  getLocalizedCategory,
  getLocalizedResourceTag,
  getLocalizedUrgency,
} from "@/lib/i18n";
import { formatMarkdownReport, formatWhatsAppDispatch } from "@/lib/report-formatter";
import type {
  AnalyzeResponsePayload,
  FollowUpUpdatePayload,
  RegionCode,
  ReportLanguage,
  UiLocale,
  UrgencyLevel,
} from "@/lib/types";

type DossierTab = "summary" | "evidence" | "resources" | "report" | "followup";

interface TriageDossierProps {
  uiLocale: UiLocale;
  region: RegionCode;
  data: AnalyzeResponsePayload | null;
  reportLanguage: ReportLanguage;
  geminiConfigured: boolean;
  sessionApiKey: string;
  activeModel: string;
  onOpenSettings: () => void;
}

const URGENCY_STYLES: Record<UrgencyLevel, string> = {
  CRITICAL: "border-[#b91c1c]/25 bg-[#fef2f2] text-[#991b1b]",
  HIGH: "border-[#b45309]/25 bg-[#fffbeb] text-[#92400e]",
  MODERATE: "border-[#1d4ed8]/20 bg-[#eff6ff] text-[#1e40af]",
  LOW: "border-[#15803d]/20 bg-[#f0fdf4] text-[#166534]",
};

export function TriageDossier({
  uiLocale,
  region,
  data,
  reportLanguage,
  geminiConfigured,
  sessionApiKey,
  activeModel,
  onOpenSettings,
}: TriageDossierProps) {
  const copy = UI_COPY[uiLocale];
  const [activeTab, setActiveTab] = useState<DossierTab>("summary");
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [shareLang, setShareLang] = useState<ReportLanguage>(reportLanguage);
  const [showAllDirectory, setShowAllDirectory] = useState(false);

  // Follow-up coaching state
  const [followUpInput, setFollowUpInput] = useState("");
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [followUpResult, setFollowUpResult] = useState<FollowUpUpdatePayload | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  async function copyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  }

  function toggleStep(stepKey: string) {
    setCompletedSteps((prev) => ({
      ...prev,
      [stepKey]: !prev[stepKey],
    }));
  }

  function downloadJsonReport(payload: AnalyzeResponsePayload) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `sankatsetu-incident-${Date.now()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleFollowUpSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data || !followUpInput.trim()) return;

    setFollowUpLoading(true);
    setFollowUpError(null);
    try {
      const response = await fetch("/api/followup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(sessionApiKey ? { "x-gemini-api-key": sessionApiKey } : {}),
        },
        body: JSON.stringify({
          report: data.report,
          updateText: followUpInput.trim(),
          reportLanguage,
          model: activeModel,
        }),
      });
      const json = (await response.json()) as {
        update?: FollowUpUpdatePayload;
        error?: string;
      };
      if (!response.ok || !json.update) {
        setFollowUpError(json.error ?? "Unable to process follow-up update.");
        return;
      }
      setFollowUpResult(json.update);
    } catch {
      setFollowUpError("Network error while sending follow-up update.");
    } finally {
      setFollowUpLoading(false);
    }
  }

  const whatsappPreview = useMemo(
    () => (data ? formatWhatsAppDispatch(data, shareLang) : ""),
    [data, shareLang],
  );
  const markdownPreview = useMemo(
    () => (data ? formatMarkdownReport(data) : ""),
    [data],
  );

  const directoryForRegion = useMemo(
    () =>
      VERIFIED_RESOURCES.filter(
        (item) => item.region === region || item.region === "GLOBAL",
      ),
    [region],
  );

  if (!data) {
    return (
      <section className="flex min-h-[540px] flex-col justify-between rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 sm:p-8">
        <div className="my-auto max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
            <span>{copy.provenanceTitle}</span>
          </div>
          <h2 className="text-[22px] font-medium leading-snug text-[var(--text-primary)]">
            {copy.emptyTitle}
          </h2>
          <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
            {copy.emptyBody}
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <p className="text-[12px] font-semibold text-[var(--text-primary)]">
                1. Multimodal intake
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                Reads Hindi, Hinglish, and English text, street photos, screenshots, and voice memos.
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <p className="text-[12px] font-semibold text-[var(--text-primary)]">
                2. Fact vs. inference
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                Separates direct input evidence from AI hazard hypotheses and unanswered gaps.
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <p className="text-[12px] font-semibold text-[var(--text-primary)]">
                3. Verified bridge
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                Matches strictly against verified statutory helplines and established NGOs.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-8 border-t border-[var(--border-hairline)] pt-4 text-[12px] text-[var(--text-muted)]">
          {copy.safetyFooter}
        </p>
      </section>
    );
  }

  const { report, matchedResources, metadata } = data;
  const primaryContact = matchedResources.find((r) => r.phone !== null) ?? null;

  const immediateTotal = report.actionPlan.immediate.length;
  const immediateDoneCount = report.actionPlan.immediate.filter(
    (_, idx) => completedSteps[`imm-${idx}`],
  ).length;

  const tabs: Array<{ id: DossierTab; label: string }> = [
    { id: "summary", label: copy.tabSummary },
    { id: "evidence", label: copy.tabEvidence },
    {
      id: "resources",
      label: `${copy.tabResources} (${matchedResources.length})`,
    },
    { id: "report", label: copy.tabReport },
    { id: "followup", label: copy.tabFollowup },
  ];

  function handleTabKeyDown(event: React.KeyboardEvent, index: number) {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = tabs[nextIndex];
      if (targetTab) {
        setActiveTab(targetTab.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  }

  return (
    <section className="print-full animate-enter flex flex-col rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[0_1px_3px_rgba(31,27,22,0.04)]">
      {/* Preview warning banner if running without live Gemini API key */}
      {metadata.mode === "reference_preview" && (
        <div className="no-print flex flex-col gap-3 border-b border-[#b45309]/20 bg-[#fffbeb] px-5 py-3 text-[13px] text-[#78350f] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" strokeWidth={1.5} />
            <div className="leading-snug">
              <span className="font-semibold">{copy.previewNoticeTitle}: </span>
              <span>{copy.previewNoticeBody}</span>
            </div>
          </div>
          {!geminiConfigured && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="calm-transition shrink-0 self-start rounded-[8px] border border-[#b45309]/30 bg-white px-3 py-1.5 text-[12px] font-medium text-[#78350f] hover:bg-[#fef3c7] sm:self-center"
            >
              {copy.apiSettings}
            </button>
          )}
        </div>
      )}

      {/* Incident Header Banner */}
      <div className="border-b border-[var(--border-hairline)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-semibold ${URGENCY_STYLES[report.urgency]}`}
            >
              <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>{getLocalizedUrgency(report.urgency, uiLocale)}</span>
            </span>

            <span className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)]">
              {getLocalizedCategory(report.category, uiLocale)}
            </span>

            <span
              className={`rounded-[6px] border px-2.5 py-1 font-mono-tabular text-[11px] font-medium ${
                metadata.mode === "live_gemini"
                  ? "border-[#16a34a]/25 bg-[#f0fdf4] text-[#166534]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)]"
              }`}
            >
              {metadata.mode === "live_gemini"
                ? `${copy.liveBadge} · ${metadata.model}`
                : copy.previewBadge}
            </span>
          </div>

          {primaryContact?.phone && (
            <a
              href={sanitizeTelHref(primaryContact.phone)}
              className="calm-transition inline-flex items-center gap-2 rounded-[8px] bg-[#1f1b16] px-3 py-1.5 font-mono-tabular text-[13px] font-medium text-[#fdfbf7] hover:bg-[#352f28]"
            >
              <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>
                {primaryContact.phone} · {uiLocale === "hi" ? "आपात कॉल" : "Emergency dial"}
              </span>
            </a>
          )}
        </div>

        <h2 className="mt-4 text-[21px] font-semibold leading-snug text-[var(--text-primary)]">
          {uiLocale === "hi" && report.incidentTitleHi
            ? report.incidentTitleHi
            : report.incidentTitle}
        </h2>

        {uiLocale === "en" && report.incidentTitleHi && (
          <p className="mt-1 text-[15px] font-medium text-[var(--text-secondary)]">
            {report.incidentTitleHi}
          </p>
        )}

        <p className="mt-3 text-[14px] leading-relaxed text-[var(--text-primary)]">
          {uiLocale === "hi" && report.executiveSummaryHi
            ? report.executiveSummaryHi
            : report.executiveSummary}
        </p>

        {uiLocale === "en" && report.executiveSummaryHi && reportLanguage === "bilingual" && (
          <p className="mt-2 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3.5 py-2.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
            {report.executiveSummaryHi}
          </p>
        )}

        {/* Meta strip */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-hairline)] pt-3 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>
              {report.locationSummary.providedLocation ??
                (uiLocale === "hi"
                  ? "सटीक पता अपुष्ट — स्थानीय लैंडमार्क जांचें"
                  : "Exact address unconfirmed — verify landmark")}
            </span>
          </span>
          <span className="font-mono-tabular">
            {URGENCY_META[report.urgency][uiLocale === "hi" ? "windowHi" : "windowEn"]}
          </span>
          <span>
            {uiLocale === "hi" ? "भाषाएँ:" : "Detected:"} {report.detectedLanguages.join(", ")}
          </span>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Triage sections"
        className="no-print flex overflow-x-auto border-b border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 sm:px-6"
      >
        {tabs.map((tab, idx) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`tab-${tab.id}`}
              role="tab"
              aria-selected={active}
              aria-controls={`panel-${tab.id}`}
              tabIndex={active ? 0 : -1}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`calm-transition shrink-0 border-b-2 px-3.5 py-3 text-[13px] font-medium ${
                active
                  ? "border-[var(--accent)] text-[var(--text-primary)]"
                  : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div
        role="tabpanel"
        id={`panel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className="p-5 sm:p-6"
      >
        {activeTab === "summary" && (
          <div className="space-y-6">
            {/* Immediate Steps Checklist */}
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  {copy.immediateActions}
                </h3>
                <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">
                  {immediateDoneCount}/{immediateTotal} completed
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {report.actionPlan.immediate.map((step, idx) => {
                  const key = `imm-${idx}`;
                  const checked = Boolean(completedSteps[key]);
                  return (
                    <button
                      key={key}
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      onClick={() => toggleStep(key)}
                      className={`calm-transition flex w-full items-start gap-3 rounded-[12px] border p-3.5 text-left ${
                        checked
                          ? "border-[#16a34a]/25 bg-[#f0fdf4]/70"
                          : "border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <span className="mt-0.5 shrink-0 text-[var(--accent)]">
                        {checked ? (
                          <CheckSquare className="h-4 w-4 text-[#16a34a]" strokeWidth={1.75} />
                        ) : (
                          <Square className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-[14px] font-medium ${
                            checked
                              ? "text-[var(--text-secondary)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {step.title}
                        </p>
                        <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                          {step.detail}
                        </p>
                        <p className="mt-1.5 text-[12px] text-[var(--text-muted)]">
                          Why: {step.rationale}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Coordination + Do Not Do split */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {copy.coordinationActions}
                </h3>
                <ul className="mt-3 space-y-3">
                  {report.actionPlan.coordination.map((step, idx) => (
                    <li
                      key={idx}
                      className="border-l-2 border-[var(--border-strong)] pl-3"
                    >
                      <p className="text-[13px] font-medium text-[var(--text-primary)]">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                        {step.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[12px] border border-[#b91c1c]/20 bg-[#fef2f2]/60 p-4">
                <div className="flex items-center gap-2">
                  <Ban className="h-4 w-4 text-[#991b1b]" strokeWidth={1.75} />
                  <h3 className="text-[14px] font-semibold text-[#991b1b]">
                    {copy.avoidActions}
                  </h3>
                </div>
                <ul className="mt-3 space-y-3">
                  {report.actionPlan.doNotDo.map((step, idx) => (
                    <li key={idx} className="border-l-2 border-[#b91c1c]/35 pl-3">
                      <p className="text-[13px] font-medium text-[#7f1d1d]">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-[#991b1b]">
                        {step.detail}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Bilingual Dispatcher Call Script */}
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/55 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {copy.callScriptTitle}
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(
                      "call-script",
                      `EN: ${report.dispatcherCallScript.english}\n\nHI: ${report.dispatcherCallScript.hindi}`,
                    )
                  }
                  className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-page)]"
                >
                  {copiedId === "call-script" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#16a34a]" />
                      <span>{copy.copied}</span>
                    </>
                  ) : (
                    <>
                      <ClipboardCopy className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      <span>{copy.copyScript}</span>
                    </>
                  )}
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-3">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    English
                  </span>
                  <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-primary)]">
                    {report.dispatcherCallScript.english}
                  </p>
                </div>
                <div className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-3">
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    हिन्दी (Hindi)
                  </span>
                  <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-primary)]">
                    {report.dispatcherCallScript.hindi}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "evidence" && (
          <div className="space-y-6">
            <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 px-3.5 py-2.5 text-[12px] text-[var(--text-secondary)]">
              {copy.provenanceRule}
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {/* Observed Facts */}
              <div className="rounded-[12px] border border-[#16a34a]/25 bg-[#f0fdf4]/50 p-4">
                <h3 className="text-[14px] font-semibold text-[#166534]">
                  {copy.observedEvidence}
                </h3>
                <ul className="mt-3 space-y-3">
                  {report.confirmedFacts.map((fact, idx) => (
                    <li
                      key={idx}
                      className="rounded-[8px] border border-[#16a34a]/20 bg-white p-3"
                    >
                      <span className="inline-block rounded-[4px] bg-[#f0fdf4] px-1.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#166534]">
                        {fact.source}
                      </span>
                      <p className="mt-1.5 text-[13px] font-medium text-[var(--text-primary)]">
                        {fact.statement}
                      </p>
                      <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                        Evidence: &ldquo;{fact.exactEvidence}&rdquo;
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              {/* AI-Inferred Risks */}
              <div className="rounded-[12px] border border-[#b45309]/25 bg-[#fffbeb]/60 p-4">
                <h3 className="text-[14px] font-semibold text-[#92400e]">
                  {copy.inferredRisks}
                </h3>
                <ul className="mt-3 space-y-3">
                  {report.aiInferredRisks.map((item, idx) => (
                    <li
                      key={idx}
                      className="rounded-[8px] border border-[#b45309]/20 bg-white p-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium ${URGENCY_STYLES[item.severity]}`}
                        >
                          {item.severity}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          confidence: {item.confidence}
                        </span>
                      </div>
                      <p className="mt-1.5 text-[13px] font-medium text-[var(--text-primary)]">
                        {item.risk}
                      </p>
                      <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                        {item.reasoning}
                      </p>
                      <p className="mt-1.5 flex items-start gap-1.5 text-[12px] font-medium text-[#92400e]">
                        <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>Verify: {item.verificationQuestion}</span>
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Audio Transcripts */}
            {report.audioTranscripts.length > 0 && (
              <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {copy.audioTranscripts}
                </h3>
                <div className="mt-3 space-y-3">
                  {report.audioTranscripts.map((t, idx) => (
                    <div
                      key={idx}
                      className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-3.5"
                    >
                      <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
                        <span className="font-mono-tabular">
                          Audio #{t.attachmentIndex + 1} · {t.detectedLanguage}
                        </span>
                        <span>{t.clarityNote}</span>
                      </div>
                      <p className="mt-2 text-[14px] font-medium text-[var(--text-primary)]">
                        {t.originalTranscript}
                      </p>
                      <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
                        Translation: {t.translatedText}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Visual Observations */}
            {report.visualObservations.length > 0 && (
              <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {copy.visualObservations}
                </h3>
                <div className="mt-3 space-y-3">
                  {report.visualObservations.map((v, idx) => (
                    <div
                      key={idx}
                      className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-3.5"
                    >
                      <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                        Image #{v.attachmentIndex + 1}
                      </p>
                      <p className="mt-1 text-[13px] font-medium text-[var(--text-primary)]">
                        {v.summary}
                      </p>
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-[var(--text-secondary)]">
                        {v.observableIndicators.map((ind, i) => (
                          <li key={i}>{ind}</li>
                        ))}
                      </ul>
                      <p className="mt-2.5 rounded-[6px] bg-[var(--bg-raised)] px-2.5 py-1.5 text-[12px] text-[var(--text-secondary)]">
                        <span className="font-medium text-[var(--text-primary)]">
                          {copy.cannotConfirm}:{" "}
                        </span>
                        {v.cannotConfirmFromImage}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Missing Critical Information */}
            {report.informationGaps.length > 0 && (
              <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                  {copy.infoGaps}
                </h3>
                <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-[13px] text-[var(--text-secondary)]">
                  {report.informationGaps.map((gap, idx) => (
                    <li key={idx}>{gap}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === "resources" && (
          <div className="space-y-5">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                {copy.verifiedContactsTitle}
              </h3>
              <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                {copy.verifiedContactsSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {matchedResources.map((res) => (
                <article
                  key={res.id}
                  className="flex flex-col justify-between rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#16a34a]/25 bg-[#f0fdf4] px-1.5 py-0.5 text-[11px] font-medium text-[#166534]">
                          <ShieldCheck className="h-3 w-3" />
                          <span>
                            {res.type === "statutory_helpline"
                              ? uiLocale === "hi"
                                ? "वैधानिक हेल्पलाइन"
                                : "Statutory Helpline"
                              : res.type === "government_portal"
                                ? uiLocale === "hi"
                                  ? "आधिकारिक पोर्टल"
                                  : "Official Portal"
                                : uiLocale === "hi"
                                  ? "सत्यापित संस्था"
                                  : "Verified NGO"}
                          </span>
                        </span>
                        <h4 className="mt-2 text-[14px] font-semibold text-[var(--text-primary)]">
                          {uiLocale === "hi" ? res.nameHi : res.name}
                        </h4>
                      </div>

                      {res.phone && (
                        <a
                          href={sanitizeTelHref(res.phone)}
                          className="calm-transition shrink-0 rounded-[8px] bg-[#1f1b16] px-3 py-1.5 font-mono-tabular text-[14px] font-medium text-[#fdfbf7] hover:bg-[#352f28]"
                        >
                          {res.phone}
                          <span className="sr-only"> — Call {res.name}</span>
                        </a>
                      )}
                    </div>

                    <p className="mt-2 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {uiLocale === "hi" ? res.descriptionHi : res.description}
                    </p>

                    {uiLocale === "en" && res.phoneNote && (
                      <p className="mt-2 text-[12px] text-[var(--text-muted)]">
                        {res.phoneNote}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {res.matchedReasons.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-[4px] border border-[var(--border-hairline)] bg-white px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                        >
                          {getLocalizedResourceTag(tag, uiLocale)}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3 text-[11px] text-[var(--text-muted)]">
                    <span>
                      {res.coverage} · {res.availability}
                    </span>
                    <a
                      href={res.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                    >
                      <span>{res.website.replace(/^https?:\/\//, "")}</span>
                      <span className="sr-only"> — {res.name} (opens in new tab)</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </div>

                  {res.requiresLocalLookup && (
                    <p className="mt-2 text-[11px] text-[#92400e]">
                      {copy.localLookupNote}
                    </p>
                  )}
                </article>
              ))}
            </div>

            <div className="border-t border-[var(--border-hairline)] pt-4">
              <button
                type="button"
                onClick={() => setShowAllDirectory((prev) => !prev)}
                className="calm-transition inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
              >
                <Building2 className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
                <span>
                  {showAllDirectory
                    ? `Hide full ${region} verified directory`
                    : `Browse full ${region} verified directory (${directoryForRegion.length})`}
                </span>
              </button>

              {showAllDirectory && (
                <div className="mt-3 overflow-x-auto rounded-[10px] border border-[var(--border-hairline)] bg-white">
                  <table className="w-full border-collapse text-left text-[12px]">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 text-[var(--text-secondary)]">
                        <th className="px-3 py-2 font-medium">Organization / Service</th>
                        <th className="px-3 py-2 font-medium">Number</th>
                        <th className="px-3 py-2 font-medium">Source</th>
                      </tr>
                    </thead>
                    <tbody>
                      {directoryForRegion.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-[var(--border-hairline)] last:border-none"
                        >
                          <td className="px-3 py-2 font-medium text-[var(--text-primary)]">
                            {uiLocale === "hi" ? item.nameHi : item.name}
                          </td>
                          <td className="px-3 py-2 font-mono-tabular text-[var(--text-primary)]">
                            {item.phone ?? "Portal lookup"}
                          </td>
                          <td className="px-3 py-2 text-[var(--text-secondary)]">
                            <a
                              href={item.verificationUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="underline decoration-[var(--border-strong)] hover:text-[var(--accent)]"
                            >
                              {item.verificationSource}
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "report" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[13px] font-medium text-[var(--text-secondary)]">
                  Dispatch language:
                </span>
                <div className="inline-flex rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5">
                  {(
                    [
                      { id: "en", label: "English" },
                      { id: "hi", label: "हिन्दी" },
                      { id: "bilingual", label: "Bilingual" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setShareLang(opt.id)}
                      className={`calm-transition rounded-[6px] px-2.5 py-1 text-[12px] font-medium ${
                        shareLang === opt.id
                          ? "bg-white text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void copyText("whatsapp", whatsappPreview)}
                  className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] bg-[#1f1b16] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#352f28]"
                >
                  {copiedId === "whatsapp" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <ClipboardCopy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === "whatsapp" ? copy.copied : copy.copyWhatsapp}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void copyText("markdown", markdownPreview)}
                  className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  <FileText className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>{copiedId === "markdown" ? copy.copied : copy.copyMarkdown}</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadJsonReport(data)}
                  className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>{copy.downloadJson}</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                >
                  <Printer className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <span>{copy.printBrief}</span>
                </button>
              </div>
            </div>

            <pre
              tabIndex={0}
              aria-label="Shareable incident dispatch preview"
              className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4 font-mono-tabular text-[12px] leading-relaxed text-[var(--text-primary)]"
            >
              {whatsappPreview}
            </pre>
          </div>
        )}

        {activeTab === "followup" && (
          <div className="space-y-4">
            <form onSubmit={(e) => void handleFollowUpSubmit(e)} className="space-y-3">
              <label
                htmlFor="followup-input"
                className="block text-[14px] font-semibold text-[var(--text-primary)]"
              >
                {copy.followupTitle}
              </label>
              <textarea
                id="followup-input"
                rows={3}
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                placeholder={copy.followupPlaceholder}
                className="w-full rounded-[10px] border border-[var(--border-strong)] bg-white p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-muted)]">
                  {geminiConfigured
                    ? `Live Gemini coaching (${activeModel})`
                    : "Requires Gemini API key in .env.local or Settings"}
                </span>
                <button
                  type="submit"
                  disabled={followUpLoading || !followUpInput.trim()}
                  className="calm-transition inline-flex items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:opacity-50"
                >
                  {followUpLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <MessageSquare className="h-4 w-4" strokeWidth={1.5} />
                  )}
                  <span>{copy.followupSend}</span>
                </button>
              </div>
            </form>

            {followUpError && (
              <div className="rounded-[10px] border border-[#b91c1c]/25 bg-[#fef2f2] px-3 py-2 text-[12px] text-[#991b1b]">
                {followUpError}
              </div>
            )}

            {followUpResult && (
              <div className="space-y-4 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                    Updated assessment
                  </span>
                  {followUpResult.urgencyChangedTo && (
                    <span
                      className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${URGENCY_STYLES[followUpResult.urgencyChangedTo]}`}
                    >
                      Urgency → {followUpResult.urgencyChangedTo}
                    </span>
                  )}
                </div>
                <p className="text-[13px] leading-relaxed text-[var(--text-primary)]">
                  {followUpResult.updatedSituationSummary}
                </p>
                <p className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[13px] text-[var(--text-secondary)]">
                  <strong className="font-medium text-[var(--text-primary)]">Guidance: </strong>
                  {followUpResult.clarificationAnswer}
                </p>
                {followUpResult.newImmediateSteps.length > 0 && (
                  <ul className="space-y-2">
                    {followUpResult.newImmediateSteps.map((s, idx) => (
                      <li
                        key={idx}
                        className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[12px]"
                      >
                        <p className="font-semibold text-[var(--text-primary)]">{s.title}</p>
                        <p className="mt-0.5 text-[var(--text-secondary)]">{s.detail}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  <div className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[12px]">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Updated English Script
                    </span>
                    <p className="mt-1 text-[var(--text-primary)]">
                      {followUpResult.updatedCallScript.english}
                    </p>
                  </div>
                  <div className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[12px]">
                    <span className="text-[11px] text-[var(--text-muted)]">
                      अपडेट हिंदी स्क्रिप्ट
                    </span>
                    <p className="mt-1 text-[var(--text-primary)]">
                      {followUpResult.updatedCallScript.hindi}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Provenance & Safety Notice */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-page)] px-5 py-3 text-[12px] text-[var(--text-muted)] sm:px-6">
        <p>{report.limitationsNotice}</p>
        <p className="mt-1">{copy.safetyFooter}</p>
      </footer>
    </section>
  );
}
