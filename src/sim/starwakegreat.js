// The Starwake's great attacks in the last duel (the boss design, "Its attacks"): the dash, which it does all through; its
// light, which flies its last pass again as it changes guns; and the last pass, the dash three times over, that ends the
// fight. Here is their course; starwakefight.js flies the ship by it, and the world does the harm.
import { Quaternion, Vector3 } from 'three';

/** The dash: it goes before you, `off` seconds of its going away (so whoever is slow has the same time to get aside of a faster one), for `sets` s at the most, faces you `warns` s with its plates lifting, and goes at `speed` for where you will be and `past` it. Within `wide` of it you lose `harm` of a stock hull. The first `first` s in, then no nearer than `every` s apart. */
export const DASH = Object.freeze({ off: 1.05, sets: 3.5, warns: 0.95, speed: 207, past: 70, harm: 0.35, wide: 12, first: 22, every: 12 });
/** The last pass: at `at` of its hull, which holds there till the third has gone by. Its light beside it, `aside` of it: none, one side, both. `rests` s between; it takes `sets` s at the most to come before you each time. */
export const LAST = Object.freeze({ at: 0.04, sets: 9, warns: Object.freeze([0.9, 0.7, 0.5]), speeds: Object.freeze([207, 260, 320]), harm: 0.35, light: 0.18, aside: 48, rests: 0.5 });
/** Its light: at every second change of guns it runs back over its last `lasts` s in `back` s, and flies them again as you saw them, about you as you fly now (where it first flew them lies far behind you by then): its pass turns after you at `turns` a second, slower than you can; its shots do `harm` of theirs. */
export const LIGHT = Object.freeze({ lasts: 4, back: 1.1, harm: 0.5, turns: 3 });
const RATE = 60, KEPT = LIGHT.lasts * RATE, WIDTH = 11; // a step kept, as you saw it: its place, its turn, whether it fired, and the mark it fired at

const AS_IT_WAS = new Quaternion(), ROUND = new Quaternion(0, 1, 0, 0);
const _side = new Vector3(), _at = new Vector3(), _q = new Quaternion();

/** One of its lights as it is drawn: `on` 0 (not there) to 1. */
const light = () => ({ on: 0, position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() });

/**
 * The course of its great attacks. `lights`: three, the first the one that flies again, two beside it in the last pass.
 * `mode`: 'none', 'sets' (it goes to its place), 'sign', 'goes'; `pass` null, or which of the last pass's three; `line` the way it goes.
 */
