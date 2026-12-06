'use strict';

/**
 * cmb_products 增加自选清单快照字段
 * - status_tags：招行 App 展示的状态/特色标签，逗号分隔（如「持有,历史月月正收益」）
 * - return_1m_snapshot / return_3m_snapshot：App 展示的近1月/近3月年化收益率，
 *   人工维护的快照值；有值时优先于按净值计算的年化收益展示
 */
async function up(client) {
  await client.query(`
    DO $$ BEGIN
      ALTER TABLE cmb_products ADD COLUMN IF NOT EXISTS status_tags VARCHAR(200) DEFAULT '';
      ALTER TABLE cmb_products ADD COLUMN IF NOT EXISTS return_1m_snapshot NUMERIC(8,2);
      ALTER TABLE cmb_products ADD COLUMN IF NOT EXISTS return_3m_snapshot NUMERIC(8,2);
    EXCEPTION WHEN duplicate_column THEN NULL;
    END $$
  `);
}

module.exports = { up };