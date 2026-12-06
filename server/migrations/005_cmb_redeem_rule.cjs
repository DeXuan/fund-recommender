'use strict';

/**
 * cmb_products 增加赎回规则字段
 * 存储形式如「持有7天后每日可赎」「每90天可赎」「每季可赎」
 */
async function up(client) {
  await client.query(`
    DO $$ BEGIN
      ALTER TABLE cmb_products ADD COLUMN IF NOT EXISTS redeem_rule VARCHAR(100) DEFAULT '';
    EXCEPTION WHEN duplicate_column THEN NULL;
    END $$
  `);
}

module.exports = { up };
