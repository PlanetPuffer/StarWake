// What the three rough rogue cruisers share: their paint, an outline for a hull, the heavy gun, an engine, a navy's old plate.
// Lengths are the kit's, UNIT of the world's to one; forward is -z, up +y.
import * as THREE from 'three';
import { DEFENCE_PAINTS } from '../../../src/gen/palettes.js';
import { armoured, box, cutBox, hazard } from '../../../src/gen/warships/bargeparts.js';
import { panel, stood } from '../../../src/gen/warships/ringwork.js';
export * from '../../../src/gen/warships/bargeparts.js';
export { panel, stood };

export const UNIT = 3;
/** Worn dark steel, bare metal, and one colour of their own, a hard red. `mark` is hazard yellow; `iron` and `keen` the Compact's ivory and blue, `bar` the Hegemony's bronze: the prizes. */
export const PALETTE = { ...DEFENCE_PAINTS.rogue, body: 0x858d99, patch: 0xaeaa9e, dark: 0x525866, metal: 0xb4b7bc, accent: 0xd8301f, fire: 0xff4a1c, glow: 0xff5a26, engine: 0xff4a1c, finish: 'worn', rim: 0x454c5a };
export const PAINTS = { mark: 0xe8b41e, iron: 0xe6dfcd, keen: 0x2f6db5, bar: 0xb8682c, primer: 0xa8382c, vein: 0xffca88, lamp: 0xff6a24 };
export const STEEL = [['body', 0.93], ['patch', 0.045], ['dark', 0.025]], RED = [['accent', 0.93], ['primer', 0.07]], DARK = [['dark', 0.9], ['body', 0.1]], IVORY = [['iron', 0.97], ['patch', 0.03]], BRONZE = [['bar', 0.85], ['dark', 0.15]];

/** An outline of eight corners: `w` half wide at the belt, which runs from `lo` to `hi`; a deck `d` half wide at `top`, a keel `f` half wide at `foot`. Faces: 0 the deck, 2 the right belt, 4 the keel, 6 the left. */
export const sec = (w, top, foot, { d = 0.45, f = 0.35, hi = 0.35, lo = -0.3, x = 0 } = {}) => [[-w * d, top], [w * d, top], [w, hi], [w, lo], [w * f, foot], [-w * f, foot], [-w, lo], [-w, hi]].map(([a, b]) => [a + x, b]);
/** Yellow and black bars on face `j` of `h`, few and only where something moves or fires. */
export const warn = (k, h, j, z, u, o) => k.repainted({ accent: 'mark' }, () => hazard(k, h, j, z, u, { bar: 0.6, rise: 0.3, ...o }));

/**
 * A heavy gun standing at `at`, its foot along `up`, aimed `yaw` round from forward at rest: a ring, a sloped house open at the back, and
 * `barrels` long ones, `r` the ring's radius. `aim(s)`: how much further round it turns in state `s` (radians about the ship's upright).
 */