export function createGreat() {
  const lights = [light(), light(), light()], kept = new Float32Array(KEPT * WIDTH), line = new Vector3(), aside = new Vector3();
  const about = new Vector3(), turn = new Quaternion(), facing = new Quaternion(); // its light's pass: the place it is flown about, and as whose eyes look
  let n = 0, head = 0, replay = -1, length = 0, start = 0;
  const g = {
    lights, line, mode: 'none', t: 0, pass: null, side: 1, lifts: 0, nextAt: DASH.first, restsTill: 0, hit: 0,
    get busy() { return g.mode !== 'none'; },
    get warns() { return g.pass === null ? DASH.warns : LAST.warns[g.pass]; },
    get speed() { return g.pass === null ? DASH.speed : LAST.speeds[g.pass]; },
    /** How far before you it goes from. */
    get from() { return DASH.off * g.speed; },
    begin(pass = null) { Object.assign(g, { mode: 'sets', t: 0, pass, lifts: 0 }); },
    /** Called off, or done, at `now`; the next no sooner than its time. */
    end(now, soon = DASH.every) { Object.assign(g, { mode: 'none', t: 0, lifts: 0, nextAt: now + soon, restsTill: now + 1 }); lights[1].on = lights[2].on = 0; },
    /** It signs; its lights stand to its sides along `right`, as you lay then, and stay there however you roll. */
    sign(right) { g.mode = 'sign'; g.t = 0; aside.copy(right); },
    /** It goes from `at` along the line to `mark`, for `lasts` s. */
    go(at, mark) {
      const far = line.copy(mark).sub(at).length();
      line.divideScalar(far || 1);
      Object.assign(g, { mode: 'goes', t: 0, hit: 0, lasts: (far + DASH.past) / g.speed });
    },
    /** Its lights beside `f`, in a last pass's sign and as it goes. */
    beside(f) {
      const many = g.pass ?? 0;
      for (let k = 1; k <= 2; k++) {
        const l = lights[k];
        l.on = g.busy && g.mode !== 'sets' && many >= k ? 1 : 0;
        if (!l.on) continue;
        l.position.copy(f.position).addScaledVector(aside, (k === 1 ? g.side : -g.side) * LAST.aside);
        l.quaternion.copy(f.quaternion);
      }
    },
    /** What of a stock hull a step of its going costs you at `at`, `reach` your own size; once from each. */
    strikes(at, f, reach) {
      const wide = DASH.wide + reach;
      let harm = 0;
      if (!(g.hit & 1) && f.position.distanceTo(at) < wide) { g.hit |= 1; harm += g.pass === null ? DASH.harm : LAST.harm; }
      for (let k = 1; k <= 2; k++) if (lights[k].on && !(g.hit & (1 << k)) && lights[k].position.distanceTo(at) < wide) { g.hit |= 1 << k; harm += LAST.light; }
      return harm;
    },
    /** This step of its flight about `you`, kept: where `f` is, and where it fired (`mark`), or null. */
    keep(f, mark, you) {
      const i = head * WIDTH;
      _q.copy(you.quaternion).invert();
      _at.copy(f.position).sub(you.position).applyQuaternion(_q).toArray(kept, i);
      kept[i + 7] = mark ? 1 : 0;
      if (mark) _at.copy(mark).sub(you.position).applyQuaternion(_q).toArray(kept, i + 8);
      _q.multiply(f.quaternion).toArray(kept, i + 3);
      head = (head + 1) % KEPT;
      n = Math.min(n + 1, KEPT);
    },
    /** Its light slides off it, to fly about `you`, if it has flown long enough. */
    lightUp(you) {
      if (n < RATE) return false;
      [replay, length, start] = [0, n, (head - n + KEPT) % KEPT];
      about.copy(you.position);
      let behind = 0;
      for (let k = 0; k < n; k++) behind += Math.sign(kept[k * WIDTH + 2]);
      facing.copy(behind > 0 ? ROUND : AS_IT_WAS); // a pass flown mostly at your back is flown before your eyes
      turn.copy(you.quaternion).multiply(facing);
      return true;
    },
    get flying() { return replay >= 0; },
    lightOut() { replay = -1; lights[0].on = 0; },
    /** Its light a step on from `f`, the ship, about `you`: where it is; `fires(mark)` is called as it fires again. */
    stepLight(f, you, dt, fires) {
      if (replay < 0) return;
      const l = lights[0], was = _side.copy(l.position), back = LIGHT.back * RATE, step = replay++;
      let k = step < back ? Math.round((length - 1) * (1 - step / back)) : Math.floor(step - back);
      if (k >= length) { g.lightOut(); n = 0; return; }
      k = ((start + k) % KEPT) * WIDTH;
      about.addScaledVector(you.velocity, dt).lerp(you.position, LIGHT.turns * dt);
      turn.slerp(_q.copy(you.quaternion).multiply(facing), LIGHT.turns * dt);
      l.position.fromArray(kept, k).applyQuaternion(turn).add(about);
      l.quaternion.fromArray(kept, k + 3).premultiply(turn);
      const leaves = Math.min(1, step / 15); // it is seen to leave the ship
      if (leaves < 1) l.position.lerp(f.position, 1 - leaves);
      l.on = step < back ? 0.7 : 1;
      l.velocity.copy(l.position).sub(was).divideScalar(dt);
      if (step >= back && kept[k + 7]) fires(_at.fromArray(kept, k + 8).applyQuaternion(turn).add(about));
    },
  };
  return g;
}
