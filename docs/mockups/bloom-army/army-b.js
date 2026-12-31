// Army B, the blackhorns: upright, long-limbed beasts in near-black hide with great pale blades of horn, violet light in thin
// lines. Two legs or three, never the first army's four; what kills is always the bone.
import { BONE, DARK, FIRE, IRON, IVORY, LIGHT, STEEL, along, each, mix, round, turnAbout, unit } from './shellwork.js';
import { ACID, BLACK, DEEP, EDGE, HIDE, VIOLET, add, ahead, barrel, beast, bell, body, both, cyl, heave, joint, lames, leaf, leg, maw, piston } from './beast.js';

const look = (size, more) => ({ size, inner: VIOLET, second: ACID, fill: 0.26, ...more }), skin = BLACK;
/** A blade: a flat horn along `pts`, `w` wide the way it cuts and `t` thick, `side` across its flat. */
const blade = (s, pts, w, t, side, { root = 0.16, rows = pts.length * 3 } = {}) => s.horn(pts, pts.map((_, i) => { const q = i / (pts.length - 1), k = q === 1 ? 0.03 : 0.75 + 0.5 * Math.sin(q * 2.4) - 0.35 * q; return [t * k, w * k]; }), { side, n: 6, rows, paint: (u, v) => (v < root ? HIDE : BONE), tip: IVORY });

/** The leaper: two great legs, a scythe of a skull, a tail that ends in a blade; jump jets on its hips. */
export function leaper(s, { open = 0 }) {
  body(s, [[0, 5.3, 2.8], [0, 5.8, 1.0], [0, 6.2, -1.0], [0, 6.6, -2.7]], { skin, r: [0.7, 1.0, 1.25, 0.8], h: [0.75, 1.15, 1.4, 0.9], n: 4, t: 0.16, keel: 0.35, flare: 0.22 });
  for (const [z, y, l] of [[0.8, 6.8, 1.2], [-0.7, 7.3, 1.7], [-2.1, 7.4, 1.4]]) blade(s, [[0, y - 0.4, z], [0, y + l * 0.5, z + 0.5], [0, y + l, z + 1.6]], 0.55, 0.2, [1, 0, 0]);
  maw(s, [0, 6.7, -3.1], { skin: { ...skin, shell: BONE }, w: 0.95, long: 5.2, tip: 0.05, open: 0.42 + 0.3 * open, hook: 0.24, high: 0.8, fangs: 5 });
  s.horn([[0, 5.3, 2.6], [0, 5.0, 4.6], [0, 5.2, 6.4], [0, 5.9, 7.6]], [[0.7, 0.7], [0.52, 0.56], [0.36, 0.4], [0.26, 0.3]], { n: 7, rows: 8, paint: HIDE, tip: null });
  for (const z of [3.6, 4.7, 5.8]) cyl(s, [0, 5.18, z], [0, 5.1, z + 0.35], 0.62 - (z - 3.6) * 0.09, 0.6 - (z - 3.6) * 0.09, { n: 9 });
  blade(s, [[0, 5.7, 7.2], [0, 6.9, 8.6], [0, 7.6, 10.4]], 0.85, 0.22, [1, 0, 0], { root: 0.05 });
  both((k) => {
    leg(s, { skin, hip: [k * 1.25, 5.4, 0.9], knee: [k * 1.85, 4.5, -1.5 + k * 0.6], ankle: [k * 1.8, 2.5, 0.9 + k * 1.5], ball: [k * 1.8, 0.6, -0.6 + k * 2.3], w: 0.8, thin: 0.78, cap: 1.0, claw: 1.35 });
    bell(s, [k * 1.15, 6.6, 1.6], [k * 0.3, 0.1, 1], 0.42, 0.9, { skin, petals: 3 });
  });
}

