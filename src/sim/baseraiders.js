// The raiders of an attack on your base fought in space (basespace.js): that navy's whole roster at the sector, kept up all through the fight rather than a group now and then, so that it is two forces that
// meet. One of them at least is a heavy ship. Some fly beside the dropships, some by the cruiser, the rest go for whoever is nearest, you or the base's ships; two of those not on you at most for your satellite.
import { Vector3 } from 'three';
import { QUARRY_ROLES } from './ai.js';
import { DESTROYERS, isDestroyer } from './destroyer.js';
import { extraGroup } from './run.js';

/** By the size of the attack: a group is sent for as soon as fewer than `least` are up, and past that only beside a dropship or the cruiser, till there are `most`. With MANY of the base's ships up against them it is one more. */
export const RAIDERS_UP = Object.freeze({ raid: Object.freeze({ least: 3, most: 4 }), assault: Object.freeze({ least: 4, most: 6 }), siege: Object.freeze({ least: 4, most: 6 }) });
/** So many of the base's ships up are many. */
export const MANY = 5;
export const RAIDERS_MOST = Math.max(...Object.values(RAIDERS_UP).map(({ most }) => most));
/** The heavy ships, those of them a navy has at the sector (roleMix), and how often each comes beside the others. */
export const HEAVIES = Object.freeze({ gunboat: 3, frigate: 3, aegis: 2, tether: 2, striker: 3, gunner: 3 });
/** What a raider's shots do up here, of what they do elsewhere: there are so many more of them up at once than of a group now and then, and none is harmless. */
export const RAIDER_FIRE = 0.5;
/** …and they fire so many `shots`, then rest (s): the ones that hold a trigger down. A frigate's missiles, a sniper's or an Aegis's beam and a Tether's hold have pauses of their own. */
export const RAIDER_SALVOS = Object.freeze({ dart: Object.freeze({ shots: 4, rest: 1 }), strafer: Object.freeze({ shots: 8, rest: 1 }), gunboat: Object.freeze({ shots: 6, rest: 1.8 }) });
/** How many of them go for you at once, the nearest, with fewer than MANY of the base's ships up and with that many: the others fight those ships. With few up there are at most two beside you at four, one at two or three and none at one (baseships.js withYouOf). What has no choice (a sniper, a minelayer, an Aegis…: not in ai.js QUARRY_ROLES) is counted first, so more of those at once than this are all on you. */
export const ON_YOU = Object.freeze({ few: 2, many: 3 });
/** How much hull and shield they have, of a raider's elsewhere. */
export const RAIDER_HULL = 0.5;
/** What a kill of one pays, of what it does elsewhere: as they keep coming all through the fight, all of them together are to pay what a group now and then did, and the attack what its size says. */
export const RAIDER_PAY = 0.15;
/** So many of those that leave you alone go for your satellite, while it stands. */
export const ON_SAT = 2;
/**
 * A navy's destroyer among them (the destroyers design, §3): one, from sector `from`, `after` so many s by the size of the attack, in place of its heavies and the room
 * of `room` raiders. While it waits nobody else is sent till there is so much. A raid has places for hardly more than it and may be over in 45 s: there it is the first to come, or it mostly never would. It comes in `far` out, `high` over the planet and `aside`, and fights up there only: it never goes down after you.
 */
export const BIG = Object.freeze({ from: 7, after: Object.freeze({ raid: 0, assault: 45, siege: 45 }), room: 3, far: Object.freeze([900, 1150]), high: Object.freeze([300, 480]), aside: 350 });
/** Whether the attack brings it. `destroyers: false` is for the tests and tools that fly it without, to compare. */
export const bringsDestroyer = ({ by, destroyers = true }, sector) => destroyers && Object.hasOwn(DESTROYERS, by) && sector >= BIG.from;
const NOBODY = Object.freeze([]);
const LOOKS = 0.5;              // s between two looks at who those are
const FIRST = 4, SOON = Object.freeze([0.8, 2.2]); // s: the first of them after you arrive; and from a group till the next, or from when there is room
const BESIDE = Object.freeze({ dropships: 2, cruiser: 2, off: 55, ahead: 30, reach: 460, early: 0.4 }); // so many fly beside the dropships and by the cruiser, so far off to a side of theirs and ahead; they go for whoever comes within `reach` of it; and only a dropship with less than this of its way behind it is sent any
const COMES = Object.freeze({ far: [900, 1150], high: [120, 420], aside: 350 }); // the others: this far out along the way they come, over it and to a side

