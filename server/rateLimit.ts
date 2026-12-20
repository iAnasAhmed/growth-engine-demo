export type RateLimitCheck = {
  allowed: boolean;
  status: 200 | 429;
  retryAfterMs: number;
};

/**
 * Simple per-IP cooldown rate limiter used by the local API middleware.
 */
export function createIpRateLimiter(windowMs: number) {
  const lastSeen = new Map<string, number>();

  return {
    check(ip: string, now = Date.now()): RateLimitCheck {
      const key = ip.trim() || 'unknown';
      const prev = lastSeen.get(key);
      if (prev !== undefined && now - prev < windowMs) {
        return { allowed: false, status: 429, retryAfterMs: windowMs - (now - prev) };
      }
      lastSeen.set(key, now);
      return { allowed: true, status: 200, retryAfterMs: 0 };
    },
  };
}
