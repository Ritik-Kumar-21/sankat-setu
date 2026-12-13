"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Info, Loader2, MapPin, Phone, ShieldAlert, ShieldCheck } from "lucide-react";
import {
  DossierOverviewTab,
  URGENCY_STYLES,
} from "@/components/dossier/DossierOverviewTab";
import { sanitizeTelHref } from "@/lib/errors";
import {
  UI_COPY,
  URGENCY_META,
  getLocalizedCategory,
  getLocalizedUrgency,
} from "@/lib/i18n";
import type {
  AnalyzeResponsePayload,
  RegionCode,
  ReportLanguage,
  UiLocale,
} from "@/lib/types";

const DossierEvidenceTab = dynamic(
  () => import("@/components/dossier/DossierEvidenceTab").then((m) => m.DossierEvidenceTab),
  { loading: () => <TabLoadingFallback /> },
);
const DossierResourcesTab = dynamic(
  () => import("@/components/dossier/DossierResourcesTab").then((m) => m.DossierResourcesTab),
  { loading: () => <TabLoadingFallback /> },
);
const DossierShareTab = dynamic(
  () => import("@/components/dossier/DossierShareTab").then((m) => m.DossierShareTab),
  { loading: () => <TabLoadingFallback /> },
);
const DossierFollowupTab = dynamic(
  () => import("@/components/dossier/DossierFollowupTab").then((m) => m.DossierFollowupTab),
  { loading: () => <TabLoadingFallback /> },
);

function TabLoadingFallback() {
  return (
    <div className="flex items-center gap-2 py-8 text-[13px] text-[var(--text-secondary)]">
      <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
      <span>...</span>
    </div>
  );
}

type DossierTab = "summary" | "evidence" | "resources" | "report" | "followup";

interface TriageDossierProps {
  uiLocale: UiLocale;
  region: RegionCode;
  data: AnalyzeResponsePayload | null;
  reportLanguage: ReportLanguage;
  geminiConfigured: boolean;
  sessionApiKey: string;
  activeModel: string;
  isAnalyzing?: boolean;
  onOpenSettings: () => void;
}

const URGENCY_BANNER_CONFIG: Partial<
  Record<
    "CRITICAL" | "HIGH",
    { className: string; en: string; hi: string }
  >
> = {
  CRITICAL: {
    className: "border-[#b91c1c]/20 bg-[#fef2f2] text-[#991b1b]",
    en: "Critical priority: AI triage does not replace professional emergency responders. Call 112 (India), 911 (US), or local statutory emergency dispatch immediately.",
    hi: "गंभीर आपातकाल: AI विश्लेषण आधिकारिक मदद का विकल्प नहीं है। तुरंत 112 या स्थानीय आपात सेवा पर कॉल करें।",
  },
  HIGH: {
    className: "border-[#b45309]/20 bg-[#fffbeb] text-[#92400e]",
    en: "High priority: AI suggestions do not replace professional responders. Contact verified statutory authorities promptly and verify local hazards on site.",
    hi: "उच्च प्राथमिकता: AI सुझाव पेशेवर आपात सेवाओं का विकल्प नहीं हैं। कृपया नीचे दिए गए सत्यापित नंबरों पर शीघ्र संपर्क करें।",
  },
};

