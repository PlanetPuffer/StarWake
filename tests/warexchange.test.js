// Who opens an exchange next in a battle on the ground (src/sim/warexchange.js): by chance, but no squad is left waiting.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createExchanges } from '../src/sim/warexchange.js';

const aim = () => ({ alive: true, ai: {} });
const squadAt = (across, e = aim()) => ({ across, rests: 0, exchange: null, all: [{ kind: 'tank', ship: { alive: true }, aim: { e }, wait: 0, gap: 0 }] });

/** Three squads too near each other for two exchanges at once, and a chance that always takes the first of those that can: who opened, and when. */
function openings(seconds, squads = [squadAt(0), squadAt(10), squadAt(20)], spot = () => {}, pick = (list) => list[0]) {
  let t = 0;
  const rng = { range: (a) => a, pick };
  const exchanges = createExchanges({ armies: [{ squads }, { squads: [] }], rng, now: () => t }), opened = [], seen = new Set();
  for (; t < seconds; t += 0.1) {
    spot(t);
    exchanges.step(0.1);
    for (const x of exchanges.list) if (!seen.has(x)) { seen.add(x); opened.push({ squad: squads.indexOf(x.a), at: t }); }
  }
  return opened;
}

test('of those that can, one that has waited over 15 s goes first, the longest waiting before the others', () => {
  const squads = [squadAt(0), squadAt(300), squadAt(600)];
  squads[1].since = -20;
  squads[2].since = -30;
  assert.deepEqual(openings(5, squads).map((o) => o.squad).slice(0, 3), [2, 1, 0]);
});

test('no squad chance passes over is left waiting', () => {
  const first = openings(60).find((o) => o.squad === 2);
  assert.ok(first && first.at < 25, `the third first opened at ${first?.at.toFixed(1)} s`);
});

test('one that aims at what you have hit still goes before one that has waited long', () => {
  const marked = aim(), squads = [squadAt(0), squadAt(10, marked)];
  squads[0].since = -100;
  assert.equal(openings(5, squads, (t) => { marked.spottedAt = t; })[0].squad, 1);
});

test('a squad kept out by those on both sides of it in turn holds its place once overdue', () => {
  // The middle one is near both ends, and they are not near each other: one of them is nearly always at it.
  const squads = [squadAt(0), squadAt(150), squadAt(75)];
  const opened = openings(90, squads, (t) => { // (the two ends never rest, the second starting half a turn after the first)
    squads[0].rests = 0;
    if (t > 4.5) squads[1].rests = 0;
    else squads[1].rests = 1;
  }), middle = opened.find((o) => o.squad === 2);
  assert.ok(middle && middle.at < 25, `the middle one first opened at ${middle?.at.toFixed(1)} s`);
});

test('the wait is counted while as many exchanges are on as there may be', () => {
  const squads = [squadAt(0), squadAt(300)];
  squads[1].rests = 3; // (ready while the first one's exchange is the only one there may be)
  openings(5, squads, undefined, (list) => (typeof list[0] === 'number' ? Math.min(...list) : list[0]));
  assert.ok(Math.abs(squads[1].since - 3) < 0.2, `counted from ${squads[1].since}`);
});
