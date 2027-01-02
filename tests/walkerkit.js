// A great walker fought by scripted hands on its own ground, for the walkers' tests and tools/walkerfight.mjs (not a test file):
// the pilot dives at the knee nearest them, breaks off, comes round, and at the core once it is open. They fly as handskit.js's
// hands do and answer the share of its warnings that they `notice`, `late` by so many seconds. The other fliers and the ground's
// own guns are cleared away. Read the comparisons, not the seconds.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { leadTarget } from '../src/sim/ai.js';
import { hullGap } from '../src/sim/boss.js';
import { forwardOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, trackIds } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { legsBeside } from '../src/gen/walkerplan.js';
import { DUEL_HANDS } from './duelkit.js';
import { DT, controls } from './simkit.js';

const DEG = Math.PI / 180, UP = new Vector3(0, 1, 0);
/** Who fights it: `hands` (handskit.js HANDS), the share of its warnings they `notice` and how `late` they answer. `never` dodges. */
export const FIGHTERS = Object.freeze({
  weak: Object.freeze({ hands: 'weak', notice: 0.4, late: 0.6 }),
  never: Object.freeze({ hands: 'average', notice: 0, late: 0 }),
  average: Object.freeze({ hands: 'average', notice: 0.6, late: 0.5 }),
  good: Object.freeze({ hands: 'good', notice: 0.9, late: 0.3 }),
});
/** Their gear's level in sector `sector`. */
export const levelIn = (who, sector) => (who === 'weak' ? 2 : who === 'good' ? 5 : sector >= 12 ? 4 : 3);
/** Seeds whose surfaces at sectors 5 to 18 have a siege gun and a Keep, or on the rock a gantry (which has the desert's too). */
export const GROUNDS = Object.freeze({ desert: [1, 2, 3, 4, 6, 7], forest: [1, 2, 3, 4, 6, 7], ice: [1, 2, 3, 4, 6, 7], rocky: [8, 10, 12, 14, 16, 27] });
/** The two biomes walker `id` is fought on: a gantry never comes on ice. */
export const biomesOf = (id) => (id === 'gantry' ? ['desert', 'rocky'] : ['desert', 'ice']);

/** A `biome` surface in sector `sector` with walker `walker` on it and nothing else that fights (nor an airfield, which on rock may take the ground it walks); flown in `ship` with `primary` and `launchers`, its secondaries, at `level`. */
export function walkerGround({ seed, sector = 8, biome = 'desert', walker = 'siege', level = 3, primary = 'pulse', launchers = ['seeker'], ship = 'wayfarer', side = null, whole = false }) {
  const stats = shipStats({ ship, shipSeed: 0, fleet: { [ship]: { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, 1])), secondarySlots: launchers.length, moduleSlots: 1 } }, mastery: {}, side, standing: {} });
  const sim = createSim({
    seed, environment: 'belt', surface: { biome, walker, airfield: false }, ship: stats, sector: { number: sector, curve: sector, boss: null, stage: 'surface', planet: true, hull: null, score: 0, slot: 0 },
    loadout: mergeLoadout({ primary: { id: primary, level }, secondarySlots: launchers.length, secondaries: launchers.map((id) => ({ id, level })), shield: { id: 'standard', level }, modules: [] }),
  });
  if (!sim.walker) return null;
  if (!whole) for (const e of sim.enemies) if (!sim.walker.has(e)) e.alive = false;
  if (!whole) sim.spawnTimer = Infinity;
  sim.drainEvents();
  return sim;
}

/** Whether secondary `s`, held, is let go now: locked, painted all it can, or charged; one that only clicks, a step after each press. */
const letGo = (s) => (s.use === 'lock' ? s.phase === 'locked' : s.use === 'paint' ? s.painted.length > 0 && (s.painted.length >= s.stats.targets || s.paintT === 0) : s.use === 'charge' ? s.chargeT >= s.stats.chargeTime : s.wasHeld);

