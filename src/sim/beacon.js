// The first chapter's sector, "The first beacon" (the story design, "The five sectors"): an old machine, the beacon
// tender, crosses open space to a dead gate beacon and docks at its foot; the reactor starts, lights climb the tower for
// LIGHT_TIME, and it fires: the sector is won and the gate opens beside it. Rogues come for the tender all the way, the
// last of them as it docks. It is an escort of one (escort.js), and all of its own is here: the plan, where the beacon
// and its gate stand, and what happens once the tender is there. The world flies and hurts the tender on the convoy's
// chassis; the frame settles it (objectives.js). Whether the chapter waits for it is voyage.js's.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { BERTH } from '../gen/beaconplan.js';
import { createRng, hashSeed } from '../core/rng.js';
import { planEscort } from './escort.js';
import { OBJECTIVE_FROM, isObjective } from './objectives.js';
import { isSquadron } from './sectormix.js';
import { fillTerritory } from './territory.js';
import { chapterDue } from './voyage.js';

/** A card's mix that is this sector's: no wing comes with it, whoever you fly for. */
export const BEACON_MIX = Object.freeze({ kind: 'beacon', wing: 0 });
/** What card the beacon's takes the place of, the least missed first: an objective's (so no draw is all objectives), a plain sector's, a squadron's, a planet's, and last a great battle's. */
const leastMissed = (c) => (c.capital || c.battle ? 4 : c.planet ? 3 : isObjective(c.mix) ? 0 : isSquadron(c.mix) ? 2 : 1);

/**
 * Sector `k`'s route `cards` for `run`, one of them this sector's while the chapter waits for it (`voyage`: the story as
 * the sector just flown left it): on every second draw from OBJECTIVE_FROM, never the only card. Its space is nobody's.
 * Which card is picked on a stream of its own, so nothing else drawn shifts.
 */
export function offerBeacon(cards, { run, k, voyage }) {
  if (chapterDue(voyage) !== 1 || k < OBJECTIVE_FROM || (k - OBJECTIVE_FROM) % 2 !== 0 || cards.length < 2) return cards;
  const least = Math.min(...cards.map(leastMissed));
  const taken = createRng(hashSeed(run.seed, 'beacon card', k, run.route.join('.'))).pick(cards.filter((c) => leastMissed(c) === least));
  return cards.map((c) => (c !== taken ? c : {
    ...c, mix: BEACON_MIX, territory: fillTerritory('open', run.side), planet: false, biome: null, spaceWaves: null, boss: null, twist: null, capital: null, battle: null,
  }));
}

/** The tender's way, from an edge of the sector to the beacon's foot: shorter than a convoy's, as the lighting takes its time after it. */
export const BEACON_ROUTE = 2100;
/** The tender's hull and shield as so many of an escort's freighter's: it is one great target where they are three small ones (tests/tools/escorts.mjs). */
export const TENDER_TOUGH = 5.5;
/** Docked, it is eased to its berth over this long… */
export const DOCK_TIME = 4;
/** …and the reactor then takes this long, its lights climbing the tower, before the beacon fires. */
export const LIGHT_TIME = 30;
/** The gate stands this far to the right of the tower, and no rock or wreck within `room` of either. */
export const BESIDE_GATE = 78, BEACON_ROOM = 95;
/** The beacon lit, those still after the tender jump away one by one, this far apart; the gate opens this long after it fires. */
export const FLEE_GAP = 0.35, GATE_AFTER = 3;

/**
 * The sector `s` as planEscort plans an escort (from `rng`, `held` its space, mix and veterans), but one tender's look
 * for the convoy's, and the last attack held until it docks (`at` 1), from a flank: what lies ahead of it then is the beacon.
 */
export function planBeacon(rng, s, held) {
  const { heading, looks, attacks } = planEscort(rng, s, held), last = attacks.length - 1;
  return { heading, looks: looks.slice(0, 1), attacks: attacks.map((a, i) => (i < last ? a : { ...a, at: 1, from: a.from === 'right' ? 'right' : 'left' })) };
}

