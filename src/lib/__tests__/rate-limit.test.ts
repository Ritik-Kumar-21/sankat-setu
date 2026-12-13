import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  getClientIdentifier,
  resetRateLimitStore,
} from "@/lib/rate-limit";

describe("rate-limit", () => {
  beforeEach(() => {
    resetRateLimitStore();
  });

  it("allows requests within the sliding window and blocks excess traffic", () => {
    const config = { windowMs: 60_000, maxRequests: 3 };
    const t0 = 1_000_000;

    expect(checkRateLimit("client-a", config, t0).allowed).toBe(true);
    expect(checkRateLimit("client-a", config, t0 + 100).allowed).toBe(true);
    expect(checkRateLimit("client-a", config, t0 + 200).allowed).toBe(true);

    const blocked = checkRateLimit("client-a", config, t0 + 300);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // Different client remains unaffected
    expect(checkRateLimit("client-b", config, t0 + 300).allowed).toBe(true);

    // Once window expires, client-a is allowed again
    expect(checkRateLimit("client-a", config, t0 + 60_500).allowed).toBe(true);
  });

  it("extracts client identifier from forwarding headers safely", () => {
    const reqForwarded = new Request("http://localhost/api/analyze", {
      headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    });
    expect(getClientIdentifier(reqForwarded)).toBe("203.0.113.9");

    const reqRealIp = new Request("http://localhost/api/analyze", {
      headers: { "x-real-ip": "198.51.100.42" },
    });
    expect(getClientIdentifier(reqRealIp)).toBe("198.51.100.42");

    const reqLocal = new Request("http://localhost/api/analyze");
    expect(getClientIdentifier(reqLocal)).toBe("local-client");
  });
});
