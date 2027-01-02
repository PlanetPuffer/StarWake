// A battle on the ground (src/sim/groundwar.js) for the tests and the tools: `warSim`, one a pilot has just flown down to.
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';
import { shipStats, trackIds } from '../src/sim/progress.js';
import { DEFAULT_LOADOUT, mergeLoadout } from '../src/sim/loadout.js';
import { THEIRS, YOURS } from '../src/sim/warair.js';
import { PLACES_OF } from '../src/sim/vehicles.js';
import { LARGER } from '../src/sim/groundwar.js';
import { outlineOf } from './vehiclekit.js';
import { RIVAL_SATS } from '../src/gen/rivalsatplan.js';
import { satSize } from '../src/sim/rivalsat.js';

/** A pilot's fittings and ship with everything on it at `level`, the gun `primary` and the launchers `secondary` (one, or several by commas): `{ loadout, fleet }`, for `warSim`. */
export const fitted = (level, { primary = 'pulse', secondary = 'seeker' } = {}) => ({
  loadout: mergeLoadout({ primary: { id: primary, level }, secondaries: secondary.split(',').map((id) => ({ id, level })), secondarySlots: secondary.split(',').length, shield: { id: 'standard', level } }),
  fleet: { wayfarer: { secondarySlots: secondary.split(',').length, moduleSlots: 1, tracks: Object.fromEntries(trackIds('wayfarer').map((t) => [t, level])) } },
});
/** Armies that never run out, a squad every nine seconds as there is room, any kind from the first: for what a test asks of a battle under way, whoever wins it. The game's own come in waves (warforces.js). */
export const ENDLESS = Object.freeze({ yours: [4, 1, 90], theirs: [4, 1, 90], pace: Object.freeze({ lasts: 50, breath: [0, 0], share: 0, apart: 9 }), comesIn: {} });
/** (`above`: a satellite of theirs over it, left 'whole', 'spent' or 'broken' (satbelow.js).) The battle of `seed` at `sector`, `side` against the other navy, `role` as fronts.js FRONT_PLACES has them; `walker`: a great walker leads theirs (true, or its shape); `forces`: null for the squads and waves the game sends; `ship`: another than a plain Wayfarer (progress.js shipStats). */
export const warSim = ({ seed = 5, sector = 5, side = 'compact', role = 'push', biome = 'desert', walker = false, forces = ENDLESS, loadout, fleet = {}, ship = null, first = false, hired = null, above = null, country = null } = {}) => createSim({
  seed, ...(loadout && { loadout: { ...DEFAULT_LOADOUT, ...loadout } }), ship: ship ?? shipStats({ ship: 'wayfarer', shipSeed: 0, fleet, mastery: {}, side: hired ? null : side, standing: {} }), surface: { biome, ...(country && { country }) },
  sector: { number: sector, curve: sector, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0, front: { theirs: (hired ?? side) === 'compact' ? 'hegemony' : 'compact', ...(hired && { hired }), role, walker, forces, first }, ...(above && { below: { design: RIVAL_SATS[(hired ?? side) === 'compact' ? 'hegemony' : 'compact'][satSize(sector)].design, state: above } }) },
});

/** The places the vehicles of army `a` take of its twelve: a heavy one two. */
export const placesOf = (a) => a.driven.list.reduce((n, v) => n + (PLACES_OF[v.kind] ?? 1), 0);