/** Where all of it stands at the end of `route`: `{ foot (the tower's middle), dock ({ pos, quaternion }), gate ({ pos, normal }) }`. */
export function beaconPlace(route) {
  const berth = route.end.clone(), foot = berth.clone().addScaledVector(route.dir, BERTH.short);
  foot.y += BERTH.under;
  const pos = foot.clone().addScaledVector(route.across, BESIDE_GATE);
  return {
    foot, dock: { pos: berth, quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(berth, foot.clone().setY(berth.y), new Vector3(0, 1, 0))) },
    gate: { pos, normal: route.dir.clone().negate() },
  };
}

/** The sector's mission, as sim.mission has an objective's: an escort's, with the beacon's own: `docked` and `lit` (seconds since each began, 0 before), `fired` (seconds since, null before) and its `place`. */
export const beaconMission = (route, attacks) => ({
  kind: 'beacon', total: 1, saved: 0, lost: 0, done: false, won: null, route, progress: 0, underway: 0, attacks,
  docked: 0, lit: 0, fired: null, place: beaconPlace(route),
});

/** Whether a rock or wreck at `pos` of `radius` stands clear of the beacon and its gate at `place`. */
export const clearOfBeacon = ({ foot, gate }, pos, radius) => Math.min(pos.distanceTo(foot), pos.distanceTo(gate.pos)) - radius >= BEACON_ROOM;

/** How far the reactor is, 0 to 1. */
export const litShare = (m) => Math.min(1, m.lit / LIGHT_TIME);
/** What the tender's row in the roster counts: its way, then the reactor's. */
export const tenderShare = (m) => (m.docked > 0 ? litShare(m) : m.progress);

const _from = new Vector3();

/**
 * The sector's own part of `sim`, its mission made (beaconMission). `io.emit` an event, `io.flee(ship)` one of the
 * tender's attackers away for good. It says `tenderDocked` as the tender reaches its berth and `beaconLit` as the
 * beacon fires, which decides the sector: once the tower is lit nothing takes it back.
 */
export function createBeacon(sim, { emit, flee }) {
  const m = sim.mission, { dock } = m.place;
  let gap = 0;
  return {
    /** The tender `f` has come to its berth, or is held in it: true, and the world leaves its flight alone. */
    holds(f, dt) {
      if (m.docked === 0) {
        if (m.progress < 1) return false;
        emit({ type: 'tenderDocked', pos: dock.pos.clone() });
      }
      const { flight } = f, left = Math.max(dt, DOCK_TIME - m.docked), step = Math.min(1, (2 * dt) / left);
      m.docked += dt;
      flight.throttle = 0;
      _from.copy(flight.position);
      flight.position.lerp(dock.pos, step);
      flight.velocity.copy(flight.position).sub(_from).divideScalar(dt);
      flight.quaternion.slerp(dock.quaternion, step);
      return true;
    },
    /** A step of the reactor, and after it of those that run from the light. */
    step(dt) {
      if (m.fired !== null) {
        m.fired += dt;
        gap -= dt;
        if (gap > 0) return;
        const next = sim.enemies.find((e) => e.alive && e.attacker);
        if (next) flee(next);
        gap = FLEE_GAP;
      } else if (!m.done && m.docked >= DOCK_TIME && sim.player.alive) {
        m.lit += dt;
        if (m.lit < LIGHT_TIME) return;
        Object.assign(m, { lit: LIGHT_TIME, fired: 0, saved: 1, done: true, won: true });
        emit({ type: 'beaconLit', pos: m.place.foot.clone() });
      }
    },
    /** Whether the sector may settle: the tender lost, or the beacon lit a moment ago. */
    settles: () => m.done && (m.fired === null || m.fired >= GATE_AFTER),
  };
}
