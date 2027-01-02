// The diving warship fought by scripted hands on its own sea, for its tests and tools/diverfight.mjs (not a test file): the pilot
// keeps moving round it while it is under, comes in at its vents while the lids are up and at its nearest gun house (or by `plan` at nothing but the vents) while
// they are not, breaks off, comes round. They are walkerkit.js's own fighters: hands, kit, share of the warnings they notice, how late
// they answer. The other fliers and the ground's own guns are cleared away. Read the comparisons, not the seconds.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { leadTarget } from '../src/sim/ai.js';
import { hullGap } from '../src/sim/boss.js';
import { ATTACKS } from '../src/sim/diverattacks.js';
import { forwardOf } from '../src/sim/flight.js';
import { boltOf, geared } from './gearkit.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, trackIds } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { HANDS } from './handskit.js';
import { DT, controls } from './simkit.js';
import { FIGHTERS, levelIn } from './walkerkit.js';

const DEG = Math.PI / 180, UP = new Vector3(0, 1, 0);
/** Seeds whose oceans at sectors 5 to 18 have a loop for it. */
export const SEAS = Object.freeze([2, 3, 4, 5, 6, 8, 10, 11, 12, 13, 14, 15]);

/** An ocean in sector `sector` with the warship on it and nothing else that fights (all of it with `whole`); flown in `ship` with `primary` and `launchers`, its secondaries, at `level`. */
export function sea({ seed = 2, sector = 8, level = 3, primary = 'pulse', launchers = ['seeker'], ship = 'wayfarer', side = null, whole = false, gear = null, ...over } = {}) {
  const stats = shipStats({ ship, shipSeed: 0, fleet: { [ship]: { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, 1])), secondarySlots: launchers.length, moduleSlots: 1 } }, mastery: {}, side, standing: {} });
  const sim = createSim({
    seed, environment: 'belt', surface: { biome: 'ocean', walker: 'diver' }, ship: stats, sector: { number: sector, curve: sector, boss: null, stage: 'surface', planet: true, hull: null, score: 0, slot: 0 },
    loadout: mergeLoadout({ primary: { id: primary, level }, secondarySlots: launchers.length, secondaries: launchers.map((id) => ({ id, level })), shield: { id: 'standard', level }, modules: [] }), ...(gear && geared(gear, { seed, side: side ?? 'compact' })), ...over,
  });
  assert.ok(sim.diver, `no warship on ${seed}`);
  if (!whole) {
    for (const e of sim.enemies) if (!sim.diver.has(e) && !e.required) e.alive = false;
    sim.spawnTimer = Infinity;
  }
  sim.drainEvents();
  return sim;
}
/** …and the targets gone too. */
export function emptySea(o) {
  const sim = sea(o);
  for (const e of sim.enemies) if (!sim.diver.has(e)) e.alive = false;
  return sim;
}

const letGo = (s) => (s.use === 'lock' ? s.phase === 'locked' : s.use === 'paint' ? s.painted.length > 0 && (s.painted.length >= s.stats.targets || s.paintT === 0) : s.use === 'charge' ? s.chargeT >= s.stats.chargeTime : s.wasHeld);
const PAST = 420, ABOUT = 105, AWAY = 900, ROUND_IT = 330;
const IN = 1.6; // seconds before its lids open that they turn in for its vents

