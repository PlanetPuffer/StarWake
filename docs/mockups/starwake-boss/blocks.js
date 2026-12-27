// What the three great wrecks are made of: the game's own warships of both navies, drawn plain and laid at any turn and
// size, the living hull that binds them, and a few great guns and engines. Lengths are the kit's (10 world units to one).
import * as THREE from 'three';
import { bastion } from '../../../src/gen/capitals/bastion.js';
import { talon } from '../../../src/gen/capitals/talon.js';
import { DRAW_CRUISER } from '../../../src/gen/shipkit/cruisers.js';
import { DREADNOUGHTS } from '../../../src/gen/warships/dreadnought.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const u = clamp(t); return u * u * (3 - 2 * u); };
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Both navies' paints, and the living hull's: the Hive-ark's own dusk and its teal, over a warm light from inside. */
export const PAINTS = {
  compact: { body: 0xd4dbe4, accent: 0x2f6db5, patch: 0x8e9cae, mark: 0x66788f, fire: 0x9fd8ff, lamp: 0x9fd8ff },
  hegemony: { body: 0xa08c72, accent: 0xb85a2a, patch: 0x70645a, mark: 0xb06a48, fire: 0xffb050, lamp: 0xffb050 },
  skin: { body: 0x786d84, accent: 0x51465f, patch: 0x7c7088, skin: 0x625670, flesh: 0x4a3f58, vein: 0x4fd8c0, fibre: 0x4fd8c0, fire: 0xffc070, lamp: 0xffd9a0 },
};

