// The leviathan's harness (see "The harness" in docs/superpowers/specs/2026-11-24-bosses-rework-design.md): four
// scripted pilots fly a minute of each phase over six seeds against a sector-3 leviathan, and what they take is held
// inside the spec's bands. The table it prints is the PR's before and after.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { phaseOf } from '../src/sim/boss.js';
import { leadTarget } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { GLOB_FAN } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { lunging } from '../src/sim/lunge.js';
import { controls } from './simkit.js';
import { FIGHT_SECTORS, LEVIATHAN_SOURCES, averaged, hullBySector } from './fightkit.js';

const UP = new Vector3(0, 1, 0);
const clamp1 = (v) => Math.max(-1, Math.min(1, v));
const segments = (boss) => boss.parts.filter((p) => p.alive && p.role === 'coil');

/** The way the leviathan's head is flying (its nose, when it sits still). */
const headingOf = (boss) => (boss.flight.velocity.lengthSq() > 1 ? boss.flight.velocity.clone().normalize() : forwardOf(boss.flight.quaternion, new Vector3()));

const RING_AXIS = new Vector3(0.3, 1, 0.2).normalize(); // the pilots circle about this axis (the dreadnought's harness's)…
const RING_PULL = 100;  // …steering back onto their ring by their miss over this

/** Circle the head at `range` at cruise: round it about RING_AXIS, steering back onto the ring by the miss. */
function circling(sim, boss, range) {
  const out = sim.player.flight.position.clone().sub(boss.flight.position);
  const d = Math.max(out.length(), 1e-6);
  out.divideScalar(d);
  const dir = new Vector3().crossVectors(RING_AXIS, out).normalize().addScaledVector(out, (range - d) / RING_PULL);
  return controls(sim, { aimDir: dir.normalize(), throttle: 1 });
}

/** The strafer: circles the head at its phase's range at cruise, never shooting, never reacting to anything. */
const strafer = (sim, boss) => circling(sim, boss, phaseOf(boss).range);

/** Whether the player's boost would go on (or stays on): held down while drained, it would latch off. */
const canBoost = (sim) => sim.player.flight.boosting || sim.player.flight.boost >= TUNING_DEFAULTS.boostMinStart;

/** The way off a lunge's line as it is told: square to it and to the way the player was flying, which it leads. */
function offLine(sim, boss, mind) {
  const { line, lunges } = boss.ai, told = `${lunges} ${line.x} ${line.z}`;
  if (mind.told !== told) {
    mind.told = told;
    mind.off = new Vector3().crossVectors(line, sim.player.flight.velocity);
    if (mind.off.lengthSq() < 100) mind.off.crossVectors(line, UP);
    mind.off.normalize();
  }
  return mind.off;
}

/** The way off the head's path: square to its heading, on the side the player is already on. */
function offPath(sim, boss) {
  const hv = headingOf(boss);
  const off = sim.player.flight.position.clone().sub(boss.flight.position);
  off.addScaledVector(hv, -off.dot(hv));
  if (off.lengthSq() < 1e-6) off.crossVectors(hv, UP);
  return off.normalize();
}

const LOOK = 0.7;     // the ace looks this many seconds ahead along its flight…
const BODY_MARGIN = 12; // …and keeps this far off the body,
const CLOUD_MARGIN = 8; // …and the cloud
const GLOB_SEEN = 350;  // it shoots globs closing on it inside this
const GLOB_LEFT = 90;    // …and turns off the path of one nearer, whose acid would hang on it if shot
const AIMED = (3 * Math.PI) / 180;

/**
 * The ace reads every tell: as the leviathan poises it turns square across its line and boosts till the lunge is over;
 * in the coil (phase 3, the ring closing inside its range) it leaves along the ring's axis, boosting; it flies off the body and out of the cloud it is
 * about to meet; it shoots the globs closing on it, or turns off them near; otherwise it circles as the strafer does.
 */
