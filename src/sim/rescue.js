// A downed mate's escape pod and the shuttle that fetches it (the hangar command design, §2). A squadron mate whose ship
// burned leaves a pod where they fell, in any sector your capital takes ships in: a mark, which nothing shoots. From the
// bay a rescue shuttle flies out to it and back: a plain wingman's hull and speed and no gun, hunted as a wingman is. It
// flies with your side's freighters (the world's `sim.freighters`), so it is no one's wingman and takes no place in the
// wing. Home, the pilot's log says they were fetched and the bank makes no roll (pilots.js settlePilots); shot down, the
// money is gone and the roll stands.
import { hullGap, nearHull, toLocal } from './boss.js';
import { liftControls } from './bayorders.js';
import { makeFor } from './wing.js';
import { Vector3 } from 'three';

/** The shuttle takes a pod aboard this near it. */
export const PICK_UP = 25;
/** A pod keeps this clear of a capital's hull, as one comes over it, drifting off at PUSH… */
const HULL_CLEAR = 30, PUSH = 25;
/** …and is thrown this clear of a star's heat or a planet's surface, and this far inside the arena's edge, where a shuttle can follow. */
const BODY_CLEAR = 60, EDGE_CLEAR = 60;

const _off = new Vector3();

/** Whether pod `p` is out there still, to be marked and drawn. */
export const drifting = (p) => p.state === 'adrift' || p.state === 'called';

/**
 * The pods of `sim` (`sim.pods`: `{ mate, ship, callsign, pos, state }`, `mate` who is in it, `ship` the id of the ship
 * they lost, `state` 'adrift', 'called' (a shuttle sent), 'aboard' it, 'home', or 'lost' with it or your capital) and its shuttles.
 * `bringIn(f)` steers ship `f` into a bay of your capital's: true once inside, false on the way, null with none to go to;
 * `open()` whether your capital fetches pods now (it has not fallen), and `arena` the arena's radius;
 * `fetched(mate)` is the pilot home; `gone(f)` takes ship `f` off the field; `emit`.
 */
export function createRescue(sim, { bringIn, open, arena, fetched, gone, emit }) {
  const { pods } = sim;

  function home(pod) {
    pod.state = 'home';
    fetched(pod.mate);
    emit({ type: 'podFetched', id: pod.ship, callsign: pod.callsign });
  }

  return {
    /** Squadron mate's ship `w` has burned: their pod. */
    drop(w) {
      const pos = w.flight.position.clone().clampLength(0, arena - EDGE_CLEAR);
      for (const b of sim.bodies) {
        const clear = b.harm + BODY_CLEAR, d = _off.copy(pos).sub(b.pos).length();
        if (d < clear) pos.addScaledVector(d > 1e-6 ? _off.divideScalar(d) : _off.set(0, 1, 0), clear - d);
      }
      pods.push({ mate: w.mate, ship: w.id, callsign: w.callsign, pos, state: 'adrift' });
    },
    /** Squadron mate's ship `w` is lost and your capital's ward has them already (see world.js downPilot): nothing to fetch. */
    took(w) {
      pods.push({ mate: w.mate, ship: w.id, callsign: w.callsign, pos: w.flight.position.clone(), state: 'home' });
    },
    /** The pod of ship `ship` that a shuttle may be sent for now: one at a time. Null with none. */
    canFetch: (ship) => (pods.some((p) => p.state === 'called' || p.state === 'aboard') ? null : pods.find((p) => p.ship === ship && p.state === 'adrift') ?? null),
    /** `pod`'s shuttle never left the bay. */
    back(pod) {
      pod.state = 'adrift';
    },
    /** Shuttle `f` is shot down: with the pod, if it had it; else the pod is adrift still. */
    lost(f) {
      const pod = f.shuttle, had = pod.state === 'aboard';
      pod.state = had ? 'lost' : 'adrift';
      emit({ type: 'shuttleLost', id: f.id, callsign: pod.callsign, had });
    },
    /** Shuttle `f`'s controls this step: out of the bay, to the pod, and home; with no bay left to go to, it flies by you. */
    controls(f) {
      if (f.lift) return liftControls(f);
      const pod = f.shuttle;
      if (pod.state === 'called') {
        if (f.flight.position.distanceTo(pod.pos) > PICK_UP) return makeFor(f, sim, pod.pos, 0, true);
        pod.state = 'aboard';
        emit({ type: 'podAboard', id: f.id, callsign: pod.callsign });
      }
      const inside = bringIn(f);
      if (inside) {
        gone(f);
        home(pod);
      }
      if (inside === null) return makeFor(f, sim, sim.player.flight.position, sim.player.flight.velocity.length(), true);
      return makeFor(f, sim, f.dock.point, f.dock.cap.flight.velocity.length(), f.dock.phase === 'approach');
    },
    /** A step: a pod a capital comes over drifts off its hull; your capital fallen, one no shuttle was sent for is lost. */
    step(dt) {
      for (const pod of pods) {
        if (pod.state === 'adrift' && !open()) pod.state = 'lost';
        if (!drifting(pod)) continue;
        for (const cap of sim.solidHulls) {
          if (!nearHull(cap, pod.pos, HULL_CLEAR) || hullGap(cap, pod.pos) >= HULL_CLEAR) continue;
          toLocal(cap, pod.pos, _off).setZ(0); // off its keel line, not along it
          if (_off.lengthSq() < 1) _off.set(0, 1, 0);
          pod.pos.addScaledVector(_off.normalize().applyQuaternion(cap.flight.quaternion), PUSH * dt);
        }
      }
    },
    /** You warp out: a shuttle with the pod aboard comes with you, and in a sector cleared one on its way is as good as home. */
    warped() {
      for (const pod of pods) if (pod.state === 'aboard' || (pod.state === 'called' && sim.cleared)) home(pod);
    },
  };
}
