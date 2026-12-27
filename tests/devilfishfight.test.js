// The Devilfish's harness, in the Leviathan's place and to its bands: four scripted pilots fly a minute of each stage over six seeds
// against a sector-3 Devilfish, and what they take is held inside them. The table it prints is the PR's before and after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { controls } from './simkit.js';
import { FIGHT_SECTORS, averaged, hullBySector } from './fightkit.js';
import { WAYS_OUT } from './raykit.js';

const RING_AXIS = new Vector3(0.3, 1, 0.2).normalize(), RING = 320, RING_PULL = 100;

/** The strafer: circles it at cruise, never shooting, never reacting to anything. */
function strafer(sim, boss) {
  const out = sim.player.flight.position.clone().sub(boss.flight.position), d = Math.max(out.length(), 1e-6);
  out.divideScalar(d);
  return controls(sim, { aimDir: new Vector3().crossVectors(RING_AXIS, out).normalize().addScaledVector(out, (RING - d) / RING_PULL).normalize(), throttle: 1 });
}
/** The sitter: holds still where it is. */
const sitter = (sim) => controls(sim);

/** Whether the player's boost would go on (or stays on): held down while drained, it would latch off. */
const canBoost = (sim) => sim.player.flight.boosting || sim.player.flight.boost >= TUNING_DEFAULTS.boostMinStart;

const UP = new Vector3(0, 1, 0), _up = new Vector3();
const BOTH = { horns: () => true, wrap: (act) => act.mode === 'do' }; // out of these by either side, once they are let go or seen
const SEEN = 0.3; // the ace is this long into a warning before it does anything about it
/** The ace reads every warning and takes the way out of it, boosting out of its hold and off the great ones; else it circles as the strafer does. */
function ace(sim, boss, mind) {
  const { act, caught, noose } = boss.ai;
  if (caught?.who === sim.player) return controls(sim, { throttle: 1, boost: canBoost(sim) });
  if (act && act.mode !== 'set' && act.who === sim.player && (act.mode === 'do' || act.t > SEEN)) {
    if (BOTH[act.what]?.(act) && act.exit === undefined) { // it boosts out of these, and on the way it is going already if either will do
      const going = sim.player.flight.velocity.dot(act.what === 'horns' ? UP : _up.set(0, 1, 0).applyQuaternion(boss.flight.quaternion));
      if (Math.abs(going) > 20) act.exit = Math.sign(going);
    }
    const way = WAYS_OUT[act.what](sim, boss, act);
    if (way) mind.way = way;
    mind.until = sim.time + 1.6; // what it fired is still on its way
    mind.hard = Boolean(way) && (act.what === 'wrap' || act.what === 'breach' || act.what === 'horns'); // (its boost is kept till there is a way to take)
  } else if (noose?.who === sim.player) [mind.way, mind.until] = [new Vector3(0, 1, 0), sim.time + 0.2];
  if (mind.way && sim.time < (mind.until ?? 0)) return controls(sim, { aimDir: mind.way.clone().normalize(), throttle: Math.min(1, mind.way.length()), boost: mind.hard && canBoost(sim) });
  mind.way = null;
  return strafer(sim, boss);
}

const TRAIL = 200;
/** The follower: sits behind its tail, as one who chases it would. */
function follower(sim, boss) {
  const to = forwardOf(boss.flight.quaternion, new Vector3()).multiplyScalar(-TRAIL).add(boss.flight.position).sub(sim.player.flight.position), d = to.length();
  return controls(sim, { aimDir: to.divideScalar(Math.max(d, 1e-6)), throttle: 1, boost: d > 40 && canBoost(sim) });
}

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
