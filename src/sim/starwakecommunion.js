// Communion, once in the last duel, in the third round of its road (the boss design, "Communion"): the black sky was never
// sky, and its stars are eyes. No attack on the ship but a welcome. The Starwake falls silent and drifts off toward the heart
// of it; then dozens of it stand round you, and the real one alone leaves a wake. Three hits of anything on that one, each
// tearing a strip of the sky away where you struck it, and every eye turns to you and its light goes through your ship, into
// the real sky; left alone it ends the same way. Here are its times, where the real one goes and what is torn;
// starwakefight.js flies the ship by it, and the view draws the sky (render/starwakesky.js), the many and the light.
import { Vector3 } from 'three';
import { leadTarget } from './ai.js';

/**
 * The sky opens for `turn` s (the same in `again` for whoever has seen it before), and `shuts` s in, its folds hide all that was there. Then the many stand, for `lasts` s at the most or until the `hits`rd hit, no two within `apart` s. Meanwhile it mends `mends` of its hull a second, to `most` and no further.
 * It keeps between `near` and `far` of you, drifting to the heart at `drift`, swaying `sways` (aside, up); struck, it goes `aside` of a turn round you, at up to `speed`.
 * Every `fires` s it fires `shots`, `gap` s apart, at `shot` a second. Then the light, for `light` s, and `rests` s in which it fires nothing yet; `homes` s into it, at its height, when it hides everything, you are both back where the sky shut, under the sun and the planets that were there.
 */
export const COMMUNION = Object.freeze({
  turn: 13, shuts: 6.2, hits: 3, apart: 1.5, lasts: 40, mends: 0.01, most: 0.32,
  near: 55, far: 150, drift: 14, sways: Object.freeze([34, 15]), aside: 1.15, speed: 190,
  fires: 6, first: 3, shots: 5, gap: 0.16, shot: 190,
  again: 6, light: 9.2, homes: 6.7, rests: 2,
});
/** The way to the great eye, the one place in the sky with no star in it, and how far it reaches (radians). */
export const HEART = Object.freeze(new Vector3(0.05, 0.13, -1).normalize().toArray()), REACH = 0.33;
/** A strip torn out of the sky: half as wide as this (radians, before its ragged edge), its middle never nearer the heart than `clear`, nor two of them nearer each other than `apart` of a turn; it opens in `opens` s. */
export const STRIP = Object.freeze({ wide: 0.17, clear: 0.62, apart: 0.35, opens: 1.3 });
/** How far off you it is let go to in the turn, and how soon (s). */
const LEAVES = Object.freeze({ far: 900, over: 9 });
/** Whom your radar shows about you, though nobody is there. */
export const FRIENDS = Object.freeze(['PATIENCE', 'WREN', 'HOME', 'ASH', 'MARGIT', 'ODELL', 'IONA', 'KEPT']);
/** What is said, by whom of them (null: your own ship): the first `at` so many s since the sky began to open, the others so many into the many, or by the hit it says. */
export const LINES = Object.freeze([
  Object.freeze({ text: 'It is like being held.', by: 'WREN', mode: 'turn', at: 10.4, hit: 0 }),
  Object.freeze({ text: 'Everybody is here.', by: null, mode: 'many', at: 1.2, hit: 1 }),
  Object.freeze({ text: 'I kept your place.', by: 'HOME', mode: 'many', at: 7, hit: 2 }),
]);
/** The hints before it, so long after the breath that opens rounds 1 and 2: a star that shuts and opens again, and `text` by somebody who is not there. */
export const HINTS = Object.freeze({ after: 11, text: 'Right beside you.', by: 'WREN' });

const heart = new Vector3().fromArray(HEART), _d = new Vector3(), _v = new Vector3(), _w = new Vector3(), _side = new Vector3(), _up = new Vector3(), UP = new Vector3(0, 1, 0);

/**
 * `{ mode ('none', 'turn', 'many', 'light', 'rests'), t (s in it), v (s since the sky began to open), hits, strips }`; a strip is all of the sky within STRIP.wide of `off` along `way` (a great circle, moved off along its axis), torn since `v` was `at`.
 * `done`: it has been. `on` while any of it is; `begin(before)`, `before` for whoever has seen it, `struck()` a hit on it, `end()`.
 */
