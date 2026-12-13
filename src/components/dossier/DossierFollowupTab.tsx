import { useEffect, useRef, useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { URGENCY_STYLES } from "@/components/dossier/DossierOverviewTab";
import { UI_COPY } from "@/lib/i18n";
import type {
  FollowUpUpdatePayload,
  ReportLanguage,
  TriageReport,
  UiLocale,
} from "@/lib/types";

interface DossierFollowupTabProps {
  uiLocale: UiLocale;
  report: TriageReport;
  reportLanguage: ReportLanguage;
  geminiConfigured: boolean;
  sessionApiKey: string;
  activeModel: string;
}

export function DossierFollowupTab({
  uiLocale,
  report,
  reportLanguage,
  geminiConfigured,
  sessionApiKey,
  activeModel,
}: DossierFollowupTabProps) {
  const copy = UI_COPY[uiLocale];
  const [followUpInput, setFollowUpInput] = useState("");
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [followUpResult, setFollowUpResult] = useState<FollowUpUpdatePayload | null>(null);

  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleFollowUpSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = followUpInput.trim();
    if (!trimmed || inFlightRef.current) return;

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setFollowUpError("Network disconnected. Reconnect to send live updates, or call 112 / 911 directly.");
      return;
    }

    inFlightRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setFollowUpLoading(true);
    setFollowUpError(null);

    try {
      const response = await fetch("/api/followup", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(sessionApiKey ? { "x-gemini-api-key": sessionApiKey } : {}),
        },
        body: JSON.stringify({
          report,
          updateText: trimmed,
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
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setFollowUpError("Network error while sending follow-up update. Check connection and retry.");
    } finally {
      inFlightRef.current = false;
      setFollowUpLoading(false);
    }
  }

  return (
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
          aria-invalid={Boolean(followUpError)}
          aria-describedby={followUpError ? "followup-error-alert" : undefined}
          onChange={(e) => setFollowUpInput(e.target.value)}
          placeholder={copy.followupPlaceholder}
          className="w-full rounded-[10px] border border-[var(--border-strong)] bg-white p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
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
            className="calm-transition inline-flex min-h-[36px] items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 py-2 text-[13px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {followUpLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <MessageSquare className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{copy.followupSend}</span>
          </button>
        </div>
      </form>

      {followUpError && (
        <div
          id="followup-error-alert"
          role="alert"
          className="rounded-[10px] border border-[#b91c1c]/25 bg-[#fef2f2] px-3 py-2 text-[12px] text-[#991b1b]"
        >
          {followUpError}
        </div>
      )}

      {followUpResult && (
        <div
          role="status"
          aria-live="polite"
          className="space-y-4 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4"
        >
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
              <span className="text-[11px] text-[var(--text-muted)]">Updated English Script</span>
              <p className="mt-1 text-[var(--text-primary)]">
                {followUpResult.updatedCallScript.english}
              </p>
            </div>
            <div className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[12px]">
              <span className="text-[11px] text-[var(--text-muted)]">अपडेट हिंदी स्क्रिप्ट</span>
              <p className="mt-1 text-[var(--text-primary)]">
                {followUpResult.updatedCallScript.hindi}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
