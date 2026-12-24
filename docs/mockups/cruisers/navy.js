// The two navies' cruisers, two shapes each, drawn with the ship kit (src/gen/shipkit/kit.js). A unit here is 10 of the
// world's, so a ship about 30 long is a third of its capital. Forward is -z, up +y.
import * as THREE from 'three';

const TAU = Math.PI * 2;
/** A fixed scatter in [0, 1). */
const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Windows on hull `h` from `z0` to `z1` along station `s` (both flanks), a few lit. */
function windows(k, h, z0, z1, s, { tall = 0.1, gap = 0.3, on = 0.6, both = true, salt = 0 } = {}) {
  const p = [];
  for (const side of both ? [1, -1] : [1]) for (let z = z0, i = 0; z < z1; z += gap, i++) {
    if (hash(i, salt + side * 0.3 + s) > on) continue;
    const q = [[z, s], [z + gap * 0.55, s], [z + gap * 0.55, s + tall], [z, s + tall]].map(([a, b]) => h.at(a, side * b, 0.03));
    const [a, b, c, d] = side > 0 ? q : [q[1], q[0], q[3], q[2]];
    p.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  if (!p.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  k.other(g, 'vein');
}

/** Rows of armour lying on `h`: from `z0` to `z1`, `n` along it, over stations `s0` to `s1`. */
function armour(k, h, [z0, z1], n, [s0, s1], { rise = 0.07, gap = 0.1, paint = 'body', slant = 0, lift } = {}) {
  const long = (z1 - z0) / n;
  for (let i = 0; i < n; i++) k.plate(h, [z0 + i * long + gap / 2, z0 + (i + 1) * long - gap / 2], [s0, s1], { rise, lift, both: true, slant, paint: typeof paint === 'function' ? paint(i) : paint });
}

/** Small fittings scattered on a deck about y: hatches, lockers, vents. `x`, `z` spans. */
function fittings(k, [x0, x1], y, [z0, z1], n, salt) {
  k.detail(() => {
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * hash(i, salt), z = z0 + (z1 - z0) * ((i + hash(i, salt + 1)) / n), w = 0.12 + 0.3 * hash(i, salt + 2);
      k.box([w, 0.06 + 0.16 * hash(i, salt + 3), w * (0.6 + 1.6 * hash(i, salt + 4))], [x, typeof y === 'function' ? y(x, z) : y, z], { paint: ['body', 'patch', 'dark', 'metal'][i % 4], both: x1 > 0.4 });
    }
  });
}

/** A picket's lamp gun: a stepped collar let into the deck, a caged ball, its lens. `up` 1 or -1. */
function lampGun(k, at, r, up = 1, { aim = [0, -0.3] } = {}) {
  k.place(at, r, () => {
    k.drum([0, 0], [[-0.5, 1.35, 1.35, 'dark'], [0.08, 1.35, 1.35, 'body'], [0.2, 1.22, 1.22, 'accent'], [0.2, 1.05, 1.05, 'dark'], [0.02, 0.95, 0.95, 'soot'], [0.02, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 18, both: false });
    const ball = Array.from({ length: 9 }, (_, i) => { const t = (Math.PI * i) / 8; return [0.62 - 0.8 * Math.cos(t), 0.8 * Math.sin(t) + 0.001, 0.8 * Math.sin(t) + 0.001, 'metal']; });
    k.drum([0, 0], ball, { stand: [0, 0], seg: 14, both: false });
    for (const s of [1]) k.box([0.22, 1.0, 1.1], [s * 0.92, 0.55, 0.05], { paint: 'body', both: true, nose: [1, 0.6], tail: [1, 0.7] });
    // Its lens, looking forward and out: a hood, the glass, the light in it.
    const [yaw, pitch] = aim, R = (p) => { const v = new THREE.Vector3(...p).applyEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ')); return [v.x, v.y + 0.62, v.z]; };
    k.rod(R([0, 0, -0.3]), R([0, 0, -1.25]), 0.52, { r1: 0.58, seg: 14, paint: 'body' });
    k.rod(R([0, 0, -1.2]), R([0, 0, -1.29]), 0.47, { seg: 14, paint: 'lamp' });
    k.rod(R([0, 0, -1.25]), R([0, 0, -1.33]), 0.2, { seg: 10, paint: 'dark' });
  }, up);
}

/** A squat twin gun on a ring: a house with sloped cheeks. */
function twinGun(k, at, r, up = 1, turn = 0) {
  k.place(at, r, () => {
    k.drum([0, 0], [[-0.6, 1.3, 1.3, 'dark'], [0.1, 1.3, 1.3, 'patch'], [0.16, 1.2, 1.2, 'dark'], [0.16, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 16, both: false });
    const rot = [0, turn, 0], c = Math.cos(turn), s = Math.sin(turn), at2 = (x, y, z) => [x * c + z * s, y, -x * s + z * c];
    k.hull([[-1.15, 0.72, 0.14, 0.34], [-0.7, 0.95, 0.4, 0.34], [0.55, 1.0, 0.5, 0.34], [1.05, 0.66, 0.34, 0.34]], { section: 'belt', paint: (z, q) => (Math.abs(q) < 2 && z > 0.2 ? 'accent' : 'body'), rot, pivot: [0, 0, 0] });
    for (const x of [-0.36, 0.36]) { k.rod(at2(x, 0.12, -0.9), at2(x, 0.12, -2.7), 0.15, { r1: 0.12, seg: 8, paint: 'dark' }); k.rod(at2(x, 0.12, -2.45), at2(x, 0.12, -2.85), 0.2, { seg: 8, paint: 'metal' }); }
  }, up);
}

/** A ring of `n` clamps or ribs about an axis along z at [x, y]. */
const round = (n, f, turn = 0) => { for (let i = 0; i < n; i++) f(turn + (i / n) * TAU, i); };

// --- The Compact's -------------------------------------------------------------------------------------------------

/** A: a tall-stemmed ivory hull that carries a great crescent across its foreparts, tips swept ahead, a lamp gun at every joint of it. */
export function vigilA(k) {
  const H = k.hull([[-18.0, 0.05, 0.04, 0.12, 0, -0.55], [-15.8, 0.34, 0.5, 0.75, 0, -0.35], [-13.0, 0.74, 1.05, 1.45, 0, -0.1], [-9, 1.3, 1.35, 1.7, 0, 0], [-3, 1.85, 1.5, 1.75, 0, 0], [4, 2.05, 1.6, 1.8, 0, 0], [10, 1.95, 1.5, 1.65, 0, 0], [13.2, 1.7, 1.25, 1.4, 0, 0]], {
    section: 'fold', smooth: true, cuts: [-15.7, -9.6, -9.1, 11, 11.4], ends: ['accent', 'dark'],
    paint: (z, s) => (z < -15.7 || (z > -9.6 && z < -9.1) || (z > 11 && z < 11.4) ? 'accent' : Math.abs(s) > 3 && Math.abs(s) < 4 ? 'patch' : 'body'),
  });
  armour(k, H, [-13.6, -9.8], 3, [1.15, 2.9], { rise: 0.07, slant: 0.2 });
  armour(k, H, [-13.6, -9.8], 3, [3.1, 4.8], { rise: 0.07, slant: -0.2 });
  armour(k, H, [-8.9, 10.8], 11, [2.35, 2.93], { rise: 0.1, gap: 0.14, slant: 0.1 });
  armour(k, H, [-8.9, 10.8], 9, [1.2, 1.9], { rise: 0.08, gap: 0.14, slant: -0.1, paint: (i) => (i % 4 === 2 ? 'patch' : 'body') });
  armour(k, H, [-8.9, 10.8], 10, [3.12, 3.86], { rise: 0.09, gap: 0.14 });
  armour(k, H, [-8.9, 10.8], 8, [4.1, 4.9], { rise: 0.07, paint: 'patch' });
  for (const [s, on, salt] of [[2.12, 0.5, 1], [2.24, 0.35, 5], [3.02, 0.45, 9], [1.06, 0.3, 13]]) windows(k, H, -8.4, 10.6, s, { tall: 0.035, gap: 0.19, on, salt });
  // Its flank is open for a third of its length: a gallery of machinery behind a row of posts.
  k.detail(() => { for (let z = -1.6; z < 7; z += 0.62) k.box([0.16, 0.5, 0.16], [H.at(z, 3.0, 0.1)[0], -0.05, z], { paint: 'metal', both: true, cut: 0 }); k.box([0.1, 0.36, 8.8], [H.at(2.6, 3.0, 0.02)[0] - 0.02, -0.05, 2.7], { paint: 'soot', both: true, cut: 0 }); });

  // The crescent: one swept arc through the hull, deep where it crosses, its tips far ahead and raised, so it shows from the side.
  const arc = [[1.0, 0.1, -6.4, 2.6, 1.15], [2.8, 0.3, -6.5, 1.3, 1.05], [5.0, 0.9, -7.4, -0.7, 0.92], [7.4, 1.75, -9.3, -3.7, 0.76], [9.4, 2.6, -12.0, -7.4, 0.58], [10.7, 3.2, -15.0, -11.6, 0.4], [11.2, 3.45, -17.6, -16.2, 0.16]];
  const W = k.wing(arc, { paint: (i, b) => (b > 0.8 ? 'dark' : 'body'), tip: 'accent' });
  // Ribs that lap over it, a joint at each, so it reads as built: a bright edge between them, a walk along its back.
  for (const x of [2.5, 3.9, 5.3, 6.7, 8.1, 9.3]) k.wing([x - 0.2, x + 0.2].map((q) => [q, ...arcAt(arc, q, 1.3)]), { paint: 'patch', tip: 'patch' });
  for (const [a, b] of [[2.8, 3.6], [4.2, 5.0], [5.6, 6.4], [7.0, 7.8], [8.4, 9.0]]) k.wing([a, b].map((q) => { const [y, lead, trail, th] = arcAt(arc, q, 1.12); return [q, y, lead, lead + (trail - lead) * 0.2, th * 0.55]; }), { paint: 'accent', tip: 'accent' });
  k.detail(() => {
    for (let x = 1.9, i = 0; x < 10.2; x += 0.27, i++) {
      if (hash(i, 2) > 0.3) k.box([0.12, 0.05 + 0.09 * hash(i, 4), 0.14 + 0.3 * hash(i, 5)], W(x, 0.6 + 0.12 * hash(i, 6), 1, 0.02), { paint: ['metal', 'dark', 'patch', 'body'][i % 4], both: true, cut: 0.01 });
      if (hash(i, 3) > 0.4) k.box([0.17, 0.04, 0.24 + 0.3 * hash(i, 7)], W(x, 0.3 + 0.1 * hash(i, 8), 1, 0.01), { paint: hash(i, 9) > 0.7 ? 'patch' : 'body', both: true, cut: 0.01 });
      if (hash(i, 10) > 0.35) for (const c of [0.5, 0.8]) k.box([0.07, 0.02, 0.035], W(x, c, 1, 0.03), { paint: 'vein', both: true, cut: 0 });
    }
  });
  // Struts aft from the crescent to the hull's shoulders.
  for (const [a, b] of [[[6.0, 1.2, -2.0], [2.0, 0.1, 6.4]], [[3.6, 0.5, 0.6], [2.0, 0, 4.0]]]) { k.rod(a, b, 0.15, { r1: 0.22, seg: 8, paint: 'metal', both: true }); k.rod([a[0], a[1] - 0.34, a[2]], [b[0], b[1] - 0.5, b[2]], 0.11, { r1: 0.15, seg: 8, paint: 'dark', both: true }); }
  // Lamp guns: two a side over the crescent, one a side under it.
  for (const s of [1, -1]) {
    for (const [x, c, r] of [[4.6, 0.44, 0.66], [8.7, 0.46, 0.5]]) { const p = W(x, c, 1, 0.02); lampGun(k, [s * p[0], p[1], p[2]], r, 1, { aim: [-s * 0.5, 0.35] }); }
    const p = W(6.6, 0.45, -1, 0.02);
    lampGun(k, [s * p[0], p[1], p[2]], 0.56, -1, { aim: [s * 0.5, 0.35] });
  }

  // Its island: three stepped decks along its back, a band of glass over them, its masts.
  const D1 = k.hull([[-2.4, 0.7, 0.2, 0.5, 0, 1.7], [-1.2, 1.05, 0.55, 0.5, 0, 1.7], [8.6, 1.05, 0.55, 0.5, 0, 1.7], [9.6, 0.8, 0.3, 0.5, 0, 1.7]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  const D2 = k.hull([[0.6, 0.5, 0.3, 0.3, 0, 2.5], [1.5, 0.8, 0.5, 0.3, 0, 2.5], [6.6, 0.8, 0.5, 0.3, 0, 2.5], [7.4, 0.6, 0.3, 0.3, 0, 2.5]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  const D3 = k.hull([[2.2, 0.36, 0.3, 0.3, 0, 3.25], [2.9, 0.6, 0.62, 0.3, 0, 3.25], [5.0, 0.6, 0.7, 0.3, 0, 3.25], [5.6, 0.45, 0.4, 0.3, 0, 3.25]], { section: 'belt', paint: 'body' });
  for (const [h, z0, z1, salt] of [[D1, -1, 8.6, 1], [D2, 1.6, 6.6, 4], [D3, 3, 5, 7]]) windows(k, h, z0, z1, 2.35, { tall: 0.22, gap: 0.2, on: 0.45, salt });
  k.box([1.3, 0.14, 0.9], [0, 3.72, 3.15], { paint: 'glass', nose: [0.75, 1], both: false, cut: 0.03 });
  k.box([1.5, 0.12, 1.3], [0, 3.86, 3.3], { paint: 'body', nose: [0.75, 0.8], both: false, cut: 0.03 });
  for (const [x, y, z, h] of [[0, 3.9, 4.6, 2.6], [0.5, 2.9, 6.2, 1.7], [-0.5, 2.9, 6.6, 1.3]]) { k.rod([x, y, z], [x, y + h, z + 0.24], 0.07, { r1: 0.02, paint: 'metal' }); k.box([0.7, 0.04, 0.05], [x, y + h * 0.62, z + 0.15], { paint: 'metal', both: false, cut: 0 }); }
  k.drum([0, 0], [[4.4, 0.05, 0.05, 'metal'], [4.55, 0.5, 0.5, 'body'], [4.62, 0.5, 0.5, 'dark'], [4.5, 0.05, 0.05, 'dark']], { stand: [0, 5.2], seg: 16, both: false });
  // Under it, a long keel that grows out of the hull, and at its fore end the dish that finds what comes.
  k.hull([[-3.4, 0.2, 0.5, 0.1, 0, -1.5], [-0.8, 0.62, 0.7, 1.7, 0, -1.6], [1.4, 0.7, 0.7, 2.1, 0, -1.6], [5.2, 0.66, 0.7, 1.7, 0, -1.6], [10.4, 0.3, 0.5, 0.1, 0, -1.4]], { section: 'fold', smooth: true, cuts: [4.6, 5.0], paint: (z) => (z > 4.6 && z < 5.0 ? 'accent' : 'patch') });
  k.drum([0, -3.0], [[-1.5, 0.1, 0.1, 'metal'], [-0.9, 0.14, 0.14, 'metal'], [-0.9, 0.42, 0.42, 'dark'], [-1.35, 0.82, 0.82, 'body'], [-1.4, 0.86, 0.86, 'body'], [-0.8, 0.52, 0.52, 'body'], [0.2, 0.3, 0.3, 'body'], [1.6, 0.1, 0.1, 'body']], { seg: 20, both: false });
  fittings(k, [0.2, 0.95], (x, z) => H.at(z, 0.5, 0)[1], [-12.4, -3], 22, 5);
  fittings(k, [0.2, 0.7], 2.27, [-0.8, 0.4], 6, 8);
  fittings(k, [0.2, 0.6], (x, z) => H.at(z, 0.4, 0)[1], [9.8, 12.8], 8, 11);

  // Engines: a broad stern block, five small bells across it, two above.
  k.box([4.7, 2.3, 2.0], [0, -0.1, 13.6], { paint: 'body', both: false, section: 'fold', nose: [0.82, 0.96], tail: [1, 0.9] });
  k.box([4.5, 1.7, 0.3], [0, -0.1, 14.7], { paint: 'dark', both: false });
  for (const x of [0.92, 1.8]) k.bell([x, -0.35, 15.5], 0.4, 0.4, { both: true });
  k.bell([0, -0.35, 15.5], 0.46, 0.46, { both: false });
  k.bell([0.5, 0.52, 15.35], 0.3, 0.3, { both: true });
}
/** The y, lead, trail and thickness of wing `keys` at `x`, its chord and thickness grown by `g`. */
function arcAt(keys, x, g) {
  const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex((q) => q[0] >= x) - 1)), t = (x - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const [y, a, b, th] = [1, 2, 3, 4].map((c) => keys[i][c] + (keys[i + 1][c] - keys[i][c]) * t), mid = (a + b) / 2, half = ((b - a) / 2) * (1 + (g - 1) * 0.35);
  return [y, mid - half, mid + half, th * g];
}

/** B: a long slim keel, two tall raked masts over and under it, a caged lamp burning in its prow. */
export function vigilB(k) {
  const H = k.hull([[-9.4, 0.62, 0.7, 0.8], [-7, 0.95, 1.15, 1.35], [-1, 1.25, 1.6, 1.9], [6, 1.3, 1.6, 1.9], [12, 1.1, 1.3, 1.5], [15.4, 0.9, 1.0, 1.2]], {
    section: 'fold', smooth: true, cuts: [-3.4, -2.9, 12.4, 12.8], ends: ['dark', 'dark'], paint: (z, s) => ((z > -3.4 && z < -2.9) || (z > 12.4 && z < 12.8) ? 'accent' : Math.abs(s) > 3 && Math.abs(s) < 4 ? 'patch' : 'body'),
  });
  armour(k, H, [-8.4, 12.2], 12, [2.3, 2.92], { rise: 0.09, slant: 0.12 });
  armour(k, H, [-8.4, 12.2], 10, [1.15, 1.95], { rise: 0.07, slant: -0.1, paint: (i) => (i % 4 === 1 ? 'patch' : 'body') });
  armour(k, H, [-8.4, 12.2], 11, [3.1, 3.88], { rise: 0.08 });
  armour(k, H, [-8.4, 12.2], 8, [4.1, 4.9], { rise: 0.06, paint: 'patch' });
  for (const [s, on, salt] of [[2.1, 0.5, 1], [2.22, 0.35, 4], [3.02, 0.45, 8]]) windows(k, H, -7.4, 12, s, { tall: 0.035, gap: 0.19, on, salt });
  // The lamp in its cage: six ribs from the prow that meet ahead of it.
  const at = (a, r, z) => [Math.sin(a) * r, -0.1 + Math.cos(a) * r * 1.1, z];
  round(6, (a) => {
    k.rod(at(a, 0.72, -9.0), at(a, 1.35, -11.2), 0.15, { r1: 0.13, seg: 8, paint: 'body' });
    k.rod(at(a, 1.35, -11.2), at(a, 1.15, -13.2), 0.13, { r1: 0.1, seg: 8, paint: 'body' });
    k.rod(at(a, 1.15, -13.2), at(a, 0.2, -15.6), 0.1, { r1: 0.06, seg: 8, paint: 'accent' });
  }, Math.PI / 6);
  for (const [z, r] of [[-11.2, 1.35], [-13.2, 1.15]]) k.drum([0, -0.1], [[z - 0.1, r - 0.06, (r - 0.06) * 1.1, 'metal'], [z - 0.1, r + 0.08, (r + 0.08) * 1.1, 'metal'], [z + 0.1, r + 0.08, (r + 0.08) * 1.1, 'metal'], [z + 0.1, r - 0.06, (r - 0.06) * 1.1, 'metal']], { seg: 24, both: false });
  const ball = Array.from({ length: 11 }, (_, i) => { const t = (Math.PI * i) / 10; return [-11.8 - 0.8 * Math.cos(t), 0.74 * Math.sin(t) + 0.001, 0.8 * Math.sin(t) + 0.001, i === 4 || i === 5 ? 'lamp' : 'glass']; });
  k.drum([0, -0.1], ball, { seg: 22, both: false });
  k.drum([0, -0.1], [[-11.3, 0.36, 0.36, 'metal'], [-9.2, 0.55, 0.6, 'dark']], { seg: 14, both: false });
  // Masts: tall, raked aft, stepped as they rise, a finder at the head of each.
  const mast = (up, foot, h, z) => {
    let y = foot;
    for (const [i, [half, chord, tall]] of [[0.5, 3.2, 0.42], [0.36, 2.3, 0.33], [0.22, 1.5, 0.25]].entries()) {
      const rise = h * tall, lean = rise * 0.42;
      k.fin([[0, z - chord], [rise, z - chord * 0.72 + lean], [rise, z + chord * 0.5 + lean], [0, z + chord * 0.6]], half * 2, [0, up * y, 0], up > 0 ? 0 : Math.PI, { paint: i === 1 ? 'patch' : 'body', both: false });
      k.box([half * 2.5, 0.14, chord * 1.5], [0, up * (y + rise), z + lean], { paint: i ? 'accent' : 'body', both: false, nose: [0.5, 1] });
      k.detail(() => { for (let j = 0; j < 9; j++) if (hash(j, i + up) > 0.4) k.box([half * 2.06, 0.05, 0.09], [0, up * (y + rise * 0.55), z - chord * 0.55 + lean * 0.5 + j * chord * 0.11], { paint: 'vein', both: false, cut: 0 }); });
      y += rise; z += lean;
    }
    k.box([1.5, 0.12, 0.3], [0, up * (y + 0.3), z], { paint: 'metal', both: false });
    k.rod([0, up * y, z], [0, up * (y + 1.7), z + 0.6], 0.06, { r1: 0.02, paint: 'metal' });
  };
  mast(1, 1.4, 6.4, 3.2);
  mast(-1, 1.7, 5.4, 3.8);
  // A low deckhouse at the mast's foot, the bridge ahead of it.
  const D = k.hull([[-2.6, 0.5, 0.2, 0.4, 0, 1.75], [-1.6, 0.8, 0.45, 0.4, 0, 1.75], [7.4, 0.8, 0.45, 0.4, 0, 1.75], [8.6, 0.6, 0.25, 0.4, 0, 1.75]], { section: 'belt', paint: 'body' });
  windows(k, D, -1.4, 7.4, 2.35, { tall: 0.2, gap: 0.2, on: 0.45, salt: 6 });
  k.box([1.1, 0.14, 0.7], [0, 2.3, -1.3], { paint: 'glass', both: false, nose: [0.75, 1], cut: 0.03 });
  // Lamp guns: two over the back, two under, one out on each flank.
  lampGun(k, [0, 1.55, -4.6], 0.55, 1, { aim: [0, 0.3] });
  lampGun(k, [0, 1.6, 10.4], 0.5, 1, { aim: [0.4, 0.3] });
  lampGun(k, [0, -1.85, -4.4], 0.55, -1, { aim: [0, 0.3] });
  lampGun(k, [0, -1.75, 10.2], 0.5, -1, { aim: [0.4, 0.3] });
  for (const s of [1, -1]) { k.box([1.5, 0.4, 2.4], [s * 1.7, 0, 1.4], { paint: 'patch', both: false, nose: [0.7, 0.5], tail: [0.7, 0.5] }); lampGun(k, [s * 2.0, 0.16, 1.2], 0.46, 1, { aim: [-s * 0.7, 0.2] }); }
  fittings(k, [0.2, 0.6], (x, z) => H.at(z, 0.5, 0)[1], [-8.4, -5.4], 9, 5);
  k.box([2.5, 2.5, 0.9], [0, -0.1, 15.4], { paint: 'dark', both: false });
  for (const y of [0.55, -0.75]) k.bell([0.62, y, 16.3], 0.42, 0.42, { both: true });
}

// --- The Hegemony's ------------------------------------------------------------------------------------------------

/** A: a gun with a ship built round it: a long hooped barrel, armoured cheeks that grip it, its breech open between them. */
export function bombardA(k) {
  // The barrel, its hoops, and its muzzle.
  const y0 = 0.35;
  k.drum([0, y0], [[-17.2, 0.56, 0.56, 'soot'], [-18.2, 0.68, 0.68, 'dark'], [-18.3, 0.98, 0.98, 'accent'], [-17.9, 1.14, 1.14, 'accent'], [-16.9, 1.14, 1.14, 'dark'], [-16.7, 0.84, 0.84, 'dark'], [-9.0, 1.0, 1.0, 'dark'], [-8.8, 1.12, 1.12, 'dark'], [2, 1.2, 1.2, 'dark']], { seg: 20, both: false });
  k.drum([0, y0], [[-17.2, 0.56, 0.56, 'fire', 0.1], [-17.25, 0.001, 0.001, 'fire', 0.6]], { seg: 20, both: false });
  for (const [z, r, p] of [[-15.2, 1.0, 'dark'], [-13.6, 1.05, 'accent'], [-12.0, 1.1, 'dark'], [-10.4, 1.16, 'accent']]) k.drum([0, y0], [[z - 0.34, r - 0.16, r - 0.16, p], [z - 0.26, r, r, p], [z + 0.26, r, r, p], [z + 0.34, r - 0.16, r - 0.16, p]], { seg: 20, both: false });
  round(8, (a) => k.box([0.34, 0.16, 0.7], [Math.sin(a) * 1.1, y0 + Math.cos(a) * 1.1, -17.4], { paint: 'soot', both: false, rot: [0, 0, -a], cut: 0 }), Math.PI / 8);
  // A stiffening rail over and under the barrel, tied to every hoop.
  for (const [y, h] of [[y0 + 1.5, 0.3], [y0 - 1.55, 0.42]]) { k.box([0.42, h, 8.2], [0, y, -11.9], { paint: 'patch', both: false, nose: [0.7, 0.6] }); for (const z of [-15.2, -13.6, -12.0, -10.4]) k.box([0.34, 0.5, 0.42], [0, y - Math.sign(y - y0) * 0.36, z], { paint: 'dark', both: false }); }

  // The keel hull: a broad, low belt of armour under the gun, its chin running out along the barrel.
  const K = k.hull([[-9.8, 0.8, 0.3, 0.5, 0, -1.7], [-7.6, 1.7, 0.8, 0.9, 0, -1.6], [-3, 2.9, 1.1, 1.3, 0, -1.4], [4, 3.3, 1.3, 1.5, 0, -1.3], [10, 3.0, 1.5, 1.4, 0, -1.2], [13.4, 2.4, 1.4, 1.1, 0, -1.1]], { section: 'belt', cuts: [], paint: (z, s) => (Math.abs(s) > 3 && Math.abs(s) < 4 ? 'accent' : 'body'), ends: ['patch', 'dark'] });
  armour(k, K, [-7.2, 13], 7, [3.05, 3.95], { rise: 0.12, gap: 0.16 });
  armour(k, K, [-7.2, 12.6], 6, [4.1, 4.9], { rise: 0.1, paint: 'patch' });
  windows(k, K, -5, 12, 2.7, { tall: 0.08, gap: 0.34, on: 0.42 });
  // Cheeks: two great slabs that grip the breech, stepping forward along the barrel.
  const C = k.hull([[-8.2, 0.3, 0.5, 0.6, 1.75, 0.2], [-6.9, 0.55, 1.0, 1.0, 1.95, 0.3], [-3.6, 0.8, 1.55, 1.5, 2.25, 0.4], [-3.4, 1.0, 1.95, 1.6, 2.4, 0.45], [4.2, 1.15, 2.25, 1.7, 2.6, 0.5], [5.4, 1.1, 1.9, 1.7, 2.6, 0.5], [9.4, 0.9, 1.2, 1.6, 2.4, 0.4]], { section: 'belt', both: true, paint: (z, s) => (s < 1 && s > -1 ? 'patch' : 'body') });
  for (const [z0, z1] of [[-3.0, -0.6], [-0.4, 2.0], [2.2, 4.1]]) { k.plate(C, [z0, z1], [1.1, 2.9], { rise: 0.13, both: true, slant: 0.2 }); k.plate(C, [z0, z1], [3.1, 3.95], { rise: 0.1, both: true, paint: 'patch' }); }
  k.plate(C, [-6.6, -3.9], [1.1, 2.9], { rise: 0.1, both: true, slant: 0.3 });
  k.plate(C, [-3.1, 4.0], [0.1, 0.5], { rise: 0.1, both: true, paint: 'accent' });
  windows(k, C, -2.4, 8.6, 2.93, { tall: 0.07, gap: 0.32, on: 0.5, salt: 2 });
  // Clamps from cheek to cheek over the barrel.
  for (const z of [-6.2, -3.0]) k.box([4.2, 0.5, 0.9], [0, 1.75 + (z > -4 ? 0.35 : 0), z], { paint: 'patch', both: false, nose: [0.92, 0.6], tail: [0.92, 0.6] });

  // The breech: an open pit between the cheeks, the chamber hot in it, its block and two recoil rams.
  k.channel([[-0.4, 1.0, 1.25, 1.5, 0.35, 1.7, -0.4], [4.6, 1.0, 1.25, 1.5, 0.35, 1.7, -0.4]]);
  k.drum([0, y0 + 0.25], [[-0.6, 1.05, 1.05, 'metal'], [0.4, 1.05, 1.05, 'fire', 0.45], [0.9, 0.86, 0.86, 'fire', 0.8], [2.5, 0.86, 0.86, 'fire', 0.45], [2.9, 1.05, 1.05, 'dark'], [4.2, 1.1, 1.1, 'accent'], [4.5, 0.8, 0.8, 'dark'], [4.5, 0.01, 0.01, 'dark']], { seg: 18, both: false });
  round(8, (a) => k.rod([Math.sin(a) * 1.0, y0 + 0.25 + Math.cos(a) * 1.0, 0.2], [Math.sin(a) * 1.0, y0 + 0.25 + Math.cos(a) * 1.0, 3.0], 0.1, { seg: 6, paint: 'dark' }), Math.PI / 8);
  for (const s of [1]) { k.rod([s * 1.05, 2.05, -3.0], [s * 1.05, 2.05, 3.2], 0.26, { seg: 12, paint: 'metal', both: true }); k.rod([s * 1.05, 2.05, 3.0], [s * 1.05, 2.05, 6.4], 0.4, { seg: 12, paint: 'dark', both: true }); }

  // The stern house: a stepped, sloped keep behind the breech, its bridge slit, the stacks that vent the gun.
  const S = k.hull([[5.6, 1.5, 0.9, 1.4, 0, 1.2], [6.4, 1.75, 1.6, 1.4, 0, 1.2], [10.6, 1.75, 1.8, 1.4, 0, 1.2], [13.0, 1.3, 0.9, 1.4, 0, 1.1]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  const T = k.hull([[6.6, 0.85, 0.35, 0.6, 0, 3.4], [7.4, 1.1, 0.75, 0.6, 0, 3.4], [9.6, 1.1, 0.85, 0.6, 0, 3.4], [10.6, 0.8, 0.4, 0.6, 0, 3.4]], { section: 'block', paint: 'body' });
  k.box([2.3, 0.2, 1.4], [0, 3.55, 7.35], { paint: 'glass', both: false, nose: [0.8, 1] });
  k.box([2.5, 0.16, 2.2], [0, 4.2, 8.2], { paint: 'accent', both: false, nose: [0.8, 1] });
  windows(k, S, 6.8, 11, 2.2, { tall: 0.2, gap: 0.34, on: 0.55, salt: 7 });
  for (const s of [1]) k.drum([s * 0.95, 0], [[2.6, 0.34, 0.34, 'dark'], [3.5, 0.34, 0.34, 'accent'], [3.75, 0.42, 0.42, 'accent'], [3.75, 0.3, 0.3, 'soot'], [3.2, 0.3, 0.3, 'soot'], [3.2, 0.01, 0.01, 'soot']], { stand: [0, 11.3], seg: 12, both: true });
  k.rod([0.5, 4.2, 9.6], [0.5, 6.2, 9.8], 0.06, { r1: 0.03, paint: 'metal' });
  k.box([1.4, 0.08, 0.08], [0.5, 5.4, 9.7], { paint: 'metal', both: false });

  // Its own small guns: one on each cheek's step, one on each shoulder aft, one under the chin.
  for (const s of [1, -1]) { twinGun(k, [s * 2.25, 1.7, -5.0], 0.42, 1, -s * 0.35); twinGun(k, [s * 2.55, 2.2, 7.1], 0.5, 1, -s * 0.7); }
  twinGun(k, [0, -2.45, -5.2], 0.5, -1, 0);
  fittings(k, [1.9, 3.1], (x, z) => C.at(z, 0.4, 0)[1], [-2.8, 5], 12, 3);
  fittings(k, [0.2, 1.5], (x, z) => S.at(z, 0.4, 0)[1], [10.7, 12.6], 6, 6);
  k.detail(() => { for (let z = -2.6; z < 12; z += 1.3) k.box([0.2, 1.2, 0.26], [3.42 - (z > 9 ? 0.2 : 0), -0.1, z], { paint: 'dark', both: true }); }); // the ribs between cheek and belt
  // Four square engines in a block, two and two.
  k.box([5.0, 3.6, 1.6], [0, -0.3, 13.2], { paint: 'dark', both: false, section: 'belt', tail: [0.94, 0.92] });
  for (const y of [0.75, -1.35]) k.bell([1.25, y, 15.4], 0.98, 0.78, { ring: 'square', both: true });
}

/** B: a hammerhead: a broad forked bow of two armoured horns, the gun slung short between them, a narrow waist, a heavy stern. */
export function bombardB(k) {
  const H = k.hull([[-3.5, 3.2, 1.1, 1.2], [-1, 3.0, 1.5, 1.6], [2.4, 1.7, 1.5, 1.6], [6, 1.8, 1.6, 1.7], [9, 2.9, 1.9, 1.9], [13, 2.7, 1.7, 1.7]], { section: 'belt', smooth: true, cuts: [], paint: (z, s) => (Math.abs(s) > 3 && Math.abs(s) < 4 ? 'accent' : 'body') });
  armour(k, H, [-3, 12.6], 6, [1.1, 2.9], { rise: 0.1, slant: 0.16, gap: 0.16 });
  windows(k, H, -2, 12, 2.95, { tall: 0.07, gap: 0.32, on: 0.5 });
  // The horns: heavy, curving out and then in.
  const N = k.hull([[-15.4, 0.12, 0.3, 0.35, 2.2, 0], [-14.2, 0.5, 0.62, 0.7, 2.7, 0], [-11, 0.95, 1.0, 1.05, 3.5, 0], [-7, 1.3, 1.35, 1.4, 3.8, 0], [-3.2, 1.5, 1.45, 1.55, 3.1, 0], [-0.6, 1.1, 1.2, 1.3, 2.2, 0]], { section: 'belt', smooth: true, both: true, cuts: [], paint: (z, s) => (z < -13.6 ? 'accent' : 'body') });
  for (const [z0, z1] of [[-13.2, -11.2], [-11, -8.8], [-8.6, -6.2], [-6, -3.4]]) { k.plate(N, [z0, z1], [0.7, 2.9], { rise: 0.13, lift: 0.26, both: true, slant: 0.25 }); k.plate(N, [z0, z1], [3.1, 4.8], { rise: 0.1, both: true, paint: 'patch' }); }
  windows(k, N, -11.5, -3, 2.94, { tall: 0.07, gap: 0.34, on: 0.42, salt: 5 });
  // The gun between them.
  k.drum([0, 0.1], [[-11.6, 0.7, 0.7, 'soot'], [-12, 0.86, 0.86, 'dark'], [-12.1, 1.2, 1.2, 'accent'], [-11.7, 1.36, 1.36, 'accent'], [-10.6, 1.36, 1.36, 'dark'], [-10.4, 1.08, 1.08, 'dark'], [-3, 1.25, 1.25, 'dark']], { seg: 20, both: false });
  k.drum([0, 0.1], [[-11.62, 0.7, 0.7, 'fire', 0.12], [-11.65, 0.001, 0.001, 'fire', 0.7]], { seg: 20, both: false });
  for (const z of [-9.4, -7.6, -5.8]) { k.drum([0, 0.1], [[z - 0.4, 1.1, 1.1, 'metal'], [z - 0.3, 1.38, 1.38, 'metal'], [z + 0.3, 1.38, 1.38, 'metal'], [z + 0.4, 1.1, 1.1, 'metal']], { seg: 18, both: false }); k.box([2.0, 0.6, 0.8], [2.1, 0.1, z], { paint: 'dark', both: true }); }
  k.box([2.2, 0.5, 3.4], [0, 1.75, -1.6], { paint: 'patch', both: false, nose: [0.8, 0.5] });
  k.drum([0, 0], [[1.4, 0.9, 0.9, 'dark'], [2.25, 0.9, 0.9, 'accent'], [2.3, 0.7, 0.7, 'fire', 0.5], [2.05, 0.66, 0.66, 'fire', 0.9], [2.05, 0.01, 0.01, 'fire', 0.9]], { stand: [0, -1.0], seg: 16, both: false });
  // The stern keep.
  const T = k.hull([[7.2, 1.3, 0.6, 0.8, 0, 2.3], [8.2, 1.6, 1.3, 0.8, 0, 2.3], [11, 1.6, 1.4, 0.8, 0, 2.3], [12.4, 1.1, 0.6, 0.8, 0, 2.3]], { section: 'belt', paint: 'body' });
  k.box([2.2, 0.22, 1.5], [0, 3.8, 9.1], { paint: 'glass', both: false, nose: [0.8, 1] });
  k.box([2.5, 0.2, 2.2], [0, 4.05, 9.6], { paint: 'accent', both: false, nose: [0.75, 1] });
  windows(k, T, 8.2, 11.4, 2.2, { tall: 0.2, gap: 0.32, on: 0.55 });
  for (const s of [1, -1]) { twinGun(k, [s * 3.8, 1.4, -8.2], 0.5, 1, -s * 0.3); twinGun(k, [s * 2.3, 1.95, 7.0], 0.5, 1, -s * 0.7); }
  fittings(k, [0.3, 1.2], (x, z) => H.at(z, 0.4, 0)[1], [2.6, 6.6], 9, 4);
  k.box([5.2, 3.4, 1.4], [0, 0, 13], { paint: 'dark', both: false, section: 'belt' });
  k.bell([1.35, 0, 15.2], 1.1, 1.2, { ring: 'square', both: true });
}
