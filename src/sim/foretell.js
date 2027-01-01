// Where a ship will be, along the turn it is flying: told by how its path has bent over the last quarter of a second, and no
// harder than it can turn. Whoever turns steadily is foretold as well as whoever flies straight; whoever changes the way they
// fly, after what was laid by this lies still, is not. What the rogues' cruiser lays its aimed attacks by (roguecruiserguns.js). Nothing is made anew
// a step but a track for a ship never seen before.
import { Vector3 } from 'three';
import { FLIGHT_DEFAULTS } from './flight.js';

/** Over how long a path's turn is smoothed (s); a ship unseen for longer than `lost` s is watched anew. */
export const CURVE = Object.freeze({ over: 0.25, lost: 0.1 });
const SLOW = 1, BARELY = 0.05; // u/s: a path slower than this has no way to speak of; rad/s: one that bends less has no plane
const _way = new Vector3(), _bend = new Vector3(), _on = new Vector3(), _across = new Vector3();

export function createForeteller() {
  const tracks = new WeakMap(); // by a ship's flight: when it was last seen, its velocity then (`way`), how that bent (`bend`, radians a second about that axis), and the turn it is in, smoothed (`turn`, the same)
  return {
    /** `ship` as it flies at sim time `time`: to be told once a step of whoever may be asked of. */
    sees({ flight, params }, time) {
      const { velocity } = flight;
      let t = tracks.get(flight);
      if (!t) tracks.set(flight, t = { time: -Infinity, way: new Vector3(), bend: new Vector3(), turn: new Vector3() });
      const dt = time - t.time;
      if (dt <= 0) return;
      if (dt > CURVE.lost) { t.bend.set(0, 0, 0); t.turn.set(0, 0, 0); } else {
        const { pitchRate, yawRate, rollRate } = params?.yawRate ? params : FLIGHT_DEFAULTS, was = t.way.length(), now = velocity.length();
        if (was > SLOW && now > SLOW) _bend.crossVectors(t.way, velocity).divideScalar(was * now * dt).clampLength(0, Math.max(pitchRate, yawRate));
        else _bend.set(0, 0, 0);
        // A ship that rolls as it turns flies a corkscrew: the plane its path bends in goes round its way, and the whole turn is about one axis that lies still.
        const least = t.bend.length() * _bend.length(), rolls = least > BARELY * BARELY ? _on.crossVectors(t.bend, _bend).dot(_way.copy(velocity).divideScalar(now)) / (least * dt) : 0;
        t.bend.copy(_bend);
        if (rolls !== 0) _bend.addScaledVector(_way, Math.max(-rollRate, Math.min(rollRate, rolls)));
        t.turn.lerp(_bend, 1 - Math.exp(-dt / CURVE.over));
      }
      t.way.copy(velocity);
      t.time = time;
    },
    /** Where whoever flies `flight` will be in `s` seconds, turning on as it turns: into `out`. One never seen flies straight on. */
    at(flight, s, out) {
      const { position, velocity } = flight, turn = tracks.get(flight)?.turn, rate = turn ? turn.length() : 0;
      if (rate * s < 1e-4) return out.copy(velocity).multiplyScalar(s).add(position);
      _bend.copy(turn).divideScalar(rate);
      _on.copy(_bend).multiplyScalar(velocity.dot(_bend)); // what of its way lies along the axis goes straight on; the rest goes round it
      _across.crossVectors(_bend, velocity);
      out.copy(velocity).sub(_on).multiplyScalar(Math.sin(rate * s) / rate).addScaledVector(_across, (1 - Math.cos(rate * s)) / rate);
      return out.addScaledVector(_on, s).add(position);
    },
  };
}
