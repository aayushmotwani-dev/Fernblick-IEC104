"""Check that re-opening does not start duplicates or hide unrelated services."""
import io
import json
import unittest
from unittest.mock import patch
import run_demo

class LauncherTests(unittest.TestCase):
    def test_our_dashboard_is_recognized_even_when_iec_link_disconnected(self):
        state = dict(ca=1, endpoint='127.0.0.1:2404', connected=False,
                     synchronized=False, points=[], events=[])
        with patch.object(run_demo.urllib.request, 'urlopen', side_effect=[
                io.BytesIO(b'<title>Fernblick - Demo</title>'),
                io.BytesIO(json.dumps(state).encode())]):
            self.assertTrue(run_demo.existing_demo())

    def test_unrelated_web_service_is_not_reused(self):
        with patch.object(run_demo.urllib.request, 'urlopen', return_value=io.BytesIO(b'<title>Other app</title>')):
            self.assertFalse(run_demo.existing_demo())

    def test_partial_or_unavailable_api_is_not_reused(self):
        for second in (io.BytesIO(b'{}'), OSError('unavailable')):
            with patch.object(run_demo.urllib.request, 'urlopen', side_effect=[io.BytesIO(b'<title>Fernblick</title>'), second]):
                self.assertFalse(run_demo.existing_demo())

    def test_second_start_only_opens_browser(self):
        with patch.object(run_demo.sys, 'argv', ['run_demo.py']), patch.object(run_demo, 'existing_demo', return_value=True), patch.object(run_demo.webbrowser, 'open') as browser, patch.object(run_demo.subprocess, 'Popen') as process:
            run_demo.main()
            browser.assert_called_once_with('http://127.0.0.1:8765')
            process.assert_not_called()

if __name__ == '__main__':
    unittest.main()
