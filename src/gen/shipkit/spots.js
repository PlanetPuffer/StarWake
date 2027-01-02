// Where on a kit ship's painted plates something can be put: the Bloom's growths and the wounds of its damage.
import * as THREE from 'three';
import { DRIVEN, restState } from './motion.js';

export const WOUNDS = 3; // a ship's, and no more
const PLACES = 6;        // where a hull may be wounded, at most: each ship of it takes its own three of them
const PAINTED = 2, BARE = 4; // the last of the kit's slots (kit.js SLOTS) that is paint, and that is a plate
const APART = 1.3;       // how far apart a ship's wounds are, if they can be

/** `rng`'s pick of `count` painted plates of `geometry`, a broad one the likelier, that `faces(normal)` allows and stand `apart` from each other and off the seats in `clear` (arsenal.js), either side (`fixed`: none on a moving part): `{ at, on }` each, its middle and the moving part it is on (-1 none). `unit`: how big the ship is to one of yours, so a small one's plates count as broad as they look. `anywhere`: any point of a plate, not its middle alone, and of bare metal on a ship with no paint. */
export function spotsOn(geometry, rng, { count, faces, apart, clear = [], fixed = false, unit = 1, anywhere = false }) {
  const { position: p, normal: n, slot, part } = geometry.attributes, out = [];
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), middle = (v) => [0, 1, 2].reduce((sum, i) => sum.add(a.fromBufferAttribute(p, v + i)), new THREE.Vector3()).divideScalar(3);
  const within = (v) => { // a point of a triangle, any as likely as another
    let s = rng.next(), t = rng.next();
    if (s + t > 1) [s, t] = [1 - s, 1 - t];
    return new THREE.Vector3().fromBufferAttribute(p, v).multiplyScalar(1 - s - t).addScaledVector(a.fromBufferAttribute(p, v + 1), s).addScaledVector(a.fromBufferAttribute(p, v + 2), t);
  };
  const seated = (at) => clear.some(({ at: [x, , z], u }) => Math.hypot(Math.abs(at.x) - Math.abs(x), at.z - z) < 0.85 * u);
  const open = [];
  const gather = (last) => {
    for (let v = 0; v < p.count; v += 3) {
      if (slot.getX(v) > last + 0.5 || (fixed && part.getX(v) >= 0) || !faces(a.fromBufferAttribute(n, v)) || (!anywhere && seated(middle(v)))) continue;
      const area = b.fromBufferAttribute(p, v + 1).sub(a.fromBufferAttribute(p, v)).cross(c.fromBufferAttribute(p, v + 2).sub(a)).length();
      const grain = anywhere ? 10 : 1; // a hull of small plates has none broad enough for a whole one, but room for a point
      for (let i = Math.min(20 * grain, Math.floor((area * 16 * grain) / unit ** 2)); i > 0; i--) open.push(v); // none on a sliver, such as a fin's edge
    }
  };
  gather(PAINTED);
  if (anywhere && open.length === 0) gather(BARE); // a part of bare metal, such as a boss's gear
  for (let tries = 0; out.length < count; tries++) {
    if (anywhere && (!open.length || tries > 1e4)) throw new Error('no plate clear of the seats to put it on');
    const v = rng.pick(open), at = anywhere ? within(v) : middle(v);
    if (anywhere && seated(at)) continue;
    if (tries > 60 * (anywhere ? count : 1) || out.every((o) => o.at.distanceTo(at) > apart)) out.push({ at, on: part.getX(v) });
  }
  return out;
}

const SEEN = (n) => n.y * 0.45 + n.z * 0.9 >= 0.4; // a plate that faces up or aft, so the hurt is seen as the ship is flown
/** Where a ship of `geometry` is wounded. */
export const woundsOf = (geometry, rng) => spotsOn(geometry, rng, { count: WOUNDS, apart: APART, faces: SEEN }).map(({ at }) => at);

