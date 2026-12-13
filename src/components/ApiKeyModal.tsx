"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, KeyRound, ShieldAlert, X } from "lucide-react";
import { SUPPORTED_GEMINI_MODELS } from "@/lib/models";
import type { UiLocale } from "@/lib/types";

interface ApiKeyModalProps {
  open: boolean;
  onClose: () => void;
  sessionApiKey: string;
  serverKeyConfigured: boolean;
  selectedModel: string;
  onSaveSettings: (params: { apiKey: string; model: string }) => void;
  uiLocale?: UiLocale;
}

export function ApiKeyModal({
  open,
  onClose,
  sessionApiKey,
  serverKeyConfigured,
  selectedModel,
  onSaveSettings,
  uiLocale = "en",
}: ApiKeyModalProps) {
  const [draftKey, setDraftKey] = useState(sessionApiKey);
  const [draftModel, setDraftModel] = useState(selectedModel);
  const [checking, setChecking] = useState(false);
  const [checkResult, setCheckResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const keyInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    keyInputRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key === "Tab" && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;

        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  async function handleTestConnection() {
    setChecking(true);
    setCheckResult(null);
    try {
      const response = await fetch("/api/health", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(draftKey.trim() ? { "x-gemini-api-key": draftKey.trim() } : {}),
        },
      });
      const data = (await response.json()) as {
        ok?: boolean;
        availableModels?: string[];
        error?: string;
      };
      if (response.ok && data.ok) {
        const list = data.availableModels?.slice(0, 4).join(", ") || "Connected";
        setCheckResult({
          ok: true,
          message: `Verified with Gemini API (${list})`,
        });
      } else {
        setCheckResult({
          ok: false,
          message: data.error ?? "Unable to validate key.",
        });
      }
    } catch {
      setCheckResult({
        ok: false,
        message: "Network error while checking Gemini API.",
      });
    } finally {
      setChecking(false);
    }
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    onSaveSettings({
      apiKey: draftKey.trim(),
      model: draftModel,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f1b16]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gemini-settings-title"
      aria-describedby="gemini-settings-desc"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="animate-enter w-full max-w-lg rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--bg-raised)] text-[var(--text-primary)]">
              <KeyRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div>
              <h2
                id="gemini-settings-title"
                className="text-[16px] font-semibold text-[var(--text-primary)]"
              >
                {uiLocale === "hi" ? "जेमिनी API कॉन्फ़िगरेशन" : "Gemini API configuration"}
              </h2>
              <p id="gemini-settings-desc" className="text-[13px] text-[var(--text-secondary)]">
                {uiLocale === "hi"
                  ? "लाइव बहु-माध्यम मॉडल और वैकल्पिक सत्र कुंजी चुनें"
                  : "Configure live multimodal model and optional session key"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={uiLocale === "hi" ? "सेटिंग्स बंद करें" : "Close settings"}
            className="calm-transition inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]/65 p-3 text-[13px]">
            <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
              {serverKeyConfigured ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-[#16a34a]" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {uiLocale === "hi"
                      ? "सर्वर पर्यावरण में GEMINI_API_KEY सक्रिय है"
                      : "Server environment GEMINI_API_KEY is configured"}
                  </span>
                </>
              ) : (
                <>
                  <ShieldAlert className="h-4 w-4 text-[#b45309]" strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {uiLocale === "hi"
                      ? ".env.local में सर्वर GEMINI_API_KEY नहीं मिली"
                      : "No server GEMINI_API_KEY found in .env.local"}
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
              {uiLocale === "hi"
                ? "सत्र कुंजी केवल ब्राउज़र sessionStorage में रहती है और डिस्क पर सहेजे बिना सीधे स्थानीय Next.js API रूट को भेजी जाती है।"
                : "Session keys stay in browser sessionStorage only and are forwarded directly to the local Next.js API route without disk persistence."}
            </p>
          </div>

          <div>
            <label
              htmlFor="gemini-session-key"
              className="block text-[13px] font-medium text-[var(--text-primary)]"
            >
              {uiLocale === "hi"
                ? "सत्र जेमिनी API कुंजी (यदि .env.local में सेट है तो वैकल्पिक)"
                : "Session Gemini API key (optional if set in .env.local)"}
            </label>
            <input
              ref={keyInputRef}
              id="gemini-session-key"
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIza..."
              autoComplete="off"
              className="mt-1.5 w-full rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-2 font-mono-tabular text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)]"
            />
          </div>

          <div>
            <label
              htmlFor="gemini-model-select"
              className="block text-[13px] font-medium text-[var(--text-primary)]"
            >
              {uiLocale === "hi" ? "जेमिनी मॉडल" : "Gemini model"}
            </label>
            <select
              id="gemini-model-select"
              value={draftModel}
              onChange={(e) => setDraftModel(e.target.value)}
              className="mt-1.5 w-full rounded-[8px] border border-[var(--border-strong)] bg-white px-3 py-2 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)]"
            >
              {SUPPORTED_GEMINI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.id}) — {m.note}
                </option>
              ))}
            </select>
          </div>

          {checkResult && (
            <div
              role="status"
              aria-live="polite"
              className={`rounded-[8px] border px-3 py-2 text-[13px] ${
                checkResult.ok
                  ? "border-[#16a34a]/25 bg-[#f0fdf4] text-[#166534]"
                  : "border-[#dc2626]/25 bg-[#fef2f2] text-[#991b1b]"
              }`}
            >
              {checkResult.message}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={checking || (!draftKey.trim() && !serverKeyConfigured)}
              className="calm-transition rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-raised)] px-3.5 py-2 text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {checking ? "Testing connection..." : "Verify key with Gemini"}
            </button>

            <div className="flex items-center gap-2">
              {sessionApiKey && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftKey("");
                    onSaveSettings({ apiKey: "", model: draftModel });
                    onClose();
                  }}
                  className="calm-transition rounded-[8px] px-3 py-2 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
                >
                  Clear key
                </button>
              )}
              <button
                type="submit"
                className="calm-transition rounded-[8px] bg-[#1f1b16] px-4 py-2 text-[13px] font-medium text-[#fdfbf7] hover:bg-[#352f28]"
              >
                Save settings
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
