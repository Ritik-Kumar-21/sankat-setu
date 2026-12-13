import {
  CLIENT_ALLOWED_AUDIO_MIME_TYPES,
  CLIENT_ALLOWED_IMAGE_MIME_TYPES,
} from "@/lib/models";
import type { MediaAttachmentPayload } from "@/lib/types";

export const MAX_IMAGE_FILES = 4;
export const MAX_AUDIO_FILES = 2;
export const MAX_SINGLE_FILE_BYTES = 8 * 1024 * 1024;
const IMAGE_OPTIMIZE_THRESHOLD_BYTES = 350 * 1024;
const PNG_TO_JPEG_THRESHOLD_BYTES = 900 * 1024;
const MAX_IMAGE_DIMENSION = 1200;

const EXTENSION_MIME_MAP: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  wav: "audio/wav",
  webm: "audio/webm",
  ogg: "audio/ogg",
  opus: "audio/opus",
  mp3: "audio/mpeg",
  m4a: "audio/m4a",
  mp4: "audio/mp4",
  aac: "audio/aac",
};

export function inferSupportedMimeFromFile(
  file: Pick<File, "name" | "type">,
): { modality: "image" | "audio"; mimeType: string } | null {
  const rawMime = file.type.split(";")[0]?.trim().toLowerCase() ?? "";
  if (CLIENT_ALLOWED_IMAGE_MIME_TYPES.has(rawMime)) {
    return { modality: "image", mimeType: rawMime === "image/jpg" ? "image/jpeg" : rawMime };
  }
  if (CLIENT_ALLOWED_AUDIO_MIME_TYPES.has(rawMime)) {
    return { modality: "audio", mimeType: rawMime };
  }

  // Only fall back to extension matching when browser omits MIME (e.g., certain mobile/drag inputs)
  if (!rawMime) {
    const ext = file.name.split(".").pop()?.trim().toLowerCase() ?? "";
    const inferred = EXTENSION_MIME_MAP[ext];
    if (inferred && CLIENT_ALLOWED_IMAGE_MIME_TYPES.has(inferred)) {
      return { modality: "image", mimeType: inferred };
    }
    if (inferred && CLIENT_ALLOWED_AUDIO_MIME_TYPES.has(inferred)) {
      return { modality: "audio", mimeType: inferred };
    }
  }

  return null;
}

export function isSafeDataImageMime(mimeType: string): boolean {
  return CLIENT_ALLOWED_IMAGE_MIME_TYPES.has(mimeType.split(";")[0]?.trim().toLowerCase() ?? "");
}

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
 * Downscales large images in the browser before Base64 encoding to reduce upload size
 * and Gemini API latency while keeping text and scene hazards legible.
 */
async function optimizeImageBlob(
  blob: Blob,
  mimeType: string,
): Promise<{ blob: Blob; mimeType: string }> {
  if (
    blob.size <= IMAGE_OPTIMIZE_THRESHOLD_BYTES ||
    typeof document === "undefined" ||
    typeof createImageBitmap === "undefined"
  ) {
    return { blob, mimeType: mimeType || "image/jpeg" };
  }

  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return { blob, mimeType: mimeType || "image/jpeg" };
    }

    const useJpegForLargePng = mimeType === "image/png" && blob.size > PNG_TO_JPEG_THRESHOLD_BYTES;
    const targetMime = mimeType === "image/png" && !useJpegForLargePng ? "image/png" : "image/jpeg";
    if (targetMime === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const compressed = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, targetMime, 0.85),
    );
    if (compressed && compressed.size < blob.size) {
      return { blob: compressed, mimeType: targetMime };
    }
  } catch {
    // Fall back to original blob if canvas decode is unsupported
  }

  return { blob, mimeType: mimeType || "image/jpeg" };
}

export async function fileToAttachment(
  file: File,
  modality: "image" | "audio",
): Promise<MediaAttachmentPayload> {
  if (file.size > MAX_SINGLE_FILE_BYTES) {
    throw new Error(`"${file.name}" exceeds the 8 MB per-file limit.`);
  }

  const detected = inferSupportedMimeFromFile(file);
  if (file.type.trim() && (!detected || detected.modality !== modality)) {
    throw new Error(`Unsupported ${modality} file type: ${file.name}`);
  }

  let targetBlob: Blob = file;
  let cleanMime =
    detected?.mimeType ??
    (modality === "image" ? "image/png" : "audio/webm");

  if (modality === "image") {
    const optimized = await optimizeImageBlob(file, cleanMime);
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
  signal?: AbortSignal;
}): Promise<MediaAttachmentPayload> {
  const response = await fetch(params.url, { signal: params.signal });
  if (!response.ok) {
    throw new Error(`Unable to load sample media: ${params.name}`);
  }
  const rawBlob = await response.blob();
  let targetBlob = rawBlob;
  let targetMime = params.mimeType;

  if (params.modality === "image") {
    const optimized = await optimizeImageBlob(rawBlob, params.mimeType);
    targetBlob = optimized.blob;
    targetMime = optimized.mimeType;
  }

  const base64Data = await blobToBase64(targetBlob);
  return {
    id: `sample-${params.name}-${Math.random().toString(36).slice(2, 7)}`,
    name: params.name,
    modality: params.modality,
    mimeType: targetMime,
    base64Data,
    sizeBytes: targetBlob.size,
  };
}