/** The breaker: it walks on its fists behind two doors of shell on its forearms, and throws them open to strike. */
export function breaker(s, { open = 0 }) {
  body(s, [[0, 4.8, 7.0], [0, 7.2, 4.0], [0, 9.4, 0.2], [0, 9.2, -3.2]], { skin, r: [2.0, 3.2, 4.3, 3.2], h: [1.8, 2.7, 3.2, 2.5], n: 5, t: 0.4, keel: 0.24, flare: 0.18 });
  maw(s, [0, 9.6, -3.6], { skin: { ...skin, shell: BONE }, w: 1.7, long: 3.6, tip: 0.35, open: 0.4, hook: 0.3, fangs: 3 });
  both((k) => {
    const sh = [k * 4.4, 9.6, -1.6], el = [k * (7.2 + open), 6.6, -1.8], fist = [k * (3.9 + 5 * open), 1.5, -6.4 + open];
    joint(s, sh, 1.9, 1.3); leaf2(s, sh, k);
    cyl(s, sh, el, 0.85, 0.85, { paint: IRON }); s.horn([mix(sh, el, 0.1), mix(sh, el, 0.5), mix(sh, el, 0.9)], [[1.5, 1.6], [1.75, 1.9], [1.1, 1.2]], { side: [0, 0, 1], n: 8, rows: 4, paint: HIDE, tip: null });
    joint(s, el, 1.4, 1.4, [0, 0, 1]); cyl(s, el, fist, 1.0, 1.0, { paint: IRON }); s.horn([mix(el, fist, 0.16), mix(el, fist, 0.55), mix(el, fist, 0.95)], [[1.3, 1.4], [1.7, 1.7], [1.3, 1.3]], { side: [1, 0, 0], n: 8, rows: 4, paint: HIDE, tip: null });
    piston(s, add(sh, [k * 1.0, 1.4, 0.4]), add(mix(el, fist, 0.35), [k * 1.7, 0.6, 0]), 0.42);
    // The door on that forearm: tall, keeled, its inner edge toothed bone, its top a horn.
    s.within(turnAbout([k * 7.6, 0, -5.6], [0, 1, 0], k * -0.75 * open), () => {
      const P = (u, v) => { const x = mix(0.35, along([4.6, 7.4, 8.3, 7.6, 4.2, 1.6], v), u), y = mix(0.7, 14.4 - 3.4 * u, v); return [k * x, y, -9.6 + 3.8 * (x / 8) ** 2 + 2.6 * (v - 0.4) ** 2 * 1.6]; };
      s.plate(P, { t: 0.8, nu: 5, nv: 8, out: [k * 0.3, 0, -1], paint: HIDE, rim: EDGE });
      s.plate((u, v) => { const [x, y, z] = P(mix(0.2, 0.86, u), mix(0.12, 0.82, v)); return [x, y, z - 0.6]; }, { t: 0.6, nu: 4, nv: 5, out: [k * 0.3, 0, -1], bevel: 0.13, paint: HIDE, rim: BONE });
      s.plate((u, v) => { const [x, y, z] = P(mix(0.34, 0.7, u), mix(0.24, 0.66, v)); return [x, y, z - 1.0]; }, { t: 0.4, nu: 3, nv: 4, out: [k * 0.3, 0, -1], bevel: 0.16, paint: LIGHT, rim: BONE });
      for (const v of [0.12, 0.3, 0.48, 0.66]) { const a = P(0.12, v), b = P(0, v + 0.05); s.horn([add(a, [k * 0.5, 0, -0.3]), add(b, [0, 0.4, -0.9]), add(b, [-k * (v === 0.3 || v === 0.66 ? 0.6 : 0.2), 1.6, -1.5])], [[0.7, 0.8], [0.55, 0.65], [0.04, 0.04]], { n: 5, rows: 3 }); }
      blade(s, [P(0.35, 0.86), add(P(0.35, 1), [k * 0.6, 1.6, 0.2]), add(P(0.5, 1), [k * 2.4, 4.4, -1.2])], 1.2, 0.7, [0, 0, 1], { root: 0.02 });
      blade(s, [P(0.9, 0.2), add(P(1, 0.12), [k * 1.4, -0.4, -1.2]), add(P(1, 0.1), [k * 0.6, -0.9, -4.6])], 0.9, 0.7, [0, 1, 0], { root: 0.02 });
    });
    for (const x of [-0.9, 0.3, 1.5]) s.horn([add(fist, [k * x * 0.7, 0.3, 0]), add(fist, [k * x, -0.2, -1.3]), add(fist, [k * x, -1.5, -1.6])], [[0.7, 0.8], [0.72, 0.8], [0.4, 0.3]], { n: 6, rows: 3 });
    leg(s, { skin, hip: [k * 2.5, 5.6, 5.0], knee: [k * 4.0, 4.4, 3.2 + k * 0.6], ankle: [k * 3.9, 1.3, 5.4 + k * 0.9], w: 1.4, claw: 0.95, cap: 0.8 });
    bell(s, [k * 1.5, 6.6, 7.0], [k * 0.2, 0.35, 1], 1.0, 1.9, { skin });
  });
  cyl(s, [0, 5.2, 6.4], [0, 5.1, 8.2], 1.35, 1.1, { paint: IRON, caps: [true, false] }); s.core([0, 5.1, 7.9], [1.0, 1.0, 0.7], { flow: 1 });
}
/** The shield over a shoulder. */
const leaf2 = (s, at, k) => s.plate((u, v) => { const g = (2 * u - 1) * 1.15, r = mix(1.5, 2.9, Math.sin(v * 1.5)); return [at[0] + k * (mix(-1.6, 3.3, v)), at[1] + Math.cos(g) * 2.5 - 1.6 * v * v + 0.1, at[2] + Math.sin(g) * r * (1 - 0.4 * v ** 4)]; }, { t: 0.4, nu: 5, nv: 4, out: [0, 1, 0], paint: HIDE, rim: BONE });

