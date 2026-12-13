"use client";

import { Globe, KeyRound, Languages } from "lucide-react";
import { UI_COPY } from "@/lib/i18n";
import type { RegionCode, UiLocale } from "@/lib/types";

interface HeaderBarProps {
  uiLocale: UiLocale;
  onUiLocaleChange: (locale: UiLocale) => void;
  region: RegionCode;
  onRegionChange: (region: RegionCode) => void;
  geminiConfigured: boolean;
  activeModel: string;
  onOpenSettings: () => void;
}

export function HeaderBar({
  uiLocale,
  onUiLocaleChange,
  region,
  onRegionChange,
  geminiConfigured,
  activeModel,
  onOpenSettings,
}: HeaderBarProps) {
  const copy = UI_COPY[uiLocale];

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-page)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#1f1b16] text-[#fdfbf7]"
            aria-hidden="true"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M3 16.5H21M5.5 16.5V12C5.5 8.41 8.41 5.5 12 5.5C15.59 5.5 18.5 8.41 18.5 12V16.5"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
              <path
                d="M9.5 16.5V12.5C9.5 11.12 10.62 10 12 10C13.38 10 14.5 11.12 14.5 12.5V16.5"
                stroke="#e07a5f"
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <div>
            <div className="flex items-baseline gap-2.5">
              <h1 className="text-[17px] font-semibold leading-none tracking-[-0.01em] text-[var(--text-primary)]">
                {copy.brandName}
              </h1>
              <span className="hidden text-[12px] font-medium text-[var(--text-muted)] sm:inline">
                {uiLocale === "hi" ? "SankatSetu" : "संकटसेतु"}
              </span>
            </div>
            <p className="mt-1 text-[13px] leading-none text-[var(--text-secondary)]">
              {copy.brandSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <label className="flex min-h-[34px] items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[13px] text-[var(--text-secondary)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--accent)]">
            <Globe className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} aria-hidden="true" />
            <span className="sr-only">{copy.regionLabel}</span>
            <select
              aria-label={copy.regionLabel}
              value={region}
              onChange={(e) => onRegionChange(e.target.value as RegionCode)}
              className="bg-transparent text-[13px] font-medium text-[var(--text-primary)] focus:outline-none"
            >
              <option value="IN">India (112 / NDMA)</option>
              <option value="US">United States (911)</option>
              <option value="GLOBAL">Global Directory</option>
            </select>
          </label>

          <div
            className="inline-flex items-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-0.5"
            role="group"
            aria-label={copy.uiLanguageLabel}
          >
            <span className="px-2 text-[var(--text-muted)]" aria-hidden="true">
              <Languages className="h-4 w-4" strokeWidth={1.5} />
            </span>
            <button
              type="button"
              aria-pressed={uiLocale === "en"}
              onClick={() => onUiLocaleChange("en")}
              className={`calm-transition min-h-[28px] min-w-[36px] rounded-[6px] px-2.5 py-1 text-[13px] font-medium ${
                uiLocale === "en"
                  ? "bg-[#1f1b16] text-[#fdfbf7]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              aria-pressed={uiLocale === "hi"}
              onClick={() => onUiLocaleChange("hi")}
              className={`calm-transition min-h-[28px] min-w-[44px] rounded-[6px] px-2.5 py-1 text-[13px] font-medium ${
                uiLocale === "hi"
                  ? "bg-[#1f1b16] text-[#fdfbf7]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="calm-transition inline-flex min-h-[34px] items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                geminiConfigured ? "bg-[#16a34a]" : "bg-[#d97706]"
              }`}
              aria-hidden="true"
            />
            <KeyRound className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span>{geminiConfigured ? activeModel : copy.apiSettings}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