/** One with both armies whole and at it, and the air over them all but full: twelve places filled a side, each foremost tank with something to fire at. */
export function fullWar(seed, { DT = 1 / 60, seconds = 40 } = {}) {
  const sim = warSim({ seed, sector: 8 });
  sim.invincible = true;
  const { armies, air } = sim.groundFight;
  for (let i = 0; i < seconds / DT || armies.some((a) => placesOf(a) < 12) || air.theirs.length + air.ours.length < THEIRS + YOURS - 2; i++) {
    if (i > 200 / DT) return null;
    for (const a of armies) for (const { ship } of a.driven.list) ship.dmg.hull = 1e5; // (a great shell takes a whole hull at once, and with one gone there is no room for a squad)
    for (const list of [air.theirs, air.ours]) for (const e of list) if (e.alive) e.dmg.hull = e.dmg.hullMax = 1e5; // (your navy sends only so many)
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  for (const a of armies) for (const { ship } of a.driven.list) ship.dmg.hull = ship.dmg.hullMax;
  return sim;
}

/** You, going round over the front of `sim`'s battle, 130 up, as somebody who does nothing would: called before each step. */
export function circle(sim) {
  const { field: { at, places }, armies } = sim.groundFight, a = sim.time * 0.35, f = sim.player.flight, long = places.at(-1).u;
  const u = (armies[0].fore + long - armies[1].fore) / 2 - 150 + 200 * Math.cos(a), v = 200 * Math.sin(a), x = at.x(u, v), z = at.z(u, v), was = f.position.clone();
  f.position.set(x, sim.terrain.surfaceAt(x, z) + 130, z);
  f.velocity.copy(f.position).sub(was).multiplyScalar(60).clampLength(0, 90);
}

/** The hull of vehicle `v` on the ground as it is drawn in a battle (units): half its length and its width, and how far before its middle that of its hull lies. */
const hulls = new Map();
function hullBox(v) {
  const id = v.ship.plan.design;
  if (!hulls.has(id)) {
    const at = outlineOf(id), xs = at.map(([x]) => x), zs = at.map(([, z]) => z), [front, back] = [Math.min(...zs), Math.max(...zs)];
    hulls.set(id, { long: ((back - front) / 2) * LARGER, wide: Math.max(...xs) * LARGER, on: (-(back + front) / 2) * LARGER });
  }
  return hulls.get(id);
}
/** How far apart the hulls of vehicles `v` and `o` are, seen from above (units; below 0: one stands in the other). */
export function hullGap(v, o) {
  const [a, b] = [v, o].map((e) => { const h = hullBox(e), { x, z } = e.ship.flight.position; return { ...h, yaw: e.yaw, x: x - Math.sin(e.yaw) * h.on, z: z - Math.cos(e.yaw) * h.on }; }), dx = b.x - a.x, dz = b.z - a.z, round = Math.hypot(a.long, a.wide) + Math.hypot(b.long, b.wide);
  if (Math.hypot(dx, dz) > round + 3) return Math.hypot(dx, dz) - round;
  let gap = -Infinity;
  for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
    const x = Math.sin(yaw), z = Math.cos(yaw), reach = [a, b].reduce((n, e) => n + e.long * Math.abs(Math.sin(e.yaw) * x + Math.cos(e.yaw) * z) + e.wide * Math.abs(Math.cos(e.yaw) * x - Math.sin(e.yaw) * z), 0);
    gap = Math.max(gap, Math.abs(dx * x + dz * z) - reach);
  }
  return gap;
}

/** A battle stilled round one vehicle of `kind` of army `a`, which stands and fires while nobody else does anything: `{ sim, it (the vehicle), foes (`n` tanks of the other army), before(d, aside, up) (a place d before it), run(seconds, each) (its events) }`. */
export function alone(kind, a = 1, { n = 3, sector = 8, side = 'compact' } = {}) {
  let sim = null, it = null;
  for (let seed = 1; seed < 60 && !it; seed++) {
    sim = warSim({ sector, seed, side });
    it = sim.groundFight.armies[a].driven.list.find((v) => v.kind === kind);
  }
  const { armies, field: { at } } = sim.groundFight, own = armies[a], p = it.ship.flight.position, way = own.way, foes = own.foe.driven.list.filter((v) => v.kind === 'tank').slice(0, n).map((v) => v.ship);
  sim.invincible = true;
  for (const e of sim.enemies) if (e !== it.ship && !foes.includes(e)) e.alive = false;
  sim.projectiles.forEachActive((b) => sim.projectiles.kill(b));
  own.marks.length = 0;
  own.marks.push(...foes.map((e) => ({ e, kind: 'vehicle' })));
  it.war.squad.exchange = {};
  it.war.holds = Infinity;
  it.wait = it.lit = 0;
  if (it.salvo) it.salvo.timer = 0;
  for (const e of [it.ship, ...foes]) { e.dmg.hull = e.dmg.hullMax = 1e5; e.flight.velocity.set(0, 0, 0); }
  sim.groundFight.step = (dt) => own.driven.step(dt); // (nobody else is driven)
  const u0 = at.u(p.x, p.z), v0 = at.v(p.x, p.z);
  const before = (d, aside = 0, up = 6) => { const x = at.x(u0 + way * d, v0 + aside), z = at.z(u0 + way * d, v0 + aside); return p.clone().set(x, sim.terrain.surfaceAt(x, z) + up, z); };
  foes.forEach((e, i) => e.flight.position.copy(before(900 + 80 * i)));
  let you = before(0, 0, 900);
  const run = (seconds, each = null, more = {}) => {
    const events = [];
    for (let i = 0; i < seconds / DT; i++) {
      sim.player.flight.position.copy(you);
      sim.player.flight.velocity.set(0, 0, 0);
      each?.(i * DT);
      sim.step(DT, controls(sim, more));
      for (const e of sim.drainEvents()) events.push({ ...e, at: i * DT });
    }
    return events;
  };
  return { sim, it, foes, before, run, stay: (at) => { you = at; } };
}

/** The sky of battle `g` cleared: every ship and dropship of theirs in the air is down. A battle won on the ground is over only then (src/sim/lastfliers.js). */
export function clearSky(g) {
  for (const e of g.air.theirs) e.alive = false;
  for (const { ship } of g.landings) if (ship.side === g.theirs) ship.alive = false;
}
