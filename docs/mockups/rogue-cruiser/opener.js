// C, the one that opens: shut, a dark spindle; open, nine great cooling vanes stand out from its hull on hinges, white hot at
// the edges, with guns run out between them.
import { DARK, STEEL, TAU, armoured, box, cutBox, lights, loft, panel, rolled, swing } from './parts.js';

const HEX = (r) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 - ((i + 1) / 6) * TAU + Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }); // six flats, the first of them on top
const FLAT = Math.cos(Math.PI / 6);
/** The rings of vanes: where they are hinged, how long they are, how far round the first of three stands. */
export const RINGS = [{ z: -9, long: 25, turn: 0 }, { z: 14, long: 28, turn: Math.PI / 3 }, { z: 38, long: 28, turn: 0 }];
const R = 8.6, OPEN = 0.88; // the hull's half width; how far they swing, of a right angle past which they would lean aft
/** The way out from the hull `a` round from the top. */
export const out = (a) => [Math.sin(a), Math.cos(a), 0];

/** A vane lying on the hull, hinged at the origin and reaching ahead to -long, its outer face up: a slab wider at its tip, under it long fins packed close with the heat between them. */
function vane(k, long, wide, tip, salt) {
  const T = 2.3, w = (z) => (wide + ((tip - wide) * Math.min(1, -z / (long - 3)))) / 2, on = (x, z) => x * w(z);
  const strip = (x0, x1, y0, y1, z0, z1, paint) => { const o = (z) => [[on(x0, z), y1], [on(x1, z), y1], [on(x1, z), y0], [on(x0, z), y0]]; loft(k, [[z0, o(z0)], [z1, o(z1)]], { paint: () => paint, ends: [paint, paint] }); };
  const face = armoured(k, [[-long, cutBox(w(-long) - 1.6, 0.5, 0.2, 0, T + 0.1)], [-long + 2.5, cutBox(w(-long), 0.62, 0.2, 0, T)], [-1.2, cutBox(w(-1), 0.62, 0.2, 0, T)]], { faces: [0], across: 2, long: 6.4, salt, of: DARK, small: 0.08, rise: 0.12, gone: 0 });
  panel(k, face, 0, [-long + 3, -long + 5], [0.02, 0.98], { rise: 0.24, paint: 'accent' });
  box(k, [wide + 0.5, 1.9, 2], [0, T - 0.6, -1.4], 'accent', { cut: 0.4 }); // the root it swings by
  for (const s of [1, -1]) { const [a, b] = s > 0 ? [0.86, 1] : [-1, -0.86], [c, d] = s > 0 ? [0.87, 0.98] : [-0.98, -0.87]; strip(a, b, T - 2.1, T - 0.2, -long + 2.2, -2, 'accent'); strip(c, d, T - 2.35, T - 2, -long + 2.2, -2.2, 'lamp'); }
  const end = 2 * w(-long); box(k, [end - 1.4, 1.5, 1], [0, T - 0.6, -long + 1.6], 'accent', { cut: 0.3 }); box(k, [end - 1.8, 0.5, 0.9], [0, T - 1.45, -long + 1.6], 'lamp', { cut: 0 }); // its edges glow on the side the hull hid
  strip(-0.9, 0.9, T - 0.95, T - 0.6, -long + 2.4, -2.2, 'lamp'); // the heat itself
  const n = 6, gap = 0.05; for (let i = 0; i < n; i++) { const a = -0.84 + (1.68 * i) / n; strip(a + gap, a + 1.68 / n - gap, T - 2, T - 0.7, -long + 2.6, -2.6, i % 2 ? 'body' : 'dark'); }
  box(k, [wide + 0.8, 0.8, 1.3], [0, T - 1.9, -long * 0.42], 'metal', { cut: 0.15 });
  k.rod([-wide / 2 - 0.9, 1, 0], [wide / 2 + 0.9, 1, 0], 1.25, { seg: 12, paint: 'metal' }); // the shaft it turns on
  for (const x of [-1.1, 1.1]) k.rod([x, T - 2.1, -1], [x, T - 2.1, -long * 0.7], 0.42, { seg: 6, paint: 'patch' }); // coolant, out and back
}

