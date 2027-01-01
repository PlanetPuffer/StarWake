// Where a ship will be, along the turn it is flying: its nose turning on as it has turned over the last tenth of a second or so,
// no harder than it can, and its way coming round after the nose as flight.js has it. Whoever turns steadily, a corkscrew
// included, is foretold nearly as well as whoever flies straight; whoever changes the way they fly once something was laid by this
// is not. What the rogues' cruiser lays its aimed attacks by (roguecruiserguns.js). Nothing is made anew a step but a track for a
// ship never seen before.
import { Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS, forwardOf } from './flight.js';

/** Over how long a ship's turn is smoothed (s); one unseen for longer than `lost` s is watched anew; a way is foretold in `steps`. */
export const CURVE = Object.freeze({ over: 0.1, lost: 0.1, steps: 16 });
const SLOW = 1; // u/s: a path slower than this has no way to speak of
const _was = new Quaternion(), _q = new Quaternion(), _turn = new Vector3(), _nose = new Vector3(), _way = new Vector3(), _axis = new Vector3();

export function createForeteller() {
  const tracks = new WeakMap(); // by a ship's flight: when it was last seen, how it was turned then, how fast its nose follows, and its turn, smoothed (radians a second about that axis)
  return {
    /** `ship` as it flies at sim time `time`: to be told once a step of whoever may be asked of. */
    sees({ flight, params }, time) {
      let t = tracks.get(flight);
      if (!t) tracks.set(flight, t = { time: -Infinity, turned: new Quaternion(), turn: new Vector3(), align: FLIGHT_DEFAULTS.alignRate });
      const dt = time - t.time;
      if (dt <= 0) return;
      const { pitchRate, yawRate, rollRate, alignRate } = params?.yawRate ? params : FLIGHT_DEFAULTS;
      if (dt > CURVE.lost) t.turn.set(0, 0, 0);
      else {
        _q.copy(flight.quaternion).multiply(_was.copy(t.turned).invert());
        const sin = Math.sqrt(_q.x * _q.x + _q.y * _q.y + _q.z * _q.z), angle = 2 * Math.atan2(sin, Math.abs(_q.w));
        _turn.set(_q.x, _q.y, _q.z).multiplyScalar(sin > 1e-9 ? Math.sign(_q.w || 1) * angle / (sin * dt) : 0).clampLength(0, flight.knock > 0 ? 0 : Math.sqrt(pitchRate * pitchRate + yawRate * yawRate + rollRate * rollRate)); // (knocked, it tumbles: that is no turn it flies)
        t.turn.lerp(_turn, 1 - Math.exp(-dt / CURVE.over));
      }
      t.turned.copy(flight.quaternion);
      t.align = alignRate;
      t.time = time;
    },
    /** Where whoever flies `flight` will be in `s` seconds, turning on as it turns: into `out`. One never seen flies straight on, and so does one that slides: its way is not its nose's. */
    at(flight, s, out) {
      const { position, velocity, quaternion } = flight, t = tracks.get(flight), speed = velocity.length(), rate = t ? t.turn.length() : 0;
      if (s <= 0 || speed < SLOW || rate * s < 1e-3 || flight.slides) return out.copy(velocity).multiplyScalar(Math.max(0, s)).add(position);
      const dt = s / CURVE.steps, share = 1 - Math.exp(-t.align * dt);
      _q.setFromAxisAngle(_axis.copy(t.turn).divideScalar(rate), rate * dt);
      forwardOf(quaternion, _nose);
      _way.copy(velocity).divideScalar(speed);
      out.copy(position);
      for (let k = 0; k < CURVE.steps; k++) {
        out.addScaledVector(_way, speed * dt / 2);
        _nose.applyQuaternion(_q);
        const off = _way.angleTo(_nose);
        if (off > 1e-5) _way.applyAxisAngle(_axis.crossVectors(_way, _nose).normalize(), off * share);
        out.addScaledVector(_way, speed * dt / 2);
      }
      return out;
    },
  };
}
