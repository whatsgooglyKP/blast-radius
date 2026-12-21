/**
 * Bounded retry with exponential backoff for transient Atlassian Cloud API
 * errors (429 rate limits and 502/503/504 gateway blips).
 *
 * Pure module (no Forge imports) so it can be unit tested with `node --test`.
 * Delays are capped so Forge's 25-second function/webtrigger limit is respected.
 */

export const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Parses a Retry-After header (seconds or HTTP-date) into ms, capped at maxMs. */
export const parseRetryAfterMs = (headerValue, maxMs = 2000) => {
  if (headerValue == null || headerValue === '') return null;
  const raw = String(headerValue).trim();
  const secs = Number(raw);
  if (Number.isFinite(secs) && secs >= 0) {
    return Math.min(maxMs, Math.round(secs * 1000));
  }
  const dateMs = Date.parse(raw);
  if (!Number.isNaN(dateMs)) {
    return Math.min(maxMs, Math.max(0, dateMs - Date.now()));
  }
  return null;
};

const getHeader = (res, name) => {
  if (!res || !res.headers) return null;
  if (typeof res.headers.get === 'function') return res.headers.get(name);
  const v = res.headers[name.toLowerCase()] ?? res.headers[name];
  return Array.isArray(v) ? v[0] : v ?? null;
};

/**
 * Calls `fn()` and retries transient HTTP 429/502/503/504 responses or
 * transient network errors (except AbortError). Returns the last response.
 */
export const withRetry = async (
  fn,
  { maxRetries = 2, baseDelayMs = 250, maxDelayMs = 2000, sleep = defaultSleep } = {}
) => {
  let attempt = 0;
  while (true) {
    try {
      const res = await fn();
      if (!res || !RETRYABLE_STATUS.has(res.status) || attempt >= maxRetries) {
        return res;
      }
      const retryAfter = parseRetryAfterMs(getHeader(res, 'retry-after'), maxDelayMs);
      const delay = retryAfter != null ? retryAfter : Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      attempt += 1;
      await sleep(delay);
    } catch (err) {
      if ((err && err.name === 'AbortError') || attempt >= maxRetries) {
        throw err;
      }
      const delay = Math.min(maxDelayMs, baseDelayMs * 2 ** attempt);
      attempt += 1;
      await sleep(delay);
    }
  }
};