export function TriageDossier({
  uiLocale,
  region,
  data,
  reportLanguage,
  geminiConfigured,
  sessionApiKey,
  activeModel,
  isAnalyzing = false,
  onOpenSettings,
}: TriageDossierProps) {
  const copy = UI_COPY[uiLocale];
  const [activeTab, setActiveTab] = useState<DossierTab>("summary");
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyText = useCallback(async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(
        () => setCopiedId((prev) => (prev === id ? null : prev)),
        1800,
      );
    } catch {
      // Clipboard blocked in restricted browser contexts
    }
  }, []);

  const toggleStep = useCallback((stepKey: string) => {
    setCompletedSteps((prev) => ({
      ...prev,
      [stepKey]: !prev[stepKey],
    }));
  }, []);

  if (isAnalyzing) {
    return (
      <section
        aria-live="polite"
        aria-busy="true"
        className="flex min-h-[540px] flex-col justify-between rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 sm:p-8"
      >
        <div className="my-auto max-w-lg space-y-4">
          <div className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
            <span>{copy.analyzingAction}</span>
          </div>
          <h2 className="text-[20px] font-medium text-[var(--text-primary)]">
            {copy.analyzingHeading} ({activeModel})
          </h2>
          <ol className="space-y-2 text-[13px] text-[var(--text-secondary)]">
            <li>{copy.analyzingStep1}</li>
            <li>{copy.analyzingStep2}</li>
            <li>{copy.analyzingStep3}</li>
          </ol>
        </div>
        <p className="border-t border-[var(--border-hairline)] pt-4 text-[12px] text-[var(--text-muted)]">
          {copy.safetyFooter}
        </p>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="flex min-h-[540px] flex-col justify-between rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 sm:p-8">
        <div className="my-auto max-w-xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[12px] font-medium text-[var(--text-secondary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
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
                {copy.emptyStep1Title}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                {copy.emptyStep1Body}
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <p className="text-[12px] font-semibold text-[var(--text-primary)]">
                {copy.emptyStep2Title}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                {copy.emptyStep2Body}
              </p>
            </div>
            <div className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5">
              <p className="text-[12px] font-semibold text-[var(--text-primary)]">
                {copy.emptyStep3Title}
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                {copy.emptyStep3Body}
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
      {metadata.mode === "reference_preview" && (
        <div className="no-print flex flex-col gap-3 border-b border-[#b45309]/20 bg-[#fffbeb] px-5 py-3 text-[13px] text-[#78350f] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" strokeWidth={1.5} aria-hidden="true" />
            <div className="leading-snug">
              <span className="font-semibold">{copy.previewNoticeTitle}: </span>
              <span>{copy.previewNoticeBody}</span>
            </div>
          </div>
          {!geminiConfigured && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="calm-transition min-h-[32px] shrink-0 self-start rounded-[8px] border border-[#b45309]/30 bg-white px-3 py-1.5 text-[12px] font-medium text-[#78350f] hover:bg-[#fef3c7] sm:self-center"
            >
              {copy.apiSettings}
            </button>
          )}
        </div>
      )}

      {(() => {
        const banner =
          report.urgency === "CRITICAL" || report.urgency === "HIGH"
            ? URGENCY_BANNER_CONFIG[report.urgency]
            : undefined;
        if (!banner) return null;
        return (
          <div className={`no-print flex items-center gap-2.5 border-b px-5 py-2.5 text-[12px] font-medium ${banner.className}`}>
            <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>{banner[uiLocale]}</span>
          </div>
        );
      })()}

      {/* Incident Header Banner */}
      <div className="border-b border-[var(--border-hairline)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[12px] font-semibold ${URGENCY_STYLES[report.urgency]}`}
            >
              <AlertTriangle className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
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
              className="calm-transition inline-flex min-h-[34px] items-center gap-2 rounded-[8px] bg-[#1f1b16] px-3 py-1.5 font-mono-tabular text-[13px] font-medium text-[#fdfbf7] hover:bg-[#352f28]"
            >
              <Phone className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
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

        {report.urgencyRationale && (
          <p className="mt-2.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
            <span className="font-medium text-[var(--text-primary)]">
              {uiLocale === "hi" ? "तात्कालिकता आधार: " : "Urgency basis: "}
            </span>
            {report.urgencyRationale}
          </p>
        )}

        {/* Meta strip */}
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[var(--border-hairline)] pt-3 text-[12px] text-[var(--text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[var(--text-muted)]" strokeWidth={1.5} aria-hidden="true" />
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
          {report.locationSummary.extractedLandmarks.length > 0 && (
            <span>
              {copy.landmarksPrefix}: {report.locationSummary.extractedLandmarks.join(" · ")}
            </span>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label={uiLocale === "hi" ? "विश्लेषण अनुभाग" : "Triage sections"}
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
              className={`calm-transition min-h-[44px] shrink-0 border-b-2 px-3.5 py-3 text-[13px] font-medium ${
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
          <DossierOverviewTab
            uiLocale={uiLocale}
            report={report}
            completedSteps={completedSteps}
            onToggleStep={toggleStep}
            copiedId={copiedId}
            onCopyText={(id, val) => void handleCopyText(id, val)}
          />
        )}

        {activeTab === "evidence" && (
          <DossierEvidenceTab uiLocale={uiLocale} report={report} />
        )}

        {activeTab === "resources" && (
          <DossierResourcesTab
            uiLocale={uiLocale}
            region={region}
            matchedResources={matchedResources}
            authorityRoles={report.authorityRolesToContact}
          />
        )}

        {activeTab === "report" && (
          <DossierShareTab
            uiLocale={uiLocale}
            data={data}
            defaultLanguage={reportLanguage}
            copiedId={copiedId}
            onCopyText={(id, val) => void handleCopyText(id, val)}
          />
        )}

        {activeTab === "followup" && (
          <DossierFollowupTab
            uiLocale={uiLocale}
            report={report}
            reportLanguage={reportLanguage}
            geminiConfigured={geminiConfigured}
            sessionApiKey={sessionApiKey}
            activeModel={activeModel}
          />
        )}
      </div>

      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-page)] px-5 py-3 text-[12px] text-[var(--text-muted)] sm:px-6">
        <p>{report.limitationsNotice}</p>
        <p className="mt-1">{copy.safetyFooter}</p>
      </footer>
    </section>
  );
}