/** Kit `k` for a dead ship in a wreck: whole and still, nothing on it that moves, burns or comes off, and drawn plain unless it is one of the `great`. */
const dead = (k, great) => ({
  ...k, ...(!great && { fine: false, detail: () => {} }), load: () => {}, tag: (_, draw) => draw(), ride: (_, left, draw) => draw(), move: (_, pose, draw) => draw(-1),
  bell: (at, w, h, o) => k.bell(at, w, h, { ...o, still: true }), rod: (a, b, r, o = {}) => k.rod(a, b, r, { ...o, seg: 5 }), drum: (at, rows, o = {}) => k.drum(at, rows, { ...o, seg: Math.round((o.seg ?? 20) * 0.6) }),
});
const run = (made) => { if (made?.next) for (const _ of made); };
const RIG = { act: (name, o, draw) => { if (o.when !== 'gone') draw(); } };
const SHIPS = {
  talon, bastion, vigil: DRAW_CRUISER.vigil, bombard: DRAW_CRUISER.bombard, dreadnought: (k) => DREADNOUGHTS[3].draw(k, RIG),
};
const E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3();
/** `draw()` turned [pitch, yaw, roll], `s` times as large, at `at`. */
export function laid(k, at, [pitch = 0, yaw = 0, roll = 0] = [], s, draw) {
  const q = Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')).clone();
  k.turned((p) => { V.fromArray(p).multiplyScalar(s).applyQuaternion(q); return [V.x + at[0], V.y + at[1], V.z + at[2]]; }, draw);
}
/** The warship `name`, its bow along -z before it is turned. */
export function ship(k, name, at, turn, s = 1, great = false) {
  const fires = k.engines.length;
  laid(k, at, turn, s, () => run(SHIPS[name](dead(k, great))));
  k.engines.length = fires;
}
/** A great gun: a house on a ring, `n` barrels `long`, laid forward (-z) and `up` radians. */
export function gun(k, at, turn, s, { n = 2, long = 9, up = 0.12 } = {}) {
  laid(k, at, turn, s, () => {
    k.drum([0, 0], [[-1.2, 2.9, 2.9, 'patch'], [0, 2.6, 2.6, 'accent'], [0.25, 2.5, 2.5, 'dark'], [0.25, 0.02, 0.02, 'dark']], { stand: [0, 0], seg: 14, both: false });
    k.box([4.2, 1.9, 4.6], [0, 1.2, 0.3], { both: false, nose: [0.78, 0.55], tail: [0.9, 0.85], drop: [-0.3, 0] });
    k.box([1.4, 0.5, 2.2], [0, 2.3, 0.9], { both: false, paint: 'accent' });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.35, tip = [x, 1.1 + Math.sin(up) * long, -1.5 - Math.cos(up) * long], mid = [x, mix(1.1, tip[1], 0.42), mix(-1.5, tip[2], 0.42)];
      k.rod([x, 1.1, -1.5], mid, 0.5, { seg: 8, paint: 'patch' });
      k.rod(mid, tip, 0.33, { seg: 8, paint: 'metal' });
      k.rod([x, mix(1.1, tip[1], 0.9), mix(-1.5, tip[2], 0.9)], tip, 0.55, { seg: 8, paint: 'dark' });
    }
  });
}
/** A great engine, its mouth aft (+z): a housing with an armoured lip and seven burning throats in it. */
export function engine(k, at, turn, r, long) {
  laid(k, at, turn, 1, () => {
    k.drum([0, 0], [[-long, r * 0.55, r * 0.55, 'body'], [-long * 0.8, r * 0.92, r * 0.92, 'body'], [-long * 0.45, r, r, 'accent'], [-long * 0.38, r, r, 'body'], [-r * 0.5, r * 1.02, r * 1.02, 'patch'], [-r * 0.42, r * 1.14, r * 1.14, 'patch'], [0, r * 1.1, r * 1.1, 'dark'], [0, r * 0.94, r * 0.94, 'soot'], [-r * 0.5, r * 0.9, r * 0.9, 'dark'], [-r * 0.5, 0.01, 0.01, 'dark']], { seg: 22, both: false });
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * TAU, [x, y] = i === 6 ? [0, 0] : [Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6], w = r * 0.27;
      k.drum([x, y], [[-r * 0.52, w, w, 'metal'], [-r * 0.12, w * 1.05, w * 1.05, 'dark'], [-r * 0.12, w * 0.86, w * 0.86, 'soot'], [-r * 0.24, w * 0.84, w * 0.84, 'fire', 0.5], [-r * 0.4, w * 0.7, w * 0.7, 'fire', 1], [-r * 0.4, 0.01, 0.01, 'fire', 1]], { seg: 12, both: false });
    }
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; k.rod([Math.cos(a) * r * 1.02, Math.sin(a) * r * 1.02, -long * 0.75], [Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1, -r * 0.3], r * 0.07, { seg: 6, paint: 'metal' }); }
  });
}
/** A curve through points, by its share. */
export const way = (points) => { const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'); return (t) => c.getPointAt(clamp(t)).toArray(); };
/** A length of the living hull through `points`, `sizes` [wide, high] along it, plated like the Hive-ark's: `lit`, light in its seams. */
export function living(k, points, sizes, { n = 12, sides = 12, lit = true, paint = 'skin' } = {}) {
  const at = way(points), rows = [], up = new THREE.Vector3(0, 1, 0);
  const size = (t) => { const f = t * (sizes.length - 1), i = Math.min(sizes.length - 2, Math.floor(f)); return [0, 1].map((c) => mix(sizes[i][c], sizes[i + 1][c], ease(f - i))); };
  for (let i = 0; i <= n; i++) for (const lip of i && i < n ? [0, 1] : [0]) {
    const t = i / n, p = at(t), d = new THREE.Vector3(...at(Math.min(1, t + 0.01))).sub(new THREE.Vector3(...at(Math.max(0, t - 0.01)))).normalize();
    const a = Math.abs(d.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3().crossVectors(up, d).normalize(), b = new THREE.Vector3().crossVectors(d, a), [w, h] = size(t), g = lip ? 1 : 0.9;
    rows.push(Array.from({ length: sides + 1 }, (_, j) => { const q = (j / sides) * TAU, c = Math.cos(q) * w * g, s = Math.sin(q) * h * g; return [0, 1, 2].map((m) => p[m] + a.getComponent(m) * c + b.getComponent(m) * s); }));
  }
  // Each plate laps the next: a step between them, its seam lit here and there.
  k.drape(rows, { paint: (r, j) => (r % 2 === 0 ? (hash(r * 1.7, j) > 0.8 ? 'patch' : hash(r, j * 2.1) > 0.75 ? 'accent' : paint) : lit && hash(r, j * 0.37 + points[0][0]) > 0.3 ? 'fibre' : 'flesh'), ends: ['flesh', 'flesh'] });
}
/** A thread of light laid along `points`. */
export function seam(k, points, r = 0.35, paint = 'fibre') { const at = way(points), n = Math.max(3, points.length * 4); for (let i = 0; i < n; i++) k.rod(at(i / n), at((i + 1) / n), r, { seg: 5, paint, ends: false }); }
