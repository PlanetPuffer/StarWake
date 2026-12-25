// The Arsenal's fight (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md): its course, its doors stepped (their
// rules: launchdoors.js), the missiles they send put into flight, what a frame blown up tears off it, and how its deck
// guns take their turns between the waves. What any ship flies and aims by is ai.js's, which hands it in (its HELM):
// that file imports this one. The world calls `fireDoors` and `blowFrame`.
import { Quaternion, Vector3 } from 'three';
import { stageOf } from './boss.js';
import { DOORS, FRAMES, MISSILE, gunSpeaks, gunsTogether, loseFrame, stepDoors } from './launchdoors.js';
import { barrel, gunPoint, pivotOf } from './pivots.js';

/** A frame's blast knocks the ship this fast (u/s) away from the side it was on, harder with its missiles in it. */
const KNOCK = Object.freeze({ full: 7, empty: 3 });
/** A deck gun fires this many times as often while they fire together. */
export const HEAVY = 3;
const OVER = 2.4; // a wave that goes over the top leaves tipped this much toward the sky, for each 1 straight out

const _v = new Vector3(), _way = new Vector3(), _up = new Vector3(0, 1, 0), _inv = new Quaternion();

/** The side of `ship` that `at` is on: 1 its right, -1 its left. */
export const sideTo = (ship, at) => (_v.copy(at).sub(ship.flight.position).applyQuaternion(_inv.copy(ship.flight.quaternion).invert()).x >= 0 ? 1 : -1);

/** How many of `ship`'s missiles fly. */
export function flyingOf(ship, sim) {
  let n = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === ship.id) n++; });
  return n;
}

/** Its controls this step: its course, with `act: 'doors'` when its doors do something (see the world's ACTS). */
export function arsenal(ship, sim, dt, { flyCourse, target }) {
  const { doors } = ship.ai;
  stepDoors(doors, dt, { phase: stageOf(ship), facing: sideTo(ship, target(sim).position), flying: flyingOf(ship, sim) });
  const c = flyCourse(ship, sim, dt);
  return doors.did.length > 0 ? { ...c, act: 'doors' } : c;
}

/** The gun of its doors that door `cell` of frame `frame` is (null: the reload hatch's; see gen/warships/arsenal.js arsenalPlan). */
const doorGun = (frame, cell) => (frame ?? FRAMES) * DOORS + cell;

/**
 * What its doors did this step, in the world: a missile out of each mouth they sent one from, at `prey` (null: it
 * flies on straight), each doing `damage` of `kind` for `side`; and what is heard of it (`emit`).
 */
export function fireDoors(ship, sim, { emit, prey, damage, kind, side }) {
  const mouths = [];
  for (const ev of ship.ai.doors.did) {
    if (ev.type !== 'launch') {
      const at = ev.frames.length > 0 ? ship.parts.find((p) => p.mount.door === ev.frames[0]) : null;
      const type = ev.type === 'klaxon' ? 'klaxon' : 'doorsJammed';
      emit({ type, id: ship.id, frames: [...ev.frames], pos: (at ?? ship).flight.position.clone() });
      continue;
    }
    const g = doorGun(ev.frame, ev.cell), mouth = gunPoint(ship, g, new Vector3());
    barrel(ship, pivotOf(ship.plan, g), _way);
    if (ev.over) _way.addScaledVector(_up, OVER).normalize();
    const spawned = sim.ordnance.spawn({
      kind: 'missile', ribbon: true, pos: mouth, vel: _way.multiplyScalar(MISSILE.speed), damage, blast: MISSILE.blast, life: MISSILE.life,
      turnRate: ev.turn, speed: MISSILE.speed, target: prey, targetId: prey?.id ?? -1, owner: 'enemy', source: ship.id, damageKind: kind, side,
    });
    if (spawned) mouths.push(mouth);
  }
  if (mouths.length > 0) emit({ type: 'missile', pos: ship.flight.position.clone(), mouths, count: mouths.length, homing: prey !== null, owner: 'enemy', friendly: false });
}

/**
 * Frame `part` of `ship` is blown up: the share of its whole hull that tears off. With its missiles in it, the ship is
 * knocked and they are seen going off harmless.
 */
export function blowFrame(ship, part, emit) {
  const rounds = ship.ai.doors.frames[part.mount.door].rounds;
  const { full, tears } = loseFrame(ship.ai.doors, part.mount.door);
  ship.flight.velocity.addScaledVector(part.mount.up, -(full ? KNOCK.full : KNOCK.empty));
  emit({ type: 'frameBlow', id: ship.id, full, rounds, pos: part.flight.position.clone(), out: part.mount.up.clone() });
  return tears;
}

/**
 * Deck gun `gun`'s controls, `aimed` those it would fire by on its own (a turret's): it fires in its turn among those
 * that bear on you, and with all of them in the lull after a wave (launchdoors.js).
 */
export function deckGun(gun, aimed) {
  const { host } = gun.mount;
  gun.ai.bears = aimed.fire;
  if (!aimed.fire) return aimed;
  let place = 0, bearing = 0;
  for (const p of host.parts) {
    if (p.role !== 'turret' || !p.alive || p.stun > 0 || !p.ai.bears) continue; // a stunned one has no turn
    if (p === gun) place = bearing;
    bearing++;
  }
  return gunSpeaks(host.ai.doors, place, bearing) ? aimed : { ...aimed, fire: false };
}

/** How many times as often deck gun or any ship `e` fires now: HEAVY for an Arsenal's while its guns fire together. */
export const deckPace = (e) => (e.mount?.host.ai?.doors && gunsTogether(e.mount.host.ai.doors) ? HEAVY : 1);
