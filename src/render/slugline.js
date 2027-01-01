// The light of the Hegemony's destroyers' railguns (sim/hegemonyattacks.js, the destroyers' design §5 and §7): the thin lane that warns, growing out of the
// muzzle and following its nose, then lying still and bright; the slug, one streak; the flash in the open tip: one draw, laid anew each frame from the lanes as they
// stand, and none while there is none. What burns along the line after it: burningline.js.
import { Color, Vector3 } from 'three';
import { RAILGUN } from '../sim/hegemonyattacks.js';
import { createBurningLines } from './burningline.js';
import { createSoftLines } from './softlines.js';

const LANES = 5;                 // burning or warning at once, at the most
const WARNS = RAILGUN.follow + RAILGUN.hold, LASTS = RAILGUN.wait + RAILGUN.burn;
const SLUG = { lasts: 0.13, long: 420 }; // the streak: down the whole line in so long, this much of it lit at once
const FLASH = 0.16;
const GROWS = 0.45, LOCKS = 0.12; // the lane takes this long to reach its end, and to come up bright as it stops
const BORE = RAILGUN.width;       // half as wide as the open tip, and the most anything here is off the line

const ORANGE = new Color(0xf07818), HOT = new Color(1, 0.62, 0.26), _tone = new Color();
const LANE = { wide: 0.16, hair: 0.0024, near: 26, runs: 0.5, tail: 300 }, FIXED = { wide: 0.2, hair: 0.003, near: 26, tail: 300 };
const STREAK = { wide: 0.4, tip: 0.6, hair: 0.003, near: 14 }, AHEAD = { wide: BORE * 0.7, tip: 0.3, near: 20 }, ACROSS = { wide: BORE * 0.7, near: 20 };
const _a = new Vector3(), _b = new Vector3(), _u = new Vector3();
const ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** How long ago `lane`'s warning began, or its slug left (s). */
export const warnedFor = (lane) => (lane.phase === 'follow' ? RAILGUN.follow - lane.t : WARNS - lane.t);
export const firedFor = (lane) => (lane.phase === 'wait' ? RAILGUN.wait - lane.t : LASTS - lane.t);
export const warning = (lane) => lane.phase === 'follow' || lane.phase === 'hold';

/** All of them under `root`: `begin()`, `add(lane, muzzle)` each lane that is at anything (`muzzle`: where the open tip is now, or null), `end(time)`. */
export function createSlugLines(root) {
  const lines = createSoftLines(root, LANES * 3, 'slug lines'), burning = createBurningLines(root, { lanes: LANES, lasts: LASTS, wide: BORE, slug: SLUG.lasts, reach: RAILGUN.reach });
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
  return {
    meshes: [lines.mesh, burning.mesh],
    begin() { lines.begin(); burning.begin(); },
    add(lane, muzzle) {
      if (lane.phase === null) return;
      _u.set(0, 1, 0).cross(lane.dir);
      if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0);
      _u.normalize();
      const from = muzzle ?? lane.from;
      if (warning(lane)) return void warns(lane, from);
      const age = firedFor(lane);
      slug(lane, from, age);
      burning.add(lane.from, lane.to, age);
    },
    end(time) { lines.end(time); burning.end(time); },
    dispose() { lines.dispose(); burning.dispose(); },
  };
}
