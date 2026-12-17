"""Start the two local Python processes; stop only processes started here."""
import argparse
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
import urllib.request
import webbrowser

ROOT = Path(__file__).resolve().parent

def existing_demo():
    """Recognise our local UI and API before reusing an occupied port."""
    try:
        with urllib.request.urlopen('http://127.0.0.1:8765/', timeout=2) as response:
            if '<title>Fernblick' not in response.read(16000).decode('utf-8'):
                return False
        with urllib.request.urlopen('http://127.0.0.1:8765/api/state', timeout=2) as response:
            state = json.loads(response.read(250000))
        return (isinstance(state, dict) and state.get('ca') == 1
                and state.get('endpoint') == '127.0.0.1:2404'
                and isinstance(state.get('connected'), bool)
                and isinstance(state.get('synchronized'), bool)
                and isinstance(state.get('points'), list)
                and isinstance(state.get('events'), list))
    except Exception:
        return False

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--no-browser', action='store_true')
    args = parser.parse_args()
    if not (ROOT / 'dashboard/dist/index.html').exists():
        raise SystemExit('Dashboard fehlt. Den vollstaendigen Projektordner aus der ZIP wiederherstellen. / Restore the complete project folder from the ZIP.')
    if existing_demo():
        print('Demo laeuft bereits / Demo already running: http://127.0.0.1:8765', flush=True)
        if not args.no_browser:
            webbrowser.open('http://127.0.0.1:8765')
        return
    for port in (2404, 8765, 8766):
        with socket.socket() as s:
            if s.connect_ex(('127.0.0.1', port)) == 0:
                raise SystemExit(f'Port {port} belegt / in use. Keine vollstaendige Demo erkannt / complete demo not detected.\nEine eigene laufende Demo mit Stop-Demo.cmd beenden, dann erneut starten.\nStop your existing demo with Stop-Demo.cmd, then retry. No other program was stopped.')
    runtime = ROOT / 'runtime'
    runtime.mkdir(exist_ok=True)
    stop_file = runtime / 'STOP'
    stop_file.unlink(missing_ok=True)
    children, logs = [], []
    env = {**os.environ, 'PYTHONUNBUFFERED': '1', 'PYTHONUTF8': '1'}
    try:
        for name in ('rtu', 'master'):
            log = open(runtime / f'{name}.log', 'w', encoding='utf-8')
            logs.append(log)
            child = subprocess.Popen([sys.executable, '-u', str(ROOT / f'{name}.py')],
                cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT,
                creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)
            children.append(child)
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            if any(p.poll() is not None for p in children):
                raise RuntimeError('Start fehlgeschlagen. Details: runtime/rtu.log und master.log')
            try:
                with urllib.request.urlopen('http://127.0.0.1:8765/api/state', timeout=1) as response:
                    if json.load(response)['synchronized']:
                        break
            except Exception:
                pass
            time.sleep(0.2)
        else:
            raise RuntimeError('IEC-104-Verbindung nicht bereit. Siehe runtime/*.log')
        print('BEREIT: http://127.0.0.1:8765', flush=True)
        print('Beenden: Strg+C oder Stop-Demo.cmd. Keine Internetverbindung erforderlich.', flush=True)
        if not args.no_browser:
            webbrowser.open('http://127.0.0.1:8765')
        while not stop_file.exists():
            if any(p.poll() is not None for p in children):
                raise RuntimeError('Ein Demo-Prozess wurde beendet. Bitte neu starten.')
            time.sleep(0.3)
    except KeyboardInterrupt:
        pass
    finally:
        for child in children:
            if child.poll() is None:
                child.terminate()
        for child in children:
            try:
                child.wait(timeout=5)
            except subprocess.TimeoutExpired:
                child.kill()
                child.wait()
        for log in logs:
            log.close()
        stop_file.unlink(missing_ok=True)

if __name__ == '__main__':
    main()
