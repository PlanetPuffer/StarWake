// Dropships in any fight: one glides in to its spot, settles, sets down what it carries and lifts off again to fight over
// it (see ai.js dropship). What it carries, when it comes and where are the fight's (landingforce.js, basefight's); this
// flies it down and up. Draws from the fight's own stream.
import { Quaternion, Vector3 } from 'three';

const WAVE_MOST = 2;               // after the first, at most this many come down together

const GLIDE = 900;                 // one starts its glide this far off its spot…
export const GLIDE_TIME = 20;      // …and takes this long over it (s)…
const GLIDE_FALL = 330;            // …losing this much height…
const HOVER = 60;                  // …to this over the spot, then straight down in SETTLE, sits for UNLOAD (its load set
const SETTLE = 5;                  // down half way through) and lifts to HOVER again in LIFT
export const UNLOAD = 5;
const LIFT = 4;
const OVER = 45;                   // its glide keeps this over the ground it crosses
const PATROL = 130;                // free, it circles its spot at this height

const NOSE = new Vector3(0, 0, -1);
const _v = new Vector3(), _at = new Vector3();
const smooth = (t) => t * t * (3 - 2 * t);

/** `n` landings as waves: one alone, so there is time to learn what it does, then WAVE_MOST at a time. */
export function landingWaves(n) {
  const waves = [1];
  for (let left = n - 1; left > 0; left -= WAVE_MOST) waves.push(Math.min(left, WAVE_MOST));
  return waves;
}

/** A landing on `spot` (`{ x, z }`) still to come: its `ship`, its `phase` ('waiting', 'glide', 'settle', 'unload', 'lift', then 'landed', or 'down' if shot down with its load aboard), and whether its load is `out`. */
export const createLanding = (spot) => ({ spot, ship: null, out: false, phase: 'waiting', t: 0, from: null, facing: new Quaternion() });

/**
 * The dropships of one fight. `emit`, the sim's; `ground(x, z)`, the height they land on; `clear(at)`, whether the air
 * there is open; `dropship(at, facing)`, one made; `rng`, the fight's stream; `setDown(landing)`, what one carries put
 * on the ground.
 */
export function createDropships({ emit, ground, clear, dropship, rng, setDown }) {
  /** Where a dropship is `t` (0 to 1) along its glide from over `from` to HOVER over `spot`, into `out`. */
  function glideAt(spot, from, t, out) {
    const s = 1 - (1 - t) ** 1.6; // it slows as it comes in
    out.set(from.x + (spot.x - from.x) * s, 0, from.z + (spot.z - from.z) * s);
    const over = ground(spot.x, spot.z) + HOVER;
    out.y = Math.max(over + GLIDE_FALL * (1 - s), ground(out.x, out.z) + OVER);
    return out;
  }

  /** Fly landing `k`'s dropship down, set its load down and lift it off, holding while it is stunned. */
  function land(k, dt) {
    const e = k.ship, f = e.flight, { spot } = k, held = e.stun > 0 ? 0 : dt;
    k.t += held;
    const low = ground(spot.x, spot.z) + e.plan.foot, high = ground(spot.x, spot.z) + HOVER;
    _at.set(spot.x, high, spot.z);
    if (k.phase === 'glide') {
      glideAt(spot, k.from, Math.min(1, k.t / GLIDE_TIME), _at);
      if (k.t >= GLIDE_TIME) next(k, 'settle');
    } else if (k.phase === 'settle') {
      _at.y = high + (low - high) * smooth(Math.min(1, k.t / SETTLE));
      if (k.t >= SETTLE) next(k, 'unload');
    } else if (k.phase === 'unload') {
      _at.y = low;
      if (!k.out && k.t >= UNLOAD / 2) {
        k.out = true;
        setDown(k);
      }
      if (k.t >= UNLOAD) next(k, 'lift');
    } else {
      _at.y = low + (high - low) * smooth(Math.min(1, k.t / LIFT));
    }
    f.velocity.copy(_at).sub(f.position).divideScalar(dt);
    f.position.copy(_at);
    f.quaternion.copy(k.facing);
    f.spin.set(0, 0, 0);
    if (k.phase !== 'lift' || k.t < LIFT) return;
    k.phase = 'landed';
    e.landing = false;
    f.throttle = 1;
    _v.copy(NOSE).applyQuaternion(k.facing).multiplyScalar(e.plan.radius); // it moves off along its nose
    f.velocity.copy(_v);
    e.bound = new Vector3(spot.x, ground(spot.x, spot.z) + PATROL, spot.z);
  }
  const next = (k, phase) => { k.phase = phase; k.t = 0; };

  return {
    /** Sends landing `k`'s dropship: its glide starts GLIDE off its spot on the bearing with the clearest air. */
    send(k) {
      let best = null, most = -1;
      const start = rng.range(0, Math.PI * 2);
      for (let i = 0; i < 8; i++) {
        const a = start + (i * Math.PI) / 4, from = new Vector3(k.spot.x + Math.cos(a) * GLIDE, 0, k.spot.z + Math.sin(a) * GLIDE);
        let open = 0;
        for (let s = 0; s <= 9; s++) if (clear(glideAt(k.spot, from, s / 9, _at))) open++;
        if (open > most) [best, most] = [from, open];
      }
      k.from = best;
      glideAt(k.spot, best, 0, _at);
      k.facing.setFromUnitVectors(NOSE, _v.set(k.spot.x - best.x, 0, k.spot.z - best.z).normalize());
      k.ship = dropship(_at, k.facing);
      k.ship.landing = true; // held on its way down and up again by `land`, not its own flight (see the world's anchored)
      next(k, 'glide');
      emit({ type: 'dropship', id: k.ship.id, pos: _at.clone() });
    },
    /** Landing `k` over `dt`: its dropship on its way, or how it ended with it shot down. */
    step(k, dt) {
      if (!k.ship || k.phase === 'landed' || k.phase === 'down') return;
      if (k.ship.alive) land(k, dt);
      else k.phase = k.out ? 'landed' : 'down';
    },
  };
}
