'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { classify, backoffDelay, checkEndpoint, checkAll } = require('../src/monitor');
const { formatReport } = require('../src/report');

const noWait = async () => {};

test('classify: fast 200 is ok', () => assert.equal(classify(200, 120), 'ok'));
test('classify: slow 200 is degraded', () => assert.equal(classify(200, 3000), 'degraded'));
test('classify: 404 is degraded, 500 and null are down', () => {
  assert.equal(classify(404, 50), 'degraded');
  assert.equal(classify(500, 50), 'down');
  assert.equal(classify(null, 50), 'down');
});

test('backoff doubles and caps', () => {
  assert.equal(backoffDelay(0, 200, 5000), 200);
  assert.equal(backoffDelay(1, 200, 5000), 400);
  assert.equal(backoffDelay(10, 200, 5000), 5000);
});

test('checkEndpoint retries a down endpoint then succeeds', async () => {
  let calls = 0;
  const fetcher = async () => (++calls < 3 ? { status: 503 } : { status: 200 });
  const r = await checkEndpoint({ name: 'crm', url: 'https://example.com/crm' }, fetcher, { wait: noWait });
  assert.equal(r.health, 'ok');
  assert.equal(r.attempts, 3);
});

test('checkEndpoint gives up after maxRetries on network failure', async () => {
  const fetcher = async () => { throw new Error('ECONNREFUSED'); };
  const r = await checkEndpoint({ name: 'pay', url: 'https://example.com/pay' }, fetcher, { wait: noWait, maxRetries: 2 });
  assert.equal(r.health, 'down');
  assert.equal(r.attempts, 3);
  assert.equal(r.statusCode, null);
});

test('checkAll summarises and report renders', async () => {
  const responses = { 'https://example.com/a': 200, 'https://example.com/b': 404, 'https://example.com/c': 500 };
  const fetcher = async (url) => ({ status: responses[url] });
  const out = await checkAll(
    [
      { name: 'a', url: 'https://example.com/a' },
      { name: 'b', url: 'https://example.com/b' },
      { name: 'c', url: 'https://example.com/c' },
    ],
    fetcher,
    { wait: noWait, maxRetries: 0 },
  );
  assert.deepEqual(out.summary, { total: 3, ok: 1, degraded: 1, down: 1 });
  assert.match(formatReport(out), /1\/3 ok, 1 degraded, 1 down/);
});
