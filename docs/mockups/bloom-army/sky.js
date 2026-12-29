// The Bloom's middle-sized flyers, in both armies' makes: a hunter that is all gun, a guard that holds a shield up for the others, and a carrier
// that sets the ground army down. They fly on engines, with no wing that beats. -z is ahead, their middle at nothing.
import { BONE, DARK, FIRE, IRON, LIGHT, PLUM, STEEL, along, mix, round, unit } from './shellwork.js';
import { ACID, AMBER, BLACK, DEEP, EDGE, HIDE, PALE, VIOLET, add, ahead, barrel, beast, bell, body, both, cyl, joint, lames, leaf, leg, maw, piston } from './beast.js';

const amber = (size) => ({ size, inner: AMBER, second: 0xffc070 }), violet = (size) => ({ size, inner: VIOLET, second: ACID });
const FOUR = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

/** A, the hunter: a hunched bull of a thing over two hollow horns as long as itself. */
function twinhorn(s) {
  body(s, [[0, -0.2, 11], [0, 1.0, 6.5], [0, 2.2, 1.0], [0, 1.9, -4.5], [0, 0.6, -8]], { r: [1.8, 3.0, 4.3, 4.2, 2.3], h: [1.5, 2.4, 3.6, 3.3, 1.9], n: 5, t: 0.4, keel: 0.26, flare: 0.18 });
  maw(s, [0, 0.4, -7.6], { w: 2.3, long: 5.6, tip: 0.2, open: 0.35, high: 0.75, fangs: 3, hook: 0.2, brow: false });
  for (const [z, y, l] of [[-3.4, 5.4, 3.4], [0.8, 6.0, 3.0], [4.6, 4.4, 2.2]]) s.horn([[0, y - 0.8, z], [0, y + l * 0.45, z + 0.9], [0, y + l, z + 3.0]], [[0.65, 1.5], [0.5, 1.15], [0.03, 0.05]], { n: 6, rows: 4 });
  both((k) => {
    joint(s, [k * 4.6, 0.4, -0.6], 1.7, 1.5);
    piston(s, [k * 3.4, 2.6, 4.6], [k * 6.2, 0.0, 1.4], 0.55);
    barrel(s, [k * 6.2, -1.3, 3.6], [k * 5.2, -2.3, -14.6], 1.5, { n: 9, deep: 0.62, lip: 1.16 });
    { const m = (d) => mix([k * 6.2, -1.3, 3.6], [k * 5.2, -2.3, -14.6], d); cyl(s, m(0.86), m(0.93), 1.46, 1.46, { n: 9, paint: DARK }); cyl(s, m(0.9), m(0.95), 0.75, 0.6, { n: 9, paint: LIGHT, flow: 1 }); } // dark inside, the light small in the middle of it
    lames(s, [[k * 6.25, -1.25, 4.4], [k * 5.8, -1.7, -4.4], [k * 5.25, -2.2, -13.4]], [0, 0.3, 0.58, 0.82, 1], { r: (q) => mix(2.9, 1.9, q), h: (q) => mix(2.9, 1.9, q), span: 2.0, t: 0.36, keel: 0.35, flare: 0.2, back: [k * 0.5, 1, 0], paint: (u) => (u < 0.2 ? PLUM : BONE) });
    s.horn([[k * 5.6, -3.4, -8.2], [k * 5.5, -4.4, -11.6], [k * 4.7, -3.7, -15.4]], [[0.8, 0.9], [0.75, 0.8], [0.04, 0.04]], { n: 6, rows: 5 }); // a tusk under each muzzle
    // Its fin: short, thick, bent down at the elbow.
    s.plate((u, v) => [k * mix(3.4, 10.6, v), 3.2 + 1.2 * Math.sin(v * 2.4) - 3.0 * v ** 2.2 + 0.5 * Math.sin(Math.PI * u), mix(-3.4 + 4.2 * v, 5.0 + 3.6 * v, u)], { t: 0.8, nu: 4, nv: 5, out: [0, 1, 0], paint: (u, v) => (v > 0.4 && v < 0.56 ? PLUM : BONE) });
    bell(s, [k * 6.4, 0.3, 6.0], [k * 0.06, 0.02, 1], 1.7, 3.0);
    bell(s, [k * 2.0, 0.9, 9.4], [k * 0.1, 0.08, 1], 1.15, 2.2);
  });
}

