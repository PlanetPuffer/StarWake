// Who comes with the dropships in the attack on your base fought on its ground (basefight.js): that navy's own roster at the sector (run.js roleMix), as over the planet (baseraiders.js). Each lot
// has one of three jobs: a raid goes for the base itself (RAIDS), an escort flies beside a dropship on its way down and turns on whoever comes for it, and the rest go for you and your ships. More kinds
// come, not more lots: an escort is the next lot for whoever flies, come early with its dropship, and the one after it comes when it would have (groundfliers.js beside).
import { Vector3 } from 'three';
import { ROLE_STATS, SHOAL_SIZE } from './ai.js';
import { HEAVIES, RAIDER_SALVOS } from './baseraiders.js';
import { FLYERS_FROM } from './bloomflyers.js';
import { GLIDE_TIME } from './dropships.js';
import { SIDE_IDS } from './sides.js';
import { SKIMMER_SHOAL, WAVE_CAP, extraGroup, packOf, roleMix } from './run.js';

/** An escort is one of the `leads` that navy has at the sector, each as likely and none again till all have led one, and with it so many of one of the `mates`: one alone where a wave has a single raid at the base (`few`), for fewer come at all. */
export const ESCORT = Object.freeze({ leads: Object.freeze(['strafer', 'frigate', 'gunboat', 'aegis', 'tether']), mates: Object.freeze({ dart: 2, strafer: 1 }) });
/** What an escort's shots do, of what another's of theirs do: whoever goes for a dropship has all of its escort on them at once. They fire in bursts, as the raiders over the planet do. */
export const ESCORT_FIRE = 0.6;
/** …and how much hull and shield they have, of another's. */
export const ESCORT_HULL = 0.5;
/** They fly this far off its side, a rank's ships so far apart, and that much over it, one that is slower than it comes in (`glides`, units a second) so many s of the difference ahead; go for whoever comes within `reach` of it; and are sent only while it has this share of its glide at most behind it. */
export const BESIDE = Object.freeze({ off: 35, apart: 18, over: 14, glides: 72, ahead: 3.5, reach: 460, early: 0.5 });
/** The heavy ones go for the base itself this many times as often as the mix has them: never two alike running brings them more, and one of them drops its whole load where a pack of darts is shot down first. */
const HEAVY_RAIDS = 0.4;
const RAID = packOf('dart'); // the most ships a raid is

/** What the Bloom flies over your base: how often each comes, and from which sector. Its shoals first; no mimic, which would be a wreck over a town. */
const BLOOM_FLIES = Object.freeze([['skimmer', 0.3], ['leech', 0.12], ['needlefin', 0.1], ['veilwing', 0.1, 5], ['barbshell', 0.06, 5], ['striker', 0.12, FLYERS_FROM.striker], ['gunner', 0.12, FLYERS_FROM.gunner], ['shutter', 0.08, FLYERS_FROM.shutter]]);
/** Its raids at the base itself: with each wave one ship that shoots straight, for the guns and the buildings (as basefight.js RAIDS). */
const BLOOM_RAIDS = Object.freeze({ groups: () => 1, roles: Object.freeze(['striker', 'gunner']), jobs: Object.freeze(['gun', 'building']) });
/** …and how long from one lot of them till the next (s): most of a raid's strength flies. */
export const BLOOM_EVERY = Object.freeze([12, 16]);
/** …in an attack fought above too: there the next wave comes by the clock, with no long breath between two in which none fly, so that at a raid's pace you had them on you all through, and never got to the soldiers. */
export const BOTH_EVERY = Object.freeze([26, 36]);
/** How many of them come together: its skimmers by the shoal, of any size. */
const BLOOM_LOT = Object.freeze({ skimmer: (rng) => rng.int(...SKIMMER_SHOAL), needlefin: () => SHOAL_SIZE });
/** A needlefin is a third of a flier, as everywhere (world.js FINS_PER_SLOT), in the room there is over your base. */
const roomOf = (role, n) => (role === 'needlefin' ? n / 3 : n);
/** The room fliers `ships` take over the ground… */
export const roomTaken = (ships) => ships.reduce((n, e) => n + roomOf(e.role, 1), 0);
/** …and what one of `role` takes in space, where there is room for half as many: a skimmer half a ship's, that they come by the shoal there too. */
const roomAbove = (role) => (role === 'skimmer' ? 0.5 : roomOf(role, 1));

