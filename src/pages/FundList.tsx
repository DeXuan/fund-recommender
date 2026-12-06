import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Card, Input, Select, Table, Tag, Button, Space, Spin, AutoComplete, Alert, Row, Col, Tooltip, message, Grid } from 'antd';
const { useBreakpoint } = Grid;
import { SearchOutlined, SwapOutlined, CloseCircleOutlined, StarOutlined, StarFilled, SyncOutlined, LineChartOutlined } from '@ant-design/icons';
import ReactECharts from 'echarts-for-react';
import { fundApi, watchlistApi, fundCompareApi } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { getEchartsTheme } from '../utils/echarts-theme';
import { formatReturn, getReturnColor, getValuationText } from '../utils/format';
import { HS300AnalysisPanel } from '../components/fundlist/HS300AnalysisPanel';
import type { CompareFund } from '../components/fundlist/types';
import type { GoldFundStats, FundComparePremiumResponse } from '../types/api';

interface Fund extends CompareFund {
  trend: string;
  logic: string;
}

interface PremiumRiskRow {
  code: string;
  name: string;
  riskMetrics?: { volatility: number; maxDrawdown: number; sharpeRatio: number; calmarRatio: number };
  feeComparison?: { cost3y: number };
}

export default function FundList() {
  const { user } = useAuth();
  const { isDark } = useTheme();
  const screens = useBreakpoint();
  const isMobile = !screens.sm;
  const [searchParams] = useSearchParams();
  const initialCodes = (searchParams.get('codes')?.split(',') || [])
    .filter(code => /^\d{6}$/.test(code));

  // 基金列表状态
  const [funds, setFunds] = useState<Fund[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [industry, setIndustry] = useState('全部');
  const [goldOnly, setGoldOnly] = useState(false);
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [goldStats, setGoldStats] = useState<GoldFundStats | null>(null);
  const [showGoldStats, setShowGoldStats] = useState(false);
  const [fetchingGold, setFetchingGold] = useState(false);
  const [industries, setIndustries] = useState<string[]>([]);

  // 搜索历史
  const [searchHistory, setSearchHistory] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('fund_search_history');
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  });
  const saveSearchHistory = useCallback((keyword: string) => {
    const trimmed = keyword.trim();
    if (!trimmed) return;
    setSearchHistory(prev => {
      const next = [trimmed, ...prev.filter(s => s !== trimmed)].slice(0, 8);
      try { localStorage.setItem('fund_search_history', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  // 多因子筛选状态
  const [showFilters, setShowFilters] = useState(false);
  const [filterReturn1y, setFilterReturn1y] = useState<string>('');
  const [filterScaleMin, setFilterScaleMin] = useState<string>('');
  const [filterScaleMax, setFilterScaleMax] = useState<string>('');
  const [filterFeeMax, setFilterFeeMax] = useState<string>('');

  // 基金经理筛选状态
  const [managers, setManagers] = useState<Array<{ name: string; fundCount: number }>>([]);
  const [selectedManager, setSelectedManager] = useState<string>('');

  // 易方达数据刷新状态
  const [fetchingYfd, setFetchingYfd] = useState(false);
  const [showHS300, setShowHS300] = useState(false);
  const [showStarManagers, setShowStarManagers] = useState(false);
  const [starManagers, setStarManagers] = useState<Array<{ name: string; company: string; title: string; experience: string; specialty: string; bio: string; tags: string[] }>>([]);

  // 自选基金状态
  const [watchedCodes, setWatchedCodes] = useState<Set<string>>(new Set());

  // 多因子筛选后的基金列表
  const filteredFunds = useMemo(() => {
    let list = goldOnly ? funds.filter(f => f.isGoldSelected) : funds;
    if (watchlistOnly) {
      list = list.filter(f => watchedCodes.has(f.code));
    }
    if (selectedManager) {
      list = list.filter(f => f.manager === selectedManager);
    }
    if (filterReturn1y) {
      const minReturn = parseFloat(filterReturn1y);
      if (!isNaN(minReturn)) list = list.filter(f => (f.return1y ?? 0) >= minReturn);
    }
    if (filterScaleMin) {
      const min = parseFloat(filterScaleMin);
      if (!isNaN(min)) list = list.filter(f => (f.scale ?? 0) >= min);
    }
    if (filterScaleMax) {
      const max = parseFloat(filterScaleMax);
      if (!isNaN(max)) list = list.filter(f => (f.scale ?? 0) <= max);
    }
    if (filterFeeMax) {
      const max = parseFloat(filterFeeMax);
      if (!isNaN(max)) list = list.filter(f => (f.totalFee ?? 0) <= max);
    }
    return list;
  }, [funds, goldOnly, watchlistOnly, watchedCodes, selectedManager, filterReturn1y, filterScaleMin, filterScaleMax, filterFeeMax]);

  // 对比功能状态
  const [selectedCodes, setSelectedCodes] = useState<string[]>(initialCodes);
  const [compareData, setCompareData] = useState<Fund[]>([]);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);
  const [showCompare, setShowCompare] = useState(false);
  const [compareSearchCode, setCompareSearchCode] = useState('');
  const [allFunds, setAllFunds] = useState<Fund[]>([]);
  const allFundsLoaded = useRef(false);
  const [navHistory, setNavHistory] = useState<Record<string, any[]>>({});
  const [premiumData, setPremiumData] = useState<FundComparePremiumResponse | null>(null);
  const [premiumLoading, setPremiumLoading] = useState(false);
  const [navHistoryLoading, setNavHistoryLoading] = useState(false);
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    loadIndustries();
    loadManagers();
    loadGoldStats();
    if (user) loadWatchlist();
  }, [user]);

  // 搜索防抖 300ms
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadFunds();
  }, [industry, debouncedSearch]);

  // 当有初始 codes 时自动加载对比
  useEffect(() => {
    if (initialCodes.length >= 2) {
      setShowCompare(true);
    }
  }, []);

  useEffect(() => {
    if (showCompare && selectedCodes.length > 0) {
      loadCompareData();
      loadNavHistory();
    } else {
      setCompareData([]);
      setCompareError(null);
      setNavHistory({});
    }
    setPremiumData(null);
  }, [selectedCodes, showCompare]);

  const loadIndustries = async () => {
    try {
      const data = await fundApi.getIndustries();
      setIndustries(['全部', ...data]);
    } catch (error) {
      console.error('加载行业列表失败:', error);
    }
  };

  const loadManagers = async () => {
    try {
      const [managerList, starList] = await Promise.all([
        fundApi.getManagers(),
        fundApi.getStarManagers(),
      ]);
      setManagers(managerList);
      setStarManagers(starList);
    } catch (error) {
      console.error('加载基金经理列表失败:', error);
    }
  };

  // 加载金选基金统计
  const loadGoldStats = async () => {
    try {
      const stats = await fundApi.getGoldFundStats();
      setGoldStats(stats);
    } catch (error) {
      console.error('加载金选基金统计失败:', error);
    }
  };

  // 从支付宝抓取金选基金数据
  const handleFetchGoldFunds = async () => {
    setFetchingGold(true);
    try {
      const result = await fundApi.fetchGoldFundData();
      message.success(`金选基金数据已更新: 成功${result.success}只, 净值${result.navUpdated}只`);
      if (result.errors?.length > 0) {
        message.warning(`${result.errors.length} 只基金更新失败`);
      }
      loadFunds();
      loadGoldStats();
    } catch {
      message.error('抓取金选基金数据失败，请确认管理员权限');
    } finally {
      setFetchingGold(false);
    }
  };

  // 从支付宝刷新易方达基金数据
  const handleFetchYiFangDa = async () => {
    setFetchingYfd(true);
    try {
      const result = await fundApi.fetchYiFangDaData();
      message.success(`易方达数据已更新: 净值${result.navUpdated}只, 经理${result.detailUpdated}只`);
      if (result.errors?.length > 0) {
        message.warning(`${result.errors.length} 只基金更新失败`);
      }
      loadFunds();
    } catch {
      message.error('获取易方达数据失败，请确认管理员权限');
    } finally {
      setFetchingYfd(false);
    }
  };

  const loadFunds = async () => {
    setLoading(true);
    try {
      const res = await fundApi.getFunds({
        industry: industry !== '全部' ? industry : undefined,
        search: debouncedSearch || undefined,
        pageSize: 20000,
      });
      const list = Array.isArray(res) ? (res as unknown as Fund[]) : (((res as { data?: unknown }).data || []) as Fund[]);
      setFunds(list);
      // 首次无筛选时加载的数据同时作为对比搜索的全量数据
      if (!allFundsLoaded.current) {
        setAllFunds(list);
        allFundsLoaded.current = true;
      }
    } catch (error) {
      console.error('加载基金列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadWatchlist = async () => {
    try {
      const data = await watchlistApi.getList();
      setWatchedCodes(new Set(data.map((d: { fund_code: string }) => d.fund_code)));
    } catch { /* ignore */ }
  };

  const toggleWatch = async (fund: Fund) => {
    if (!user) { message.warning('请先登录'); return; }
    const isWatched = watchedCodes.has(fund.code);
    try {
      if (isWatched) {
        await watchlistApi.remove(fund.code);
        setWatchedCodes(prev => { const s = new Set(prev); s.delete(fund.code); return s; });
        message.success('已移除自选');
      } else {
        await watchlistApi.add(fund.code, fund.name);
        setWatchedCodes(prev => new Set(prev).add(fund.code));
        message.success('已添加自选');
      }
    } catch {
      message.error('操作失败');
    }
  };

  const loadCompareData = async () => {
    if (selectedCodes.length === 0) return;
    setCompareLoading(true);
    setCompareError(null);
    try {
      const data = await fundApi.compareFunds(selectedCodes);
      const funds = Array.isArray(data) ? data.filter((f: Fund | null) => f && f.code) : [];
      try {
        const analyze = await fundCompareApi.analyze(selectedCodes);
        if (analyze?.results) {
          const riskMap: Record<string, any> = {};
          for (const r of analyze.results) {
            if (r.riskMetrics) riskMap[r.code] = r.riskMetrics;
          }
          for (const f of funds) {
            if (riskMap[f.code]) (f as Fund & { riskMetrics?: unknown }).riskMetrics = riskMap[f.code];
          }
        }
      } catch { }
      setCompareData(funds);
    } catch (error) {
      console.error('加载对比数据失败:', error);
      setCompareData([]);
      setCompareError('加载对比数据失败，请检查基金代码是否正确');
    } finally {
      setCompareLoading(false);
    }
  };

  const loadNavHistory = async () => {
    if (selectedCodes.length === 0) return;
    setNavHistoryLoading(true);
    try {
      const data = await fundApi.compareNavHistory(selectedCodes);
      setNavHistory(data);
    } catch {
      setNavHistory({});
    } finally {
      setNavHistoryLoading(false);
    }
  };

  // 对比功能方法
  const addFundToCompare = useCallback((code?: string) => {
    const fundCode = (code || compareSearchCode).trim();
    if (!fundCode) return;
    if (selectedCodes.includes(fundCode)) return;
    if (selectedCodes.length >= 5) return;
    const exists = allFunds.some(f => f.code === fundCode);
    if (!exists) return;
    setSelectedCodes(prev => [...prev, fundCode]);
    setCompareSearchCode('');
  }, [compareSearchCode, selectedCodes, allFunds]);

  const removeFundFromCompare = useCallback((code: string) => {
    setSelectedCodes(prev => prev.filter(c => c !== code));
  }, []);

  const handleCompareSearchChange = useCallback((value: string) => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }
    debounceTimer.current = setTimeout(() => {
      setCompareSearchCode(value);
    }, 150);
  }, []);

  const startCompare = useCallback(() => {
    if (selectedCodes.length >= 2) {
      setShowCompare(true);
    }
  }, [selectedCodes]);

  // 搜索选项
  const compareSearchOptions = useMemo(() => {
    const keyword = compareSearchCode.trim();
    if (!keyword || allFunds.length === 0) return [];
    return allFunds
      .filter(f => f.code.includes(keyword) || f.name.includes(keyword))
      .slice(0, 8)
      .map(f => ({
        value: f.code,
        label: `${f.code} - ${f.name} (${f.industry})`,
      }));
  }, [compareSearchCode, allFunds]);

  // 净值走势对比图
  const navChartOption = useMemo(() => {
    const codes = Object.keys(navHistory);
    if (codes.length === 0) return null;
    // Collect all dates
    const allDates = new Set<string>();
    codes.forEach(code => navHistory[code]?.forEach(d => allDates.add(d.date)));
    const sortedDates = Array.from(allDates).sort();
    if (sortedDates.length < 2) return null;
    const colors = ['#1677ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1'];
    return {
      tooltip: {
        trigger: 'axis' as const,
        formatter: (params: Array<{ axisValue: string; name: string; value: number; color: string; marker: string; seriesName: string }>) => {
          let html = `${params[0]?.axisValue}<br/>`;
          params.forEach((p) => {
            html += `${p.marker} ${p.seriesName}: ${p.value}%<br/>`;
          });
          return html;
        },
      },
      legend: {
        data: codes.map(c => {
          const fund = compareData.find(f => f.code === c) || allFunds.find(f => f.code === c);
          return fund?.name || c;
        }),
        bottom: 0,
        type: 'scroll' as const,
      },
      grid: { top: 20, right: 20, bottom: 40, left: 60 },
      xAxis: {
        type: 'category' as const,
        data: sortedDates,
        axisLabel: { fontSize: 10, interval: Math.floor(sortedDates.length / 8) },
      },
      yAxis: {
        type: 'value' as const,
        axisLabel: { formatter: '{value}%', fontSize: 10 },
        splitLine: { lineStyle: { type: 'dashed' as const } },
      },
      series: codes.map((code, i) => {
        const fund = compareData.find(f => f.code === code) || allFunds.find(f => f.code === code);
        const dataMap = new Map(navHistory[code]?.map(d => [d.date, d.return_pct]));
        return {
          name: fund?.name || code,
          type: 'line' as const,
          data: sortedDates.map(d => dataMap.get(d) ?? null),
          connectNulls: true,
          smooth: true,
          lineStyle: { width: 2 },
          itemStyle: { color: colors[i % colors.length] },
          showSymbol: false,
        };
      }),
    };
  }, [navHistory, compareData, allFunds]);

  // 深度分析
  const handlePremium = async () => {
    if (selectedCodes.length < 2) return;
    setPremiumLoading(true);
    try {
      const data = await fundCompareApi.premiumAnalyze(selectedCodes);
      setPremiumData(data);
    } catch (e: unknown) {
      if ((e as Error).message?.includes('会员')) {
        message.warning('深度分析需要开通会员');
      } else {
        message.error((e as Error).message || '深度分析失败');
      }
    } finally {
      setPremiumLoading(false);
    }
  };

  // 图表配置
  const compareChartOption = useMemo(() => {
    if (compareData.length < 2) return null;
    return {
      tooltip: { trigger: 'axis' as const },
      legend: { data: compareData.map(f => f.name) },
      xAxis: {
        type: 'category' as const,
        data: ['近1年', '近6月', '近3月', '近1月', '近1周'],
      },
      yAxis: { type: 'value' as const, axisLabel: { formatter: '{value}%' } },
      series: compareData.map((fund, i) => ({
        name: fund.name,
        type: 'bar' as const,
        data: [fund.return1y ?? 0, fund.return6m ?? 0, fund.return3m ?? 0, fund.return1m ?? 0, fund.return1w ?? 0],
        itemStyle: {
          color: ['#1677ff', '#52c41a', '#faad14', '#ff4d4f', '#722ed1'][i % 5],
        },
      })),
    };
  }, [compareData]);

  // 对比表格数据
  const tableData = useMemo(() => {
    if (compareData.length === 0) return [];
    const safeNum = (f: Fund, key: keyof Fund, decimals = 2) => {
      const v = f[key];
      if (v === undefined || v === null) return '-';
      const n = Number(v);
      return isNaN(n) ? '-' : n.toFixed(decimals);
    };
    const safeStr = (f: Fund, key: keyof Fund) => {
      const v = f[key];
      return v !== undefined && v !== null ? v : '-';
    };
    const entries = (key: string) => Object.fromEntries(compareData.map(f => [f.code, key]));

    return [
      { key: '_group_basic', label: '基本信息', ...entries('_group') },
      { key: 'index', label: '跟踪指数', ...Object.fromEntries(compareData.map(f => [f.code, f.index || '-'])) },
      { key: 'type', label: '基金类型', ...Object.fromEntries(compareData.map(f => [f.code, f.type || '-'])) },
      { key: 'nav', label: '最新净值', ...Object.fromEntries(compareData.map(f => [f.code, f.nav?.toFixed(4) ?? '-'])) },
      { key: 'fundManager', label: '基金经理', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'fundManager')])) },
      { key: 'company', label: '基金公司', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'company')])) },

      { key: '_group_return', label: '收益指标', ...entries('_group') },
      { key: 'return1y', label: '近1年收益', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'return1y')])) },
      { key: 'return6m', label: '近6月收益', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'return6m')])) },
      { key: 'return3m', label: '近3月收益', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'return3m')])) },
      { key: 'return1m', label: '近1月收益', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'return1m')])) },
      { key: 'return1w', label: '近1周收益', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'return1w')])) },

      { key: '_group_risk', label: '风险指标', ...entries('_group') },
      { key: 'volatility', label: '年化波动率(%)', ...Object.fromEntries(compareData.map(f => [f.code, (f as Fund & { riskMetrics?: Record<string, number> }).riskMetrics?.['volatility'] ?? '-'] )) },
      { key: 'maxDrawdown', label: '最大回撤(%)', ...Object.fromEntries(compareData.map(f => [f.code, (f as Fund & { riskMetrics?: Record<string, number> }).riskMetrics?.['maxDrawdown'] ?? '-'] )) },
      { key: 'sharpeRatio', label: '夏普比率', ...Object.fromEntries(compareData.map(f => [f.code, (f as Fund & { riskMetrics?: Record<string, number> }).riskMetrics?.['sharpeRatio'] ?? '-'] )) },
      { key: 'calmarRatio', label: '卡玛比率', ...Object.fromEntries(compareData.map(f => [f.code, (f as Fund & { riskMetrics?: Record<string, number> }).riskMetrics?.['calmarRatio'] ?? '-'] )) },

      { key: '_group_fee', label: '费率详情', ...entries('_group') },
      { key: 'managementFee', label: '管理费率/年', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'managementFee')])) },
      { key: 'custodyFee', label: '托管费率/年', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'custodyFee')])) },
      { key: 'serviceFee', label: '销售服务费/年', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'serviceFee')])) },
      { key: 'totalFee', label: '综合费率/年', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'totalFee')])) },
      { key: 'purchaseFee', label: '申购费率(原)', ...Object.fromEntries(compareData.map(f => [f.code, f.purchaseFee ? `${f.purchaseFee}%` : '-'])) },
      { key: 'purchaseFeeDiscount', label: '申购费率(支付宝1折)', ...Object.fromEntries(compareData.map(f => [f.code, f.purchaseFeeDiscount ? `${f.purchaseFeeDiscount}%` : '-'])) },
      { key: 'redeemFee', label: '赎回费率(>=1年)', ...Object.fromEntries(compareData.map(f => [f.code, f.redeemFee?.find(r => r.period.includes('1-2年') || r.period.includes('1年'))?.rate !== undefined ? `${f.redeemFee.find(r => r.period.includes('1-2年') || r.period.includes('1年'))!.rate}%` : '-'])) },

      { key: '_group_holder', label: '规模与持有人', ...entries('_group') },
      { key: 'scale', label: '基金规模(亿)', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'scale', 1)])) },
      { key: 'share', label: '份额(亿份)', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'share')])) },
      { key: 'shareChange', label: '份额变化(%)', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'shareChange')])) },
      { key: 'institutionHold', label: '机构持有(%)', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'institutionHold')])) },
      { key: 'individualHold', label: '个人持有(%)', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'individualHold')])) },

      { key: '_group_purchase', label: '申购与限额', ...entries('_group') },
      { key: 'purchaseStatus', label: '申购状态', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'purchaseStatus')])) },
      { key: 'dailyLimit', label: '每日限额', ...Object.fromEntries(compareData.map(f => [f.code, f.dailyLimit === 0 ? '暂停' : f.dailyLimit ? `${f.dailyLimit}万` : '-'])) },

      { key: '_group_valuation', label: '估值指标', ...entries('_group') },
      { key: 'pe', label: 'PE(TTM)', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'pe')])) },
      { key: 'pb', label: 'PB', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'pb')])) },
      { key: 'pePercentile', label: 'PE历史分位(%)', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'pePercentile')])) },
      { key: 'pbPercentile', label: 'PB历史分位(%)', ...Object.fromEntries(compareData.map(f => [f.code, safeNum(f, 'pbPercentile')])) },
      { key: 'valuation', label: '估值判断', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'valuation')])) },

      { key: '_group_summary', label: '综合评价', ...entries('_group') },
      { key: 'rating', label: '推荐评级', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'rating')])) },
      { key: 'riskLevel', label: '风险等级', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'riskLevel')])) },
      { key: 'suitableFor', label: '适合人群', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'suitableFor')])) },
      { key: 'recommendation', label: '推荐理由', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'recommendation')])) },
      { key: 'investmentAdvice', label: '投资建议', ...Object.fromEntries(compareData.map(f => [f.code, safeStr(f, 'investmentAdvice')])) },

      { key: '_group_holdings', label: '前十大重仓股', ...entries('_group') },
      ...Array.from({ length: 10 }, (_, i) => ({
        key: `holding_${i}`,
        label: `重仓${i + 1}`,
        ...Object.fromEntries(compareData.map(f => [f.code, f.topHoldings?.[i] ? `${f.topHoldings[i].name} (${f.topHoldings[i].percentage}%)` : '-'])),
      })),
    ];
  }, [compareData]);

  // 对比表格列
  const tableColumns = useMemo(() => [
    {
      title: '指标',
      dataIndex: 'label',
      key: 'label',
      width: 160,
      fixed: 'left' as const,
      render: (text: string, record: Record<string, unknown>) => {
        if (String(record.key).startsWith('_group')) {
          return <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--primary)' }}>{text}</span>;
        }
        return <span style={{ fontWeight: 500 }}>{text}</span>;
      },
    },
    ...compareData.map(fund => ({
      title: <Link to={`/funds/${fund.code}`} style={{ color: 'var(--primary)' }}>{fund.name}<div style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 400 }}>{fund.code}</div></Link>,
      dataIndex: fund.code,
      key: fund.code,
      render: (val: unknown, record: Record<string, unknown>) => {
        if (String(record.key).startsWith('_group')) return null;
        if (val === '-' || val === undefined || val === null) return <span style={{ color: 'var(--text-quaternary)' }}>-</span>;

        if (['return1y', 'return6m', 'return3m', 'return1m', 'return1w'].includes(String(record.key))) {
          const num = Number(val);
          return <span style={{ color: getReturnColor(num), fontWeight: 600 }}>{formatReturn(num)}</span>;
        }

        if (record.key === 'valuation') return getValuationText(String(val));

        if (record.key === 'rating') return <span style={{ color: 'var(--warning)' }}>{'★'.repeat(Number(val) || 0)}</span>;

        if (['managementFee', 'custodyFee', 'serviceFee', 'totalFee'].includes(String(record.key))) {
          const num = Number(val);
          if (isNaN(num)) return String(val);
          const isHigh = record.key === 'totalFee' && num > 0.8;
          return <span style={{ fontWeight: isHigh ? 700 : 500, color: isHigh ? 'var(--danger)' : undefined }}>{num.toFixed(2)}%</span>;
        }

        if (['pePercentile', 'pbPercentile'].includes(String(record.key))) {
          const num = Number(val);
          if (isNaN(num)) return String(val);
          const color = num < 30 ? 'var(--success)' : num > 70 ? 'var(--danger)' : 'var(--primary)';
          return <span style={{ color, fontWeight: 600 }}>{num.toFixed(1)}%</span>;
        }

        if (record.key === 'purchaseStatus') {
          const statusMap: Record<string, { color: string; text: string }> = {
            open: { color: 'green', text: '开放申购' },
            limited: { color: 'orange', text: '限大额' },
            suspended: { color: 'red', text: '暂停申购' },
          };
          const s = statusMap[String(val)] || { color: 'default', text: String(val) };
          return <Tag color={s.color}>{s.text}</Tag>;
        }

        if (record.key === 'riskLevel') {
          const riskMap: Record<string, { color: string; text: string }> = {
            low: { color: 'green', text: '低风险' },
            medium: { color: 'blue', text: '中风险' },
            high: { color: 'red', text: '高风险' },
          };
          const r = riskMap[String(val)] || { color: 'default', text: String(val) };
          return <Tag color={r.color}>{r.text}</Tag>;
        }

        if (record.key === 'shareChange') {
          const num = Number(val);
          if (isNaN(num)) return String(val);
          return <span style={{ color: num > 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>{num > 0 ? '+' : ''}{num}%</span>;
        }

        if (record.key === 'institutionHold') {
          const num = Number(val);
          if (isNaN(num)) return String(val);
          return <span style={{ fontWeight: num >= 10 ? 700 : 400, color: num >= 10 ? 'var(--warning)' : undefined }}>{num}%</span>;
        }

        if (record.key === 'dailyLimit') {
          return <span style={{ fontWeight: 600, color: val === '暂停' ? 'var(--danger)' : isDark ? '#e8e8e8' : '#333' }}>{String(val)}</span>;
        }

        if (['recommendation', 'investmentAdvice'].includes(String(record.key))) {
          const text = String(val);
          return <Tooltip title={text}><span style={{ fontSize: 12 }}>{text.length > 30 ? text.slice(0, 30) + '...' : text}</span></Tooltip>;
        }

        return val;
      },
    })),
  ], [compareData]);

  const renderReturn = (val: number) => (
    <span style={{ color: getReturnColor(val), fontWeight: 600 }}>
      {formatReturn(val)}
    </span>
  );

  const columns = [
    {
      title: '基金代码',
      dataIndex: 'code',
      key: 'code',
      width: 100,
      render: (code: string) => <Link to={`/funds/${code}`} style={{ color: 'var(--primary)' }}>{code}</Link>,
    },
    {
      title: '基金名称',
      dataIndex: 'name',
      key: 'name',
      fixed: isMobile ? 'left' as const : false,
      render: (name: string, record: Fund) => (
        <Space>
          {user && (
            <span
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWatch(record); }}
              style={{ cursor: 'pointer', fontSize: 15 }}
            >
              {watchedCodes.has(record.code)
                ? <StarFilled style={{ color: 'var(--warning)' }} />
                : <StarOutlined style={{ color: isDark ? '#444' : '#d9d9d9' }} />}
            </span>
          )}
          <Link to={`/funds/${record.code}`} style={{ color: 'var(--primary)', fontWeight: 500 }}>{name}</Link>
          {record.isGoldSelected && <Tag color="gold" style={{ fontSize: 11 }}>金选</Tag>}
        </Space>
      ),
    },
    {
      title: '行业',
      dataIndex: 'industry',
      key: 'industry',
      width: 100,
      render: (text: string) => <Tag>{text}</Tag>,
    },
    {
      title: '基金经理',
      dataIndex: 'manager',
      key: 'manager',
      width: 100,
      render: (manager: string) => manager ? (
        <span
          style={{ color: 'var(--color-purple)', cursor: 'pointer', fontWeight: 500 }}
          onClick={(e) => { e.stopPropagation(); setSelectedManager(manager); }}
        >
          {manager}
        </span>
      ) : '-',
    },
    {
      title: '最新净值',
      dataIndex: 'nav',
      key: 'nav',
      width: 100,
      render: (nav: number) => nav?.toFixed(4) || '-',
    },
    {
      title: '近1年',
      dataIndex: 'return1y',
      key: 'return1y',
      width: 100,
      sorter: (a: Fund, b: Fund) => a.return1y - b.return1y,
      render: renderReturn,
    },
    {
      title: '近6月',
      dataIndex: 'return6m',
      key: 'return6m',
      width: 100,
      sorter: (a: Fund, b: Fund) => a.return6m - b.return6m,
      render: renderReturn,
    },
    {
      title: '近3月',
      dataIndex: 'return3m',
      key: 'return3m',
      width: 100,
      sorter: (a: Fund, b: Fund) => a.return3m - b.return3m,
      render: renderReturn,
    },
    {
      title: '近1月',
      dataIndex: 'return1m',
      key: 'return1m',
      width: 100,
      sorter: (a: Fund, b: Fund) => a.return1m - b.return1m,
      defaultSortOrder: 'descend' as const,
      render: renderReturn,
    },
    {
      title: '综合费率',
      dataIndex: 'totalFee',
      key: 'totalFee',
      width: 90,
      sorter: (a: Fund, b: Fund) => (a.totalFee || 0) - (b.totalFee || 0),
      render: (val: number) => {
        if (!val || val === 0) return <span style={{ color: 'var(--text-quaternary)' }}>-</span>;
        const isHigh = val > 1.5;
        return <span style={{ fontWeight: isHigh ? 700 : 500, color: isHigh ? 'var(--danger)' : undefined }}>{val.toFixed(2)}%</span>;
      },
    },
    {
      title: '持有人结构',
      key: 'holderStructure',
      width: 130,
      sorter: (a: Fund, b: Fund) => (a.institutionHold || 0) - (b.institutionHold || 0),
      render: (_: unknown, record: Fund) => {
        if (record.institutionHold == null && record.individualHold == null) return <span style={{ color: 'var(--text-quaternary)' }}>-</span>;
        const inst = record.institutionHold ?? 0;
        const indiv = record.individualHold ?? 0;
        return (
          <Tooltip title={`机构: ${inst}% | 个人: ${indiv}%`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}>
              <div style={{ flex: 1, height: 8, background: 'var(--border-color-light)', borderRadius: 4, overflow: 'hidden', display: 'flex' }}>
                <div style={{ width: `${inst}%`, background: 'var(--primary)', borderRadius: '4px 0 0 4px' }} />
                <div style={{ width: `${indiv}%`, background: 'var(--primary-border)' }} />
              </div>
              <span style={{ color: inst >= 20 ? 'var(--primary)' : 'var(--color-text-muted)', fontWeight: inst >= 20 ? 600 : 400, whiteSpace: 'nowrap' }}>{inst}%</span>
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: '评级',
      dataIndex: 'rating',
      key: 'rating',
      width: 70,
      sorter: (a: Fund, b: Fund) => (a.rating || 0) - (b.rating || 0),
      render: (val: number) => {
        if (!val || val <= 0) return <span style={{ color: 'var(--text-quaternary)' }}>-</span>;
        return <span style={{ color: 'var(--warning)', fontSize: 13 }}>{'★'.repeat(Math.min(val, 5))}</span>;
      },
    },
    {
      title: '规模(亿)',
      dataIndex: 'scale',
      key: 'scale',
      width: 100,
      sorter: (a: Fund, b: Fund) => a.scale - b.scale,
      render: (val: number) => val?.toFixed(2) || '-',
    },
    ...(goldOnly ? [
      {
        title: '估值',
        dataIndex: 'valuation',
        key: 'valuation',
        width: 80,
        render: (val: string) => {
          if (!val) return <span style={{ color: 'var(--text-quaternary)' }}>-</span>;
          const color = val.includes('低') ? 'var(--success)' : val.includes('高') ? 'var(--danger)' : 'var(--primary)';
          return <span style={{ color, fontWeight: 600, fontSize: 12 }}>{String(val)}</span>;
        },
      },
      {
        title: '趋势',
        dataIndex: 'trend',
        key: 'trend',
        width: 90,
        render: (val: string) => {
          if (!val) return <span style={{ color: 'var(--text-quaternary)' }}>-</span>;
          const color = val.includes('上涨') ? 'var(--success)' : val.includes('反弹') ? 'var(--primary)' : val.includes('跌') ? 'var(--danger)' : isDark ? '#a0a0a0' : '#666';
          return <span style={{ color, fontSize: 12 }}>{String(val)}</span>;
        },
      },
      {
        title: '投资逻辑',
        dataIndex: 'logic',
        key: 'logic',
        width: 180,
        render: (val: string, record: Fund) => {
          const text = val || record.index || '-';
          return (
            <Tooltip title={text}>
              <span style={{ fontSize: 11, color: isDark ? '#a0a0a0' : '#666' }}>
                {text.length > 18 ? text.slice(0, 18) + '...' : text}
              </span>
            </Tooltip>
          );
        },
      },
    ] : []),
    {
      title: '操作',
      key: 'action',
      width: 80,
      render: (_: unknown, record: Fund) => (
        <Link to={`/funds/${record.code}`}>
          <Button type="link" size="small">详情</Button>
        </Link>
      ),
    },
  ];

  // 手机端精简列：只留核心列，去掉固定/宽高，让表格自适应一屏不横滚
  const displayColumns = useMemo(() => {
    if (!isMobile) return columns;
    const keyToWidth: Record<string, number> = {
      code: 78, industry: 78, nav: 80,
      return1y: 82, return6m: 82, totalFee: 72, action: 64,
    };
    const allowed = new Set(['code', 'name', 'industry', 'nav', 'return1y', 'return6m', 'totalFee', 'action']);
    return columns
      .filter(c => c.key && allowed.has(c.key))
      .map(c => {
        const w = keyToWidth[c.key as string];
        return w ? { ...c, width: w, fixed: false as const } : { ...c, fixed: false as const };
      });
  }, [isMobile, columns]);

  return (
    <div>
      <h1 style={{ marginBottom: 24, fontSize: 24, fontWeight: 600 }}>基金列表</h1>

      <Card style={{ marginBottom: 16 }}>
        <Space size={16} wrap>
          <Input.Search
            placeholder="搜索基金名称、代码或基金经理..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={(v) => saveSearchHistory(v)}
            style={{ width: isMobile ? '100%' : 300 }}
            allowClear
            prefix={<SearchOutlined />}
          />
          {searchHistory.length > 0 && !search && (
            <div style={{ width: '100%', marginTop: 8 }}>
              <span style={{ fontSize: 12, color: 'var(--text-tertiary)', marginRight: 8 }}>最近搜索:</span>
              {searchHistory.map((kw) => (
                <Tag
                  key={kw}
                  style={{ cursor: 'pointer', marginBottom: 4 }}
                  onClick={() => { setSearch(kw); saveSearchHistory(kw); }}
                >
                  {kw}
                </Tag>
              ))}
              <Tag
                style={{ cursor: 'pointer', marginBottom: 4, color: 'var(--text-tertiary)' }}
                onClick={() => { setSearchHistory([]); localStorage.removeItem('fund_search_history'); }}
              >
                清除
              </Tag>
            </div>
          )}
          <Select
            value={industry}
            onChange={setIndustry}
            style={{ width: isMobile ? 120 : 160 }}
            options={industries.map((ind) => ({ label: ind, value: ind }))}
          />
          <Select
            value={selectedManager || undefined}
            onChange={(v) => setSelectedManager(v || '')}
            style={{ width: 180 }}
            placeholder="按基金经理筛选"
            allowClear
            options={managers.map((m) => ({ label: `${m.name} (${m.fundCount}只)`, value: m.name }))}
          />
          <Button
            type={showStarManagers ? 'primary' : 'default'}
            style={showStarManagers ? { background: 'var(--color-purple)', borderColor: 'var(--color-purple)' } : {}}
            onClick={() => setShowStarManagers(!showStarManagers)}
          >
            {showStarManagers ? '★ 明星经理' : '☆ 明星经理'}
          </Button>
          <Button
            type={goldOnly ? 'primary' : 'default'}
            style={goldOnly ? { background: 'var(--warning)', borderColor: 'var(--warning)' } : {}}
            onClick={() => setGoldOnly(!goldOnly)}
          >
            {goldOnly ? '★ 仅看金选' : '☆ 金选基金'}
          </Button>
          {user && (
            <Button
              type={watchlistOnly ? 'primary' : 'default'}
              style={watchlistOnly ? { background: 'var(--warning)', borderColor: 'var(--warning)' } : {}}
              onClick={() => setWatchlistOnly(!watchlistOnly)}
            >
              {watchlistOnly ? '★ 仅看自选' : '☆ 自选基金'}
            </Button>
          )}
          <Button
            type={showGoldStats ? 'primary' : 'default'}
            style={showGoldStats ? { background: 'var(--warning)', borderColor: 'var(--warning)' } : {}}
            onClick={() => setShowGoldStats(!showGoldStats)}
          >
            金选统计
          </Button>
          <Button
            type={showFilters ? 'primary' : 'default'}
            onClick={() => setShowFilters(!showFilters)}
          >
            多因子筛选
          </Button>
          <Button
            type={showHS300 ? 'primary' : 'default'}
            icon={<LineChartOutlined />}
            onClick={() => setShowHS300(!showHS300)}
          >
            沪深300分析
          </Button>
          <Tooltip title="从支付宝抓取金选基金数据（经理、净值、收益率）">
            <Button
              icon={<SyncOutlined spin={fetchingGold} />}
              onClick={handleFetchGoldFunds}
              loading={fetchingGold}
              style={{ background: 'var(--warning)', borderColor: 'var(--warning)', color: 'white' }}
            >
              金选数据
            </Button>
          </Tooltip>
          <Tooltip title="从支付宝获取易方达基金的经理、净值等数据">
            <Button
              icon={<SyncOutlined spin={fetchingYfd} />}
              onClick={handleFetchYiFangDa}
              loading={fetchingYfd}
            >
              易方达数据
            </Button>
          </Tooltip>
          {(selectedManager || filterReturn1y || filterScaleMin || filterScaleMax || filterFeeMax) && (
            <Button
              type="link"
              size="small"
              onClick={() => { setSelectedManager(''); setFilterReturn1y(''); setFilterScaleMin(''); setFilterScaleMax(''); setFilterFeeMax(''); }}
            >
              清除筛选
            </Button>
          )}
          {selectedCodes.length >= 2 && !showCompare && (
            <Button type="primary" icon={<SwapOutlined />} onClick={startCompare}>
              开始对比 ({selectedCodes.length}只)
            </Button>
          )}
          {selectedCodes.length > 0 && selectedCodes.length < 2 && (
            <span style={{ color: 'var(--color-text-muted)', fontSize: 13 }}>请至少选择2只基金进行对比</span>
          )}
        </Space>
      </Card>

      {/* 明星基金经理展示 */}
      {showStarManagers && starManagers.length > 0 && (
        <Card
          title={<span style={{ fontWeight: 600 }}>明星基金经理</span>}
          extra={<span style={{ fontSize: 12, color: isDark ? '#6b6b6b' : '#8c8c8c' }}>点击经理筛选其管理的基金</span>}
          style={{ marginBottom: 16 }}
        >
          <Row gutter={[16, 16]}>
            {starManagers.map((mgr) => (
              <Col xs={24} sm={12} md={8} lg={6} key={mgr.name}>
                <Card
                  size="small"
                  hoverable
                  style={{
                    border: selectedManager === mgr.name ? '2px solid #722ed1' : `1px solid ${isDark ? '#262626' : '#f0f0f0'}`,
                    borderRadius: 12,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                  }}
                  onClick={() => setSelectedManager(selectedManager === mgr.name ? '' : mgr.name)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 8 }}>
                    <div style={{
                      width: 40, height: 40, borderRadius: '50%',
                      background: 'linear-gradient(135deg, #722ed1 0%, #9254de 100%)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      color: 'white', fontWeight: 700, fontSize: 16, marginRight: 12,
                    }}>
                      {mgr.name.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15 }}>{mgr.name}</div>
                      <div style={{ fontSize: 12, color: isDark ? '#6b6b6b' : '#8c8c8c' }}>{mgr.company}</div>
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666', marginBottom: 4 }}>
                    <strong>职位：</strong>{mgr.title}
                  </div>
                  <div style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666', marginBottom: 4 }}>
                    <strong>经验：</strong>{mgr.experience} | <strong>擅长：</strong>{mgr.specialty}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)', marginBottom: 8, lineHeight: 1.5 }}>
                    {mgr.bio}
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {mgr.tags.map((tag) => (
                      <Tag key={tag} color="purple" style={{ fontSize: 11 }}>{tag}</Tag>
                    ))}
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      {/* 金选基金统计 */}
      {showGoldStats && goldStats && (
        <Card
          title={
            <Space>
              <span style={{ fontSize: 18, color: 'var(--warning)' }}>★</span>
              <span style={{ fontWeight: 600 }}>金选基金统计概览</span>
            </Space>
          }
          extra={<span style={{ fontSize: 12, color: isDark ? '#6b6b6b' : '#8c8c8c' }}>来自支付宝精选基金池</span>}
          style={{ marginBottom: 16, border: '1px solid var(--warning)' }}
        >
          <Row gutter={[16, 16]}>
            <Col xs={12} sm={6}>
              <div style={{ textAlign: 'center', padding: 16, background: isDark ? '#2b2111' : '#fffbe6', borderRadius: 8 }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#faad14' }}>{goldStats.total}</div>
                <div style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666' }}>金选基金总数</div>
              </div>
            </Col>
            <Col xs={12} sm={6}>
              <div style={{ textAlign: 'center', padding: 16, background: isDark ? '#162312' : '#f6ffed', borderRadius: 8 }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#52c41a' }}>{goldStats.returns?.avg1y || '-'}%</div>
                <div style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666' }}>平均近1年收益</div>
              </div>
            </Col>
            <Col xs={12} sm={6}>
              <div style={{ textAlign: 'center', padding: 16, background: isDark ? '#111a2c' : '#e6f4ff', borderRadius: 8 }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#1677ff' }}>{goldStats.fees?.avg ? goldStats.fees.avg : '-'}%</div>
                <div style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666' }}>平均综合费率</div>
              </div>
            </Col>
            <Col xs={12} sm={6}>
              <div style={{ textAlign: 'center', padding: 16, background: isDark ? '#2c1618' : '#fff2f0', borderRadius: 8 }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#ff4d4f' }}>{goldStats.scale?.total || '-'}亿</div>
                <div style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666' }}>总规模</div>
              </div>
            </Col>
          </Row>
          {goldStats.categories && goldStats.categories.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 13 }}>分类分布</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {goldStats.categories.slice(0, 10).map((cat) => (
                  <Tag key={cat.name} color="gold">
                    {cat.name}: {cat.count}只
                  </Tag>
                ))}
              </div>
            </div>
          )}
          {goldStats.analysis && (goldStats.analysis.valuation?.length > 0 || goldStats.analysis.suggestion?.length > 0) && (
            <div style={{ marginTop: 16, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
              {goldStats.analysis.valuation?.length > 0 && (
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 13 }}>估值分布</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {goldStats.analysis.valuation.map((v) => (
                      <Tag key={v.name} color={v.name.includes('低') ? 'green' : v.name.includes('高') ? 'red' : 'blue'}>
                        {v.name}: {v.count}只
                      </Tag>
                    ))}
                  </div>
                </div>
              )}
              {goldStats.analysis.suggestion?.length > 0 && (
                <div style={{ flex: 1, minWidth: 200 }}>
                  <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 13 }}>建议分布</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {goldStats.analysis.suggestion.map((s) => (
                      <Tag key={s.name} color={s.name.includes('优先') ? 'green' : s.name.includes('观望') ? 'red' : 'blue'}>
                        {s.name}: {s.count}只
                      </Tag>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* 沪深300分析面板 */}
      <HS300AnalysisPanel visible={showHS300} isDark={isDark} />

      <Card>
        {showFilters && (
          <div style={{ marginBottom: 16, padding: '12px 16px', background: isDark ? '#1f1f1f' : '#f5f5f5', borderRadius: 8, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
            <span style={{ fontWeight: 600, fontSize: 13, color: isDark ? '#e8e8e8' : '#333' }}>筛选条件：</span>
            <div>
              <span style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666', marginRight: 4 }}>近1年收益 ≥</span>
              <Input
                size="small"
                style={{ width: 80 }}
                placeholder="如 20"
                value={filterReturn1y}
                onChange={e => setFilterReturn1y(e.target.value)}
                suffix="%"
              />
            </div>
            <div>
              <span style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666', marginRight: 4 }}>规模</span>
              <Input
                size="small"
                style={{ width: 70 }}
                placeholder="最小"
                value={filterScaleMin}
                onChange={e => setFilterScaleMin(e.target.value)}
              />
              <span style={{ margin: '0 4px', color: 'var(--color-text-muted)' }}>-</span>
              <Input
                size="small"
                style={{ width: 70 }}
                placeholder="最大"
                value={filterScaleMax}
                onChange={e => setFilterScaleMax(e.target.value)}
                suffix="亿"
              />
            </div>
            <div>
              <span style={{ fontSize: 12, color: isDark ? '#a0a0a0' : '#666', marginRight: 4 }}>综合费率 ≤</span>
              <Input
                size="small"
                style={{ width: 80 }}
                placeholder="如 0.6"
                value={filterFeeMax}
                onChange={e => setFilterFeeMax(e.target.value)}
                suffix="%"
              />
            </div>
            <span style={{ fontSize: 12, color: isDark ? '#6b6b6b' : '#8c8c8c' }}>
              筛选结果 <strong style={{ color: 'var(--primary)' }}>{filteredFunds.length}</strong> 只
            </span>
          </div>
        )}
        {goldOnly && !showFilters && (
          <div style={{ marginBottom: 12, fontSize: 13, color: isDark ? '#a0a0a0' : '#666' }}>
            ★ 金选基金 <span style={{ fontWeight: 600, color: 'var(--warning)' }}>{funds.filter(f => f.isGoldSelected).length}</span> 只
            （共 {funds.length} 只基金）
          </div>
        )}
        {watchlistOnly && !showFilters && (
          <div style={{ marginBottom: 12, fontSize: 13, color: isDark ? '#a0a0a0' : '#666' }}>
            ★ 自选基金 <span style={{ fontWeight: 600, color: 'var(--warning)' }}>{funds.filter(f => watchedCodes.has(f.code)).length}</span> 只
            （共 {funds.length} 只基金）
          </div>
        )}
        <Table
          columns={displayColumns}
          dataSource={filteredFunds}
          rowKey="code"
          loading={loading}
          size={isMobile ? 'small' : 'middle'}
          scroll={{ x: isMobile ? 620 : 1000 }}
          rowSelection={{
            selectedRowKeys: selectedCodes,
            onChange: (keys) => setSelectedCodes(keys as string[]),
            getCheckboxProps: (record: Fund) => ({
              disabled: !selectedCodes.includes(record.code) && selectedCodes.length >= 5,
            }),
          }}
          pagination={{ defaultPageSize: 30, showSizeChanger: true, pageSizeOptions: ['10', '20', '30', '50', '100'], showTotal: (total) => `共 ${total} 只基金` }}
        />
      </Card>

      {/* 对比区域 */}
      {showCompare && (
        <div style={{ marginTop: 24 }}>
          <Card
            title={
              <Space>
                <SwapOutlined style={{ color: 'var(--primary)' }} />
                <span style={{ fontWeight: 600, fontSize: 16 }}>基金对比</span>
              </Space>
            }
            extra={
              <Button
                type="text"
                icon={<CloseCircleOutlined />}
                onClick={() => { setShowCompare(false); setSelectedCodes([]); setPremiumData(null); }}
              >
                关闭对比
              </Button>
            }
            style={{ marginBottom: 16 }}
          >
            <Space wrap>
              <AutoComplete
                value={compareSearchCode}
                onChange={handleCompareSearchChange}
                options={compareSearchOptions}
                onSelect={(value) => {
                  setCompareSearchCode('');
                  addFundToCompare(value);
                }}
                style={{ width: isMobile ? '100%' : 400 }}
                placeholder="输入基金代码或名称搜索添加..."
                allowClear
              />
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={() => addFundToCompare()}
                disabled={!compareSearchCode.trim() || selectedCodes.length >= 5}
              >
                添加
              </Button>
            </Space>
            <div style={{ marginTop: 12 }}>
              <span style={{ color: isDark ? '#a0a0a0' : '#666', fontSize: 13 }}>已添加 {selectedCodes.length}/5 只基金</span>
              {selectedCodes.length > 0 && (
                <Space size={8} wrap style={{ marginTop: 8 }}>
                  {selectedCodes.map((code) => {
                    const fund = allFunds.find(f => f.code === code);
                    return (
                      <Tag
                        key={code}
                        closable
                        onClose={() => removeFundFromCompare(code)}
                        color="blue"
                      >
                        {fund ? `${fund.name}(${code})` : code}
                      </Tag>
                    );
                  })}
                </Space>
              )}
            </div>
          </Card>

          {compareError && (
            <Alert type="error" message={compareError} style={{ marginBottom: 16 }} closable onClose={() => setCompareError(null)} />
          )}

          {compareLoading ? (
            <div style={{ textAlign: 'center', padding: 60 }}><Spin size="large" /></div>
          ) : compareData.length === 0 ? (
            <Card style={{ textAlign: 'center', padding: 40, color: 'var(--color-text-muted)' }}>
              <p style={{ fontSize: 16 }}>请添加基金开始对比</p>
              <p style={{ marginTop: 8, fontSize: 13 }}>支持同时对比最多5只基金</p>
            </Card>
          ) : (
            <>
              {compareChartOption && (
                <Card title="收益对比" style={{ marginBottom: 16 }}>
                  <ReactECharts theme={getEchartsTheme(isDark)} option={compareChartOption} style={{ height: 300 }} opts={{ renderer: 'svg' }} />
                </Card>
              )}

              {navChartOption && (
                <Card
                  title="净值走势对比（近6月）"
                  style={{ marginBottom: 16 }}
                  extra={navHistoryLoading ? <Spin size="small" /> : null}
                >
                  <ReactECharts theme={getEchartsTheme(isDark)} option={navChartOption} style={{ height: 350 }} opts={{ renderer: 'svg' }} />
                  <div style={{ textAlign: 'center', fontSize: 12, color: isDark ? '#6b6b6b' : '#8c8c8c' }}>
                    起点归一化为0%，展示各基金相对收益走势
                  </div>
                </Card>
              )}

              <Card title="对比详情" style={{ marginBottom: 16 }}>
                <div className="compare-table-scroll">
                  <Table
                    dataSource={tableData}
                    columns={tableColumns}
                    pagination={false}
                    size="small"
                    rowKey="key"
                    rowClassName={(record) => record.key.startsWith('_group') ? 'compare-group-row' : ''}
                  />
                </div>

                {compareData.length >= 2 && (() => {
                  const validFunds = compareData.filter(f => f.return1y !== undefined && f.return1y !== null);
                  if (validFunds.length < 2) return null;
                  const bestReturn = validFunds.reduce((best, f) => f.return1y > best.return1y ? f : best);
                  const validFeeFunds = compareData.filter(f => f.totalFee !== undefined && f.totalFee !== null);
                  const bestFee = validFeeFunds.length > 0
                    ? validFeeFunds.reduce((best, f) => (f.totalFee || 999) < (best.totalFee || 999) ? f : best)
                    : null;
                  return (
                    <Alert
                      type="success"
                      message="对比结论"
                      description={
                        <span>
                          收益最高：<strong>{bestReturn.name}</strong>（近1年 {bestReturn.return1y?.toFixed(2)}%）
                          {bestFee && bestReturn.code !== bestFee.code && (
                            <>，费率最低：<strong>{bestFee.name}</strong>（{bestFee.totalFee?.toFixed(2)}%/年）</>
                          )}
                        </span>
                      }
                      style={{ marginTop: 16 }}
                      showIcon
                    />
                  );
                })()}
              </Card>

              {/* 深度分析按钮 */}
              <div style={{ textAlign: 'center', margin: '16px 0' }}>
                <Button type="primary" loading={premiumLoading} onClick={handlePremium}
                  disabled={selectedCodes.length < 2}>
                  深度分析（会员）
                </Button>
              </div>

              {/* 深度分析结果 */}
              {premiumData && (
                <>
                  <Card title="风险指标" style={{ marginBottom: 16 }}>
                    <Table
                      dataSource={premiumData.results as PremiumRiskRow[]}
                      rowKey="code"
                      size="small"
                      pagination={false}
                      columns={[
                        { title: '基金', dataIndex: 'name' },
                        { title: '年化波动率', render: (_: unknown, r: PremiumRiskRow) => `${r.riskMetrics?.volatility ?? '-'}%` },
                        { title: '最大回撤', render: (_: unknown, r: PremiumRiskRow) => <span style={{ color: 'var(--danger)' }}>{r.riskMetrics?.maxDrawdown ?? '-'}%</span> },
                        { title: '夏普比率', render: (_: unknown, r: PremiumRiskRow) => <span style={{ color: (r.riskMetrics?.sharpeRatio ?? 0) > 0 ? 'var(--success)' : 'var(--danger)' }}>{r.riskMetrics?.sharpeRatio ?? '-'}</span> },
                        { title: '卡玛比率', render: (_: unknown, r: PremiumRiskRow) => r.riskMetrics?.calmarRatio ?? '-' },
                        { title: '3年持有成本', render: (_: unknown, r: PremiumRiskRow) => `${r.feeComparison?.cost3y ?? '-'}%` },
                      ]}
                    />
                  </Card>
                  <Card title="投资建议" style={{ marginBottom: 16 }}>
                    <Space direction="vertical" style={{ width: '100%' }}>
                      <div><Tag color="blue">短期</Tag> {premiumData.recommendation.shortTerm}</div>
                      <div><Tag color="green">中期</Tag> {premiumData.recommendation.mediumTerm}</div>
                      <div><Tag color="purple">长期</Tag> {premiumData.recommendation.longTerm}</div>
                      <div><Tag color="orange">低费率</Tag> {premiumData.recommendation.lowestFee}</div>
                    </Space>
                  </Card>
                </>
              )}
            </>
          )}

          <Card title="热门对比组合">
            <Row gutter={16}>
              {[
                { label: 'AI + 半导体 + 光伏', codes: ['012734', '008887', '011102'] },
                { label: '纳斯达克 + 沪深300 + 新能源', codes: ['040046', '110020', '012831'] },
                { label: '医药 + 消费 + AI', codes: ['012634', '000248', '012734'] },
                { label: '煤炭三巨头对比', codes: ['008279', '161724', '161032'] },
              ].map((combo) => (
                <Col xs={24} sm={8} key={combo.label}>
                  <Button block onClick={() => setSelectedCodes(combo.codes)} style={{ marginBottom: 8 }}>
                    {combo.label}
                  </Button>
                </Col>
              ))}
            </Row>
          </Card>
        </div>
      )}
    </div>
  );
}
