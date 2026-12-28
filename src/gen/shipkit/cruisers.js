// The cruisers, drawn (docs/superpowers/specs/2026-12-24-cruisers-design.md): each `draw(k)` puts one into a kit (kit.js)
// at UNIT world units to one of the kit's, its guns and lamps where its plan stands them (gen/cruiserplan.js). What moves
// is a part named as the plan names it, so that it can turn, or come off when it is broken. `load(0, 0)`: the decks and
// frames inside, drawn only once the hull is torn open (render/cruiser.js).
import * as THREE from 'three';
import { BOMBARD, CRESCENT, UNIT, VIGIL, VIGIL_LENSED } from '../cruiserplan.js';

const TAU = Math.PI * 2, RAM = 1.42; // how far out the Bombard's rams lie
/** A fixed scatter in [0, 1). */
const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
const units = (p) => p.map((v) => v / UNIT);
const round = (n, f, turn = 0) => { for (let i = 0; i < n; i++) f(turn + (i / n) * TAU, i); };

/** Windows on hull `h` from `z0` to `z1` along station `s` of both flanks, `on` of them lit. */
function windows(k, h, z0, z1, s, { tall = 0.1, gap = 0.3, on = 0.6, salt = 0 } = {}) {
  k.detail(() => {
    const p = [];
    for (const side of [1, -1]) for (let z = z0, i = 0; z < z1; z += gap, i++) {
      if (hash(i, salt + side * 0.3 + s) > on) continue;
      const q = [[z, s], [z + gap * 0.55, s], [z + gap * 0.55, s + tall], [z, s + tall]].map(([a, b]) => h.at(a, side * b, 0.03));
      const [a, b, c, d] = side > 0 ? q : [q[1], q[0], q[3], q[2]];
      p.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
    k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)), 'vein');
  });
}

/** A plain brick, square-edged and open underneath, for what is too small for the kit's cut corners to show: a quarter of the triangles of a box. */
export function brick(k, [w, h, l], [x, y, z], paint, both = false) {
  const g = new THREE.BoxGeometry(w, h, l).toNonIndexed(), p = Array.from(g.attributes.position.array); // six points a face: +x, -x, +y, -y, +z, -z
  p.splice(3 * 18, 18);
  for (const side of both ? [1, -1] : [1]) k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).translate(side * x, y, z), paint);
}

/** Rows of armour on `h`: from `z0` to `z1`, `n` along it, over stations `s0` to `s1` of both flanks. */
function armour(k, h, [z0, z1], n, stations, { gap = 0.1, paint = 'body', ...o } = {}) {
  const long = (z1 - z0) / n;
  for (let i = 0; i < n; i++) k.plate(h, [z0 + i * long + gap / 2, z0 + (i + 1) * long - gap / 2], stations, { rise: 0.07, both: true, paint: typeof paint === 'function' ? paint(i) : paint, ...o });
}

/** Hatches, lockers and vents scattered on a deck at height `y(x, z)`, both sides of the middle: `n` over the spans of x and z. */
function fittings(k, [x0, x1], y, [z0, z1], n, salt) {
  k.detail(() => {
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * hash(i, salt), z = z0 + (z1 - z0) * ((i + hash(i, salt + 1)) / n), w = 0.12 + 0.26 * hash(i, salt + 2);
      brick(k, [w, 0.06 + 0.14 * hash(i, salt + 3), w * (0.6 + 1.6 * hash(i, salt + 4))], [x, y(x, z), z], ['body', 'patch', 'dark', 'metal'][i % 4], x1 > 0.4);
    }
  });
}

/**
 * A twin gun at `mount`, set into the casemate the hull carries there: an armoured rim in the side's colour, and the
 * house turning in the well inside it, its foot under the rim. `n` its number among the ship's guns
 * (its state in `guns`); `square`: the Hegemony's, a slab with heavier barrels.
 */
