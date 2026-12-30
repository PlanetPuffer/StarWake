// The ways to beat a Storm Fort (not a test file itself; docs/superpowers/specs/2026-12-25-storm-fort-design.md §3), each flown to
// the end by one pilot who gets out of the way of what is thrown at it as fightkit.js's ace does (stormhands.js), with its own hull. Read by
// tests/stormways.test.js and tests/tools/stormfight.mjs.
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { leadTarget } from '../src/sim/ai.js';
import { BOSS_PHASES, shipGap } from '../src/sim/boss.js';
import { forwardOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats } from '../src/sim/progress.js';
import { difficulty } from '../src/sim/run.js';
import { inBubble } from '../src/sim/stormfortfight.js';
import { createSim } from '../src/sim/world.js';
import { LIGHTER, LOADOUTS, loadFights } from './bosstimekit.js';
import { DT, controls, landed } from './simkit.js';
import { dodgeStorm } from './stormhands.js';

const NEAR = 70, CLEAR = 300;    // it breaks off its run this near the hull, and comes round again this far off…
const LEAVES = 2.6;              // …or after this long
const LANE = 114, OVER = 32;     // how far out it flies round the lane, and how high over a bridge or how far under
const HIGH = 120;                // it goes into the lane from this far over or under it
const PERCH = 205;               // who hangs under the bubble does so this far over or under its middle
const ON = 0.05;                 // it fires this near its aim (radians)
const SNIPES = 620;              // who shoots from far off does it from here
const UP = new Vector3(0, 1, 0);

const standing = (boss, role) => boss.parts.filter((p) => p.role === role && p.alive);
const nearest = (list, at) => list.reduce((best, p) => (!best || p.flight.position.distanceTo(at) < best.flight.position.distanceTo(at) ? p : best), null);

/** Runs at `pos`, which moves by `vel`, breaking off near the hull to come round again; firing only while `may`. */
function runAt(sim, boss, mind, pos, vel, may) {
  const f = sim.player.flight, gap = shipGap(boss, f.position, 1);
  if (mind.away > 0) mind.away = gap > CLEAR ? 0 : mind.away - DT;
  else if (gap < NEAR) mind.away = LEAVES;
  if (mind.away > 0) {
    const out = f.position.clone().sub(boss.flight.position).normalize(), way = forwardOf(f.quaternion, new Vector3());
    way.addScaledVector(out, Math.max(0, 0.7 - way.dot(out))).normalize();
    return controls(sim, { aimDir: way, throttle: 1 });
  }
  const aim = leadTarget(f.position, pos, vel.clone().sub(f.velocity), sim.tuning.boltSpeed, new Vector3()) ?? pos.clone();
  const aimDir = aim.sub(f.position).normalize(), fire = may && forwardOf(f.quaternion, new Vector3()).angleTo(aimDir) < ON;
  return controls(sim, { aimDir, throttle: gap > 330 ? 1 : 0, fire });
}

/** Round the lane, over its bridges, firing at the wall ahead; down or up into it by its open ends, already turning, and back in when thrown out. */
function roundLane(sim, boss) {
  const f = sim.player.flight, at = f.position.clone().sub(boss.flight.position), flat = Math.hypot(at.x, at.z) || 1, high = Math.abs(at.y), up = at.y < 0 ? -1 : 1;
  const out = new Vector3(at.x / flat, 0, at.z / flat), way = new Vector3(-out.z, 0, out.x).addScaledVector(out, Math.max(-1, Math.min(1, (LANE - flat) / 45)));
  if (high > 60 && Math.abs(flat - LANE) > 28) { // over the ring, or beyond it
    const to = out.clone().multiplyScalar(LANE).setY(up * HIGH);
    return controls(sim, { aimDir: to.sub(at).normalize(), throttle: 0, fire: inBubble(boss, f.position) });
  }
  way.y = Math.max(-1.2, Math.min(1.2, (OVER * up - at.y) / 45));
  return controls(sim, { aimDir: way.normalize(), throttle: -1, fire: high < 60 });
}

/** A setup for fightkit.js averaged(): each fight it is given begins from another side of the fort and another place, so that one lucky line does not decide it. */
export function fromAllSides() {
  let n = 0;
  return (sim, boss) => {
    n++;
    boss.flight.quaternion.setFromAxisAngle(UP, n * 1.9);
    sim.player.flight.position.add(new Vector3(37 * n - 120, 60 * Math.sin(n * 2.1), 20 * n));
    boss.ai.wait = 1 + 0.35 * n;
  };
}