/** `mix`: the roles that navy flies; `raids`: those of them that go for the base; `few`: an escort is two ships; `lots`: how many of a role come together, where that is not run.js extraGroup's; `from`: how another left off (`kept`). */
export function createRoster({ rng, mix, raids, few = false, lots = null, from = null }) {
  const raidMix = mix.filter(([role]) => raids.includes(role)), leads = ESCORT.leads.filter((role) => mix.some(([r]) => r === role)), raidOdds = raidMix.map(([role, p]) => [role, HEAVIES[role] ? p * HEAVY_RAIDS : p]);
  let last = from?.last ?? null, led = from?.led ?? []; // `led`: who led the escorts of this round, the last one last

  /** One of `odds`: none of `not`, and none that is at the most of its kind already. */
  function draw(odds, fliers, not) {
    const up = (role) => fliers.reduce((n, e) => n + (e.alive && e.role === role ? 1 : 0), 0), open = odds.filter(([role, p]) => p > 0 && !not.includes(role) && up(role) < (WAVE_CAP[role] ?? Infinity));
    const left = open.length ? open : odds, all = left.reduce((n, [, p]) => n + p, 0);
    return extraGroup(rng, left.map(([role, p]) => [role, p / all]), []);
  }

  /** The next of `odds`, as many of it as come together. */
  function drawLot(odds, fliers) {
    const alone = lots && odds.every(([role]) => role === last || fliers.some((e) => e.alive && e.role === role)); // (of the Bloom's the same twice running, sooner than two of one at once)
    const lot = draw(odds, fliers, alone ? [] : [last]), count = lots?.[lot.role]?.(rng);
    return count ? { role: lot.role, count, room: roomOf(lot.role, count) } : lot;
  }

  return {
    /** The next lot for `job` ('raid', 'hunt') with `fliers` up. */
    next: (job, fliers) => drawLot(job === 'raid' ? raidOdds : mix, fliers),
    /** Whether all that may go for the base are here already: the next raid waits, and the others come meanwhile. */
    allUp: (fliers) => raidMix.every(([role]) => fliers.some((e) => e.alive && e.role === role)),
    /** …which is here now. */
    came({ role }) { last = role; },
    /** The next escort: its lead and those with it, `[{ role, count }]`. */
    escort(fliers) {
      const lead = draw(leads.filter((role) => leads.length < 2 || !led.includes(role)).map((role) => [role, 1]), fliers, []), light = Object.keys(ESCORT.mates).filter((role) => role !== lead.role), mate = rng.pick(light);
      return [{ role: lead.role, count: 1 }, { role: mate, count: few ? 1 : ESCORT.mates[mate] }];
    },
    /** …of which `ships` came. */
    escorted(ships) {
      const round = leads.every((role) => led.includes(role) || role === ships[0].role) ? [] : led;
      led = [...round, ships[0].role];
      last = null; // (no lot is like it)
    },
    get kept() { return { last, led }; },
  };
}

/** `e` is made as an escort is, `power` what a shot of theirs does at the sector: also once it is one no more, and as it comes back from above (baseboth.js). */
export function asEscort(e, power) {
  e.escortMade = true;
  e.ai.power = ESCORT_FIRE * power;
  e.salvo = RAIDER_SALVOS[e.role] ?? null;
  for (const k of ['hull', 'hullMax', 'shield', 'shieldMax']) e.dmg[k] *= ESCORT_HULL;
}

/**
 * Whose ships come over your base in `by`'s attack at `sector`: the `mix` they are drawn from, whether some fly beside what is landed (`escorts`), and, where they are not as a navy's (null): the raids at the base itself (`raids`), how many come together (`lots`), how often (`every`).
 */
export function fliersOf(by, sector, both = false) {
  if (by !== 'bloom') return { mix: roleMix(sector, null, 1, { [by]: 1 }), escorts: true, raids: null, lots: null, every: null };
  const come = BLOOM_FLIES.filter(([, , from = 0]) => sector >= from), all = come.reduce((n, [, p]) => n + p, 0);
  return { mix: come.map(([role, p]) => [role, p / all]), escorts: false, raids: BLOOM_RAIDS, lots: BLOOM_LOT, every: both ? BOTH_EVERY : BLOOM_EVERY };
}