const PAST = 420, ABOUT = 125, AWAY = 900;
/** One fight, on walkerGround's or on what `ground()` makes: `{ won, died, time, low }`, `low` the least of shield and hull together the pilot fell to (a share), `time` from the first hit. `turn`: which of many goes on the same ground; `log(sim, lost, from)` is told of each loss, `see(sim, events)` of each step; `hits`: its damage's scale, in place of its own; `wing`: with a wing called; `plan`: so many of the Keep's guns, side by side, shot out before its knees, and the rest fought from the side of the first two; of the gantry's 1 its beam gun, then its knees most hurt first, 2 the turret at the end that brought low too. */
export function fightWalker({ who = 'average', seed = 1, sector = 8, turn: go = 0, seconds = 300, log = null, see = null, hits = null, wing = false, plan = 0, walker = 'siege', ground = null, ...with_ }) {
  const { hands, notice, late } = FIGHTERS[who], { wander, lag, cone, reach } = DUEL_HANDS[hands];
  const sim = ground ? ground() : walkerGround({ seed, sector, level: levelIn(who, sector), walker, ...with_ });
  if (!sim) return null;
  if (hits) sim.walker.hits = hits;
  if (wing) sim.callWing();
  const w = sim.walker, p = sim.player, f = p.flight, rng = createRng(seed).fork(`walker ${who} ${go}`), phase = [0, 1, 2, 3].map(() => rng.range(0, 6.28));
  const start = w.body.flight.position, all = p.dmg.hullMax + p.dmg.shieldMax, by = {};
  // In from where its fight begins, facing it.
  f.position.copy(start).addScaledVector(new Vector3(rng.range(-1, 1), 0, rng.range(-1, 1)).normalize(), 700);
  for (let k = 0; k <= 10; k++) f.position.y = Math.max(f.position.y, sim.terrain.surfaceAt(f.position.x + (start.x - f.position.x) * k * 0.05, f.position.z + (start.z - f.position.z) * k * 0.05) + 140); // over whatever stands on the way
  const want = new Vector3(), rel = new Vector3(), side = new Vector3(), nose = new Vector3(), out = new Vector3(), flee = new Vector3();
  const aim = want.copy(start).sub(f.position).normalize().clone();
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), aim);
  const guns = w.guns.filter(Boolean), first = [], quiet = new Vector3();
  /** Whether their plan's guns are gone; `quiet` is then where the first two stood. */
  const held = () => walker !== 'gantry' && first.length > 0 && !first.some((g) => g.alive) && Boolean(quiet.copy(first[0].flight.position).add(first[1].flight.position).multiplyScalar(0.5));
  /** How a knee is chosen: the nearest, or by a plan the nearest to where its guns are gone. */
  const way = (k) => (walker === 'gantry' && plan ? 1000 * k.dmg.hull / k.dmg.hullMax + dist(k) : held() ? k.flight.position.distanceTo(quiet) : dist(k));
  let foe = null, away = false, low = 1, woke = null, turn = null;
  const warned = []; // { name, at }: noticed, and answered from then on
  /** When `name` is to be answered: at once, but the wheel as its guns stop rising with them, the flak as its ring is laid, and the crown's missiles as they leave it. */
  const answered = (name) => { const T = w.attacks.table[name]; return name === 'wheel' ? T.warn - T.hold : name === 'salvo' || name === 'rockets' ? T.warn : name === 'flak' ? T.warn - T.lays : 0; };
  const dist = (e) => e.flight.position.distanceTo(f.position);
  /** The way out of `name`, into `flee`, and how long it is flown. */
  const answer = (name) => {
    const mid = w.body.flight.position;
    forwardOf(f.quaternion, nose);
    if (name === 'sweep') return flee.copy(nose).setY(0).normalize().setY(nose.y < -0.15 && f.position.y - sim.terrain.surfaceAt(f.position.x, f.position.z) > 170 ? -0.6 : 1.1).normalize(), w.attacks.table.sweep.hold + 0.6 * w.attacks.table.sweep.lasts - late; // over it, or under it with room to, till it has gone by
    if (name === 'shell' || name === 'cone' || name === 'rockets') { // across its line, the way they already go
      const [l] = w.attacks.lines;
      if (name === 'shell' && l) rel.copy(l.to).sub(l.from).normalize(); else rel.copy(f.position).sub(mid).normalize();
      flee.copy(nose).addScaledVector(rel, -nose.dot(rel));
      if (flee.lengthSq() < 0.04) flee.crossVectors(rel, UP);
      flee.normalize();
      if (nose.angleTo(flee) < 20 * DEG) flee.applyAxisAngle(rel, 0.8);
      if (name === 'rockets') flee.setY(Math.max(flee.y, 0)).normalize(); // (they are many, and low)
      return name === 'shell' ? 1.1 : 0.9;
    }
    rel.copy(f.position).sub(mid).setY(0).normalize();
    if (name === 'flak') { // off the way they were turning, to whichever side takes them from its ring
      side.crossVectors(nose, UP).normalize();
      const turning = w.attacks.read.turn.dot(side);
      flee.copy(nose).addScaledVector(side, turning > 0 ? -0.9 : 0.9).addScaledVector(UP, 0.3).normalize();
      return 1.1;
    }
    if (name === 'stamp' || name === 'wheel') flee.copy(nose).setY(0).normalize().setY(1.1).normalize();
    else flee.copy(rel).setY(name === 'vents' ? 0.4 : 0).normalize(); // (the missiles: straight away from it, faster than they fly)
    return 1.4;
  };
  for (let i = 0; i < seconds / DT; i++) {
    if (!foe?.alive || (away && i % 45 === 0)) {
      if (plan && walker === 'gantry') { // its beam gun; and the turret over the knees that hurt
        const ends = guns.slice(1), hurt = (g) => legsBeside(w.plan, w.guns.indexOf(g)).reduce((sum, k) => sum + Math.max(0, w.knees[k].dmg.hull), 0);
        if (!first.length) first.push(guns[0]);
        else if (first.length < plan && !guns[0].alive) first.push(ends.reduce((a, b) => (hurt(b) < hurt(a) ? b : a)));
      } else if (plan && !first.length && guns.length) { // the nearest, and on round from it the way its nearer neighbour lies
        const n = guns.length, at = guns.indexOf(guns.reduce((a, b) => (dist(b) < dist(a) ? b : a))), on = dist(guns[(at + 1) % n]) < dist(guns.at(at - 1)) ? 1 : n - 1;
        for (let k = 0; k < Math.min(plan, n); k++) first.push(guns[(at + k * on) % n]);
      }
      foe = first.find((g) => g.alive) ?? (w.open ? w.core : null);
      if (!foe) for (const k of w.knees) if (k.alive && (!foe || way(k) < way(foe))) foe = k;
    }
    const d = dist(foe);
    if (d < ABOUT && !away) {
      away = true;
      const wide = rng.range(0.4, 1.2);
      if (held()) out.copy(quiet).sub(w.body.flight.position).setY(0).normalize().setY(0.35).normalize(); // out over the side they have made quiet, and in again there
      else out.copy(foe.flight.position).sub(w.body.flight.position).setY(0).normalize().multiplyScalar(wide).add(rel.copy(f.velocity).setY(0).normalize()).normalize().setY(0.35).normalize();
    } else if (d > PAST) away = false;
    if (away) want.copy(out);
    else {
      if (!leadTarget(f.position, foe.flight.position, rel.copy(f.velocity).negate(), TUNING_DEFAULTS.boltSpeed, want)) want.copy(foe.flight.position);
      want.sub(f.position).normalize();
      side.crossVectors(want, UP).normalize();
      const wave = (a, b, k) => (Math.sin(a * sim.time + phase[k]) + Math.sin(b * sim.time + phase[k + 1])) / 2;
      want.addScaledVector(side, Math.tan(wander * DEG * wave(1.7, 0.6, 0))).addScaledVector(UP, Math.tan(wander * DEG * wave(1.3, 0.8, 2))).normalize();
    }
    for (let k = 0; k < warned.length; k++) if (warned[k].at <= sim.time) {
      const { name } = warned.splice(k--, 1)[0], long = answer(name);
      if (f.position.y - sim.terrain.surfaceAt(f.position.x, f.position.z) < 110) flee.setY(Math.abs(flee.y) + 0.25).normalize(); // never at the ground
      turn = { way: flee.clone(), till: sim.time + long };
    }
    if (turn?.till <= sim.time) turn = null;
    if (turn) want.copy(turn.way);
    let height = Infinity; // they see the ground and its cliffs coming
    for (let t = 0; t < 4; t += 0.25) height = Math.min(height, f.position.y + f.velocity.y * t - sim.terrain.surfaceAt(f.position.x + f.velocity.x * t, f.position.z + f.velocity.z * t));
    if (walker === 'gantry' && f.position.y - sim.terrain.surfaceAt(f.position.x, f.position.z) < 400 && aim.dot(want) < -0.3) want.setY(Math.max(want.y, 0) + 0.4 + (Math.hypot(want.x, want.z) * Math.max(0, -aim.y)) / Math.max(0.1, Math.hypot(aim.x, aim.z))).normalize(); // turning about, up through it and not down into the ground: higher the steeper they dive (out of the steepest, and at times from less, they still go under: it goes by their aim, which is round before the nose) (the siege gun's and the Keep's figures are of hands without this; with it an average pilot wins 91% against the Keep at 5)
    if (height < 45) want.setY(Math.max(want.y, height < 18 ? 1.8 : 0.7)).normalize();
    for (const t of [0.35, 0.7, 1.1, 1.5]) { // nor into it
      if (hullGap(w.body, rel.copy(f.position).addScaledVector(f.velocity, t)) > 14) continue;
      want.copy(rel).sub(start).setY(0).normalize().setY(0.8).normalize();
      break;
    }
    aim.lerp(want, 1 - Math.exp(-DT / lag)).normalize();
    const off = forwardOf(f.quaternion, nose).angleTo(want), hull = p.dmg.hull + p.dmg.shield, lit = { ...w.attacks.lit }, stopped = w.attacks.lines[0]?.stopped === true;
    const s = p.secondaries[p.selected], loaded = s && !s.charges ? p.secondaries.findIndex((o) => o.charges > 0) : -1, fire = !away && !turn && d < reach && off < cone * DEG;
    sim.step(DT, controls(sim, { aimDir: aim.clone(), aimUp: UP, throttle: 1, boost: height > 18 && (Boolean(turn) || d > 600), fire, secondary: !away && d < reach && s && loaded < 0 && !letGo(s), select: loaded < 0 ? null : loaded })); // (an empty launcher for one that is loaded)
    if (w.mode === 'fight') woke ??= sim.time;
    // What begins now they notice, or not: the shell as its line stops.
    for (const name of Object.keys(lit)) if (name !== 'guns' && name !== 'shell' && name !== 'sweep' && lit[name] < 0 && w.attacks.lit[name] >= 0 && !w.core.ai.marks?.[name]?.on && rng.chance(notice)) warned.push({ name, at: sim.time + answered(name) + late });
    if (w.attacks.table.shell && !stopped && w.attacks.lines[0]?.stopped && !w.core.ai.marks?.shell?.on && rng.chance(notice)) warned.push({ name: 'shell', at: sim.time + Math.min(late, w.attacks.table.shell.hold) * 0.6 });
    if (w.attacks.table.sweep && !stopped && w.attacks.lines[0]?.stopped && !w.core.ai.marks?.sweep?.on && rng.chance(notice)) warned.push({ name: 'sweep', at: sim.time + Math.min(late, w.attacks.table.sweep.hold) });
    const events = sim.drainEvents();
    see?.(sim, events);
    for (const e of events) if (e.type === 'playerHit') by.hits = (by.hits ?? 0) + 1;
    const now = p.dmg.hull + p.dmg.shield;
    if (now < hull) { const from = sim.hurtYou.at > sim.time - 2 * DT ? 'walker' : 'crash'; by[from] = (by[from] ?? 0) + hull - now; log?.(sim, hull - now, from); }
    low = Math.min(low, now / all);
    if (!p.alive || !w.core.alive) break;
    if (dist(w.core) > AWAY) away = false;
  }
  return { won: !w.core.alive, died: !p.alive, time: sim.time - (woke ?? 0), low, by, sim };
}

