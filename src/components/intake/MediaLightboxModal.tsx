"use client";

import Image from "next/image";
import { useRef } from "react";
import { X } from "lucide-react";
import { useModalFocusTrap } from "@/hooks/useModalFocusTrap";
import { formatBytes, isSafeDataImageMime } from "@/lib/media-utils";
import type { MediaAttachmentPayload, UiLocale } from "@/lib/types";

interface MediaLightboxModalProps {
  image: MediaAttachmentPayload | null;
  uiLocale: UiLocale;
  onClose: () => void;
}

/**
 * Accessible modal dialog for full-resolution inspection of uploaded crisis photographs or screenshots.
 */
export function MediaLightboxModal({ image, uiLocale, onClose }: MediaLightboxModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useModalFocusTrap({
    open: Boolean(image),
    containerRef: dialogRef,
    initialFocusRef: closeBtnRef,
    onClose,
  });

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${image.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1f1b16]/75 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-3 shadow-2xl"
      >
        <div className="mb-2 flex items-center justify-between gap-4">
          <span className="truncate text-[13px] font-medium text-[var(--text-primary)]">
            {image.name} ({formatBytes(image.sizeBytes)})
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label={uiLocale === "hi" ? "छवि पूर्वावलोकन बंद करें" : "Close image preview"}
            className="calm-transition inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded-[8px] p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {isSafeDataImageMime(image.mimeType) && (
          <Image
            src={`data:${image.mimeType};base64,${image.base64Data}`}
            alt={image.name}
            width={1000}
            height={700}
            unoptimized
            className="max-h-[75vh] w-auto rounded-[8px] object-contain"
          />
        )}
      </div>
    </div>
  );
}
