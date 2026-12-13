import { useEffect, useRef, useState } from "react";
import { Loader2, MessageSquare } from "lucide-react";
import { URGENCY_STYLES } from "@/components/dossier/DossierOverviewTab";
import { UI_COPY, getLocalizedUrgency } from "@/lib/i18n";
import type {
  FollowUpUpdatePayload,
  ReportLanguage,
  TriageReport,
  UiLocale,
} from "@/lib/types";

const FOLLOWUP_TIMEOUT_MS = 45_000;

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
  const [statusNotice, setStatusNotice] = useState("");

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
      setFollowUpError(
        uiLocale === "hi"
          ? "इंटरनेट कनेक्शन बंद है। लाइव अपडेट के लिए पुनः जुड़ें या सीधे 112 / 911 पर कॉल करें।"
          : "Network disconnected. Reconnect to send live updates, or call 112 / 911 directly.",
      );
      return;
    }

    inFlightRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), FOLLOWUP_TIMEOUT_MS);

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
        setFollowUpError(
          json.error ??
            (uiLocale === "hi"
              ? "फ़ॉलो-अप अपडेट प्रोसेस नहीं हो सका।"
              : "Unable to process follow-up update."),
        );
        return;
      }
      setFollowUpResult(json.update);
      setStatusNotice(
        uiLocale === "hi"
          ? "फ़ील्ड अपडेट आकलन तैयार है।"
          : "Updated field assessment ready.",
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        if (abortRef.current === controller) {
          setFollowUpError(
            uiLocale === "hi"
              ? "फ़ॉलो-अप अनुरोध समय-सीमा से अधिक हो गया। कृपया पुनः प्रयास करें।"
              : "Follow-up request timed out. Please retry.",
          );
        }
        return;
      }
      setFollowUpError(
        uiLocale === "hi"
          ? "फ़ॉलो-अप भेजते समय नेटवर्क त्रुटि हुई। कनेक्शन जांचकर पुनः प्रयास करें।"
          : "Network error while sending follow-up update. Check connection and retry.",
      );
    } finally {
      window.clearTimeout(timeoutId);
      inFlightRef.current = false;
      setFollowUpLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="sr-only" role="status" aria-live="polite">
        {statusNotice}
      </div>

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
          maxLength={4000}
          value={followUpInput}
          aria-invalid={Boolean(followUpError)}
          aria-describedby={followUpError ? "followup-error-alert" : undefined}
          onChange={(e) => setFollowUpInput(e.target.value)}
          placeholder={copy.followupPlaceholder}
          className="w-full rounded-[10px] border border-[var(--border-strong)] bg-white p-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[12px] text-[var(--text-muted)]">
            {geminiConfigured ? `${copy.liveBadge} (${activeModel})` : copy.followupKeyHint}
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
        <div className="space-y-4 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-[var(--text-primary)]">
              {copy.followupUpdatedTitle}
            </span>
            {followUpResult.urgencyChangedTo && (
              <span
                className={`rounded-[4px] border px-2 py-0.5 text-[11px] font-medium ${URGENCY_STYLES[followUpResult.urgencyChangedTo]}`}
              >
                {getLocalizedUrgency(followUpResult.urgencyChangedTo, uiLocale)}
              </span>
            )}
          </div>
          <p className="text-[13px] leading-relaxed text-[var(--text-primary)]">
            {followUpResult.updatedSituationSummary}
          </p>
          <p className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[13px] text-[var(--text-secondary)]">
            <strong className="font-medium text-[var(--text-primary)]">
              {copy.followupGuidanceLabel}:{" "}
            </strong>
            {followUpResult.clarificationAnswer}
          </p>
          {followUpResult.newImmediateSteps.length > 0 && (
            <ul className="space-y-2">
              {followUpResult.newImmediateSteps.map((s) => (
                <li
                  key={`step-${s.title}`}
                  className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[12px]"
                >
                  <p className="font-semibold text-[var(--text-primary)]">{s.title}</p>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{s.detail}</p>
                </li>
              ))}
            </ul>
          )}
          {followUpResult.stillUnverified.length > 0 && (
            <div className="rounded-[8px] border border-[#b45309]/25 bg-[#fffbeb]/70 p-3 text-[12px]">
              <p className="font-medium text-[#92400e]">{copy.followupStillUnverifiedLabel}:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#78350f]">
                {followUpResult.stillUnverified.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <div className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[12px]">
              <span className="text-[11px] text-[var(--text-muted)]">
                {copy.followupEnScriptLabel}
              </span>
              <p className="mt-1 text-[var(--text-primary)]">
                {followUpResult.updatedCallScript.english}
              </p>
            </div>
            <div className="rounded-[8px] border border-[var(--border-hairline)] bg-white p-3 text-[12px]">
              <span className="text-[11px] text-[var(--text-muted)]">
                {copy.followupHiScriptLabel}
              </span>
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
