"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AudioLines,
  ImagePlus,
  Loader2,
  MapPin,
  Mic,
  RotateCcw,
  Send,
  Square,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from "lucide-react";
import { useVoiceRecorder } from "@/hooks/useVoiceRecorder";
import { UI_COPY } from "@/lib/i18n";
import {
  MAX_AUDIO_FILES,
  MAX_IMAGE_FILES,
  fileToAttachment,
  formatBytes,
  formatDuration,
  inferSupportedMimeFromFile,
  isSafeDataImageMime,
} from "@/lib/media-utils";
import { SAMPLE_SCENARIOS } from "@/lib/sample-scenarios";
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
  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const lightboxDialogRef = useRef<HTMLDivElement>(null);
  const lightboxCloseBtnRef = useRef<HTMLButtonElement>(null);

  const [isDragging, setIsDragging] = useState(false);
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

      let currentImages = attachments.filter((a) => a.modality === "image").length;
      let currentAudio = attachments.filter((a) => a.modality === "audio").length;
      const added: MediaAttachmentPayload[] = [];

      for (const file of incoming) {
        const detected = inferSupportedMimeFromFile(file);
        const isImage = detected?.modality === "image";
        const isAudio = detected?.modality === "audio";

        if (
          !detected ||
          (expectedModality === "image" && !isImage) ||
          (expectedModality === "audio" && !isAudio)
        ) {
          setMediaNotice(
            uiLocale === "hi"
              ? `असमर्थित फ़ाइल प्रकार: ${file.name}`
              : `Unsupported file type: ${file.name}`,
          );
          continue;
        }

        if (isImage) {
          if (currentImages >= MAX_IMAGE_FILES) {
            setMediaNotice(`Maximum ${MAX_IMAGE_FILES} images allowed per report.`);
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
            setMediaNotice(`Maximum ${MAX_AUDIO_FILES} voice recordings allowed per report.`);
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
    [attachments, onAttachmentsChange, onClearError, uiLocale],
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

  useEffect(() => {
    if (!lightboxImage) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    lightboxCloseBtnRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setLightboxImage(null);
        return;
      }
      if (e.key === "Tab" && lightboxDialogRef.current) {
        const focusable = Array.from(
          lightboxDialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0]!;
        const last = focusable[focusable.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [lightboxImage]);

  function removeAttachment(id: string) {
    onAttachmentsChange(attachments.filter((item) => item.id !== id));
  }

  const canSubmit = (text.trim().length > 0 || attachments.length > 0) && !isAnalyzing && !isRecording;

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

      {/* Curated realistic scenarios */}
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
                disabled={isAnalyzing}
                onClick={() => onSelectScenario(scenario.id)}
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

      {/* Multimodal image/screenshot & voice attachment controls */}
      <div className="mt-4">
        <span className="block text-[13px] font-medium text-[var(--text-primary)]">
          {copy.mediaLabel}
        </span>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files.length > 0) {
              void handleAddFiles(e.dataTransfer.files);
            }
          }}
          className={`calm-transition mt-1.5 rounded-[12px] border border-dashed p-3.5 ${
            isDragging
              ? "border-[var(--accent)] bg-[var(--accent-soft)]"
              : "border-[var(--border-strong)] bg-[var(--bg-page)]"
          }`}
        >
          <p className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
            {copy.dropPrompt}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              multiple
              aria-label={copy.browseImages}
              tabIndex={-1}
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  void handleAddFiles(e.target.files, "image");
                }
                e.target.value = "";
              }}
            />
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              multiple
              aria-label={copy.browseAudio}
              tabIndex={-1}
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  void handleAddFiles(e.target.files, "audio");
                }
                e.target.value = "";
              }}
            />

            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <ImagePlus className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} aria-hidden="true" />
              <span>{copy.browseImages}</span>
            </button>

            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <Upload className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} aria-hidden="true" />
              <span>{copy.browseAudio}</span>
            </button>

            {!isRecording ? (
              <button
                type="button"
                onClick={() => void startRecording()}
                className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Mic className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                <span>{copy.recordVoice}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] bg-[#b91c1c] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#991b1b]"
              >
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                <span>
                  {copy.stopRecording} ({formatDuration(recordingSeconds)})
                </span>
              </button>
            )}
          </div>

          {isRecording && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 flex items-center gap-3 rounded-[8px] border border-[#b91c1c]/25 bg-[#fef2f2] px-3 py-2"
            >
              <span className="text-[12px] font-medium text-[#991b1b]">
                {copy.recordingActive} ({formatDuration(recordingSeconds)})
              </span>
              <canvas
                ref={canvasRef}
                width={180}
                height={26}
                aria-hidden="true"
                className="ml-auto h-[26px] w-[180px]"
              />
            </div>
          )}
        </div>

        {/* Attached Images */}
        {imageAttachments.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {imageAttachments.map((img) => (
              <div
                key={img.id}
                className="group relative overflow-hidden rounded-[10px] border border-[var(--border-hairline)] bg-white"
              >
                <button
                  type="button"
                  onClick={() => setLightboxImage(img)}
                  aria-label={`Inspect ${img.name}`}
                  className="relative block w-full text-left"
                >
                  {isSafeDataImageMime(img.mimeType) && (
                    <Image
                      src={`data:${img.mimeType};base64,${img.base64Data}`}
                      alt={img.name}
                      width={320}
                      height={160}
                      unoptimized
                      className="h-24 w-full object-cover"
                    />
                  )}
                  <span className="absolute right-1.5 top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-[6px] bg-[#1f1b16]/70 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                    <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </button>
                <div className="flex items-center justify-between gap-1 px-2.5 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-[var(--text-primary)]">
                      {img.name}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                      {formatBytes(img.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAttachment(img.id)}
                    aria-label={`Remove ${img.name}`}
                    className="calm-transition inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Attached Audio */}
        {audioAttachments.length > 0 && (
          <div className="mt-2.5 space-y-2">
            {audioAttachments.map((clip) => (
              <div
                key={clip.id}
                className="rounded-[10px] border border-[var(--border-hairline)] bg-white p-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <AudioLines
                      className="h-4 w-4 shrink-0 text-[var(--accent)]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <span className="truncate text-[12px] font-medium text-[var(--text-primary)]">
                      {clip.name}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {formatBytes(clip.sizeBytes)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeAttachment(clip.id)}
                    aria-label={`Remove ${clip.name}`}
                    className="calm-transition inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </div>
                <audio
                  controls
                  src={`data:${clip.mimeType};base64,${clip.base64Data}`}
                  className="mt-2 h-8 w-full"
                />
              </div>
            ))}
          </div>
        )}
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

      {/* Accessible Image Lightbox */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview of ${lightboxImage.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f1b16]/75 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxImage(null);
          }}
        >
          <div
            ref={lightboxDialogRef}
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 shadow-2xl"
          >
            <div className="mb-2 flex items-center justify-between gap-4">
              <span className="truncate text-[13px] font-medium text-[var(--text-primary)]">
                {lightboxImage.name} ({formatBytes(lightboxImage.sizeBytes)})
              </span>
              <button
                ref={lightboxCloseBtnRef}
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label={uiLocale === "hi" ? "छवि पूर्वावलोकन बंद करें" : "Close image preview"}
                className="calm-transition inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {isSafeDataImageMime(lightboxImage.mimeType) && (
              <Image
                src={`data:${lightboxImage.mimeType};base64,${lightboxImage.base64Data}`}
                alt={lightboxImage.name}
                width={1000}
                height={700}
                unoptimized
                className="max-h-[75vh] w-auto rounded-[8px] object-contain"
              />
            )}
          </div>
        </div>
      )}
    </section>
  );
}
