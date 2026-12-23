// The carrier's fight harness (the boss offence design, §6): a strafer who never dodges and an ace fight it in each
// phase at sector 1's damage scale, in a stock Wayfarer, and once more with every part of it down, its last stand. The
// floors are a minute's worth; the last test puts them to how long the fight now is (the boss presence design, §4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged, hullBySector } from './fightkit.js';

const PHASES = [1, 2, 3];
const LENGTH = 65 / 60; // a stock ship's fight with it, minutes (tests/tools/bossfights.mjs, sector 1)
const SPLIT = [0.4, 0.3, 0.3]; // …by its phases' shares of its hull
const runs = {};
/** The averaged fight of `pilot` in `phase` (with `variant` set up), worked out once. */
const of = (pilot, phase, variant = 'plain', setup) => (runs[`${pilot} ${phase} ${variant}`] ??= averaged('carrier', phase, pilot, setup));
const stripped = (sim, boss) => { for (const p of boss.parts) p.alive = false; };
const bare = (pilot) => of(pilot, 1, 'stripped', stripped); // its last stand keeps its last phase's pace whatever its hull
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

test('the table', () => {
  const row = (name, r) => `${name.padEnd(17)}  taken ${r.taken.toFixed(0).padStart(4)}  hull ${r.hull.toFixed(0).padStart(4)}  bolts ${r.bolts.toFixed(1).padStart(5)}  flak ${r.landed.toFixed(1)}/${r.shells.toFixed(1)}  flares ${r.flared.toFixed(1)}`;
  const rows = [];
  for (const pilot of ['strafer', 'ace']) rows.push(...PHASES.map((phase) => row(`${pilot} ${phase}`, of(pilot, phase))), row(`${pilot} last stand`, bare(pilot)));
  console.log(`carrier, sector ${FIGHT_SECTORS.carrier}, a minute a phase (damage taken, hull lost, bolts that hit, flak landed/fired, flares that struck)\n${rows.join('\n')}`);
});

test('the strafer loses at least 150 hull a minute over the three phases, and at least 60 in each', () => {
  const hull = PHASES.map((phase) => of('strafer', phase).hull);
  assert.ok(mean(hull) >= 150, `${mean(hull).toFixed(0)} a minute`);
  hull.forEach((h, i) => assert.ok(h >= 60, `phase ${i + 1}: ${h.toFixed(0)} a minute`));
});

test('with every part of it down the strafer still loses at least 60 hull a minute', () => {
  assert.ok(bare('strafer').hull >= 60, `${bare('strafer').hull.toFixed(0)} a minute`);
});

test('the ace loses at most 15 hull a minute, in every phase and in its last stand', () => {
  for (const phase of PHASES) assert.ok(of('ace', phase).hull <= 15, `phase ${phase}: ${of('ace', phase).hull.toFixed(1)} a minute`);
  assert.ok(bare('ace').hull <= 15, `last stand: ${bare('ace').hull.toFixed(1)} a minute`);
});

test('its flak is what the ring tells of: it lands on a pilot who flies on, and on an ace one time in five at most, or three in ten with its reserve on him too', () => {
  for (const phase of PHASES) {
    const on = of('strafer', phase), off = of('ace', phase);
    assert.ok(on.landed >= 0.9 * on.shells, `phase ${phase}: ${on.landed.toFixed(1)} of ${on.shells.toFixed(1)} on the strafer`);
    assert.ok(off.landed <= 0.2 * off.shells, `phase ${phase}: ${off.landed.toFixed(1)} of ${off.shells.toFixed(1)} on the ace`);
  }
  const on = bare('strafer'), off = bare('ace');
  assert.ok(on.landed >= 0.9 * on.shells, `last stand: ${on.landed.toFixed(1)} of ${on.shells.toFixed(1)} on the strafer`);
  assert.ok(off.landed <= 0.3 * off.shells, `last stand: ${off.landed.toFixed(1)} of ${off.shells.toFixed(1)} on the ace`);
});

test('over a whole fight, as long as a stock ship takes, the ace keeps over half its hull; one who never dodges does not live it out', (t) => {
  const whole = (pilot) => PHASES.reduce((n, phase, i) => n + of(pilot, phase).hull * SPLIT[i] * LENGTH, 0);
  t.diagnostic(`hull lost in ${(60 * LENGTH).toFixed(0)} s, of 100: the strafer ${whole('strafer').toFixed(0)}, the ace ${whole('ace').toFixed(0)}`);
  assert.ok(whole('ace') < 50);
  assert.ok(whole('strafer') > 100);
});

test('past sector 6 it hits harder: the strafer loses more at sector 10 than at 6, and more at 14; the ace at most 15', () => {
  const [six, ten, fourteen] = hullBySector('carrier', [6, 10, 14], 'strafer');
  assert.ok(ten > six && fourteen > ten, `${six.toFixed(0)}, ${ten.toFixed(0)}, ${fourteen.toFixed(0)} a minute`);
  for (const [k, hull] of hullBySector('carrier', [6, 10, 14], 'ace').entries()) assert.ok(hull <= 15, `sector ${6 + 4 * k}: the ace loses ${hull.toFixed(1)} a minute`);
});
