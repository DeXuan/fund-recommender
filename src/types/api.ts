import type {
  Fund,
  FundDetail,
  MarketIndex,
  IndustryAnalysis,
  HS300Analysis,
  PortfolioSummary,
  PortfolioHolding,
  User,
  SubscriptionPlan,
  SubscriptionOrder,
  StockPickResult,
  RiskProfile,
  DCAInput,
  DCAOutput,
} from './index';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type FundListResponse = PaginatedResponse<Fund> | Fund[];

export interface MarketIndicesResponse {
  indices: MarketIndex[];
  usIndices?: MarketIndex[];
}

export interface Sector {
  name: string;
  change: number;
  changePercent?: number;
  netFlow?: number;
  rank?: number;
}

export interface SectorsResponse {
  sectors: Sector[];
}

export interface NorthboundTrend {
  time: string;
  sh: number;
  sz: number;
  total: number;
}

export interface MainFlowItem {
  name: string;
  net: number;
  ratio?: number;
}

export interface CapitalFlowResponse {
  northbound: { trend: NorthboundTrend[]; total?: number };
  mainFlow: MainFlowItem[];
  lastUpdate: string;
}

export interface IndustryRecommendationListResponse {
  recommendations: import('./index').IndustryRecommendation[];
}

export interface BatchPlanListResponse {
  plans: import('./index').BatchPlan[];
}

export interface RiskProfileResponse {
  recommendation: {
    allocation: { industry: string; percentage: number }[];
    suggestion: string;
  };
}

export interface FundCompareResponse {
  funds: Fund[];
  comparison: {
    metrics: string[];
    data: Record<string, number | string>[];
  };
}

export interface StatusResponse {
  lastUpdate: string;
  status: string;
  isTrading: boolean;
  nextUpdate?: string;
}

export interface UpdateResponse {
  success: boolean;
  message: string;
  updated?: number;
}

export interface CmbProduct {
  code: string;
  name: string;
  type: string;
  riskLevel: string;
  nav: number;
  navDate: string;
  cumulativeReturn: number;
}

export interface CmbProductDetail extends CmbProduct {
  navHistory: { date: string; nav: number }[];
  description?: string;
}

export interface GoldFundStats {
  total: number;
  categories: Array<{ name: string; count: number; avgScale: string; avgFee: string }>;
  returns: { avg1y: string | null; avg6m: string | null; avg3m: string | null; max1y: string | null; min1y: string | null };
  fees: { avg: string | null; min: string | null; max: string | null };
  scale: { total: string; avg: string; max: string };
  analysis: { valuation: Array<{ name: string; count: number }>; suggestion: Array<{ name: string; count: number }> };
}

export interface GoalPlanningResponse {
  targetAmount: number;
  monthlyInvestment: number;
  expectedReturn: number;
  years: number;
  achievable: boolean;
  projection: { month: number; value: number; invested: number }[];
}

export interface ValuationTrendResponse {
  code: string;
  name: string;
  history: { date: string; pe: number | null; pb: number | null; pePercentile: number | null }[];
}

export interface FundDiagnosisResponse {
  code: string;
  name: string;
  profitability: { score: number; analysis: string };
  riskResistance: { score: number; analysis: string };
  feeAnalysis: { score: number; analysis: string };
  peerComparison: { rank: number; total: number; analysis: string };
  overall: { score: number; rating: string; suggestion: string };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  session_id?: string;
  data?: unknown;
  feedback?: number;
  is_favorite?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  lastMessage: string;
  updatedAt: string;
}

export interface ChatHistoryResponse {
  messages: ChatMessage[];
  hasMore: boolean;
}

export interface PortfolioInsightsResponse {
  totalValue: number;
  totalCost: number;
  totalPnl: number;
  totalReturn: number;
  insights: { title: string; description: string; type: string }[];
}

export interface VipInsightsResponse {
  categories: { name: string; weight: number; funds: string[] }[];
  suggestions: { title: string; description: string; type: string }[];
  riskScore: number;
}

export interface FeeAnalysisResponse {
  totalFee: number;
  feeBreakdown: { fund: string; fee: number; percentage: number }[];
  suggestion: string;
}

