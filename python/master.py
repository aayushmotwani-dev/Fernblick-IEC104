"""Process 2: IEC-104 master, dashboard API and React static files."""
import json
import os
import threading
import time
import urllib.request
from copy import deepcopy
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal
import c104
import uvicorn
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, StrictBool
from points import CA, POINTS, COMMAND_IOA, plain

def stamp():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')

lock = threading.RLock()
command_lock = threading.Lock()
events = deque(maxlen=150)
data = {}
connected = False
synchronized = False
gi_seen = set()
gi_ended = False
gi_pending = False
gi_started = 0.0
last_gi = None
last_command = None
event_id = 0
# c104 sometimes misses a fast confirmation and then blocks until this timeout.
# wire() reads the confirmation from the telegram, so a short timeout is enough.
client = c104.Client(command_timeout_ms=1000)
connection = client.add_connection(ip='127.0.0.1', port=int(os.getenv('IEC104_PORT', '2404')),
                                   init=c104.Init.MUTED)
station = connection.add_station(common_address=CA)

def record(kind, text, **details):
    global event_id
    with lock:
        event_id += 1
        events.appendleft(dict(id=event_id, time=stamp(), kind=kind, text=text, **details))

def check_gi():
    global synchronized, gi_pending, last_gi
    if gi_pending and gi_ended and gi_seen == set(POINTS):
        synchronized = True
        gi_pending = False
        last_gi = stamp()
        record('GI', 'Generalabfrage vollstaendig: 7 Datenpunkte + Abschluss', code='gi_complete')

def received(point: c104.Point, previous_info: c104.Information,
             message: c104.IncomingMessage) -> c104.ResponseState:
    with lock:
        ioa = point.io_address
        data[ioa] = dict(ioa=ioa, key=POINTS[ioa][0], label=POINTS[ioa][1], unit=POINTS[ioa][2],
                         value=plain(point.value), received_at=stamp(), cot=message.cot.name,
                         quality=str(point.quality), type=point.type.name)
        if message.cot == c104.Cot.INTERROGATED_BY_STATION:
            gi_seen.add(ioa)
            check_gi()
        record('WERT', f'{POINTS[ioa][1]}: {plain(point.value)} {POINTS[ioa][2]}',
               ioa=ioa, cot=message.cot.name, code='value', key=POINTS[ioa][0],
               value=plain(point.value), unit=POINTS[ioa][2])
        if ioa == 2001 and last_command and last_command['status'] in ('sending', 'accepted'):
            if plain(point.value) == last_command['expected']:
                last_command['status'] = 'confirmed'
                last_command['feedback_at'] = stamp()
                record('BEFEHL', 'Zielstellung durch Rueckmeldung bestaetigt', code='feedback')
    return c104.ResponseState.SUCCESS

for ioa, (_, _, _, type_id) in POINTS.items():
    point = station.add_point(io_address=ioa, type=type_id)
    point.on_receive(callable=received)
command = station.add_point(io_address=COMMAND_IOA, type=c104.Type.C_DC_NA_1,
                            command_mode=c104.CommandMode.DIRECT)

def state_changed(connection: c104.Connection, state: c104.ConnectionState) -> None:
    global connected, synchronized, gi_pending, gi_ended
    with lock:
        connected = state == c104.ConnectionState.OPEN
        if not connected:
            synchronized = False
            gi_pending = False
            gi_ended = False
            gi_seen.clear()
            if last_command and last_command['status'] in ('sending', 'accepted'):
                last_command['status'] = 'unknown'
        record('LINK', state.name, code='link', state=state.name)
    if state == c104.ConnectionState.OPEN_MUTED:
        # Explicit STARTDT on every TCP connection, including reconnections.
        threading.Thread(target=connection.unmute, daemon=True).start()
    elif state == c104.ConnectionState.OPEN:
        # Dispatch outside the C++ callback; initialise bookkeeping before send.
        threading.Thread(target=initial_gi, daemon=True).start()

