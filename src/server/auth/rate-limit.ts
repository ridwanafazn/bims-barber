const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

type Entry = {
  count: number;
  resetAt: number;
};

const attempts = new Map<string, Entry>();

export function loginRateLimit(
  key: string,
  now = Date.now(),
): { ok: boolean; retryAfterSeconds: number } {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.delete(key);
    return { ok: true, retryAfterSeconds: 0 };
  }

  if (entry.count >= MAX_ATTEMPTS) {
    return {
      ok: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000),
      ),
    };
  }

  return { ok: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(key: string, now = Date.now()): void {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  entry.count += 1;
}

export function clearLoginFailures(key: string): void {
  attempts.delete(key);
}

export function loginKeyFromHeaders(
  forwardedFor: string | null,
  realIp: string | null,
): string {
  return (
    forwardedFor?.split(',')[0]?.trim() ||
    realIp?.trim() ||
    'unknown'
  );
}
