"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { WifiOff } from "lucide-react";
import { ApiKeyModal } from "@/components/ApiKeyModal";
import { HeaderBar } from "@/components/HeaderBar";
import { MediaIntakePanel } from "@/components/MediaIntakePanel";
import { TriageDossier } from "@/components/TriageDossier";
import { UI_COPY } from "@/lib/i18n";
import { fetchSampleAttachment } from "@/lib/media-utils";
import { DEFAULT_GEMINI_MODEL } from "@/lib/models";
import { matchVerifiedResources } from "@/lib/resource-matcher";
import { SAMPLE_SCENARIOS, SAMPLE_SCENARIO_MAP, buildPreviewResponse } from "@/lib/sample-scenarios";
import type {
  AnalyzeResponsePayload,
  MediaAttachmentPayload,
  RegionCode,
  ReportLanguage,
  UiLocale,
} from "@/lib/types";

const SESSION_KEY_STORAGE = "sankatsetu.session_gemini_key";
const SESSION_MODEL_STORAGE = "sankatsetu.gemini_model";
const CLIENT_REQUEST_TIMEOUT_MS = 45_000;

function safeReadSessionStorage(key: string): string {
  try {
    return window.sessionStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function safeWriteSessionStorage(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage failures in restricted browser environments
  }
}

interface WorkspaceShellProps {
  initialServerConfigured: boolean;
  initialDefaultModel: string;
}

export function WorkspaceShell({
  initialServerConfigured,
  initialDefaultModel,
}: WorkspaceShellProps) {
  const [uiLocale, setUiLocale] = useState<UiLocale>("en");
  const [region, setRegion] = useState<RegionCode>("IN");
  const [reportLanguage, setReportLanguage] = useState<ReportLanguage>("bilingual");

  const [serverConfigured, setServerConfigured] = useState(initialServerConfigured);
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [activeModel, setActiveModel] = useState(initialDefaultModel || DEFAULT_GEMINI_MODEL);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [activeScenarioId, setActiveScenarioId] = useState<string | null>("flood-school");
  const [text, setText] = useState<string>(SAMPLE_SCENARIOS[0]?.text ?? "");
  const [locationText, setLocationText] = useState<string>(SAMPLE_SCENARIOS[0]?.locationText ?? "");
  const [attachments, setAttachments] = useState<MediaAttachmentPayload[]>([]);

  const [dossier, setDossier] = useState<AnalyzeResponsePayload | null>(() =>
    buildPreviewResponse("flood-school", "IN", "bilingual"),
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");

  const analyzeAbortRef = useRef<AbortController | null>(null);
  const sampleAbortRef = useRef<AbortController | null>(null);
  const analyzeInFlightRef = useRef(false);
  const scenarioSeqRef = useRef(0);

  const copy = UI_COPY[uiLocale];
  const geminiConfigured = serverConfigured || sessionApiKey.trim().length >= 20;

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = uiLocale;
    }
  }, [uiLocale]);

  useEffect(() => {
    let cancelled = false;

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    async function hydrateWorkspace() {
      if (typeof navigator !== "undefined" && navigator.onLine === false && !cancelled) {
        setIsOnline(false);
      }

      const savedKey = safeReadSessionStorage(SESSION_KEY_STORAGE);
      const savedModel = safeReadSessionStorage(SESSION_MODEL_STORAGE);
      if (!cancelled) {
        if (savedKey) setSessionApiKey(savedKey);
        if (savedModel) setActiveModel(savedModel);
      }

      if (!initialServerConfigured || savedKey) {
        try {
          const res = await fetch("/api/health", {
            headers: savedKey ? { "x-gemini-api-key": savedKey } : undefined,
          });
          const data = (await res.json()) as { keySource?: string };
          if (!cancelled && data.keySource === "server_env") {
            setServerConfigured(true);
          }
        } catch {
          // Non-fatal if health check fails while offline
        }
      }

      const initialScenario = SAMPLE_SCENARIOS[0];
      if (initialScenario?.sampleImages?.length) {
        const controller = new AbortController();
        sampleAbortRef.current = controller;
        const seq = ++scenarioSeqRef.current;
        try {
          const loaded = await Promise.all(
            initialScenario.sampleImages.map((img) =>
              fetchSampleAttachment({ ...img, modality: "image", signal: controller.signal }),
            ),
          );
          if (!cancelled && scenarioSeqRef.current === seq) {
            setAttachments(loaded);
          }
        } catch {
          // Sample media optional if offline or superseded
        }
      }
    }

    void hydrateWorkspace();
    return () => {
      cancelled = true;
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      analyzeAbortRef.current?.abort();
      sampleAbortRef.current?.abort();
    };
  }, [initialServerConfigured]);

  const handleRegionChange = useCallback((nextRegion: RegionCode) => {
    setRegion(nextRegion);
    setDossier((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        matchedResources: matchVerifiedResources({
          region: nextRegion,
          category: prev.report.category,
          secondaryCategories: prev.report.secondaryCategories,
          recommendedTags: prev.report.recommendedResourceTags,
          urgency: prev.report.urgency,
        }),
        metadata: {
          ...prev.metadata,
          inputSummary: {
            ...prev.metadata.inputSummary,
            region: nextRegion,
          },
        },
      };
    });
  }, []);

  const handleSelectScenario = useCallback(
    async (scenarioId: string) => {
      const scenario = SAMPLE_SCENARIO_MAP.get(scenarioId);
      if (!scenario) return;

      const seq = ++scenarioSeqRef.current;
      sampleAbortRef.current?.abort();
      const controller = new AbortController();
      sampleAbortRef.current = controller;

      setErrorMessage(null);
      setActiveScenarioId(scenario.id);
      setText(scenario.text);
      setLocationText(scenario.locationText);
      setReportLanguage(scenario.defaultReportLanguage);
      setRegion(scenario.defaultRegion);

      if (!geminiConfigured) {
        setDossier(
          buildPreviewResponse(
            scenario.id,
            scenario.defaultRegion,
            scenario.defaultReportLanguage,
          ),
        );
      }

      const loaders: Promise<MediaAttachmentPayload>[] = [];
      for (const img of scenario.sampleImages ?? []) {
        loaders.push(fetchSampleAttachment({ ...img, modality: "image", signal: controller.signal }));
      }
      for (const aud of scenario.sampleAudio ?? []) {
        loaders.push(fetchSampleAttachment({ ...aud, modality: "audio", signal: controller.signal }));
      }

      try {
        const loadedMedia = await Promise.all(loaders);
        if (scenarioSeqRef.current === seq) {
          setAttachments(loadedMedia);
        }
      } catch {
        if (scenarioSeqRef.current === seq) {
          setAttachments([]);
        }
      }
    },
    [geminiConfigured],
  );

  const handleAnalyze = useCallback(async () => {
    if (analyzeInFlightRef.current) return;
    setErrorMessage(null);

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOnline(false);
      setErrorMessage(
        uiLocale === "hi"
          ? "इंटरनेट कनेक्शन बंद है। नेटवर्क जुड़ने पर पुनः प्रयास करें या सीधे 112 पर कॉल करें।"
          : "Network disconnected. Reconnect and retry, or call 112 / 911 directly for immediate emergency help.",
      );
      setStatusAnnouncement("Offline: unable to run live analysis.");
      return;
    }

    if (!geminiConfigured) {
      if (activeScenarioId) {
        const scenario = SAMPLE_SCENARIO_MAP.get(activeScenarioId);
        if (scenario && scenario.text.trim() === text.trim()) {
          setDossier(buildPreviewResponse(scenario.id, region, reportLanguage));
          setStatusAnnouncement("Loaded reference preview dossier.");
          return;
        }
      }
      setErrorMessage(
        uiLocale === "hi"
          ? "कस्टम इनपुट के लाइव विश्लेषण के लिए जेमिनी API कुंजी आवश्यक है। ऊपर 'जेमिनी API' सेटिंग्स खोलें।"
          : "A Gemini API key is required to analyze custom inputs live. Open Gemini API settings above or configure GEMINI_API_KEY in .env.local.",
      );
      setSettingsOpen(true);
      return;
    }

    analyzeInFlightRef.current = true;
    analyzeAbortRef.current?.abort();
    const controller = new AbortController();
    analyzeAbortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_REQUEST_TIMEOUT_MS);

    setIsAnalyzing(true);
    setStatusAnnouncement("Running multimodal Gemini analysis...");
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(sessionApiKey ? { "x-gemini-api-key": sessionApiKey } : {}),
        },
        body: JSON.stringify({
          text,
          locationText,
          region,
          reportLanguage,
          model: activeModel,
          attachments,
        }),
      });

      const payload = (await response.json()) as AnalyzeResponsePayload & { error?: string };
      if (!response.ok || !payload.report) {
        setErrorMessage(
          payload.error ??
            (uiLocale === "hi"
              ? "जेमिनी आपात विश्लेषण पूरा नहीं हो सका। कृपया पुनः प्रयास करें।"
              : "Unable to complete Gemini triage analysis."),
        );
        setStatusAnnouncement("Analysis failed.");
        return;
      }

      setDossier(payload);
      setStatusAnnouncement(`Triage dossier ready: ${payload.report.incidentTitle}`);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        if (analyzeAbortRef.current === controller) {
          setErrorMessage(
            uiLocale === "hi"
              ? "विश्लेषण अनुरोध समय-सीमा से अधिक हो गया। कृपया छोटे मीडिया के साथ पुनः प्रयास करें।"
              : "Analysis request timed out. Please retry or attach smaller media.",
          );
          setStatusAnnouncement("Analysis request timed out.");
        }
        return;
      }
      setErrorMessage(
        uiLocale === "hi"
          ? "जेमिनी सेवा से जुड़ने में नेटवर्क त्रुटि। कनेक्शन जांचें या 112 पर कॉल करें।"
          : "Network error while contacting Gemini triage API. Check connectivity and retry.",
      );
      setStatusAnnouncement("Analysis failed due to network error.");
    } finally {
      window.clearTimeout(timeoutId);
      analyzeInFlightRef.current = false;
      if (analyzeAbortRef.current === controller) {
        analyzeAbortRef.current = null;
        setIsAnalyzing(false);
      }
    }
  }, [
    activeModel,
    activeScenarioId,
    attachments,
    geminiConfigured,
    locationText,
    region,
    reportLanguage,
    sessionApiKey,
    text,
    uiLocale,
  ]);

  const handleReset = useCallback(() => {
    scenarioSeqRef.current += 1;
    sampleAbortRef.current?.abort();
    sampleAbortRef.current = null;
    analyzeInFlightRef.current = false;
    const prevController = analyzeAbortRef.current;
    analyzeAbortRef.current = null;
    prevController?.abort();
    setIsAnalyzing(false);
    setActiveScenarioId(null);
    setText("");
    setLocationText("");
    setAttachments([]);
    setDossier(null);
    setErrorMessage(null);
    setStatusAnnouncement("Workspace reset.");
  }, []);

  const handleSaveSettings = useCallback(
    ({ apiKey, model }: { apiKey: string; model: string }) => {
      setSessionApiKey(apiKey);
      setActiveModel(model);
      safeWriteSessionStorage(SESSION_KEY_STORAGE, apiKey || null);
      safeWriteSessionStorage(SESSION_MODEL_STORAGE, model);
    },
    [],
  );

  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[8px] focus:bg-[#1f1b16] focus:px-3.5 focus:py-2 focus:text-[13px] focus:font-medium focus:text-white"
      >
        {uiLocale === "hi" ? "मुख्य कार्यक्षेत्र पर जाएँ" : "Skip to main workspace"}
      </a>

      <div className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </div>

      <HeaderBar
        uiLocale={uiLocale}
        onUiLocaleChange={setUiLocale}
        region={region}
        onRegionChange={handleRegionChange}
        geminiConfigured={geminiConfigured}
        activeModel={activeModel}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="no-print border-b border-[#b91c1c]/20 bg-[#fef2f2] px-4 py-2 text-center text-[13px] font-medium text-[#991b1b]"
        >
          <span className="inline-flex items-center gap-2">
            <WifiOff className="h-4 w-4" aria-hidden="true" />
            <span>{copy.offlineBanner}</span>
          </span>
        </div>
      )}

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-[1480px] px-4 py-6 focus:outline-none sm:px-6 lg:px-8"
      >
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 xl:col-span-4">
            <MediaIntakePanel
              uiLocale={uiLocale}
              text={text}
              onTextChange={(val) => {
                setText(val);
                setActiveScenarioId(null);
              }}
              locationText={locationText}
              onLocationChange={(val) => {
                setLocationText(val);
                setActiveScenarioId(null);
              }}
              reportLanguage={reportLanguage}
              onReportLanguageChange={setReportLanguage}
              attachments={attachments}
              onAttachmentsChange={(next) => {
                setAttachments(next);
                setActiveScenarioId(null);
              }}
              activeScenarioId={activeScenarioId}
              onSelectScenario={(id) => void handleSelectScenario(id)}
              onAnalyze={() => void handleAnalyze()}
              onReset={handleReset}
              isAnalyzing={isAnalyzing}
              errorMessage={errorMessage}
              onClearError={() => setErrorMessage(null)}
            />
          </div>

          <div className="lg:col-span-7 xl:col-span-8">
            <TriageDossier
              key={`${dossier?.metadata.analyzedAt ?? "empty"}-${dossier?.report.incidentTitle ?? "none"}`}
              uiLocale={uiLocale}
              region={region}
              data={dossier}
              reportLanguage={reportLanguage}
              geminiConfigured={geminiConfigured}
              sessionApiKey={sessionApiKey}
              activeModel={activeModel}
              isAnalyzing={isAnalyzing}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          </div>
        </div>
      </main>

      <ApiKeyModal
        key={`${settingsOpen}-${sessionApiKey}-${activeModel}`}
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        sessionApiKey={sessionApiKey}
        serverKeyConfigured={serverConfigured}
        selectedModel={activeModel}
        onSaveSettings={handleSaveSettings}
        uiLocale={uiLocale}
      />
    </div>
  );
}
