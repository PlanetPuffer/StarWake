// The light of the Hegemony's destroyers' railguns (sim/hegemonyattacks.js, the destroyers' design §5 and §7): the thin lane that warns, growing out of the
// muzzle and following its nose, then lying still and bright; the slug, one streak; the flash in the open tip; and then no beam but embers, each by itself,
// that drift and die along the line for as long as it burns. All of it one draw, laid anew each frame from the lanes as they stand, and none while there is none.
import { Color, Vector3 } from 'three';
import { RAILGUN } from '../sim/hegemonyattacks.js';
import { createSoftLines } from './softlines.js';

/** How many embers one line has: all alight by the time it burns, the last of them out as it stops. */
export const EMBERS = 160;
const LANES = 5;                 // burning or warning at once, at the most
const WARNS = RAILGUN.follow + RAILGUN.hold, LASTS = RAILGUN.wait + RAILGUN.burn;
const SLUG = { lasts: 0.13, long: 420 }; // the streak: down the whole line in so long, this much of it lit at once
const FLASH = 0.16;
const GROWS = 0.45, LOCKS = 0.12; // the lane takes this long to reach its end, and to come up bright as it stops
const RISES = 0.14, DIES = 0.6;   // an ember
const BORE = RAILGUN.width;       // half as wide as the open tip, and the most anything here is off the line

const ORANGE = new Color(0xf07818), HOT = new Color(1, 0.62, 0.26), DULL = new Color(0.62, 0.1, 0.02), _tone = new Color();
const LANE = { wide: 0.16, hair: 0.0024, near: 26, runs: 0.5, tail: 300 }, FIXED = { wide: 0.2, hair: 0.003, near: 26, tail: 300 };
const STREAK = { wide: 0.4, tip: 0.6, hair: 0.003, near: 14 }, AHEAD = { wide: BORE * 0.7, tip: 0.3, near: 20 }, ACROSS = { wide: BORE * 0.7, near: 20 };
const EMBER = { wide: 0.1, tip: 0.6, hair: 0.0042, near: 16 };

const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** Each ember's own: how far down the line (a share of its reach), where about it, how fast it drifts on and out, how long it is, when it lights and when it is out (s after the slug), how fast it flickers. */
const OWN = Array.from({ length: EMBERS }, (_, i) => ({
  on: (i + 0.15 + 0.7 * rnd(i, 1)) / EMBERS, turn: rnd(i, 2) * Math.PI * 2, off: 0.2 + 0.5 * rnd(i, 3), out: 0.9 + 1.2 * rnd(i, 4), drift: 1.5 + 5 * rnd(i, 5), long: 1 + 2.4 * rnd(i, 6) ** 2,
  from: 0.06 + 0.24 * rnd(i, 7), to: LASTS - 0.75 * rnd(i, 8) ** 2, beat: 9 + 9 * rnd(i, 9), strong: 0.35 + 0.85 * rnd(i, 10), c: Math.cos(rnd(i, 2) * Math.PI * 2), s: Math.sin(rnd(i, 2) * Math.PI * 2),
}));
const _a = new Vector3(), _b = new Vector3(), _u = new Vector3(), _v = new Vector3();
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** How long ago `lane`'s warning began, or its slug left (s). */
export const warnedFor = (lane) => (lane.phase === 'follow' ? RAILGUN.follow - lane.t : WARNS - lane.t);
export const firedFor = (lane) => (lane.phase === 'wait' ? RAILGUN.wait - lane.t : LASTS - lane.t);
export const warning = (lane) => lane.phase === 'follow' || lane.phase === 'hold';