const CIRCLE = 40; // as wide as this
/** Where heldAt circles (its middle): `out` from the walker of `sim`, `round` from its front, `up` over the ground. */
function placeAt(sim, { out, round, up }) {
  const { gait } = sim.walker, a = gait.yaw + round, x = gait.pos[0] - Math.sin(a) * out, z = gait.pos[2] - Math.cos(a) * out, high = sim.terrain.surfaceAt;
  let top = high(x, z);
  for (let k = 0; k < 24; k++) top = Math.max(top, high(x + Math.cos(k * 15 * DEG) * CIRCLE, z + Math.sin(k * 15 * DEG) * CIRCLE)); // over all the ground it circles
  return new Vector3(x, top + up, z);
}
/** Whether a gun of yours at that place has a straight shot, over the ground, at its core or any of its knees: from behind a hill neither hurts the other. */
export function shootsFrom({ seed = 1, sector = 5, walker = 'siege', ...place }) {
  const sim = walkerGround({ seed, sector, walker }), at = placeAt(sim, place), w = sim.walker, on = new Vector3();
  return [w.core, ...w.knees].some(({ flight: { position: to } }) => {
    for (let k = 0; k < 1; k += 0.004) if (on.lerpVectors(at, to, k).y < sim.terrain.surfaceAt(on.x, on.z)) return false;
    return true;
  });
}
/**
 * How much of a whole shield and hull a ship circling at one place loses in a minute there: `out` from its middle, `round` from
 * its front (radians), `up` over the ground, in a circle CIRCLE round at 45 a second, never dodging. `down`: with it on its knees; `guns`: these of its guns (by number) shot out.
 */
