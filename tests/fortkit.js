// The sky fortress fought by scripted hands in its own sky, for its tests and tools/fortfight.mjs (not a test file): the pilot comes in at
// the nearest fan that stands, breaks off, comes round; two gone, it drops under it and comes up at the core. A fighter of its
// before their nose, near the fortress, is shot at in passing. They are walkerkit.js's own fighters: hands, kit, share of the warnings they notice, how late they answer. The
// other fliers and the ground's own guns are cleared away. Read the comparisons, not the seconds.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planLava } from '../src/gen/places/lava.js';
import { leadTarget } from '../src/sim/ai.js';
import { hullGap } from '../src/sim/boss.js';
import { forwardOf } from '../src/sim/flight.js';
import { ATTACKS } from '../src/sim/fortattacks.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, trackIds } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { HANDS } from './handskit.js';
import { DT, controls } from './simkit.js';
import { FIGHTERS, levelIn } from './walkerkit.js';

const DEG = Math.PI / 180, UP = new Vector3(0, 1, 0);

/** Seeds whose skies at sectors 5 to 18 have a loop for it, each with its kind of ground. */
export const SKIES = Object.freeze([['lava', 2], ['city', 3], ['gas', 4], ['lava', 5], ['city', 6], ['gas', 7], ['lava', 8], ['city', 9], ['gas', 10], ['lava', 11], ['city', 12], ['gas', 13]]);

/** A `biome` in sector `sector` with the fortress over it and nothing else that fights; flown in `ship` with `primary` and `launchers`, its secondaries, at `level`; `wing`, so many wingmen called. */
export function openSky({ biome = 'lava', seed = 2, sector = 8, level = 3, primary = 'pulse', launchers = ['seeker'], ship = 'wayfarer', side = null, whole = false, wing = 0, country = null, ...over } = {}) {
  const stats = shipStats({ ship, shipSeed: 0, fleet: { [ship]: { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, 1])), secondarySlots: launchers.length, moduleSlots: 1 } }, mastery: {}, side, standing: {} });
  const sim = createSim({
    seed, environment: 'belt', surface: { biome, walker: 'fort', ...(country && { country }) }, ship: stats, sector: { number: sector, curve: sector, boss: null, stage: 'surface', planet: true, hull: null, score: 0, slot: 0 },
    loadout: mergeLoadout({ primary: { id: primary, level }, secondarySlots: launchers.length, secondaries: launchers.map((id) => ({ id, level })), shield: { id: 'standard', level }, modules: [] }), ...over,
  });
  assert.ok(sim.fort, `no fortress over ${biome} ${seed}`);
  if (!whole) {
    for (const e of sim.enemies) if (!sim.fort.has(e)) e.alive = false;
    sim.spawnTimer = Infinity;
    sim.hazards = null;
  }
  for (let n = 0; n < Number(wing); n += 2) sim.callWing({ elite: false }); // (a beacon brings two)
  for (const mate of sim.wing.slice(Number(wing) || 0)) mate.alive = false;
  sim.drainEvents();
  return sim;
}

export const told = (events, what) => events.filter((e) => e.type === 'fort' && e.what === what);

