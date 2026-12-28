// The first chapter's sector, "The first beacon" (the story design, "The five sectors"): an old machine, the beacon
// tender, crosses open space to a dead gate beacon and docks at its foot; the reactor starts, lights climb the tower for
// LIGHT_TIME, and it fires: the sector is won and the gate opens beside it. Rogues come for the tender all the way,
// before it docks and as the lights climb, which stop while it is under fire. It is an escort of one (escort.js), and all of its own is here: the plan, where the beacon
// and its gate stand, and what happens once the tender is there. The world flies and hurts the tender on the convoy's
// chassis; the frame settles it (objectives.js). Whether the chapter waits for it is voyage.js's, its card on the route storycard.js's.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { BERTH } from '../gen/beaconplan.js';
import { ATTACK_AHEAD, FAIR_AHEAD } from './escort.js';
import { createScatter } from './scatter.js';
import { createHunt, planStoryStrikes } from './storystrikes.js';

/** The tender's way, from an edge of the sector to the beacon's foot: shorter than a convoy's, as the lighting takes its time after it. */
export const BEACON_ROUTE = 2100;
/** The tender's hull and shield as so many of an escort's freighter's: it is one great target where they are three small ones (tests/tools/escorts.mjs). */
export const TENDER_TOUGH = 11.5;
/** Docked, it is eased to its berth over this long… */
export const DOCK_TIME = 4;
/** …and the reactor then takes this long, its lights climbing the tower, before the beacon fires. */
export const LIGHT_TIME = 30;
/** The gate stands this far to the right of the tower: both past the field's rocks and wrecks. */
export const BESIDE_GATE = 78;
/** The beacon lit, those still after the tender jump away (scatter.js); the gate opens this long after it fires. */
export const GATE_AFTER = 3;

/** The reactor starts nothing under fire: its lights stop climbing until the tender has gone this long (s) unhit. */
export const STALLS = 1.2;

/**
 * What comes for the tender, and when: `at` 0 to 1 along its way (the first as an escort's, FAIR_START in), 1 as it docks and 1 to 2 the
 * LIGHT_TIME after it, whether or not fire holds the lights. Each group comes from `ahead` or from a flank: `near`, the one drawn for that
 * strike, or `far`, the other; or in `behind` you. Of each so many `hunt` you (storystrikes.js). The second is from both sides at once; the
 * third is the turn, a frigate across the road and their best after you; the fourth comes before the tender is in, a gunboat after you
 * for a while and then at the tender, and a frigate; and the last some twenty seconds behind it, as the lights begin to climb. These two have a
 * pack at your back each, and the last a gunboat and an elite frigate for you besides, at the tender till there is room on you (HUNT_MOST).
 */
export const STRIKES = Object.freeze([
  { at: 0, groups: [{ from: 'ahead', role: 'dart', count: 4 }, { from: 'ahead', role: 'gunboat', count: 1 }, { from: 'ahead', role: 'strafer', count: 1, hunt: 1 }] },
  { at: 0.36, groups: [{ from: 'near', role: 'gunboat', count: 1 }, { from: 'near', role: 'dart', count: 2 }, { from: 'far', role: 'rammer', count: 2, hunt: 2 }, { from: 'far', role: 'dart', count: 2 }] },
  { at: 0.66, groups: [{ from: 'ahead', role: 'frigate', count: 1 }, { from: 'near', role: 'strafer', count: 2, hunt: 1, grows: 0.1, lead: true }, { from: 'far', role: 'rammer', count: 2, hunt: 2 }, { from: 'ahead', role: 'dart', count: 2 }] },
  { at: 0.9, groups: [{ from: 'far', role: 'gunboat', count: 1, hunt: 1, huntsFor: 18 }, { from: 'near', role: 'dart', count: 3 }, { from: 'far', role: 'frigate', count: 1, hunt: 1 }, { behind: true, role: 'rammer', count: 2, hunt: 2, grows: 0.1 }] },
  { at: 1.15, groups: [{ from: 'near', role: 'gunboat', count: 1, hunt: 1 }, { from: 'far', role: 'frigate', count: 1, hunt: 1, lead: true }, { behind: true, role: 'rammer', count: 3, hunt: 3, grows: 0.1 }, { from: 'far', role: 'dart', count: 4 }] },
]);
/** The first sector its card is dealt in (storycard.js). */
const FROM = 3;

