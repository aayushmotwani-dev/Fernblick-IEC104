"""Real IEC-104 traffic between both processes. Uses a running demo or starts one."""
import json
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
import run_demo

ROOT = Path(__file__).resolve().parent
BASE = 'http://127.0.0.1:8765/api/'

def passed(title):
    print('PASS:',title,flush=True)

def api(path, payload=None):
    request = urllib.request.Request(BASE+path, data=json.dumps(payload).encode() if payload is not None else None,
                                     headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(request, timeout=7) as response:
        return json.load(response)

def wait_for(predicate, title, timeout=8):
    deadline = time.monotonic()+timeout
    while time.monotonic()<deadline:
        state = api('state')
        if predicate(state):
            passed(title)
            return state
        time.sleep(.08)
    (ROOT/'runtime/failed-test-state.json').write_text(json.dumps(state,indent=2),encoding='utf-8')
    raise AssertionError(title+' (see runtime/failed-test-state.json)')

def points(state):
    return {p['key']:p for p in state['points']}

def switch(action, expected_status='confirmed'):
    api('command',{'action':action})
    return wait_for(lambda s:s['command']['status']==expected_status, action+' -> '+expected_status)

def walkthrough():
    api('scenario',dict(remote=True,maintenance=False,high_load=False,mains_available=True,battery_low=False))
    wait_for(lambda s:s['synchronized'] and len(s['points'])==7,'Seven points and GI termination verified')
    switch('open')
    local=api('scenario')
    assert len(local['telemetry'])==7 and local['telemetry']['2001']==1 and local['telemetry']['1002']==0
    assert datetime.fromisoformat(local['observed_at']).tzinfo is not None
    passed('RTU local snapshot contains seven model values and observation time')
    result=api('command',{'action':'close'})
    state=wait_for(lambda s:s['command']['status']=='confirmed' and points(s)['breaker']['value']==2,'Close feedback received')
    command=state['command']
    assert (datetime.fromisoformat(command['feedback_at'])-datetime.fromisoformat(command['sent_at'])).total_seconds() >= .45
    passed('Position feedback follows command after simulated travel delay')
    switch('close')
    api('scenario',{'high_load':True})
    wait_for(lambda s:points(s)['current']['value']==110 and points(s)['current']['cot']=='SPONTANEOUS'
             and abs(points(s)['voltage']['value']-19.8)<.001,'Load change sent spontaneously')
    api('scenario',{'remote':False})
    wait_for(lambda s:not points(s)['remote']['value'],'Local mode reported')
    state=switch('open','rejected')
    assert points(state)['breaker']['value']==2
    assert any(e.get('type_id')==46 and e.get('cot')==7 and e.get('negative') for e in state['events'])
    passed('Negative IEC-104 activation confirmation and unchanged breaker')
    api('scenario',{'remote':True,'maintenance':True})
    wait_for(lambda s:points(s)['remote']['value'] and points(s)['maintenance']['value'],'Maintenance mode reported')
    switch('open')
    state=switch('close','rejected')
    assert points(state)['breaker']['value']==1
    passed('Maintenance permits opening and prevents closing')
    api('scenario',{'maintenance':False})
    wait_for(lambda s:not points(s)['maintenance']['value'],'Maintenance cleared')
    switch('close')
    api('scenario',{'mains_available':False})
    wait_for(lambda s:points(s)['on_battery']['value'] and not points(s)['battery_low']['value'],'USV mains loss independent of low battery')
    api('scenario',{'battery_low':True})
    wait_for(lambda s:points(s)['battery_low']['value'],'USV low battery received')
    api('link/disconnect',{})
    wait_for(lambda s:not s['connected'] and not s['synchronized'],'Disconnected data marked unavailable')
    try:
        api('command',{'action':'open'})
        raise AssertionError('Offline command was not blocked')
    except urllib.error.HTTPError as exc:
        assert exc.code==409
        passed('Offline command blocked; no command queue')
    local=api('scenario',{'high_load':False})
    disconnected=api('state')
    assert local['telemetry']['1002']==65 and points(disconnected)['current']['value']==110
    assert not disconnected['connected'] and not disconnected['synchronized']
    passed('Disconnected RTU model changes independently of master receive cache')
    api('link/connect',{})
    wait_for(lambda s:s['synchronized'] and points(s)['current']['value']==65 and points(s)['breaker']['value']==2,
             'Reconnect performs fresh GI; offline command not replayed')
    api('scenario',dict(remote=True,maintenance=False,high_load=False,mains_available=True,battery_low=False))
    switch('open')
    old_gi=api('state')['last_gi']
    api('interrogate',{})
    state=wait_for(lambda s:s['synchronized'] and s['last_gi']!=old_gi and all(p['cot']=='INTERROGATED_BY_STATION' for p in s['points']),
                   'Manual GI refreshes all seven points')


class IntegrationTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.demo = None
        if not run_demo.existing_demo():
            cls.demo = subprocess.Popen([sys.executable, str(ROOT/'run_demo.py'), '--no-browser'])
            deadline = time.monotonic()+25
            while not run_demo.existing_demo():
                if cls.demo.poll() is not None or time.monotonic() > deadline:
                    cls.tearDownClass()
                    raise RuntimeError('Demo did not start, see runtime/*.log')
                time.sleep(.2)

    @classmethod
    def tearDownClass(cls):
        if cls.demo and cls.demo.poll() is None:
            (ROOT/'runtime/STOP').touch()
            cls.demo.wait(timeout=20)

    def test_walkthrough(self):
        walkthrough()

if __name__=='__main__':
    unittest.main()
