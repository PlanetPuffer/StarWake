// What the Bloom lands in its attack on your base (the design of its attack on Cairn, sections 3 and 4): shell pods that fall
// from far over it on every side at once, drill themselves in, stand a moment and open, and a pack of soldiers climbs out of
// each (packs.js). It can be shot as it falls, as it drills, and as it opens. It answers the fight (basefight.js) as basedrops.js does.
import { Quaternion, Vector3 } from 'three';
import { LANDINGS, OUTPOSTS, WAYS } from '../gen/baseplan.js';
import { shuffled } from './baseattack.js';
import { openAt } from './basevehicles.js';
import { hypot2 } from './hypot.js';
import { createPacks } from './packs.js';
import { meets } from './stops.js';

/** A pod's life in seconds: a spark far up and out of reach, in reach as it falls, drilling itself in, standing, and between two soldiers out of it; then its shell stands empty. */
export const POD_TIME = Object.freeze({ far: 9, falls: 5, drills: 3, stands: 1, out: 0.6, shell: 25 });
/** How fast it falls (units a second), how far off straight down (radians). */
export const POD_FALL = Object.freeze({ speed: 170, lean: [0.2, 0.5] });
/** Where one lands: so far from the tower, so far to either side of the way it stands by, so much open ground about it, and so far off your outposts. */
export const POD_LANDS = Object.freeze({ near: 330, far: 480, aside: [10, 26], half: 11, post: 150 });
/** How much its landing takes of whoever is within `reach` of it. */
export const POD_UNDER = Object.freeze({ harm: 25, reach: 9 });
/** The most soldiers on the ground at once: a pod whose own would be more waits. */
export const BELLS_MOST = 36;
/**
 * What a hit by the base takes of a pod and of a soldier, of its damage (as baseguns.js BASE_FIRE and SPOTTED_FIRE are for a navy's armour): by a gun of it, by one on whom you have
 * hit, by a ship of its own. So that a raid of them is as hard as a navy's (tests/tools/basefight.mjs --by bloom).
 */
export const POD_ARMOUR = Object.freeze({ gun: 0.16, spotted: 0.12, ship: 0.05 });
export const BELL_ARMOUR = Object.freeze({ gun: 0.002, spotted: 0.05, ship: 0.002 });

const SIDES = Object.freeze([...new Set(WAYS.map(({ from }) => from))]);
const UP = new Vector3(0, 1, 0), _was = new Vector3();

/**
 * A place for a pod on side `side` of the base, `{ x, z, w }`, beside its way number `w`: open ground outside the wall, off the guns, the outposts and what `shut(x, z)` says; null with none found. `taken`: the places others have.
 */
export function placeFor(rng, side, taken = [], shut = () => false) {
  const ways = WAYS.map((way, w) => ({ way, w })).filter(({ way }) => way.from === side);
  for (let tries = 0; tries < 60; tries++) {
    const { way, w } = rng.pick(ways), [[ax, az], [bx, bz]] = way.points, long = hypot2(bx - ax, bz - az), k = rng.next(), aside = rng.range(...POD_LANDS.aside) * (rng.chance(0.5) ? 1 : -1);
    const x = ax + (bx - ax) * k - ((bz - az) / long) * aside, z = az + (bz - az) * k + ((bx - ax) / long) * aside, off = hypot2(x, z);
    if (off < POD_LANDS.near || off > POD_LANDS.far || !openAt(x, z, POD_LANDS.half) || shut(x, z)) continue;
    if (OUTPOSTS.some((o) => hypot2(x - o.x, z - o.z) < POD_LANDS.post) || taken.some((o) => hypot2(x - o.x, z - o.z) < 60)) continue;
    return { x, z, w };
  }
  return null;
}

/**
 * The pods of the Bloom's attack, in the waves of `list`, `each` soldiers in one; `stout`: how many times their usual hulls they have; `drives`: the base's ground (basevehicles.js baseGround). `world`: `{ sim, emit, pod(at, turn) (one made), soldier (packs.js), arms, open, under(at, reach, harm) (what is hit where one comes down), burst(dome, at, damage), gone(ship) }`.
 */
