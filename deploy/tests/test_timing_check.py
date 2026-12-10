"""Offline tests of deploy/timing_check.py: the guard against the demo service, and the percentile."""
import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import timing_check  # noqa: E402


class DemoGuard(unittest.TestCase):
    def test_the_demo_service_is_refused(self):
        for url in (
            'https://approval-flow-rdaxzekvca-as.a.run.app',
            'https://APPROVAL-FLOW-RDAXZEKVCA-AS.A.RUN.APP/',
            'https://approval-flow-123456789012.asia-southeast1.run.app',
            'https://lab6uat---approval-flow-rdaxzekvca-as.a.run.app',
        ):
            self.assertTrue(timing_check.is_demo(url), url)
            with self.assertRaises(SystemExit, msg=url) as refused:
                timing_check.main([url])
            self.assertIn('demo service', str(refused.exception))

    def test_a_temporary_service_is_not_the_demo(self):
        for url in (
            'https://approval-flow-timing-rdaxzekvca-as.a.run.app',
            'https://approval-flow-timing-123456789012.asia-southeast1.run.app',
            'http://localhost:3000',
        ):
            self.assertFalse(timing_check.is_demo(url), url)


class Percentile(unittest.TestCase):
    def test_nearest_rank(self):
        values = list(range(1, 51))  # 50 times: 1 to 50 ms
        self.assertEqual(timing_check.percentile(values, 0.95), 48)
        self.assertEqual(timing_check.percentile(values, 0.5), 25)
        self.assertEqual(timing_check.percentile([7], 0.95), 7)
        self.assertEqual(timing_check.percentile([30, 10, 20], 0.95), 30)


if __name__ == '__main__':
    unittest.main()