/** A, the guard: a round of six great leaves carried ahead of it; `shut` (0 to 1) lays them back along it to travel. */
function parasol(s, { shut = 0 }) {
  ahead(s, [0, 0, 0], 0, () => { // drawn standing: y is ahead
    const F = mix(-0.32, -1.62, shut), foot = [2.6, 5.4], L = 11.2, at = (q, lift = 0) => { const f = F - 0.42 * q + 0.21; return [foot[0] + Math.cos(f) * L * q - Math.sin(f) * lift, foot[1] + Math.sin(f) * L * q + Math.cos(f) * lift]; };
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI * 2, wide = [0.5, 0.5, 0.495, 0.48, 0.4].map((x) => x * mix(1, 0.94, shut)), line = [0, 0.3, 0.6, 0.85, 1.06].map((q) => at(q, 0.4));
      leaf(s, a, line, wide, { t: 0.75, nu: 6, nv: 6, keel: 0.7, paint: (u, v) => (v < 0.2 || v > 0.82 ? PLUM : BONE) });
      leaf(s, a, [0.22, 0.4, 0.54].map((q) => at(q, 1.0)), [0.36, 0.39, 0.4], { t: 0.6, nu: 4, nv: 3, keel: 0.7, bevel: 0.13 });
      leaf(s, a, [0.6, 0.76, 0.9].map((q) => at(q, 1.0)), [0.41, 0.41, 0.39], { t: 0.6, nu: 4, nv: 3, keel: 0.7, bevel: 0.13 });
      leaf(s, a, [0.05, 0.5, 0.96].map((q) => at(q, -0.35)), [0.5, 0.5, 0.44], { t: 0.2, nu: 4, nv: 4, paint: LIGHT, rim: LIGHT, flow: 0.6 });
      for (const d of [-0.27, 0.27]) s.horn([round(a + d, ...at(0.9, 0.3)), round(a + d, ...at(1.08, 0.7)), round(a + d * 0.9, ...at(1.2, 2.3))], [[1.0, 0.75], [0.8, 0.6], [0.04, 0.04]], { side: round(a + Math.PI / 2, 1, 0), n: 6, rows: 4 });
      piston(s, round(a, 2.4, -2.6), round(a, ...at(0.52, -0.9)), 0.42);
    }
    s.core([0, 5.6, 0], [2.7, 1.9, 2.7], { nu: 12, nv: 6, flow: 1 });
    for (let i = 0; i < 3; i++) leaf(s, (i / 3) * Math.PI * 2, [[2.9, 5.0], [2.3, 7.2], [0.5, 8.7]], [0.8, 0.8, 0.9], { t: 0.45, nu: 4, nv: 4, keel: 0.3 }); // its boss
  });
  body(s, [[0, 0, 9.4], [0, 0.4, 5.4], [0, 0.4, 0.6], [0, 0, -4.0]], { r: [1.7, 2.9, 3.5, 2.6], h: [1.6, 2.7, 3.2, 2.4], n: 4, t: 0.4, keel: 0.2, flare: 0.18 });
  for (const g of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) { const [x, y] = [Math.cos(g), Math.sin(g)]; joint(s, [x * 3.3, y * 3.1, 4.4], 1.1, 0.9, unit([-y, x, 0])); bell(s, [x * 4.0, y * 3.8, 5.2], [x * 0.12, y * 0.12, 1], 1.6, 3.4); }
}