export interface IndustryAllocationResponse {
  allocations: { industry: string; percentage: number; funds: string[] }[];
}

export interface PerformanceAttributionResponse {
  benchmark: string;
  alpha: number;
  beta: number;
  attribution: { factor: string; contribution: number }[];
}

export interface OverlapResponse {
  overlap: { fundA: string; fundB: string; overlap: number; sharedHoldings: string[] }[];
  diversificationScore: number;
}

export interface AssetAccount {
  id: number;
  name: string;
  type: string;
  balance: number;
  cost: number;
  currency?: string;
  icon?: string;
  color?: string;
}

export interface AssetAccountsSummaryResponse {
  byType: { type: string; total: number; count: number }[];
  total: number;
}

export interface WatchlistItem {
  fund_code: string;
  fund_name: string;
  group?: string;
  sort_order?: number;
}

export interface NewsItem {
  id: string;
  title: string;
  content?: string;
  source: string;
  time: string;
  url?: string;
  category?: string;
  impact?: string;
}

export interface NewsResponse {
  items: NewsItem[];
  total: number;
}

export interface NewsStatsResponse {
  total: number;
  today: number;
  byCategory: Record<string, number>;
}

export interface AdminUserListResponse {
  users: User[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminUserStatsResponse {
  total: number;
  active: number;
  disabled: number;
  premium: number;
  svip: number;
  newToday: number;
  admin_count?: string | number;
  disabled_count?: string | number;
  active_7d?: string | number;
  active_30d?: string | number;
  new_30d?: string | number;
  vip_count?: string | number;
  registrationTrend?: Array<{ date: string; count: string }>;
  loginTrend?: Array<{ date: string; count: string }>;
}

export interface AdminNote {
  id: number;
  user_id: number;
  content: string;
  created_at: string;
}

export interface LoginLog {
  id: number;
  user_id: number;
  username: string;
  login_ip: string;
  browser: string;
  os: string;
  device: string;
  status: string;
  fail_reason?: string;
  created_at: string;
}

export interface AuditLog {
  id: number;
  admin_id: number;
  action: string;
  target: string;
  details?: string;
  created_at: string;
}

export interface AlertRule {
  id: number;
  name: string;
  type: string;
  condition: string;
  enabled: boolean;
  metric: string;
  operator: string;
  threshold: number;
  severity: string;
}

export interface AlertHistoryItem {
  id: number;
  rule_name: string;
  metric: string;
  current_value: number | string;
  threshold: number | string;
  severity: string;
  status: string;
  created_at: string;
}

export interface ApiStatsResponse {
  totalRequests: number;
  byEndpoint: { endpoint: string; count: number; avgResponseTime: number }[];
  byHour: { hour: number; count: number }[];
}

export interface SystemEvent {
  id: number;
  type: string;
  message: string;
  severity: string;
  created_at: string;
}

export interface StockRankResponse {
  ranked: StockPickResult[];
  total: number;
  factors: Record<string, number>;
  industryStats: { industry: string; count: number; avgScore: number; avgReturn: number }[];
}

export interface BacktestResponse {
  dates: string[];
  portfolio: number[];
  benchmark: number[];
  summary: { totalReturn: number; annualizedReturn: number; maxDrawdown: number; sharpe: number };
  benchmarkCode: string;
  benchmarkName: string;
  availableBenchmarks: { code: string; name: string }[];
}

export interface PortfolioAllocationItem {
  code: string;
  name: string;
  industry: string;
  score: number;
  breakdown: Record<string, number>;
  return1y: number;
  return6m: number;
  return3m: number;
  totalFee: number;
  mgmtFee: number;
  custodyFee: number;
  scale: number;
  manager: string;
  reasoning?: string;
  amount: number;
  weight: number;
}

export interface PortfolioOptimizationResponse {
  allocation: PortfolioAllocationItem[];
  totalBudget: number;
  perFund: number;
  strategy: string;
  factors: Record<string, number>;
}

export interface MarketOverviewIndex {
  code: string;
  name: string;
  price: string;
  change_percent: string;
  pe: string;
  pb: string;
  pe_percentile: string;
  pb_percentile: string;
  valuation: string;
  suggestion: string;
}

export interface MarketOverviewSector {
  name: string;
  change_percent: string;
  volume: string;
  leading_stock: string;
}

export interface MarketOverviewResponse {
  indices: MarketOverviewIndex[];
  sectors: MarketOverviewSector[];
  capitalFlow: CapitalFlowResponse;
  industryValuation: Array<{
    industry: string; fundCount: number; lowCount: number; fairCount: number; highCount: number; avgReturn1y: number;
  }>;
  sentiment: {
    totalFunds: number; upRatio1w: number; upRatio1m: number; upRatio3m: number;
    avgReturn1w: number; avgReturn1m: number; avgReturn3m: number;
  };
}

export interface StrategyCompareResponse {
  strategies: Record<string, StockPickResult[]>;
  overlap: { fundA: string; fundB: string; overlap: number }[];
  totalFunds: number;
}

export interface DeepAnalysisResponse {
  results: {
    code: string;
    name: string;
    sharpe: number;
    sortino: number;
    calmar: number;
    maxDrawdown: number;
    monthlyReturns: number[];
  }[];
}

export interface QuantPickItem {
  code: string;
  name: string;
  type: string;
  industry: string;
  manager: string;
  score: number;
  breakdown: { return: number; fee: number; scale: number; momentum: number; stability: number; valuation: number };
  return1y: number;
  return6m: number;
  return3m: number;
  return1m: number;
  totalFee: number;
  scale: number;
  reasoning: string;
}

export interface QuantPicksResponse {
  picks: QuantPickItem[];
  totalScanned: number;
  passedFilter: number;
  industryStats: Record<string, { count: number; avgScore: number; totalScore: number }>;
  criteria: Record<string, number | string>;
}

export interface Screener {
  id: number;
  name: string;
  description?: string;
  filters: Record<string, unknown>;
  is_default?: boolean;
}

export interface PickHistoryItem {
  id: number;
  strategy: string;
  filters: Record<string, unknown>;
  results: StockPickResult[];
  created_at: string;
}

export interface SavedPortfolio {
  id: number;
  name: string;
  strategy: string;
  budget: number;
  allocation: { code: string; name: string; weight: number }[];
  backtest_summary?: Record<string, number>;
}

export interface SubscriptionPlansResponse {
  plans: SubscriptionPlan[];
}

export interface SubscriptionOrdersResponse {
  orders: SubscriptionOrder[];
}

export interface DcaResult extends DCAOutput {}

export interface ValuationCenterItem {
  code: string;
  name: string;
  price: number | null;
  changePercent: number | null;
  pe: number | null;
  pb: number | null;
  pePercentile: number | null;
  pbPercentile: number | null;
  roe: number | null;
  dividendYield: number | null;
  valuation: string | null;
  suggestion: string | null;
  history: {
    dataPoints: number;
    peMin: number | null;
    peMax: number | null;
    peAvg: number | null;
    pbMin: number | null;
    pbMax: number | null;
    pbAvg: number | null;
  };
  trend: { pe: number; pb: number; date: string }[];
}

// /market/valuation-trend 实际返回各指数的月度序列数组
export interface IndexValuationTrendMonth {
  month: string;
  pe: number | null;
  pb: number | null;
  pe_percentile?: number | null;
  pb_percentile?: number | null;
}

export interface IndexValuationTrendEntry {
  name: string;
  code: string;
  current_valuation?: string | null;
  current_suggestion?: string | null;
  months: IndexValuationTrendMonth[];
}

export type IndexValuationTrendResponse = IndexValuationTrendEntry[];

export interface CmbProductNavHistoryResponse {
  product_code: string;
  product_name: string;
  risk_level: string;
  product_status: string;
  nav_history: Array<{ unit_nav: number; cumulative_nav: number | null; nav_date: string; cumulative_return: number }>;
}

export interface SP500AnalysisResponse {
  valuation: {
    name: string;
    pe: number;
    pb: number;
    pePercentile: number;
    pbPercentile: number;
    valuation: string;
    suggestion: string;
    roe: number;
    dividendYield: number;
    currentPrice: number;
  };
  funds: Array<{
    code: string;
    name: string;
    type: string;
    managementFee: number;
    custodyFee: number;
    totalFee: number;
    scale: number;
    return1y: number;
    return6m: number;
    return3m: number;
    return1m: number;
    return1w: number;
    purchaseStatus: string;
    dailyLimit: number;
    rating: number;
    isGoldSelected: boolean;
    buySuggestion: string;
  }>;
  topHoldings: Array<{ name: string; code: string; weight: number; industry: string; pe: number; roe: number; revenueGrowth: number; epsGrowth: number; analystConsensus: string; outlook: string }>;
  recommendation: {
    summary: string;
    bullFactors: string[];
    bearFactors: string[];
    strategy: { shortTerm: string; mediumTerm: string; longTerm: string };
    bestPicks: Array<{ code: string; name: string; reason: string }>;
    batchPlan: Array<{ batch: number; time: string; pct: number; action: string; reason: string }>;
  };
}

export interface SystemMetricsResponse {
  timestamp: number;
  qps: number;
  requestCount: number;
  uptime: number;
  connections: { active: number; idle: number; total: number; max: number };
  database: { size: number; sizeFormatted: string; uptime: number; uptimeFormatted?: string; cacheHitRatio: number; deadlocks: number; activeSlowQueries: number };
  system: {
    totalMemory: number; freeMemory: number; usedMemory: number; memoryUsagePercent: string;
    cpuCount: number; loadAvg: number[]; platform: string; hostname: string;
  };
  process: { heapUsed: number; heapTotal: number; rss: number; heapUsedFormatted: string; rssFormatted: string };
}

export interface AdminLogsResponse {
  logs: AdminLogEntry[];
  total: number;
  totalPages: number;
  page?: number;
  pageSize?: number;
}


export interface AlertHistoryResponse {
  history: AlertHistoryItem[];
  stats: { firing_count?: string | number; resolved_count?: string | number; critical_count?: string | number; last_24h?: string | number } | null;
  total?: number;
  page?: number;
  totalPages?: number;
}

export interface CorrelationResponse {
  correlationMatrix: number[][];
  fundNames: string[];
  diversificationScore: number;
  highCorrelationPairs: Array<{ a: string; b: string; aName: string; bName: string; correlation: number }>;
  suggestion: string;
}

export interface NewsListResponse {
  items: NewsItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  lastFetchTime: string;
  categories: Record<string, unknown>;
}

export interface PersonalNewsResponse {
  items: NewsItem[];
  total: number;
  holdings: unknown[];
  watchlist: unknown[];
  matchedIndustries: string[];
}

export interface MarketEventItem {
  month: number;
  [key: string]: unknown;
}

export interface MarketEventsResponse {
  events: MarketEventItem[];
  byMonth: Record<number, MarketEventItem[]>;
  categoryConfig: Record<string, unknown>;
  impactConfig: Record<string, unknown>;
  total: number;
}

export interface AdminSubscriptionsResponse {
  plans: SubscriptionPlan[];
  stats: Record<string, unknown>;
}

export interface LoginLogsResponse {
  logs: LoginLog[];
  total: number;
  stats: Record<string, unknown>;
  page?: number;
  totalPages?: number;
}

export interface PickHistoryListResponse {
  items: PickHistoryItem[];
  total: number;
  page?: number;
  totalPages?: number;
}

export interface FundCompareAnalyzeResponse {
  results: Array<{ code: string; riskMetrics?: { volatility: number; maxDrawdown: number; sharpeRatio: number; calmarRatio: number } }>;
  attribution: Record<string, unknown>;
  recommendation: Record<string, unknown>;
}

export interface FundComparePremiumResponse {
  results: unknown[];
  attribution: Record<string, unknown>;
  recommendation: {
    shortTerm: string;
    mediumTerm: string;
    longTerm: string;
    lowestFee: string;
    [key: string]: unknown;
  };
}

export { type Fund, type FundDetail, type MarketIndex, type IndustryAnalysis, type HS300Analysis, type PortfolioSummary, type PortfolioHolding, type User, type RiskProfile, type DCAInput, type DCAOutput };

// ===== Admin 监控（/admin/health-check、/admin/api-stats 等，v1.4.9 实测形状） =====

export interface HealthCheckItem {
  name: string;
  status: 'healthy' | 'warning' | 'unhealthy' | 'critical' | 'unknown';
  detail: string;
  latency?: number;
  value?: number;
}

export interface HealthCheckResponse {
  status: 'healthy' | 'warning' | 'critical';
  checks: HealthCheckItem[];
  totalLatency: number;
  timestamp: number;
}

export interface ApiEndpointStat {
  endpoint: string;
  method: string;
  total_requests: number | string;
  total_errors: number | string;
  avg_ms: string;
  max_ms: string;
  p95_ms: string;
  live: boolean;
}

export interface ApiStatsLiveResponse {
  endpoints: ApiEndpointStat[];
  trend: Array<{ hour_start: string; requests: string; errors: string; avg_ms: string }>;
  errorRate?: { total: string; errors: string; error_rate: string };
}

export interface TableSpaceItem {
  table_name: string;
  total_size: string;
  total_bytes: string;
  data_size: string;
  data_bytes: string;
  index_size: string;
  index_bytes: string;
  row_count: string;
  dead_rows: string;
  last_vacuum: string | null;
  last_autovacuum: string | null;
  last_analyze: string | null;
}

export interface TableSpaceResponse {
  tables: TableSpaceItem[];
}

export interface TableCacheItem {
  table_name: string;
  cache_hit_ratio: string;
  heap_blks_hit: string;
  heap_blks_read: string;
}

export interface IndexSizeItem {
  schemaname: string;
  table_name: string;
  index_name: string;
  index_size: string;
  index_size_bytes: string;
}

export interface DbConfigItem {
  name: string;
  setting: string;
  unit: string | null;
  short_desc: string;
}

export interface DbDetailsResponse {
  tableCache: TableCacheItem[];
  temp: { files: number; bytesFormatted: string };
  sharedBuffers: string;
  fullTableScans: FullTableScanItem[];
  indexSizes: IndexSizeItem[];
  tableSizes: Array<{ table_name: string; [key: string]: unknown }>;
  deadlocks: number;
  longRunningQueries: Array<{ pid: number; duration: string; query: string; state: string }>;
  config: DbConfigItem[];
}

export interface DiskInfo {
  filesystem: string;
  mount: string;
  size: string;
  used: string;
  avail: string;
  usePercent: string;
}

export interface NetworkInterface {
  name: string;
  rxFormatted: string;
  txFormatted: string;
}

export interface ServerProcess {
  pid: string;
  user: string;
  cpu: number;
  mem: number;
  rss: string;
  command: string;
}

export interface SystemInfo {
  hostname: string;
  platform: string;
  arch: string;
  kernel: string;
  uptime: number;
  osName: string;
}

export interface FullTableScanItem {
  table_name: string;
  seq_scan: string;
  idx_scan: string;
  idx_usage_ratio: string;
}

export interface ServerResourcesResponse {
  cpu: { usage: number; cores: number; model: string; loadAvg: number[] };
  memory: {
    total: number; used: number; free: number; buffers: number; cached: number; available: number;
    totalFormatted: string; usedFormatted: string; freeFormatted: string;
    buffersFormatted: string; cachedFormatted: string;
    usagePercent: number; swapTotal: number; swapUsed: number;
    swapTotalFormatted: string; swapUsedFormatted: string;
  };
  disks: DiskInfo[];
  network: { rxFormatted: string; txFormatted: string; interfaces: NetworkInterface[] };
  tcp: { established: number; timeWait: number };
  diskIO: { readFormatted: string; writeFormatted: string };
  openFiles: number;
  topProcesses: ServerProcess[];
  system: SystemInfo;
  osName: string;
  timestamp?: number;
}

export interface OnlineUserItem {
  id: number;
  username: string;
  nickname: string;
  avatar_url: string;
  role: string;
  browser: string;
  os: string;
  device: string;
}

export interface OnlineUsersResponse {
  users: OnlineUserItem[];
  total: number;
  sessionStats: { last_5min: string; last_15min: string; last_1hour: string; last_24hour: string };
}

export interface AuditLogItem {
  id: number;
  admin_id: number;
  admin_username: string;
  action: string;
  target_user_id: number;
  target_username: string;
  detail: string;
  ip_address: string;
  created_at: string;
}

export interface UserDetailData {
  user: {
    id: number;
    username: string;
    nickname: string;
    avatar_url: string;
    role: string;
    status: string;
    created_at: string;
    last_login_at: string | null;
    last_login_ip?: string;
    login_fail_count?: number;
    subscription_status?: string;
    subscription_end?: string;
  };
  oauthAccounts: Array<{ provider: string }>;
  portfolio?: { record_count: string; total_cost: string; total_value: string; total_pnl: string; total_invested?: string };
  watchlistCount?: number;
  dcaPlans?: { total: string; active: string };
  riskProfile?: { risk_type: string; risk_level: string; score: number; created_at: string } | null;
  notes?: Array<{ id: number; admin_username: string; note: string; created_at: string }>;
}

export interface AdminUserStatsFull {
  total: string | number;
  admin_count?: string | number;
  disabled_count?: string | number;
  active_7d?: string | number;
  active_30d?: string | number;
  new_30d?: string | number;
  vip_count?: string | number;
  registrationTrend?: Array<{ date: string; count: string }>;
  loginTrend?: Array<{ date: string; count: string }>;
}

export interface AdminLogEntry {
  timestamp: string;
  level: string;
  message: string;
}

// ===== 选股助手（/stock-picker/*，v1.5.0 从后端路由实测形状） =====

export interface FundRatingDetail {
  grade: string;
  label: string;
  strengths: string[];
  weaknesses: string[];
}

export interface RankedFund {
  fund: {
    code: string; name: string; type: string; industry: string;
    nav: number; return1y: number; return6m: number; return3m: number; return1m: number; return1w: number;
    totalFee: number; mgmtFee: number; custodyFee: number; scale: number; rating: number; manager: string;
  };
  score: number;
  breakdown: { return1y: number; fee: number; scale: number; momentum: number; valuation: number };
  rating?: FundRatingDetail;
  reasoning: string;
}

export interface IndustryRankStat {
  count: number;
  avgScore: number;
  avgReturn: number;
}

export interface RankResponse {
  ranked: RankedFund[];
  total: number;
  factors: Record<string, { weight: number }>;
  industryStats: Record<string, IndustryRankStat>;
}

export interface StockPickerBacktestSummary {
  portReturn: number;
  benchReturn: number;
  alpha: number;
  maxDrawdown: number;
  winRate: number;
  days: number;
  funds: number;
}

export interface StockPickerBacktestResponse {
  dates: string[];
  portfolio: number[];
  benchmark: number[];
  summary: StockPickerBacktestSummary;
  benchmarkCode: string;
  benchmarkName: string;
  availableBenchmarks: Array<{ code: string; name: string }>;
}

export interface StrategyTopFund {
  code: string;
  name: string;
  industry: string;
  score: number;
  breakdown: Record<string, number>;
  return1y: number;
  totalFee: number;
}

export interface StrategyResult {
  topFunds: StrategyTopFund[];
  avgScore: number;
  avgReturn: number;
  top1Score: number;
  top1Name: string;
}

export interface StrategyCompareDetailResponse {
  strategies: Record<string, StrategyResult>;
  overlap: Record<string, { common: number; rate: number }>;
  totalFunds: number;
}

export interface DeepAnalysisItem {
  code: string;
  name: string;
  type: string;
  industry: string;
  manager: string;
  scale: number;
  totalFee: number;
  metrics: {
    annualizedReturn: number; annualizedVol: number; sharpe: number; calmar: number; sortino: number;
    maxDrawdown: number; winRate: number; profitLossRatio: number; maxConsecutiveDown: number; totalReturn: number;
  };
  monthlyReturns: Array<{ month: string; start: number; end: number; return: number }>;
  navHistory: Array<{ date: string; nav: number }>;
}

export interface DeepAnalysisDetailResponse {
  results: DeepAnalysisItem[];
}

