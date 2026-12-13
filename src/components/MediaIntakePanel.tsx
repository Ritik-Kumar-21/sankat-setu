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
} from "lucide-react";
import { UI_COPY } from "@/lib/i18n";
import {
  MAX_AUDIO_FILES,
  MAX_IMAGE_FILES,
  fileToAttachment,
  formatBytes,
  formatDuration,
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
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const [isDragging, setIsDragging] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const imageAttachments = useMemo(
    () => attachments.filter((a) => a.modality === "image"),
    [attachments],
  );
  const audioAttachments = useMemo(
    () => attachments.filter((a) => a.modality === "audio"),
    [attachments],
  );

  const stopAudioCleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAudioCleanup();
    };
  }, [stopAudioCleanup]);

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
        const hasMime = file.type.trim().length > 0;
        const isImage = hasMime
          ? file.type.startsWith("image/")
          : expectedModality === "image";
        const isAudio = hasMime
          ? file.type.startsWith("audio/")
          : expectedModality === "audio";

        if (
          (!isImage && !isAudio) ||
          (expectedModality === "image" && !isImage) ||
          (expectedModality === "audio" && !isAudio)
        ) {
          setMediaNotice(`Unsupported file type: ${file.name}`);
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
    [attachments, onAttachmentsChange, onClearError],
  );

  // Support Ctrl+V / Cmd+V screenshot pasting anywhere in the panel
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

  async function startVoiceRecording() {
    setMediaNotice(null);
    onClearError();

    if (audioAttachments.length >= MAX_AUDIO_FILES) {
      setMediaNotice(`Maximum ${MAX_AUDIO_FILES} audio clips allowed per report.`);
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      setMediaNotice("Voice recording is unavailable in this browser. Upload an audio file instead.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];
      const supportedMime = preferredTypes.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const mime = recorder.mimeType || supportedMime || "audio/webm";
        const ext = mime.includes("ogg") ? "ogg" : mime.includes("mp4") ? "m4a" : "webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        stopAudioCleanup();
        setIsRecording(false);
        setRecordingSeconds(0);

        if (blob.size < 256) {
          setMediaNotice("Recording was too short to capture speech.");
          return;
        }

        const recordedFile = new File([blob], `voice-note-${Date.now()}.${ext}`, {
          type: mime,
        });
        await handleAddFiles([recordedFile], "audio");
      };

      // Live audio waveform visualization
      const AudioCtx = window.AudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        const drawWaveform = () => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const g = canvas.getContext("2d");
          if (!g) return;
          analyser.getByteFrequencyData(dataArray);
          g.clearRect(0, 0, canvas.width, canvas.height);
          const barCount = 24;
          const gap = 3;
          const barWidth = (canvas.width - gap * (barCount - 1)) / barCount;
          for (let i = 0; i < barCount; i++) {
            const val = dataArray[i] ?? 0;
            const barHeight = Math.max(4, (val / 255) * (canvas.height - 4));
            const x = i * (barWidth + gap);
            const y = (canvas.height - barHeight) / 2;
            g.fillStyle = "#b93815";
            g.fillRect(x, y, barWidth, barHeight);
          }
          animFrameRef.current = requestAnimationFrame(drawWaveform);
        };
        animFrameRef.current = requestAnimationFrame(drawWaveform);
      }

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= 120) {
            mediaRecorderRef.current?.stop();
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      stopAudioCleanup();
      setIsRecording(false);
      setMediaNotice("Microphone access denied or unavailable. You can upload an audio file instead.");
    }
  }

  function stopVoiceRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
  }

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
                onClick={() => onSelectScenario(scenario.id)}
                className={`calm-transition flex flex-col items-start rounded-[10px] border px-3 py-2 text-left ${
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
          value={text}
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={errorMessage || mediaNotice ? "intake-error-alert" : undefined}
          onChange={(e) => {
            onTextChange(e.target.value);
            if (errorMessage) onClearError();
          }}
          placeholder={copy.textPlaceholder}
          className="mt-1.5 w-full resize-y rounded-[10px] border border-[var(--border-strong)] bg-white px-3 py-2.5 text-[14px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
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
            />
            <input
              id="incident-location-input"
              type="text"
              value={locationText}
              onChange={(e) => onLocationChange(e.target.value)}
              placeholder={copy.locationPlaceholder}
              className="w-full rounded-[8px] border border-[var(--border-strong)] bg-white py-2 pl-8 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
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
                className={`calm-transition rounded-[6px] py-1.5 text-[12px] font-medium ${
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
              className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <ImagePlus className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span>{copy.browseImages}</span>
            </button>

            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
            >
              <Upload className="h-4 w-4 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span>{copy.browseAudio}</span>
            </button>

            {!isRecording ? (
              <button
                type="button"
                onClick={() => void startVoiceRecording()}
                className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <Mic className="h-4 w-4" strokeWidth={1.5} />
                <span>{copy.recordVoice}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stopVoiceRecording}
                className="calm-transition inline-flex items-center gap-1.5 rounded-[8px] bg-[#b91c1c] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#991b1b]"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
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
                <Image
                  src={`data:${img.mimeType};base64,${img.base64Data}`}
                  alt={img.name}
                  width={320}
                  height={160}
                  unoptimized
                  className="h-24 w-full object-cover"
                />
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5">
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
                    className="calm-transition rounded-[6px] p-1 text-[var(--text-muted)] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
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
                    className="calm-transition rounded-[6px] p-1 text-[var(--text-muted)] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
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
          className="calm-transition inline-flex flex-1 items-center justify-center gap-2 rounded-[10px] bg-[var(--accent)] px-4 py-2.5 text-[14px] font-medium text-white hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAnalyzing ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />
              <span>{copy.analyzingAction}</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" strokeWidth={1.75} />
              <span>{copy.analyzeAction}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={isAnalyzing}
          className="calm-transition inline-flex items-center gap-1.5 rounded-[10px] border border-[var(--border-strong)] bg-white px-3 py-2.5 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)] disabled:opacity-50"
        >
          <RotateCcw className="h-4 w-4" strokeWidth={1.5} />
          <span>{copy.clearAction}</span>
        </button>
      </div>
    </section>
  );
}
