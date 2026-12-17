"""Process 1: simulated substation, IEC-104 server and local scenario controls."""
import os
import threading
import time
from contextlib import asynccontextmanager
from dataclasses import asdict
from datetime import datetime, timezone
import c104
import uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, ConfigDict, StrictBool
from points import CA, POINTS, COMMAND_IOA
from station_model import StationModel

model = StationModel()
lock = threading.RLock()
server = c104.Server(ip='127.0.0.1', port=int(os.getenv('IEC104_PORT', '2404')))
station = server.add_station(common_address=CA)
monitoring = {}
for ioa, (_, _, _, type_id) in POINTS.items():
    point = station.add_point(io_address=ioa, type=type_id, report_ms=0)
    value = model.values()[ioa]
    point.value = c104.Double(value) if ioa == 2001 else value
    monitoring[ioa] = point
command = station.add_point(io_address=COMMAND_IOA, type=c104.Type.C_DC_NA_1,
                            command_mode=c104.CommandMode.DIRECT)
refresh_feedback = False
last_sent = model.values()
stop = threading.Event()

def receive_command(point: c104.Point, previous_info: c104.Information,
                    message: c104.IncomingMessage) -> c104.ResponseState:
    global refresh_feedback
    with lock:
        if point.value not in (c104.Double.OFF, c104.Double.ON):
            model.last_result = 'Ungueltige Befehlsrichtung'
            return c104.ResponseState.FAILURE
        accepted, reason = model.command(point.value == c104.Double.ON)
        print('COMMAND', point.value, accepted, reason, flush=True)
        # Even an already-achieved position gets fresh independent feedback.
        refresh_feedback = refresh_feedback or accepted
        return c104.ResponseState.SUCCESS if accepted else c104.ResponseState.FAILURE

command.on_receive(callable=receive_command)

def update_loop():
    global refresh_feedback
    while not stop.wait(0.05):
        with lock:
            model.tick()
            values = model.values()
            outgoing = []
            for ioa, value in values.items():
                point = monitoring[ioa]
                if value != last_sent[ioa] or (ioa == 2001 and refresh_feedback):
                    point.value = c104.Double(value) if ioa == 2001 else value
                    outgoing.append(point)
                last_sent[ioa] = value
            refresh_feedback = False
        # Network operations outside the model lock avoid callback deadlocks.
        for point in outgoing:
            point.transmit(cause=c104.Cot.SPONTANEOUS)

@asynccontextmanager
async def lifespan(app):
    server.start()
    worker = threading.Thread(target=update_loop, daemon=True)
    worker.start()
    yield
    stop.set()
    worker.join(timeout=2)
    server.stop()

app = FastAPI(title='Lokale Stationssimulation', lifespan=lifespan)

class Scenario(BaseModel):
    model_config = ConfigDict(extra='forbid')
    remote: StrictBool | None = None
    maintenance: StrictBool | None = None
    high_load: StrictBool | None = None
    mains_available: StrictBool | None = None
    battery_low: StrictBool | None = None

@app.get('/scenario')
def scenario_state():
    with lock:
        return model_snapshot()

def model_snapshot():
    # Called under lock: the teaching view reads the model, not master telemetry.
    return {**asdict(model), 'telemetry': model.values(),
            'observed_at': datetime.now(timezone.utc).isoformat(timespec='milliseconds')}

@app.post('/scenario')
def scenario_change(data: Scenario):
    with lock:
        for key, value in data.model_dump(exclude_none=True).items():
            setattr(model, key, value)
        return model_snapshot()

if __name__ == '__main__':
    uvicorn.run(app, host='127.0.0.1', port=int(os.getenv('SCENARIO_PORT', '8766')), log_level='warning')
