// Who comes with the dropships in the attack on your base fought on its ground (basefight.js): that navy's own roster at the sector (run.js roleMix), as over the planet (baseraiders.js). Each lot
// has one of three jobs: a raid goes for the base itself (RAIDS), an escort flies beside a dropship on its way down and turns on whoever comes for it, and the rest go for you and your ships. More kinds
// come, not more ships: what a lot weighs over the mean of the navy's mix puts the next one off by as much.
import { Vector3 } from 'three';
import { ROLE_STATS } from './ai.js';
import { WAVE_CAP, WAVE_WEIGHT, extraGroup, packOf } from './run.js';

/** So many kinds are met before any comes again that has been, where the navy has as many; from then on one that has been comes AGAIN times as often as it would. */
export const KINDS = 4, AGAIN = 1 / 3;
/** An escort is one of the `leads` that navy has at the sector, by how often each comes, and with it so many of one of the `mates`. */
export const ESCORT = Object.freeze({ leads: Object.freeze({ frigate: 3, strafer: 2, gunboat: 2, aegis: 1, tether: 1 }), mates: Object.freeze({ dart: 2, strafer: 1 }) });
/** They fly this far off its side, a rank's ships so far apart, and that much over it, one that is slower than it comes in (`glides`, units a second) so many s of the difference ahead; go for whoever comes within `reach` of it; and are sent only while it has this share of its glide at most behind it. */
export const BESIDE = Object.freeze({ off: 35, apart: 18, over: 14, glides: 72, ahead: 3.5, reach: 460, early: 0.5 });
const LEAST = 0.5; // the wait for the next lot is cut to this at the least: the rest is carried on

/** What `count` of `role` weigh, as in a wave. */
export const weightOf = ({ role, count }) => count * (WAVE_WEIGHT[role] ?? 1);
/** The mean weight of a lot drawn from `mix`. */
const meanOf = (mix) => mix.reduce((n, [role, p]) => n + p * weightOf({ role, count: role === 'dart' ? packOf(role) : 1 }), 0) / mix.reduce((n, [, p]) => n + p, 0);

/** `mix`: the roles that navy flies; `raids`: those of them that go for the base; `from`: how another left off (`kept`). */
export function createRoster({ rng, mix, raids, from = null }) {
  const raidMix = mix.filter(([role]) => raids.includes(role)), leads = mix.filter(([role]) => ESCORT.leads[role]).map(([role]) => [role, ESCORT.leads[role]]), means = { raid: meanOf(raidMix), hunt: meanOf(mix) };
  const met = [...(from?.met ?? [])];
  let last = from?.last ?? null, led = from?.led ?? null, over = from?.over ?? 0;

  /** One of `odds`: none of `not`, none that is at the most of its kind already, and one not met yet while there have been fewer than KINDS. */
  function draw(odds, fliers, not) {
    const up = (role) => fliers.reduce((n, e) => n + (e.alive && e.role === role ? 1 : 0), 0), open = odds.filter(([role, p]) => p > 0 && !not.includes(role) && up(role) < (WAVE_CAP[role] ?? Infinity));
    const fresh = met.length < KINDS ? open.filter(([role]) => !met.includes(role)) : [], left = (fresh.length ? fresh : open.length ? open : odds).map(([role, p]) => [role, met.includes(role) ? p * AGAIN : p]), all = left.reduce((n, [, p]) => n + p, 0);
    return extraGroup(rng, left.map(([role, p]) => [role, p / all]), []);
  }
  function meet(role) {
    if (!met.includes(role)) met.push(role);
  }

  return {
    /** The next lot for `job` ('raid', 'hunt') with `fliers` up. */
    next: (job, fliers) => draw(job === 'raid' ? raidMix : mix, fliers, [last]),
    /** …which is here now. */
    came(job, lot) {
      last = lot.role;
      meet(lot.role);
      over += weightOf(lot) - means[job];
    },
    /** The next escort: its lead and those with it, `[{ role, count }]`. */
    escort(fliers) {
      const lead = draw(leads, fliers, [led]), light = Object.keys(ESCORT.mates).filter((role) => role !== lead.role), mate = light.length > 1 && light.includes(last) ? light.find((role) => role !== last) : rng.pick(light);
      return [{ role: lead.role, count: 1 }, { role: mate, count: ESCORT.mates[mate] }];
    },
    /** …of which `ships` came, beside the lots that come anyway. */
    escorted(ships) {
      led = ships[0].role;
      last = ships.at(-1).role;
      for (const { role } of ships) {
        meet(role);
        over += weightOf({ role, count: 1 });
      }
    },
    /** What `t` s till the next lot come to, for what has come over the mean, or under it. */
    gap(t) {
      const times = Math.max(LEAST, 1 + over / means.hunt);
      over -= (times - 1) * means.hunt;
      return t * times;
    },
    get kept() { return { met: [...met], last, led, over }; },
  };
}