export function opener(k) {
  // The hull: six flats, dark, a blunt armoured nose that says nothing.
  const nose = armoured(k, [[-57, HEX(1.6)], [-53, HEX(4.4)], [-40, HEX(R * 0.93)], [-35, HEX(R)]], { across: 2, long: 4.6, salt: 6, of: DARK, small: 0.15, ends: ['soot', 'dark'], gone: 0.02 });
  for (let j = 0; j < 6; j++) panel(k, nose, j, [-39, -37.6], [0, 1], { rise: 0.3, paint: j % 2 ? 'patch' : 'primer' });
  const core = armoured(k, [[-35, HEX(R - 0.9)], [38, HEX(R - 0.9)]], { across: 2, long: 5, salt: 12, of: DARK, small: 0.3, gone: 0.05 });
  const stern = armoured(k, [[38, HEX(R)], [47, HEX(R * 0.96)], [51, HEX(R * 0.8)]], { across: 2, long: 4.4, salt: 26, of: STEEL, small: 0.4 });
  for (let j = 0; j < 6; j++) if (j % 2) lights(k, stern, j, 0.5, [39.4, 46], { gap: 1.3, wide: 0.7, tall: 0.34, off: 0.26, on: 0.7, salt: j });
  for (const j of [5, 0, 1]) panel(k, nose, j, [-52.6, -51.9], [0.06, 0.94], { rise: 0.45, paint: 'lamp' }); // a slit of light, all it shows for a face
  panel(k, nose, 1, [-50.5, -41], [0.12, 0.88], { rise: 0.5, paint: 'iron' }); panel(k, nose, 1, [-48.6, -46.4], [0.12, 0.88], { rise: 0.56, paint: 'keen' }); // a Compact ship's plate on its cheek
  k.bell([0, 0, 56], 4.6, 4.6, { both: false, still: true, long: 0.8, seg: 26 });
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + Math.PI; k.bell([Math.sin(a) * 6, Math.cos(a) * 6, 54], 1.9, 1.9, { both: false, still: true, long: 1.2, seg: 16 }); }

  RINGS.forEach(({ z, long, turn }, n) => {
    for (let i = 0; i < 3; i++) {
      const a = turn + (i / 3) * TAU, d = out(a), foot = (R - 0.9) * FLAT, at = [d[0] * (foot + 1), d[1] * (foot + 1), z];
      const laid = (draw) => rolled(k, [d[0] * foot, d[1] * foot, z], -a, draw);
      // The root block and its two hinge lugs, and the glowing pit the vane uncovers.
      laid(() => { for (const s of [1, -1]) box(k, [1.2, 2.2, 2.6], [s * 3, 0.9, 0.4], 'patch', { cut: 0.4 }); for (const x of [-1.8, 0, 1.8]) box(k, [0.5, 0.5, long - 9], [x, 0.4, -long / 2 - 1], 'lamp', { cut: 0 }); for (const x of [-2.7, -0.9, 0.9, 2.7]) box(k, [1.1, 0.8, long - 7], [x, 0.42, -long / 2 - 1], 'dark', { cut: 0.15 }); });
      k.move(at, (s) => ({ turn: swing([0, 0, -1], d, OPEN * (s.act ?? 0)) }), () => laid(() => vane(k, long, 8, 13, n * 7 + i)), { far: true, name: `vane ${n * 3 + i + 1}` });
      // Between them, on the other three flats: a gun lying in a trench till they open, then run out on its slide.
      const b = a + Math.PI / 3, e = out(b), rise = 3.4;
      if (n < 2) {
        const floor = (draw) => rolled(k, [e[0] * foot, e[1] * foot, z - 9], -b, draw);
        floor(() => { for (const s of [1, -1]) box(k, [0.8, 1.5, 15], [s * 3.1, 0.6, 0], 'dark', { cut: 0.2 }); box(k, [3.4, 0.6, 3.6], [0, 0.2, 2], 'accent', { cut: 0.1 }); });
        k.move([e[0] * foot, e[1] * foot, z - 9], (s) => ({ slide: e.map((v) => v * rise * (s.act ?? 0)) }), () => floor(() => gun(k)), { far: true, name: `gun ${n * 3 + i + 1}` });
      }
    }
  });
}
/** A single long gun on a pillar that goes down into the hull, its muzzle ahead. */
function gun(k) {
  k.rod([0, -4, 2], [0, 0.9, 2], 1.2, { seg: 10, paint: 'metal' });
  armoured(k, [[-1.4, cutBox(1.3, 0.8, 0.4, 0, 1.3)], [0.6, cutBox(1.9, 1.15, 0.5, 0, 1.4)], [4.4, cutBox(1.9, 1.15, 0.5, 0, 1.4)], [5.4, cutBox(1.2, 0.8, 0.4, 0, 1.3)]], { faces: [0, 1, 2, 6, 7], across: 1, long: 2.2, of: [['body', 0.7], ['patch', 0.3]], small: 0, rise: 0.07 });
  k.rod([0, 1.4, -1.2], [0, 1.4, -4], 0.78, { r1: 0.7, seg: 10, paint: 'dark' }); k.rod([0, 1.4, -3.9], [0, 1.4, -9.2], 0.46, { seg: 10, paint: 'metal' });
  k.drum([0, 1.4], [[-9.2, 0.01, 0.01, 'soot'], [-9.2, 0.46, 0.46, 'soot'], [-9.9, 0.46, 0.46, 'metal'], [-9.9, 0.66, 0.66, 'accent'], [-8.6, 0.66, 0.66, 'dark'], [-8.6, 0.4, 0.4, 'dark']], { seg: 14, both: false });
}