/** The howitzer: two legs and a tail dug in, one great hollow tusk over its shoulders. */
export function howitzer(s, { open = 0 }) {
  body(s, [[0, 2.6, 8.4], [0, 5.0, 5.6], [0, 7.4, 1.8], [0, 7.6, -2.0]], { skin, r: [1.4, 2.5, 3.5, 2.4], h: [1.3, 2.2, 2.9, 2.1], n: 5, t: 0.34, keel: 0.2 });
  maw(s, [0, 7.4, -2.4], { skin: { ...skin, shell: BONE }, w: 1.35, long: 3.6, tip: 0.5, open: 0.25, hook: 0.3, fangs: 3 });
  s.horn([[0, 2.8, 8.0], [0, 2.4, 10.4], [0, -0.6, 12.8]], [[1.35, 1.3], [1.2, 1.2], [0.7, 0.6]], { n: 7, rows: 6, paint: HIDE, tip: null }); // its tail, dug in
  for (const z of [9.0, 10.4]) cyl(s, [0, 2.8 - (z - 9) * 0.5, z], [0, 2.5 - (z - 9) * 0.6, z + 0.5], 1.5, 1.45, { n: 9 });
  both((k) => { blade(s, [[k * 0.4, 1.4, 11.0], [k * 2.2, 1.7, 12.0], [k * 3.6, -0.3, 13.6]], 0.9, 0.6, [0, 0, 1], { root: 0.05 }); });
  // The tusk: two long blades of horn shut on a run of light, out of a steel breech; its sac of acid behind, caged.
  joint(s, [0, 9.8, 3.4], 2.4, 2.8); s.core([0, 8.7, 7.0], [2.3, 2.5, 2.5], { paint: FIRE, nu: 12, nv: 7, flow: 0.8 });
  each(5, (a) => s.horn([round(a, 2.2, 0), round(a, 2.9, 2.2), round(a, 1.9, 4.3), round(a, 0.2, 5.4)].map(([x, y, z]) => [x, 8.7 + z, 4.6 + y]), [[0.5, 0.4], [0.62, 0.5], [0.45, 0.4], [0.05, 0.05]], { n: 5, rows: 6, side: [Math.cos(a), Math.sin(a), 0] }), 0.5);
  ahead(s, [0, 9.8, 3.4], 0.92, () => { // drawn straight up: z is its underside
    cyl(s, [0, -2.6, 0], [0, 3.2, 0], 2.0, 1.8, { n: 12, paint: IRON }); cyl(s, [0, 0.8, 0], [0, 1.8, 0], 2.25, 2.25, { n: 12 });
    s.horn([[0, 2.6, 0], [0, 9, 0], [0, 15.4, 0]], [[0.95, 0.95], [0.85, 0.85], [0.75, 0.75]], { n: 8, rows: 8, paint: FIRE, tip: null, flow: [0, 1] });
    for (const e of [1, -1]) s.plate((u, v) => { const q = 2 * u - 1, w = along([1.9, 2.1, 1.7, 1.4, 1.05], v), y = mix(1.6, e > 0 ? 18.6 : 16.2, v) - 1.3 * q * q * v; return [w * Math.sin(q * 1.32), y, -e * (0.42 + w * (0.55 + 0.55 * Math.cos(q * 1.32)) * (1 - 0.25 * v)) + 0.0045 * y * y]; }, { t: 0.42, nu: 6, nv: 8, out: [0, 0, -e], paint: (u, v) => (v < 0.2 ? HIDE : BONE) });
    for (const y of [6.4, 11.0]) both((k) => cyl(s, [k * 1.55, y - 0.8, 0.1], [k * 1.55, y + 0.8, 0.3], 0.5, 0.5, { n: 7 }));
    for (const [y, l] of [[3.0, 3.4], [7.0, 2.8]]) blade(s, [[0, y, 2.2], [0, y + 0.6, 3.2], [0, y - 0.6, 2.2 + l]], 1.1, 0.4, [1, 0, 0], { root: 0.05 });
    cyl(s, [0, 14.4, 1.0], [0, 16.4, 1.2], 1.1, 1.3, { n: 10, caps: [true, false] }); cyl(s, [0, 15.4, 1.1], [0, 15.8, 1.1], 1.08, 1.08, { n: 10, paint: FIRE });
  });
  both((k) => {
    piston(s, [k * 2.7, 8.2, -1.6], [k * 1.9, 14.2, -0.6], 0.5);
    leg(s, { skin, hip: [k * 3.0, 6.8, 0.8], knee: [k * 5.6, 5.4, -2.4], ankle: [k * 6.2, 1.2, -1.0], w: 1.55, out: unit([1, 0, 0.35 * k]), claw: 1.1, cap: 1.2 });
  });
}

