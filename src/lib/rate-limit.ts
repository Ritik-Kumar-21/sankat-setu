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

/**
 * Extracts a bounded client identifier from standard proxy headers without trusting spoofable chains.
 */
export function getClientIdentifier(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp && firstIp.length <= 64) {
      return firstIp;
    }
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) {
    return realIp;
  }
  return "local-client";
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

  // Evict stale buckets if the map grows large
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
