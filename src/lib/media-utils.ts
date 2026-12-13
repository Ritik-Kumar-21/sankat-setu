import type { MediaAttachmentPayload } from "@/lib/types";

export const MAX_IMAGE_FILES = 4;
export const MAX_AUDIO_FILES = 2;
export const MAX_SINGLE_FILE_BYTES = 8 * 1024 * 1024;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Failed to encode attachment."));
        return;
      }
      const commaIndex = result.indexOf(",");
      resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
    };
    reader.onerror = () => reject(new Error("Unable to read media file."));
    reader.readAsDataURL(blob);
  });
}

export async function fileToAttachment(
  file: File,
  modality: "image" | "audio",
): Promise<MediaAttachmentPayload> {
  if (file.size > MAX_SINGLE_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 8 MB per-file limit.`);
  }

  const base64Data = await blobToBase64(file);
  const fallbackMime = modality === "image" ? "image/png" : "audio/webm";
  const cleanMime = (file.type || fallbackMime).split(";")[0]?.trim() || fallbackMime;

  return {
    id: `${modality}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name || `${modality}-${Date.now()}`,
    modality,
    mimeType: cleanMime,
    base64Data,
    sizeBytes: file.size,
  };
}

export async function fetchSampleAttachment(params: {
  url: string;
  name: string;
  mimeType: string;
  modality: "image" | "audio";
}): Promise<MediaAttachmentPayload> {
  const response = await fetch(params.url);
  if (!response.ok) {
    throw new Error(`Unable to load sample media: ${params.name}`);
  }
  const blob = await response.blob();
  const base64Data = await blobToBase64(blob);
  return {
    id: `sample-${params.name}-${Math.random().toString(36).slice(2, 7)}`,
    name: params.name,
    modality: params.modality,
    mimeType: params.mimeType,
    base64Data,
    sizeBytes: blob.size,
  };
}
