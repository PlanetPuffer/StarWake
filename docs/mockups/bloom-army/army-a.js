// Army A, the shellbacks: four-legged beasts under lapped plates of pale bone, amber light in every seam, the machine bare at
// their joints and behind them.
import { BONE, DARK, FIRE, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, along, each, mix, round, stuff, turnAbout, unit } from './shellwork.js';
import { ACID, AMBER, PALE, add, barrel, beast, bell, body, both, ahead, cyl, gait, heave, joint, lames, leaf, leg, maw, piston } from './beast.js';

const look = (size, more) => ({ size, inner: AMBER, second: 0xffc070, ...more });

/** The hound: low, deep in the chest, a wedge of a head that is all jaw; it runs in bounds. */
export function hound(s, { open = 0, step = null }) {
  const run = gait(step, { stride: 3.4, lift: 1.5 });
  const spine = [[0, 3.1, 3.3], [0, 3.9, 1.7], [0, 4.0, -0.4], [0, 4.4, -2.0], [0, 4.0, -3.3]];
  body(s, spine, { r: [0.75, 1.05, 1.25, 1.75, 1.2], h: [0.7, 0.95, 1.2, 1.6, 1.0], n: 5, t: 0.16, keel: 0.3, flare: 0.2 });
  for (const [t, l] of [[0.5, 1.0], [0.68, 1.7], [0.86, 1.5]]) { const p = along(spine, t); s.horn([add(p, [0, 1.0, 0]), add(p, [0, 1.7 + l * 0.4, 0.5]), add(p, [0, 1.7 + l, 1.5])], [[0.3, 0.6], [0.24, 0.5], [0.02, 0.02]], { n: 5, rows: 4 }); }
  maw(s, [0, 3.9, -3.5], { w: 1.3, long: 4.2, tip: 0.12, open: 0.5 + 0.3 * open, high: 0.8, fangs: 4, hook: 0.16 });
  both((k) => {
    leg(s, run(k > 0 ? 0 : 0.14, { hip: [k * 1.35, 3.7, -2.2], knee: [k * 1.75, 2.3, -1.0], ankle: [k * 1.75, 0.75, -3.4 - 0.5 * k], w: 0.72, cap: 0.8 }));
    leg(s, run(k > 0 ? 0.5 : 0.64, { hip: [k * 0.95, 3.4, 2.4], knee: [k * 1.4, 2.3, 1.2 + 0.5 * k], ankle: [k * 1.4, 0.75, 3.7 + 0.5 * k], w: 0.78, cap: 0.6 }));
    bell(s, [k * 0.75, 4.0, 2.9], [k * 0.25, 0.3, 1], 0.36, 0.8, { petals: 3 });
  });
  s.horn([[0, 3.3, 3.0], [0, 3.3, 4.2], [0, 3.8, 5.2]], [[0.5, 0.45], [0.36, 0.4], [0.02, 0.05]], { n: 6, rows: 4 });
}