export function twinGun(k, mount, n, { square = false } = {}) {
  const dir = mount.up[1], mine = (s) => s.guns[n];
  k.place(units(mount.pos), mount.size / UNIT, () => {
    k.drum([0, 0], [[-0.12, 1.42, 1.42, 'patch'], [0.16, 1.3, 1.3, 'accent'], [0.24, 1.24, 1.24, 'accent'], [0.24, 1.12, 1.12, 'dark'], [0.01, 1.06, 1.06, 'soot'], [0.01, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 18, both: false });
    k.move([0, 0, 0], (s) => ({ turn: [0, dir * mine(s).yaw, 0] }), () => {
      const house = square
        ? k.hull([[-1.06, 0.66, 0.16, 0.3], [-0.6, 0.94, 0.52, 0.3], [0.62, 0.96, 0.6, 0.3], [0.98, 0.74, 0.46, 0.3]], { section: 'block', paint: 'body' })
        : k.hull([[-1.12, 0.5, 0.1, 0.3], [-0.62, 0.86, 0.42, 0.3], [0.4, 0.94, 0.54, 0.3], [1.0, 0.56, 0.3, 0.3]], { section: 'belt', paint: 'body' });
      k.plate(house, square ? [0.0, 0.3] : [-0.1, 0.2], [-1.9, 1.9], { rise: 0.03, paint: 'accent' });
      k.detail(() => {
        brick(k, [0.3, 0.12, 0.34], [-0.4, square ? 0.62 : 0.52, 0.42], 'dark');
        brick(k, [0.12, 0.2, 0.3], [0.92, 0.26, 0.3], 'dark', true);
        brick(k, [0.62, 0.05, 0.05], [0.0, square ? 0.68 : 0.6, 0.1], 'metal');
      });
      brick(k, [0.36, 0.34, 0.3], [0.34, 0.14, -0.86], 'soot', true); // the slots its barrels rise in
      k.move([0, 0.12, -0.5], (s) => ({ turn: [dir * mine(s).pitch, 0, 0], slide: [0, 0, 0.35 * mine(s).kick] }), () => {
        const r = square ? 0.17 : 0.13;
        for (const x of [-0.34, 0.34]) {
          k.rod([x, 0.12, -0.7], [x, 0.12, -1.5], r * 1.35, { seg: 8, paint: square ? 'accent' : 'dark' });
          k.rod([x, 0.12, -1.45], [x, 0.12, -2.9], r, { r1: r * 0.8, seg: 8, paint: 'metal' });
          k.rod([x, 0.12, -2.72], [x, 0.12, -3.05], r * 1.25, { seg: 8, paint: 'dark' });
        }
      }, { far: true, name: `${mount.name} barrels` });
    }, { far: true, name: mount.name });
  }, dir);
}

/** A picket's lamp gun at `mount`, an eye set into the plate: an apron, a lit rim, and a ball that rolls in its socket behind a hooded lens. `n` its number among the ship's lamps. */
function lampGun(k, mount, n) {
  const dir = mount.up[1], mine = (s) => s.lamps[n];
  k.place(units(mount.pos), mount.size / UNIT, () => {
    k.drum([0, 0], [[-0.55, 1.95, 1.95, 'body'], [-0.2, 1.78, 1.78, 'body'], [0.12, 1.42, 1.42, 'accent'], [0.24, 1.34, 1.34, 'body'], [0.24, 1.2, 1.2, 'lamp'], [0.18, 1.16, 1.16, 'dark'], [-0.4, 1.05, 1.05, 'soot'], [-0.4, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 14, both: false });
    k.move([0, 0.2, 0], (s) => ({ turn: [0, dir * mine(s).yaw, 0] }), () => {
      // The yoke: two cheeks that carry the ball.
      for (const s of [1, -1]) k.box([0.2, 0.72, 0.95], [s * 0.95, 0.3, 0.05], { paint: 'patch', both: false, nose: [1, 0.55], tail: [1, 0.6], cut: 0.05 });
      k.move([0, 0.34, 0], (s) => ({ turn: [dir * mine(s).pitch, 0, 0] }), () => {
        const ball = Array.from({ length: 8 }, (_, i) => { const t = (Math.PI * i) / 7, r = 0.86 * Math.sin(t) + 0.001; return [-0.86 * Math.cos(t), r, r, i === 4 ? 'accent' : 'metal']; });
        k.drum([0, 0.34], ball, { seg: 12, both: false });
        k.drum([0, 0.34], [[-1.0, 0.44, 0.44, 'lamp'], [-1.32, 0.5, 0.5, 'body'], [-1.4, 0.56, 0.56, 'body'], [-1.34, 0.64, 0.64, 'body'], [-0.55, 0.68, 0.68, 'dark']], { seg: 12, both: false });
        k.drum([0, 0.34], [[-1.0, 0.001, 0.001, 'lamp'], [-1.0, 0.44, 0.44, 'lamp']].reverse(), { seg: 12, both: false });
        k.detail(() => { for (const a of [0, Math.PI / 2]) k.box([0.9, 0.05, 0.07], [0, 0.34, -1.12], { paint: 'dark', both: false, cut: 0, rot: [0, 0, a + Math.PI / 4] }); });
      }, { far: true, name: `${mount.name} eye` });
    }, { far: true, name: mount.name });
  }, dir);
}

/** What the ship is built of, bare where it breaks at `z`: decks across the hull and frames round it, `h` its hull, `decks` the heights of its floors, out to `w` either side. */
function torn(k, h, z, { decks, w, top, foot }) {
  k.load(0, 0, () => k.detail(() => {
    for (const [i, y] of decks.entries()) for (let j = 0; j < 5; j++) { // floors, each plank torn off at its own length
      const x = -w + ((j + 0.5) * 2 * w) / 5, long = 1.5 + 1.3 * hash(i * 7 + j, z);
      brick(k, [(2 * w) / 5 - 0.04, 0.07, long], [x * (1 - 0.18 * Math.abs(i - 1)), y, z + (hash(j, i + z) - 0.5) * 0.7], j % 2 ? 'dark' : 'metal');
    }
    for (const x of [-0.62, 0.05, 0.6]) for (const y of [0.55, -0.5]) k.rod([x * w, y * (y > 0 ? top : foot), z - 1.5 - hash(x, y)], [x * w * 1.04, y * (y > 0 ? top : foot), z + 1.4 + hash(y, x)], 0.07, { seg: 5, paint: 'metal' });
    for (const d of [-0.95, 0, 0.95]) { // frames, a ring of ribs under the plate
      const n = h.n * 2, at = Array.from({ length: n }, (_, i) => h.at(z + d, i <= h.n ? i : i - n, -0.16));
      at.forEach((p, i) => k.rod(p, at[(i + 1) % n], 0.07, { seg: 3, paint: d ? 'dark' : 'metal' }));
    }
  }));
}

/** The y, lead, trail and thickness of a wing's `keys` at `x`, its chord and thickness grown by `g`. */
function arcAt(keys, x, g) {
  const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex((q) => q[0] >= x) - 1)), t = (x - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const [y, a, b, th] = [1, 2, 3, 4].map((c) => keys[i][c] + (keys[i + 1][c] - keys[i][c]) * t), mid = (a + b) / 2, half = ((b - a) / 2) * (1 + (g - 1) * 0.35);
  return [y, mid - half, mid + half, th * g];
}

/** The Vigil: a tall ivory hull that carries a great crescent across its foreparts, tips swept ahead and up, a lamp gun at its joints, a stepped bridge on its back. */
function vigil(k) {
  const H = k.hull([[-18.0, 0.05, 0.04, 0.12, 0, -0.55], [-15.8, 0.34, 0.5, 0.75, 0, -0.35], [-13.0, 0.74, 1.05, 1.45, 0, -0.1], [-9, 1.3, 1.35, 1.7, 0, 0], [-3, 1.85, 1.5, 1.75, 0, 0], [4, 2.05, 1.6, 1.8, 0, 0], [10, 1.95, 1.5, 1.65, 0, 0], [13.2, 1.7, 1.25, 1.4, 0, 0]], {
    section: 'fold', smooth: true, steps: 3, cuts: [-15.7, -10.1, -9.7, 9.7, 10.1], ends: ['accent', 'dark'],
    paint: (z, s) => (z < -15.7 || (z > -10.1 && z < -9.7) || (z > 9.7 && z < 10.1) ? 'accent' : Math.abs(s) > 3 && Math.abs(s) < 4 ? 'patch' : 'body'),
  });
  armour(k, H, [-14.4, -10.2], 3, [1.15, 2.9], { slant: 0.2 });
  armour(k, H, [-14.4, -10.2], 3, [3.1, 4.8], { slant: -0.2 });
  armour(k, H, [-9.6, 9.6], 10, [2.35, 2.93], { rise: 0.1, gap: 0.14, slant: 0.1 });
  armour(k, H, [-9.6, 9.6], 8, [1.2, 1.9], { gap: 0.14, slant: -0.1, paint: (i) => (i % 4 === 2 ? 'patch' : 'body') });
  armour(k, H, [-9.6, 9.6], 9, [3.12, 3.86], { rise: 0.09, gap: 0.14 });
  armour(k, H, [-9.6, 9.6], 7, [4.1, 4.9], { paint: 'patch' });
  for (const [s, on, salt] of [[2.12, 0.45, 1], [3.02, 0.4, 9]]) windows(k, H, -8.4, 9.4, s, { tall: 0.035, gap: 0.24, on, salt });
  // Its flank is open for a third of its length: a gallery of machinery behind a row of posts.
  k.detail(() => { for (let z = -1.2; z < 7; z += 0.82) brick(k, [0.16, 0.5, 0.2], [H.at(z, 3.0, 0.1)[0], -0.05, z], 'metal', true); });
  k.box([0.1, 0.36, 8.4], [H.at(2.6, 3.0, 0.02)[0] - 0.02, -0.05, 2.7], { paint: 'soot', both: true, cut: 0 });

  // The crescent: one swept arc through the hull, deep where it crosses, its tips far ahead and raised, so it shows from the side.
  const arc = CRESCENT.map(units);
  const W = k.wing(arc, { paint: (i, b) => (b > 0.8 ? 'dark' : 'body'), tip: 'accent' });
  // Ribs that lap over it, so it reads as built, and a bright edge between them.
  for (const x of [2.5, 3.6, 5.6, 7.6, 9.7]) k.wing([x - 0.2, x + 0.2].map((q) => [q, ...arcAt(arc, q, 1.3)]), { paint: 'patch', tip: 'patch' });
  for (const [a, b] of [[2.8, 3.3], [3.9, 5.3], [5.9, 7.3], [7.9, 9.4]]) k.wing([a, b].map((q) => { const [y, lead, trail, th] = arcAt(arc, q, 1.12); return [q, y, lead, lead + (trail - lead) * 0.17, th * 0.55]; }), { paint: 'accent', tip: 'accent' });
  k.detail(() => {
    for (let x = 2.0, i = 0; x < 10.2; x += 0.42, i++) {
      if (hash(i, 2) > 0.25) brick(k, [0.14, 0.06 + 0.09 * hash(i, 4), 0.16 + 0.3 * hash(i, 5)], W(x, 0.68 + 0.1 * hash(i, 6), 1, 0.02), ['metal', 'dark', 'patch'][i % 3], true);
      if (hash(i, 10) > 0.35) brick(k, [0.08, 0.02, 0.05], W(x, 0.8, 1, 0.03), 'vein', true);
    }
  });
  // Struts aft from the crescent to the hull's shoulders, each into a shoe at its end.
  for (const [a, b] of [[[6.0, 1.15, -2.4], [1.95, 0.15, 6.0]], [[3.7, 0.55, 0.2], [2.0, 0.05, 3.6]]]) {
    k.rod(a, b, 0.16, { r1: 0.24, seg: 6, paint: 'dark', both: true });
    k.box([0.36, 0.5, 1.1], b, { paint: 'patch', both: true, nose: [0.7, 0.7], cut: 0.08 });
    k.box([0.5, 0.42, 1.0], [a[0], a[1], a[2] - 0.2], { paint: 'patch', both: true, tail: [0.6, 0.6], cut: 0.08 });
  }
  const lamps = VIGIL.mounts.filter((m) => m.kind === 'lamp'), guns = VIGIL.mounts.filter((m) => m.kind === 'twin');
  lamps.forEach((m, n) => lampGun(k, m, n));
  guns.forEach((m, n) => twinGun(k, m, n));

  // Its island: three stepped decks along its back, a band of glass over them, its masts.
  const deck = (keys) => k.hull(keys, { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  // It runs on ahead and astern as a low casemate, and under the hull as another at either end of the keel: the four guns stand in these.
  const low = (keys, up) => k.hull(keys.map(([z, w, y, h]) => [z, w, up > 0 ? h : 0.5, up > 0 ? 0.5 : h, 0, y]), { section: 'block', paint: (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 4 ? 'patch' : 'body'), ends: ['body', 'body'] });
  low([[-10.0, 0.42, 1.12, 0.02], [-9.1, 0.86, 1.3, 0.2], [-6.9, 0.98, 1.38, 0.24], [-3.2, 0.98, 1.5, 0.3], [-1.6, 0.8, 1.55, 0.3]], 1);
  low([[8.2, 0.8, 1.6, 0.2], [10.2, 0.96, 1.42, 0.24], [12.2, 0.94, 1.34, 0.28], [13.2, 0.7, 1.25, 0.1]], 1);
  low([[-9.6, 0.4, -1.5, 0.02], [-8.7, 0.86, -1.66, 0.2], [-6.2, 0.96, -1.7, 0.26], [-2.6, 0.7, -1.72, 0.3]], -1);
  low([[8.4, 0.5, -1.6, 0.2], [10.2, 0.92, -1.58, 0.22], [12.4, 0.9, -1.46, 0.26], [13.2, 0.7, -1.4, 0.1]], -1);
  const D1 = deck([[-3.4, 0.5, 0.1, 0.5, 0, 1.55], [-1.4, 1.05, 0.55, 0.5, 0, 1.7], [7.8, 1.05, 0.55, 0.5, 0, 1.7], [9.2, 0.7, 0.15, 0.5, 0, 1.6]]);
  const D2 = deck([[0.4, 0.5, 0.3, 0.3, 0, 2.5], [1.5, 0.8, 0.5, 0.3, 0, 2.5], [6.4, 0.8, 0.5, 0.3, 0, 2.5], [7.4, 0.55, 0.25, 0.3, 0, 2.5]]);
  const D3 = deck([[2.2, 0.36, 0.3, 0.3, 0, 3.25], [2.9, 0.6, 0.62, 0.3, 0, 3.25], [5.0, 0.6, 0.7, 0.3, 0, 3.25], [5.6, 0.45, 0.4, 0.3, 0, 3.25]]);
  for (const [h, z0, z1, salt] of [[D1, -1, 7.8, 1], [D2, 1.6, 6.3, 4], [D3, 3, 5, 7]]) windows(k, h, z0, z1, 2.35, { tall: 0.22, gap: 0.24, on: 0.45, salt });
  k.box([1.3, 0.14, 0.9], [0, 3.72, 3.15], { paint: 'glass', nose: [0.75, 1], both: false, cut: 0.03 });
  k.box([1.5, 0.12, 1.3], [0, 3.86, 3.3], { paint: 'body', nose: [0.75, 0.8], both: false, cut: 0.03 });
  k.detail(() => {
    for (const [x, y, z, h] of [[0, 3.9, 4.6, 2.6], [0.5, 2.9, 6.0, 1.7], [-0.5, 2.9, 6.3, 1.3]]) { k.rod([x, y, z], [x, y + h, z + 0.24], 0.07, { r1: 0.02, seg: 5, paint: 'metal' }); k.box([0.7, 0.04, 0.05], [x, y + h * 0.62, z + 0.15], { paint: 'metal', both: false, cut: 0 }); }
    k.drum([0, 0], [[4.4, 0.05, 0.05, 'metal'], [4.55, 0.5, 0.5, 'body'], [4.62, 0.5, 0.5, 'dark'], [4.5, 0.05, 0.05, 'dark']], { stand: [0, 5.2], seg: 14, both: false });
  });
  // Under it, a long keel that grows out of the hull, and at its fore end the dish that finds what comes.
  k.hull([[-3.4, 0.2, 0.5, 0.1, 0, -1.5], [-0.8, 0.62, 0.7, 1.7, 0, -1.6], [1.4, 0.7, 0.7, 2.1, 0, -1.6], [5.2, 0.66, 0.7, 1.7, 0, -1.6], [9.4, 0.3, 0.5, 0.1, 0, -1.4]], { section: 'fold', smooth: true, steps: 3, cuts: [4.6, 5.0], paint: (z) => (z > 4.6 && z < 5.0 ? 'accent' : 'patch') });
  k.drum([0, -3.0], [[-1.5, 0.1, 0.1, 'metal'], [-0.9, 0.14, 0.14, 'metal'], [-0.9, 0.42, 0.42, 'dark'], [-1.35, 0.82, 0.82, 'body'], [-1.4, 0.86, 0.86, 'body'], [-0.8, 0.52, 0.52, 'body'], [0.2, 0.3, 0.3, 'body'], [1.6, 0.1, 0.1, 'body']], { seg: 18, both: false });
  fittings(k, [0.15, 0.7], () => 1.72, [-6.0, -3.2], 7, 15);
  k.detail(() => { for (let i = 0; i < 5; i++) k.plate(H, [-13.2 + i * 0.5, -12.95 + i * 0.5], [-0.8, 0.8], { rise: 0.05, paint: 'dark' }); }); // louvres on its foredeck

  // Engines: a broad stern block, five small bells across it, two above.
  k.box([4.5, 2.3, 2.0], [0, -0.1, 13.6], { paint: 'body', both: false, section: 'fold', nose: [0.82, 0.96], tail: [1, 0.9] });
  k.box([4.3, 1.9, 0.3], [0, -0.1, 14.6], { paint: 'dark', both: false });
  // They stand in a bay, its lip running out past them.
  k.box([3.5, 0.24, 1.5], [0, 0.88, 14.75], { paint: 'body', both: false, tail: [0.92, 0.6], drop: [0, -0.08], cut: 0.05 });
  k.box([3.3, 0.24, 1.4], [0, -1.04, 14.7], { paint: 'body', both: false, tail: [0.92, 0.6], drop: [0, 0.08], cut: 0.05 });
  k.box([0.3, 1.5, 1.5], [2.02, -0.1, 14.75], { paint: 'patch', both: true, tail: [0.6, 0.74], cut: 0.06 });
  k.box([0.32, 1.3, 0.2], [2.03, -0.1, 14.9], { paint: 'accent', both: true, cut: 0 });
  for (const x of [0.92, 1.8]) k.bell([x, -0.42, 15.3], 0.4, 0.4, { both: true, seg: 11 });
  k.bell([0, -0.42, 15.35], 0.46, 0.46, { both: false, seg: 12 });
  k.bell([0.48, 0.42, 15.2], 0.3, 0.3, { both: true, seg: 9 });

  const [fore, aft] = units(VIGIL.breaks);
  torn(k, H, fore, { decks: [0.7, 0, -0.8], w: 1.4, top: 1.4, foot: 1.6 });
  torn(k, H, aft, { decks: [0.8, 0, -0.9], w: 1.5, top: 1.4, foot: 1.6 });
}

/** The Bombard: a gun with a ship built round it. A long hooped barrel, armoured cheeks that grip it, its breech open between them, a keep behind. */
function bombard(k) {
  const y0 = 0.35, back = (s) => ({ slide: [0, 0, 1.5 * s.recoil] });
  // The barrel: it runs back in its cradle as it fires.
  k.move([0, y0, -8], back, () => {
    k.drum([0, y0], [[-17.0, 0.6, 0.6, 'soot'], [-18.2, 0.7, 0.7, 'dark'], [-18.3, 0.98, 0.98, 'accent'], [-17.9, 1.14, 1.14, 'accent'], [-16.9, 1.14, 1.14, 'dark'], [-16.7, 0.84, 0.84, 'dark'], [-9.0, 1.0, 1.0, 'dark'], [-8.8, 1.12, 1.12, 'dark'], [-0.5, 1.2, 1.2, 'dark']], { seg: 22, both: false });
    k.drum([0, y0], [[-17.0, 0.6, 0.6, 'heat', 0.1], [-17.05, 0.001, 0.001, 'heat', 0.7]], { seg: 22, both: false });
    for (const [z, r, p] of [[-15.2, 1.0, 'dark'], [-13.6, 1.05, 'accent'], [-12.0, 1.1, 'dark'], [-10.4, 1.16, 'accent']]) k.drum([0, y0], [[z - 0.34, r - 0.16, r - 0.16, p], [z - 0.26, r, r, p], [z + 0.26, r, r, p], [z + 0.34, r - 0.16, r - 0.16, p]], { seg: 22, both: false });
    round(8, (a) => k.box([0.34, 0.16, 0.7], [Math.sin(a) * 1.1, y0 + Math.cos(a) * 1.1, -17.4], { paint: 'soot', both: false, rot: [0, 0, -a], cut: 0 }), Math.PI / 8);
  }, { far: true, name: 'barrel' });
  // The slides it runs in, over and under it, a shoe at each hoop.
  for (const [y, h] of [[y0 + 1.5, 0.3], [y0 - 1.55, 0.42]]) { k.box([0.42, h, 8.2], [0, y, -11.9], { paint: 'patch', both: false, nose: [0.7, 0.6] }); for (const z of [-15.2, -13.6, -12.0, -10.4]) k.box([0.34, 0.5, 0.42], [0, y - Math.sign(y - y0) * 0.3, z], { paint: 'dark', both: false, cut: 0.05 }); }

  // The keel hull: a broad, low belt of armour under the gun, its chin running out along the barrel.
  const K = k.hull([[-9.8, 0.8, 0.3, 0.5, 0, -1.7], [-7.6, 1.7, 0.8, 0.9, 0, -1.6], [-3, 2.9, 1.1, 1.3, 0, -1.4], [4, 3.3, 1.3, 1.5, 0, -1.3], [10, 3.0, 1.5, 1.4, 0, -1.2], [13.4, 2.4, 1.4, 1.1, 0, -1.1]], { section: 'belt', paint: (z, s) => (Math.abs(s) > 3 && Math.abs(s) < 4 ? 'accent' : 'body'), ends: ['patch', 'dark'] });
  armour(k, K, [-7.2, 13], 7, [3.05, 3.95], { rise: 0.12, gap: 0.16 });
  armour(k, K, [-7.2, 12.6], 6, [4.1, 4.9], { rise: 0.1, paint: 'patch' });
  windows(k, K, -5, 12, 2.7, { tall: 0.08, gap: 0.34, on: 0.42 });
  // Cheeks: two great slabs that grip the breech, stepping forward along the barrel.
  const C = k.hull([[-8.2, 0.3, 0.5, 0.6, 1.75, 0.2], [-6.9, 0.55, 1.0, 1.0, 1.95, 0.3], [-3.6, 0.8, 1.25, 1.5, 2.25, 0.4], [-3.4, 1.0, 1.95, 1.6, 2.4, 0.45], [4.2, 1.15, 2.25, 1.7, 2.6, 0.5], [5.4, 1.1, 1.7, 1.7, 2.6, 0.5], [9.4, 0.9, 1.2, 1.6, 2.4, 0.4]], { section: 'belt', both: true, paint: (z, s) => (s < 1 && s > -1 ? 'patch' : 'body') });
  for (const [z0, z1] of [[-3.0, -0.6], [-0.4, 2.0], [2.2, 4.1]]) { k.plate(C, [z0, z1], [1.1, 2.9], { rise: 0.13, both: true, slant: 0.2 }); k.plate(C, [z0, z1], [3.1, 3.95], { rise: 0.1, both: true, paint: 'patch' }); }
  k.plate(C, [-6.6, -3.9], [1.3, 2.9], { rise: 0.1, both: true, slant: 0.3 });
  k.plate(C, [5.6, 9.0], [1.3, 2.9], { rise: 0.1, both: true, slant: -0.2 });
  k.plate(C, [-3.1, 4.0], [0.1, 0.5], { rise: 0.1, both: true, paint: 'accent' });
  windows(k, C, -2.4, 8.6, 2.93, { tall: 0.07, gap: 0.32, on: 0.5, salt: 2 });
  // Clamps from cheek to cheek over the barrel.
  for (const z of [-6.2, -3.0]) k.box([4.2, 0.5, 0.9], [0, 1.75 + (z > -4 ? 0.35 : 0), z], { paint: 'patch', both: false, nose: [0.92, 0.6], tail: [0.92, 0.6] });

  // The breech: an open pit between the cheeks, the chamber hot in it, and its block, which draws back as the gun loads.
  k.channel([[-0.4, 1.0, 1.25, 1.5, 0.35, 1.7, -0.4], [4.6, 1.0, 1.25, 1.5, 0.35, 1.7, -0.4]]);
  k.drum([0, y0 + 0.25], [[-0.6, 1.05, 1.05, 'metal'], [0.4, 1.05, 1.05, 'heat', 0.5], [0.9, 0.86, 0.86, 'heat', 1], [3.1, 0.86, 0.86, 'heat', 0.7], [3.9, 0.8, 0.8, 'dark'], [3.9, 0.01, 0.01, 'dark']], { seg: 18, both: false });
  k.move([0, y0 + 0.25, 3], (s) => ({ slide: [0, 0, 0.9 * s.charge] }), () => k.drum([0, y0 + 0.25], [[2.2, 0.88, 0.88, 'dark'], [2.2, 1.06, 1.06, 'metal'], [2.6, 1.06, 1.06, 'dark'], [3.4, 1.1, 1.1, 'accent'], [3.9, 0.8, 0.8, 'dark'], [3.9, 0.01, 0.01, 'dark']], { seg: 18, both: false }), { far: true, name: 'breech' });
  round(8, (a) => k.rod([Math.sin(a) * 1.0, y0 + 0.25 + Math.cos(a) * 1.0, 0.2], [Math.sin(a) * 1.0, y0 + 0.25 + Math.cos(a) * 1.0, 3.0], 0.1, { seg: 6, paint: 'dark' }), Math.PI / 8);
  // The recoil rams: a rod from the barrel's yoke into a cylinder over each cheek, in a cradle.
  k.move([RAM, 2.3, 3.4], () => ({}), () => {
    k.rod([RAM, 2.3, 2.6], [RAM, 2.3, 6.4], 0.4, { seg: 12, paint: 'body', both: true });
    for (const z of [2.7, 4.5, 6.2]) k.rod([RAM, 2.3, z - 0.16], [RAM, 2.3, z + 0.16], 0.48, { seg: 12, paint: 'accent', both: true });
    k.move([RAM, 2.3, 0], back, () => k.rod([RAM, 2.3, -3.0], [RAM, 2.3, 3.0], 0.22, { seg: 10, paint: 'metal', both: true }), { far: true });
  }, { far: true, name: 'ram' });
  for (const z of [3.5, 5.4]) k.box([0.9, 0.7, 0.5], [RAM + 0.05, 1.85, z], { paint: 'dark', both: true, cut: 0.06 });

  // The stern house: a stepped, sloped keep behind the breech, its bridge slit, the stacks that vent the gun.
  const S = k.hull([[5.6, 1.5, 0.9, 1.4, 0, 1.2], [6.6, 1.7, 1.6, 1.4, 0, 1.2], [10.6, 1.7, 1.8, 1.4, 0, 1.2], [13.0, 1.3, 0.9, 1.4, 0, 1.1]], { section: 'belt', paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body') });
  k.hull([[6.6, 0.85, 0.35, 0.6, 0, 3.4], [7.4, 1.1, 0.75, 0.6, 0, 3.4], [9.6, 1.1, 0.85, 0.6, 0, 3.4], [10.6, 0.8, 0.4, 0.6, 0, 3.4]], { section: 'block', paint: 'body' });
  k.box([2.3, 0.2, 1.4], [0, 3.55, 7.35], { paint: 'glass', both: false, nose: [0.8, 1] });
  k.box([2.5, 0.16, 2.2], [0, 4.2, 8.2], { paint: 'accent', both: false, nose: [0.8, 1] });
  windows(k, S, 6.8, 11, 2.2, { tall: 0.12, gap: 0.3, on: 0.6, salt: 7 });
  k.drum([0.95, 0], [[2.6, 0.34, 0.34, 'dark'], [3.5, 0.34, 0.34, 'accent'], [3.75, 0.42, 0.42, 'accent'], [3.75, 0.3, 0.3, 'soot'], [3.2, 0.3, 0.3, 'soot'], [3.2, 0.01, 0.01, 'soot']], { stand: [0, 11.3], seg: 12, both: true });
  k.detail(() => { k.rod([0.5, 4.2, 9.6], [0.5, 6.2, 9.8], 0.06, { r1: 0.03, paint: 'metal' }); k.box([1.4, 0.08, 0.08], [0.5, 5.4, 9.7], { paint: 'metal', both: false, cut: 0 }); });

  // The casemates its four guns stand in: a sponson out of each cheek's step, and one on each shoulder of the keep.
  k.hull([[-7.4, 0.3, 0.1, 0.5, 2.15, 1.2], [-6.5, 1.14, 0.5, 1.5, 2.33, 1.2], [-3.9, 1.16, 0.54, 1.8, 2.33, 1.2], [-3.2, 0.9, 0.5, 1.8, 2.35, 1.2]], { section: 'block', both: true, paint: (z, s) => (s < 1 && s > -1 ? 'patch' : 'body') });
  k.hull([[5.0, 0.8, 0.5, 1.4, 2.45, 1.7], [5.9, 1.14, 0.55, 1.8, 2.45, 1.7], [8.4, 1.12, 0.55, 1.9, 2.42, 1.7], [9.9, 0.5, 0.1, 1.4, 2.2, 1.7]], { section: 'block', both: true, paint: (z, s) => (s < 1 && s > -1 ? 'patch' : 'body') });
  BOMBARD.mounts.forEach((m, n) => twinGun(k, m, n, { square: true }));
  fittings(k, [1.9, 3.1], (x, z) => C.at(z, 0.4, 0)[1], [-2.8, 4], 10, 3);
  fittings(k, [0.2, 1.4], (x, z) => S.at(z, 0.4, 0)[1], [10.7, 12.6], 6, 6);
  k.detail(() => { for (let z = -2.6; z < 12; z += 1.3) k.box([0.2, 1.2, 0.26], [3.42 - (z > 9 ? 0.2 : 0), -0.1, z], { paint: 'dark', both: true, cut: 0 }); }); // the ribs between cheek and belt
  // Four square engines in a block, two and two.
  k.box([5.0, 3.6, 1.6], [0, -0.3, 13.2], { paint: 'dark', both: false, section: 'belt', tail: [0.94, 0.92] });
  for (const y of [0.75, -1.35]) k.bell([1.25, y, 15.4], 0.98, 0.78, { ring: 'square', both: true });

  const [fore, aft] = units(BOMBARD.breaks);
  torn(k, K, fore, { decks: [-0.6, -1.3, -2.0], w: 2.1, top: 0.6, foot: 1.0 });
  torn(k, K, aft, { decks: [0.6, -0.5, -1.6], w: 2.5, top: 0.8, foot: 1.1 });
}

/** The Vigil that burns a base from space: a lens hung under its keel, in a ring held on four arms, which its part `lens` (cruiserplan.js VIGIL_LENSED) breaks off. */
function lensed(k) {
  vigil(k);
  const z = VIGIL_LENSED.parts.at(-1).pos[2] / UNIT, hung = { stand: [0, z], seg: 18, both: false };
  k.move([0, -3.6, z], () => ({}), () => {
    k.drum([0, 0], [[-3.4, 0.5, 0.5, 'dark'], [-3.9, 0.95, 0.95, 'body'], [-4.1, 1.5, 1.5, 'body'], [-4.5, 1.6, 1.6, 'accent'], [-4.75, 1.42, 1.42, 'metal'], [-4.6, 1.2, 1.2, 'dark']], hung);
    k.drum([0, 0], [[-4.5, 1.22, 1.22, 'lamp'], [-4.8, 0.85, 0.85, 'lamp'], [-4.95, 0.01, 0.01, 'lamp']], hung);
    for (const s of [1, -1]) { k.rod([0.35, -3.3, z + s * 0.5], [1.4, -4.3, z + s * 0.9], 0.12, { r1: 0.12, seg: 6, paint: 'metal', both: true }); }
  }, { far: true, name: 'lens' });
}

export const DRAW_CRUISER = { vigil, bombard, lensed };
