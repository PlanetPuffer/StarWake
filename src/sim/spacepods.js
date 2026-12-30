// The Bloom's shell pods in the attack on your base fought in space (basespace.js; the design of its attack on Cairn, sections 3 and 4):
// the same as fall on its ground (basepods.js), each on a lane of its own from far out to the way down. One shot on its way is lost
// with all in it; every second one that gets down breaks one thing of the base's. The fight asks of it what it asks of a navy's dropships.
import { Quaternion, Vector3 } from 'three';

/** A pod's lane: so many s from end to end, from `far` out, within `spread` radians to a side of the way they come and so steep a way down (`high`, radians), to within `apart` of the way down's middle. */
export const POD_LANE = Object.freeze({ takes: 26, far: 1580, spread: 0.42, high: Object.freeze([0.1, 0.42]), apart: 90 });
/** Of those that get down, every so many-th breaks one thing. */
export const POD_BREAKS = 2;
/** Its hull up here, of one's over the ground: it is met alone, with nobody's guns but the base's few ships' beside yours (as basespace.js DROPSHIP_UP). */
export const POD_UP = 0.5;
const TELLS = 60; // units: no two of a wave set out nearer to each other

const UP = new Vector3(0, 1, 0), _was = new Vector3();

/** Pods over `sim`'s base, `out` the way up from it, `way` the level way they come, `across` that, `through` where one is down; `pod(at, turn)`: one made; `gone(ship)`: one let go of; `breaks()`: one thing of the base's breaks. */
export function createSpacePods({ sim, emit, pod, gone }, { rng: draws, out, way, across, through, breaks }) {
  const rng = draws.fork('pods'), landings = [], crossing = (k) => k.phase === 'crosses' && k.ship.alive;
  let down = 0;

  /** Where one sets out: anywhere of a broad front, high or low, off the others that are there. */
  function start() {
    let at = null;
    for (let tries = 0; tries < 12; tries++) {
      const high = rng.range(...POD_LANE.high);
      at = way.clone().applyAxisAngle(out, rng.range(-POD_LANE.spread, POD_LANE.spread)).multiplyScalar(POD_LANE.far * Math.cos(high)).addScaledVector(out, POD_LANE.far * Math.sin(high));
      if (landings.every((k) => !crossing(k) || k.start.distanceTo(at) > TELLS)) break;
    }
    return at;
  }

  return {
    landings,
    up: () => landings.reduce((n, k) => n + (crossing(k) ? 1 : 0), 0),
    send(w) {
      const from = start(), to = through.clone().addScaledVector(across, rng.range(-POD_LANE.apart, POD_LANE.apart)), long = from.distanceTo(to), back = from.clone().sub(to).normalize();
      const turn = new Quaternion().setFromUnitVectors(UP, back).multiply(new Quaternion().setFromAxisAngle(UP, rng.range(0, 2 * Math.PI)));
      const ship = Object.assign(pod(from.clone(), turn), { landing: true }), { dmg } = ship; // (held on its lane by `step`, not its own flight: see the world's anchored)
      dmg.hull = dmg.hullMax *= POD_UP;
      landings.push({ n: landings.length, wave: w, phase: 'crosses', t: 0, start: from, at: to, from: back, turn, long, gone: 0, ship, broke: undefined });
      emit({ type: 'pod', what: 'sent', id: ship.id, pos: from.clone(), side: null });
    },
    step(dt) {
      for (const k of landings) {
        k.t += dt;
        if (!crossing(k)) continue;
        const { ship } = k, { flight: f } = ship;
        if (!(ship.stun > 0)) k.gone = Math.min(k.long, k.gone + (dt * k.long) / POD_LANE.takes);
        _was.copy(f.position);
        f.position.copy(k.start).lerp(k.at, k.gone / k.long);
        f.velocity.copy(f.position).sub(_was).divideScalar(dt);
        if (k.gone < k.long) continue;
        Object.assign(k, { phase: 'past', t: 0 });
        emit({ type: 'dropshipPast', id: ship.id, pos: f.position.clone(), pod: true });
        gone(ship);
        if (++down % POD_BREAKS === 0) breaks();
      }
    },
    /** `ship` is shot down: with all that was in it. */
    fell(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k?.phase === 'crosses') { Object.assign(k, { phase: 'broken', broke: 'crosses', t: 0 }); emit({ type: 'pod', what: 'breaks', id: ship.id, pos: ship.flight.position.clone(), side: null }); }
    },
  };
}
