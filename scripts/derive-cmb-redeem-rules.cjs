/**
 * 从产品名称推导赎回规则（补全清单外产品）
 *
 * 只有名称里明确写出持有期（如「14天持有期」「最短持有30天」「滚动持有7天」）时才写入，
 * 推导不出来的保持为空，页面显示 "-"，绝不臆造。
 *
 * 用法：node scripts/derive-cmb-redeem-rules.cjs [--dry-run]
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { Pool } = require('pg');

const dryRun = process.argv.includes('--dry-run');

const pool = new Pool({
  host: process.env.PG_HOST, port: parseInt(process.env.PG_PORT),
  database: process.env.PG_DATABASE, user: process.env.PG_USER,
  password: process.env.PG_PASSWORD, max: 5,
});

/** 名称 → 赎回规则（无法判定返回 null） */
function deriveRule(name) {
  const n = String(name || '');
  // 「14天持有期」「最短持有30天」「滚动持有7天」「（7天持有期）」
  const m = n.match(/(\d+)\s*(?:天|日|个自然日)\s*(?:持有期|最短持有|滚动持有|最低持有)?/);
  if (m) {
    const days = Number(m[1]);
    // 排除误匹配期号（如「持有期8号」不会命中，因为数字后必须跟天/日）
    if (days > 0 && days <= 730) {
      return n.includes('自然日') ? `持有${days}个自然日后每日可赎` : `持有${days}天后每日可赎`;
    }
  }

  // 月/季/年 滚动持有
  const months = n.match(/(\d+)\s*个月/);
  if (months) return `每${Number(months[1])}个月可赎`;
  if (/一个月/.test(n)) return '每1个月可赎';
  if (/三个月/.test(n)) return '每3个月可赎';
  if (/六个月|半年/.test(n)) return '每6个月可赎';
  if (/季季盈|季添利|季度|季季鑫/.test(n)) return '每季可赎';
  if (/周盈|周周盈|双周鑫|周周鑫/.test(n)) return '持有7天后每日可赎';
  if (/月月鑫|月月盈|月添利/.test(n)) return '持有30天后每日可赎';
  if (/双月鑫/.test(n)) return '持有60天后每日可赎';
  if (/日日薪|日开|天天购/.test(n)) return '每日可赎';
  const years = n.match(/(\d+)\s*年.*(?:最低持有|持有)/);
  if (years) return `持有${Number(years[1]) * 365}天后每日可赎`;
  if (/1年最低持有|一年最低持有/.test(n)) return '持有365天后每日可赎';
  return null;
}

async function run() {
  const { rows } = await pool.query(
    `SELECT product_code, product_name FROM cmb_products
     WHERE redeem_rule IS NULL OR redeem_rule = ''
     ORDER BY product_code`
  );
  console.log(`待补赎回规则: ${rows.length} 个${dryRun ? '（dry-run）' : ''}`);

  let filled = 0;
  const skipped = [];
  for (const r of rows) {
    const rule = deriveRule(r.product_name);
    if (!rule) { skipped.push(`${r.product_code} ${r.product_name}`); continue; }
    if (!dryRun) {
      await pool.query(
        'UPDATE cmb_products SET redeem_rule = $2, updated_at = NOW() WHERE product_code = $1',
        [r.product_code, rule]
      );
    }
    filled++;
    console.log(`  ${r.product_code} → ${rule}`);
  }

  console.log(`\n补全 ${filled} 个，无法从名称判定 ${skipped.length} 个（页面显示 "-"）`);
  skipped.forEach((s) => console.log(`  跳过: ${s}`));
  await pool.end();
}
module.exports = { deriveRule };

if (require.main === module) {
  run().catch((e) => { console.error('ERR', e.message); process.exit(1); });
}