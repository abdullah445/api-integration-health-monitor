'use strict';

/**
 * Health classification, retry/backoff and checking for API endpoints.
 * The fetcher is injected, so tests run with fake responses and no network.
 * Demo project: no client endpoints, keys or data.
 */

const DEFAULTS = { slowMs: 1500, maxRetries: 2, baseDelayMs: 200, maxDelayMs: 5000 };

/** Classify one attempt: ok | degraded (slow or 4xx) | down (5xx / network). */
function classify(statusCode, latencyMs, slowMs = DEFAULTS.slowMs) {
  if (statusCode == null || statusCode >= 500) return 'down';
  if (statusCode >= 400) return 'degraded';
  if (latencyMs > slowMs) return 'degraded';
  return 'ok';
}

/** Exponential backoff with a cap. attempt starts at 0. */
function backoffDelay(attempt, baseDelayMs = DEFAULTS.baseDelayMs, maxDelayMs = DEFAULTS.maxDelayMs) {
  return Math.min(baseDelayMs * 2 ** attempt, maxDelayMs);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Check one endpoint, retrying only when it looks down.
 * fetcher(url) must resolve to { status } or throw on network failure.
 * `now` and `wait` are injectable for deterministic tests.
 */
async function checkEndpoint(endpoint, fetcher, options = {}) {
  const { slowMs, maxRetries, baseDelayMs, maxDelayMs } = { ...DEFAULTS, ...options };
  const now = options.now || Date.now;
  const wait = options.wait || sleep;

  let attempts = 0;
  let last = { statusCode: null, latencyMs: null, health: 'down' };

  while (attempts <= maxRetries) {
    const start = now();
    try {
      const res = await fetcher(endpoint.url);
      const latencyMs = now() - start;
      last = { statusCode: res.status, latencyMs, health: classify(res.status, latencyMs, slowMs) };
    } catch {
      last = { statusCode: null, latencyMs: now() - start, health: 'down' };
    }
    attempts++;
    if (last.health !== 'down' || attempts > maxRetries) break;
    await wait(backoffDelay(attempts - 1, baseDelayMs, maxDelayMs));
  }

  return { name: endpoint.name, url: endpoint.url, attempts, ...last };
}

/** Check all endpoints and summarise counts by health. */
async function checkAll(endpoints, fetcher, options = {}) {
  const results = [];
  for (const endpoint of endpoints) {
    results.push(await checkEndpoint(endpoint, fetcher, options));
  }
  const summary = { total: results.length, ok: 0, degraded: 0, down: 0 };
  for (const r of results) summary[r.health]++;
  return { results, summary };
}

module.exports = { classify, backoffDelay, checkEndpoint, checkAll, DEFAULTS };
