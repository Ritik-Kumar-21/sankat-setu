import type { MediaAttachmentPayload } from "@/lib/types";

export const MAX_IMAGE_FILES = 4;
export const MAX_AUDIO_FILES = 2;
export const MAX_SINGLE_FILE_BYTES = 8 * 1024 * 1024;
const IMAGE_OPTIMIZE_THRESHOLD_BYTES = 1.8 * 1024 * 1024;
const MAX_IMAGE_DIMENSION = 1600;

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

export async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof blob.arrayBuffer === "function") {
    const buffer = await blob.arrayBuffer();
    if (typeof Buffer !== "undefined") {
      return Buffer.from(buffer).toString("base64");
    }
    const bytes = new Uint8Array(buffer);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }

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

/**
 * Downscales oversized camera images in the browser before Base64 encoding to reduce upload size
 * and Gemini API latency while keeping text and scene hazards sharp.
 */
async function optimizeImageBlob(file: File): Promise<{ blob: Blob; mimeType: string }> {
  if (
    file.size <= IMAGE_OPTIMIZE_THRESHOLD_BYTES ||
    typeof document === "undefined" ||
    typeof createImageBitmap === "undefined"
  ) {
    return { blob: file, mimeType: file.type || "image/jpeg" };
  }

  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return { blob: file, mimeType: file.type || "image/jpeg" };
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const targetMime = file.type === "image/png" ? "image/png" : "image/jpeg";
    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, 0.86),
    );
    if (compressed && compressed.size < file.size) {
      return { blob: compressed, mimeType: targetMime };
    }
  } catch {
    // Fall back to original blob if canvas decode is unsupported
  }

  return { blob: file, mimeType: file.type || "image/jpeg" };
}

export async function fileToAttachment(
  file: File,
  modality: "image" | "audio",
): Promise<MediaAttachmentPayload> {
  if (file.size > MAX_SINGLE_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 8 MB per-file limit.`);
  }

  let targetBlob: Blob = file;
  let cleanMime =
    (file.type || (modality === "image" ? "image/png" : "audio/webm"))
      .split(";")[0]
      ?.trim() || "application/octet-stream";

  if (modality === "image") {
    const optimized = await optimizeImageBlob(file);
    targetBlob = optimized.blob;
    cleanMime = optimized.mimeType;
  }

  const base64Data = await blobToBase64(targetBlob);

  return {
    id: `${modality}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name || `${modality}-${Date.now()}`,
    modality,
    mimeType: cleanMime,
    base64Data,
    sizeBytes: targetBlob.size,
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
