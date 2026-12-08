export class HttpError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`HTTP ${status}: ${body.slice(0, 300)}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
  }
}

export type FetchJsonOptions = {
  attempts?: number;
  timeoutMs?: number;
  baseDelayMs?: number;
  retryStatuses?: number[];
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Fetch JSON dengan timeout dan retry terbatas.
 * Hanya retry untuk error jaringan, 429, dan 5xx.
 */
export async function fetchJsonWithRetry<T>(
  url: string,
  init: RequestInit,
  options: FetchJsonOptions = {},
): Promise<T> {
  const {
    attempts = 3,
    timeoutMs = 10_000,
    baseDelayMs = 300,
    retryStatuses = [429, 500, 502, 503, 504],
  } = options;

  let lastError: unknown;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        ...init,
        cache: 'no-store',
        signal: AbortSignal.timeout(timeoutMs),
      });

      const text = await response.text();

      if (!response.ok) {
        if (retryStatuses.includes(response.status) && attempt < attempts) {
          await sleep(baseDelayMs * attempt);
          continue;
        }
        throw new HttpError(response.status, text);
      }

      if (!text) return undefined as T;

      try {
        return JSON.parse(text) as T;
      } catch {
        throw new HttpError(response.status, `Respons bukan JSON: ${text.slice(0, 200)}`);
      }
    } catch (error) {
      lastError = error;
      // HttpError non-retryable langsung dilempar.
      if (error instanceof HttpError) throw error;
      if (attempt >= attempts) throw error;
      await sleep(baseDelayMs * attempt);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Fetch gagal');
}
