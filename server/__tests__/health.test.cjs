'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { createHealthHandler } = require('../utils/health.cjs');

function makeRes() {
  return { body: null, json(b) { this.body = b; } };
}

test('health handler 返回 ok + 版本 + 运行时长', async () => {
  const handler = createHealthHandler({ version: '9.9.9', startedAt: Date.now() - 5000 });
  const res = makeRes();
  await handler({}, res);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.version, '9.9.9');
  assert.ok(res.body.uptimeSeconds >= 5, `uptime=${res.body.uptimeSeconds}`);
  assert.match(res.body.timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
});

test('health handler 不依赖请求参数（无需鉴权可调用）', async () => {
  const handler = createHealthHandler({ version: '1.0.0', startedAt: Date.now() });
  const res = makeRes();
  await assert.doesNotReject(() => handler(undefined, res));
  assert.equal(res.body.status, 'ok');
});

test('health handler 注入数据新鲜度并在 TTL 内缓存', async () => {
  let calls = 0;
  const handler = createHealthHandler({
    version: '1.0.0',
    getFreshness: async () => { calls++; return { ok: true, today: '2026-12-06', checks: {} }; },
  });
  const res1 = makeRes();
  await handler({}, res1);
  assert.deepEqual(res1.body.dataFreshness, { ok: true, today: '2026-12-06', checks: {} });
  const res2 = makeRes();
  await handler({}, res2);
  assert.equal(calls, 1, '第二次探活应命中缓存');
});

test('数据新鲜度查询失败时不影响探活 200', async () => {
  const handler = createHealthHandler({
    version: '1.0.0',
    getFreshness: async () => { throw new Error('db down'); },
  });
  const res = makeRes();
  await handler({}, res);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.dataFreshness.ok, false);
  assert.match(res.body.dataFreshness.error, /db down/);
});