/** One fight: as walkerkit.js fightWalker's: `{ won, died, time, low, by, sim }`. `plan`: 'guns', its gun houses while it is up and its lids shut, or 'vents', nothing else ever; `never` dodges and waits for nothing. */
export function fightDiver({ who = 'average', seed = 2, sector = 8, turn: go = 0, seconds = 400, log = null, see = null, hits = null, wing = false, plan = 'guns', gear = null, ...with_ }) {
  const { hands, notice, late } = FIGHTERS[who], { wander, lag, cone, reach } = HANDS[hands], bolt = gear ? boltOf(gear) : TUNING_DEFAULTS.boltSpeed;
  const sim = emptySea({ seed, sector, level: levelIn(who, sector), gear, ...with_ });
  if (hits) sim.diver.hits = hits;
  if (wing) sim.callWing();
  const w = sim.diver, p = sim.player, f = p.flight, rng = createRng(seed).fork(`diver ${who} ${go}`), phase = [0, 1, 2, 3].map(() => rng.range(0, 6.28));
  const start = w.body.flight.position, all = p.dmg.hullMax + p.dmg.shieldMax, by = {}, lead = rng.range(0, 22);
  while (sim.time < lead) { sim.step(DT, controls(sim)); f.position.set(0, 400, 0); f.velocity.set(0, 0, 0); sim.drainEvents(); } // begun anywhere in its round
  f.position.copy(start).addScaledVector(new Vector3(rng.range(-1, 1), 0, rng.range(-1, 1)).normalize(), 700);
  f.position.y = sim.terrain.surfaceAt(f.position.x, f.position.z) + 140;
  const want = new Vector3(), rel = new Vector3(), side = new Vector3(), nose = new Vector3(), out = new Vector3(), flee = new Vector3(), at = new Vector3();
  const aim = want.copy(start).sub(f.position).normalize().clone();
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), aim);
  p.dmg.hull = p.dmg.hullMax; p.dmg.shield = p.dmg.shieldMax;
  let away = false, low = 1, woke = null, turn = null, foe = w.core, about = rng.chance(0.5) ? 1 : -1;
  const warned = [], dist = (e) => e.flight.position.distanceTo(f.position), names = ['missiles', 'spout', 'shells', 'steam'];
  const over = (v) => v.y - sim.terrain.surfaceAt(v.x, v.z);
  /** When `name` is answered: the missiles and the shells as they leave, the rest at once. */
  const answered = (name) => (name === 'missiles' ? ATTACKS.missiles.warn : name === 'shells' ? ATTACKS.shells.warn - 0.3 : 0);
  /** The way out of `name`, into `flee`, and how long it is flown. */
  const answer = (name) => {
    forwardOf(f.quaternion, nose);
    rel.copy(f.position).sub(w.body.flight.position).setY(0).normalize();
    side.crossVectors(nose, UP).normalize();
    if (name === 'spout') { // off the way they were turning, and up
      flee.copy(nose).addScaledVector(side, w.attacks.read.turn.dot(side) > 0 ? -1 : 1).addScaledVector(UP, 0.35).normalize();
      return ATTACKS.spout.warn - late;
    }
    if (name === 'shells') { // across its line
      flee.copy(nose).addScaledVector(rel, -nose.dot(rel));
      if (flee.lengthSq() < 0.04) flee.crossVectors(rel, UP);
      flee.normalize();
      if (nose.angleTo(flee) < 20 * DEG) flee.applyAxisAngle(rel, 0.8);
      return 1;
    }
    flee.copy(rel).setY(name === 'steam' ? 0.35 : 0).normalize(); // straight away from it
    return 1.4;
  };
  for (let i = 0; i < seconds / DT; i++) {
    const house = plan === 'guns' && w.houses.filter((h) => h.alive).sort((a, b) => dist(a) - dist(b))[0];
    foe = w.open || !house ? w.core : foe !== w.core && foe.alive ? foe : house;
    const d = dist(foe), waits = (w.under || (foe === w.core && !w.open)) && 22 - w.clock > IN && !(w.stage === 'guns' && 13 - w.clock < IN);
    if (d < ABOUT && !away) {
      away = true;
      out.copy(foe.flight.position).sub(w.body.flight.position).setY(0).normalize().multiplyScalar(rng.range(0.4, 1.2)).add(rel.copy(f.velocity).setY(0).normalize()).normalize().setY(0.35).normalize();
    } else if (d > (w.open ? 260 : PAST)) away = false;
    if (away) want.copy(out);
    else if (waits) { // round it, no nearer than ROUND_IT
      rel.copy(f.position).sub(w.body.flight.position).setY(0);
      const far = rel.length();
      side.crossVectors(UP, rel.normalize()).multiplyScalar(about);
      want.copy(side).addScaledVector(rel, Math.max(-0.9, Math.min(0.9, (ROUND_IT - far) / 160))).setY((100 - over(f.position)) / 260).normalize();
    } else {
      if (!leadTarget(f.position, foe.flight.position, rel.copy(foe.flight.velocity).sub(f.velocity), bolt, want)) want.copy(foe.flight.position);
      want.sub(f.position).normalize();
    }
    if (!away) {
      side.crossVectors(want, UP).normalize();
      const wave = (a, b, k) => (Math.sin(a * sim.time + phase[k]) + Math.sin(b * sim.time + phase[k + 1])) / 2;
      want.addScaledVector(side, Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(UP, Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    }
    for (let k = 0; k < warned.length; k++) if (warned[k].at <= sim.time) {
      const { name } = warned.splice(k--, 1)[0], long = answer(name);
      if (over(f.position) < 110) flee.setY(Math.abs(flee.y) + 0.25).normalize(); // never at the sea
      turn = { way: flee.clone(), till: sim.time + long };
      if (name === 'spout') about = -about;
    }
    if (turn?.till <= sim.time) turn = null;
    if (turn) want.copy(turn.way);
    let height = Infinity; // they see the sea and its isles coming
    for (let t = 0; t < 4; t += 0.25) height = Math.min(height, f.position.y + f.velocity.y * t - sim.terrain.surfaceAt(f.position.x + f.velocity.x * t, f.position.z + f.velocity.z * t));
    if (over(f.position) < 400 && aim.dot(want) < -0.3) want.setY(Math.max(want.y, 0) + 0.4).normalize(); // turning about, up through it
    if (height < 45) want.setY(Math.max(want.y, height < 18 ? 1.8 : 0.7)).normalize();
    for (const t of [0.35, 0.7, 1.1, 1.5]) { // nor into it
      if (hullGap(w.body, rel.copy(f.position).addScaledVector(f.velocity, t)) > 14) continue;
      want.copy(rel).sub(at.copy(start)).setY(0).normalize().setY(0.8).normalize();
      break;
    }
    aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(rel.copy(foe.flight.position).sub(f.position).normalize()), had = p.dmg.hull + p.dmg.shield, lit = { ...w.attacks.lit };
    const s = p.secondaries[p.selected], loaded = s && !s.charges ? p.secondaries.findIndex((o) => o.charges > 0) : -1, at_ = !away && !turn && !waits, fire = at_ && d < reach && off < cone * DEG;
    sim.step(DT, controls(sim, { aimDir: aim.clone(), aimUp: UP, throttle: 1, boost: height > 18 && (Boolean(turn) || d > 600), fire, secondary: at_ && d < reach && s && loaded < 0 && !letGo(s), select: loaded < 0 ? null : loaded, ...(gear && { modules: [true, true, true] }) }));
    if (w.mode === 'fight') woke ??= sim.time;
    for (const name of names) if (lit[name] < 0 && w.attacks.lit[name] >= 0 && !w.core.ai.marks?.[name]?.on && (name !== 'steam' || dist(w.core) < 260) && rng.chance(notice)) warned.push({ name, at: sim.time + answered(name) + late });
    const events = sim.drainEvents();
    see?.(sim, events);
    const now = p.dmg.hull + p.dmg.shield;
    if (now < had) { const from = sim.hurtYou.at > sim.time - 2 * DT ? 'warship' : 'crash'; by[from] = (by[from] ?? 0) + had - now; log?.(sim, had - now, from); }
    low = Math.min(low, now / all);
    if (!p.alive || !w.core.alive) break;
    if (dist(w.core) > AWAY) away = false;
  }
  return { won: !w.core.alive, died: !p.alive, time: sim.time - (woke ?? 0), low, by, sim };
}

const CIRCLE = 40;
/** How much of a whole shield and hull a ship circling at one place loses in a minute (whole rounds of its fight): as walkerkit.js heldAt. `gone`: with so many of its gun houses shot out. */
export function heldAt({ out, round, up, gone = 0, seed = 2, sector = 5, rounds = 3 }) {
  const sim = emptySea({ seed, sector }), w = sim.diver, p = sim.player, f = p.flight, all = p.dmg.hullMax + p.dmg.shieldMax, V = 45, seconds = 22 * rounds;
  for (let k = 0; k < gone; k++) w.down(Object.assign(w.houses[k], { alive: false }), 'player');
  const { position: m, velocity: a } = w.body.flight, yaw = Math.atan2(-a.x, -a.z) + round;
  let lost = 0;
  for (let t = -3; t < seconds; t += DT) {
    const c = (t * V) / CIRCLE, dir = new Vector3(-Math.sin(c), 0, Math.cos(c));
    const x = m.x - Math.sin(yaw) * out + Math.cos(c) * CIRCLE, z = m.z - Math.cos(yaw) * out + Math.sin(c) * CIRCLE; // it goes with it, as one who stays by it does, on the same side of the world
    f.position.set(x, Math.max(sim.terrain.surfaceAt(x, z), 0) + up, z);
    f.velocity.copy(dir).multiplyScalar(V).add(a);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), dir);
    const was = p.dmg.hull + p.dmg.shield;
    p.dmg.regenTimer = 9;
    w.takes(w.core, 'player');
    sim.step(DT, controls(sim, { aimDir: dir, aimUp: UP }));
    if (t >= 0 && sim.hurtYou.at === sim.time) lost += Math.max(0, was - p.dmg.hull - p.dmg.shield);
    p.dmg.hull = p.dmg.hullMax;
    p.dmg.shield = p.dmg.shieldMax;
    p.alive = true;
    sim.drainEvents();
  }
  return (lost / all) * (60 / seconds);
}

