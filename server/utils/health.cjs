'use strict';

/**
 * 健康检查处理器工厂
 *
 * 外部监控/负载均衡探活必须走无需登录的路径。nginx 只代理 /api/ 前缀，
 * 因此对外探活地址是 GET /api/health；/health 保留给服务器本机直连排查。
 *
 * dataFreshness：可选注入的数据新鲜度提供函数，结果缓存 freshnessTtlMs，
 * 避免高频探活打爆数据库；查询失败只标记 dataFreshness.error，不影响 200 探活。
 */
function createHealthHandler({ version, startedAt = Date.now(), getFreshness = null, freshnessTtlMs = 60000 }) {
  let cache = { at: 0, data: null, error: null };

  return async function healthHandler(req, res) {
    const body = {
      status: 'ok',
      version,
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
    };

    if (typeof getFreshness === 'function') {
      if (!cache.data || Date.now() - cache.at > freshnessTtlMs) {
        try {
          cache = { at: Date.now(), data: await getFreshness(), error: null };
        } catch (e) {
          cache = { at: Date.now(), data: null, error: e.message || '数据新鲜度检查失败' };
        }
      }
      body.dataFreshness = cache.data || { ok: false, error: cache.error };
    }

    res.json(body);
  };
}

module.exports = { createHealthHandler };
