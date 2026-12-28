// Starfall, in the hands of the Starwake you fight (the boss design, "The end of the road": held breath): its shots stop in
// the air about you and hang there in a shell, one within the other; they turn their points in, and all of them fly at once
// at where you would be if you flew on as you did. Here is where each hangs, when it turns and when it goes. The fight
// (starwakefight.js) steps it, and the world lets the shots go. Nothing is allocated once it is made.
import { Quaternion, Vector3 } from 'three';
import { leadTarget } from './ai.js';

/**
 * A shell is laid within `lays` s, each shot `settles` s on its way from the ship to its place, and hangs `hangs` s. It goes where you go till it
 * turns its points in, `turns` s before it flies: from then on it only drifts on as you flew then, so whoever turns or changes their speed leaves its heart.
 * As it is laid none hangs within `clear` of the line of your nose, before you or behind: that way out is never closed. They fly at `speed`; each takes `harm` of a stock hull of 100, and no shell more than `most` of them.
 * The second of two goes `apart` s after the first. One that breathes draws in to `small` of its size and out to `large`, `swing` s each way: in, out, and in again as it turns its points; the second of two breathes out as the first breathes in.
 */
export const BREATH = Object.freeze({
  shells: Object.freeze([Object.freeze({ count: 30, wide: 46 }), Object.freeze({ count: 60, wide: 92 })]),
  lays: 0.9, settles: 0.4, hangs: 0.5, turns: 0.8, clear: 25, speed: 320, harm: 3, most: 10, apart: 1.6, swing: 0.8, small: 0.62, large: 1.2, follows: 7, past: 80,
});
/** The five, one for each round: how many shells, whether they breathe, and how long after the attack begins the first is laid (the last has the constellation round it, whose lines burn first). */
export const FORMS = Object.freeze([
  Object.freeze({ shells: 1, breathes: false, waits: 0 }),
  Object.freeze({ shells: 2, breathes: false, waits: 0 }),
  Object.freeze({ shells: 1, breathes: true, waits: 0 }),
  Object.freeze({ shells: 2, breathes: true, waits: 0 }),
  Object.freeze({ shells: 2, breathes: false, waits: 1.2 }),
]);
const TOUCH = 1.2; // a shot that hangs is this wide

/** When shell `i` of `form` turns its points in, in seconds from the attack's beginning. */
export function turnsAt(form, i) {
  const hung = form.waits + BREATH.lays + BREATH.settles;
  return hung + (form.breathes ? (2 + i) * BREATH.swing : BREATH.hangs + i * BREATH.apart);
}

const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const _p = new Vector3(), _v = new Vector3(), _q = new Quaternion(), _nose = new Vector3();

/** Places on a ball for `count` shots, spread evenly and never in rows; those near the line of your nose are moved out of it. */
function places(count, wide) {
  const at = new Float32Array(count * 3), least = BREATH.clear / wide, rim = Math.sqrt(1 - least * least);
  for (let k = 0; k < count; k++) {
    const z = (2 * (((k + 0.5) * 0.7548776662) % 1) - 1) * rim, a = 2 * Math.PI * (((k + 0.5) * 0.569840291) % 1), far = 0.94 + 0.12 * (((k + 0.5) * 0.3247179572) % 1), round = Math.sqrt(1 - z * z);
    at.set([Math.cos(a) * round * far, Math.sin(a) * round * far, z * far], k * 3);
  }
  return at;
}

const shell = ({ count, wide }) => ({
  count, wide, spots: places(count, wide), from: new Float32Array(count * 3), at: new Float32Array(count * 3), gone: new Uint8Array(count),
  laid: 0, size: 1, turned: 0, heart: new Vector3(), carry: new Vector3(), facing: new Quaternion(), loose: false, over: true, bundle: null,
});

/**
 * `{ shells, t, form, ... }`: `shells[i].at` where its shots are (three numbers each, the first `laid` of them, but those `gone`), `turned` how far their points are in (0 to 1), `heart` what they turn to.
 * `begin(form)`, then `step(dt, ship, you, seen, tell)`: `ship` and `you` the two flights, `seen` whether you are (where you are not, its shells hang about nobody new), and `tell`
 * `{ turns(i), flies(pos, vel, life, bundle), goes(i), touches(harm) }`.
 */
