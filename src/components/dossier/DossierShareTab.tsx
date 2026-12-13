import { useMemo, useState } from "react";
import { Check, ClipboardCopy, Download, FileText, Printer } from "lucide-react";
import { UI_COPY } from "@/lib/i18n";
import { formatMarkdownReport, formatWhatsAppDispatch } from "@/lib/report-formatter";
import type { AnalyzeResponsePayload, ReportLanguage, UiLocale } from "@/lib/types";

interface DossierShareTabProps {
  uiLocale: UiLocale;
  data: AnalyzeResponsePayload;
  defaultLanguage: ReportLanguage;
  copiedId: string | null;
  onCopyText: (id: string, value: string) => void;
}

export function DossierShareTab({
  uiLocale,
  data,
  defaultLanguage,
  copiedId,
  onCopyText,
}: DossierShareTabProps) {
  const copy = UI_COPY[uiLocale];
  const [shareLang, setShareLang] = useState<ReportLanguage>(defaultLanguage);

  const whatsappPreview = useMemo(
    () => formatWhatsAppDispatch(data, shareLang),
    [data, shareLang],
  );
  const markdownPreview = useMemo(() => formatMarkdownReport(data), [data]);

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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span id="dispatch-lang-label" className="text-[13px] font-medium text-[var(--text-secondary)]">
            {copy.dispatchLanguageLabel}:
          </span>
          <div
            role="group"
            aria-labelledby="dispatch-lang-label"
            className="inline-flex rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5"
          >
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
                aria-pressed={shareLang === opt.id}
                onClick={() => setShareLang(opt.id)}
                className={`calm-transition min-h-[28px] rounded-[6px] px-2.5 py-1 text-[12px] font-medium ${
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
            onClick={() => onCopyText("whatsapp", whatsappPreview)}
            className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] bg-[#1f1b16] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#352f28]"
          >
            {copiedId === "whatsapp" ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{copiedId === "whatsapp" ? copy.copied : copy.copyWhatsapp}</span>
          </button>

          <button
            type="button"
            onClick={() => onCopyText("markdown", markdownPreview)}
            className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <span>{copiedId === "markdown" ? copy.copied : copy.copyMarkdown}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadJsonReport(data)}
            className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
            <span>{copy.downloadJson}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <Printer className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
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
  );
}
