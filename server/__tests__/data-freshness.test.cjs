'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { getDataFreshness, localDate, daysAgo } = require('../utils/data-freshness.cjs');

const NOW = new Date('2026-12-06T21:00:00');

function mockPool(row) {
  return {
    calls: 0,
    async query() {
      this.calls++;
      return { rows: [row] };
    },
  };
}

const FRESH_ROW = {
  fund_nav_latest: '2026-12-04',
  funds_recent: 6500,
  funds_total: 6538,
  cmb_nav_latest: '2026-12-04',
  indices_updated_at: '2026-12-06 21:29:54',
  sector_latest: '2026-12-04',
};

test('localDate/daysAgo 本地时区计算', () => {
  assert.equal(localDate(NOW), '2026-12-06');
  assert.equal(daysAgo('2026-12-04', NOW), 2);
  assert.equal(daysAgo(null, NOW), null);
  assert.equal(daysAgo('invalid', NOW), null);
});

test('全部数据新鲜时 ok=true', async () => {
  const pool = mockPool(FRESH_ROW);
  const r = await getDataFreshness(pool, NOW);
  assert.equal(r.ok, true);
  assert.equal(r.checks.fundNav.ok, true);
  assert.equal(r.checks.fundsMaster.ok, true);
  assert.equal(r.checks.cmbNav.ok, true);
  assert.equal(r.checks.marketIndices.ok, true);
  assert.equal(r.checks.sector.ok, true);
  assert.equal(pool.calls, 1);
});

test('基金净值过期时 ok=false 且标记 fundNav', async () => {
  const pool = mockPool({ ...FRESH_ROW, fund_nav_latest: '2026-11-20' });
  const r = await getDataFreshness(pool, NOW);
  assert.equal(r.ok, false);
  assert.equal(r.checks.fundNav.ok, false);
  assert.ok(r.checks.fundNav.ageDays > 4);
  assert.equal(r.checks.cmbNav.ok, true);
});

test('基金主档刷新比例不足时 ok=false', async () => {
  const pool = mockPool({ ...FRESH_ROW, funds_recent: 100 });
  const r = await getDataFreshness(pool, NOW);
  assert.equal(r.ok, false);
  assert.equal(r.checks.fundsMaster.ok, false);
  assert.ok(r.checks.fundsMaster.ratio < 0.5);
});

test('无任何净值数据时判定为不新鲜', async () => {
  const pool = mockPool({
    fund_nav_latest: null,
    funds_recent: 0,
    funds_total: 0,
    cmb_nav_latest: null,
    indices_updated_at: null,
    sector_latest: null,
  });
  const r = await getDataFreshness(pool, NOW);
  assert.equal(r.ok, false);
  assert.equal(r.checks.fundNav.ageDays, null);
});