/** A place `out` from its middle, `round` from its bow (radians), `up` over that, going with it, never into the ground. */
export function hangBeside(sim, out, round = Math.PI / 2, up = 0) {
  const at = new Vector3(), { fort } = sim;
  return () => {
    const { position: p } = fort.body.flight, a = fort.place.yaw + round, x = p.x - Math.sin(a) * out, z = p.z - Math.cos(a) * out;
    return at.set(x, Math.max(sim.terrain.surfaceAt(x, z) + 20, p.y + up), z);
  };
}
/** `seconds` gone by, you held at `at()`, whole; `see(events)` each step. Every event. */
export function stay(sim, seconds, at, see = null) {
  const events = [], p = sim.player;
  for (let t = 0; t < seconds; t += DT) {
    p.flight.position.copy(at());
    p.flight.velocity.set(0, 0, 0);
    p.dmg.hull = p.dmg.hullMax;
    p.dmg.shield = p.dmg.shieldMax;
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    see?.(now);
    events.push(...now);
  }
  return events;
}
/** One shot of `owner`'s, `damage`, into `part` from `way` of it in its own frame. */
export function strike(sim, part, damage, owner = 'player', way = [0, 1, 0]) {
  const to = part.flight.position, dir = new Vector3(...way).applyQuaternion(sim.fort.body.flight.quaternion), from = to.clone().addScaledVector(dir, part.radius + 30);
  sim.projectiles.spawn({ pos: from, vel: dir.multiplyScalar(-300), damage, owner, life: 0.3, radius: 0.6 });
}
/** `n` of its fans shot out by you, one after another, all it told meanwhile. */
export function breakFans(sim, n, see = null) {
  const events = [];
  for (const fan of sim.fort.fans.slice(0, n)) {
    fan.dmg.hull = 1;
    strike(sim, fan, 60);
    events.push(...stay(sim, 0.5, hangBeside(sim, 700, Math.PI / 2, 0), see));
    assert.ok(!fan.alive, 'a fan still stands');
  }
  return events;
}

const letGo = (s) => (s.use === 'lock' ? s.phase === 'locked' : s.use === 'paint' ? s.painted.length > 0 && (s.painted.length >= s.stats.targets || s.paintT === 0) : s.use === 'charge' ? s.chargeT >= s.stats.chargeTime : s.wasHeld);
const PAST = 400, ABOUT = 120, CHASES = 260;

