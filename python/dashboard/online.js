// Online version without Python: the rules of station_model.py, rtu.py and master.py
// run in the browser. Telegrams have the real IEC-104 format but never use a network.
const CA = 1, COMMAND = 3001, TRAVEL_MS = 500;
const POINTS = {
  1001: ['voltage', 'Spannung', 'kV', 13], 1002: ['current', 'Strom', 'A', 13],
  2001: ['breaker', 'Leistungsschalter', '', 3], 2002: ['remote', 'Fernbetrieb', '', 1],
  2003: ['maintenance', 'Wartungssperre', '', 1], 2101: ['on_battery', 'USV-Batteriebetrieb', '', 1],
  2102: ['battery_low', 'USV-Batterie schwach', '', 1],
};
const TYPE_NAMES = {1: 'M_SP_NA_1', 3: 'M_DP_NA_1', 13: 'M_ME_NC_1'};
const COT_NAMES = {3: 'SPONTANEOUS', 20: 'INTERROGATED_BY_STATION'};
const SCENARIO = ['remote', 'maintenance', 'high_load', 'mains_available', 'battery_low'];
const le = (value, bytes) => Array.from({length: bytes}, (_, i) => (value >> (8 * i)) & 255);
const stamp = () => new Date().toISOString();
const fail = detail => { throw {detail}; };

function encode(type, value) {
  if (type !== 13) return [Number(value)];
  return [...new Uint8Array(new Float32Array([value]).buffer), 0];
}

