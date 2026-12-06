'use strict';

/**
 * v1.5.0
 * - cmb_products.buy_quota：招行产品申购上限（接口 defPurUuq，单位元；≥100 亿视为不限）
 * - fund_nav(nav_date) 索引：健康检查「最新净值日」与数据新鲜度探活按日期查询
 */
async function up(client) {
  await client.query(`
    DO $$ BEGIN
      ALTER TABLE cmb_products ADD COLUMN IF NOT EXISTS buy_quota NUMERIC(18,2);
    EXCEPTION WHEN duplicate_column THEN NULL;
    END $$
  `);
  await client.query('CREATE INDEX IF NOT EXISTS idx_fund_nav_nav_date ON fund_nav (nav_date DESC)');
}

module.exports = { up };
