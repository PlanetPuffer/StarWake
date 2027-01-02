// Whole ordinary surfaces flown by scripted hands, for tools/surfacefight.mjs and the planet ships' tests (not a test
// file): handskit.js's shooter with the ground under it, which it sees coming and climbs from, and which breaks off a dive.
// No great walker comes, nor a diving warship or a sky fortress (they are optional, and walkerfight.mjs, diverfight.mjs and fortfight.mjs have them). Their hull runs out as often as it may: it is
// filled again and the flight goes on, so every flight is flown to its end and what lands is counted whole.
import { hidden } from '../src/sim/greatguide.js';
import { Vector3 } from 'three';
import { hasDiver } from '../src/gen/diverloop.js';
import { hasFort } from '../src/gen/fortloop.js';
import { hasWalker } from '../src/gen/walkerpath.js';
import { shipHit } from '../src/sim/boss.js';
import { hostile } from '../src/sim/sides.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { RIVAL_SATS } from '../src/gen/rivalsatplan.js';
import { satSize } from '../src/sim/rivalsat.js';
import { DUEL_HANDS } from './duelkit.js';
import { roundPieces, shooter, squadronSim } from './handskit.js';
import { DT, controls, landed } from './simkit.js';

const UP = new Vector3(0, 1, 0);
const LOOKS = [0, 0.4, 0.8, 1.3, 1.9], NEAR = 30, CLOSE = 12; // they look along their way so far ahead (s), climb from ground nearer than this, and hard from this near
const DIVE = 120, OUT = 350;            // they pull out of a dive on a ground target this far from it, and climb away until this far off,
const TURN = 8, ROUND = 420;            // then fight the fliers within ROUND for up to this long, if there are any, and dive again
const SEEN = 600, GLANCE = 0.3;         // from this near they see whether something solid stands before their target, looking this often (s),
const SIDE = 260, EDGE = 15, EDGE_AHEAD = 150;            // and then make for the nearest place so far from it with a clear line, EDGE clear of what is solid
const POOL = 1e6;                       // held over their own hull, so that no hit ends the flight

/** The sim of a `biome` surface at sector `number`, seed `seed`, in open space or `held` a rival's ('rival1', the other navy's; 'rival2', the Bloom's); `wing`: with a beacon's wing beside you, the only one there is over a planet; `above`: a satellite of the holder's over it, left 'whole', 'spent' or 'broken' (satbelow.js); `airfield`: one with an airfield wherever it fits (true) or with none (false), else as it comes; `walker`: one that a great walker walks, else never. */
export function surfaceSim({ biome, number = 8, seed = 1, hands = 'average', side = 'compact', held = null, wing = false, walker = false, airfield, above = null, country = null, ...over }) {
  const natural = walker === true; // (a shape by its name is asked of the surface itself, as a debug key does)
  const level = DUEL_HANDS[hands]?.level ?? 3, item = (id) => ({ id, level });
  let sectorSeed = seed * 7919 + number;
  for (let tries = 0; (hasWalker(sectorSeed, number, biome) || hasDiver(sectorSeed, number, biome) || hasFort(sectorSeed, number, biome)) !== natural; sectorSeed += 104729) if (tries++ > 500) throw new Error(`no ${biome} world at sector ${number} ${natural ? 'has' : 'is without'} a walker of its own`);
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, []), sector: number, sectorSeed, boss: null, planet: true, leg: 'surface', spaceWaves: 0,
    twist: null, capital: null, battle: null, territory: held ? fillTerritory(held, side, side === 'hegemony' ? 'compact' : 'hegemony') : null,
    mix: { kind: 'solo' },
  };
  const options = sectorOptions(run, { biome, airfield, ...(typeof walker === 'string' && { walker }) });
  if (country) options.surface.country = country; // the laid out land of src/gen/places/, in place of the biome's own
  if (above) options.sector.below = { design: RIVAL_SATS[options.sector.territory.sides[0]][satSize(number)].design, state: above };
  const sim = createSim({
    ...options, ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }), ...over,
  });
  if (wing) landed(sim.callWing({ elite: false }));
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