def initial_gi():
    try:
        request_gi()
    except HTTPException:
        # A disconnect or a manual GI may win the race with this worker.
        record('GI', 'Automatische Generalabfrage nicht gestartet', code='gi_not_started')

def wire(direction, raw):
    global gi_pending, gi_started, gi_ended, synchronized
    if len(raw) < 6:
        return
    details = dict(direction=direction, hex=raw.hex(' '))
    # IEC-104 I-frame: 6-byte header, then type/VSQ/COT/OA/CA.
    if raw[2] & 1 == 0 and len(raw) >= 12:
        type_id, cot = raw[6], raw[8] & 63
        negative = bool(raw[8] & 64)
        ca = int.from_bytes(raw[10:12], 'little')
        details.update(type_id=type_id, cot=cot, negative=negative, ca=ca)
        with lock:
            if (direction == 'RX' and type_id == 46 and cot == 7
                    and ca == CA and len(raw) >= 16
                    and int.from_bytes(raw[12:15], 'little') == COMMAND_IOA):
                if last_command and last_command['status'] in ('sending', 'rejected_or_timeout'):
                    last_command['status'] = 'rejected' if negative else 'accepted'
                    record('BEFEHL', 'Station hat den Befehl ' + ('abgelehnt' if negative else 'angenommen'),
                           code='command', action=last_command.get('action', 'close'),
                           status=last_command['status'])
            if type_id == 100 and ca == CA:
                if direction == 'RX' and cot == 10 and not negative:
                    gi_ended = True
                    check_gi()
        description = f'{direction} Typ {type_id} · COT {cot}' + (' · NEGATIV' if negative else '')
    else:
        description = f'{direction} Verbindungssteuerung'
    record('104', description, code='wire', **details)

def received_raw(connection: c104.Connection, data: bytes) -> None:
    wire('RX', data)

def sent_raw(connection: c104.Connection, data: bytes) -> None:
    wire('TX', data)

connection.on_state_change(callable=state_changed)
connection.on_receive_raw(callable=received_raw)
connection.on_send_raw(callable=sent_raw)

@asynccontextmanager
async def lifespan(app):
    client.start()
    yield
    client.stop()

app = FastAPI(title='Ferntechnik Lernprojekt', lifespan=lifespan)

@app.middleware('http')
async def local_only(request: Request, call_next):
    # Browser requests stay on this local origin. No cross-origin control API.
    if request.method == 'POST':
        origin = request.headers.get('origin')
        if origin and origin not in ('http://127.0.0.1:8765', 'http://localhost:8765'):
            return JSONResponse({'detail': 'Lokaler Zugriff erforderlich'}, status_code=403)
    return await call_next(request)

@app.get('/api/state')
def get_state():
    global gi_pending
    with lock:
        if last_command and last_command['status'] in ('sending', 'accepted'):
            if time.monotonic() - last_command['started'] > 5:
                last_command['status'] = 'unknown'
                record('BEFEHL', 'Zeitueberschreitung: Ergebnis unbekannt; kein automatisches Wiederholen', code='command_timeout')
        if gi_pending and time.monotonic() - gi_started > 5:
            gi_pending = False
            record('GI', 'Generalabfrage unvollstaendig oder Zeitueberschreitung', code='gi_timeout')
        return deepcopy(dict(connected=connected, synchronized=synchronized, gi_pending=gi_pending,
                    last_gi=last_gi, points=list(data.values()), events=list(events),
                    command=last_command, ca=CA, endpoint='127.0.0.1:'+str(connection.port)))

class Command(BaseModel):
    model_config = ConfigDict(extra='forbid')
    action: Literal['open', 'close']