/**
 * The escorts of an attack, one a wave: the first wave's come beside its first dropship, any other's beside its second where it has one (`size(wave)`: how many it has), for the raids come with the first. `lots`: the attack's (groundfliers.js); `most` fliers up at once: whom there is no room for is made up for by who is up already and has no job of its own.
 * `fly(role, count, { from, to })`; `told(roles)`: the first is here; `from`: the last wave that had its own, as another left off (`wave`).
 */
export function createEscorts({ roster, lots, fly, most, size, told, from = -1 }) {
  let wave = from, next = null;
  /** Which dropship of wave `w` gets them, from 0; any after it, where that one was through before you came. */
  const which = (w) => (w === 0 ? 0 : Math.min(1, size(w) - 1));
  /** Where the `i`th of them, a `role`, flies off dropship `ship`: the lead on one side of it, the others in a rank on the other. */
  const place = (ship, i, role) => new Vector3(i === 0 ? ship.radius + BESIDE.off : -(ship.radius + BESIDE.off + (i - 1) * BESIDE.apart), BESIDE.over, -BESIDE.ahead * Math.max(0, BESIDE.glides - ROLE_STATS[role].flight.maxSpeed)).applyQuaternion(ship.flight.quaternion);

  function send(ship) {
    next ??= roster.escort(lots.fliers);
    const ships = [], free = lots.fliers.filter((e) => e.alive && !e.raid && !e.escorting && (ESCORT.leads[e.role] || ESCORT.mates[e.role])).sort((a, b) => a.flight.position.distanceToSquared(ship.flight.position) - b.flight.position.distanceToSquared(ship.flight.position));
    let room = most - lots.fliers.length, came = [];
    for (const { role, count } of next) for (let i = 0; i < count; i++) {
      if (room > 0) {
        const at = place(ship, ships.length, role).add(ship.flight.position), [e] = fly(role, 1, { from: at, to: new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion).add(at) });
        if (!e && ships.length === 0) return false; // (no clear spot for its lead: it is tried again)
        if (!e) continue;
        room--;
        came.push(e);
        ships.push(e);
      } else if (free.length) ships.push(free.shift());
    }
    if (ships.length === 0) return false;
    ships.forEach((e, i) => {
      const off = place(ship, i, e.role);
      e.escorting = ship;
      e.keeps = { position: ship.flight.position.clone().add(off), velocity: ship.flight.velocity, about: ship.flight.position, reach: BESIDE.reach, whoever: true, off };
    });
    if (came.length) lots.beside(came);
    if (wave < 0) told([...new Set(ships.map(({ role }) => role))]);
    next = null;
    return true;
  }

  return {
    get wave() { return wave; },
    /** `going`: the dropships on their glide, `[{ ship, gone (the share of it behind them), wave, i (which of the wave it is) }]`; `may`: whether anybody new may come. */
    step(going, may) {
      for (const e of lots.fliers) {
        if (!e.escorting) continue;
        if (e.escorting.alive && going.some(({ ship }) => ship === e.escorting)) e.keeps.position.copy(e.escorting.flight.position).add(e.keeps.off);
        else e.escorting = e.keeps = null; // (it is down, or gone: they fight on their own)
      }
      if (!may) return;
      const k = going.find((g) => g.wave > wave && g.i >= which(g.wave) && g.gone < BESIDE.early);
      if (k && send(k.ship)) wave = k.wave;
    },
  };
}