function ace(sim, boss, mind) {
  const p = sim.player, pos = p.flight.position;
  const ahead = pos.clone().addScaledVector(p.flight.velocity, LOOK);
  if (lunging(boss.ai)) return controls(sim, { aimDir: offLine(sim, boss, mind), throttle: 1, boost: canBoost(sim) });
  const range = phaseOf(boss).range, toHead = boss.flight.position.clone().sub(pos);
  if (boss.phase === 3 && toHead.length() < 0.8 * range) {
    const axis = new Vector3().crossVectors(toHead, headingOf(boss));
    if (axis.lengthSq() < 1e-6) axis.copy(UP);
    axis.normalize();
    if (axis.dot(p.flight.velocity) < 0) axis.negate();
    return controls(sim, { aimDir: axis, throttle: 1, boost: canBoost(sim) });
  }
  for (const s of segments(boss)) {
    const away = ahead.clone().sub(s.flight.position);
    if (away.length() < s.radius + p.radius + BODY_MARGIN) return controls(sim, { aimDir: away.normalize(), throttle: 1 });
  }
  if (sim.cloud?.touches(ahead, p.radius + CLOUD_MARGIN)) return controls(sim, { aimDir: offPath(sim, boss), throttle: 1 });
  const threat = nearestThreat(sim);
  if (threat && threat.pos.distanceTo(pos) < GLOB_LEFT) return controls(sim, { aimDir: offThreat(sim, threat), throttle: 1 });
  if (threat) {
    const rel = threat.vel.clone().sub(p.flight.velocity);
    const aim = leadTarget(pos, threat.pos, rel, TUNING_DEFAULTS.boltSpeed, new Vector3()) ?? threat.pos.clone();
    const dir = aim.sub(pos).normalize();
    return controls(sim, { aimDir: dir, throttle: 1, fire: forwardOf(p.flight.quaternion, new Vector3()).angleTo(dir) < AIMED });
  }
  return circling(sim, boss, range);
}

/** The way off a glob's path: square to it, the way the player already leans. */
function offThreat(sim, { vel }) {
  const off = sim.player.flight.velocity.clone().projectOnPlane(vel.clone().normalize());
  if (off.lengthSq() < 100) off.crossVectors(vel, UP);
  return off.normalize();
}

/** The nearest glob or spore closing on the player inside GLOB_SEEN, as `{ pos, vel }`, or null. */
function nearestThreat(sim) {
  const pos = sim.player.flight.position;
  let best = null, near = GLOB_SEEN;
  const consider = (at, vel) => {
    const d = at.distanceTo(pos);
    if (d < near && vel.dot(pos.clone().sub(at)) > 0) { best = { pos: at, vel }; near = d; }
  };
  sim.ordnance.forEachActive((o) => { if (o.kind === 'glob') consider(o.pos, o.vel); });
  for (const e of sim.enemies) if (e.alive && e.role === 'spore') consider(e.flight.position, e.flight.velocity);
  return best;
}

const TRAIL = 20;      // the follower sits this far behind the tail, on the path its head flew…
const CHASE_LOOK = 15; // …steering for the point on the path this far ahead of its spot
const PATH_STEP = 1;   // it keeps a point of that path each time the head has moved this far
const paths = new WeakMap(); // each fight's path, newest first

/** The point `dist` back along `path` (newest first), or its oldest. */
function back(path, dist) {
  let left = dist;
  for (let i = 1; i < path.length; i++) {
    const len = path[i - 1].distanceTo(path[i]);
    if (left <= len) return path[i - 1].clone().lerp(path[i], left / len);
    left -= len;
  }
  return path[path.length - 1].clone();
}

/**
 * The follower: sits on the leviathan's path TRAIL behind its tail, as a player chasing it would. It keeps the path it
 * watched the head fly and steers for the point CHASE_LOOK ahead of its spot along it, easing off as it reaches its spot and boosting when
 * it falls more than a few units behind.
 */
function follower(sim, boss) {
  let path = paths.get(sim);
  if (!path) paths.set(sim, (path = [boss.flight.position.clone()]));
  if (boss.flight.position.distanceTo(path[0]) >= PATH_STEP) path.unshift(boss.flight.position.clone());
  const tail = segments(boss).at(-1);
  const spot = tail.mount.dist + tail.radius + TRAIL;
  const to = back(path, spot - CHASE_LOOK).sub(sim.player.flight.position);
  const d = to.length();
  return controls(sim, { aimDir: to.divideScalar(Math.max(d, 1e-6)), throttle: Math.max(0, Math.min(1, (d - CHASE_LOOK + 5) / 10)), boost: d > CHASE_LOOK + 8 && canBoost(sim) });
}

/** The sitter: holds still where it is. */
const sitter = (sim) => controls(sim);