/** The sector `s` planned from `rng`: `{ heading (its road's first try, as an escort's), looks (the tender's), attacks (STRIKES, for the escort's director) }`. */
export function planBeacon(rng, s) {
  const heading = rng.range(0, 2 * Math.PI), looks = [rng.int(0, 0xffffffff)];
  const placed = STRIKES.map(({ at, groups }, i) => {
    const near = rng.chance(0.5) ? 'left' : 'right', side = { ahead: 'ahead', near, far: near === 'left' ? 'right' : 'left' };
    return { at, from: side[groups[0].from], groups: groups.map((g) => ({ ...g, from: side[g.from], ahead: i ? ATTACK_AHEAD : FAIR_AHEAD })) };
  });
  return { heading, looks, attacks: planStoryStrikes(rng, placed, { s, from: FROM }) };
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

/** The sector's mission, as sim.mission has an objective's: an escort's, with the beacon's own: `docked` and `lit` (seconds of each, 0 before), `stalled` (the reactor held by fire), `fired` (seconds since, null before) and its `place`. */
export const beaconMission = (route, attacks) => ({
  kind: 'beacon', total: 1, saved: 0, lost: 0, done: false, won: null, route, progress: 0, underway: 0, attacks,
  docked: 0, lit: 0, stalled: false, fired: null, place: beaconPlace(route),
});

/** How far the reactor is, 0 to 1. */
export const litShare = (m) => Math.min(1, m.lit / LIGHT_TIME);
/** What the tender's row in the roster counts: its way, then the reactor's. */
export const tenderShare = (m) => (m.docked > 0 ? litShare(m) : m.progress);

const _from = new Vector3();

/**
 * The sector's own part of `sim`, its mission made (beaconMission). `io.emit` an event, `io.flee(ship)` one of the
 * tender's attackers away for good. It says `tenderDocked` as the tender reaches its berth, `beaconStall` the first time fire
 * holds the reactor, and `beaconLit` as the beacon fires, which decides the sector: once the tower is lit nothing takes it back.
 */
export function createBeacon(sim, { emit, flee }) {
  const m = sim.mission, { dock } = m.place;
  const scatter = createScatter(sim, flee), hunt = createHunt(sim.player);
  let tender = null, had = Infinity, unhit = Infinity, told = false;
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
    /** How far all of it has come, as STRIKES counts it: 0 to 1 the tender's way, then on from 1 by the time in its berth. */
    along: () => (m.docked > 0 ? 1 + Math.max(0, m.docked - DOCK_TIME) / LIGHT_TIME : Math.min(m.progress, 1 - 1e-6)),
    /** Those of attack group `g` just in (`came`), are sent at the tender, its hunters at you. */
    sent: (g, came) => hunt.sent(g, came, () => tender),
    /** A step of the reactor, and after it of those that run from the light. */
    step(dt) {
      if (m.fired !== null) {
        m.fired += dt;
        scatter(dt);
        return;
      }
      tender ??= sim.freighters[0];
      hunt.step(dt);
      const { hull, shield } = tender.dmg, life = hull + shield;
      unhit = life < had - 1e-6 ? 0 : unhit + dt;
      had = life;
      m.stalled = false;
      if (m.done || m.docked < DOCK_TIME || !sim.player.alive) return;
      m.stalled = unhit < STALLS;
      if (m.stalled) {
        if (!told) emit({ type: 'beaconStall', pos: dock.pos.clone() });
        told = true;
        return;
      }
      m.lit += dt;
      if (m.lit < LIGHT_TIME) return;
      Object.assign(m, { lit: LIGHT_TIME, fired: 0, saved: 1, done: true, won: true });
      emit({ type: 'beaconLit', pos: m.place.foot.clone() });
    },
    /** Whether the sector may settle: the tender lost, or the beacon lit a moment ago. */
    settles: () => m.done && (m.fired === null || m.fired >= GATE_AFTER),
  };
}
