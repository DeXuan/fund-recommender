/**
 * 招行理财自选清单导入脚本
 *
 * 把 scripts/cmb_holdings_snapshot.json 中人工维护的
 * 产品名 / 赎回规则 / 状态标签 / 近1月·近3月年化收益率 写入 cmb_products。
 *
 * 净值、净值日期、风险等级、产品状态由抓取脚本（update-cmb-nav-session.py）维护，
 * 本脚本不覆盖这些字段；产品行不存在时先建占位行，等抓取脚本补充。
 *
 * 用法：node scripts/import-cmb-holdings.cjs [--dry-run]
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const dryRun = process.argv.includes('--dry-run');
const snapshot = JSON.parse(fs.readFileSync(path.join(__dirname, 'cmb_holdings_snapshot.json'), 'utf8'));

/**
 * 从赎回规则推导投资期限（页面「投资期限」列）：
 * 持有7天后每日可赎 → 7天；每1个月可赎 → 30天；每日可赎 → 灵活。
 */
function derivePeriod(rule) {
  if (!rule) return '';
  const dayMatch = rule.match(/(\d+)\s*(?:天|日|个自然日)/);
  if (dayMatch) return `${dayMatch[1]}天`;
  if (/1个月|一个月/.test(rule)) return '30天';
  if (/3个月|三个月/.test(rule)) return '90天';
  if (/双周/.test(rule)) return '14天';
  if (/一周/.test(rule)) return '7天';
  if (/季/.test(rule)) return '90天';
  const num = rule.match(/(\d+)/);
  if (num) return `${num[1]}天`;
  return '灵活';
}

const pool = new Pool({
  host: process.env.PG_HOST, port: parseInt(process.env.PG_PORT),
  database: process.env.PG_DATABASE, user: process.env.PG_USER,
  password: process.env.PG_PASSWORD, max: 5,
});

(async () => {
  const products = snapshot.products;
  console.log(`自选清单导入: ${products.length} 个产品${dryRun ? '（dry-run）' : ''}`);

  let updated = 0;
  let inserted = 0;
  for (const p of products) {
    const tags = Array.isArray(p.status_tags) ? p.status_tags.join(',') : '';
    const period = derivePeriod(p.redeem_rule);
    if (dryRun) {
      const exist = await pool.query('SELECT 1 FROM cmb_products WHERE product_code = $1', [p.code]);
      const action = exist.rows.length ? '更新' : '新建占位';
      exist.rows.length ? updated++ : inserted++;
      console.log(`  ${p.code} ${p.name} | ${p.redeem_rule} (${period}) | ${tags || '-'} | 1m=${p.return_1m} 3m=${p.return_3m} [${action}]`);
      continue;
    }

    const exist = await pool.query('SELECT 1 FROM cmb_products WHERE product_code = $1', [p.code]);
    if (exist.rows.length) {
      // 产品名由抓取脚本维护为官方全称，这里不覆盖；只更新人工维护字段
      await pool.query(
        `UPDATE cmb_products
         SET redeem_rule = $2,
             status_tags = $3,
             return_1m_snapshot = $4,
             return_3m_snapshot = $5,
             investment_period = CASE WHEN investment_period = '' OR investment_period IS NULL THEN $6 ELSE investment_period END
         WHERE product_code = $1`,
        [p.code, p.redeem_rule, tags, p.return_1m, p.return_3m, period]
      );
      updated++;
    } else {
      await pool.query(
        `INSERT INTO cmb_products
           (product_code, product_name, redeem_rule, status_tags, return_1m_snapshot, return_3m_snapshot, investment_period, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
         ON CONFLICT (product_code) DO NOTHING`,
        [p.code, p.name, p.redeem_rule, tags, p.return_1m, p.return_3m, period]
      );
      inserted++;
    }
  }

  console.log(`完成: 更新 ${updated} / 新建占位 ${inserted}`);
  await pool.end();
})().catch((e) => { console.error('ERR', e.message); process.exit(1); });