/** `e` has the hull of one that fights over the planet and pays as it does, below too once it has come after you: `by`, whom it flies beside. */
export function asRaider(e, by = null) {
  e.raider = { beside: by, leavesYou: false, paysShare: RAIDER_PAY };
  for (const k of ['hull', 'hullMax', 'shield', 'shieldMax']) e.dmg[k] *= RAIDER_HULL;
  for (const p of e.plates ?? NOBODY) p.left *= RAIDER_HULL;
}

/** `sim`; `mix`: the roles that navy flies; `together`, `room(role)`: how many of one come together and how much of the room for a ship each takes, where they are not run.js extraGroup's and all of it (baseroster.js raidersOf); `ups`: how many are up, where not RAIDERS_UP's; `size`; `way`, `across`, `out`: which way they come from, across that and up from the planet; `fly(role, count, { from, to })`; `dropships()`: those on their way, `[{ ship, gone, long }]`; `cruiser()`: theirs, or null; `ours()`: how many of the base's ships are up and fight, none that rises or goes home hurt (baseshipsup.js `up`); `sat()`: what of your satellite they go for, or null; `big`: their destroyer, or null: whether it is `due()`, and `bring()`, which makes it, or null with no place for it, and `joins(ship)`, told as it is one of them; `borne()`: whoever else of theirs flies here and takes room of a raider's, `[{ ship }]`. */
export function createRaiders({ sim, rng, mix, size, way, across, out, fly, dropships, cruiser, ours, sat = () => null, big = null, borne = () => NOBODY, ups = RAIDERS_UP[size], together = null, room = () => 1 }) {
  const { least, most } = ups, fliers = [], light = mix.filter(([role]) => !HEAVIES[role]), heavies = mix.filter(([role]) => HEAVIES[role]).map(([role]) => [role, HEAVIES[role]]), all = heavies.reduce((n, [, p]) => n + p, 0), heavy = heavies.map(([role, p]) => [role, p / all]);
  const roomOf = (role) => (isDestroyer(role) ? BIG.room : room(role));
  const near = [], { player } = sim, far = (e) => (QUARRY_ROLES.includes(e.role) ? e.flight.position.distanceToSquared(player.flight.position) : -1);
  let gap = FIRST, look = 0;

  /** Who goes for you from now on, and who leaves you to them (see ai.js pickQuarry). */
  function share() {
    const you = ours() >= MANY ? ON_YOU.many : ON_YOU.few;
    near.length = 0;
    near.push(...fliers);
    near.sort((a, b) => far(a) - far(b));
    near.forEach((e, i) => { e.raider.leavesYou = i >= you; });
    const body = sat(), may = (e) => body && e.raider.leavesYou && !e.raider.beside && QUARRY_ROLES.includes(e.role) && e.role !== 'rammer' && !isDestroyer(e.role); // (a rammer would only break itself on it, and their destroyer fights ships)
    let on = 0;
    for (const e of near) if (e.raids && !(may(e) && on++ < ON_SAT)) e.raids = null; // (who is at it stays at it)
    for (const e of near) if (on < ON_SAT && !e.raids && may(e)) {
      e.raids = body;
      on++;
    }
  }

  function taken() { // (each step: it makes nothing)
    let n = 0;
    const more = borne();
    for (let i = 0; i < fliers.length; i++) n += roomOf(fliers[i].role);
    for (let i = 0; i < more.length; i++) if (more[i].ship.alive) n += roomOf(more[i].ship.role);
    return n;
  }
  /** Their destroyer joins them, if there is a place for it. */
  function bringBig() {
    const e = big.bring();
    if (!e) return;
    fit(e, null);
    fliers.push(e);
    big.joins(e);
  }
  /** The ship the next group flies beside, or null: it goes for whoever is near. */
  function host() {
    const by = (ship) => fliers.reduce((n, e) => n + (e.raider.beside === ship ? 1 : 0), 0), going = dropships().filter((k) => k.gone < BESIDE.early * k.long);
    if (going.reduce((n, k) => n + by(k.ship), 0) < BESIDE.dropships) {
      const k = going.find(({ ship }) => by(ship) === 0);
      if (k) return k.ship;
    }
    const c = cruiser();
    return c && by(c) < BESIDE.cruiser ? c : null;
  }
  /** `e` is one of them, beside `by` or on its own. */
  function fit(e, by) {
    e.ai.power = RAIDER_FIRE * sim.difficulty.damage;
    e.salvo = RAIDER_SALVOS[e.role] ?? null;
    asRaider(e, by);
  }
  /** The next group, beside `by` or on its own, `free` of the room at most: a heavy ship if none is up. */
  function send(by, free) {
    const up = fliers.map(({ role }) => ({ role, count: 1 })), led = fliers.some((e) => isDestroyer(e.role)), lacks = heavy.length > 0 && !led && !fliers.some((e) => HEAVIES[e.role]);
    const { role, count: some } = extraGroup(rng, led ? light : lacks ? heavy : mix, up), count = together?.[role]?.(rng) ?? some, n = Math.min(count, Math.floor(free / roomOf(role))), from = new Vector3();
    const side = rng.chance(0.5) ? 1 : -1;
    if (by) from.copy(by.flight.position).addScaledVector(across, side * (by.radius + BESIDE.off)).addScaledVector(way, by.landing ? -BESIDE.ahead : BESIDE.ahead);
    else from.copy(way).multiplyScalar(rng.range(...COMES.far)).addScaledVector(out, rng.range(...COMES.high)).addScaledVector(across, rng.range(-COMES.aside, COMES.aside));
    const ships = fly(role, n, { from, to: by?.landing ? new Vector3() : sim.player.flight.position });
    ships.forEach((e, i) => {
      fit(e, by);
      if (!by) return;
      e.keeps = { position: new Vector3(), velocity: by.flight.velocity, about: by.flight.position, reach: BESIDE.reach, whoever: true, off: from.clone().sub(by.flight.position).addScaledVector(across, side * 16 * i) };
    });
    fliers.push(...ships);
    return ships.length > 0;
  }

  return {
    /** Those that fly. */
    fliers,
    /** `ships` come after you from below (baseboth.js), one of them each. */
    join(ships) {
      for (const e of ships) fit(e, null);
      fliers.push(...ships);
    },
    bringBig,
    step(dt) {
      for (let i = fliers.length - 1; i >= 0; i--) {
        const e = fliers[i];
        if (!e.alive) fliers.splice(i, 1);
        else if (e.raider.beside && !(e.raider.beside.alive && (e.raider.beside.landing || e.raider.beside === cruiser()))) e.raider.beside = e.keeps = null; // (gone, or it has nothing left to land: they fight on their own)
        else if (e.raider.beside) e.keeps.position.copy(e.raider.beside.flight.position).add(e.keeps.off);
      }
      if ((look -= dt) <= 0) {
        look = LOOKS;
        share();
      }
    },
    /** …and the next group is so much nearer. */
    next(dt) {
      if ((gap -= dt) > 0) return;
      if (big?.due()) {
        if (taken() + BIG.room > most) return;
        bringBig();
        gap = rng.range(...SOON);
        return;
      }
      if (taken() >= most) return;
      const by = host(), free = (by ? most : least + (ours() >= MANY ? 1 : 0)) - taken();
      if (free >= 1 && send(by, free)) gap = rng.range(...SOON);
    },
  };
}
