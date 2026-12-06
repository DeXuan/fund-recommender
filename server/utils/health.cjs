'use strict';

/**
 * 健康检查处理器工厂
 *
 * 外部监控/负载均衡探活必须走无需登录的路径。nginx 只代理 /api/ 前缀，
 * 因此对外探活地址是 GET /api/health；/health 保留给服务器本机直连排查。
 */
function createHealthHandler({ version, startedAt = Date.now() }) {
  return function healthHandler(req, res) {
    res.json({
      status: 'ok',
      version,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    });
  };
}

module.exports = { createHealthHandler };