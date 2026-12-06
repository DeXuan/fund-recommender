'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { createHealthHandler } = require('../utils/health.cjs');

test('health handler 返回 ok + 版本 + 运行时长', () => {
  const handler = createHealthHandler({ version: '9.9.9', startedAt: Date.now() - 5000 });
  const res = { body: null, json(b) { this.body = b; } };
  handler({}, res);
  assert.equal(res.body.status, 'ok');
  assert.equal(res.body.version, '9.9.9');
  assert.ok(res.body.uptimeSeconds >= 5, `uptime=${res.body.uptimeSeconds}`);
  assert.match(res.body.timestamp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
});

test('health handler 不依赖请求参数（无需鉴权可调用）', () => {
  const handler = createHealthHandler({ version: '1.0.0', startedAt: Date.now() });
  const res = { body: null, json(b) { this.body = b; } };
  assert.doesNotThrow(() => handler(undefined, res));
  assert.equal(res.body.status, 'ok');
});