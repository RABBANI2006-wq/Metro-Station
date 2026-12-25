import test from 'node:test';
import assert from 'node:assert/strict';
import { check, validate } from '../../shared/validation.js';
import { planTrip, fareFor, byName, LINES, STATIONS } from '../../shared/metro.js';
import { evaluate, predict } from '../../shared/forecast.js';
import { classify, reply, findStations } from '../../shared/chatbot.js';
import { createSimulator } from '../../shared/simulator.js';
import { ask } from '../src/assistant.js';

test('regex rules accept good and reject bad input', () => {
  const cases = {
    name: [['Asha Rao', "O'Neil"], ['A', '123', '']],
    email: [['a@b.co'], ['a@b', 'a b@c.com', 'x']],
    phone: [['9876543210'], ['1234567890', '98765']],
    password: [['Metro@2026'], ['password', 'METRO@2026', 'Metro2026']],
    ticketCode: [['MT-1A2B3C4D'], ['MT-12', 'mt-1a2b3c4d']],
    stationCode: [['S01', 'S83'], ['S00', 'S84', 'S1']],
  };
  for (const [rule, [good, bad]] of Object.entries(cases)) {
    good.forEach((v) => assert.equal(check(rule, v), '', `${rule} should accept ${v}`));
    bad.forEach((v) => assert.notEqual(check(rule, v), '', `${rule} should reject ${v}`));
  }
  assert.ok(validate({ email: 'email' }, { email: { $ne: null } }).email);
});

test('network has the three operating lines with shared interchanges', () => {
  assert.deepEqual(LINES.map((l) => l.codes.length), [37, 32, 16]);
  assert.equal(STATIONS.length, 83);
  assert.deepEqual(byName('Majestic').lines, ['purple', 'green']);
  assert.deepEqual(byName('RV Road').lines, ['green', 'yellow']);
  assert.equal(check('stationCode', 'S83'), '');
  assert.ok(check('stationCode', 'S84'));
});

test('routes, line changes, fares and trip errors', () => {
  const code = (n) => byName(n).code;
  assert.equal(fareFor(1.9), 11);
  assert.equal(fareFor(31), 95);
  const direct = planTrip(code('Majestic'), code('Indiranagar'), 2);
  assert.equal(direct.legs.length, 1);
  assert.equal(direct.stops, 7);
  assert.equal(direct.fare, 106); // 7 gaps x 1.21 km = 8.5 km -> ₹53 each
  const long = planTrip(code('Whitefield (Kadugodi)'), code('Electronic City'));
  assert.deepEqual(long.changes, ['Majestic', 'RV Road']);
  assert.equal(long.towards, 'Challaghatta');
  assert.throws(() => planTrip('S01', 'S01'));
  assert.throws(() => planTrip('S01', 'S99'));
  assert.throws(() => planTrip('S01', 'S02', 7));
});

test('forecast model is accurate on a held-out week and finds rush hour', () => {
  const { weights, mae } = evaluate();
  assert.ok(mae < 8, `mae ${mae}`);
  assert.ok(predict(weights, 9, false) > predict(weights, 3, false) + 40);
});

test('chatbot understands intents', () => {
  const expected = { 'how much is the ticket': 'fare', 'is it crowded now': 'crowd', 'when is the next train': 'train', 'is the lift working': 'facility', 'i want to book a ticket': 'booking', hello: 'greet', 'i lost my bag': 'help' };
  for (const [text, intent] of Object.entries(expected)) assert.equal(classify(text).intent, intent, text);
  assert.match(reply('fare from Majestic to Indiranagar', null).message, /₹53, 7 stops/);
  assert.deepEqual(findStations('peenya industry to mg road').map((x) => x.name), ['Peenya Industry', 'Mahatma Gandhi Road']);
  assert.equal(classify('quantum zebra').intent, 'unknown');
});

test('LLM fallback survives an outage and uses a good answer', async () => {
  const down = async () => { throw new Error('offline'); };
  assert.equal((await ask('quantum zebra', null, { apiKey: 'k', fetchImpl: down })).source, 'local-model');
  const up = async () => ({ ok: true, json: async () => ({ content: [{ type: 'text', text: 'hi' }] }) });
  assert.equal((await ask('quantum zebra', null, { apiKey: 'k', fetchImpl: up })).source, 'llm');
});

test('simulator stays within bounds', () => {
  const step = createSimulator();
  for (let i = 0; i < 500; i++) {
    const snap = step();
    assert.ok(snap.stations.every((s) => s.occupancy >= 0 && s.occupancy <= 100));
    assert.ok(snap.trains.every((t) => t.position >= 0 && t.position <= 36));
  }
});