export function heavyGun(k, at, { r = 2.4, dir = 1, yaw = 0, pitch = 0.04, barrels = 2, aim = () => 0, of = STEEL, trim = 'accent', name, square = false, long = 9, bore = 0.42 } = {}) {
  const c = Math.cos(yaw), n = Math.sin(yaw), map = ([x, y, z]) => [at[0] + r * (x * c + z * n), at[1] + r * dir * y, at[2] + r * (z * c - x * n)];
  const put = (draw) => (dir > 0 ? k.turned(map, draw) : k.mirrored(() => k.turned(([x, y, z]) => map([-x, y, z]), draw)));
  put(() => k.drum([0, 0], [[-0.9, 1.3, 1.3, 'dark'], [-0.1, 1.24, 1.24, 'patch'], [0.04, 1.12, 1.12, trim], [0.12, 1.05, 1.05, 'dark'], [0.12, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 22, both: false }));
  k.move(at, (s) => ({ turn: [0, aim(s), 0] }), () => put(() => {
    const h = armoured(k, [[-1.05, sec(0.62, 0.42, 0.06, { d: 0.6, f: 0.9, hi: 0.3, lo: 0.1 })], [-0.35, sec(0.92, 0.86, 0.06, { d: 0.6, f: 0.95, hi: 0.55, lo: 0.12 })], [0.7, sec(square ? 1 : 0.9, 0.92, 0.06, { d: square ? 0.85 : 0.6, f: 0.95, hi: square ? 0.8 : 0.5, lo: 0.12 })], [1.1, sec(0.62, 0.66, 0.1, { d: 0.7, f: 0.9, hi: 0.45, lo: 0.15 })]], { faces: [0, 1, 2, 3, 5, 6, 7], across: 1, long: 0.8, of, rise: 0.05, small: 0, gap: 0.03, gone: 0, ends: ['dark', 'soot'] });
    panel(k, h, 0, [0.1, 0.42], [0, 1], { rise: 0.1, paint: trim });
    for (let i = 0; i < barrels; i++) {
      const x = (i - (barrels - 1) / 2) * 0.72, p = (d) => [x, 0.42 + pitch * d, -d], b = bore / r, l = long / r;
      box(k, [0.52, 0.5, 0.36], [x, 0.42, -0.86], 'soot', { cut: 0.08 });
      k.rod(p(0.8), p(0.8 + l * 0.3), b * 1.6, { r1: b * 1.45, seg: 10, paint: 'dark' });
      k.rod(p(0.8 + l * 0.28), p(0.8 + l * 0.94), b, { seg: 10, paint: 'metal' });
      k.rod(p(0.8 + l * 0.5), p(0.8 + l * 0.56), b * 1.35, { seg: 10, paint: 'dark' });
      k.turned(([a, q, d]) => [x + a, 0.42 + pitch * (0.8 + l) + q, d - 0.8 - l], () => k.drum([0, 0], [[0.1, 0.01, 0.01, 'soot'], [0.1, b, b, 'soot'], [0, b, b, 'metal'], [0, b * 1.4, b * 1.4, trim], [l * 0.09, b * 1.4, b * 1.4, 'dark'], [l * 0.1, b, b, 'dark']], { seg: 12, both: false }));
    }
  }), { far: true, name });
}

/** An engine along z, its middle line at [x, y]: an open mouth raked at `z0`, plated drum, bare works amidships behind it, and a bell at `z1`. `r` its half width. `core` and `flue` paint the bare works and their pipes, `throat` the light down an open mouth, else it is shut with a plate. */
export function engine(k, [x, y], [z0, z1], r, { salt = 0, of = STEEL, hood = RED, trim = 'accent', bare = 0.2, pipes: n = 7, core = 'dark', flue = ['mark', 'metal', 'patch'], spokes = 8, throat = null } = {}) {
  const oct = (q) => cutBox(q, q, q * 0.56, x, y), long = z1 - z0, at = (t) => z0 + long * t;
  const cowl = armoured(k, [[z0, oct(r * 0.8)], [at(0.05), oct(r * 1.02)], [at(0.22), oct(r * 1.05)]], { across: 2, long: 4, salt, of: hood, small: 0.1, ends: [throat ? null : 'soot', 'dark'] });
  if (!throat) k.drum([x, y], [[z0 - 0.02, 0.01, 0.01, 'soot'], [z0 - 0.02, r * 0.66, r * 0.66, 'dark'], [z0 + 0.4, r * 0.7, r * 0.7, 'dark']].toReversed(), { seg: 16, both: false });
  k.drum([x, y], [[z0 - r * 0.42, 0.02, 0.02, 'metal'], [z0 - r * 0.1, r * 0.3, r * 0.3, 'patch'], [z0 + (throat ? r * 0.82 : 0.5), r * 0.36, r * 0.36, 'dark']], { seg: 14, both: false });
  if (throat) { const d = z0 + r * 0.8; k.drum([x, y], [[d, r * 0.5, r * 0.5, throat], [d - r * 0.22, r * 0.56, r * 0.56, 'dark'], [z0, r * 0.76, r * 0.76, 'dark']], { seg: 18, both: false }); k.drum([x, y], [[d, 0.01, 0.01, throat], [d, r * 0.5, r * 0.5, throat]], { seg: 18, both: false }); }
  for (let i = 0; i < spokes; i++) { const a = ((i + 0.25) / spokes) * Math.PI * 2; k.rod([x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25, z0 - 0.15], [x + Math.cos(a) * r * (throat ? 0.82 : 0.76), y + Math.sin(a) * r * (throat ? 0.82 : 0.76), z0 - 0.15], r * (0.28 / spokes), { seg: 4, paint: 'metal' }); }
  // Bare works, where nobody put the plate back: a core in a cage of pipes.
  k.drum([x, y], [[at(0.21), r * 0.72, r * 0.72, core], [at(0.23 + bare), r * 0.72, r * 0.72, core]], { seg: 16, both: false });
  for (let i = 0; i < n * 2; i++) { const a = ((i + 0.5) / (n * 2)) * Math.PI * 2, q = r * (0.8 + 0.06 * (i % 2)); k.rod([x + Math.cos(a) * q, y + Math.sin(a) * q, at(0.2)], [x + Math.cos(a) * q, y + Math.sin(a) * q, at(0.24 + bare)], r * 0.07, { seg: 5, paint: i % 5 === 2 ? flue[0] : i % 2 ? flue[1] : flue[2], ends: false }); }
  const drum = armoured(k, [[at(0.23 + bare), oct(r)], [at(0.74), oct(r)], [z1 - r * 0.58, oct(r * 0.84)]], { across: 2, long: 4.4, salt: salt + 5, of, small: 0.25 });
  for (const j of [0, 2, 4, 6]) panel(k, drum, j, [at(0.6), at(0.65)], [0, 1], { rise: 0.36, paint: trim });
  for (const j of [1, 3, 5, 7]) panel(k, drum, j, [at(0.6), at(0.65)], [0, 1], { rise: 0.36, paint: trim });
  k.bell([x, y, z1], r * 0.86, r * 0.86, { both: false, still: true, long: 0.62, depth: 0.6, seg: 28, petals: 'metal' });
  return { cowl, drum };
}
/** The turn (kit.js `move`: an axis as long as the angle) that swings what points along `from` toward `to`, `t` of the way. */
export function swing(from, to, t) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  return new THREE.Vector3().crossVectors(a, b).setLength(a.angleTo(b) * t).toArray();
}
