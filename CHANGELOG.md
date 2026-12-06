# CHANGELOG

本项目版本变更记录。格式参考 [Keep a Changelog](https://keepachangelog.com/)。

## [Unreleased]

## [1.5.0] — 2026-12-07

持续类型化专项（v1.4.9 遗留：StockPicker/FundList 等大文件 436 处 any）。

### Added
- 新增 12 个选股助手 DTO：RankResponse / RankedFund / FundRatingDetail / StockPickerBacktestResponse / StrategyCompareDetailResponse / DeepAnalysisDetailResponse / DeepAnalysisItem / QuantPickItem / MarketOverviewIndex / MarketOverviewSector 等（从后端路由实测形状）。
- `GoldFundStats` 类型纠正：原定义（total/byCategory/avgReturn1y）与真实响应（categories/returns/fees/scale/analysis）完全不符，已按实际重写。
- `MarketOverviewResponse` 修正为 snake_case（`change_percent`/`pe_percentile` 等）——`/stock-picker/market-overview` 与 `/market/indices` 字段命名不同，此前类型定义误导前端。

### Changed
- StockPicker.tsx：70 → **0** 处 any；chartOptions.tsx：23 → **0**；FundList.tsx：35 → **0**。
- `src/services/api.ts` 4 个选股方法（rankFunds/backtest/strategyCompare/deepAnalysis）改具体 DTO，移除 4 处 `eslint-disable no-explicit-any`。
- 修正真实类型错误：`filter(null)` → 条件守卫 useMemo、`rating` 从 string 改为 rating 详情对象、量化精选行类型扁平结构（code/name 非 fund.code）、行业统计表独立行类型。
- lint 棘轮 578 → **454**；any 436 → **312**（本轮 -124）。
- 修复跨天测试脆弱性：`updateSectorData` 测试用 UTC 日期断言，但实现用本地日期，UTC/本地跨天时必挂 → 改为同口径本地日期。

### Verified
- 本地：前端 132/132、后端 256/256、Python 11/11、tsc 干净、lint 0 error（454 基线）、build 通过。
- 生产全站验收 **13/13**：9 页面渲染无未捕获异常、探活 1.5.0（含 dataFreshness 5 项全 true）、文档 404、QDII/CMB 数据、选股 market-overview snake_case 字段、移动端 4 页无溢出。

## [1.5.0] — 2026-12-06

第三轮全面自评（10 维度综合 **8.2 / 10**）后的优化与发布版本。

### Added
- **招行理财「可购额度」全链路**：`getSAProductDetail` 的 `defPurUuq`（申购上限，元；≥100 亿视为不限）→ 爬虫 `fetch_detail` → `cmb_products.buy_quota` → `/api/cmb-products` → 前端「可购额度」列（万/亿/不限）。147 只产品全部入库（37 只不限、110 只有限）
- **数据新鲜度自检**：新增 `server/utils/data-freshness.cjs`（净值/主档/招行/指数/板块五维阈值判定）；`GET /api/health` 增加 `dataFreshness` 字段（60s 缓存，数据库异常不影响探活返回 200）；新增 `npm run check:data`（`scripts/check-data-freshness.cjs`，过期时退出码 1，可挂 cron）
- **LICENSE**（ISC，与 package.json 一致）
- 数据库迁移 `007_cmb_buy_quota.cjs`：`buy_quota` 列 + `fund_nav(nav_date DESC)` 索引
- 前端 `formatBuyQuota()` 提取到 `utils/format.ts` 并补 4 个单测（此前格式化逻辑内嵌组件不可测）

### Fixed
- **每日全量更新缺 `industry` 列（静默失败数月）**：`fetchAllCuratedFundsData` 的 `funds` INSERT 漏 NOT NULL 列导致全部写入失败；补齐后实测全量更新 **6535/6538 成功**，6536 只主档当天刷新
- **`funds.valuation` 被业绩比较基准文本污染**：2363 行迁移到新列 `benchmark`，估值恢复枚举；评分代码补认 `极低/偏低/偏高`（原只认 3 个值，导致 98.1% 基金估值因子恒为中性）
- **净值日期 UTC 回退一天**（基金 + 招行两处）：统一 `fmtDate()` 本地日期
- **板块/估值历史周末错标交易日**：新增 `getLastTradingDate()`（新浪行情真实交易日，失败回退最近工作日）
- 招行手动更新端点统一走 `PYTHON_BIN` + session 爬虫（此前的旧翻页脚本会卡死）

### Data
- 基金历史净值回填：6527 只 × 近 550 天 = **229.7 万行**；250+ 天历史的基金 11 → **6124 只**，回测窗口由 122 天提升至 182 天
- 基金全量刷新：6536 只主档、6538 只净值/收益率更新至最近交易日
- 招行 147 只产品：净值、年化（1m/3m/6m）、可购额度全部刷新

### Changed
- 覆盖率门槛：branches 9 → 10、functions 9 → 10（实测 21.0% lines / 10.9% branches / 10.4% functions）
- README：校准生产环境信息（jijin821 / 9003 / 3304）、移除私有仓库说明、补充可购额度与数据新鲜度、测试数量更新（132 + 256 + 11）

### Verified
- 本地：前端 132/132、后端 256/256、Python 11/11、tsc 干净、lint 0 error、build 通过
- 生产：全站多设备冒烟 + API 自动化套件（含可购额度/数据新鲜度断言）全部通过

## [1.4.9] — 2026-12-06

针对 v1.4.8 自评遗留短板（代码质量 6.5 分）的第二轮优化。

### Changed
- **Admin 监控全量类型化（-58 处 any）** — 实测抓取 `/admin/health-check`、`/admin/api-stats`、`/admin/table-space`、`/admin/db-details`、`/admin/online-users`、`/admin/server-resources`、`/admin/metrics` 的真实响应形状，在 `src/types/api.ts` 新增 14 个 DTO（HealthCheckResponse、ApiStatsLiveResponse、TableSpaceResponse、DbDetailsResponse、ServerResourcesResponse、OnlineUsersResponse、UserDetailData、AdminUserStatsFull、AlertRule 扩展、AlertHistoryItem 等）；`SystemMonitor.tsx`（30 → 0）与 `UserManagement.tsx`（28 → 0）全量替换 `any`。
- `src/services/api.ts`：getHealthCheck/getApiStats/getDbDetails/getTableSpace/getServerResources/getOnlineUsers/getUserDetail 改为具体 DTO；删除失真的 ApiStatsResponse（其形状与实际接口不符）。
- **一次性脚本归档** — 4 个零引用诊断脚本（apple_concept/csi300 分析、fetch_cmb_products、seed-guan-portfolio）移入 `scripts/oneoff/` 并从版本管理排除。
- **质量棘轮收紧** — lint `--max-warnings` 650 → **578**（`no-explicit-any` 508 → 436）。
- catch (err: any) → catch (err) + instanceof 收窄（UserManagement 9 处）。

### Verified
- 本地：前端 128/128、后端 249/249、Python 11/11、tsc 干净、lint 0 error（578 基线）、build 通过。
- 生产全站验收 **13/13**：9 页面渲染无未捕获异常、探活 1.4.9、文档 404、核心数据（QDII >300、CMB 147 且赎回规则 ≥144）、admin 监控接口 6 项检查、移动端无溢出。
- 后端覆盖率 42.46%（本轮 -1.44pp 为删除 1703 行死代码所致，测试数不变），前端 18.88%。

## [1.4.8] — 2026-12-06

全面自评（架构/质量/测试/安全/性能/数据/UX/文档/运维/流程，综合 7.7/10）后的 P0+P1 优化。

### Added
- `GET /api/health` 免登录探活端点（返回 status/version/uptimeSeconds）；此前 `/health` 未被 nginx 代理、`/api/health` 落到鉴权 401，外部监控无法探活。
- `scripts/cmb_metrics.py`：招行年化纯函数（回看取点、简单年化、7 天护栏、今年以来回退成立以来）从抓取脚本抽离；`scripts/test/test_cmb_metrics.py` 11 个 unittest 锁定口径，`npm run test:python` 接入 `npm test` 与 CI。
- `server/utils/health.cjs`、`server/utils/python-bin.cjs`、`server/swagger-spec.json` 独立模块。
- 后端单测：健康检查、swagger 门控/版本同步、财联社 `clsSign` 固定向量、新闻去重排序、SSE 上限（234 → 244）。

### Fixed
- **行业分析页整页崩溃（严重）** — `'☆'.repeat(5 - rating)` 在评分为 0 或缺失时收到负数，抛 `RangeError: Invalid count value`，React 整页被 ErrorBoundary 接管白屏。抽出 `formatRatingStars()` 统一钳制到 0..5，`IndustryAnalysis.tsx` 与 `HS300AnalysisPanel.tsx` 同步替换。
- **手动触发招行净值仍调用会卡死的旧脚本**：`/api/cmb-products/update` 与 `/api/cmb-zhaoyin-nav/update` 原先硬编码 `spawn('python', fetch_cmb_personal_nav.py)`，在生产（只有 python3）会 ENOENT、且旧脚本分页元素缺失时静默卡死。现统一走 `PYTHON_BIN` + `update-cmb-nav-session.py` + 持仓估值同步。
- **CMB 净值接口 `sort/order` 参数无效**：变量被接收但从未进入 SQL；改为外层子查询排序（DISTINCT ON 兼容）并白名单列名。
- **`npm run test:server:coverage` 挂死**：c8 命令缺 `--test-force-exit`，实测 240s 超时失败；修复后约 50s 完成。
- **API 文档生产裸奔**：`/api/docs` 公开暴露全部端点结构，且 spec 版本停留在 1.2.0；现生产默认 404（`DOCS_PUBLIC=true` 可开），版本跟随 package.json。
- 删除零引用死代码 `server/api.cjs`、`server/portfolio.cjs`（共 1,703 行）。
- SSE 长连接上限 200，超限返回 503，避免心跳定时器泄漏拖垮进程。
- `scripts/derive-cmb-redeem-rules.cjs`：从产品名称解析赎回规则（只在名称明确写出期限时写入），赎回规则覆盖 103/147 → **145/147**，剩余 2 只名称无期限信息，页面显示 "-"。

### Changed
- ESLint：`--fix` 清理 44 条可自动修复告警；`npm run lint` 增加 `--max-warnings 650` 棘轮，防止质量债务回涨。
- 前端覆盖率门槛由 lines 18 / statements 16 / branches 8 / functions 8 上调至 **20 / 18 / 9 / 9**（实测 21 / 18.89 / 10.82 / 10.36）。
- README 新增「工程健康度与已知限制」章节、探活/文档门控检查项；测试命令与数量更新（128 + 244 + 11）。

### Verified
- 本地：前端 128/128、后端 249/249、Python 11/11、lint 0 error（650 警告基线）、build 通过。
- 生产全站冒烟 **14/14 通过**：9 个页面（首页/基金列表/行业分析/QDII/招行理财/事件日历/持仓/选股/关于）渲染无未捕获异常、`/api/health` 免登录 200、`/api/docs/json` 404、核心数据接口（QDII 331 只、CMB 147 只）、CMB 排序生效、移动端三页无水平溢出。
- 数据未受影响：cmb_products 147、QDII 331、fund_nav 最新 2026-12-06、cmb_zhaoyin_nav 最新 2026-12-04。

## [1.4.7] — 2026-12-06

### Added
- **QDII 脚本补齐规模/经理/费率** — `update-qdii-funds.cjs` 原先只更新净值、收益率、申购状态和限额；现同时从 `FundDetailInformation.ashx` 抓取管理费/托管费/销售服务费（`MGREXP`/`TRUSTEXP`/`SALESEXP`），并从 `FundBasicInformation` 更新规模（`ENDNAV`）与基金经理。每日 9:32 定时任务一并维护。
- **浮动管理费处理** — 接口返回 `MGREXP="特殊%"` 的产品（6 只医疗主题新基金）标记为 `special`，管理费/综合费率置 NULL，页面显示 "-"，避免误报 0.00%。

### Data
- QDII 专栏全量刷新：337 只基金，329 只成功更新净值（`--reject` 无），最新净值分布 12-04=88、12-03=247、10-27=2（2 只为暂停申购的南方港股数字经济 A/C）。
- 费率缺口：管理费为 0 从 71 只降至 0（6 只浮动管理费显示 NULL）；综合费率为 0 从 71 只降至 0。
- 规模缺口：从 65 只降至 2 只（均为规模接近 0 的迷你基金，属真实值）。
- 收益率覆盖：缺近1月 0、缺近3月 1、缺近6月 7、缺近1年 25（均为成立不足对应区间的新基金）。
- 申购状态：限大额 146、暂停 43、开放 148；页面过滤暂停+ETF 后「全部QDII」显示 286 只。

### Changed
- `src/pages/QDIIFunds.tsx`：管理费/综合费率列支持 NULL，显示 "-" 而不是 "undefined%"/"0.00%"。

## [1.4.6] — 2026-12-06

### Fixed
- **年化口径与招行 App 不一致** — 原用复利年化 `(1+r)^(365/天数)-1`，用你提供的 91 个近1月、79 个近3月 App 值反推，招行实际使用**简单年化** `区间收益率 × 365 / 天数`。切换后近1月 MAE 由 0.021pp 降至 **0.005pp**（89/91 偏差 ≤0.1pp），近3月 MAE 0.026pp（77/79 ≤0.1pp）。典型：`113354A` 近1月由复利 6.08% 修正为 5.92%，与 App 一致。
- **「今年以来年化」大面积空白** — 96 只中有 78 只是 2026 年新成立产品，没有年初净值，原逻辑直接返回空。现按行业惯例回退为「成立以来」计算，覆盖从 18/96 提升到 **95/96**。
- **基准日口径确认** — 校准证明「以最新净值日往前回看 + 实际天数」远优于「以今天往前回看」（近1月 MAE 0.005 vs 0.41），保持原实现并记录依据。

### Added
- 页面表格下方新增计算说明：年化 = 区间收益率 × 365 ÷ 天数；成立不足对应区间显示 "-"；近1月/近3月优先采用 App 展示值。

### Verified
- 近1月：91 个可比，MAE 0.0053pp，中位 0.0028pp，89 个 ≤0.1pp。
- 近3月：79 个可比，MAE 0.0258pp，中位 0.0175pp，77 个 ≤0.1pp。
- 官方 `zprf1mn/zprf3mn/zprf6mn/zprfTye/zprfEst` 字段在公开接口中均为 null（网页端同样显示 "-"），无法直接取官方年化，6月/今年以来/成立以来按校准后的口径计算。

## [1.4.5] — 2026-12-06

### Fixed
- **51 只清单外产品年化基于陈旧净值** — 这些遗留产品最新净值停在 10-26 天前，页面仍按旧净值计算近1月/近3月年化。已全量补抓 147 只，最新净值全部在 7 天内（140 只 4-7 天、7 只 2-3 天）。
- **分红产品收益被低估** — 收益率计算原用单位净值，分红除权后会被低估。改为优先使用累计净值（`cumulative_nav`），无累计净值时回退单位净值。`HX040211` 近1月由 -1.16% 修正为 0.00%。
- **产品详情接口参数错误** — `getSAProductDetailInfo` 要求参数走 query string，原实现放在 JSON body 返回「参数校验失败」，导致风险等级/产品状态长期为空。修正后 147/147 补齐（中低风险 144 / 中风险 2 / 低风险 1；交易 128 / 发行 19）。

### Changed
- `scripts/target_products.json` 扩展至 147 个（自选 96 + 历史遗留 51），每周净值任务自动覆盖全部产品。
- 页面产品状态支持「交易 / 发行 / 停售」配色。

### Verified
- 快照值 vs 累计净值重算：近1月 91 个可比，88 个偏差 ≤0.1pp，全部 ≤0.5pp；近3月 79 个可比，78 个 ≤0.1pp。
- 存储值 vs 公式重算：近1月 142/142、近3月 130/130、近6月 110/110、成立以来 146/146 一致（±0.05pp）。
- 成立以来口径说明：`GD040241`/`GD040244`/`XY040225`/`NJ040201`/`ZY040219`/`JX040225`/`ZY040218` 共 7 只，官方接口最早净值晚于募集开始日 129-603 天（显式 startDate 复查确认接口无更早数据），其「成立以来」实为「自最早可得净值以来」。

### Data
- 本轮写入净值 32,132 条；`cmb_zhaoyin_nav` 累计 33,606 条 / 300 个产品，最新净值 2026-12-04。

## [1.4.4] — 2026-12-06

### Added
- **招行理财自选清单（96 个产品）** — 新增 `scripts/cmb_holdings_snapshot.json`（产品名/代码/赎回规则/状态标签/近1月·近3月年化），`scripts/import-cmb-holdings.cjs` 导入 `cmb_products`；产品代码同步并入 `scripts/target_products.json`（135 个）。
- `server/migrations/006_cmb_holdings_snapshot.cjs` — `cmb_products` 增加 `status_tags`、`return_1m_snapshot`、`return_3m_snapshot`；`005` 增加 `redeem_rule`。
- 前端「招商银行持仓理财」新增「赎回规则」「状态标签」列；收益列标题改为年化口径（近1月年化/近3月年化/近6月年化/今年以来年化/成立以来年化）。

### Fixed
- **招行理财周任务持续失败（Playwright 浏览器版本不匹配）** — 库升级后要求 `chromium_headless_shell-1208`，服务器只有 `1234`，每周一任务在 `pw.chromium.launch()` 处直接报 `Executable doesn't exist`。新增 `resolve_chromium_executable()`：按 `PLAYWRIGHT_CHROMIUM_EXECUTABLE` → 缓存目录中任一已安装版本回退，实测 96/96 产品抓取成功。
- **收益率字段名不副实** — `*_annualized` 字段此前存的是区间涨跌幅（简单收益），现按 `((1+r)^(365/days)-1)*100` 真正年化；区间不足 7 天不年化。
- **近1月/近3月展示值与招行 App 不一致** — 改为优先使用自选清单快照（App 展示年化），无快照时回退净值计算值。
- **投资期限/产品状态缺失** — 赎回规则推导投资期限（持有7天→7天、每1个月→30天、每日可赎→灵活）；状态缺失时用标签兜底（持有→持有中、已售罄→已售罄）。

### Data
- 96 个自选产品全量净值抓取成功：写入 15,764 条，96/96 有最新净值（12-01~12-04）；赎回规则 96/96、状态标签 89/96。
- 截至本次更新：`cmb_products` 147 个、`cmb_zhaoyin_nav` 32,754 条 / 300 个产品，最新净值 2026-12-04。
- 清单数据修正：丰和90天持有2A 代码按前次清单回填 `133046A`（表格中误写 133049A）；安盈象1M335号/添金30天22A/匠心灵动90天15 空代码分别回填 `ZX040229`/`120083A`/`NY040209`；重复的「悦慧持有90天M」只保留一行。

## [1.4.3] — 2026-11-17

### Fixed
- **每日任务 9:30 必炸（严重，持续一个多月）** — `fetchHS300FundDetails` 里对 `getAllFundsWithNav()` 的返回值直接调 `.filter()`，但该函数返回 `{ data: [...] }` 包装对象，导致 TypeError。每日任务在前 3 步内中断，`hs300_fund_details` 从 6 月起零更新（183 只沪深300 详情停留在 2026-06-04）。
- **持仓更新缺招银理财净值层（严重）** — `updatePortfolioPnl` 只有 fund_nav → 种子 → API 三层兜底，非 6 位数字的招银理财代码（11342P、PY040224 等 32 只）每层都命中不了，每天产生 50 条「无法获取净值」警告、持仓市值无法自动刷新。新增 cmb_zhaoyin_nav 层（放在 API 之前，还省了 33 次必然失败的 API 调用）。
- **定时任务失败无告警（隐患）** — CMB 抓取曾因 `spawn python ENOENT` 静默失败数月，直到人工巡检才发现。新增 `scripts/jijin-healthcheck.sh` 每日 11:40 检查每日任务闭环 / 数据时效 / 进程 / 磁盘 / 日志大小，异常落盘 `/var/log/jijin-healthcheck.alert`，支持企业微信/钉钉/飞书/Server酱 webhook（配置 `JIJIN_ALERT_WEBHOOK` 即可）或自定义投递脚本。

### Removed
- `src/pages/Reports.tsx` — 已被 `components/portfolio/ReportTab.tsx` 取代（功能一致，调用相同 API），路由早已重定向到 `/portfolio`。
- `src/components/GlassCard.tsx`、`src/components/PageLoader.tsx` — 无任何引用。

### Operations
- 安装 `pm2-logrotate`（10MB/保留 30 份 + gzip 压缩），`fund-server-821-out.log` 此前无轮转已涨至 30MB。
- 确认数据库备份覆盖：jijin821 与 5174 平台共用 `soulquad` 库，每晚 02:40 `pg_dump -Fc` 备份已覆盖全部基金数据（无需新增备份任务）。

### Verified
- `fetchHS300FundDetails` 全量 183/183 更新成功（21s），`hs300_fund_details` 恢复 T 日更新。
- `updatePortfolioPnl` 覆盖 83/83 只（此前 51/83），警告从 50 条降至 21 条（剩余为精度级校验，非净值缺失）。
- 前端 128/128、后端 234/234 全部通过，构建成功。


## [1.4.3] — 2026-11-17

### Fixed
- **HS300 基金详情自 6 月起从未更新（严重）** — `server/data-fetcher.cjs` 的 `fetchHS300FundDetails` 直接对 `fundService.getAllFundsWithNav()` 的返回值调 `.filter()`，但该函数返回的是 `{ data: [...], total, page, ... }` 分页包装对象，包装对象没有 `.filter`，每日 9:30 的「每日数据更新」任务在这一步必炸。改为先解包 `result.data`。此 bug 影响 9:30 全链路（HS300 详情 + 后续依赖步骤），修复后沪深300 基金详情可正常刷新。
- **财联社新闻源失效** — 旧接口 `nodeapi/updateTelegraph` 下线返回 404，快讯自 11 月起只剩东方财富一个来源。改用 `v1/roll/get_roll_list`（参数按 key 排序 → sha1 → md5 生成 `sign`），实测恢复正常返回；字段结构（`id`/`ctime`/`title`/`brief`/`content`/`shareurl`/`subjects`）与旧接口完全兼容。
- **日志错误详情被静默丢弃（128 处）** — winston 的 printf 只输出第一个参数，`logger.warn('xx失败:', e.message)` 这类调用打印出来的错误原因为空（财联社抓取失败的日志一直是空的就是这个原因）。`server/utils/logger.cjs` 在出口处包装 error/warn/info/debug/http 五个级别，把额外参数拼回 message，一次修复全部 128 处调用点。
- **数据检查脚本日期显示提前一天** — `check-stale.cjs` / `check-data-status.cjs` 用 `toISOString()` 格式化 DATE 列，node-pg 把 DATE 解析为本地时区零点的 Date，UTC 转换后日期整体提前一天（本地 UTC+8 实测 11-13 显示成 11-12）。改为按本地年月日格式化。
- **About 页版本号停留在 v1.4.0** — v1.4.1 / v1.4.2 发布时未同步，现补齐至 v1.4.3。

### Changed
- **基金净值更新任务 16:00 → 20:30** — 当日净值 18:00-22:00 才陆续公布，16:00 执行的任务永远只能拿到 T-1 的净值（周一 16:00 拿到的是上周五的）。改到 20:30 后绝大多数基金当日入库，个别晚公布的由次日任务补上。指数估值（15:30）与板块数据（16:05）收盘后即时可得，时间不变。

### Data
- 全量基金净值 / 指数估值 / 板块资金流向更新至最新交易日（6569 只基金，47.5 万条净值）。

## [1.4.2] — 2026-11-16

### Fixed
- **招行理财数据长期停更（严重）** — 定时任务用 `spawn('python', ...)`，但生产服务器只有 `python3`，从 8 月起每天以 `spawn python ENOENT` 静默失败，`cmb_products` / `cmb_zhaoyin_nav` 数据停在 8 月初。`server/jobs/index.cjs` 改为按 `PYTHON_BIN` → `python3` → `python` 探测解释器。
- **Playwright 浏览器版本不匹配** — 库升级后需要 `chromium_headless_shell-1208`，机器上只有 `1234`，抓取直接报错退出。已安装匹配版本。
- **翻页抓取会静默卡死** — `fetch_cmb_personal_nav.py` 依赖点击 DOM「下一页」，缺少分页元素时在 `next_link.click()` 处无限等待（实测 `133045A` 卡住 10 分钟无输出、进程不退出）。新脚本 `update-cmb-nav-session.py` 改走官方 JSON 接口，不再触碰分页 DOM。
- **持仓估值停留在旧净值** — `fund_records` 的 `current_nav` / `market_value` / `pnl` 缓存字段未随净值刷新。新增 `scripts/sync-cmb-holdings.cjs` 并在净值更新后自动串联执行。

### Added
- `scripts/update-cmb-nav-session.py` — 招行理财净值抓取。复用页面真实请求的鉴权头（`appId`/`timespan`/`signature`）查询官方 JSON 接口，只取数据不渲染 DOM。实测 92 个产品全部成功，耗时约 2 分钟，对比原方案 30 分钟仅完成 14 个。
- `scripts/update-cmb-nav-api.py` — 纯 requests 版本（保留作为接口无签名校验环境下的备选）。
- `scripts/sync-cmb-holdings.cjs` — 持仓估值同步，支持 `--dry-run`。
- README「数据更新运维」补充招行模块维护说明，并记录 `python` 别名的运维陷阱。

### Changed
- `.gitignore` 增加 `scripts/update-cmb-nav-*.py` 例外，抓取脚本纳入版本管理（此前 `scripts/*.py` 被整体忽略，换机器会丢失运维能力）。
- 定时任务「个人理财产品净值爬取」从调用旧翻页脚本改为新脚本 + 持仓同步串联。

### Data
- 招行理财 92 个产品净值全部更新至最新交易日（2026-11-10 ~ 11-12），`cmb_zhaoyin_nav` 写入 18,769 条，已达 22,131 条 / 245 个产品。
- 33 条招行理财持仓估值同步完成，市值合计 ¥1,718,619.17。


## [1.4.1] — 2026-11-16

### Fixed
- **首屏性能：ECharts 移出预加载链路** — 删除 `src/main.tsx` 中对 `utils/echarts-theme` 的静态引用，改为图表首次渲染时经 `getEchartsTheme()` 惰性注册暗色主题。`dist/index.html` 的 `modulepreload` 从 4 条降到 3 条，首屏少传 1.1 MB。
- **首屏性能：移除 `markdown` 手动分包** — `manualChunks` 把 `react-markdown` 单独拆块时，连带入口所需的模块一起卷了进去，导致 150 KB 白进首屏预加载。现随 `AIAssistant` 懒加载页一起加载。
- **测试在 Node 22+ 全线崩溃** — Node 内置的 `localStorage` 全局 getter 不带 `--localstorage-file` 时返回 `undefined` 且优先级高于 jsdom 实现，导致 11 个测试套件在 import 阶段即 TypeError。`src/test/setup.ts` 在加载 i18n 前注入内存实现。
- **`src/i18n/index.ts` 存储读取无兜底** — 存储被禁用（隐私模式/企业策略）时会让整个应用白屏，改为 try/catch + 可选链。
- **后端测试断言过时** — `manager 过滤` 用例仍断言精确匹配 `AND manager =`，实际实现早已改为模糊匹配 `manager ILIKE '%…%'`，按现状修正测试。
- **README 重复的 `## 部署` 标题** — 连续两行重复，删掉一条。

### Added
- README 新增「首屏性能约定」「测试」「刷新防白闪（pre-paint）」「生产环境检查清单」四节，记录构建红线与上线核对项。
- README 记录 nginx `add_header` 继承陷阱：`location` 块内自带 `add_header` 会使 server 级安全头全部失效。

### Security
- `/web/` 补回 `X-Frame-Options` / `X-Content-Type-Options` / `Referrer-Policy`（此前因上述继承陷阱丢失）。
- `keys/` 目录权限收至 `700`，私钥文件 `600`。

### Verified
- 前端 128/128、后端 234/234 全部通过。
- 生产实测：登录 200，`/api/market/*` 与 `/api/portfolio/summary` 全 200，持仓页 5652 节点正常渲染（¥1,732,130.90 / +0.12%），图表 canvas 有实际绘制像素，暗色主题 39 段文字中 32 段为浅色（证明惰性注册生效），深色刷新 `body` 背景为 `rgb(20,20,20)` 无白闪。


## [1.4.0] — 2026-08-22

### Added
- `server/migrations/004_portfolio_alert_lines.cjs` — 持仓预警线建表迁移
- `server/routes/portfolio/alert-lines.cjs` — 预警线 CRUD API（止盈/止损设置）
- `server/routes/portfolio/backtest.cjs` — 组合回测 API（加权净值/年化收益/最大回撤/夏普/卡玛/波动率）
- `server/routes/portfolio/allocation-advice.cjs` — 资产配置建议 API（风险画像 + 目标配置 + 差距分析）
- `src/components/AlertLinesPanel.tsx` — 预警线管理组件（设置/触发状态/接近预警）
- `src/components/portfolio/BacktestTab.tsx` — 组合回测组件（基金选择/权重/时间范围/图表/8项统计）
- `src/components/portfolio/AllocationAdviceTab.tsx` — 资产配置建议组件（饼图/差距表/调仓建议）
- `src/components/portfolio/ReportTab.tsx` — 投资报告组件（从独立页面提取为 Tab 组件）
- `src/components/fundlist/types.ts` — 共享 CompareFund 接口（消除重复类型定义）
- `docs/ANALYSIS-OPTIMIZATION.md` — 全面分析与优化执行日志

### Changed
- `src/services/api.ts`：401 时派发 `auth:unauthorized` 事件自动跳转登录页；`exportTransactions` 使用 `API_BASE` 替代硬编码；新增 backtest/getAllocationAdvice/getAlertLines 等 API 方法
- `src/contexts/AuthContext.tsx`：监听 `auth:unauthorized` 事件清除用户状态；useEffect 依赖标注
- `src/components/Navbar.tsx`：轮询可见性优化（`document.visibilityState`）；移除投资报告独立入口
- `src/pages/Login.tsx`：支付宝二维码获取改用 `authApi.getAlipayQrcode()` 统一 API
- `vite.config.ts`：添加 `manualChunks` 函数分割 echarts/antd/markdown/gsap
- `src/components/MobileTabBar.tsx`：添加 aria-label/aria-current 无障碍标签；移除投资报告入口
- `src/components/PullToRefresh.tsx`：添加 aria-busy 无障碍状态
- `src/pages/Portfolio.tsx`：新增"组合回测""资产配置建议""投资报告"三个 Tab
- `src/pages/FundList.tsx`：使用共享 CompareFund 接口消除重复类型
- `src/components/fundlist/FundComparePanel.tsx`：使用共享 CompareFund 接口
- `src/pages/FundDetail.tsx`：移除未使用的 Spin 导入
- `src/pages/About.tsx`：版本号 v1.4.0、更新日志、统计数据刷新
- `src/App.tsx`：`/reports` 路由重定向到 `/portfolio`
- `server/routes/portfolio/reports.cjs`：nav_changes 新增 fund_name 字段
- `package.json`：添加 dayjs 显式依赖；版本号升至 1.4.0

### Fixed
- `server/routes/portfolio/alert-lines.cjs`：修复 SQL 语法错误（`!CORRECTED!` 占位符 + `ORDER BY?`）
- 服务器后端代码全量同步，修复 `svipExclusiveMiddleware` 全局拦截导致报告 API 返回 403 的 bug

## [1.3.0] — 2026-08-21

### Added
- `src/components/stock-picker/chartOptions.tsx` — FACTOR_META、STRATEGIES 常量 + 10 个 chart option 纯函数提取
- `src/components/stock-picker/StockPickerHeader.tsx` — Hero 头部组件提取
- `src/components/ai-assistant/RenderHelpers.tsx` — renderFundList/renderIndices/renderIndustries/renderStructuredData 提取
- `src/components/ai-assistant/CodeBlock.tsx` — 代码块组件提取
- `server/__tests__/fund-service.test.cjs` — 76 个测试，100% 行覆盖（语句 100%、分支 86.72%、函数 100%）
- `e2e/payment.spec.ts` — 10 个支付/订阅 E2E 测试 × 7 机型 = 70 测试
- `start-e2e-servers.cjs` — E2E 测试同时启动后端+Vite 脚本
- CI/CD 覆盖率报告 + 阈值（lines 18%、functions 8%、branches 8%、statements 16%）
- CI E2E 测试（desktop 项目）+ artifact 上传 + npm cache

### Changed
- `Portfolio.tsx`：1568→721 行（-54%），重写接入 16 个已有子组件
- `StockPicker.tsx`：1448→1107 行（-23%），提取 chart options 纯函数 + Header 组件
- `AIAssistant.tsx`：1453→1334 行（-8%），提取 RenderHelpers + CodeBlock
- `HoldingsCharts.tsx`：增强，添加 portfolioDailyReturns 可选 prop
- 7 个页面文件：`catch(e: any)` → `catch(e: unknown)` + `(e as Error).message`（18 处）
- `.github/workflows/test.yml`：添加覆盖率报告、构建验证、E2E 测试、artifact 上传
- `.github/workflows/cd.yml`：添加覆盖率报告上传
- `vitest.config.ts`：添加覆盖率阈值和 lcov reporter
- `playwright.config.ts`：webServer 改为 `node start-e2e-servers.cjs`
- `src/pages/About.tsx`：版本号 v1.3.0、更新日志、统计数据刷新、新增测试工具技术栈

### Fixed
- 无（本轮为优化型变更，无 bug 修复）

## [1.2.1] — 2026-08-21

### Added
- 全局错误处理中间件（4参数 Express 错误中间件，统一捕获未处理异常）
- `Dockerfile` + `.dockerignore`（多阶段构建，支持容器化部署）
- `src/types/api.ts` — 前后端共享 API 响应 DTO 类型定义（300+ 行）
- 后端核心模块单元测试：`auth.test.cjs`(39)、`data-fetcher.test.cjs`(44)、`ai-assistant.test.cjs`(12)、`alipay.test.cjs`(9)
- CI 后端测试加 `--test-force-exit`（解决 `setInterval` 阻止进程退出）
- Playwright E2E 测试框架 + 223 个测试（7 种机型：Desktop + 6 手机）
- `e2e/navigation.spec.ts` — 页面导航与加载、登录表单、主题/语言切换
- `e2e/mobile-adaptation.spec.ts` — 水平溢出、宽度适配、滚动测试
- 数据库迁移工具 `migrate.cjs` + 3 个迁移文件（001_initial_schema、002_ai_favorites、003_add_indexes）
- 集中配置管理 `server/config/index.cjs`（db/jwt/cors/server/alipay/ai 分组校验）
- 公共 multer 配置 `server/utils/upload.cjs`
- 数据库索引：fund_records(fund_code)、subscription_orders(plan_id)
- `server/routes/admin/` 目录：index/users/audit/settings/alerts/monitoring/helpers.cjs（admin.cjs 1809行拆分）
- `server/utils/metrics.cjs`：全局指标状态模块（消除循环依赖）

### Fixed
- `parseUserAgent`：iPhone UA 含 "like Mac OS X" 被误判为 macOS → 修正 OS 判断顺序（具体优先于通用）
- `parseUserAgent`：Android UA 含 "Linux" 被误判为 Linux → 同上
- `getUserId(null)` 筛 TypeError → 改用 `req?.user?.id` 可选链
- N+1 持仓盈亏更新 → `unnest()` 批量 UPDATE（DB 往返 N→1）
- N+1 智能提醒查净值 → `DISTINCT ON + ANY($1)` 批量查询
- N+1 净值写入/回测查净值/经理更新 → 3 处批量优化
- `ai-assistant.cjs` stream 未定义变量 → `resp?.controller?.abort()`
- 优雅关闭未释放连接池 → `closePool()` + `await pool.end()`
- Dockerfile 以 root 运行 → 添加 `USER node`
- AI 助手 7 个路由认证缺失 → 添加 `authMiddleware` 强制认证 + SQL 用户所有权校验
- 荣耀 Magic V6 展开屏（852px）水平溢出 → Navbar 断点从 md(768px) 提高到 xl(1200px)

### Changed
- `services/api.ts`：约 15 个 API 的 `fetchApi<any>` 替换为具体 DTO 类型（FundListResponse、CapitalFlowResponse、DCAOutput 等），消除 101 处 `any`
- `auth.cjs` / `data-fetcher.cjs` / `ai-assistant.cjs`：导出内部纯函数供单元测试
- `vite.config.ts`：添加 `esbuild.drop: ['console', 'debugger']` 生产构建移除 console
- `auth.cjs`：`authRateLimit` 改用共享 `createRateLimit`，消除重复代码
- `eslint.config.js`：`no-unused-vars` 和 `rules-of-hooks` 从 warn 升级为 error
- `Navbar.tsx`：`isMobile` 断点从 `!screens.md` 改为 `!screens.xl`，适配折叠屏展开态
- `index.css`：`overflow-x: hidden` 断点从 767px 扩展到 1199px
- 生产环境数据库连接池 max 从 10 提升到 20

### Removed
- `server/fund-data.cjs.backup` 备份文件（由 git 历史管理）
- `server/admin.cjs`（1809行）→ 拆分为 `server/routes/admin/` 目录下 6 个路由文件

## [1.2.0] — 2026-08-16

### Added
- 实时财经日历接入（集思录数据源）
- 新闻与持仓行业智能匹配（个人化推送）
- 东财实时快讯源修复（req_trace 解锁 7x24 快讯）
- 基金池移除债券/货币类基金，聚焦 6500+ 股票/指数/QDII
- 金选基金扩容至 168 只
- `jobs/index.cjs` 统一定时调度

## [1.1.0] — 2026-06-28

### Added
- AI 选股引擎：七因子量化模型、4 种策略、回测验证、一键建仓
- 三档会员体系（free → premium → svip）
- 基金诊断、持仓重叠、估值中心
- AI 助手（Claude 流式对话 + 斜杠命令）

### Security
- 累计 69 项安全修复（CRITICAL 6 / HIGH 16 / MEDIUM 33 / LOW 14）
- JWT + bcrypt + helmet(CSP/HSTS) + CORS 白名单 + 多级 rate-limit
- SQL 全量参数化查询