/** The bulwark's body: a wall of shell, tusks under it, its engine room bare behind. */
export function bulwarkBody(s) {
  const spine = [[0, 4.6, 8.0], [0, 5.8, 4.6], [0, 6.8, 0.4], [0, 6.6, -3.6]];
  body(s, spine, { r: [2.3, 3.4, 4.1, 3.8], h: [1.9, 2.8, 3.3, 3.2], n: 4, t: 0.42, keel: 0.2, flare: 0.16 });
  // Its shield: a keeled middle and a wing on either side, light where they part, stub horns along the brow.
  const mid = (u, v) => { const k = 2 * u - 1, y = mix(0.9, 12.6, v); return [k * mix(2.3, 3.6, Math.sin(Math.PI * Math.min(1, v * 0.75 + 0.12))) * (1 - 0.25 * v ** 6), y, -8.4 + 2.0 * k * k + 3.6 * (v - 0.42) ** 2 * 2.2 - 0.9 * (1 - Math.abs(k))]; };
  s.plate(mid, { t: 0.75, nu: 6, nv: 7, out: [0, 0, -1] });
  s.plate((u, v) => { const [x, y, z] = mid(mix(0.18, 0.82, u), mix(0.14, 0.93, v)); return [x, y, z - 0.55]; }, { t: 0.7, nu: 4, nv: 5, out: [0, 0, -1], bevel: 0.12, paint: (u, v) => (v > 0.78 ? PLUM : BONE) });
  s.horn([[0, 1.6, -8.9], [0, 5.4, -10.2], [0, 9.6, -9.2], [0, 13.2, -7.4], [0, 14.8, -8.2]], [[0.55, 0.7], [0.75, 0.9], [0.7, 0.85], [0.55, 0.6], [0.04, 0.04]], { n: 6, rows: 10, paint: BONE }); // its keel, up into the tallest horn
  s.plate((u, v) => { const [x, y, z] = mid(mix(0, 1, u), mix(0.05, 0.95, v)); return [x * 1.35, y, z + 1.1 + 0.4 * u]; }, { t: 0.2, nu: 6, nv: 6, out: [0, 0, -1], paint: LIGHT, rim: LIGHT, flow: 0.6 });
  both((k) => {
    const wing = (u, v) => { const x = mix(3.6, 8.3 - 1.3 * v, u); return [k * x, mix(1.9 + 0.9 * u, 11.7 - 2.4 * u ** 2, v), -6.9 + 3.1 * u ** 1.6 + 3.2 * (v - 0.45) ** 2]; };
    s.plate(wing, { t: 0.7, nu: 4, nv: 6, out: [k * 0.4, 0, -1], paint: (u, v) => (v < 0.2 ? PLUM : BONE) });
    s.plate((u, v) => { const [x, y, z] = wing(mix(0.14, 0.86, u), mix(0.3, 0.9, v)); return [x + k * 0.15, y, z - 0.6]; }, { t: 0.55, nu: 3, nv: 4, out: [k * 0.4, 0, -1], bevel: 0.13 });
    for (const [x, y, z, l, w] of [[2.0, 12.2, -5.9, 2.7, 0.75], [5.0, 11.2, -5.4, 2.4, 0.7], [7.0, 9.4, -4.2, 1.9, 0.6]]) s.horn([[k * x, y - 0.9, z], [k * (x + 0.5), y + l * 0.45, z - 0.1], [k * (x + 1.3), y + l, z - 1.1]], [[w, w * 0.9], [w * 0.8, w * 0.75], [0.03, 0.03]], { n: 6, rows: 4 });
    s.horn([[k * 2.6, 2.7, -6.4], [k * 3.5, 1.7, -9.2], [k * 2.7, 2.9, -12.2]], [[0.95, 0.9], [0.85, 0.8], [0.04, 0.04]], { n: 7, rows: 6 }); // its tusks
    joint(s, [k * 2.6, 2.8, -6.2], 1.1, 0.7);
    piston(s, [k * 3.4, 7.6, -1.6], [k * 4.6, 7.2, -5.6], 0.5);
    bell(s, [k * 1.55, 5.6, 8.3], [k * 0.12, 0.16, 1], 1.15, 2.2);
  });
  cyl(s, [0, 4.3, 7.0], [0, 4.2, 9.0], 1.5, 1.2, { paint: IRON, caps: [true, false] }); s.core([0, 4.2, 8.7], [1.1, 1.1, 0.7], { paint: LIGHT, flow: 1 }); // its core, bare behind
  for (const x of [-1.9, 0, 1.9]) cyl(s, [x, 8.2 - Math.abs(x) * 0.35, 5.6], [x * 1.1, 10.4 - Math.abs(x) * 0.3, 6.4], 0.45, 0.55, { paint: IRON, caps: [true, false] });
}
/** The bulwark, on four pillars. */
export function bulwark(s, { step = null }) {
  const walk = gait(step, { stride: 3.2, lift: 1.3 });
  bulwarkBody(s);
  both((k) => {
    leg(s, walk(k > 0 ? 0 : 0.5, { hip: [k * 4.1, 5.8, -2.2], knee: [k * 5.4, 3.9, -3.7 + k * 0.5], ankle: [k * 5.3, 1.3, -2.4 + k * 1.1], w: 1.75, claw: 0.9 }));
    leg(s, walk(k > 0 ? 0.5 : 0, { hip: [k * 3.2, 5.0, 5.0], knee: [k * 4.6, 3.6, 4.0 - k * 0.5], ankle: [k * 4.5, 1.2, 5.9 - k * 0.9], w: 1.6, cap: 0.5, claw: 0.9 }));
  });
}