/** One fight: as walkerkit.js fightWalker's: `{ won, died, time, low, by, sim }`. `plan`: 'fans', two of them and its core; 'guns', what guns of it are nearer first; 'farm', nothing of it, only what it launches, till `seconds` are gone; `never` dodges nothing. */
export function fightFort({ who = 'average', sky = 0, sector = 8, turn: go = 0, seconds = 400, hits = null, wing = 0, plan = 'fans', see = null, ...with_ }) {
  const { hands, notice, late } = FIGHTERS[who], { wander, lag, cone, reach } = HANDS[hands], [biome, seed] = SKIES[sky % SKIES.length];
  const sim = openSky({ biome, seed, sector, level: levelIn(who, sector), wing, ...with_ });
  if (hits) sim.fort.hits = hits;
  const w = sim.fort, p = sim.player, f = p.flight, rng = createRng(seed).fork(`fort ${who} ${go}`), phase = [0, 1, 2, 3].map(() => rng.range(0, 6.28));
  const mid = w.body.flight.position, all = p.dmg.hullMax + p.dmg.shieldMax, by = {}, round = rng.range(0, 6.28);
  f.position.set(mid.x + Math.sin(round) * 800, mid.y + rng.range(-40, 40), mid.z + Math.cos(round) * 800);
  const want = new Vector3(), rel = new Vector3(), side = new Vector3(), nose = new Vector3(), out = new Vector3(), flee = new Vector3(), at = new Vector3(), aim = mid.clone().sub(f.position).normalize();
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), aim);
  p.dmg.hull = p.dmg.hullMax; p.dmg.shield = p.dmg.shieldMax;
  let away = false, low = 1, woke = null, turn = null, foe = w.core, under = false;
  const warned = [], dist = (e) => e.flight.position.distanceTo(f.position), over = (v) => v.y - sim.terrain.surfaceAt(v.x, v.z);
  /** When `name` is answered: the rockets and the missiles as they leave, the beam once it stands, the ring at once. */
  const answered = { flak: 0, rockets: ATTACKS.rockets.warn, missiles: ATTACKS.missiles.warn, beam: ATTACKS.beam.warn - ATTACKS.beam.stands };
  /** The way out of `name`, into `flee`, and how long it is flown. */
  const answer = (name) => {
    forwardOf(f.quaternion, nose);
    rel.copy(f.position).sub(mid).normalize();
    side.crossVectors(nose, UP).normalize();
    if (name === 'flak') { // off the way they were turning, and up or down
      flee.copy(nose).addScaledVector(side, w.attacks.read.turn.dot(side) > 0 ? -1 : 1).addScaledVector(UP, rng.chance(0.5) ? 0.4 : -0.4).normalize();
      return ATTACKS.flak.warn + 0.5 - late;
    }
    if (name === 'beam') { // straight on, out of its line
      const { beam } = w.attacks;
      if (beam) rel.copy(beam.way);
      flee.copy(nose).addScaledVector(rel, -nose.dot(rel));
      if (flee.lengthSq() < 0.04) flee.crossVectors(rel, UP);
      flee.normalize();
      return ATTACKS.beam.stands + ATTACKS.beam.lasts;
    }
    if (name === 'rockets') { // across their line
      flee.copy(nose).addScaledVector(rel, -nose.dot(rel));
      if (flee.lengthSq() < 0.04) flee.crossVectors(rel, UP);
      flee.normalize();
      return 1.2;
    }
    flee.copy(rel).setY(0).normalize(); // straight away from it
    return 1.4;
  };
  for (let i = 0; i < seconds / DT; i++) {
    const parts = w.bare ? [w.core] : [...w.fans, ...(plan === 'guns' ? w.guns : [])].filter((e) => e.alive).sort((a, b) => dist(a) - dist(b));
    const farm = plan === 'farm', hunter = w.attacks.ships.filter((e) => e.alive).sort((a, b) => dist(a) - dist(b))[0];
    if (farm) { w.takes(w.fans[0], 'player'); foe = hunter ?? parts[0]; }
    else if (hunter && dist(hunter) < CHASES && f.position.distanceTo(mid) < 520 && forwardOf(f.quaternion, nose).angleTo(rel.copy(hunter.flight.position).sub(f.position)) < 40 * DEG) foe = hunter;
    else if (!foe.alive || !w.has(foe) || (foe === w.core) !== w.bare) foe = parts[0];
    const part = w.has(foe), d = dist(foe);
    if (part && d < ABOUT && !away) {
      away = true;
      out.copy(foe.flight.position).sub(mid).setY(0).normalize().multiplyScalar(rng.range(0.4, 1.2)).add(rel.copy(f.velocity).setY(0).normalize()).normalize().setY(foe === w.core ? -0.35 : rng.range(-0.3, 0.45)).normalize();
      under = false;
    } else if (d > PAST) away = false;
    if (away) want.copy(out);
    else {
      if (f.position.y > mid.y - 60) under = false;
      if (foe === w.core && !under) { // round to a place under it and to one side first
        rel.copy(f.position).sub(mid).setY(0).normalize();
        at.copy(mid).addScaledVector(rel, 330).setY(Math.max(mid.y - 230, sim.terrain.surfaceAt(mid.x + rel.x * 330, mid.z + rel.z * 330) + 60));
        if (f.position.y < mid.y - 110 || at.distanceTo(f.position) < 90) under = true;
        want.copy(at).sub(f.position).normalize();
      } else {
        if (!leadTarget(f.position, foe.flight.position, rel.copy(foe.flight.velocity).sub(f.velocity), TUNING_DEFAULTS.boltSpeed, want)) want.copy(foe.flight.position);
        want.sub(f.position).normalize();
      }
      side.crossVectors(want, UP).normalize();
      const wave = (a, b, k) => (Math.sin(a * sim.time + phase[k]) + Math.sin(b * sim.time + phase[k + 1])) / 2;
      want.addScaledVector(side, Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(UP, Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    }
    for (let k = 0; k < warned.length; k++) if (warned[k].at <= sim.time) {
      const long = answer(warned.splice(k--, 1)[0].name);
      turn = { way: flee.clone(), till: sim.time + long };
    }
    if (turn?.till <= sim.time) turn = null;
    if (turn) want.copy(turn.way);
    let height = Infinity; // they see the ground coming, and the ceiling
    for (let t = 0; t < 4; t += 0.25) height = Math.min(height, f.position.y + f.velocity.y * t - sim.terrain.surfaceAt(f.position.x + f.velocity.x * t, f.position.z + f.velocity.z * t));
    if (height < 60) want.setY(Math.max(want.y, height < 25 ? 1.8 : 0.7)).normalize();
    if (f.position.y + f.velocity.y * 1.5 > sim.terrain.ceiling - 40) want.setY(Math.min(want.y, -0.3)).normalize();
    for (const t of [0.35, 0.7, 1.1, 1.5]) { // nor into it
      if (hullGap(w.body, rel.copy(f.position).addScaledVector(f.velocity, t)) > 14) continue;
      want.copy(f.position).sub(mid).normalize();
      want.y += f.position.y < mid.y - 40 ? -0.7 : 0.7;
      want.normalize();
      break;
    }
    aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(rel.copy(foe.flight.position).sub(f.position).normalize()), had = p.dmg.hull + p.dmg.shield, lit = { ...w.attacks.lit };
    const s = p.secondaries[p.selected], loaded = s && !s.charges ? p.secondaries.findIndex((o) => o.charges > 0) : -1, at_ = !away && !turn && d < reach && !(farm && w.has(foe)), fire = at_ && off < cone * DEG;
    sim.step(DT, controls(sim, { aimDir: aim.clone(), aimUp: UP, throttle: 1, boost: height > 25 && (Boolean(turn) || d > 600), fire, secondary: at_ && s && loaded < 0 && !letGo(s), select: loaded < 0 ? null : loaded }));
    if (w.mode === 'fight') woke ??= sim.time;
    for (const name of Object.keys(answered)) if (lit[name] < 0 && w.attacks.lit[name] >= 0 && !w.core.ai.marks?.[name]?.on && rng.chance(notice)) warned.push({ name, at: sim.time + answered[name] + late });
    const events = sim.drainEvents();
    see?.(sim, events);
    const now = p.dmg.hull + p.dmg.shield;
    if (now < had) { const from = sim.hurtYou.at > sim.time - 2 * DT ? 'fortress' : 'crash'; by[from] = (by[from] ?? 0) + had - now; }
    low = Math.min(low, now / all);
    if (!p.alive || !w.core.alive) break;
  }
  return { won: !w.core.alive, died: !p.alive, time: sim.time - (woke ?? 0), low, by, sim };
}

const CIRCLE = 40;
/** A lava country with level ground all over, so that what a place by the fortress costs is the fortress's own doing, wherever its loop lies. */
const level = (seed) => ({ ...planLava(seed), land: () => 60 });
/** How much of a whole shield and hull a ship circling at one place loses in a minute, over level ground: as walkerkit.js heldAt. `gone`: with so many of its fans shot out; `blind`: all its guns. */
export function heldAt({ out, round, up, gone = 0, blind = false, sky = 0, sector = 5, seconds = 60 }) {
  const [biome, seed] = SKIES[sky % SKIES.length], sim = openSky({ biome, seed, sector, country: biome === 'lava' ? level(seed) : null }), w = sim.fort, p = sim.player, f = p.flight, all = p.dmg.hullMax + p.dmg.shieldMax, V = 45, place = hangBeside(sim, out, round, up);
  w.takes(w.fans[0], 'player');
  for (let k = 0; k < gone; k++) w.down(Object.assign(w.fans[k], { alive: false }), 'player');
  if (blind) for (const g of w.guns) w.down(Object.assign(g, { alive: false }), 'player');
  let lost = 0;
  for (let t = -12; t < seconds; t += DT) {
    const c = (t * V) / CIRCLE, dir = new Vector3(-Math.sin(c), 0, Math.cos(c));
    f.position.copy(place()).add(new Vector3(Math.cos(c) * CIRCLE, 0, Math.sin(c) * CIRCLE));
    f.velocity.copy(dir).multiplyScalar(V);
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