/** A, the carrier: a long roof of shell on four engines; `open` (0 to 1) parts the four claws under it. */
function talon(s, { open = 0 }) {
  s.horn([[0, 1.6, 19], [0, 3.6, 9], [0, 4.4, -1], [0, 3.4, -11], [0, 2.0, -17]], [[4.6, 1.0], [6.2, 1.2], [6.6, 1.3], [6.0, 1.2], [3.6, 0.9]], { n: 8, rows: 6, paint: LIGHT, tip: null, flow: [0, 1] });
  const roof = (x, z) => 6.6 - 0.011 * (z + 2) ** 2 - 0.028 * x * x - 0.9 * Math.max(0, Math.abs(x) - 4.2) ** 0.8; // how high it stands
  s.plate((u, v) => { const z = mix(20.5, -18, v), x = mix(-1, 1, u) * along([3.0, 4.0, 4.1, 3.9, 2.9], v); return [x, roof(x, z) + 1.0 - Math.abs(x) * 0.32, z]; }, { t: 1.0, nu: 6, nv: 9, out: [0, 1, 0], paint: (u, v) => (v > 0.9 || v < 0.08 ? PLUM : BONE) });
  s.plate((u, v) => { const z = mix(12, -12, v), x = mix(-2.4, 2.4, u); return [x, roof(x, z) + 1.9 - Math.abs(x) * 0.42, z]; }, { t: 0.8, nu: 4, nv: 5, out: [0, 1, 0], bevel: 0.1 });
  both((k) => {
    for (const [a, b] of [[17.5, 1.4], [0.2, -15.5]]) {
      const side = (u, v, lift = 0) => { const z = mix(a, b, v), end = Math.abs(z - 1) / 17, x = mix(4.9, 12.4 - 3.4 * end ** 3, u); return [k * x, roof(x, z) + lift, z]; };
      s.plate((u, v) => side(u, v), { t: 1.0, nu: 5, nv: 5, out: [k * 0.4, 1, 0], paint: (u) => (u > 0.8 ? PLUM : BONE) });
      s.plate((u, v) => side(mix(0.14, 0.7, u), mix(0.14, 0.86, v), 0.7), { t: 0.6, nu: 3, nv: 4, out: [k * 0.4, 1, 0], bevel: 0.12 });
    }
    s.plate((u, v) => [k * 11.4, mix(-1.4, 1.2, u), mix(9.5, -8, v)], { t: 0.9, nu: 2, nv: 5, out: [k, 0, 0], paint: PLUM });
    s.horn([[k * 3.4, 4.4, -15], [k * 4.6, 5.6, -19], [k * 4.0, 8.2, -23]], [[1.4, 1.5], [1.2, 1.2], [0.05, 0.05]], { n: 7, rows: 5 });
  });
  s.plate((u, v) => [mix(-7.4, 7.4, u), -1.2, mix(14, -13, v)], { t: 0.7, nu: 5, nv: 5, out: [0, -1, 0], paint: DARK });
  maw(s, [0, 0.8, -16.2], { w: 3.3, long: 8.0, tip: 0.3, open: 0.12, high: 0.7, fangs: 3, hook: 0.3 });
  for (const [k, e] of FOUR) {
    const root = [k * 7.6, 2.0, e * 9.6 - 0.6], pod = [k * 14.4, 3.0, e * 11.6];
    cyl(s, root, pod, 1.5, 1.3, { paint: IRON }); joint(s, root, 2.1, 1.7, [0, 0, 1]);
    s.horn([mix(root, pod, 0.12), mix(root, pod, 0.55), mix(root, pod, 0.9)], [[2.2, 1.9], [2.5, 2.0], [1.7, 1.5]], { side: [0, 0, 1], n: 8, rows: 4, tip: null });
    bell(s, add(pod, [0, 0.8, -0.8]), [k * 0.05, -0.62, 0.78], 2.5, 4.6, { petals: 5 });
    s.horn([add(pod, [0, 1.4, 0.6]), add(pod, [k * 0.6, 3.4, 1.0]), add(pod, [k * 1.0, 5.4, 3.4])], [[1.3, 1.6], [1.0, 1.2], [0.04, 0.04]], { n: 6, rows: 4 });
    // A claw: a thick arm down from under the roof, bent at the elbow, its hook turned in.
    const swing = open * 0.75, hip = [k * 6.6, -0.6, e * 7.4], turn = ([x, y, z]) => [hip[0] + k * (x * Math.cos(swing) - y * Math.sin(swing)), hip[1] + y * Math.cos(swing) + x * Math.sin(swing), hip[2] + e * z], el = turn([4.6, -6.6, 1.2]), wr = turn([3.6, -13.2, 1.0]);
    joint(s, hip, 1.8, 1.6, [0, 0, 1]); joint(s, el, 1.4, 1.4, [0, 0, 1]);
    cyl(s, hip, el, 0.8, 0.8, { paint: IRON }); cyl(s, el, wr, 0.7, 0.7, { paint: IRON });
    s.horn([mix(hip, el, 0.1), mix(hip, el, 0.5), mix(hip, el, 0.86)], [[1.6, 1.5], [1.9, 1.8], [1.2, 1.2]], { side: [0, 0, 1], n: 8, rows: 4, tip: null });
    piston(s, turn([0.4, -4.4, 0.6]), turn([2.6, -9.6, 0.8]), 0.42);
    s.horn([mix(el, wr, 0.16), turn([4.6, -11.0, 1.1]), turn([2.6, -15.6, 0.9]), turn([-2.2, -17.8, 0.6])], [[1.5, 1.4], [1.7, 1.5], [1.2, 1.1], [0.05, 0.05]], { side: [0, 0, 1], n: 7, rows: 8 });
  }
}