/** The crown: three legs, a tall armoured neck, and a head of three horns about a ball of light. */
export function crown(s, { open = 0 }) {
  s.core([0, 5.4, 0.6], [2.9, 2.0, 3.2], { nu: 12, nv: 6, paint: DEEP }); s.core([0, 5.7, 0.6], [2.7, 1.9, 3.0], { nu: 12, nv: 6 });
  each(3, (a) => leaf(s, a, [[2.0, 3.4], [3.3, 4.7], [3.1, 6.6], [1.7, 8.2]], [0.75, 0.82, 0.8, 0.5], { t: 0.34, nu: 4, nv: 5, keel: 0.4, paint: HIDE, rim: EDGE }), 0.5);
  each(3, (a) => leaf(s, a, [[1.8, 3.6], [2.9, 4.8], [2.6, 6.4]], [0.3, 0.34, 0.2], { t: 0.2, nu: 2, nv: 3, paint: DEEP, rim: EDGE }));
  each(3, (a, i) => {
    const w = 1.2, y = 0, hip = round(a, 2.5, 5.4), knee = round(a, 5.4, 6.8), ankle = round(a, 6.6, 1.2), out = [Math.cos(a), 0, Math.sin(a)];
    leg(s, { skin, hip, knee, ankle, w, out, plate: false, cap: 1.3, claw: 1.05, toes: [[0, 1.7], [0.9, 1.0], [-0.9, 1.0], [0, -1.1]].map(([x, z]) => [out[0] * x + Math.sin(a) * z, out[2] * x - Math.cos(a) * z]) });
    leaf(s, a, [[2.6, 6.6], [4.0, 7.6], [5.6, 8.0]], [0.36, 0.26, 0.1], { t: 0.26, nu: 3, nv: 3, paint: HIDE, rim: BONE });
  });
  const neck = [[0, 6.4, 1.4], [0, 9.0, 2.6], [0, 11.8, 2.0], [0, 14.0, 0.4]];
  s.horn(neck, [[1.3, 1.3], [1.05, 1.05], [0.9, 0.9], [0.95, 0.95]], { n: 9, rows: 8, paint: LIGHT, tip: null, flow: [0, 0.8] });
  lames(s, neck, [0.94, 0.74, 0.54, 0.34, 0.1], { r: (t) => mix(2.0, 1.35, t), h: (t) => mix(1.9, 1.3, t), span: 2.1, back: [0, 0.3, 1], t: 0.24, nu: 7, nv: 3, keel: 0.3, lap: -0.1, flare: 0.25, paint: HIDE, rim: EDGE });
  for (const q of [0.3, 0.52, 0.74]) { const p = along(neck, q); blade(s, [add(p, [0, 0.2, 1.4]), add(p, [0, 1.0, 2.3]), add(p, [0, 2.4, 3.2])], 0.6, 0.35, [1, 0, 0], { root: 0.05 }); }
  s.within(turnAbout([0, 0, 0], [1, 0, 0], -0.55, [0, 14.2, 0.2]), () => { // its head, drawn straight up
    joint(s, [0, 0, 0], 1.25, 1.4); cyl(s, [0, 0.5, 0], [0, 1.5, 0], 1.5, 1.9, { n: 12, paint: STEEL });
    s.core([0, 3.1, 0], [1.75, 1.75, 1.75], { paint: FIRE, nu: 12, nv: 8, flow: 1 });
    each(3, (a) => { blade(s, [round(a, 1.6, 0.6), round(a, 3.2, 2.6), round(a, 3.0, 5.6), round(a, 1.2, 8.0)], 1.0, 0.75, [Math.cos(a), 0, Math.sin(a)], { root: 0.2 }); leaf(s, a + Math.PI / 3, [[1.7, 0.4], [2.5, 1.6], [2.3, 3.2]], [0.5, 0.42, 0.05], { t: 0.25, nu: 3, nv: 3, paint: HIDE, rim: EDGE }); });
  });
}

