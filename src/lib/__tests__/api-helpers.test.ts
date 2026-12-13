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

  it("enforces bounded JSON size even without Content-Length header", async () => {
    const req = new Request("http://localhost/api/analyze", {
      method: "POST",
      body: JSON.stringify({ data: "x".repeat(500) }),
    });
    await expect(parseBoundedJson(req, 100)).rejects.toMatchObject({
      statusCode: 413,
      code: "PAYLOAD_TOO_LARGE",
    });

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