/** B, the hunter: one great split tusk with an engine behind it; `open` parts its halves as it fires. */
function lance(s, { open = 0 }) {
  body(s, [[0, 0.2, 13], [0, 0.8, 9], [0, 0.9, 4], [0, 0.3, -1.5]], { r: [2.0, 3.1, 3.5, 2.6], h: [1.8, 2.9, 3.3, 2.5], n: 4, t: 0.42, keel: 0.3, flare: 0.2, skin: BLACK });
  const gap = 0.75 + 0.9 * open;
  s.horn([[0, 0.2, 2], [0, 0, -6], [0, -0.1, -15.5]], [[1.1, 0.9 + open], [1.0, 0.8 + open], [0.4, 0.3]], { n: 8, rows: 6, paint: LIGHT, tip: null, flow: [0, 1] });
  for (const e of [1, -1]) {
    const y = (v) => e * (gap + 0.5 * v), h = (v) => along([2.2, 2.9, 2.6, 1.9, 0.5], v), z = (v) => mix(1.5, e > 0 ? -20.5 : -17, v);
    both((k) => s.plate((u, v) => [k * mix(2.3, 0.35, u ** 1.5) * along([1.05, 1.15, 1, 0.75, 0.3], v), y(v) + e * h(v) * u + e * 0.9 * v ** 3 * (1 - u) * -1.2, z(v) + 1.4 * u * (1 - v)], { t: 0.6, nu: 4, nv: 8, out: [k, e * 0.3, 0], paint: (u, v) => (v > 0.72 ? BONE : u > 0.62 ? BONE : HIDE), rim: EDGE }));
    s.horn([[0, y(0) + e * h(0) * 0.9, 2.6], [0, y(0.4) + e * h(0.4) * 1.0, -6.6], [0, y(1) + e * 0.6, z(1) - 0.6]], [[0.75, 0.9], [0.7, 0.8], [0.12, 0.14]], { n: 6, rows: 9 });
  }
  for (const z of [-0.4, -5.2]) both((k) => { cyl(s, [k * 2.3, -gap - 1.4, z], [k * 2.3, gap + 1.4, z], 0.55, 0.55, { paint: STEEL }); joint(s, [k * 2.3, gap + 1.2, z], 0.8, 0.6); joint(s, [k * 2.3, -gap - 1.2, z], 0.8, 0.6); });
  both((k) => { // blades swept down and back
    joint(s, [k * 3.4, 0.2, 6.2], 1.5, 1.3, [0, 0, 1]);
    s.plate((u, v) => [k * (3.6 + 6.6 * v - 1.2 * v * v), 0.9 - 8.6 * v ** 1.35, mix(2.6 + 6.0 * v, 10.2 + 3.6 * v * (1.6 - v), u)], { t: 0.8, nu: 4, nv: 6, out: [k, 0.6, 0], paint: (u, v) => (u < 0.3 ? BONE : HIDE), rim: EDGE });
    bell(s, [k * 2.5, 2.7, 10.6], [k * 0.08, 0.06, 1], 1.3, 2.6, { skin: BLACK });
  });
  bell(s, [0, 0.1, 12.2], [0, 0, 1], 2.4, 3.8, { skin: BLACK, petals: 5 });
  s.horn([[0, 3.4, 7.4], [0, 6.2, 9.0], [0, 9.0, 13.2]], [[0.7, 2.4], [0.5, 1.8], [0.04, 0.2]], { n: 6, rows: 5 });
}