// ---------- its fight taken apart: diverfight.test.js ----------

export const told = (events, what) => events.filter((e) => e.type === 'diver' && e.what === what);
/** The sim stepped until `there(sim)`, you held at `at()`; every event. */
export function until(sim, there, at, most = 40) {
  const events = [], p = sim.player;
  for (let t = 0; t < most && !there(sim); t += DT) {
    p.flight.position.copy(at());
    p.flight.velocity.set(0, 0, 0);
    p.dmg.hull = p.dmg.hullMax;
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(there(sim), 'it never came to that');
  return events;
}
/** A place `out` from its middle, `round` from its bow (radians), `up` over the sea, going with it. */
export function beside(sim, out, round = Math.PI / 2, up = 200) {
  const at = new Vector3(), { position, velocity: v } = sim.diver.body.flight;
  return () => { const a = Math.atan2(-v.x, -v.z) + round; return at.set(position.x - Math.sin(a) * out, sim.diver.water + up, position.z - Math.cos(a) * out); };
}
/** One shot of `owner`'s, `damage`, down on `part` from just over it: all of it goes in, as if the part did not harden (what a gun gets through is parthold.test.js's). */
export function strike(sim, part, damage, owner = 'player') {
  if (part.dmg.staying) part.dmg.staying.weight = 0;
  const at = part.flight.position, from = at.clone().add(new Vector3(0, part.radius + 6, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -300, 0), damage, owner, life: 0.3, radius: 0.6 });
}
