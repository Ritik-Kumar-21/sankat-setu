import { Ban, Check, CheckSquare, ClipboardCopy, Square } from "lucide-react";
import { UI_COPY } from "@/lib/i18n";
import type { TriageReport, UiLocale, UrgencyLevel } from "@/lib/types";

export const URGENCY_STYLES: Record<UrgencyLevel, string> = {
  CRITICAL: "border-[#b91c1c]/25 bg-[#fef2f2] text-[#991b1b]",
  HIGH: "border-[#b45309]/25 bg-[#fffbeb] text-[#92400e]",
  MODERATE: "border-[#1d4ed8]/20 bg-[#eff6ff] text-[#1e40af]",
  LOW: "border-[#15803d]/20 bg-[#f0fdf4] text-[#166534]",
};

interface DossierOverviewTabProps {
  uiLocale: UiLocale;
  report: TriageReport;
  completedSteps: Record<string, boolean>;
  onToggleStep: (key: string) => void;
  copiedId: string | null;
  onCopyText: (id: string, value: string) => void;
}

export function DossierOverviewTab({
  uiLocale,
  report,
  completedSteps,
  onToggleStep,
  copiedId,
  onCopyText,
}: DossierOverviewTabProps) {
  const copy = UI_COPY[uiLocale];
  const immediateTotal = report.actionPlan.immediate.length;
  const immediateDoneCount = report.actionPlan.immediate.filter(
    (_, idx) => completedSteps[`imm-${idx}`],
  ).length;

  return (
    <div className="space-y-6">
      {/* Immediate Steps Checklist */}
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
            {copy.immediateActions}
          </h3>
          <span className="font-mono-tabular text-[12px] text-[var(--text-muted)]">
            {immediateDoneCount}/{immediateTotal} {copy.completedSuffix}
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
                onClick={() => onToggleStep(key)}
                className={`calm-transition flex w-full items-start gap-3 rounded-[12px] border p-3.5 text-left ${
                  checked
                    ? "border-[#16a34a]/25 bg-[#f0fdf4]/70"
                    : "border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--border-strong)]"
                }`}
              >
                <span className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true">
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
                    {copy.reasonLabel}: {step.rationale}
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
            {report.actionPlan.coordination.map((step) => (
              <li
                key={`coord-${step.title}`}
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
            <Ban className="h-4 w-4 text-[#991b1b]" strokeWidth={1.75} aria-hidden="true" />
            <h3 className="text-[14px] font-semibold text-[#991b1b]">
              {copy.avoidActions}
            </h3>
          </div>
          <ul className="mt-3 space-y-3">
            {report.actionPlan.doNotDo.map((step) => (
              <li
                key={`avoid-${step.title}`}
                className="border-l-2 border-[#b91c1c]/35 pl-3"
              >
                <p className="text-[13px] font-medium text-[#7f1d1d]">{step.title}</p>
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
              onCopyText(
                "call-script",
                `EN: ${report.dispatcherCallScript.english}\n\nHI: ${report.dispatcherCallScript.hindi}`,
              )
            }
            className="calm-transition inline-flex min-h-[32px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-page)]"
          >
            {copiedId === "call-script" ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#16a34a]" aria-hidden="true" />
                <span>{copy.copied}</span>
              </>
            ) : (
              <>
                <ClipboardCopy className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                <span>{copy.copyScript}</span>
              </>
            )}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-3">
            <span className="text-[11px] font-medium text-[var(--text-muted)]">English</span>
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
  );
}
