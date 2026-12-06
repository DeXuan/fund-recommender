'use strict';

/**
 * 数据新鲜度自检
 *
 * 背景：2026-12 曾出现「全量更新 INSERT 缺 NOT NULL 列」导致每日任务静默失败数月，
 * 页面数据看似正常但主档字段全部过期。本模块为 /api/health 与
 * `npm run check:data` 提供统一的新鲜度判定，避免同类问题再次无感发生。
 */

const DAY = 24 * 60 * 60 * 1000;

// 各数据源允许的最大滞后天数（含周末/节假日余量）
const THRESHOLDS = {
  fundNav: 4,        // 基金净值：最近交易日 + 周末
  fundsUpdated: 2,   // 主档批量刷新：至少一半基金在近 2 天内更新过
  fundsUpdatedRatio: 0.5,
  cmbNav: 7,         // 银行理财净值：公布节奏不一
  indices: 3,        // 指数行情
  sector: 5,         // 板块行情
};

function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysAgo(dateStr, now = new Date()) {
  if (!dateStr) return null;
  const d = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (isNaN(d.getTime())) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - d) / DAY);
}

async function getDataFreshness(pool, now = new Date()) {
  const today = localDate(now);
  const recentSince = localDate(new Date(now.getTime() - THRESHOLDS.fundsUpdated * DAY));

  const { rows } = await pool.query(
    `SELECT
       (SELECT MAX(nav_date)::text FROM fund_nav) AS fund_nav_latest,
       (SELECT COUNT(*)::int FROM funds WHERE updated_at >= $1::date) AS funds_recent,
       (SELECT COUNT(*)::int FROM funds) AS funds_total,
       (SELECT MAX(nav_date)::text FROM cmb_zhaoyin_nav) AS cmb_nav_latest,
       (SELECT MAX(updated_at)::text FROM market_indices) AS indices_updated_at,
       (SELECT MAX(trade_date)::text FROM sector_data) AS sector_latest`,
    [recentSince]
  );

  const r = rows[0] || {};
  const fundNavAge = daysAgo(r.fund_nav_latest, now);
  const cmbAge = daysAgo(r.cmb_nav_latest, now);
  const indicesAge = daysAgo(String(r.indices_updated_at || '').slice(0, 10), now);
  const sectorAge = daysAgo(r.sector_latest, now);
  const ratio = r.funds_total > 0 ? r.funds_recent / r.funds_total : 0;

  const checks = {
    fundNav: {
      latest: r.fund_nav_latest || null,
      ageDays: fundNavAge,
      maxAgeDays: THRESHOLDS.fundNav,
      ok: fundNavAge !== null && fundNavAge <= THRESHOLDS.fundNav,
    },
    fundsMaster: {
      recent: r.funds_recent || 0,
      total: r.funds_total || 0,
      ratio: Math.round(ratio * 1000) / 1000,
      minRatio: THRESHOLDS.fundsUpdatedRatio,
      maxAgeDays: THRESHOLDS.fundsUpdated,
      ok: ratio >= THRESHOLDS.fundsUpdatedRatio,
    },
    cmbNav: {
      latest: r.cmb_nav_latest || null,
      ageDays: cmbAge,
      maxAgeDays: THRESHOLDS.cmbNav,
      ok: cmbAge !== null && cmbAge <= THRESHOLDS.cmbNav,
    },
    marketIndices: {
      latest: r.indices_updated_at ? String(r.indices_updated_at).slice(0, 10) : null,
      ageDays: indicesAge,
      maxAgeDays: THRESHOLDS.indices,
      ok: indicesAge !== null && indicesAge <= THRESHOLDS.indices,
    },
    sector: {
      latest: r.sector_latest || null,
      ageDays: sectorAge,
      maxAgeDays: THRESHOLDS.sector,
      ok: sectorAge !== null && sectorAge <= THRESHOLDS.sector,
    },
  };

  return {
    ok: Object.values(checks).every((c) => c.ok),
    today,
    checks,
  };
}

module.exports = { getDataFreshness, THRESHOLDS, localDate, daysAgo };
