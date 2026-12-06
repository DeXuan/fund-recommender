/**
 * 招行理财产品路由
 */

const express = require('express');
const logger = require('../utils/logger.cjs');
const { getPool } = require('../db.cjs');
const { authMiddleware, adminMiddleware } = require('../auth.cjs');
const { createHandler } = require('../utils/route-handler.cjs');

const router = express.Router();
const handler = createHandler('招行理财');

// 本地时区 YYYY-MM-DD，避免 toISOString() 转为 UTC 导致日期回退一天
function fmtDate(v) {
  if (!(v instanceof Date) || isNaN(v.getTime())) return v || null;
  const y = v.getFullYear();
  const m = String(v.getMonth() + 1).padStart(2, '0');
  const d = String(v.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// 获取招行理财产品列表
router.get('/api/cmb-products', handler(async () => {
  const pool = getPool();

  const prodResult = await pool.query(
    `SELECT product_code, product_name, risk_level, product_status, investment_period, redeem_rule, status_tags,
            return_1m_snapshot, return_3m_snapshot, buy_quota,
            nav, nav_date, return_1m, return_3m, return_6m, return_1y, updated_at
     FROM cmb_products ORDER BY product_code`
  );

  const navResult = await pool.query(`
    SELECT DISTINCT ON (product_code)
      product_code, unit_nav, cumulative_nav, nav_date,
      return_1m_annualized, return_3m_annualized, return_6m_annualized,
      return_ytd_annualized, return_since_annualized
    FROM cmb_zhaoyin_nav
    ORDER BY product_code, nav_date DESC
  `);
  const navMap = {};
  for (const r of navResult.rows) {
    navMap[r.product_code] = r;
  }

  return prodResult.rows.map(r => {
    const code = r.product_code;
    const nav = navMap[code] || {};
    const unitNav = nav.unit_nav ? parseFloat(nav.unit_nav) : (r.nav ? parseFloat(r.nav) : null);
    const navDate = fmtDate(nav.nav_date) || fmtDate(r.nav_date);
    // 近1月/近3月年化优先取自选清单快照（招行 App 展示值），无快照时用净值历史计算值
    const return1m = r.return_1m_snapshot != null
      ? parseFloat(r.return_1m_snapshot)
      : (nav.return_1m_annualized ? parseFloat(nav.return_1m_annualized) : (r.return_1m ? parseFloat(r.return_1m) : null));
    const return3m = r.return_3m_snapshot != null
      ? parseFloat(r.return_3m_snapshot)
      : (nav.return_3m_annualized ? parseFloat(nav.return_3m_annualized) : (r.return_3m ? parseFloat(r.return_3m) : null));
    const return6m = nav.return_6m_annualized ? parseFloat(nav.return_6m_annualized) : (r.return_6m ? parseFloat(r.return_6m) : null);
    const returnYtd = nav.return_ytd_annualized ? parseFloat(nav.return_ytd_annualized) : null;
    const returnSince = nav.return_since_annualized ? parseFloat(nav.return_since_annualized) : (r.return_1y ? parseFloat(r.return_1y) : null);

    const tags = (r.status_tags || '').split(',').filter(Boolean);
    // 抓取详情拿不到状态时，用自选清单标签兜底（持有中/已售罄）
    const productStatus = r.product_status
      || (tags.includes('持有') ? '持有中' : (tags.includes('已售罄') ? '已售罄' : ''));

    return {
      product_code: code, product_name: r.product_name,
      risk_level: r.risk_level || '', product_status: productStatus,
      investment_period: r.investment_period || '',
      redeem_rule: r.redeem_rule || '',
      status_tags: tags,
      buy_quota: r.buy_quota != null ? parseFloat(r.buy_quota) : null,
      unit_nav: unitNav, nav_date: navDate,
      return_1m: return1m, return_3m: return3m, return_6m: return6m,
      return_ytd: returnYtd, return_since: returnSince,
      updated_at: r.updated_at || null,
    };
  });
}));

// 按产品代码查询
router.get('/api/cmb-products/lookup/:code', handler(async (req) => {
  const pool = getPool();
  const { code } = req.params;
  const result = await pool.query(
    `SELECT product_code, product_name, nav AS unit_nav, nav_date FROM cmb_products WHERE product_code = $1`,
    [code]
  );
  if (result.rows.length === 0) {
    const err = new Error('产品不存在');
    err.status = 404;
    throw err;
  }
  const navResult = await pool.query(
    `SELECT unit_nav, nav_date FROM cmb_zhaoyin_nav WHERE product_code = $1 ORDER BY nav_date DESC LIMIT 1`,
    [code]
  );
  const row = result.rows[0];
  const nav = navResult.rows[0];
  return {
    product_code: row.product_code, product_name: row.product_name,
    unit_nav: nav ? parseFloat(nav.unit_nav) : (row.unit_nav ? parseFloat(row.unit_nav) : null),
    nav_date: fmtDate(nav ? nav.nav_date : row.nav_date),
  };
}));

// 触发招行净值抓取 + 持仓估值同步（两个手动入口共用）
function triggerCmbNavUpdate() {
  const { spawn } = require('child_process');
  const path = require('path');
  const { PYTHON_BIN } = require('../utils/python-bin.cjs');
  const root = path.join(__dirname, '..', '..');
  // 新脚本走官方 JSON 接口；旧 fetch_cmb_personal_nav.py 会因分页元素缺失静默卡死
  const scriptPath = path.join(root, 'scripts', 'update-cmb-nav-session.py');
  const python = spawn(PYTHON_BIN, ['-u', scriptPath, '--days', '60'], {
    env: { ...process.env }, cwd: root, stdio: 'pipe',
  });
  python.stdout.on('data', (data) => logger.info(`[CMB-MANUAL] ${data.toString().trim()}`));
  python.stderr.on('data', (data) => logger.error(`[CMB-MANUAL] ${data.toString().trim()}`));
  python.on('close', (code) => {
    logger.info(`[CMB-MANUAL] 净值脚本退出，code=${code}`);
    // 净值落库后同步持仓估值
    const syncProc = spawn('node', [path.join(root, 'scripts', 'sync-cmb-holdings.cjs')], {
      env: { ...process.env }, cwd: root, stdio: 'pipe',
    });
    syncProc.stdout.on('data', (d) => logger.info(`[CMB-MANUAL-SYNC] ${d.toString().trim()}`));
    syncProc.stderr.on('data', (d) => logger.error(`[CMB-MANUAL-SYNC] ${d.toString().trim()}`));
    syncProc.on('close', (c) => logger.info(`[CMB-MANUAL-SYNC] 完成，code=${c}`));
    syncProc.on('error', (e) => logger.error(`[CMB-MANUAL-SYNC] 启动失败: ${e.message}`));
  });
  python.on('error', (error) => logger.error(`[CMB-MANUAL] 启动失败: ${error.message}`));
}

// 手动触发招行理财产品数据更新
router.post('/api/cmb-products/update', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    triggerCmbNavUpdate();
    res.json({ success: true, message: '招行理财产品数据更新已启动' });
  } catch (error) {
    logger.error('触发招行理财产品更新失败:', error.message);
    res.status(500).json({ error: '触发更新失败' });
  }
});

