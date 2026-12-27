// Whole ordinary surfaces flown by scripted hands, for tools/surfacefight.mjs and the planet ships' tests (not a test
// file): handskit.js's shooter with the ground under it, which it sees coming and climbs from, and which breaks off a dive.
// No great walker comes (they are optional, and walkerfight.mjs has them). Their hull runs out as often as it may: it is
// filled again and the flight goes on, so every flight is flown to its end and what lands is counted whole.
import { Vector3 } from 'three';
import { hasWalker } from '../src/gen/walkerpath.js';
import { hostile } from '../src/sim/sides.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { DUEL_HANDS } from './duelkit.js';
import { matesAt, shooter, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

const UP = new Vector3(0, 1, 0);
const LOOKS = [0, 0.4, 0.8, 1.3, 1.9], NEAR = 30, CLOSE = 12; // they look along their way so far ahead (s), climb from ground nearer than this, and hard from this near
const DIVE = 120, OUT = 350;            // they pull out of a dive on a ground target this far from it, and climb away until this far off,
const TURN = 8, ROUND = 420;            // then fight the fliers within ROUND for up to this long, if there are any, and dive again
const POOL = 1e6;                       // held over their own hull, so that no hit ends the flight

/** The sim of a `biome` surface at sector `number`, seed `seed`, in open space or `held` a rival's ('rival1'); `wing` mates beside you. */
export function surfaceSim({ biome, number = 8, seed = 1, hands = 'average', side = 'compact', held = null, wing = 0, ...over }) {
  const level = DUEL_HANDS[hands]?.level ?? 3, item = (id) => ({ id, level }), mates = wing ? matesAt(side, 'regular', wing, seed) : [];
  let sectorSeed = seed * 7919 + number;
  while (hasWalker(sectorSeed, number, biome)) sectorSeed += 104729;
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], mates), sector: number, sectorSeed, boss: null, planet: true, leg: 'surface', spaceWaves: 0,
    twist: null, capital: null, battle: null, territory: held ? fillTerritory(held, side, side === 'hegemony' ? 'compact' : 'hegemony') : null,
    mix: wing ? { kind: 'squadron', role: 'attack', wing } : { kind: 'solo' },
  };
  const sim = createSim({
    ...sectorOptions(run, { biome }), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }), ...over,
  });
  return sim;
}

/** `way` (a unit vector, changed) tipped up when the ground comes near on the path of your ship in `sim`: how high over it that path stays. */
export function clearOfGround(sim, way) {
  const f = sim.player.flight, { terrain } = sim;
  let low = Infinity;
  for (const t of LOOKS) low = Math.min(low, f.position.y + f.velocity.y * t - terrain.surfaceAt(f.position.x + f.velocity.x * t, f.position.z + f.velocity.z * t));
  if (low < NEAR) way.setY(Math.max(way.y, low < CLOSE ? 1.5 : 0.5)).normalize();
  return low;
}

/**
 * The controls of `hands` over a surface, a step at a time: `(sim) => controls`. They dive at the nearest target that no dome
 * covers (or at what holds the dome up), climb away from it, fight the fliers near them for a while, and dive again.
 */
export function surfacePilot(hands, seed) {
  const way = new Vector3(), away = new Vector3(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let leaves = null, fights = 0, now = null;
  const holds = (d, e) => d.sources?.some((s) => s.id === e.id);
  const covered = (e) => now.domes.some((d) => d.up && flat(d.center, e.flight.position) < d.radius && !(holds(d, e) && flat(d.center, e.flight.position) > d.radius));
  const wanted = (e) => e.grounded && (e.objective || now.domes.some((d) => d.up && holds(d, e))) && !covered(e);
  const near = (e) => !e.grounded && e.flight.position.distanceTo(now.player.flight.position) < ROUND;
  const shoots = shooter(DUEL_HANDS[hands], seed, { hunts: true, takes: (e) => (now.time < fights ? near(e) : wanted(e)) });
  return (sim) => {
    now = sim;
    const f = sim.player.flight;
    if (sim.time < fights && !sim.enemies.some((e) => e.alive && !e.friendly && near(e))) fights = 0;
    const c = shoots(sim);
    way.copy(c.aimDir);
    if (!leaves && sim.time > fights) {
      leaves = sim.enemies.find((e) => e.alive && wanted(e) && e.flight.position.distanceTo(f.position) < DIVE) ?? null;
      if (leaves) away.copy(f.velocity).setY(0).normalize().setY(0.45).normalize();
    } else if (leaves && leaves.flight.position.distanceTo(f.position) > OUT) [leaves, fights] = [null, sim.time + TURN];
    if (leaves) way.copy(away);
    const low = clearOfGround(sim, way);
    return controls(sim, { ...c, aimDir: way.clone(), aimUp: UP, throttle: leaves ? 1 : c.throttle, fire: c.fire && !leaves, boost: c.boost && low > NEAR });
  };
}

/**
 * One surface flown until its last target falls or `cap` seconds: `{ time, done, taken, downs, crashes, by, met, felled, sim }`:
 * `taken`, the shield and hull lost to fire, `by` role; `downs`, how often that emptied the hull; `met` and `felled`, the ships that
 * flew in and those shot down, by role; `each(sim, events)`, told of every step.
 */
export function flySurface({ hands = 'average', seed = 1, cap = 900, pilot = surfacePilot(hands, seed), each = null, ...with_ }) {
  const sim = surfaceSim({ hands, seed, ...with_ }), p = sim.player, whole = p.dmg.hullMax, met = {}, felled = {}, by = {}, seen = new Map();
  let hull = whole, taken = 0, downs = 0, crashes = 0, done = false;
  p.dmg.hullMax = whole + POOL;
  for (let i = 0; i < cap / DT; i++) {
    p.dmg.hull = hull + POOL;
    const shield = p.dmg.shield, was = p.dmg.hull;
    sim.step(DT, pilot(sim));
    const events = sim.drainEvents(), lost = Math.max(0, was - p.dmg.hull) + Math.max(0, shield - p.dmg.shield);
    each?.(sim, events);
    if (!p.alive || lost > 1000) { // into the ground at full speed: set back over it, whole
      crashes++;
      Object.assign(p, { alive: true });
      p.flight.position.y = sim.terrain.surfaceAt(p.flight.position.x, p.flight.position.z) + 120;
      p.dmg.shield = shield;
      p.dmg.hull = was;
    } else if (lost > 0 && sim.hurtYou.at > sim.time - 2 * DT) {
      const who = sim.enemies.find((e) => e.id === sim.hurtYou.by)?.role ?? 'gone';
      taken += lost;
      by[who] = (by[who] ?? 0) + lost;
    }
    hull = Math.min(whole, p.dmg.hull - POOL);
    if (hull <= 0) { downs++; hull = whole; }
    for (const e of sim.enemies) if (!e.grounded && !e.mount && hostile(e.side, p.side) && !e.friendly && !seen.has(e)) { seen.set(e, true); met[e.role] = (met[e.role] ?? 0) + 1; }
    for (const [e, up] of seen) if (up && !e.alive) { seen.set(e, false); felled[e.role] = (felled[e.role] ?? 0) + 1; }
    if (sim.objective?.done) { done = true; break; }
  }
  return { time: sim.time, done, taken, downs, crashes, by, met, felled, sim };
}
