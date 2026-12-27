// The Devilfish's harness, in the Leviathan's place and to its bands: four scripted pilots fly a minute of each stage over six seeds
// against a sector-3 Devilfish, and what they take is held inside them. The table it prints is the PR's before and after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_SECTORS, averaged, hullBySector } from './fightkit.js';
import { ace, follower, sitter, strafer } from './raypilots.js';

const PHASES = [1, 2, 3], PILOTS = { strafer, sitter, ace, follower };
const flown = (fly, setup) => PHASES.map((phase) => averaged('devilfish', phase, { loadout: {}, fly }, setup));
/** One with every part of it gone from the start. */
const bare = (sim, boss) => { for (const p of boss.parts) p.alive = false; };
const mean = (rows, f) => rows.reduce((n, r) => n + f(r), 0) / rows.length;

function table(runs) {
  const lines = Object.entries(runs).flatMap(([pilot, rows]) => rows.map((r, k) => [pilot.padEnd(9), String(PHASES[k]).padStart(5), r.taken.toFixed(0).padStart(7), r.hull.toFixed(0).padStart(6), r.lanced.toFixed(0).padStart(7), r.bodied.toFixed(0).padStart(7)].join(' ')));
  return [`devilfish, sector ${FIGHT_SECTORS.devilfish}, a minute a phase`, 'pilot     phase   taken   hull  lanced by body', ...lines].join('\n');
}

test('the devilfish harness: a drifter loses its ship, following it costs, the ace comes through, its last stage bites', () => {
  const runs = Object.fromEntries(Object.entries(PILOTS).map(([name, fly]) => [name, flown(fly)]));
  runs.bare = flown(ace, bare); // the ace again, its parts all gone
  console.log(table(runs));
  const strafed = mean(runs.strafer, (r) => r.hull), followed = mean(runs.follower, (r) => r.lanced), [, before, during] = runs.strafer;
  assert.ok(strafed >= 150, `a pilot who does not dodge loses ${strafed.toFixed(1)} hull a minute (at least 150)`);
  for (const [name, most] of [['strafer', 900], ['sitter', 1200]]) runs[name].forEach((r, k) => {
    assert.ok(r.hull >= 60, `the ${name} loses ${r.hull.toFixed(1)} hull a minute in phase ${PHASES[k]} (at least 60)`);
    assert.ok(r.hull <= most, `and ${r.hull.toFixed(1)} is not past ${most}: time to see it and start flying`);
  });
  assert.ok(followed >= 30, `a follower loses ${followed.toFixed(1)} a minute to its tail's lance (at least 30)`);
  for (const run of [runs.ace, runs.bare]) run.forEach((r, k) => assert.ok(r.hull <= 10, `the ace loses ${r.hull.toFixed(1)} hull a minute in phase ${PHASES[k]} (at most 10)`));
  assert.ok(during.hull >= before.hull, `in phase 3 it takes ${during.hull.toFixed(1)} hull a minute (at least phase 2's ${before.hull.toFixed(1)})`);
});

test('past sector 6 it hits harder: the strafer loses more at sector 10 than at 6, and more at 14; the ace at most 15', () => {
  const [six, ten, fourteen] = hullBySector('devilfish', [6, 10, 14], { loadout: {}, fly: strafer });
  assert.ok(ten > six && fourteen > ten, `${six.toFixed(0)}, ${ten.toFixed(0)}, ${fourteen.toFixed(0)} a minute`);
  for (const [k, hull] of hullBySector('devilfish', [6, 10, 14], { loadout: {}, fly: ace }).entries()) assert.ok(hull <= 15, `sector ${6 + 4 * k}: the ace loses ${hull.toFixed(1)} a minute`);
});