/** The ways, each a pilot's controls while nothing is about to strike it. */
export const WAYS = {
  /** From outside, its coils first, then its hull. */
  coils: (sim, boss, mind) => {
    const coil = nearest(standing(boss, 'stormcoil'), sim.player.flight.position);
    return runAt(sim, boss, mind, (coil ?? boss).flight.position, (coil ?? boss).flight.velocity, true);
  },
  /** From outside its bubble while that is up, and never at a coil. */
  outside: (sim, boss, mind) => runAt(sim, boss, mind, boss.flight.position, boss.flight.velocity, boss.ai.spent > 0 || !inBubble(boss, sim.player.flight.position)),
  /** Only from under its bubble, over or under the ring, hanging there with its nose on the keep. */
  over: (sim, boss) => {
    const f = sim.player.flight, at = f.position.clone().sub(boss.flight.position), up = at.y < 0 ? -1 : 1, aim = at.clone().negate(), to = at.clone().setY(0).setLength(60).setY(up * PERCH);
    if (inBubble(boss, f.position) && Math.abs(at.y) > 120) return controls(sim, { aimDir: aim.normalize(), throttle: -1, fire: forwardOf(f.quaternion, new Vector3()).angleTo(aim) < 0.2 });
    if (Math.abs(at.y) < PERCH - 40) to.setLength(Math.max(300, to.length())).setY(up * PERCH); // up first, clear of the ring
    return controls(sim, { aimDir: to.sub(at).normalize(), throttle: 0 });
  },
  /** Only from the lane round its keep. */
  lane: (sim, boss) => roundLane(sim, boss),
  /** From as far off as it can shoot, its nose on the keep, backing away as the fort comes on. */
  sniper: (sim, boss) => {
    const f = sim.player.flight, off = f.position.clone().sub(boss.flight.position), d = off.length(), aim = off.normalize().negate();
    if (d < SNIPES - 150) return controls(sim, { aimDir: aim.negate(), throttle: 1 });
    return controls(sim, { aimDir: aim, throttle: d > SNIPES ? 0 : -1, fire: d < SNIPES + 60 && forwardOf(f.quaternion, new Vector3()).angleTo(aim) < 0.12 });
  },
};

/** The ship flown with loadout `name` (bosstimekit.js), or as you start. */
function shipOf(name) {
  const { level, side, loadout } = LOADOUTS[name] ?? LIGHTER[name];
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  return { loadout: mergeLoadout(loadout), ship: shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: { wayfarer: { tracks, secondarySlots: 3, moduleSlots: 1 } }, mastery: {}, side, standing: {} }) };
}

/** One Storm Fort fought by `way` with loadout `name`, seeing all but `misses` of what is thrown in time: `{ time (Infinity: it stood, or you fell), died, left (the share of its hull), lost (hull), taken (hull and shield) }`. `whole`: your hull never runs out, and `died` is when it would have. */
export function flyStorm(way, { name = 'stock', sector = 4, seed = 1, limit = 240, misses = 0, whole = false, watch = null } = {}) {
  const sim = createSim({ seed, environment: 'belt', bare: {}, raiders: 'rogue', ...shipOf(name) }), me = sim.player;
  sim.difficulty = difficulty(sector);
  sim.curve = sector;
  sim.invincible = false;
  const late = createRng(seed).fork('late'), a = seed * 2.399, boss = landed(sim.spawnBoss(new Vector3(Math.sin(a) * 60, 40 - seed * 20, -520), 'stormfort')), full = me.dmg.hull, mind = { away: 0, slow: () => late.next() < misses }, out = { died: null, lost: 0, taken: 0 };
  let had = me.dmg.hull + me.dmg.shield, hull = full;
  while (sim.time < limit && boss.alive && me.alive) {
    sim.step(DT, (misses < 1 && dodgeStorm(sim, boss, mind)) || WAYS[way](sim, boss, mind));
    watch?.(sim, sim.drainEvents(), had - me.dmg.hull - me.dmg.shield);
    out.taken += Math.max(0, had - me.dmg.hull - me.dmg.shield);
    out.lost += Math.max(0, hull - me.dmg.hull);
    if (out.lost >= full) out.died ??= sim.time;
    if (whole) me.dmg.hull = full;
    hull = me.dmg.hull;
    had = me.dmg.hull + me.dmg.shield;
  }
  return { ...out, time: boss.alive ? Infinity : sim.time, left: boss.alive ? boss.dmg.hull / boss.dmg.hullMax : 0, for: sim.time };
}

const { fight } = await loadFights((path) => import(`../src/${path}`));
/** What a Storm Fort does in its fight, each from what is on its mind as it strikes. */
const STRIKES = {
  dart: (ai) => ai.spears.some((s) => s.mode === 'fly'), bolt: (ai) => ai.bolts.some((b) => b.to), wall: (ai) => ai.walls.length > 0, surge: (ai) => ai.surge?.t > 0,
  chain: (ai) => ai.chains.some((c) => c.to), strike: (ai) => ai.thunder?.strikes.some((s) => s.struck && !s.great), great: (ai) => ai.thunder?.strikes.some((s) => s.struck && s.great),
};
/**
 * A Storm Fort fought straight at its hull by the pilot of bosstimekit.js with loadout `name`: `{ time, died, left, taken, marks (seconds till its hull is
 * at its second and third stages' and at 1/8), first (seconds from the start till each of STRIKES has first come, by its name), greats (how many great strikes landed) }`. `misses`: the share of attacks it is too late for, all of them if null.
 */
export function strongFight(name, { sector = 12, seed = 1, misses = null, mortal = false } = {}) {
  const marks = [], first = {}, at = [...BOSS_PHASES.stormfort.slice(1).map((phase) => phase.at), 1 / 8], greats = new Set();
  let from = null;
  const fought = fight('stormfort', name, { sector, seed, misses, mortal, watch: (sim, boss, t, { fires }) => {
    if (fires) from ??= t;
    const share = boss.dmg.hull / boss.dmg.hullMax;
    while (marks.length < 3 && share <= at[marks.length] + 1e-6) marks.push(t - from);
    for (const what in STRIKES) if (!(what in first) && STRIKES[what](boss.ai)) first[what] = t;
    for (const s of boss.ai.thunder?.strikes ?? []) if (s.great && s.struck) greats.add(s.serial);
  } });
  return { ...fought, marks, first, greats: greats.size };
}