export function heldAt({ out, round, up, down = false, seed = 1, sector = 5, seconds = 60, walker = 'siege', guns = [] }) {
  const sim = walkerGround({ seed, sector, level: 3, walker });
  const w = sim.walker, p = sim.player, f = p.flight, all = p.dmg.hullMax + p.dmg.shieldMax, { x, y, z } = placeAt(sim, { out, round, up });
  let lost = 0;
  if (down) for (let k = 0; k < 3; k++) w.down(Object.assign(w.knees[(k * 2) % w.knees.length + (k * 2 >= w.knees.length ? 1 : 0)], { alive: false }), 'player');
  for (const i of guns) w.down(Object.assign(w.guns.filter(Boolean)[i], { alive: false }), 'player');
  const R = CIRCLE, V = 45;
  for (let t = -3; t < seconds; t += DT) {
    const c = (t * V) / R, dir = new Vector3(-Math.sin(c), 0, Math.cos(c));
    f.position.set(x + Math.cos(c) * R, y, z + Math.sin(c) * R);
    f.velocity.copy(dir).multiplyScalar(V);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), dir);
    const was = p.dmg.hull + p.dmg.shield;
    p.dmg.regenTimer = 9; // counted whole
    w.takes(w.core, 'player'); // it is being shot at, and so does not forget you
    sim.step(DT, controls(sim, { aimDir: dir, aimUp: UP }));
    if (t >= 0 && sim.hurtYou.at === sim.time) lost += Math.max(0, was - p.dmg.hull - p.dmg.shield); // (its legs, flown into, are not its fire)
    p.dmg.hull = p.dmg.hullMax;
    p.dmg.shield = p.dmg.shieldMax;
    p.alive = true;
    sim.drainEvents();
  }
  return lost / all;
}