/** How much of what the Bloom flies against you in space is a navy's ships it has fused with, the rest its own. */
const FUSED = 0.35;
/** s in space from the last of the Bloom's raiders shot down till another comes, where a navy's are followed at once: each buys a breath, or neither who has a gun alone nor a satellite's guns would ever have their hands free for its pods. */
export const BLOOM_BREATH = Object.freeze([4, 7]);
/** …and how many of them are up, below the sector `under`, where a navy's would be more (baseraiders.js RAIDERS_UP). */
export const BLOOM_UP = Object.freeze({ under: 8, least: 3, most: 4 });
/** …and in space over it (basespace.js): the Bloom's own and, `host(role)` who built one of those, your rival's ships fused (undefined of the others); `side`: yours; `lots`, `room(role)`, `breath`: how many come together, the room one takes, and BLOOM_BREATH (none of a navy's: baseraiders.js). */
export function raidersOf(by, sector, side = null) {
  const { mix, lots } = fliersOf(by, sector);
  if (by !== 'bloom') return { mix, host: () => undefined };
  const fused = roleMix(sector), built = new Set(fused.map(([role]) => role)), rival = SIDE_IDS.find((id) => id !== side);
  return { mix: [...mix.map(([role, p]) => [role, p * (1 - FUSED)]), ...fused.map(([role, p]) => [role, p * FUSED])], lots, room: roomAbove, breath: BLOOM_BREATH, ...(sector < BLOOM_UP.under && { ups: BLOOM_UP }), host: (role) => (built.has(role) ? rival : undefined) };
}

/**
 * The escorts of an attack, one a wave, that nobody waits for: beside dropship `which(wave)` of it, from 0, or any after it where that one was through or down before. `lots`: the attack's (groundfliers.js); `most` fliers up at once, room for the raids still owed left free: whom there is none for is made up for by who is up already and has no job of its own.
 * `fly(role, count, { from, to })`; `power()`: what a shot of theirs does at the sector; `told(roles)`: the first is here, the role of each; `from`: the last wave that had its own, as another left off (`wave`).
 */
export function createEscorts({ roster, lots, fly, most, which, power, told, from = -1 }) {
  let wave = from, next = null;
  const isFree = (e) => e.alive && !e.raid && !e.escorting && Boolean(ESCORT.leads.includes(e.role) || ESCORT.mates[e.role]);
  const glides = (k) => k.phase === 'glide' && k.ship.alive;
  /** Where the `i`th of them, a `role`, flies off dropship `ship`: the lead on one side of it, the others in a rank on the other. */
  const place = (ship, i, role) => new Vector3(i === 0 ? ship.radius + BESIDE.off : -(ship.radius + BESIDE.off + (i - 1) * BESIDE.apart), BESIDE.over, -BESIDE.ahead * Math.max(0, BESIDE.glides - ROLE_STATS[role].flight.maxSpeed)).applyQuaternion(ship.flight.quaternion);

  function send(k) {
    const { ship } = k;
    let room = most - lots.fliers.length - RAID * lots.owing;
    if (room <= 0 && !lots.fliers.some(isFree)) return false;
    next ??= roster.escort(lots.fliers);
    const ships = [], came = [], free = lots.fliers.filter(isFree).sort((a, b) => a.flight.position.distanceToSquared(ship.flight.position) - b.flight.position.distanceToSquared(ship.flight.position));
    for (const { role, count } of next) for (let i = 0; i < count; i++) {
      if (room > 0) {
        const at = place(ship, ships.length, role).add(ship.flight.position), [e] = fly(role, 1, { from: at, to: new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion).add(at) });
        if (!e && ships.length === 0) return false; // (no clear spot for its lead: it is tried again)
        if (!e) continue;
        room--;
        asEscort(e, power());
        came.push(e);
        ships.push(e);
      } else if (free.length) ships.push(free.shift());
    }
    if (ships.length === 0) return false;
    ships.forEach((e, i) => {
      const off = place(ship, i, e.role);
      e.escorting = ship;
      e.keeps = { landing: k, position: ship.flight.position.clone().add(off), velocity: ship.flight.velocity, about: ship.flight.position, reach: BESIDE.reach, whoever: true, off };
    });
    roster.escorted(ships);
    if (came.length > 1) lots.beside(came);
    else lots.join(came); // (one alone is no lot)
    if (wave < 0) told(ships.map(({ role }) => role));
    next = null;
    return true;
  }

  return {
    get wave() { return wave; },
    /** `landings`: the attack's dropships (basefight.js), each of its `wave` and the `i`th in it; `may`: whether anybody new may come. */
    step(landings, may) {
      for (const e of lots.fliers) {
        if (!e.escorting) continue;
        if (glides(e.keeps.landing)) e.keeps.position.copy(e.escorting.flight.position).add(e.keeps.off);
        else e.escorting = e.keeps = null; // (it is down, or gone: they fight on their own)
      }
      if (!may) return;
      for (const k of landings) if (k.wave > wave && k.i >= which(k.wave) && glides(k) && k.t < BESIDE.early * GLIDE_TIME && send(k)) wave = k.wave;
    },
  };
}
