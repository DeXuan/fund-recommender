#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""cmb_metrics 口径回归测试

运行：python3 -m unittest discover -s scripts/test -p 'test_*.py'
（或 npm run test:python）

这些用例锁定了与招行 App 对齐的年化口径（简单年化、7 天护栏、
回看取点、今年以来回退成立以来）。改动 cmb_metrics.py 必须先过这里。
"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from cmb_metrics import (  # noqa: E402
    annualize_return,
    calc_period_return,
    compute_annualized,
    find_nav_near_date,
)


class TestAnnualizeReturn(unittest.TestCase):
    def test_simple_annualization_matches_cmb_convention(self):
        # 30 天涨 0.4862% → 年化 5.92%（对齐 App 上 113354A 的展示值）
        self.assertAlmostEqual(annualize_return(0.4862, 30), 5.9157, places=3)
        # 复利年化会是 6.08，与 App 不符 —— 这里断言简单口径
        compound = ((1 + 0.4862 / 100) ** (365 / 30) - 1) * 100
        self.assertGreater(compound, 6.0)
        self.assertLess(annualize_return(0.4862, 30), compound)

    def test_full_year_is_identity(self):
        self.assertAlmostEqual(annualize_return(2.5, 365), 2.5, places=2)

    def test_short_window_guard(self):
        self.assertIsNone(annualize_return(1.0, 6))
        self.assertIsNone(annualize_return(1.0, None))
        self.assertIsNone(annualize_return(None, 30))

    def test_clamp(self):
        self.assertEqual(annualize_return(500, 7), 9999)
        self.assertEqual(annualize_return(-500, 7), -9999)


class TestFindNavNearDate(unittest.TestCase):
    def setUp(self):
        self.history = [
            {'nav': 1.0, 'date': '2026-01-02'},
            {'nav': 1.01, 'date': '2026-03-05'},
            {'nav': 1.02, 'date': '2026-06-10'},
        ]

    def test_picks_last_not_after_target(self):
        self.assertEqual(find_nav_near_date(self.history, '2026-05-01'), self.history[1])
        self.assertEqual(find_nav_near_date(self.history, '2026-06-10'), self.history[2])

    def test_none_when_all_later(self):
        self.assertIsNone(find_nav_near_date(self.history, '2025-12-31'))


class TestCalcPeriodReturn(unittest.TestCase):
    def test_basic(self):
        self.assertAlmostEqual(calc_period_return(1.02, 1.00), 2.0, places=4)

    def test_invalid_inputs(self):
        self.assertIsNone(calc_period_return(1.0, 0))
        self.assertIsNone(calc_period_return(None, 1.0))
        self.assertIsNone(calc_period_return(1.0, None))


class TestComputeAnnualized(unittest.TestCase):
    def test_requires_at_least_two_points(self):
        self.assertIsNone(compute_annualized([]))
        self.assertIsNone(compute_annualized([{'nav': 1.0, 'date': '2026-12-01'}]))

    def test_lookback_and_ytd_and_since(self):
        history = [
            {'nav': 1.0000, 'date': '2025-06-01'},
            {'nav': 1.0100, 'date': '2025-11-01'},
            {'nav': 1.0450, 'date': '2026-11-01'},
            {'nav': 1.0500, 'date': '2026-12-01'},
        ]
        out = compute_annualized(history)
        # 近1月：11-01 → 12-01，涨 0.4785%，简单年化 ×365/30
        self.assertAlmostEqual(out['1m'], 5.8216, places=2)
        # 今年以来：回看 2026-01-01 前最后一条 = 2025-11-01
        self.assertAlmostEqual(out['ytd'], round(3.9604 * 365 / 395, 4), places=2)
        # 成立以来：从 2025-06-01 起
        self.assertAlmostEqual(out['since'], round(5.0 * 365 / 548, 4), places=2)
        # 近6月：目标 2026-06-04，之前最后一条 = 2025-11-01（1.01），与今年以来同源
        self.assertAlmostEqual(out['6m'], round((1.05 - 1.01) / 1.01 * 100 * 365 / 395, 4), places=2)
        # 近3月：目标 2026-09-02，之前最后一条同样是 2025-11-01
        self.assertAlmostEqual(out['3m'], out['6m'], places=4)

    def test_ytd_falls_back_to_inception_for_new_products(self):
        history = [
            {'nav': 1.0000, 'date': '2026-05-01'},
            {'nav': 1.0200, 'date': '2026-12-01'},
        ]
        out = compute_annualized(history)
        # 当年成立：没有年初净值，今年以来 = 成立以来
        self.assertEqual(out['ytd'], out['since'])
        self.assertAlmostEqual(out['since'], round(2.0 * 365 / 214, 4), places=2)


if __name__ == '__main__':
    unittest.main()