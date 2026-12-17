// The expected telegrams were recorded from the Python version (rtu.py and master.py).
import assert from 'node:assert/strict';
import test from 'node:test';
import {createSimulation} from './online.js';

const wait = ms => new Promise(done => setTimeout(done, ms));
function start(t) {
  const sim = createSimulation();
  t.after(sim.stop);
  let seen = 0;
  const post = (path, body = {}) => sim.read(path, {method: 'POST', body: JSON.stringify(body)});
  const state = () => sim.read('state');
  async function telegrams() {
    const {events} = await state();
    const hex = events.filter(e => e.id > seen && e.kind === '104').reverse().map(e => `${e.direction} ${e.hex}`);
    seen = events[0].id;
    return hex;
  }
  const value = async key => (await state()).points.find(p => p.key === key).value;
  return {sim, post, state, telegrams, value};
}

test('telegrams are identical to the Python version', async t => {
  const {post, telegrams} = start(t);
  assert.deepEqual(await telegrams(), [
    'TX 68 04 07 00 00 00', 'RX 68 04 0b 00 00 00',
    'TX 68 0e 00 00 00 00 64 01 06 00 01 00 00 00 00 14',
    'RX 68 0e 00 00 02 00 64 01 07 00 01 00 00 00 00 14',
    'RX 68 1a 02 00 02 00 01 04 14 00 01 00 d2 07 00 01 d3 07 00 00 35 08 00 00 36 08 00 00',
    'RX 68 0e 04 00 02 00 03 81 14 00 01 00 d1 07 00 01',
    'RX 68 17 06 00 02 00 0d 82 14 00 01 00 e9 03 00 00 00 a0 41 00 00 00 00 00 00',
    'RX 68 0e 08 00 02 00 64 01 0a 00 01 00 00 00 00 14']);
  await post('command', {action: 'close'});
  await wait(800);
  assert.deepEqual(await telegrams(), [
    'TX 68 0e 02 00 0a 00 2e 01 06 00 01 00 b9 0b 00 02',
    'RX 68 0e 0a 00 04 00 2e 01 07 00 01 00 b9 0b 00 02',
    'RX 68 0e 0c 00 04 00 03 01 03 00 01 00 d1 07 00 00',
    'RX 68 12 0e 00 04 00 0d 01 03 00 01 00 ea 03 00 00 00 82 42 00',
    'RX 68 0e 10 00 04 00 03 01 03 00 01 00 d1 07 00 02']);
  await post('command', {action: 'close'});
  await wait(150);
  assert.deepEqual(await telegrams(), [
    'TX 68 0e 04 00 12 00 2e 01 06 00 01 00 b9 0b 00 02',
    'RX 68 0e 12 00 06 00 2e 01 07 00 01 00 b9 0b 00 02',
    'RX 68 0e 14 00 06 00 03 01 03 00 01 00 d1 07 00 02']);
  await post('scenario', {high_load: true});
  await wait(150);
  assert.deepEqual(await telegrams(), [
    'RX 68 12 16 00 06 00 0d 01 03 00 01 00 e9 03 00 66 66 9e 41 00',
    'RX 68 12 18 00 06 00 0d 01 03 00 01 00 ea 03 00 00 00 dc 42 00']);
  await post('scenario', {remote: false});
  await wait(150);
  await post('command', {action: 'open'});
  await post('scenario', {remote: true});
  await wait(150);
  await post('link/disconnect');
  assert.deepEqual(await telegrams(), [
    'RX 68 0e 1a 00 06 00 01 01 03 00 01 00 d2 07 00 00',
    'TX 68 0e 06 00 1c 00 2e 01 06 00 01 00 b9 0b 00 01',
    'RX 68 0e 1c 00 08 00 2e 01 47 00 01 00 b9 0b 00 01',
    'RX 68 0e 1e 00 08 00 01 01 03 00 01 00 d2 07 00 01',
    'TX 68 04 01 00 20 00']);
});

test('feedback follows the command after the travel time', async t => {
  const {post, state, value} = start(t);
  assert.equal((await post('command', {action: 'close'})).status, 'accepted');
  await wait(200);
  assert.equal(await value('breaker'), 0);
  assert.equal((await state()).command.status, 'accepted');
  await assert.rejects(post('command', {action: 'open'}), {detail: 'Auf Rueckmeldung des letzten Befehls warten'});
  await wait(500);
  assert.equal((await state()).command.status, 'confirmed');
  assert.equal(await value('current'), 65);
});

test('local mode rejects both directions, maintenance only closing', async t => {
  const {post, state} = start(t);
  await post('scenario', {remote: false});
  for (const action of ['open', 'close']) assert.equal((await post('command', {action})).status, 'rejected');
  await post('scenario', {remote: true, maintenance: true});
  assert.equal((await post('command', {action: 'close'})).status, 'rejected');
  assert.equal((await post('command', {action: 'open'})).status, 'accepted');
  await wait(150);
  assert.equal((await state()).command.status, 'confirmed');
});

test('lost connection keeps old values, blocks commands and never repeats them', async t => {
  const {post, state, value, sim} = start(t);
  await post('command', {action: 'close'});
  await post('link/disconnect');
  assert.equal((await state()).command.status, 'unknown');
  await assert.rejects(post('command', {action: 'open'}));
  await assert.rejects(post('interrogate'));
  await wait(700);
  assert.equal(await value('current'), 0);
  assert.equal((await sim.read('scenario')).telemetry[1002], 65);
  await post('link/connect');
  assert.equal(await value('current'), 65);
  assert.equal((await state()).command.status, 'unknown');
});

test('UPS signals are independent and the log stays short', async t => {
  const {post, state, value} = start(t);
  await post('scenario', {mains_available: false});
  await wait(100);
  assert.deepEqual([await value('on_battery'), await value('battery_low')], [true, false]);
  for (let i = 0; i < 20; i++) await post('interrogate');
  assert.equal((await state()).events.length, 150);
});
