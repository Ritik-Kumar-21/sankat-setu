export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_BUCKETS = 2000;
const requestBuckets = new Map<string, number[]>();

function isValidIpToken(value: string | undefined): value is string {
  return Boolean(value && value.length <= 64 && /^[a-f0-9:.,%]+$/i.test(value));
}

/**
 * Extracts a client identifier preferring platform-injected proxy headers
 * (x-vercel-forwarded-for / cf-connecting-ip / x-real-ip) over client-controlled XFF chains.
 */
export function getClientIdentifier(request: Request): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (isValidIpToken(vercelForwarded)) {
    return vercelForwarded;
  }

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (isValidIpToken(cfIp)) {
    return cfIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (isValidIpToken(realIp)) {
    return realIp;
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    // Prefer the rightmost proxy-appended IP rather than leftmost spoofable entry
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (isValidIpToken(rightmost)) {
      return rightmost;
    }
  }

  const ua = request.headers.get("user-agent")?.trim().slice(0, 48) || "unknown";
  return `local-client:${ua}`;
}

/**
 * Bounded in-memory sliding-window rate limiter to protect LLM API endpoints against abuse.
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig,
  now = Date.now(),
): RateLimitResult {
  const cutoff = now - config.windowMs;
  const existing = requestBuckets.get(key) ?? [];
  const active = existing.filter((timestamp) => timestamp > cutoff);

  if (active.length >= config.maxRequests) {
    const oldestActive = active[0] ?? now;
    const retryAfterMs = Math.max(1000, oldestActive + config.windowMs - now);
    requestBuckets.set(key, active);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  active.push(now);

  // Evict stale buckets (or oldest entries if active volume still exceeds capacity)
  if (requestBuckets.size >= MAX_BUCKETS && !requestBuckets.has(key)) {
    for (const [bucketKey, timestamps] of requestBuckets) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        requestBuckets.delete(bucketKey);
      }
      if (requestBuckets.size < MAX_BUCKETS * 0.8) {
        break;
      }
    }

    if (requestBuckets.size >= MAX_BUCKETS) {
      const deleteCount = Math.ceil(MAX_BUCKETS * 0.2);
      let removed = 0;
      for (const bucketKey of requestBuckets.keys()) {
        requestBuckets.delete(bucketKey);
        removed += 1;
        if (removed >= deleteCount) break;
      }
    }
  }

  requestBuckets.set(key, active);
  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - active.length),
    retryAfterSeconds: 0,
  };
}

/** Test helper to isolate sliding-window buckets between test cases. */
export function resetRateLimitStore(): void {
  requestBuckets.clear();
}
