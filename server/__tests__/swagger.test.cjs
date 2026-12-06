'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const pkg = require('../../package.json');
const docsRouter = require('../swagger-docs.cjs');

function listen(app) {
  return new Promise((resolve) => {
    const srv = app.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

test('docsEnabled 门控逻辑', () => {
  const { docsEnabled } = docsRouter;
  assert.equal(docsEnabled({ NODE_ENV: 'production' }), false);
  assert.equal(docsEnabled({ NODE_ENV: 'production', DOCS_PUBLIC: 'true' }), true);
  assert.equal(docsEnabled({ NODE_ENV: 'development' }), true);
  assert.equal(docsEnabled({}), true);
  assert.equal(docsEnabled({ NODE_ENV: 'development', DOCS_PUBLIC: 'false' }), false);
});

test('开发模式下 /json 返回 spec，版本与 package.json 同步', async () => {
  const savedEnv = process.env.NODE_ENV;
  const savedPublic = process.env.DOCS_PUBLIC;
  process.env.NODE_ENV = 'development';
  delete process.env.DOCS_PUBLIC;
  const app = express();
  app.use('/api/docs', docsRouter);
  const srv = await listen(app);
  try {
    const port = srv.address().port;
    const res = await fetch(`http://127.0.0.1:${port}/api/docs/json`);
    assert.equal(res.status, 200);
    const j = await res.json();
    assert.equal(j.info.version, pkg.version, 'swagger 版本应跟随 package.json');
    assert.ok(Object.keys(j.paths).length >= 20, 'paths 数量异常偏少');
  } finally {
    srv.close();
    if (savedEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = savedEnv;
    if (savedPublic === undefined) delete process.env.DOCS_PUBLIC; else process.env.DOCS_PUBLIC = savedPublic;
  }
});

test('生产模式默认 404，DOCS_PUBLIC=true 时恢复', async () => {
  const savedEnv = process.env.NODE_ENV;
  const savedPublic = process.env.DOCS_PUBLIC;
  process.env.NODE_ENV = 'production';
  delete process.env.DOCS_PUBLIC;
  const app = express();
  app.use('/api/docs', docsRouter);
  const srv = await listen(app);
  try {
    const port = srv.address().port;
    const blocked = await fetch(`http://127.0.0.1:${port}/api/docs/json`);
    assert.equal(blocked.status, 404);
    process.env.DOCS_PUBLIC = 'true';
    const open = await fetch(`http://127.0.0.1:${port}/api/docs/json`);
    assert.equal(open.status, 200);
  } finally {
    srv.close();
    if (savedEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = savedEnv;
    if (savedPublic === undefined) delete process.env.DOCS_PUBLIC; else process.env.DOCS_PUBLIC = savedPublic;
  }
});