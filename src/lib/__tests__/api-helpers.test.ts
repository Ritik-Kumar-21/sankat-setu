import { describe, expect, it } from "vitest";
import {
  RequestBodyError,
  assertSameOriginIfPresent,
  parseBoundedJson,
  sanitizeFilename,
  sanitizeUserText,
  verifyMediaMagicBytes,
} from "@/lib/api-helpers";

describe("api-helpers security guards", () => {
  it("validates Origin and Sec-Fetch-Site headers against cross-origin requests", () => {
    const cliReq = new Request("http://localhost:3000/api/analyze", { method: "POST" });
    expect(() => assertSameOriginIfPresent(cliReq)).not.toThrow();

    const sameOriginReq = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(() => assertSameOriginIfPresent(sameOriginReq)).not.toThrow();

    const crossSiteFetchReq = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        "sec-fetch-site": "cross-site",
      },
    });
    expect(() => assertSameOriginIfPresent(crossSiteFetchReq)).toThrow(RequestBodyError);

    const crossOriginReq = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "https://attacker.example",
      },
    });
    expect(() => assertSameOriginIfPresent(crossOriginReq)).toThrow(RequestBodyError);

    const malformedOriginReq = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "not-a-valid-url",
      },
    });
    expect(() => assertSameOriginIfPresent(malformedOriginReq)).toThrow(RequestBodyError);
  });

  it("sanitizes filenames and removes control/BiDi override characters from text", () => {
    expect(sanitizeFilename("../../etc/passwd\r\n")).toBe("._._etc_passwd_");
    expect(sanitizeFilename("   ")).toBe("attachment");
    expect(sanitizeFilename("a".repeat(200)).length).toBe(120);

    expect(sanitizeUserText("  मदद\u202E\u0000 करें \n")).toBe("मदद करें");
  });

  it("verifies binary magic bytes for supported image and audio formats and rejects spoofs", () => {
    expect(verifyMediaMagicBytes("image/png", "iVBORw0KGgoAAAAN")).toBe(true);
    expect(verifyMediaMagicBytes("image/jpeg", "/9j/4AAQSkZJRgAB")).toBe(true);
    expect(verifyMediaMagicBytes("audio/webm", "GkXfo59ChoEBQveB")).toBe(true);
    expect(verifyMediaMagicBytes("audio/wav", "UklGRiQAAABXQVZFZm10IA==")).toBe(true);

    // Spoofed HTML/script disguised as PNG or JPEG
    const spoofedHtmlB64 = Buffer.from("<html><script>alert(1)</script></html>").toString("base64");
    expect(verifyMediaMagicBytes("image/png", spoofedHtmlB64)).toBe(false);
    expect(verifyMediaMagicBytes("image/jpeg", spoofedHtmlB64)).toBe(false);
    expect(verifyMediaMagicBytes("audio/wav", spoofedHtmlB64)).toBe(false);
  });

  it("enforces bounded JSON size via incremental streaming even without Content-Length", async () => {
    let chunksPulled = 0;
    const oversizedStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        chunksPulled += 1;
        if (chunksPulled > 10) {
          controller.close();
          return;
        }
        controller.enqueue(new Uint8Array(64).fill(97));
      },
    });
    const streamReq = new Request("http://localhost/api/analyze", {
      method: "POST",
      body: oversizedStream,
      duplex: "half",
    } as RequestInit);

    await expect(parseBoundedJson(streamReq, 100)).rejects.toMatchObject({
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE",
    });
    // Must abort reader early after crossing 100 bytes rather than buffering all 640 bytes
    expect(chunksPulled).toBeLessThanOrEqual(3);

    const badJsonReq = new Request("http://localhost/api/analyze", {
      method: "POST",
      body: "{not-json",
    });
    await expect(parseBoundedJson(badJsonReq, 1024)).rejects.toMatchObject({
      statusCode: 400,
      code: "INVALID_JSON",
    });
  });
});
