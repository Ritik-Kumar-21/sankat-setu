"use client";

import { UI_COPY } from "@/lib/i18n";
import { SAMPLE_SCENARIOS } from "@/lib/sample-scenarios";
import type { UiLocale } from "@/lib/types";

interface ScenarioSelectorProps {
  uiLocale: UiLocale;
  activeScenarioId: string | null;
  disabled: boolean;
  onSelect: (scenarioId: string) => void;
}

/**
 * Displays curated realistic multimodal crisis scenarios for quick inspection and live testing.
 */
export function ScenarioSelector({
  uiLocale,
  activeScenarioId,
  disabled,
  onSelect,
}: ScenarioSelectorProps) {
  const copy = UI_COPY[uiLocale];

  return (
    <div className="mt-4">
      <span className="block text-[12px] font-medium text-[var(--text-muted)]">
        {copy.scenarioLabel}
      </span>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {SAMPLE_SCENARIOS.map((scenario) => {
          const active = activeScenarioId === scenario.id;
          return (
            <button
              key={scenario.id}
              type="button"
              aria-pressed={active}
              disabled={disabled}
              onClick={() => onSelect(scenario.id)}
              className={`calm-transition flex min-h-[44px] flex-col items-start rounded-[10px] border px-3 py-2 text-left disabled:opacity-60 ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]"
              }`}
            >
              <span className="text-[13px] font-medium leading-snug text-[var(--text-primary)]">
                {uiLocale === "hi" ? scenario.labelHi : scenario.labelEn}
              </span>
              <span className="mt-1 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                {uiLocale === "hi" ? scenario.tagHi : scenario.tagEn}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
