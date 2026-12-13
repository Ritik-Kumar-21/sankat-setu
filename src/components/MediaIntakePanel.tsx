"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, MapPin, RotateCcw, Send } from "lucide-react";
import { AttachmentList } from "@/components/intake/AttachmentList";
import { MediaDropzone } from "@/components/intake/MediaDropzone";
import { MediaLightboxModal } from "@/components/intake/MediaLightboxModal";
import { ScenarioSelector } from "@/components/intake/ScenarioSelector";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { UI_COPY } from "@/lib/i18n";
import {
  MAX_AUDIO_FILES,
  MAX_IMAGE_FILES,
  fileToAttachment,
  inferSupportedMimeFromFile,
} from "@/lib/media-utils";
import type { MediaAttachmentPayload, ReportLanguage, UiLocale } from "@/lib/types";

interface MediaIntakePanelProps {
  uiLocale: UiLocale;
  text: string;
  onTextChange: (value: string) => void;
  locationText: string;
  onLocationChange: (value: string) => void;
  reportLanguage: ReportLanguage;
  onReportLanguageChange: (lang: ReportLanguage) => void;
  attachments: MediaAttachmentPayload[];
  onAttachmentsChange: (next: MediaAttachmentPayload[]) => void;
  activeScenarioId: string | null;
  onSelectScenario: (scenarioId: string) => void;
  onAnalyze: () => void;
  onReset: () => void;
  isAnalyzing: boolean;
  errorMessage: string | null;
  onClearError: () => void;
}