const LAID = 0.15; // a plate laid over a point no further off than this does not hide it: it is wounded with it
/** Whether nothing of `geometry` stands between `at`, on it, and `eye`. */
function open(geometry, at, eye) {
  const { position: p } = geometry.attributes, way = eye.clone().sub(at).normalize(), ray = new THREE.Ray(at.clone().addScaledVector(way, LAID), way);
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), hit = new THREE.Vector3();
  for (let v = 0; v < p.count; v += 3) if (ray.intersectTriangle(a.fromBufferAttribute(p, v), b.fromBufferAttribute(p, v + 1), c.fromBufferAttribute(p, v + 2), false, hit)) return false;
  return true;
}

const TURNED = { yaw: 1, pitch: 1, kick: 1, load: 1 };
const guns = (way) => Array.from({ length: 8 }, () => ({ yaw: way, pitch: way, kick: way })); // as many as a station has
/** All a ship can do, one thing at a time. */
const STATES = [{ jab: [1, 1, 1, 1, 1] }, { stride: 1 }, { feed: 0.5 }, { boost: 1, speed: 1 }, { speed: 0 }, { brake: 1 }, { act: 1, time: 0.7 }, { act: 1, time: 1.9 }, { hurt: 1 }, { kick: 1 }, { spin: 1 }, { pitch: 1 }, { pitch: -1 }, ...[0.2, 0.35, 0.5].map((breath) => ({ breath })), { tornR: 6, tornL: 6 }, { yaw: 1 }, { yaw: -1 }, { roll: 1 }, { roll: -1 }, { turrets: [TURNED, TURNED, TURNED, TURNED] }, { guns: guns(1) }]
  .map((s) => ({ ...restState(), ...DRIVEN(), guns: guns(0), ...s }));
const HARDLY = 0.3; // radians and units of the kit: a part that never moves more than this carries a wound, whose smoke stays where it is at rest
const small = (v) => !v || Math.hypot(...v) <= HARDLY;
/** Whether moving part `k` of `parts` (kit.js), and all it rides on, hardly moves whatever the ship does, and cannot come off (`name`). */
function steady(parts, k) {
  if (k < 0) return true;
  const { pose, on, name } = parts[k];
  return !name && STATES.every((s) => { const { turn, slide, flare = 0 } = pose(s); return small(turn) && small(slide) && small([flare]); }) && steady(parts, on);
}

/** Where the bare hull `geometry` (kit.js `sketch`), its moving `parts`, may be wounded: on plates that hardly move, off the seats in `clear`, or those of them `eye` can see if one is given, the ones nearest it, so what stands on the hull hides few of them and their smoke does not cross it. `unit`: how big the ship is to one of yours. */
export function placesOn(geometry, rng, { parts, clear, unit = 1, eye = null }) {
  const { part } = geometry.attributes, still = parts.map((_, k) => steady(parts, k));
  for (let v = 0; v < part.count; v++) if (still[part.getX(v)]) part.setX(v, -1);
  const spots = spotsOn(geometry, rng, { count: eye ? 4 * PLACES : PLACES, apart: (eye ? 0.3 : 0.6) * unit, faces: SEEN, clear, fixed: true, unit, anywhere: true }).map(({ at }) => at);
  if (!eye) return spots;
  const out = [], seen = spots.filter((at) => open(geometry, at, eye)).sort((a, b) => a.distanceTo(eye) - b.distanceTo(eye));
  for (const at of seen) if (out.length < PLACES && out.every((o) => o.distanceTo(at) > 0.6 * unit)) out.push(at);
  for (const at of seen) if (out.length < WOUNDS && !out.includes(at)) out.push(at); // a hull with few plates in sight
  return out.length < WOUNDS ? spots : out;
}
/** A ship's own wounds, `rng`'s pick of its hull's `places` (placesOn), well apart if they can be, or as far as they can. */
export function woundsFrom(places, rng, unit = 1) {
  const left = [...places], out = [];
  while (out.length < WOUNDS) {
    const off = (p) => Math.min(...out.map((o) => o.distanceTo(p))), far = left.filter((p) => off(p) > APART * unit);
    const at = far.length ? rng.pick(far) : left.reduce((a, b) => (off(b) > off(a) ? b : a));
    out.push(left.splice(left.indexOf(at), 1)[0]);
  }
  return out;
}
