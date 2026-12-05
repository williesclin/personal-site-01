import importlib.util
import unittest
from datetime import date
from pathlib import Path
from unittest.mock import patch

path = Path(__file__).resolve().parents[1] / 'scripts' / 'sync-market-context.py'
spec = importlib.util.spec_from_file_location('market_context', path)
market_context = importlib.util.module_from_spec(spec)
spec.loader.exec_module(market_context)


def source_table(*rows):
    return '<table>' + ''.join(f'<tr><td>{day}</td><td>{value}</td></tr>' for day, value in rows) + '</table>'


class H10HistoryTest(unittest.TestCase):
    def test_explicit_year_future_and_no_data(self):
        table = source_table(('30-DEC-26', '32.45'), ('31-DEC-26', 'ND'),
                             ('4-JAN-27', '32.63'), ('5-JAN-2027', '32.67'),
                             ('6-JAN-27', '0'), ('8-JAN-27', '32.71'))
        with patch.object(market_context, 'NOW', '2027-01-07T00:00:00Z'):
            self.assertEqual(market_context.h10_series(table), {
                date(2026, 12, 30): 32.45,
                date(2027, 1, 4): 32.63,
                date(2027, 1, 5): 32.67,
            })

    def test_date_union_keeps_partial_rows_and_bounds_history(self):
        rates = {
            'usdTwd': {date(2026, 12, 30): 32.45, date(2027, 1, 4): 32.63},
            'usdJpy': {date(2026, 7, 9): 161.1, date(2026, 7, 10): 160.8, date(2027, 1, 5): 160.7},
            'eurUsd': {date(2027, 1, 4): 1.12, date(2027, 1, 5): 1.13},
        }
        merged = market_context.merge_h10_series(rates)
        self.assertEqual(merged, [
            {'date': '2026-07-10', 'usdJpy': 160.8},
            {'date': '2026-12-30', 'usdTwd': 32.45},
            {'date': '2027-01-04', 'usdTwd': 32.63, 'eurUsd': 1.12},
            {'date': '2027-01-05', 'usdJpy': 160.7, 'eurUsd': 1.13},
        ])

    def test_unrecognized_source_fails_for_snapshot_retention(self):
        with self.assertRaisesRegex(ValueError, 'No valid H.10 historical observations'):
            market_context.h10_series(source_table(('31-DEC-26', 'ND')))


if __name__ == '__main__':
    unittest.main()