export function MediaIntakePanel({
  uiLocale,
  text,
  onTextChange,
  locationText,
  onLocationChange,
  reportLanguage,
  onReportLanguageChange,
  attachments,
  onAttachmentsChange,
  activeScenarioId,
  onSelectScenario,
  onAnalyze,
  onReset,
  isAnalyzing,
  errorMessage,
  onClearError,
}: MediaIntakePanelProps) {
  const copy = UI_COPY[uiLocale];
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<MediaAttachmentPayload | null>(null);

  const imageAttachments = useMemo(
    () => attachments.filter((a) => a.modality === "image"),
    [attachments],
  );
  const audioAttachments = useMemo(
    () => attachments.filter((a) => a.modality === "audio"),
    [attachments],
  );

  const handleAddFiles = useCallback(
    async (files: FileList | File[], expectedModality?: "image" | "audio") => {
      setMediaNotice(null);
      onClearError();

      const incoming = Array.from(files);
      if (incoming.length === 0) return;

      let currentImages = imageAttachments.length;
      let currentAudio = audioAttachments.length;
      const added: MediaAttachmentPayload[] = [];

      for (const file of incoming) {
        const detected = inferSupportedMimeFromFile(file);
        const matchesModality = !expectedModality || detected?.modality === expectedModality;
        if (!detected || !matchesModality) {
          setMediaNotice(
            uiLocale === "hi"
              ? `असमर्थित फ़ाइल प्रकार: ${file.name}`
              : `Unsupported file type: ${file.name}`,
          );
          continue;
        }

        if (detected.modality === "image") {
          if (currentImages >= MAX_IMAGE_FILES) {
            setMediaNotice(
              uiLocale === "hi"
                ? `प्रति रिपोर्ट अधिकतम ${MAX_IMAGE_FILES} चित्रों की अनुमति है।`
                : `Maximum ${MAX_IMAGE_FILES} images allowed per report.`,
            );
            continue;
          }
          try {
            added.push(await fileToAttachment(file, "image"));
            currentImages += 1;
          } catch (err) {
            setMediaNotice(err instanceof Error ? err.message : "Failed to load image.");
          }
        } else {
          if (currentAudio >= MAX_AUDIO_FILES) {
            setMediaNotice(
              uiLocale === "hi"
                ? `प्रति रिपोर्ट अधिकतम ${MAX_AUDIO_FILES} ऑडियो रिकॉर्डिंग की अनुमति है।`
                : `Maximum ${MAX_AUDIO_FILES} voice recordings allowed per report.`,
            );
            continue;
          }
          try {
            added.push(await fileToAttachment(file, "audio"));
            currentAudio += 1;
          } catch (err) {
            setMediaNotice(err instanceof Error ? err.message : "Failed to load audio.");
          }
        }
      }

      if (added.length > 0) {
        onAttachmentsChange([...attachments, ...added]);
      }
    },
    [
      attachments,
      audioAttachments.length,
      imageAttachments.length,
      onAttachmentsChange,
      onClearError,
      uiLocale,
    ],
  );

  const handleRecordedFile = useCallback(
    async (recordedFile: File) => {
      await handleAddFiles([recordedFile], "audio");
    },
    [handleAddFiles],
  );

  const { canvasRef, isRecording, recordingSeconds, startRecording, stopRecording } =
    useVoiceRecorder({
      maxAudioFiles: MAX_AUDIO_FILES,
      currentAudioCount: audioAttachments.length,
      uiLocale,
      onRecordedFile: handleRecordedFile,
      onNotice: setMediaNotice,
    });

  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      const items = event.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            const ext = file.type.split("/")[1] || "png";
            imageFiles.push(
              new File([file], `pasted-screenshot-${Date.now()}.${ext}`, {
                type: file.type,
              }),
            );
          }
        }
      }
      if (imageFiles.length > 0) {
        event.preventDefault();
        void handleAddFiles(imageFiles, "image");
      }
    }

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [handleAddFiles]);

  const handleRemoveAttachment = useCallback(
    (id: string) => {
      onAttachmentsChange(attachments.filter((item) => item.id !== id));
    },
    [attachments, onAttachmentsChange],
  );

  const canSubmit =
    (text.trim().length > 0 || attachments.length > 0) && !isAnalyzing && !isRecording;

  return (
    <section
      aria-label={copy.intakeTitle}
      className="no-print flex flex-col rounded-[16px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-5 shadow-[0_1px_3px_rgba(31,27,22,0.04)]"
    >
      <div className="border-b border-[var(--border-hairline)] pb-4">
        <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">
          {copy.intakeTitle}
        </h2>
        <p className="mt-1 text-[13px] leading-snug text-[var(--text-secondary)]">
          {copy.intakeSubtitle}
        </p>
      </div>

      <ScenarioSelector
        uiLocale={uiLocale}
        activeScenarioId={activeScenarioId}
        disabled={isAnalyzing}
        onSelect={onSelectScenario}
      />

      {/* Text input */}
      <div className="mt-4">
        <label
          htmlFor="incident-text-input"
          className="block text-[13px] font-medium text-[var(--text-primary)]"
        >
          {copy.textLabel}
        </label>
        <textarea
          id="incident-text-input"
          rows={3}
          maxLength={12000}
          value={text}
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={errorMessage || mediaNotice ? "intake-error-alert" : undefined}
          onChange={(e) => {
            onTextChange(e.target.value);
            if (errorMessage) onClearError();
          }}
          placeholder={copy.textPlaceholder}
          className="mt-1.5 w-full resize-y rounded-[10px] border border-[var(--border-strong)] bg-white px-3 py-2.5 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
        />
        {text.length >= 8000 && (
          <p className="mt-1 text-right font-mono-tabular text-[11px] text-[var(--text-muted)]">
            {text.length.toLocaleString()} / 12,000
          </p>
        )}
      </div>

      {/* Location & Output language */}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
        <div className="sm:col-span-7">
          <label
            htmlFor="incident-location-input"
            className="block text-[12px] font-medium text-[var(--text-secondary)]"
          >
            {copy.locationLabel}
          </label>
          <div className="relative mt-1">
            <MapPin
              className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              id="incident-location-input"
              type="text"
              maxLength={400}
              value={locationText}
              onChange={(e) => onLocationChange(e.target.value)}
              placeholder={copy.locationPlaceholder}
              className="w-full rounded-[8px] border border-[var(--border-strong)] bg-white py-2 pl-8 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
            />
          </div>
        </div>

        <div className="sm:col-span-5">
          <span
            id="brief-lang-group-label"
            className="block text-[12px] font-medium text-[var(--text-secondary)]"
          >
            {copy.reportLangLabel}
          </span>
          <div
            role="group"
            aria-labelledby="brief-lang-group-label"
            className="mt-1 grid grid-cols-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5"
          >
            {(
              [
                { id: "en", label: "EN" },
                { id: "hi", label: "हिन्दी" },
                { id: "bilingual", label: "Both" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={reportLanguage === opt.id}
                onClick={() => onReportLanguageChange(opt.id)}
                className={`calm-transition min-h-[30px] rounded-[6px] py-1.5 text-[12px] font-medium ${
                  reportLanguage === opt.id
                    ? "bg-white text-[var(--text-primary)] shadow-xs"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Multimodal attachments & voice capture */}
      <div className="mt-4">
        <span className="block text-[13px] font-medium text-[var(--text-primary)]">
          {copy.mediaLabel}
        </span>

        <MediaDropzone
          uiLocale={uiLocale}
          isRecording={isRecording}
          recordingSeconds={recordingSeconds}
          canvasRef={canvasRef}
          onFilesSelected={(files, modality) => void handleAddFiles(files, modality)}
          onStartRecording={() => void startRecording()}
          onStopRecording={stopRecording}
        />

        <AttachmentList
          uiLocale={uiLocale}
          imageAttachments={imageAttachments}
          audioAttachments={audioAttachments}
          onInspectImage={setLightboxImage}
          onRemoveAttachment={handleRemoveAttachment}
        />
      </div>

      {(mediaNotice || errorMessage) && (
        <div
          id="intake-error-alert"
          role="alert"
          className="mt-3 rounded-[10px] border border-[#b91c1c]/25 bg-[#fef2f2] px-3 py-2 text-[12px] leading-relaxed text-[#991b1b]"
        >
          {errorMessage ?? mediaNotice}
        </div>
      )}

      {/* Primary CTA row */}
      <div className="mt-5 flex items-center gap-2.5 border-t border-[var(--border-hairline)] pt-4">
        <button
          type="button"
          onClick={onAnalyze}
          disabled={!canSubmit}
          className="calm-transition inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.analyzingAction}</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>{copy.analyzeAction}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={isAnalyzing}
          className="calm-transition inline-flex min-h-[42px] items-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] bg-white px-3 py-2.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          <span>{copy.clearAction}</span>
        </button>
      </div>

      <MediaLightboxModal
        image={lightboxImage}
        uiLocale={uiLocale}
        onClose={() => setLightboxImage(null)}
      />
    </section>
  );
}
