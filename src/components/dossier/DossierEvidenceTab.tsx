import { HelpCircle } from "lucide-react";
import { URGENCY_STYLES } from "@/components/dossier/DossierOverviewTab";
import { UI_COPY, getLocalizedConfidence, getLocalizedUrgency } from "@/lib/i18n";
import type { TriageReport, UiLocale } from "@/lib/types";

interface DossierEvidenceTabProps {
  uiLocale: UiLocale;
  report: TriageReport;
}

export function DossierEvidenceTab({ uiLocale, report }: DossierEvidenceTabProps) {
  const copy = UI_COPY[uiLocale];

  return (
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
            {report.confirmedFacts.map((fact) => (
              <li
                key={`fact-${fact.source}-${fact.statement}`}
                className="rounded-[8px] border border-[#16a34a]/20 bg-white p-3"
              >
                <span className="inline-block rounded-[4px] bg-[#f0fdf4] px-1.5 py-0.5 font-mono-tabular text-[11px] font-medium text-[#166534]">
                  {fact.source}
                </span>
                <p className="mt-1.5 text-[13px] font-medium text-[var(--text-primary)]">
                  {fact.statement}
                </p>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                  {copy.evidenceQuotePrefix}: &ldquo;{fact.exactEvidence}&rdquo;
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
            {report.aiInferredRisks.map((item) => (
              <li
                key={`risk-${item.severity}-${item.risk}`}
                className="rounded-[8px] border border-[#b45309]/20 bg-white p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium ${URGENCY_STYLES[item.severity]}`}
                  >
                    {getLocalizedUrgency(item.severity, uiLocale)}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {copy.confidenceLabel}: {getLocalizedConfidence(item.confidence, uiLocale)}
                  </span>
                </div>
                <p className="mt-1.5 text-[13px] font-medium text-[var(--text-primary)]">
                  {item.risk}
                </p>
                <p className="mt-1 text-[12px] text-[var(--text-secondary)]">{item.reasoning}</p>
                <p className="mt-1.5 flex items-start gap-1.5 text-[12px] font-medium text-[#92400e]">
                  <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.verifyPrefix}: {item.verificationQuestion}</span>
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
            {report.audioTranscripts.map((t) => (
              <div
                key={`audio-${t.attachmentIndex}-${t.originalTranscript}`}
                className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-3.5"
              >
                <div className="flex items-center justify-between text-[12px] text-[var(--text-muted)]">
                  <span className="font-mono-tabular">
                    {copy.audioItemLabel} #{t.attachmentIndex + 1} · {t.detectedLanguage}
                  </span>
                  <span>{t.clarityNote}</span>
                </div>
                <p className="mt-2 text-[14px] font-medium text-[var(--text-primary)]">
                  {t.originalTranscript}
                </p>
                <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">
                  {copy.translationPrefix}: {t.translatedText}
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
            {report.visualObservations.map((v) => (
              <div
                key={`visual-${v.attachmentIndex}-${v.summary}`}
                className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-3.5"
              >
                <p className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {copy.imageItemLabel} #{v.attachmentIndex + 1}
                </p>
                <p className="mt-1 text-[13px] font-medium text-[var(--text-primary)]">
                  {v.summary}
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] text-[var(--text-secondary)]">
                  {v.observableIndicators.map((ind) => (
                    <li key={ind}>{ind}</li>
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
            {report.informationGaps.map((gap) => (
              <li key={gap}>{gap}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