/** All of them under `root`: `begin()`, `add(lane, muzzle, time)` each lane that is at anything (`muzzle`: where the open tip is now, or null), `end(time)`. */
export function createSlugLines(root) {
  const lines = createSoftLines(root, LANES * (EMBERS + 3), 'slug lines');
  /** The lane of one that warns, from its muzzle on. */
  function warns(lane, from) {
    const age = warnedFor(lane), fixed = lane.phase === 'hold' ? ease((RAILGUN.hold - lane.t) / LOCKS) : 0;
    _b.copy(lane.to).sub(from).multiplyScalar(ease(age / GROWS)).add(from);
    lines.add(from, _b, ORANGE, 0.75 * (1 - fixed), LANE);
    lines.add(from, _b, _tone.copy(ORANGE).lerp(HOT, 0.2), 1.7 * fixed, FIXED);
  }
  function slug(lane, from, age) {
    const reach = from.distanceTo(lane.to), head = (age / SLUG.lasts) * (reach + SLUG.long);
    if (age < SLUG.lasts) {
      _a.copy(from).addScaledVector(lane.dir, Math.min(reach, Math.max(0, head - SLUG.long)));
      _b.copy(from).addScaledVector(lane.dir, Math.min(reach, head));
      lines.add(_a, _b, HOT, 1.6, STREAK);
    }
    const flash = 1 - age / FLASH;
    if (flash <= 0) return;
    lines.add(from, _b.copy(from).addScaledVector(lane.dir, 4 * BORE), HOT, 2.8 * flash * flash, AHEAD);
    lines.add(_a.copy(from).addScaledVector(_u, -BORE), _b.copy(from).addScaledVector(_u, BORE), HOT, 2.8 * flash * flash, ACROSS);
  }
  function embers(lane, age, time) {
    const { from, dir } = lane, reach = from.distanceTo(lane.to), cools = age / LASTS;
    for (let i = 0; i < EMBERS; i++) {
      const e = OWN[i], on = e.on * RAILGUN.reach + e.drift * age;
      if (on > reach) break;
      if (age <= e.from || age >= e.to) continue;
      const up = Math.min(1, (age - e.from) / RISES), left = Math.min(1, (e.to - age) / DIES), strong = e.strong * up * up * (3 - 2 * up) * left * left * (3 - 2 * left);
      const { c, s } = e, off = Math.min(BORE, e.off + e.out * age * 0.5);
      const x = c * off, y = s * off, slant = 1 - 0.25 * e.long / off; // (by number: a fraction handed to a call is made on the heap, and there are hundreds a frame)
      _b.x = from.x + dir.x * on + _u.x * x + _v.x * y; _b.y = from.y + dir.y * on + _u.y * x + _v.y * y; _b.z = from.z + dir.z * on + _u.z * x + _v.z * y;
      const back = on - e.long, x1 = x * slant, y1 = y * slant;
      _a.x = from.x + dir.x * back + _u.x * x1 + _v.x * y1; _a.y = from.y + dir.y * back + _u.y * x1 + _v.y * y1; _a.z = from.z + dir.z * back + _u.z * x1 + _v.z * y1;
      const k = strong * (4.2 - 1.6 * cools) * (0.82 + 0.18 * Math.sin(time * e.beat + e.turn)), orange = Math.min(1, 0.35 + cools * 2.2);
      _tone.r = k * (DULL.r + (HOT.r + (ORANGE.r - HOT.r) * orange - DULL.r) * left);
      _tone.g = k * (DULL.g + (HOT.g + (ORANGE.g - HOT.g) * orange - DULL.g) * left);
      _tone.b = k * (DULL.b + (HOT.b + (ORANGE.b - HOT.b) * orange - DULL.b) * left);
      lines.add(_a, _b, _tone, 1, EMBER);
    }
  }
  return {
    mesh: lines.mesh,
    begin: () => lines.begin(),
    add(lane, muzzle, time) {
      if (lane.phase === null) return;
      _u.set(0, 1, 0).cross(lane.dir);
      if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0);
      _v.copy(lane.dir).cross(_u.normalize());
      const from = muzzle ?? lane.from;
      if (warning(lane)) return void warns(lane, from);
      const age = firedFor(lane);
      slug(lane, from, age);
      embers(lane, age, time);
    },
    end: (time) => lines.end(time),
    dispose: () => lines.dispose(),
  };
}