// ---------- its fight taken apart: walkerfight.test.js, walkerkeep.test.js ----------

/** A desert at sector `number` with walker `walker` on it, its fliers and ground guns cleared away unless `whole`. */
export function ground({ seed = 1, number = 8, whole = false, walker = 'siege', ...over } = {}) {
  const sim = createSim({ seed, sector: { number, curve: number, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0 }, surface: { biome: 'desert', walker, airfield: false }, ...over });
  assert.ok(sim.walker, 'no walker');
  if (!whole) for (const e of [...sim.enemies]) if (!sim.walker.has(e) && !e.required) e.alive = false;
  sim.drainEvents();
  return sim;
}
/** `seconds` of the sim, you held at `at(t)` if given (no hit moves you); every event. */
export function hold(sim, seconds, at = null, each = null) {
  const events = [], p = sim.player.flight;
  for (let t = 0; t < seconds; t += DT) {
    if (at) { p.position.copy(at(t)); p.velocity.set(0, 0, 0); }
    if (at) sim.player.dmg.hull = sim.player.dmg.hullMax;
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    events.push(...now);
    if (each?.(now) === true) break;
  }
  return events;
}
/** Your hands off the ship. */
hold.still = (sim) => controls(sim);
export const told = (events, what) => events.filter((e) => e.type === 'walker' && e.what === what);
/** A place `out` from its middle, `round` from its front (radians), `up` over the ground there. */
export function by(sim, out, round = 0, up = 60) {
  const { gait } = sim.walker, a = gait.yaw + round, x = gait.pos[0] - Math.sin(a) * out, z = gait.pos[2] - Math.cos(a) * out;
  return new Vector3(x, sim.terrain.surfaceAt(x, z) + up, z);
}
/** One shot of yours, `damage`, on `part` from just off it. */
export function strike(sim, part, damage, damageKind = null) {
  const at = part.flight.position, out = at.clone().sub(sim.walker.body.flight.position).setY(0).normalize().multiplyScalar(part.radius + 6).add(new Vector3(0, part.radius * 0.7 + 4, 0)).add(at);
  sim.projectiles.spawn({ pos: out, vel: at.clone().sub(out).normalize().multiplyScalar(300), damage, owner: 'player', life: 0.3, radius: 0.6, damageKind });
}
export const far = (sim) => { const at = by(sim, 700, 0, 300); return () => at; };