/** The fin: a plough of a head edged in bone, two scythes swept back, a fin that cuts the ground when it is under. */
export function fin(s, { under = 0, earth }) {
  const dorsal = (at, l) => { blade(s, [at, add(at, [0, l * 0.5, l * 0.18]), add(at, [0, l * 0.85, l * 0.5]), add(at, [0, l, l * 1.05])], l * 0.4, l * 0.09, [1, 0, 0], { root: 0.2, rows: 9 }); };
  if (under) {
    dorsal([0, -0.6, -1.4], 7.4);
    both((k) => blade(s, [[k * 3.0, -0.5, 0.4], [k * 4.6, 1.3, 2.4], [k * 5.8, 2.0, 5.4]], 1.0, 0.5, unit([1, -0.6 * k, 0]), { root: 0.1 }));
    s.core([0, -0.5, 1.0], [3.4, 1.3, 5.6], { nu: 12, nv: 4, from: 0.5 });
    both((k) => { for (let i = 0; i < 7; i++) heave(s, 1.5 + i * 0.12, 2.0 - i * 0.18, { n: 4, earth, salt: i * 5 + k, at: [k * (1.9 + i * 0.75), 0, -2.8 + i * 3.4] }); });
    return;
  }
  heave(s, 6.0, 3.2, { n: 12, earth, salt: 4, at: [0, 0, 5.4] });
  s.within(turnAbout([0, 0, 0], [1, 0, 0], 0.62, [0, 7.4, 0.6]), () => {
    body(s, [[0, -0.6, 9.4], [0, 0.2, 5.2], [0, 0.6, 0.4], [0, 0.3, -4.2]], { skin, r: [1.0, 2.5, 4.2, 3.4], h: [0.9, 1.7, 2.2, 1.6], n: 6, t: 0.36, keel: 0.3, flare: 0.16 });
    // Its head: one broad ploughshare of bone, notched in the middle, its throat lit under it.
    both((k) => {
      s.plate((u, v) => { const x = mix(0.25, 7.0 - 1.2 * v, u); return [k * x, 0.9 - 0.9 * v + 0.9 * (1 - u) * (1 - v), -3.4 - 5.6 * v * (1 - 0.72 * u ** 1.6) + 1.6 * u * u]; }, { t: 0.8, nu: 5, nv: 5, out: [0, 1, 0], paint: (u, v) => (v > 0.45 ? BONE : HIDE), rim: IVORY });
      s.plate((u, v) => { const x = mix(0.3, 5.2 - 1.0 * v, u); return [k * x, -1.5 + 0.5 * v, -3.0 - 4.4 * v * (1 - 0.7 * u ** 1.6) + 1.4 * u * u]; }, { t: 0.5, nu: 4, nv: 4, out: [0, -1, 0], paint: HIDE, rim: BONE });
      s.core([k * 2.0, -0.4, -4.4], [1.7, 0.6, 1.7], { nu: 10, nv: 5, flow: 1 });
      const sh = [k * 4.2, 0.2, 0.2], el = [k * 8.4, 1.6, 1.0];
      joint(s, sh, 1.3, 1.2, [0, 1, 0]); cyl(s, sh, el, 0.65, 0.65, { paint: IRON }); s.horn([mix(sh, el, 0.12), mix(sh, el, 0.5), mix(sh, el, 0.9)], [[1.2, 1.0], [1.4, 1.1], [0.9, 0.8]], { side: [0, 0, 1], n: 8, rows: 4, paint: HIDE, tip: null });
      joint(s, el, 1.1, 1.0, [0, 1, 0]); piston(s, add(sh, [0, 1.1, 1.3]), add(el, [-k * 0.4, 0.4, 1.2]), 0.3);
      blade(s, [add(el, [0, 0, 0.6]), add(el, [k * 1.8, -0.4, -3.0]), add(el, [k * 0.6, -1.4, -7.2]), add(el, [-k * 2.6, -2.2, -10.4])], 1.5, 0.45, [0, 1, 0], { root: 0.06, rows: 10 });
      bell(s, [k * 1.0, 0.0, 9.0], [k * 0.15, 0, 1], 0.8, 1.6, { skin, petals: 3 });
    });
    dorsal([0, 1.6, -0.6], 6.4);
  });
}

export const ARMY_B = [
  beast('leaper', [5, 9.5, 19], leaper, look(0.9)),
  beast('breaker', [20, 19, 21], breaker, look(2.4)),
  beast('howitzer', [15, 21, 22], howitzer, look(2.2)),
  beast('crown', [15, 22, 14], crown, look(1.9)),
  beast('fin', [20, 16, 22], fin, look(2.4)),
];
