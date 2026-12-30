// Who comes with the dropships in the attack on your base fought on its ground (basefight.js): that navy's own roster at the sector (run.js roleMix), as over the planet (baseraiders.js). Each lot
// has one of three jobs: a raid goes for the base itself (RAIDS), an escort flies beside a dropship on its way down and turns on whoever comes for it, and the rest go for you and your ships. More kinds
// come, not more lots: an escort is the next lot for whoever flies, come early with its dropship, and the one after it comes when it would have (groundfliers.js beside).
import { Vector3 } from 'three';
import { ROLE_STATS } from './ai.js';
import { HEAVIES, RAIDER_SALVOS } from './baseraiders.js';
import { GLIDE_TIME } from './dropships.js';
import { WAVE_CAP, extraGroup, packOf } from './run.js';

/** So many kinds are met before one that has been flies beside a dropship again, or comes for whoever flies, where the navy has as many; from then on one that has been comes AGAIN times as often as it would among those that come for whoever flies. */
export const KINDS = 4;
export const AGAIN = 0.5;
/** An escort is one of the `leads` that navy has at the sector, by how often each comes, and with it so many of one of the `mates`: one alone where a wave has a single raid at the base (`few`), for fewer come at all. */
export const ESCORT = Object.freeze({ leads: Object.freeze({ strafer: 4, frigate: 2, gunboat: 1, aegis: 1, tether: 1 }), mates: Object.freeze({ dart: 2, strafer: 1 }) });
/** What an escort's shots do, of what another's of theirs do: whoever goes for a dropship has all of its escort on them at once. They fire in bursts, as the raiders over the planet do. */
export const ESCORT_FIRE = 0.6;
/** …and how much hull and shield they have, of another's. */
export const ESCORT_HULL = 0.5;
/** They fly this far off its side, a rank's ships so far apart, and that much over it, one that is slower than it comes in (`glides`, units a second) so many s of the difference ahead; go for whoever comes within `reach` of it; and are sent only while it has this share of its glide at most behind it. */
export const BESIDE = Object.freeze({ off: 35, apart: 18, over: 14, glides: 72, ahead: 3.5, reach: 460, early: 0.5 });
/** The heavy ones go for the base itself this many times as often as the mix has them: never two alike running brings them more, and one of them drops its whole load where a pack of darts is shot down first. */
export const HEAVY_RAIDS = 0.4;
const RAID = packOf('dart'); // the most ships a raid is

/** `mix`: the roles that navy flies; `raids`: those of them that go for the base; `few`: an escort is two ships; `from`: how another left off (`kept`). */
export function createRoster({ rng, mix, raids, few = false, from = null }) {
  const raidMix = mix.filter(([role]) => raids.includes(role)), leads = mix.filter(([role]) => ESCORT.leads[role]).map(([role]) => [role, ESCORT.leads[role]]), raidOdds = raidMix.map(([role, p]) => [role, HEAVIES[role] ? p * HEAVY_RAIDS : p]);
  const met = [...(from?.met ?? [])];
  let last = from?.last ?? null, led = from?.led ?? null;

  /** One of `odds`: none of `not`, none that is at the most of its kind already, and with `news` one not met yet; one that has been, `again` times as often. */
  function draw(odds, fliers, not, { again = 1, news = met.length < KINDS } = {}) {
    const up = (role) => fliers.reduce((n, e) => n + (e.alive && e.role === role ? 1 : 0), 0), open = odds.filter(([role, p]) => p > 0 && !not.includes(role) && up(role) < (WAVE_CAP[role] ?? Infinity));
    const fresh = news ? open.filter(([role]) => !met.includes(role)) : [], left = (fresh.length ? fresh : open.length ? open : odds).map(([role, p]) => [role, met.includes(role) ? p * again : p]), all = left.reduce((n, [, p]) => n + p, 0);
    return extraGroup(rng, left.map(([role, p]) => [role, p / all]), []);
  }
  function meet(role) {
    if (!met.includes(role)) met.push(role);
  }

  return {
    /** The next lot for `job` ('raid', 'hunt') with `fliers` up. */
    next: (job, fliers) => (job === 'raid' ? draw(raidOdds, fliers, [last], { news: false }) : draw(mix, fliers, [last], { again: AGAIN })),
    /** …which is here now. */
    came({ role }) {
      last = role;
      meet(role);
    },
    /** The next escort: its lead and those with it, `[{ role, count }]`. */
    escort(fliers) {
      const lead = draw(leads, fliers, [led]), light = Object.keys(ESCORT.mates).filter((role) => role !== lead.role), mate = rng.pick(light);
      return [{ role: lead.role, count: 1 }, { role: mate, count: few ? 1 : ESCORT.mates[mate] }];
    },
    /** …of which `ships` came. */
    escorted(ships) {
      led = ships[0].role;
      last = null; // (no lot is like it)
      for (const { role } of ships) meet(role);
    },
    get kept() { return { met: [...met], last, led }; },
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
 * The escorts of an attack, one a wave, that nobody waits for: beside dropship `which(wave)` of it, from 0, or any after it where that one was through or down before. `lots`: the attack's (groundfliers.js); `most` fliers up at once, room for the raids still owed left free: whom there is none for is made up for by who is up already and has no job of its own.
 * `fly(role, count, { from, to })`; `power()`: what a shot of theirs does at the sector; `told(roles)`: the first is here; `from`: the last wave that had its own, as another left off (`wave`).
 */
export function createEscorts({ roster, lots, fly, most, which, power, told, from = -1 }) {
  let wave = from, next = null;
  const isFree = (e) => e.alive && !e.raid && !e.escorting && Boolean(ESCORT.leads[e.role] || ESCORT.mates[e.role]);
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
    if (wave < 0) told([...new Set(ships.map(({ role }) => role))]);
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
