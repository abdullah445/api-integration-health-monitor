'use strict';

/** Render a plain-text summary report from checkAll() output. */
function formatReport({ results, summary }) {
  const lines = [
    `API health: ${summary.ok}/${summary.total} ok, ${summary.degraded} degraded, ${summary.down} down`,
  ];
  for (const r of results) {
    const code = r.statusCode == null ? 'no response' : `HTTP ${r.statusCode}`;
    const latency = r.latencyMs == null ? '-' : `${r.latencyMs}ms`;
    const retries = r.attempts > 1 ? `, ${r.attempts} attempts` : '';
    lines.push(`- [${r.health}] ${r.name} (${code}, ${latency}${retries})`);
  }
  return lines.join('\n');
}

module.exports = { formatReport };