/** The mortar's throat, drawn straight up from its foot: five staves about a gun. */
export function mortarThroat(s) {
  cyl(s, [0, 0, 0], [0, 7.6, 0], 1.7, 1.35, { n: 10, paint: IRON, caps: [true, false] });
  cyl(s, [0, 6.6, 0], [0, 6.9, 0], 1.28, 1.28, { n: 10, paint: FIRE });
  each(5, (a) => { // its staves, lapped at the root and flared at the lip
    const line = [[2.4, -0.6], [2.7, 2.4], [2.3, 5.8], [2.4, 8.4], [2.75, 10.2]];
    s.plate((u, v) => { const [r, y] = along(line, v), k = 2 * u - 1, w = along([0.55, 0.6, 0.6, 0.57, 0.3], v); return round(a + k * w, r + 0.35 * (1 - Math.abs(k)), y); }, { t: 0.42, nu: 4, nv: 7, out: round(a, 1, 0), paint: (u, v) => (v < 0.2 ? PLUM : BONE), flow: [0, 1] });
  }, 0.5);
  for (const y of [2.6, 5.4]) cyl(s, [0, y, 0], [0, y + 0.5, 0], 3.12 - y * 0.07, 3.12 - y * 0.07, { n: 12, paint: STEEL });
}
/** The mortar, but for its throat: four legs braced wide, its powder in two cages of bone behind. */
export function mortarBody(s) {
  const spine = [[0, 3.6, 7.2], [0, 4.6, 4.2], [0, 4.6, 0], [0, 4.1, -4.2], [0, 3.5, -6.2]];
  body(s, spine, { r: [1.7, 3.3, 3.9, 3.2, 1.9], h: [1.5, 2.3, 2.4, 2.1, 1.4], n: 6, t: 0.36, keel: 0.14 });
  maw(s, [0, 3.4, -6.4], { w: 1.5, long: 4.0, tip: 0.35, open: 0.2, fangs: 2 });
  joint(s, [0, 6.0, 1.6], 2.0, 3.0);
  s.horn([[0, 3.7, 6.2], [0, 3.6, 8.0], [0, 4.4, 10.2]], [[2.1, 1.8], [1.5, 1.4], [0.05, 0.05]], { n: 7, rows: 5 }); // its tail, a spur it leans back on
  both((k) => {
    piston(s, [k * 2.9, 6.0, 5.2], [k * 2.4, 10.6, -1.0], 0.5);
    piston(s, [k * 2.9, 5.6, -3.4], [k * 2.4, 10.0, -1.8], 0.42);
s.core([k * 2.3, 6.2, 5.2], [1.35, 1.6, 1.9], { paint: PLUM, nu: 10, nv: 6 }); // its powder, a drum in a cage of bone, lit only at its waist
    cyl(s, [k * 2.3, 6.2, 5.0], [k * 2.3, 6.2, 5.35], 1.62, 1.62, { n: 10, paint: FIRE });
    s.plate((u, v) => [k * mix(0.9, 3.9, u), mix(4.9, 8.0 - 0.8 * (2 * u - 1) ** 2, v), 7.5 + 0.5 * Math.sin(Math.PI * u)], { t: 0.35, nu: 4, nv: 3, out: [0, 0, 1], paint: BONE });
    for (const z of [4.4, 5.6, 6.8]) s.horn([[k * 3.7, 5.0, z], [k * 4.2, 7.0, z + 0.1], [k * 2.6, 8.5, z + 0.2], [k * 0.9, 8.4, z + 0.3]], [[0.32, 0.36], [0.36, 0.4], [0.3, 0.3], [0.03, 0.03]], { side: [0, 0, 1], n: 5, rows: 6 });
    leg(s, { hip: [k * 3.4, 4.3, -3.2], knee: [k * 6.6, 4.8, -5.0], ankle: [k * 7.6, 1.1, -6.6], w: 1.3, out: [0.45, 0, 0.9 * k], cap: 1.1 });
    leg(s, { hip: [k * 3.4, 4.3, 3.8], knee: [k * 6.6, 4.8, 6.0], ankle: [k * 7.6, 1.1, 7.8], w: 1.35, out: [-0.45, 0, 0.9 * k], cap: 1.1 });
  });
}

