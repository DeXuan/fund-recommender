// 中国A股习惯：涨红跌绿
export function getReturnColor(value: number): string {
  if (value > 0) return '#ff4d4f';
  if (value < 0) return '#52c41a';
  return '#666';
}

export function formatReturn(value: number): string {
  if (value === undefined || value === null) return '-';
  const sign = value >= 0 ? '+' : '';
  return `${sign}${value.toFixed(2)}%`;
}

export function getReturnClass(value: number): string {
  if (value > 0) return 'rise';
  if (value < 0) return 'fall';
  return '';
}

export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('zh-CN', { style: 'currency', currency: 'CNY' }).format(value);
}

export function getValuationText(valuation: string): string {
  const map: Record<string, string> = {
    very_low: '极低',
    low: '低估',
    reasonable: '合理',
    high: '偏高',
    very_high: '极高',
  };
  return map[valuation] || valuation;
}

export function getValuationColor(valuation: string | null | undefined): string {
  if (!valuation) return '#1677ff';
  if (valuation === 'very_low' || valuation === 'low' || valuation.includes('低')) return '#52c41a';
  if (valuation === 'high' || valuation === 'very_high' || valuation.includes('高')) return '#ff4d4f';
  return '#1677ff';
}

// 通用收益率着色样式（用于行内 span）
export function getReturnStyle(value: number): { color: string } {
  return { color: getReturnColor(value) };
}

/**
 * 星级显示文本（满分 5）
 *
 * 直接用 '★'.repeat(rating) 时，rating 为 undefined/0/超过 5 会让
 * '☆'.repeat(5 - rating) 收到负数并抛 RangeError，整页被 ErrorBoundary 接管
 * （行业分析页曾因此白屏）。统一在此钳制。
 */
export function formatRatingStars(rating: number | null | undefined, max = 5): string {
  const score = Math.max(0, Math.min(max, Math.round(Number(rating) || 0)));
  return '★'.repeat(score) + '☆'.repeat(max - score);
}

/**
 * 招行理财可购额度格式化
 *
 * 数据来源为产品申购上限（接口 defPurUuq，单位元）；≥100 亿视为不限。
 */
export function formatBuyQuota(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  if (value >= 1e10) return '不限';
  const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
  if (value >= 1e8) return `${fmt(value / 1e8)}亿`;
  return `${fmt(value / 1e4)}万`;
}