// 获取单个招行理财产品的净值历史
router.get('/api/cmb-products/:code/nav-history', handler(async (req) => {
  const pool = getPool();
  const { code } = req.params;

  const prodResult = await pool.query(
    'SELECT product_code, product_name, risk_level, product_status FROM cmb_products WHERE product_code = $1',
    [code]
  );
  if (prodResult.rows.length === 0) {
    const err = new Error('产品不存在');
    err.status = 404;
    throw err;
  }

  const navResult = await pool.query(
    `SELECT unit_nav, cumulative_nav, nav_date FROM cmb_zhaoyin_nav
     WHERE product_code = $1 ORDER BY nav_date ASC`,
    [code]
  );

  const product = prodResult.rows[0];
  const navHistory = navResult.rows.map(r => ({
    unit_nav: parseFloat(r.unit_nav),
    cumulative_nav: r.cumulative_nav ? parseFloat(r.cumulative_nav) : null,
    nav_date: fmtDate(r.nav_date),
  }));

  if (navHistory.length > 0) {
    const firstNav = navHistory[0].unit_nav;
    for (const item of navHistory) {
      item.cumulative_return = parseFloat(((item.unit_nav - firstNav) / firstNav * 100).toFixed(4));
    }
  }

  return {
    product_code: product.product_code, product_name: product.product_name,
    risk_level: product.risk_level, product_status: product.product_status,
    nav_history: navHistory,
  };
}));

