// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  fetchSampleAttachment,
  fileToAttachment,
  formatBytes,
  formatDuration,
  inferSupportedMimeFromFile,
  isSafeDataImageMime,
} from "@/lib/media-utils";

describe("media-utils", () => {
  it("formats byte sizes and durations cleanly", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2.0 MB");

    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(65)).toBe("01:05");
  });

  it("enforces strict MIME allowlist (blocking SVG) and infers safe extensions", () => {
    expect(inferSupportedMimeFromFile({ name: "x.svg", type: "image/svg+xml" })).toBeNull();
    expect(inferSupportedMimeFromFile({ name: "clip.ogg", type: "" })).toEqual({
      modality: "audio",
      mimeType: "audio/ogg",
    });
    expect(inferSupportedMimeFromFile({ name: "script.exe", type: "" })).toBeNull();
    expect(isSafeDataImageMime("image/png")).toBe(true);
    expect(isSafeDataImageMime("image/svg+xml")).toBe(false);
  });

  it("encodes valid files and rejects SVG or files above 8 MB", async () => {
    const file = new File([new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])], "photo.png", {
      type: "image/png",
    });
    const encoded = await fileToAttachment(file, "image");
    expect(encoded.modality).toBe("image");
    expect(encoded.mimeType).toBe("image/png");
    expect(encoded.base64Data.length).toBeGreaterThan(4);

    const svgFile = new File(["<svg></svg>"], "bad.svg", { type: "image/svg+xml" });
    await expect(fileToAttachment(svgFile, "image")).rejects.toThrow(/Unsupported image file type/);

    const hugeFile = new File([new Uint8Array(10)], "huge.jpg", { type: "image/jpeg" });
    Object.defineProperty(hugeFile, "size", { value: 9 * 1024 * 1024 });
    await expect(fileToAttachment(hugeFile, "image")).rejects.toThrow(/8 MB/);
  });

  it("fetches sample attachment blobs and throws on HTTP error", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("abc", {
          status: 200,
          headers: { "Content-Type": "audio/wav" },
        }),
      )
      .mockResolvedValueOnce(new Response("Not found", { status: 404 }));

    try {
      const ok = await fetchSampleAttachment({
        url: "/samples/hindi-accident-voice.wav",
        name: "hindi-accident-voice.wav",
        mimeType: "audio/wav",
        modality: "audio",
      });
      expect(ok.modality).toBe("audio");
      expect(ok.mimeType).toBe("audio/wav");

      await expect(
        fetchSampleAttachment({
          url: "/samples/missing.wav",
          name: "missing.wav",
          mimeType: "audio/wav",
          modality: "audio",
        }),
      ).rejects.toThrow(/Unable to load sample media/);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