export function createBasePods(world, { list, each, stout = 1, drives, seed, rng: draws }) {
  const { sim, emit } = world, rng = draws.fork('pods'), landings = [], total = list.flat().length;
  const stoutened = (ship) => { ship.dmg.hull = ship.dmg.hullMax *= stout; return ship; };
  const force = createPacks({ sim, soldier: (...at) => stoutened(world.soldier(...at)), arms: world.arms, clear: world.open }, { ground: drives, rng: draws.fork('packs') }), { packs, list: soldiers } = force;
  let left = shuffled(rng, [...SIDES]), next = null;

  const domeOver = (x, z) => sim.domes.some((d) => d.yours && d.up && hypot2(x - d.center.x, z - d.center.z) < d.radius + POD_LANDS.half);
  /** The sides wave `w` comes down on: those the last ones left first, and no two on one while another is free. */
  function sidesOf(w) {
    const out = [];
    for (let i = 0; i < list[w].length; i++) {
      if (left.length === 0) left = [...shuffled(rng, SIDES.filter((s) => !out.includes(s))), ...out];
      out.push(left.shift());
    }
    return out;
  }
  next = sidesOf(0);

  /** Pod `k` is `t` s from where it lands, on its way down to it. */
  const fall = (k, t, out) => out.copy(k.at).addScaledVector(k.from, t * POD_FALL.speed);
  const loaded = (k) => k.inside > 0 && (k.phase === 'far' || k.ship.alive);
  const standing = (k) => loaded(k) || Boolean(k.pack?.bells.some((b) => b.ship.alive));
  const to = (k, phase, what = phase) => { Object.assign(k, { phase, t: 0 }); emit({ type: 'pod', what, id: k.ship.id, pos: k.ship.flight.position.clone(), side: k.on.id }); };

  function send(w) {
    const side = next.shift() ?? rng.pick(SIDES), others = landings.filter((k) => k.phase !== 'gone').map((k) => k.spot);
    const spot = [side, ...shuffled(rng, [...SIDES])].reduce((got, s) => got ?? placeFor(rng, s, others, domeOver), null) ?? { x: LANDINGS[0].x, z: LANDINGS[0].z, w: 0 };
    const lean = rng.range(...POD_FALL.lean), away = Math.atan2(spot.x, spot.z) + rng.range(-1.1, 1.1), from = new Vector3(Math.sin(lean) * Math.sin(away), Math.cos(lean), Math.sin(lean) * Math.cos(away));
    const at = new Vector3(spot.x, sim.terrain.surfaceAt(spot.x, spot.z), spot.z), turn = new Quaternion().setFromUnitVectors(UP, from).multiply(new Quaternion().setFromAxisAngle(UP, rng.range(0, 2 * Math.PI)));
    const k = { n: landings.length, wave: w, i: landings.filter((o) => o.wave === w).length, on: LANDINGS.find(({ id }) => id === WAYS[spot.w].from), spot, w: spot.w, at, from, turn, ship: null, phase: 'far', t: 0, inside: each, out: false, pack: null };
    k.ship = stoutened(world.pod(fall(k, POD_TIME.far + POD_TIME.falls, new Vector3()), turn));
    k.ship.hidden = true; // (no gun reaches so high, and nobody is told to try)
    k.at.y += k.ship.plan.foot;
    landings.push(k);
    to(k, 'far', 'sent');
  }

  /** It is shot apart, or bursts on a dome: all that was in it goes with it. */
  function breaks(k) {
    Object.assign(k, { lost: k.inside, inside: 0, out: true, broke: k.phase });
    if (k.pack) force.ends(k.pack);
    to(k, 'broken', 'breaks');
  }

  function falling(k) {
    const { flight: f } = k.ship, before = _was.copy(f.position), ahead = k.phase === 'far' ? POD_TIME.far - k.t + POD_TIME.falls : POD_TIME.falls - k.t;
    fall(k, Math.max(0, ahead), f.position);
    f.velocity.copy(k.from).multiplyScalar(-POD_FALL.speed);
    if (k.phase === 'far') return;
    for (const d of sim.domes) if (d.yours && d.up && meets(d, before, f.position) !== null) {
      world.burst(d, f.position.clone(), k.ship.dmg.hull);
      return void world.spent(k.ship, null);
    }
  }

  function lands(k) {
    const { ship } = k;
    ship.flight.position.copy(k.at);
    ship.flight.velocity.set(0, 0, 0);
    ship.grounded = true;
    to(k, 'drills', 'lands');
    world.under(k.at, POD_UNDER.reach, POD_UNDER.harm);
  }

  function step(k, dt) {
    const { ship } = k;
    if (k.phase === 'gone') return;
    k.t += ship.alive && k.phase !== 'far' && k.phase !== 'falls' && ship.stun > 0 ? 0 : dt; // (stunned, it drills and opens no further)
    if (k.phase === 'broken' || k.phase === 'shell') { if (k.t > POD_TIME.shell) k.phase = 'gone'; return; }
    if (!ship.alive) return;
    if (k.phase === 'far' || k.phase === 'falls') {
      falling(k);
      if (!ship.alive) return;
      if (k.phase === 'far' && k.t >= POD_TIME.far) { ship.hidden = false; to(k, 'falls'); }
      else if (k.phase === 'falls' && k.t >= POD_TIME.falls) lands(k);
    } else if (k.phase === 'drills' && k.t >= POD_TIME.drills) to(k, 'stands');
    else if (k.phase === 'stands' && k.t >= POD_TIME.stands) {
      k.pack = force.begin(k.n, k.w, k.spot, k.inside);
      to(k, 'opens');
    } else if (k.phase === 'opens' && k.t >= POD_TIME.out * (each - k.inside + 1)) {
      const mouth = ship.flight.position.clone().setY(sim.terrain.surfaceAt(k.spot.x, k.spot.z) + 5);
      k.inside--;
      emit({ type: 'pod', what: 'out', id: ship.id, pos: mouth, side: k.on.id });
      force.climbs(k.pack, mouth, k.inside === 0);
      if (k.inside > 0) return;
      k.out = true;
      to(k, 'shell', 'empty');
      world.gone(ship); // (an empty shell is nobody's mark)
    }
  }

  return {
    landings, vehicles: soldiers, packs,
    brings: [{ role: 'shellpod' }, { role: 'bell' }],
    /** What the HUD counts it as: what comes down, and what is on the ground. */
    names: Object.freeze(['POD', 'SOLDIER']),
    send,
    told: (w) => (next = sidesOf(w)),
    nextOn: () => null, // (no landing ground of a navy's: your outposts are not asked)
    /** Each pack's soldiers that are at the tower: they are told of as one. */
    each(say) { for (const pack of packs) if (pack.there) say(pack.bells.filter((b) => b.ship.alive && b.ship.atTower !== undefined).map((b) => b.ship), 'pack', pack); },
    up: () => landings.reduce((n, k) => n + (loaded(k) ? 1 : 0), 0),
    left: (waiting) => waiting + landings.reduce((n, k) => n + (loaded(k) ? k.inside : 0), soldiers.length) / each,
    spent: () => !landings.some(standing),
    tally() {
      const at = landings.reduce((n, k) => n + (loaded(k) ? k.inside : 0), soldiers.length);
      return { standing: landings.reduce((n, k) => n + (standing(k) ? 1 : 0), 0), room: (n) => at + n * each <= BELLS_MOST };
    },
    /** Of the pay for the force each pod has one share: what is still in it as it goes has its own part of that, and each soldier that is out his. */
    worth(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k) return (k.phase === 'broken' ? k.lost : k.inside) / each / total;
      return packs.some((p) => p.bells.some((b) => b.ship === ship)) ? 1 / each / total : 0;
    },
    fell(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k && k.phase !== 'broken') breaks(k);
    },
    spill: () => 0,
    /** What a hit by the base takes of `ship`, whose armour is its own (see POD_ARMOUR). */
    armour: (ship) => (ship.role === 'shellpod' ? POD_ARMOUR : BELL_ARMOUR),
    drive(dt) { force.step(dt); },
    step(dt) { for (const k of landings) step(k, dt); },
  };
}
