"""Focused tests for failure handling; no network connection is started."""
import threading
import unittest
from unittest.mock import Mock, patch
from fastapi import HTTPException
import master as m

class MasterTests(unittest.TestCase):
    def setUp(self):
        m.connected = True
        m.synchronized = True
        m.gi_pending = False
        m.last_command = None
        m.events.clear()
        m.data.clear()

    def test_state_snapshot_is_independent(self):
        m.last_command = {'status': 'confirmed', 'action': 'close'}
        snapshot = m.get_state()
        m.last_command['status'] = 'unknown'
        self.assertEqual(snapshot['command']['status'], 'confirmed')

    def test_failed_gi_does_not_stay_pending(self):
        with patch.object(m, 'connection', Mock(interrogation=Mock(return_value=False))):
            with self.assertRaises(HTTPException) as caught:
                m.request_gi()
        self.assertEqual(caught.exception.status_code, 503)
        self.assertFalse(m.gi_pending)
        self.assertFalse(m.synchronized)

    def test_transport_exception_leaves_command_unknown_and_unlocks(self):
        with patch.object(m, 'command', Mock(transmit=Mock(side_effect=RuntimeError('test transport failure')))):
            with self.assertRaises(HTTPException) as caught:
                m.send_command(m.Command(action='close'))
        self.assertEqual(caught.exception.status_code, 503)
        self.assertEqual(m.last_command['status'], 'unknown')
        self.assertTrue(m.command_lock.acquire(blocking=False))
        m.command_lock.release()

    def test_answer_is_read_from_the_telegram_and_logged_once(self):
        # c104 may report a timeout (False) although the confirmation arrived.
        for cot, status in ((7, 'accepted'), (7|64, 'rejected')):
            with self.subTest(status):
                self.setUp()
                frame = bytes([0x68,14,0,0,0,0,46,1,cot,0])+m.CA.to_bytes(2,'little')+m.COMMAND_IOA.to_bytes(3,'little')+bytes([2])
                def transmit(cause):
                    threading.Timer(.05, m.wire, ('RX', frame)).start()
                    return False
                with patch.object(m, 'command', Mock(transmit=transmit)):
                    self.assertEqual(m.send_command(m.Command(action='close'))['status'], status)
                self.assertEqual([e['status'] for e in m.events if e['kind'] == 'BEFEHL'], [status])

    def test_unrelated_negative_confirmation_does_not_reject_our_command(self):
        m.last_command = {'status': 'sending'}
        def frame(ca, ioa):
            return bytes([0x68,14,0,0,0,0,46,1,7|64,0])+ca.to_bytes(2,'little')+ioa.to_bytes(3,'little')+bytes([2])
        m.wire('RX', frame(2, m.COMMAND_IOA))
        m.wire('RX', frame(m.CA, 9999))
        self.assertEqual(m.last_command['status'], 'sending')
        m.wire('RX', frame(m.CA, m.COMMAND_IOA))
        self.assertEqual(m.last_command['status'], 'rejected')

if __name__ == '__main__':
    unittest.main()
