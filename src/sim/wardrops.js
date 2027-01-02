// The dropships of a battle on the ground (the ground war design, §3d): some of either army's squads come down in one, behind the
// foremost place their side holds and off the lanes; let out, it lifts off and leaves. One shot down with its load aboard takes that with it.
// How one flies down and up is dropships.js and what is shot off it lander.js, both as over your base; when they come is warforces.js, and groundwar.js runs this.
import { Quaternion, Vector3 } from 'three';
import { APART, PLACES } from '../gen/battlefield.js';
import { createDropships, createLanding } from './dropships.js';
import { OPENS, SHUT, fitOut, setAct, shieldFails } from './lander.js';
import { wayOut } from './vehicles.js';
import { warSquadOf } from './smallforce.js';
import { squadOf } from './vehicles.js';
import { DROPS, SQUAD } from './warforces.js';

/** Where one comes down: so far behind its side's foremost place, so far off the middle, past where squads drive, its nose toward the front and turned inward by so much (radians). */
export const LANDS = Object.freeze({ behind: [150, 250], off: [275, 325], inward: [0.7, 1.25] });
/** The most of a side that have yet to unload: theirs, yours. */
export const DROPS_MOST = Object.freeze({ theirs: 2, yours: 1 });

const TRIES = 40;                              // places looked at for one
const UNEVEN = 9;                              // units: the ground under one rises and falls by no more than this…
const UNDER = Object.freeze([42, 52]), AT = [-1, -0.5, 0, 0.5, 1]; // …so far to either side of its middle, and before and behind it, looked at in so many places each way
const NEXT = 135, ROOM = 75, WALKS = [260, 600]; // it keeps this far from another and from a crawler, from a vehicle or a post, and from a great walker, whose way it lies beside on the strip's broad side
const ROUND = [0.35, -0.35, 0.8, -0.8, 0];     // it comes from behind its side, so far round to one side or the other (radians): from where the air is clearest
const LEAVES = Object.freeze({ after: 7, back: 700, up: 330 }); // empty and in the air, it makes for so far behind, so high, and jumps out after so long (s)

const NOSE = new Vector3(0, 0, -1), UP = new Vector3(0, 1, 0);

/**
 * `war`: `{ armies (yours first), places, field, squads (warsquads.js), crawlers() (those there are), walker() (its body, or null) }` as groundwar.js has them; `size`: how many times as large as those over your base they are.
 * `world`: `{ sim, emit, open(p) (is there room in the air at p), dropship(side, at, facing) (one made), flee(ship) (it jumps out) }`; `came(ship, a)`: one of army `a`'s has set out.
 */
