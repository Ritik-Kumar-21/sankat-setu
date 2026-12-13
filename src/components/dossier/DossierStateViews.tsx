import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { UI_COPY } from "@/lib/i18n";
import type { UiLocale, UrgencyLevel } from "@/lib/types";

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

export function UrgencyAlertBanner({
  urgency,
  uiLocale,
}: {
  urgency: UrgencyLevel;
  uiLocale: UiLocale;
}) {
  const banner = urgency === "CRITICAL" || urgency === "HIGH" ? URGENCY_BANNER_CONFIG[urgency] : null;
  if (!banner) return null;

  return (
    <div
      className={`no-print flex items-center gap-2.5 border-b px-5 py-2.5 text-[12px] font-medium ${banner.className}`}
    >
      <ShieldAlert className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>{banner[uiLocale]}</span>
    </div>
  );
}

export function DossierAnalyzingView({
  uiLocale,
  activeModel,
}: {
  uiLocale: UiLocale;
  activeModel: string;
}) {
  const copy = UI_COPY[uiLocale];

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

export function DossierEmptyView({ uiLocale }: { uiLocale: UiLocale }) {
  const copy = UI_COPY[uiLocale];
  const steps = [
    { title: copy.emptyStep1Title, body: copy.emptyStep1Body },
    { title: copy.emptyStep2Title, body: copy.emptyStep2Body },
    { title: copy.emptyStep3Title, body: copy.emptyStep3Body },
  ];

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
          {steps.map((item) => (
            <div
              key={item.title}
              className="rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-3.5"
            >
              <p className="text-[12px] font-semibold text-[var(--text-primary)]">{item.title}</p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>

      <p className="mt-8 border-t border-[var(--border-hairline)] pt-4 text-[12px] text-[var(--text-muted)]">
        {copy.safetyFooter}
      </p>
    </section>
  );
}
