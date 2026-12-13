"use client";

import Image from "next/image";
import { AudioLines, Trash2, ZoomIn } from "lucide-react";
import { formatBytes, isSafeDataImageMime } from "@/lib/media-utils";
import type { MediaAttachmentPayload, UiLocale } from "@/lib/types";

interface AttachmentListProps {
  uiLocale: UiLocale;
  imageAttachments: MediaAttachmentPayload[];
  audioAttachments: MediaAttachmentPayload[];
  onInspectImage: (attachment: MediaAttachmentPayload) => void;
  onRemoveAttachment: (id: string) => void;
}

/**
 * Displays attached images/screenshots (with inspect triggers) and recorded/uploaded audio clips.
 */
export function AttachmentList({
  uiLocale,
  imageAttachments,
  audioAttachments,
  onInspectImage,
  onRemoveAttachment,
}: AttachmentListProps) {
  const removePrefix = uiLocale === "hi" ? "हटाएँ" : "Remove";
  const inspectPrefix = uiLocale === "hi" ? "बड़ा देखें" : "Inspect";

  return (
    <>
      {imageAttachments.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          {imageAttachments.map((img) => (
            <div
              key={img.id}
              className="group relative overflow-hidden rounded-[10px] border border-[var(--border-hairline)] bg-white"
            >
              <button
                type="button"
                onClick={() => onInspectImage(img)}
                aria-label={`${inspectPrefix} ${img.name}`}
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
                  onClick={() => onRemoveAttachment(img.id)}
                  aria-label={`${removePrefix} ${img.name}`}
                  className="calm-transition inline-flex min-h-[28px] min-w-[28px] items-center justify-center rounded-[6px] p-1.5 text-[var(--text-muted)] hover:bg-[#fef2f2] hover:text-[#b91c1c]"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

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
                  onClick={() => onRemoveAttachment(clip.id)}
                  aria-label={`${removePrefix} ${clip.name}`}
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
    </>
  );
}
