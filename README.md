# API Integration Health Monitor (Demo)

A dependency-free Node.js demo that checks API endpoints, classifies each as
`ok`, `degraded` or `down`, retries failures with exponential backoff, and
prints a summary report.

**Honest labelling:** original demo based on the API/CRM/payment integration
work I do commercially. All endpoints are fake (`example.com`), there are no
API keys and no client data, and it is **not a production monitoring system**.

## How it classifies health

- `ok` — 2xx/3xx response within the latency budget (default 1500ms)
- `degraded` — 4xx response, or a successful but slow response
- `down` — 5xx response or network failure; retried with backoff
  (200ms, 400ms, … capped at 5s, default 2 retries)

## Architecture

- `src/monitor.js` — `classify`, `backoffDelay`, `checkEndpoint`, `checkAll`.
  The fetcher is injected, so tests use fake responses and never touch the
  network. Clock and sleep are injectable too, for deterministic tests.
- `src/report.js` — plain-text summary rendering.
- `test/monitor.test.js` — `node:test` suite, zero dependencies.
- `examples/endpoints.example.json` — fake endpoint config shape.

## Run the tests

```bash
npm test        # or: node --test
```

## Example usage

```js
const { checkAll } = require('./src/monitor');
const { formatReport } = require('./src/report');
const endpoints = require('./examples/endpoints.example.json');

const fetcher = async (url) => {
  const res = await fetch(url);
  return { status: res.status };
};

checkAll(endpoints, fetcher).then((out) => console.log(formatReport(out)));
```

## Next steps (if this were production)

- Per-endpoint auth headers from environment variables (never committed)
- History storage and uptime percentages
- Alerting on state change (email/Slack) instead of every failure
- Concurrent checks with a small pool for large endpoint lists

## Disclosure

Built with AI-assisted workflows, reviewed and tested by me. Fake endpoints
only; no client material.
