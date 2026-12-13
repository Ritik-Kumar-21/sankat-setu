"use client";

import { useRef, useState, type RefObject } from "react";
import { ImagePlus, Mic, Square, Upload } from "lucide-react";
import { UI_COPY } from "@/lib/i18n";
import { formatDuration } from "@/lib/media-utils";
import type { UiLocale } from "@/lib/types";

interface MediaDropzoneProps {
  uiLocale: UiLocale;
  isRecording: boolean;
  recordingSeconds: number;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  onFilesSelected: (files: FileList | File[], modality?: "image" | "audio") => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
}

/**
 * Interactive drag-and-drop, file browser, and live voice recording control area.
 */
export function MediaDropzone({
  uiLocale,
  isRecording,
  recordingSeconds,
  canvasRef,
  onFilesSelected,
  onStartRecording,
  onStopRecording,
}: MediaDropzoneProps) {
  const copy = UI_COPY[uiLocale];
  const imageInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  return (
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
          onFilesSelected(e.dataTransfer.files);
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
              onFilesSelected(e.target.files, "image");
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
              onFilesSelected(e.target.files, "audio");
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
            onClick={onStartRecording}
            className="calm-transition inline-flex min-h-[34px] items-center gap-1.5 rounded-[8px] border border-[var(--border-strong)] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <Mic className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            <span>{copy.recordVoice}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onStopRecording}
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
  );
}