const _to = new Vector3(), _p = new Vector3();
/** Whether nothing solid, a hull (but `aim`'s own) or the ground, stands `pad` or nearer to the way from `from` to `to`, short of `short` before it. */
export function clearWay(sim, from, to, short = 0, pad = 1, aim = null) {
  const d = from.distanceTo(to), k = d > short ? 1 - short / d : 0;
  _to.lerpVectors(from, to, k);
  if (sim.solidHulls.some((h) => (aim === null || h.id !== aim.id) && shipHit(h, from, _to, pad, 1) !== null)) return false;
  if (sim.greatPieces.length && hidden(sim.obstacleGrid, from, _to, pad)) return false;
  for (let s = 10; s < d * k; s += 10) if (_p.lerpVectors(from, to, s / d).y < sim.terrain.surfaceAt(_p.x, _p.z)) return false;
  return true;
}
const SIDES = [25, 45, 65].flatMap((up) => Array.from({ length: 8 }, (_, i) => new Vector3().setFromSphericalCoords(1, (90 - up) * Math.PI / 180, i * Math.PI / 4)));
/** The nearest place to your ship with a clear line onto ground target `e`, or null if there is none. */
export function sideOnto(sim, e) {
  const me = sim.player.flight.position;
  return SIDES.map((way) => e.flight.position.clone().addScaledVector(way, SIDE)).filter((at) => clearWay(sim, at, e.flight.position, e.radius, 4, e))
    .sort((a, b) => a.distanceTo(me) - b.distanceTo(me))[0] ?? null;
}
/** The way nearest `along`, turned to either side, that runs clear of everything solid for `far` from your ship. */
function openWay(sim, along, far) {
  const at = sim.player.flight.position, end = new Vector3(), way = new Vector3();
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
    way.copy(along).applyAxisAngle(UP, turn);
    if (clearWay(sim, at, end.copy(at).addScaledVector(way, far), 0, EDGE)) return way;
  }
  return way.copy(along);
}

/**
 * The controls of `hands` over a surface, a step at a time: `(sim) => controls`. They dive at the nearest target that no dome
 * covers (or at what holds the dome up), coming round to a side where nothing solid is in their way, climb away from it by an
 * open way, fight the fliers near them for a while, and dive again. `straight`: they never come round, and fire into what stands
 * before it. `field`: they go for an airfield 'first', or leave it for 'last'. `wants(e)`: whether they dive at `e`, in place of all that; `turn`: how long they fight the fliers after a dive. They never hide in a cloud, nor turn out of a hazard.
 */
export function surfacePilot(hands, seed, { straight = false, field = null, wants = null, turn = TURN } = {}) {
  const way = new Vector3(), away = new Vector3(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  let leaves = null, fights = 0, now = null, looked = -1, side = null;
  const holds = (d, e) => d.sources?.some((s) => s.id === e.id);
  const covered = (e) => now.domes.some((d) => d.up && flat(d.center, e.flight.position) < d.radius && !(holds(d, e) && flat(d.center, e.flight.position) > d.radius));
  const turnOf = (e) => field === null || !now.airfield?.e.alive || (field === 'first') === (e === now.airfield.e) || (field === 'last' && !now.enemies.some((o) => o.alive && o.objective && o !== now.airfield.e));
  const wanted = wants ?? ((e) => e.grounded && turnOf(e) && (e.objective || now.domes.some((d) => d.up && holds(d, e))) && !covered(e));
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
      if (leaves) away.copy(openWay(sim, f.velocity.clone().setY(0).normalize().setY(0.45).normalize(), 180));
    } else if (leaves && leaves.flight.position.distanceTo(f.position) > OUT) [leaves, fights] = [null, sim.time + turn];
    const foe = shoots.foe();
    if (sim.time >= looked + GLANCE) {
      looked = sim.time;
      side = !straight && !leaves && foe?.grounded && foe.flight.position.distanceTo(f.position) < SEEN && !clearWay(sim, f.position, foe.flight.position, foe.radius, 1, foe) ? sideOnto(sim, foe) : null;
    }
    if (leaves) {
      way.copy(away);
      side = null;
    } else if (side) way.copy(side).sub(f.position).normalize();
    roundPieces(sim, way, EDGE_AHEAD); // a great hull across it: round that
    const low = clearOfGround(sim, way);
    return controls(sim, { ...c, aimDir: way.clone(), aimUp: UP, throttle: leaves || side ? 1 : c.throttle, fire: c.fire && !leaves && !side, boost: c.boost && low > NEAR });
  };
}

/**
 * One surface flown until its last target falls or `cap` seconds: `{ time, done, taken, downs, crashes, by, met, felled, sim }`:
 * `taken`, the shield and hull lost to fire, `by` role; `downs`, how often that emptied the hull; `met` and `felled`, the ships that
 * flew in and those shot down, by role; `each(sim, events)`, told of every step.
 */
export function flySurface({ hands = 'average', seed = 1, cap = 900, straight = false, field = null, pilot = surfacePilot(hands, seed, { straight, field }), each = null, ...with_ }) {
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