/** B, the guard: four shields on four thick arms, light stretched between them; `shut` folds them together ahead. */
function crossguard(s, { shut = 0 }) {
  body(s, [[0, 0, 10], [0, 0.2, 5], [0, 0.2, -1], [0, 0, -6]], { r: [2.0, 3.2, 3.4, 1.9], h: [2.0, 3.2, 3.4, 1.9], n: 4, t: 0.42, keel: 0.24, flare: 0.2, skin: BLACK });
  s.core([0, 0, -6.2], [1.8, 1.8, 1.4], { flow: 1 });
  for (let i = 0; i < 4; i++) {
    const g = (i + 0.5) * (Math.PI / 2), o = [Math.cos(g), Math.sin(g), 0], c = [-o[1], o[0], 0], P = (r, w, z) => [o[0] * r + c[0] * w, o[1] * r + c[1] * w, z];
    const el = P(mix(8.4, 6.0, shut), 0, mix(2.2, -2.6, shut)), wr = P(mix(11.4, 4.4, shut), 0, mix(-3.4, -8.8, shut)), hip = P(3.0, 0, 3.4), lean = mix(0.18, 1.15, shut);
    joint(s, hip, 1.7, 1.5, c); joint(s, el, 1.3, 1.3, c); joint(s, wr, 1.0, 1.4, c);
    cyl(s, hip, el, 0.8, 0.75, { paint: IRON }); cyl(s, el, wr, 0.7, 0.6, { paint: IRON });
    s.horn([mix(hip, el, 0.14), mix(hip, el, 0.5), mix(hip, el, 0.88)], [[1.6, 1.4], [1.9, 1.7], [1.2, 1.1]], { side: c, n: 8, rows: 4, paint: HIDE, tip: null });
    s.horn([mix(el, wr, 0.14), mix(el, wr, 0.5), mix(el, wr, 0.9)], [[1.3, 1.2], [1.5, 1.3], [1.0, 0.9]], { side: c, n: 8, rows: 4, tip: null });
    piston(s, mix(hip, el, 0.45), mix(el, wr, 0.55), 0.4);
    // The shield: a slab of a door, broader outward, so the four make one square wall with a cross of light between.
    const Q = (r, w, z) => add(add(wr, P(Math.cos(lean) * r - Math.sin(lean) * z, w, 0)), [0, 0, -1.2 - Math.sin(lean) * r - Math.cos(lean) * z]);
    const wide = (r) => Math.min(8.6, 0.86 * (r + 11.4)) * mix(1, 0.62, shut), dish = (r, w) => 1.7 - 0.035 * w * w - 0.05 * r * r;
    s.plate((u, v) => { const r = mix(-7.0, 5.6, v), w = (2 * u - 1) * wide(r) * (v > 0.9 ? 0.86 : 1); return Q(r, w, dish(r, w)); }, { t: 0.9, nu: 6, nv: 7, out: [0, 0, -1], paint: HIDE, rim: BONE });
    s.plate((u, v) => { const r = mix(-6.6, 5.2, v), w = (2 * u - 1) * wide(r) * 0.95; return Q(r, w, dish(r, w) - 0.7); }, { t: 0.7, nu: 5, nv: 5, out: [0, 0, 1], paint: HIDE, rim: EDGE }); // its back, and the steel that stiffens it
    for (const k of [1, -1]) cyl(s, Q(-1.0, 0, 0.2), Q(3.8, k * wide(3.8) * 0.75, dish(3.8, wide(3.8) * 0.75) - 1.2), 0.55, 0.4, { n: 6, paint: STEEL });
    for (const [a, b] of [[-5.4, -1.9], [-1.1, 1.7], [2.4, 4.7]]) s.plate((u, v) => { const r = mix(a, b, v), w = (2 * u - 1) * wide(r) * 0.82; return Q(r, w, dish(r, w) + 0.8); }, { t: 0.6, nu: 5, nv: 2, out: [0, 0, -1], bevel: 0.12, paint: a > 0 ? BONE : HIDE, rim: a > 0 ? PALE.rim : EDGE });
    for (const r of [-1.5, 2.05]) s.plate((u, v) => { const w = (2 * u - 1) * wide(r) * 0.8; return Q(r + (v - 0.5) * 0.7, w, dish(r, w) + 0.6); }, { t: 0.2, nu: 5, nv: 1, out: [0, 0, -1], paint: LIGHT, rim: LIGHT });
    for (const k of [1, -1]) s.horn([Q(4.2, k * wide(4.2) * 0.72, 0.4), Q(7.0, k * wide(4.2) * 0.82, 0.6), Q(9.6, k * wide(4.2) * 0.74, 2.6)], [[1.35, 1.0], [1.05, 0.8], [0.04, 0.04]], { side: c, n: 6, rows: 5 });
  }
  bell(s, [0, 0, 9.0], [0, 0, 1], 2.5, 4.0, { skin: BLACK, petals: 5 });
}