/** The mortar: its throat laid `tilt` ahead of straight up. */
export const MORTAR_FOOT = [0, 6.0, 1.6], MORTAR_TILT = 0.62;
export function mortar(s) { mortarBody(s); s.within(turnAbout([0, 0, 0], [1, 0, 0], -MORTAR_TILT, MORTAR_FOOT), () => mortarThroat(s)); }

/** The quills, but for their fan. */
export function quillsBody(s) {
  const spine = [[0, 4.0, 5.8], [0, 5.0, 3.0], [0, 5.3, -0.6], [0, 4.6, -3.8]];
  body(s, spine, { r: [1.3, 2.3, 2.6, 1.9], h: [1.2, 1.9, 2.2, 1.7], n: 4, t: 0.28 });
  maw(s, [0, 4.4, -4.2], { w: 1.25, long: 3.3, tip: 0.12, open: 0.25, fangs: 2 });
  cyl(s, [0, 6.6, 0.6], [0, 7.7, 0.6], 2.5, 2.2, { n: 14, paint: IRON }); cyl(s, [0, 7.0, 0.6], [0, 7.3, 0.6], 2.75, 2.75, { n: 14 });
  both((k) => {
    leg(s, { hip: [k * 2.1, 4.8, -2.2], knee: [k * 3.7, 3.6, -3.5], ankle: [k * 3.8, 1.0, -2.8 - k * 0.8], w: 0.95 });
    leg(s, { hip: [k * 1.9, 4.6, 3.6], knee: [k * 3.5, 3.6, 2.7], ankle: [k * 3.6, 1.0, 4.6 + k * 0.7], w: 0.95, cap: 0.8 });
    bell(s, [k * 0.8, 4.4, 5.9], [k * 0.2, 0.1, 1], 0.6, 1.2, { petals: 3 });
  });
}

