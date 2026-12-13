import { describe, expect, it } from "vitest";
import {
  RequestBodyError,
  assertSameOriginIfPresent,
  parseBoundedJson,
  sanitizeFilename,
} from "@/lib/api-helpers";

describe("api-helpers security guards", () => {
  it("validates Origin against Host header and blocks cross-origin browser requests", () => {
    const cliReq = new Request("http://localhost:3000/api/analyze", { method: "POST" });
    expect(() => assertSameOriginIfPresent(cliReq)).not.toThrow();

    const sameOriginReq = new Request("http://localhost:3000/api/analyze", {
      method: "POST",
      headers: {
        host: "localhost:3000",
        origin: "http://localhost:3000",
      },
    });
    expect(() => assertSameOriginIfPresent(sameOriginReq)).not.toThrow();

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

  it("sanitizes dangerous filenames and path traversal segments", () => {
    expect(sanitizeFilename("../../etc/passwd\r\n")).toBe("._._etc_passwd_");
    expect(sanitizeFilename("   ")).toBe("attachment");
    expect(sanitizeFilename("a".repeat(200)).length).toBe(120);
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