/** B, the carrier: two tall hulls under one arch, open below; what it carries hangs between them. */
function gallows(s, { open = 0 }) {
  const arch = (z) => [[11.4, -2, z], [10.4, 5.4, z], [6, 9.8, z], [0, 11, z], [-6, 9.8, z], [-10.4, 5.4, z], [-11.4, -2, z]];
  for (const [z, w] of [[10.5, 1], [-0.5, 1.12], [-11.5, 1]]) {
    s.horn(arch(z), Array.from({ length: 7 }, () => [2.0 * w, 1.5 * w]), { side: [0, 0, 1], n: 8, rows: 14, paint: DEEP, tip: null });
    lames(s, arch(z), [0.14, 0.32, 0.5, 0.68, 0.86], { r: () => 3.3 * w, h: () => 2.0 * w, side: [0, 0, 1], span: 1.35, t: 0.55, nu: 4, nv: 3, keel: 0.35, lap: -0.12, paint: HIDE, rim: EDGE });
    for (const x of [-3.2, 3.2]) s.horn([[x, 10.8, z], [x * 1.35, 13.4 * w, z + 0.6], [x * 1.15, 16.2 * w, z + 3.4]], [[0.95, 1.3], [0.8, 1.0], [0.04, 0.05]], { n: 6, rows: 5 });
  }
  s.horn([[0, 9.0, 15], [0, 9.4, 0], [0, 9.0, -16]], [[1.4, 0.7], [1.8, 0.8], [1.2, 0.6]], { n: 8, rows: 6, paint: LIGHT, tip: null });
  both((k) => {
    const hull = (u, v, off = 0) => { const y = mix(-9.6, 7.0, u), z = mix(18, -19, v), e = along([0.55, 0.9, 1, 0.95, 0.42], v), swell = Math.sin(Math.PI * (0.18 + 0.7 * u)) * 2.6 * e; return [k * (10.2 + swell + off), mix(-1.2, y, e) + (v > 0.75 ? (v - 0.75) * -7 : 0), z]; };
    s.plate((u, v) => hull(u, v), { t: 0.9, nu: 6, nv: 10, out: [k, 0, 0], paint: (u) => (u < 0.16 ? BONE : HIDE), rim: EDGE });
    for (const [a, b] of [[0.1, 0.33], [0.37, 0.6], [0.64, 0.86]]) s.plate((u, v) => hull(mix(0.26, 0.9, u), mix(a, b, v), 0.9), { t: 0.6, nu: 4, nv: 3, out: [k, 0, 0], bevel: 0.12, paint: (u) => (u > 0.4 && u < 0.62 ? LIGHT : HIDE), rim: BONE });
    s.horn([[k * 11.0, -3.6, -15], [k * 11.4, -5.2, -21], [k * 8.6, -5.6, -26.5]], [[1.5, 2.4], [1.3, 1.9], [0.05, 0.05]], { n: 7, rows: 6 }); // a tusk on each prow
    bell(s, [k * 11.0, 2.8, 16.8], [k * 0.05, 0, 1], 2.3, 4.0, { skin: BLACK, petals: 5 }); bell(s, [k * 11.0, -3.4, 16.4], [k * 0.05, 0, 1], 1.8, 3.4, { skin: BLACK });
    for (const z of [6.2, -7.2]) { const swing = open * 0.9, hip = [k * 6.6, 7.6, z], tip = [hip[0] - k * (2.6 - 4.2 * open), hip[1] - 5.6 + 1.4 * open, z]; joint(s, hip, 1.0, 1.4, [0, 0, 1]); s.horn([hip, [k * (6.6 + 1.0 * swing), 4.6, z], tip], [[1.0, 0.9], [0.95, 0.85], [0.06, 0.06]], { side: [0, 0, 1], n: 6, rows: 5 }); } // the hooks its load hangs from
  });
}

const own = { ground: null };
export const SKY = [
  beast('twinhorn', [22, 14, 32], twinhorn, amber(3), own), beast('parasol', [32, 32, 24], parasol, amber(3.4), own), beast('talon', [34, 30, 46], talon, amber(4.4), own),
  beast('lance', [22, 20, 38], lance, violet(3), own), beast('crossguard', [36, 36, 26], crossguard, violet(3.2), own), beast('gallows', [30, 28, 48], gallows, violet(4.4), own),
];