export function createCommunion(rng) {
  const s = {
    mode: 'none', t: 0, v: 0, hits: 0, strips: [], said: 0, pace: 1, done: false, place: new Vector3(), lastHit: -Infinity, side: 1, salvo: 0, fireAt: 0,
    get on() { return s.mode !== 'none'; },
    begin(before = false) { Object.assign(s, { mode: 'turn', t: 0, v: 0, hits: 0, strips: [], said: 0, pace: before ? COMMUNION.turn / COMMUNION.again : 1, done: true, lastHit: -Infinity, side: rng.chance(0.5) ? 1 : -1 }); },
    end() { s.mode = 'none'; },
    /** The strip a hit on what is seen along `d` tears: through there, but clear of the heart and of the other. */
    tears(d) {
      const across = _v.copy(d).addScaledVector(heart, -d.dot(heart)); // from the heart to there, across the way to it
      if (across.lengthSq() < 1e-4) across.crossVectors(heart, UP);
      across.normalize();
      const first = s.strips[0];
      if (first && first.way.angleTo(across) < STRIP.apart * Math.PI) across.applyAxisAngle(heart, (_w.crossVectors(first.way, across).dot(heart) < 0 ? -1 : 1) * (STRIP.apart * Math.PI - first.way.angleTo(across)));
      s.strips.push({ way: across.clone(), off: Math.min(0.9, Math.max(STRIP.clear, d.dot(across))), at: s.v });
    },
    /** A hit on the real one, where it is `at`, `you` your flight: whether it counts. */
    struck(at, you) {
      if (s.mode !== 'many' || s.v - s.lastHit < COMMUNION.apart) return false;
      s.lastHit = s.v;
      s.hits++;
      _d.copy(at).sub(you.position).normalize();
      if (s.hits >= COMMUNION.hits) go('light');
      else {
        s.tears(_d);
        moves(_d, you);
      }
      return true;
    },
    /** `flight` its own, `you` yours; `tell` `{ stands(at) it is put there, empties(), homes() that sky is back, says(line) one of LINES, mends(share), fires(pos, vel) }`. */
    step(dt, flight, you, tell) {
      if (s.mode === 'none') return;
      const was = s.v, wasT = s.t;
      s.t += dt;
      s.v += s.mode === 'turn' ? s.pace * dt : dt;
      const line = LINES[s.said];
      if (line && ((s.mode === line.mode && (line.mode === 'turn' ? s.v : s.t) >= line.at) || (line.hit > 0 && s.hits >= line.hit))) { s.said++; tell.says(line); }
      if (was < COMMUNION.shuts && s.v >= COMMUNION.shuts) tell.empties();
      if (s.mode === 'turn' && s.v >= COMMUNION.turn) { // before you, a little aside: the first look finds the wake
        go('many');
        s.fireAt = COMMUNION.first;
        _d.set(0.62 * s.side, 0.16, -1).normalize().applyQuaternion(you.quaternion);
        s.place.copy(_d).multiplyScalar(COMMUNION.far).add(you.position);
        tell.stands(_v.copy(_d).applyAxisAngle(_up.set(0, 1, 0).applyQuaternion(you.quaternion), -0.45 * s.side).multiplyScalar(1.5 * COMMUNION.far).add(you.position));
      } else if (s.mode === 'many') {
        tell.mends(COMMUNION.mends * dt);
        if (s.t >= s.fireAt) {
          const speed = COMMUNION.shot;
          if (!leadTarget(flight.position, you.position, you.velocity, speed + you.velocity.length(), _d)) _d.copy(you.position);
          _d.sub(flight.position).setLength(speed + you.velocity.length());
          tell.fires(flight.position, _d);
          s.salvo = (s.salvo + 1) % COMMUNION.shots;
          s.fireAt = s.salvo === 0 ? s.fireAt - (COMMUNION.shots - 1) * COMMUNION.gap + COMMUNION.fires : s.t + COMMUNION.gap;
        }
        if (s.t >= COMMUNION.lasts) go('light');
      } else if (s.mode === 'light') {
        if (wasT < COMMUNION.homes && s.t >= COMMUNION.homes) tell.homes();
        if (s.t >= COMMUNION.light) go('rests');
      } else if (s.mode === 'rests' && s.t >= COMMUNION.rests) s.end();
    },
    /** How it flies this step: its velocity into `drift`, the way its nose goes into `nose`. */
    flies(dt, flight, you, drift, nose) {
      if (s.mode === 'many') {
        const [wide, high] = COMMUNION.sways;
        _w.copy(s.place);
        s.place.addScaledVector(heart, COMMUNION.drift * dt);
        const off = _d.copy(s.place).sub(you.position).length(); // it keeps with you, but may be flown up to
        if (off > COMMUNION.far) s.place.copy(you.position).addScaledVector(_d, COMMUNION.far / off);
        else if (off < COMMUNION.near) s.place.copy(you.position).addScaledVector(_d, COMMUNION.near / Math.max(off, 1e-3));
        drift.copy(s.place).sub(_w).divideScalar(dt); // what its place does
        _side.crossVectors(heart, UP).normalize();
        _d.copy(s.place).addScaledVector(_side, wide * Math.sin(0.62 * s.t)).addScaledVector(UP, high * Math.sin(1.13 * s.t + 1)).sub(flight.position);
        _d.multiplyScalar(1.4).clampLength(0, COMMUNION.speed);
        nose.copy(_d).addScaledVector(heart, 6).normalize();
        drift.add(_d);
      } else { // its engines out, it slides away to the heart
        const u = s.mode === 'turn' ? Math.min(1, s.v / LEAVES.over) : 1;
        nose.copy(you.position).sub(flight.position).normalize();
        _d.copy(heart).multiplyScalar((s.mode === 'turn' ? LEAVES.far * u * u : 0) + COMMUNION.far).add(you.position).sub(flight.position);
        drift.copy(_d).multiplyScalar(0.8).clampLength(0, s.mode === 'turn' ? (60 + 260 * u) * s.pace : 45).add(you.velocity);
      }
    },
    /** Whether the way `d` is in a strip that is torn. */
    torn: (d) => s.strips.some(({ way, off }) => Math.abs(d.dot(way) - off) < STRIP.wide),
  };
  function go(mode) { s.mode = mode; s.t = 0; }
  /** Its next place: so far round you from where it is, on the side it did not go to last, and not behind you. */
  function moves(d, you) {
    s.side = -s.side;
    _up.set(0, 1, 0).applyQuaternion(you.quaternion);
    _w.set(0, 0, -1).applyQuaternion(you.quaternion);
    const to = (side) => d.clone().applyAxisAngle(_up, side * COMMUNION.aside).addScaledVector(_up, rng.range(-0.25, 0.3)).normalize();
    let next = to(s.side);
    if (next.dot(_w) < 0.1) { s.side = -s.side; next = to(s.side); }
    s.place.copy(next).multiplyScalar(COMMUNION.far * rng.range(0.8, 1)).add(you.position);
  }
  return s;
}
