#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""招行理财收益计算纯函数

被 update-cmb-nav-session.py 使用，由 scripts/test/test_cmb_metrics.py 锁定口径。
修改这里的口径前，务必先跑测试并对照招行 App 展示值。
"""

from datetime import datetime, timedelta


def find_nav_near_date(history, target_date):
    """取最接近且不晚于目标日期的净值记录（history 需按日期升序）"""
    best = None
    for item in history:
        if item['date'] <= target_date:
            best = item
    return best


def calc_period_return(current_nav, start_nav):
    """区间涨跌幅 (%): (当前 - 起始) / 起始 × 100"""
    if not start_nav or not current_nav or start_nav <= 0:
        return None
    return round((current_nav - start_nav) / start_nav * 100, 4)


def annualize_return(period_return, days):
    """区间涨跌幅 → 年化收益率：简单年化 r × 365 / 天数

    用招行 App 近1月/近3月展示值反推验证：简单年化 MAE 0.005pp、
    复利年化 MAE 0.021pp，故固定采用简单年化。
    区间不足 7 天时年化会把一天波动放大成极端值，返回 None。
    """
    if period_return is None or not days or days < 7:
        return None
    value = period_return * 365.0 / days
    return round(max(min(value, 9999), -9999), 4)


def _days_between(later, earlier):
    return (datetime.strptime(later, '%Y-%m-%d') - datetime.strptime(earlier, '%Y-%m-%d')).days


def compute_annualized(history):
    """按最新净值日回看，计算近1月/近3月/近6月/今年以来/成立以来年化 (%)

    history: [{'nav': float, 'date': 'YYYY-MM-DD'}, ...] 按日期升序。
    今年以来：取 1 月 1 日前最后一条净值；产品当年才成立时回退首条净值
    （行业惯例：今年以来 = 成立以来）。
    """
    if not history or len(history) < 2:
        return None

    latest = history[-1]
    current_nav = latest['nav']
    current_date = datetime.strptime(latest['date'], '%Y-%m-%d')

    out = {}
    for label, lookback in (('1m', 30), ('3m', 90), ('6m', 180)):
        target = (current_date - timedelta(days=lookback)).strftime('%Y-%m-%d')
        start = find_nav_near_date(history, target)
        out[label] = annualize_return(
            calc_period_return(current_nav, start['nav'] if start else None),
            _days_between(latest['date'], start['date']) if start else None,
        )

    first = history[0]
    ytd = find_nav_near_date(history, f"{current_date.year}-01-01") or first
    out['ytd'] = annualize_return(
        calc_period_return(current_nav, ytd['nav']),
        _days_between(latest['date'], ytd['date']),
    )
    out['since'] = annualize_return(
        calc_period_return(current_nav, first['nav']),
        _days_between(latest['date'], first['date']),
    )
    return out