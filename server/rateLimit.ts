export type RateLimitCheck = {
  allowed: boolean;
  status: 200 | 429;
  retryAfterMs: number;
};

/**
 * Bounded per-IP cooldown rate limiter used by the local API middleware.
 * Prunes expired entries and enforces maxEntries so IP floods cannot grow memory unboundedly.
 */
export function createIpRateLimiter(windowMs: number, maxEntries = 1000) {
  const lastSeen = new Map<string, number>();

  function prune(now: number) {
    for (const [k, ts] of lastSeen) {
      if (now - ts >= windowMs) {
        lastSeen.delete(k);
      }
    }
    while (lastSeen.size >= maxEntries) {
      const oldest = lastSeen.keys().next().value;
      if (oldest === undefined) break;
      lastSeen.delete(oldest);
    }
  }

  return {
    check(ip: string, now = Date.now()): RateLimitCheck {
      const key = ip.trim() || 'unknown';
      const prev = lastSeen.get(key);
      if (prev !== undefined && now - prev < windowMs) {
        return { allowed: false, status: 429, retryAfterMs: windowMs - (now - prev) };
      }
      if (!lastSeen.has(key) && lastSeen.size >= maxEntries) {
        prune(now);
      }
      lastSeen.set(key, now);
      return { allowed: true, status: 200, retryAfterMs: 0 };
    },
    size(): number {
      return lastSeen.size;
    },
  };
}