// 招银理财净值 API
router.get('/api/cmb-zhaoyin-nav', handler(async (req) => {
  const pool = getPool();
  const { search, sort, order, page = 1, pageSize = 50 } = req.query;
  const safePageSize = Math.min(100, Math.max(1, parseInt(pageSize) || 50));
  const safePage = Math.max(1, parseInt(page) || 1);

  let where = '';
  const params = [];
  let idx = 1;

  if (search) {
    where = `WHERE n.product_code ILIKE $${idx} OR n.product_name ILIKE $${idx}`;
    params.push(`%${search}%`);
    idx++;
  }

  const countSql = `SELECT COUNT(DISTINCT n.product_code) FROM cmb_zhaoyin_nav n ${where}`;
  const countResult = await pool.query(countSql, params);
  const total = parseInt(countResult.rows[0].count);

  const sortMap = {
    'product_code': 'product_code', 'product_name': 'product_name',
    'unit_nav': 'unit_nav', 'cumulative_nav': 'cumulative_nav', 'nav_date': 'nav_date',
  };
  const sortCol = sortMap[sort] || 'nav_date';
  const sortOrder = order === 'asc' ? 'ASC' : 'DESC';
  const offset = (safePage - 1) * safePageSize;

  // DISTINCT ON 要求先按 product_code 排序，排序必须放在外层子查询上
  const dataSql = `
    SELECT * FROM (
      SELECT DISTINCT ON (n.product_code)
        n.product_code, n.product_name, n.unit_nav, n.cumulative_nav, n.nav_date,
        n.return_1m_annualized, n.return_3m_annualized, n.return_6m_annualized,
        n.return_ytd_annualized, n.return_since_annualized
      FROM cmb_zhaoyin_nav n ${where}
      ORDER BY n.product_code, n.nav_date DESC
    ) t
    ORDER BY ${sortCol} ${sortOrder} NULLS LAST
    LIMIT $${idx++} OFFSET $${idx++}
  `;
  const dataResult = await pool.query(dataSql, [...params, safePageSize, offset]);

  return {
    data: dataResult.rows.map(r => ({
      product_code: r.product_code, product_name: r.product_name,
      unit_nav: r.unit_nav ? parseFloat(r.unit_nav) : null,
      cumulative_nav: r.cumulative_nav ? parseFloat(r.cumulative_nav) : null,
      nav_date: fmtDate(r.nav_date),
      return_1m_annualized: r.return_1m_annualized ? parseFloat(r.return_1m_annualized) : null,
      return_3m_annualized: r.return_3m_annualized ? parseFloat(r.return_3m_annualized) : null,
      return_6m_annualized: r.return_6m_annualized ? parseFloat(r.return_6m_annualized) : null,
      return_ytd_annualized: r.return_ytd_annualized ? parseFloat(r.return_ytd_annualized) : null,
      return_since_inception_annualized: r.return_since_annualized ? parseFloat(r.return_since_annualized) : null,
    })),
    total, page: safePage, pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize),
  };
}));

// 手动触发招银理财净值数据更新
router.post('/api/cmb-zhaoyin-nav/update', authMiddleware, adminMiddleware, async (req, res) => {
  try {
    triggerCmbNavUpdate();
    res.json({ success: true, message: '招银理财净值数据更新已启动' });
  } catch (error) {
    logger.error('触发招银理财净值更新失败:', error.message);
    res.status(500).json({ error: '触发更新失败' });
  }
});

module.exports = { router };
