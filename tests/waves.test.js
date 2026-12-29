// When the waves of a ground attack set out (src/sim/waves.js), by itself: no ground, no ships.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { createWaves } from '../src/sim/waves.js';

const DT = 0.5, one = (count, after = 0) => ({ count, after });
/** `list` run by `rule` for `seconds`: `standing(t, sent)` how much is left of theirs, `room(t, sent)` whether more may come. What was sent and told, each with when. */
function run(list, rule, { seconds = 600, standing = (_, sent) => sent, room = () => true, seed = 1 } = {}) {
  const sent = [], told = [];
  let t = 0;
  const all = () => sent.reduce((n, s) => n + s.count, 0);
  const waves = createWaves(list, rule, createRng(seed), { send: (l, w) => sent.push({ t, w, count: l.count }), told: (w) => told.push({ t, w, breath: waves.breath }) });
  const fliers = [];
  for (; t < seconds; t += DT) {
    waves.step(DT, standing(t, all()), () => room(t, all()));
    if (waves.breath) fliers.push(t);
  }
  return { sent, told, waves, quiet: fliers };
}
const RULE = { first: 20, lasts: 35, breath: [60, 60] };

test('the first comes after its wait, a wave\'s lots each so long after its first, and nothing is told before the first wave', () => {
  const { sent, told } = run([[one(1), one(2, 25), one(1, 35)]], RULE);
  assert.deepEqual(sent.map((s) => [s.w, s.count, Math.round(s.t - sent[0].t)]), [[0, 1, 0], [0, 2, 25], [0, 1, 35]]);
  assert.ok(Math.abs(sent[0].t - 20) <= 2 * DT);
  assert.deepEqual(told, []);
});

test('with all of theirs still standing the next comes the breath after the wave has lasted; gone sooner, the breath after that', () => {
  const list = [[one(1)], [one(1)], [one(1)]], slow = run(list, RULE).sent, fast = run(list, RULE, { standing: () => 0 }).sent;
  for (const i of [1, 2]) {
    assert.ok(Math.abs(slow[i].t - slow[i - 1].t - 95) <= 3 * DT, `${slow[i].t - slow[i - 1].t} s`);
    assert.ok(Math.abs(fast[i].t - fast[i - 1].t - 60) <= 3 * DT, `${fast[i].t - fast[i - 1].t} s`);
  }
});

test('a wave ends with under its share left, and one with none only when nothing is', () => {
  const list = [[one(9)], [one(9)]], left = (n) => (t) => (t < 30 ? 9 : n), third = { ...RULE, lasts: 75, share: 1 / 3 };
  assert.ok(run(list, third, { standing: left(2) }).told[0].t < 32);
  assert.ok(run(list, third, { standing: left(3) }).told[0].t > 90);
  assert.ok(run(list, { ...RULE, lasts: 75 }, { standing: left(1) }).told[0].t > 90);
});

test('the breath is told as it begins, once a wave, and is drawn between its two', () => {
  const rule = { ...RULE, breath: [15, 25] }, gaps = [1, 2, 3, 4, 5, 6].map((seed) => { const { sent, told, quiet } = run([[one(1)], [one(1)]], rule, { seed }); assert.deepEqual(told.map((x) => [x.w, x.breath]), [[1, true]]); assert.ok(quiet[0] <= told[0].t && quiet.at(-1) <= sent[1].t); return sent[1].t - told[0].t; });
  assert.ok(gaps.every((g) => g >= 15 - DT && g <= 25 + 2 * DT) && new Set(gaps).size > 2, `${gaps}`);
});

test('with no room a lot waits, and the wave with it: no breath while one of its own is still to come', () => {
  const { sent, told } = run([[one(1), one(1, 25)], [one(1)]], RULE, { room: (t, n) => n !== 1 || t > 200, standing: () => 0 });
  assert.ok(sent[1].t > 200 && told[0].t >= sent[1].t);
  const late = run([[one(1)], [one(1)]], RULE, { room: (t, n) => n === 0 || t > 200, standing: () => 0 });
  assert.ok(late.sent[1].t > 200 && late.quiet.at(-1) < late.told[0].t + 60 + 2 * DT, 'and one that is due but has no room is no breath');
});

test('what is still to come, and that it is spent once the last lot is out', () => {
  const { waves } = run([[one(1)], [one(2)]], RULE, { seconds: 60 });
  assert.equal(waves.left, 2);
  assert.equal(waves.spent, false);
  const done = run([[one(1)], [one(2)]], RULE).waves;
  assert.deepEqual([done.left, done.spent, done.breath], [0, true, false]);
});

test('a lot may set out in the breath: so long before its wave begins, no sooner than the breath, and with no room for it the wave waits as long', () => {
  const list = [[one(1)], [one(2, -20), one(2, -5), one(1)]];
  const on = (rule, more) => { const { sent, told, quiet } = run(list, { ...RULE, ...rule }, { standing: () => 0, ...more }); return { at: sent.slice(1).map((s) => s.t - told[0].t), quiet: quiet.filter((t) => t >= told[0].t).length * DT }; };
  assert.deepEqual(on({}).at, [40, 55, 60]);
  assert.equal(on({}).quiet, 60, 'the breath is no shorter for it');
  assert.deepEqual(on({ breath: [15, 15] }).at, [0.5, 10.5, 15.5]);
  const late = on({}, { room: (t, sent) => sent !== 1 || t > 100 });
  assert.ok(late.at[0] > 70 && Math.abs(late.at[2] - late.at[0] - 20) <= DT && Math.abs(late.at[1] - late.at[0] - 15) <= DT, `${late.at}`);
});

test('hurried, a wave that is all out counts as over: the breath before the next begins, and nothing is skipped; one with a lot still to come takes no notice', () => {
  const sent = [], told = [], waves = createWaves([[one(2), one(2, 5)], [one(3)]], { first: 0, lasts: 35, breath: [10, 10] }, createRng(1), { send: (l, w) => sent.push(w), told: (w) => told.push(w) });
  const run = (seconds) => { for (let t = 0; t < seconds; t += DT) waves.step(DT, 4, () => true); };
  run(2);
  waves.hurry();
  run(2);
  assert.deepEqual([sent, told], [[0], []]);
  run(4);
  waves.hurry();
  run(1);
  assert.deepEqual([sent, told], [[0, 0], [1]]);
  run(12);
  assert.deepEqual(sent, [0, 0, 1]);
  waves.hurry(); // (the last: nobody is to come)
  run(5);
  assert.ok(waves.spent);
});

test('it goes on from where it stood (`state`, through a save), as if nobody had crossed: in a breath, between two lots and while one waits for room', () => {
  const list = [[one(1), one(1, 8)], [one(2)], [one(1), one(1, 5)]], room = (t) => t < 118 || t > 150, sent = (handed) => {
    const out = [];
    let t = 0, waves, from = null;
    const made = (seed) => createWaves(list, { ...RULE, breath: [12, 12], from }, createRng(seed), { send: ({ count }, w) => out.push([t, w, count]), told: (w) => out.push([t, w, 'told']) });
    for (waves = made(1); t < 300; t += DT) {
      if (handed && t % 7 === 0) { from = JSON.parse(JSON.stringify(waves.state)); waves = made(t); }
      waves.step(DT, Infinity, () => room(t));
    }
    return out;
  };
  const whole = sent(false);
  assert.equal(whole.filter(([, , what]) => what !== 'told').length, 5);
  assert.ok(whole.some(([t]) => t > 150 && t < 152), JSON.stringify(whole));
  assert.deepEqual(sent(true), whole);
});