export function createBreath() {
  const shells = BREATH.shells.map(shell);
  const s = {
    shells, form: null, t: 0,
    get busy() { return s.form !== null; },
    /** How far its plates are lifted: with the points of the shell that turns. */
    get lifts() { let most = 0; for (const h of shells) if (!h.over && h.loose) most = Math.max(most, h.turned); return most; },
    begin(k) {
      s.form = FORMS[k];
      s.t = 0;
      shells.forEach((h, i) => { h.gone.fill(0); Object.assign(h, { laid: 0, size: 1, turned: 0, loose: false, over: i >= s.form.shells, bundle: { left: BREATH.most } }); });
    },
    end() { s.form = null; for (const h of shells) { h.over = true; h.laid = 0; } },
    step(dt, ship, you, radius, seen, tell) {
      if (s.form === null) return;
      if (s.t === 0) for (const h of shells) { h.heart.copy(you.position); h.facing.copy(you.quaternion); }
      s.t += dt;
      let left = false;
      for (let i = 0; i < shells.length; i++) {
        const h = shells[i];
        if (h.over) continue;
        left = true;
        const turn = turnsAt(s.form, i), now = s.t - turn;
        if (!h.loose && now >= 0) {
          h.loose = true;
          h.carry.copy(seen ? you.velocity : _v.set(0, 0, 0));
          tell.turns(i);
        }
        if (h.loose) h.heart.addScaledVector(h.carry, dt);
        else if (seen) {
          h.heart.copy(you.position);
          h.facing.slerp(_q.copy(you.quaternion), 1 - Math.exp(-BREATH.follows * dt));
        }
        h.turned = ease(now / (0.5 * BREATH.turns));
        if (s.form.breathes) {
          const swing = (now + 2 * BREATH.swing) / BREATH.swing; // from its first breath in: 0 to 1 in, to 2 out, to 3 in again
          h.size = swing <= 0 ? 1 : swing < 1 ? mix(1, BREATH.small, swing) : swing < 2 ? mix(BREATH.small, BREATH.large, swing - 1) : mix(BREATH.large, BREATH.small, swing - 2);
        }
        lay(h, s.t - s.form.waits, ship.position);
        if (now >= BREATH.turns) { go(h, tell); h.over = true; tell.goes(i); }
        else if (h.loose && seen) touch(h, you.position, radius, tell);
      }
      if (!left) s.form = null;
    },
  };
  /** The shots of `h` where they hang `t` seconds from its laying, the new ones on their way from `ship`. */
  function lay(h, t, ship) {
    const due = Math.min(h.count, Math.max(0, Math.ceil((t / BREATH.lays) * h.count)));
    while (h.laid < due) ship.toArray(h.from, 3 * h.laid++);
    for (let k = 0; k < h.laid; k++) {
      const age = t - (k * BREATH.lays) / h.count, u = ease(age / BREATH.settles);
      _p.fromArray(h.spots, 3 * k).multiplyScalar(h.wide * h.size).applyQuaternion(h.facing).add(h.heart);
      if (u < 1) _p.lerp(_v.fromArray(h.from, 3 * k), 1 - u);
      _p.toArray(h.at, 3 * k);
    }
  }
  /** All of `h` at its heart, at once. */
  function go(h, tell) {
    for (let k = 0; k < h.laid; k++) {
      if (h.gone[k]) continue;
      _p.fromArray(h.at, 3 * k);
      const speed = BREATH.speed * (0.94 + 0.12 * (((k + 0.5) * 0.618034) % 1));
      if (!leadTarget(_p, h.heart, h.carry, speed, _nose)) _nose.copy(h.heart);
      _v.copy(_nose).sub(_p);
      const far = _v.length();
      tell.flies(_p, _v.multiplyScalar(speed / Math.max(far, 1e-6)), (far + BREATH.past) / speed, h.bundle);
    }
  }
  /** You through one that hangs, once the shell no longer goes with you: it is spent on you. */
  function touch(h, at, radius, tell) {
    for (let k = 0; k < h.laid; k++) {
      if (h.gone[k] || _p.fromArray(h.at, 3 * k).distanceTo(at) > radius + TOUCH) continue;
      h.gone[k] = 1;
      if (h.bundle.left-- > 0) tell.touches(BREATH.harm / 100);
    }
  }
  return s;
}
const mix = (a, b, t) => a + (b - a) * ease(t);