export function createWarDrops({ sim, emit, open, dropship, flee }, { armies, places, field: { at, side: broad, road, ways, heading }, squads, crawlers, walker, size }, { rng, came }) {
  const ground = (x, z) => sim.terrain.surfaceAt(x, z), along = (a, u) => (a.way > 0 ? u : (PLACES - 1) * APART - u); // (each army counts from its own end)
  const landings = [], ahead = new Vector3(Math.sin(heading), 0, -Math.cos(heading)), right = new Vector3(Math.cos(heading), 0, Math.sin(heading));

  const RIDE = warSquadOf(squadOf(0, [DROPS.third])).length;
  /** Where each of a squad of `a` leaves the ramp of one that stands as `pose`: `[{ u (along its own way), v }]`. */
  const rampEnds = (a, pose) => Array.from({ length: RIDE }, (_, i) => { const { x, z } = wayOut({ side: a.side, size }, pose, i, RIDE).at(-1); return { u: along(a, at.u(x, z)), v: at.v(x, z) }; });
  /** By how much the ground rises and falls under one at (x, z) with its nose along `nose`. */
  function uneven(x, z, nose) {
    let low = Infinity, high = -Infinity;
    for (const p of AT) for (const q of AT) {
      const y = ground(x - nose.z * p * UNDER[0] + nose.x * q * UNDER[1], z + nose.x * p * UNDER[0] + nose.z * q * UNDER[1]);
      low = Math.min(low, y);
      high = Math.max(high, y);
    }
    return high - low;
  }
  /** Whether nothing stands, walks or comes down near (x, z), `beside` the great walker's way or not. */
  function clear(x, z, beside) {
    const near = (e, d) => Boolean(e?.alive) && Math.hypot(e.flight.position.x - x, e.flight.position.z - z) < d;
    return !landings.some(({ ship, spot }) => ship.alive && Math.hypot(spot.x - x, spot.z - z) < NEXT) && !armies.some((a) => a.driven.list.some((v) => near(v.ship, ROOM)))
      && !places.some((p) => near(p.gun, ROOM) || near(p.bunker, ROOM)) && !crawlers().some((c) => near(c.ship, NEXT)) && !near(walker(), WALKS[Number(beside)]);
  }
  /** Where the next of `a` comes down, the most level place there is of those looked at: `{ x, z, nose }`; null with none, or no place its side holds. */
  function spotFor(a) {
    const held = places.filter((p) => p.side === a.side).map((p) => along(a, p.u));
    if (!held.length) return null;
    const found = [];
    for (let i = 0; i < TRIES; i++) {
      const s = rng.chance(0.5) ? 1 : -1, u = along(a, Math.max(...held) - rng.range(...LANDS.behind)), v = s * rng.range(...LANDS.off), turn = rng.range(...LANDS.inward);
      const x = at.x(u, v), z = at.z(u, v), nose = new Vector3().addScaledVector(ahead, a.way * Math.cos(turn)).addScaledVector(right, -s * Math.sin(turn)), by = uneven(x, z, nose);
      if (by < UNEVEN && clear(x, z, road !== null && s === broad)) found.push({ x, z, nose, by });
    }
    return found.sort((p, q) => p.by - q.by).find(({ x, z, nose }) => {
      const outs = rampEnds(a, { position: new Vector3(x, 0, z), quaternion: new Quaternion().setFromUnitVectors(NOSE, nose) });
      return outs.every((o) => ways.open(along(a, o.u), o.v)) && outs.every((o) => squads.finds(a, o));
    }) ?? null;
  }

  /** One carrier an army: how its ships fly down and up. */
  const carriers = new Map(armies.map((a) => [a, createDropships({
    emit: (ev) => emit({ ...ev, by: a.side }), ground, clear: open, rng,
    dropship(p, facing) { const ship = dropship(a.side, p, facing); fitOut(ship, a.side, a.driven.load()); return ship; },
    bearings: () => ROUND.map((turn) => { const back = ahead.clone().multiplyScalar(-a.way).applyAxisAngle(UP, turn); return Math.atan2(back.z, back.x); }),
    setDown(k) {
      const { ship } = k, { cargo } = ship.lander, form = squads.letOut(a, rampEnds(a, ship.flight), cargo.all.map(({ kind }) => kind));
      k.squad = a.driven.setDown('end', k.spot, cargo, ship, 0);
      squads.joins(a, form, k.squad);
      ship.lander.cargo = null;
      ship.loaded = false;
      k.landed(k.squad);
    },
    stand: { opens: OPENS, shut: SHUT, pose: setAct, inside: (k) => k.squad.some(a.driven.aboard), faces: (k, out) => out.copy(k.spot.nose) },
  })]));
  const loaded = (k) => !k.out && k.ship.alive;
  /** What `k` still carries is lost with it. */
  function unload(k) {
    k.ship.lander.cargo = null;
    k.ship.loaded = false;
    Object.assign(k, { out: true, squad: [] });
  }

  return {
    /** All that have come and still fly or stand, `{ a, ship, spot, phase (dropships.js), out }`. */
    landings,
    /** Whether another of `a` may set out now. */
    room(a) { let n = 0; for (const k of landings) if (k.a === a && loaded(k)) n++; return n < (a.prey ? DROPS_MOST.yours : DROPS_MOST.theirs); },
    /** How many places those of `a` on their way down take. */
    aboard(a) { let n = 0; for (const k of landings) if (k.a === a && loaded(k)) n += SQUAD; return n; },
    /** The one of `a` that settles, stands or lifts off, or null. */
    down(a) { for (const k of landings) if (k.a === a && k.ship.alive && k.phase !== 'glide' && k.phase !== 'landed') return k.ship; return null; },
    /** A squad of `a` sets out in one (its army's next: vehicles.js `load`), `landed(all)` as it is let out; whether there was ground for it. */
    send(a, landed) {
      const spot = spotFor(a);
      if (!spot) return false;
      const k = Object.assign(createLanding(spot), { a, landed, squad: [], gone: 0 });
      carriers.get(a).send(k);
      k.ship.loaded = true; // (for its bracket: ui/hud.js)
      landings.push(k);
      came(k.ship, a);
      return true;
    },
    /** `ship` is shot down, or (`spill`) the deck its load stands on is shot off it: how many places and how many vehicles went with it. */
    fell(ship, spill = false) {
      const k = landings.find((l) => l.ship === ship);
      if (!k || k.out) return { places: 0, vehicles: 0 };
      const vehicles = k.ship.lander.cargo.all.length;
      unload(k);
      if (spill) carriers.get(k.a).leave(k);
      return { places: SQUAD, vehicles };
    },
    /** The battle is over: whoever still has its load aboard turns back. */
    ends() {
      for (const k of landings) if (loaded(k)) { carriers.get(k.a).leave(k); k.out = true; k.ship.loaded = false; }
    },
    step(dt) {
      for (let i = landings.length - 1; i >= 0; i--) {
        const k = landings[i], { ship, a, spot } = k;
        carriers.get(a).step(k, dt);
        if (!ship.alive) { landings.splice(i, 1); continue; }
        if (shieldFails(ship)) emit({ type: 'landerShield', id: ship.id, pos: ship.flight.position.clone() });
        if (k.phase !== 'landed') continue;
        if (k.gone === 0) ship.bound = new Vector3(spot.x, ground(spot.x, spot.z) + LEAVES.up, spot.z).addScaledVector(ahead, -a.way * LEAVES.back);
        if ((k.gone += dt) > LEAVES.after) flee(ship);
      }
    },
  };
}