/** The quills' fan: six thick barrels, each two broad blades shut on a run of light. */
export function quillsFan(s) {
  both((k) => {
    [[0.2, -1.3, 10.4, 1], [0.66, 0.7, 9.4, 0.95], [1.12, 2.6, 7.6, 0.85]].forEach(([lean, z, l, w]) => { // each two broad blades shut on a run of light, hollow at the tip
      const o = [k * Math.cos(lean), -Math.sin(lean), 0], d = [k * Math.sin(lean), Math.cos(lean), 0], at = (y, x, f) => [k * (0.5 + lean * 0.9) + d[0] * y + o[0] * x, 7.0 + d[1] * y + o[1] * x, z - 0.16 * y + 0.035 * y * y - f];
      s.horn([at(0, 0, 0), at(l * 0.5, 0, 0), at(l * 0.95, 0, 0)], [[0.5 * w, 1.25 * w], [0.5 * w, 1.15 * w], [0.4 * w, 0.62 * w]], { side: o, n: 8, rows: 5, paint: FIRE, tip: null, flow: [0, 1] });
      for (const e of [1, -1]) s.plate((u, v) => { const q = 2 * u - 1, wide = along([1.05, 1.5, 1.42, 1.1, 0.5], v) * w; return at(mix(-0.4, l * (1 - 0.13 * q * q), v), e * (0.34 + 0.52 * Math.cos(q * 1.35)) * w * (1 - 0.3 * v), q * wide); }, { t: 0.26, nu: 4, nv: 5, out: o.map((x) => x * e), paint: (u, v) => (v < 0.3 ? PLUM : BONE) });
      cyl(s, at(l * 0.8, 0, 0), at(l * 1.06, 0, 0), 0.62 * w, 0.72 * w, { n: 8, paint: STEEL, caps: [true, false] }); cyl(s, at(l * 0.94, 0, 0), at(l * 0.97, 0, 0), 0.6 * w, 0.6 * w, { n: 8, paint: FIRE });
    });
  });
}
/** The quills: a fan of six thick barrels stands up off its back; they light from the root before it fires. */
export function quills(s) { quillsBody(s); quillsFan(s); }