export function createSimulation() {
  const model = {remote: true, maintenance: false, high_load: false, mains_available: true, battery_low: false,
    breaker_closed: false, moving: false, target_closed: false, completes_at: 0};
  let refreshFeedback = false, lastSent = values();
  let connected = false, synchronized = false, lastGi = null, command = null, eventId = 0;
  let frames = {TX: 0, RX: 0};
  const events = [], received = new Map();

  function values() {
    const closed = model.breaker_closed;
    return {1001: model.high_load && closed ? 19.8 : 20, 1002: closed ? (model.high_load ? 110 : 65) : 0,
      2001: model.moving ? 0 : closed ? 2 : 1, 2002: model.remote, 2003: model.maintenance,
      2101: !model.mains_available, 2102: model.battery_low};
  }
  function record(kind, text, details) {
    events.unshift({id: ++eventId, time: stamp(), kind, text, ...details});
    events.length = Math.min(events.length, 150);
  }
  const link = state => record('LINK', state, {code: 'link', state});
  function wire(direction, bytes, details) {
    record('104', direction, {code: 'wire', direction, hex: bytes.map(b => b.toString(16).padStart(2, '0')).join(' '), ...details});
  }
  // I-frame: send and receive counters, then type, number of objects, cause, station address and data.
  function telegram(direction, type, cot, data, count = 1) {
    const other = direction === 'TX' ? 'RX' : 'TX';
    const asdu = [type, count, cot, 0, ...le(CA, 2), ...data];
    wire(direction, [0x68, asdu.length + 4, ...le(frames[direction]++ * 2, 2), ...le(frames[other] * 2, 2), ...asdu],
      {type_id: type, cot: cot & 63, negative: !!(cot & 64), ca: CA});
  }
  function receive(ioa, value, cot) {
    const [key, label, unit, type] = POINTS[ioa];
    if (type === 13) value = Math.fround(value);
    received.set(ioa, {ioa, key, label, unit, value, received_at: stamp(), cot: COT_NAMES[cot], type: TYPE_NAMES[type]});
    record('WERT', label, {ioa, cot: COT_NAMES[cot], code: 'value', key, value, unit});
    if (ioa === 2001 && command?.status === 'accepted' && value === command.expected) {
      Object.assign(command, {status: 'confirmed', feedback_at: stamp()});
      record('BEFEHL', 'Zielstellung bestaetigt', {code: 'feedback'});
    }
  }
  // Runs every 50 ms like the update loop in rtu.py.
  function tick() {
    if (model.moving && Date.now() >= model.completes_at) {
      model.breaker_closed = model.target_closed;
      model.moving = false;
    }
    const now = values();
    for (const ioa of Object.keys(now).map(Number)) {
      if (connected && (now[ioa] !== lastSent[ioa] || (ioa === 2001 && refreshFeedback))) {
        const type = POINTS[ioa][3];
        telegram('RX', type, 3, [...le(ioa, 3), ...encode(type, now[ioa])]);
        receive(ioa, now[ioa], 3);
      }
    }
    lastSent = now;
    refreshFeedback = false;
  }
  function interrogate() {
    if (!connected) fail('Keine Verbindung');
    const now = values(), qualifier = [0, 0, 0, 20];
    telegram('TX', 100, 6, qualifier);
    telegram('RX', 100, 7, qualifier);
    const singles = [2002, 2003, 2101, 2102];
    telegram('RX', 1, 20, singles.flatMap(ioa => [...le(ioa, 3), ...encode(1, now[ioa])]), 4);
    // 0x80 marks a sequence: only the first address is sent.
    telegram('RX', 3, 20, [...le(2001, 3), ...encode(3, now[2001])], 0x81);
    telegram('RX', 13, 20, [...le(1001, 3), ...encode(13, now[1001]), ...encode(13, now[1002])], 0x82);
    for (const ioa of [...singles, 2001, 1001, 1002]) receive(ioa, now[ioa], 20);
    telegram('RX', 100, 10, qualifier);
    synchronized = true;
    lastGi = stamp();
    record('GI', 'Generalabfrage', {code: 'gi_complete'});
    return {requested: true};
  }
  function connect() {
    if (connected) return;
    frames = {TX: 0, RX: 0};
    link('CLOSED_AWAIT_OPEN');
    link('OPEN_MUTED');
    wire('TX', [0x68, 4, 7, 0, 0, 0]); // STARTDT act
    wire('RX', [0x68, 4, 11, 0, 0, 0]); // STARTDT con
    connected = true;
    link('OPEN');
    interrogate();
  }
  function disconnect() {
    if (!connected) return;
    link('OPEN_AWAIT_CLOSED');
    wire('TX', [0x68, 4, 1, 0, ...le(frames.RX * 2, 2)]); // S-frame acknowledges the received telegrams
    connected = synchronized = false;
    if (command?.status === 'accepted') command.status = 'unknown';
    link('CLOSED');
  }
  function sendCommand(action) {
    if (!connected || !synchronized) fail('Station nicht verbunden oder noch nicht abgefragt');
    if (command?.status === 'accepted') fail('Auf Rueckmeldung des letzten Befehls warten');
    const close = action === 'close', data = [...le(COMMAND, 3), close ? 2 : 1];
    command = {action, expected: close ? 2 : 1, sent_at: stamp()};
    telegram('TX', 46, 6, data);
    // The station decides, not the button.
    const accepted = model.remote && !model.moving && !(close && model.maintenance);
    if (accepted) {
      refreshFeedback = true;
      model.target_closed = close;
      if (model.breaker_closed !== close) Object.assign(model, {moving: true, completes_at: Date.now() + TRAVEL_MS});
    }
    command.status = accepted ? 'accepted' : 'rejected';
    telegram('RX', 46, accepted ? 7 : 7 | 64, data);
    record('BEFEHL', action, {code: 'command', action, status: command.status});
    return command;
  }
  function setScenario(change) {
    for (const key of SCENARIO) if (typeof change[key] === 'boolean') model[key] = change[key];
    return scenario();
  }
  const scenario = () => ({...model, telemetry: values(), observed_at: stamp()});
  const state = () => ({connected, synchronized, gi_pending: false, last_gi: lastGi, points: [...received.values()], events, command, ca: CA});

  connect();
  const timer = setInterval(tick, 50);
  return {
    stop: () => clearInterval(timer),
    // Same paths and answers as the web API of master.py.
    async read(path, options = {}) {
      const body = options.body ? JSON.parse(options.body) : null;
      const answer = path === 'state' ? state()
        : path === 'scenario' ? (body ? setScenario(body) : scenario())
        : path === 'command' ? sendCommand(body.action)
        : path === 'interrogate' ? interrogate()
        : path === 'link/connect' ? connect()
        : path === 'link/disconnect' ? disconnect()
        : fail('Unbekannter Pfad');
      return structuredClone(answer);
    },
  };
}
