'use strict';

/**
 * API 文档（Swagger UI）
 *
 * spec 独立放在 swagger-spec.json，版本从 package.json 注入，避免再次过期。
 * 生产环境默认不公开（防 API 结构外泄），需要时设 DOCS_PUBLIC=true 开放。
 */

const express = require('express');
const pkg = require('../package.json');
const spec = require('./swagger-spec.json');

/** 生产默认关闭；非生产（开发/测试/CI）默认开放；DOCS_PUBLIC 显式覆盖 */
function docsEnabled(env = process.env) {
  if (env.DOCS_PUBLIC === 'true') return true;
  if (env.DOCS_PUBLIC === 'false') return false;
  return env.NODE_ENV !== 'production';
}

const router = express.Router();

router.use((req, res, next) => {
  if (!docsEnabled()) {
    return res.status(404).json({ error: 'API 文档未开放（生产默认关闭，设 DOCS_PUBLIC=true 开启）' });
  }
  next();
});

router.get('/json', (req, res) => {
  res.json({ ...spec, info: { ...spec.info, version: pkg.version } });
});

router.get('/', (req, res) => {
  res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>API Docs</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css"></head><body><div id="swagger"></div><script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:"/api/docs/json",dom_id:"#swagger"})</script></body></html>`);
});

router.docsEnabled = docsEnabled;

module.exports = router;