@app.post('/api/command')
def send_command(request: Command):
    global last_command
    if not command_lock.acquire(blocking=False):
        raise HTTPException(409, 'Ein Befehl wird bereits bearbeitet')
    try:
        with lock:
            if not connected or not synchronized:
                raise HTTPException(409, 'Station nicht verbunden oder noch nicht abgefragt')
            if last_command and last_command['status'] in ('sending', 'accepted'):
                raise HTTPException(409, 'Auf Rueckmeldung des letzten Befehls warten')
            last_command = dict(action=request.action, expected=2 if request.action == 'close' else 1,
                                status='sending', sent_at=stamp(), started=time.monotonic())
        command.value = c104.Double.ON if request.action == 'close' else c104.Double.OFF
        try:
            accepted = command.transmit(cause=c104.Cot.ACTIVATION)
        except Exception:
            with lock:
                # A transport exception cannot prove that the station did nothing.
                if last_command['status'] == 'sending':
                    last_command['status'] = 'unknown'
                record('BEFEHL', 'Uebertragungsfehler: Ergebnis unbekannt', code='command_transport')
            raise HTTPException(503, 'Befehlsausgang unbekannt; Stellung pruefen')
        deadline = time.monotonic() + 0.3
        while not accepted and last_command['status'] == 'sending' and time.monotonic() < deadline:
            time.sleep(0.01)  # The telegram may still be on its way to wire().
        with lock:
            if last_command['status'] == 'sending':
                last_command['status'] = 'accepted' if accepted else 'rejected_or_timeout'
                # Feedback or a rejection may already be logged by the callbacks.
                record('BEFEHL', f'{request.action}: '+last_command['status'], code='command',
                       action=request.action, status=last_command['status'])
            return dict(last_command)
    finally:
        command_lock.release()

@app.post('/api/interrogate')
def interrogate():
    return request_gi()

def request_gi():
    global gi_pending, gi_ended, gi_started, synchronized
    with lock:
        if not connected:
            raise HTTPException(409, 'Keine Verbindung')
        if gi_pending:
            raise HTTPException(409, 'Generalabfrage laeuft bereits')
        gi_pending, gi_ended, synchronized = True, False, False
        gi_started = time.monotonic()
        gi_seen.clear()
    try:
        sent = connection.interrogation(common_address=CA, cause=c104.Cot.ACTIVATION,
                                        qualifier=c104.Qoi.STATION, wait_for_response=False)
    except Exception:
        sent = False
    if not sent:
        with lock:
            gi_pending = False
        raise HTTPException(503, 'Generalabfrage konnte nicht gesendet werden')
    return {'requested': sent}

@app.post('/api/link/{action}')
def link(action: Literal['connect', 'disconnect']):
    if action == 'connect':
        connection.connect()
    else:
        connection.disconnect()
    return {'requested': action}

class Scenario(BaseModel):
    model_config = ConfigDict(extra='forbid')
    remote: StrictBool | None = None
    maintenance: StrictBool | None = None
    high_load: StrictBool | None = None
    mains_available: StrictBool | None = None
    battery_low: StrictBool | None = None

def scenario_proxy(payload=None):
    url = 'http://127.0.0.1:' + os.getenv('SCENARIO_PORT', '8766') + '/scenario'
    req = urllib.request.Request(url, data=json.dumps(payload).encode() if payload is not None else None,
                                 headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=2) as response:
            return json.load(response)
    except Exception:
        raise HTTPException(503, 'Stationssimulation nicht erreichbar')

@app.get('/api/scenario')
def scenario_get():
    return scenario_proxy()

@app.post('/api/scenario')
def scenario_set(request: Scenario):
    return scenario_proxy(request.model_dump(exclude_none=True))

dist = Path(__file__).parent / 'dashboard' / 'dist'
if dist.exists():
    app.mount('/assets', StaticFiles(directory=dist / 'assets'), name='assets')

@app.get('/')
def index():
    return FileResponse(dist / 'index.html')

if __name__ == '__main__':
    uvicorn.run(app, host='127.0.0.1', port=8765, log_level='warning')