const PHASES = [1, 2, 3];
const PILOTS = { strafer, sitter, ace, follower };
/** Each pilot's averaged fight in each phase. */
const flown = (fly, setup) => PHASES.map((phase) => averaged('leviathan', phase, { loadout: {}, fly }, setup));
/** A leviathan with every node broken: in its frenzy from the start. */
const nodeless = (sim, boss) => { for (const p of boss.parts) if (p.role === 'node') p.alive = false; };
const mean = (rows, f) => rows.reduce((n, r) => n + f(r), 0) / rows.length;

/** The harness's table: a row a pilot and phase, each source's damage taken / hull lost a minute, and the totals. */
function table(runs) {
  const cell = (r, s) => `${r[`${s}Taken`].toFixed(0)}/${r[`${s}Hull`].toFixed(0)}`.padStart(9);
  const head = ['pilot'.padEnd(9), 'phase', ...LEVIATHAN_SOURCES.map((s) => s.padStart(9)), 'taken'.padStart(7), 'hull'.padStart(6)].join(' ');
  const lines = Object.entries(runs).flatMap(([pilot, rows]) => rows.map((r, k) => [pilot.padEnd(9), String(PHASES[k]).padStart(5), ...LEVIATHAN_SOURCES.map((s) => cell(r, s)), r.taken.toFixed(0).padStart(7), r.hull.toFixed(0).padStart(6), `  lunges ${r.bites.toFixed(1)}/${r.lunges.toFixed(1)}  globs ${r.splashed.toFixed(1)}/${(GLOB_FAN * r.lobs).toFixed(0)}  acid ${r.acid.toFixed(0)} s`].join(' ')));
  return [`leviathan, sector ${FIGHT_SECTORS.leviathan}, a minute a phase (damage taken / hull lost)`, head, ...lines].join('\n');
}

test('the leviathan harness: a drifter loses its ship, following it costs, the ace comes through, the coil bites', () => {
  const runs = Object.fromEntries(Object.entries(PILOTS).map(([name, fly]) => [name, flown(fly)]));
  runs.frenzied = flown(ace, nodeless); // the ace again, its nodes all down
  console.log(table(runs));
  const strafed = mean(runs.strafer, (r) => r.hull);
  const followed = mean(runs.follower, (r) => r.cloudHull);
  const coiled = (r) => r.bodyHull + r.cloudHull;
  const [, before, during] = runs.strafer;
  console.log(`strafer ${strafed.toFixed(1)} hull/min · follower ${followed.toFixed(1)} hull/min to the cloud · ace ${runs.ace.map((r) => r.hull.toFixed(1)).join(', ')} hull/min · body and cloud ${coiled(before).toFixed(1)} (phase 2), ${coiled(during).toFixed(1)} (phase 3) hull/min`);
  assert.ok(strafed >= 150, `a pilot who does not dodge loses ${strafed.toFixed(1)} hull a minute (at least 150)`);
  for (const [name, most] of [['strafer', 900], ['sitter', 1200]]) runs[name].forEach((r, k) => {
    assert.ok(r.hull >= 60, `the ${name} loses ${r.hull.toFixed(1)} hull a minute in phase ${PHASES[k]} (at least 60)`);
    assert.ok(r.hull <= most, `and ${r.hull.toFixed(1)} is not past ${most}: time to see it and start flying`);
  });
  assert.ok(followed >= 30, `a follower loses ${followed.toFixed(1)} hull a minute to the cloud (at least 30)`);
  for (const run of [runs.ace, runs.frenzied]) run.forEach((r, k) => assert.ok(r.hull <= 10, `the ace loses ${r.hull.toFixed(1)} hull a minute in phase ${PHASES[k]} (at most 10)`));
  assert.ok(coiled(during) >= coiled(before), `in phase 3 the body and cloud take ${coiled(during).toFixed(1)} hull a minute (at least phase 2's ${coiled(before).toFixed(1)})`);
});

test('past sector 6 it hits harder: the strafer loses more at sector 10 than at 6, and more at 14; the ace at most 15', () => {
  const [six, ten, fourteen] = hullBySector('leviathan', [6, 10, 14], { loadout: {}, fly: strafer });
  assert.ok(ten > six && fourteen > ten, `${six.toFixed(0)}, ${ten.toFixed(0)}, ${fourteen.toFixed(0)} a minute`);
  for (const [k, hull] of hullBySector('leviathan', [6, 10, 14], { loadout: {}, fly: ace }).entries()) assert.ok(hull <= 15, `sector ${6 + 4 * k}: the ace loses ${hull.toFixed(1)} a minute`);
});