/** The digger: shoulders like a wall and two spades for hands, its snout three blades that turn. `under`: the mound it goes along as. */
export function digger(s, { under = 0, whole = 0, swing = null, earth }) {
  if (under) {
    heave(s, 4.6, 3.4, { n: 9, earth, long: 1.35, salt: 2 });
    s.core([0, -0.9, 0], [4.0, 2.7, 6.0], { nu: 12, nv: 5, from: 0.45, paint: LIGHT });
    for (let i = 1; i < 6; i++) heave(s, 2.9 - i * 0.22, 1.7 - i * 0.2, { n: 6, earth, salt: i * 3, at: [Math.sin(i * 1.3) * 1.1, 0, 5 + i * 4.6] });
    lames(s, [[0, 0.6, 4.6], [0, 2.7, 1.6], [0, 3.0, -1.8], [0, 0.8, -5.0]], [0.04, 0.34, 0.66, 0.96], { r: () => 4.1, h: () => 1.3, span: 1.3, t: 0.4, nu: 5, nv: 3, keel: 0.35, lap: -0.14 });
    s.horn([[0, 2.0, -3.6], [0, 1.8, -6.0], [0, 0.6, -8.4]], [[1.7, 1.2], [1.2, 0.9], [0.05, 0.05]], { n: 6, rows: 5 });
    return;
  }
  if (!whole) {
    heave(s, 6.6, 3.4, { n: 12, earth, salt: 1 });
    s.core([0, -0.4, 0.6], [6.2, 1.2, 6.4], { nu: 14, nv: 4, from: 0.5, paint: stuff(earth ?? 0xd9a070, 2) });
  } else both((k) => { // out of the ground it has two short legs behind
    leg(s, { hip: [k * 2.9, 2.6, 5.6], knee: [k * 4.6, 2.4, 3.8], ankle: [k * 4.7, 1.1, 6.6], w: 1.3, claw: 0.9, cap: 0.7 });
    bell(s, [k * 1.3, 1.8, 8.0], [k * 0.2, 0.1, 1], 0.9, 1.8, { petals: 3 });
  });
  const spine = whole ? [[0, 1.8, 8.4], [0, 3.4, 4.6], [0, 7.0, 0.8], [0, 9.0, -3.0]] : [[0, -1.6, 4.2], [0, 3.0, 3.4], [0, 7.2, 0.6], [0, 9.0, -3.0]];
  body(s, spine, { r: [2.9, 3.4, 4.0, 2.5], h: [2.3, 2.8, 3.0, 2.2], n: 5, t: 0.42, keel: 0.24 });
  const neck = [0, 9.2, -3.2];
  joint(s, neck, 1.7, 2.0);
  ahead(s, neck, 0.25, () => {
    cyl(s, [0, 0.4, 0], [0, 1.9, 0], 2.5, 2.8, { n: 14, paint: STEEL }); cyl(s, [0, 1.9, 0], [0, 2.4, 0], 2.35, 2.35, { n: 14, paint: LIGHT });
    each(3, (a) => leaf(s, a, [[2.9, -0.8], [3.3, 0.6], [3.1, 2.0], [2.7, 3.2]], [0.6, 0.72, 0.6, 0.1], { t: 0.3, nu: 3, nv: 3 }), 0.5);
    s.horn([[0, 2.3, 0], [0, 5.0, 0], [0, 7.4, 0], [0, 9.6, 0]], [[2.35, 2.35], [2.1, 2.1], [1.25, 1.25], [0.05, 0.05]], { n: 18, rows: 16, twist: 4.4, section: (u) => 1 + 0.2 * Math.max(-0.7, Math.cos(u * 6 * Math.PI)), paint: (u) => (Math.cos((u + 0.03) * 6 * Math.PI) < -0.45 ? STEEL : BONE) });
  });
  both((k) => {
    const up = swing === null ? 0 : Math.max(0, Math.sin((swing / 16) * 2 * Math.PI) * k), sh = [k * 3.7, 7.2, -0.4], el = [k * (7.6 - up), 7.4 + 3.2 * up, -2.6 - 1.4 * up], wr = [k * (7.8 - 1.6 * up), 3.4 + 7.4 * up, -5.6 - 2.6 * up]; // one hand up, then the other
    joint(s, sh, 1.7, 1.2); cyl(s, sh, el, 0.7, 0.7, { paint: IRON }); cyl(s, el, wr, 0.6, 0.6, { paint: IRON });
    s.horn([mix(sh, el, 0.05), mix(sh, el, 0.45), mix(sh, el, 0.86)], [[1.4, 1.7], [1.55, 1.8], [1.0, 1.1]], { side: [0, 0, 1], n: 8, rows: 4, tip: null });
    joint(s, el, 1.25, 1.3, unit([0.3 * k, 0, 1]));
    s.horn([mix(el, wr, 0.16), mix(el, wr, 0.5), mix(el, wr, 0.95)], [[1.1, 1.2], [1.5, 1.4], [1.1, 0.9]], { side: [1, 0, 0], n: 8, rows: 4, tip: null });
    piston(s, add(mix(sh, el, 0.4), [0, 1.9, 0]), add(mix(el, wr, 0.4), [k * 1.3, 0.8, 0]), 0.36);
    s.horn([add(el, [k * 0.5, 0.4, 0.4]), add(el, [k * 1.7, 1.7, 1.2]), add(el, [k * 2.2, 3.6, 3.0])], [[0.9, 0.8], [0.7, 0.6], [0.03, 0.03]], { n: 6, rows: 4 });
    joint(s, wr, 1.0, 1.2);
    for (const [i, x] of [-1.7, -0.1, 1.5].entries()) s.horn([add(wr, [x * 0.6, 0.4, -0.2]), add(wr, [x * 1.1, -0.4, -2.8]), add(wr, [x * 1.25, -4.0, -4.2 + 0.3 * i])], [[0.85, 0.6], [1.0, 0.55], [0.1, 0.05]], { n: 6, rows: 6 }); // its spade
  });
}

export const ARMY_A = [
  beast('hound', [4.5, 6.8, 14], hound, look(0.9)),
  beast('bulwark', [18, 15, 23], bulwark, look(2.4)),
  beast('mortar', [18, 16, 22], mortar, look(2.2, { second: ACID })),
  beast('quills', [16, 16.5, 16], quills, look(1.8, { second: ACID })),
  beast('digger', [20, 13, 22], digger, look(2.6)),
];
