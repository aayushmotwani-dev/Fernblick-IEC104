import unittest
from station_model import StationModel

class StationTests(unittest.TestCase):
    def test_local_rejects_both_directions(self):
        m = StationModel(remote=False)
        self.assertFalse(m.command(True)[0])
        self.assertFalse(m.command(False)[0])
        self.assertFalse(m.breaker_closed)

    def test_maintenance_rejects_close_but_allows_open(self):
        m = StationModel(maintenance=True, breaker_closed=True)
        self.assertFalse(m.command(True)[0])
        self.assertTrue(m.command(False)[0])
        self.assertTrue(m.breaker_closed)
        m.tick(m.completes_at)
        self.assertFalse(m.breaker_closed)

    def test_feedback_follows_acceptance_and_busy_rejects(self):
        m = StationModel()
        self.assertTrue(m.command(True)[0])
        self.assertFalse(m.breaker_closed)
        self.assertEqual(m.values()[2001], 0)
        self.assertFalse(m.command(False)[0])
        m.tick(m.completes_at)
        self.assertTrue(m.breaker_closed)
        self.assertEqual(m.values()[1002], 65.0)

    def test_repeated_same_command_and_independent_usv_signals(self):
        m = StationModel()
        self.assertTrue(m.command(False)[0])
        self.assertTrue(m.command(False)[0])
        m.mains_available = False
        self.assertTrue(m.values()[2101])
        self.assertFalse(m.values()[2102])
        m.battery_low = True
        self.assertTrue(m.values()[2102])

if __name__ == '__main__':
    unittest.main()
