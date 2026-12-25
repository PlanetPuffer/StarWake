// THE ORGAN: a fortress that is a bank of flared horns, nested like pipes and crowned by the tallest, set in slanted
// armour: a long blade raked up and back on one side, a short cheek on the other, a deep keel with the guard bay in it
// and a fang before it, and a drawn-out stern. Drawn here as parts; organ-rig.js moves them.
import { skinned, slabOn, crystal, tank, antenna, lerp, v3 } from './common.js';
import { armour, wing, PIVOT } from './parts.js';
import { BAY, MOUNTS, BERTHS, HORNS, SHAPES, JETS, NOZZLE, bankAt, berthAt, rack, stood } from './organ-layout.js';

const { add, sub, mul } = v3;
const mid = (list) => mul(list.reduce(add, [0, 0, 0]), 1 / list.length);

/** A faceted solid through `loops`, every face of it armoured. */
function faceted(k, loops, { salt = 0, cell = 3.4, stripe = () => false, rise = 0.26 } = {}) {
  skinned(k, loops, () => 'dark', ['patch', 'patch']);
  const inside = mid(loops.flat()), n = loops[0].length;
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < n; j++) {
    armour(k, [loops[i][j], loops[i][(j + 1) % n], loops[i + 1][(j + 1) % n], loops[i + 1][j]], inside, salt + i * 17 + j * 3, { cell, rise, stripe: stripe(j, i) });
  }
}

/** One horn, its mouth at the origin facing -z: flaring walls pale inside, a green lip, ribs round and along, reeds, the emitter in its throat, and the pipe that runs back from it. */
export function horn(k, { shape, w, h, deep }) {
  const P = SHAPES[shape], ring = (s, z) => P.map(([x, y]) => [(x * s * w) / 2, (y * s * h) / 2, z]);
  const mouth = ring(1, 0), lip = ring(0.84, 0), neck = ring(0.66, deep), throat = ring(0.34, deep), back = ring(0.56, deep + 9);
  const n = P.length, t = Math.min(w, h);
  for (let j = 0; j < n; j++) {
    const m = (j + 1) % n;
    skinned(k, [[mouth[j], mouth[m], lip[m], lip[j]], [neck[j], neck[m], throat[m], throat[j]]], (e) => (e === 2 ? (j % 2 ? 'flesh' : 'body') : 'dark'), ['body', 'dark']);
    armour(k, [mouth[j], mouth[m], neck[m], neck[j]], [0, 0, deep / 2], j + Math.round(w), { cell: 3.2, rise: 0.16 });
    // The lip; a rib along the corner and one round the middle of the flare.
    k.rod(mid([mouth[j], lip[j]]), mid([mouth[m], lip[m]]), t * 0.042, { seg: 4, paint: 'accent' });
    k.rod(mouth[j], neck[j], 0.3, { seg: 4, paint: 'metal' });
    const at = (u) => [j, m].map((i) => add(mouth[i], mul(sub(neck[i], mouth[i]), u)));
    k.rod(...at(0.5), 0.28, { seg: 4, paint: 'patch' });
    // Down the inside: a reed, and a shadow line where two walls meet.
    k.rod(mid([lip[j], lip[m]]), mid([throat[j], throat[m]]), t * 0.012, { seg: 4, paint: 'metal' });
    k.rod(lip[j], throat[j], t * 0.009, { seg: 4, paint: 'dark' });
    // The pipe behind, banded.
    armour(k, [neck[j], neck[m], back[m], back[j]], [0, 0, deep + 4], j + 31, { cell: 3, rise: 0.14 });
    for (const u of [0.04, 0.55]) k.rod(add(neck[j], mul(sub(back[j], neck[j]), u)), add(neck[m], mul(sub(back[m], neck[m]), u)), 0.32, { seg: 4, paint: u < 0.1 ? 'metal' : 'accent' });
  }
  skinned(k, [neck, back], () => 'dark', ['soot', 'dark']);
  // The driver's mount: a housing in the throat on struts from the walls.
  k.rod([0, 0, deep - 1.3], [0, 0, deep + 0.3], t * 0.1, { seg: 6, paint: 'metal' });
  for (let j = 0; j < n; j += 2) k.rod(throat[j], [0, 0, deep - 0.6], t * 0.026, { seg: 4, paint: 'patch' });
}

/** A horn's driver, for a mouth ten across (scaled to each): a ringed cone of eight petals round a dome, the part that moves when the horn sounds. Its root at the origin, facing -z. */
export function driver(k) {
  const at = (i, r, z) => { const a = (i / 8) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  k.rod([0, 0, 0.3], [0, 0, -1.1], 0.55, { seg: 8, paint: 'metal' });
  for (let i = 0; i < 8; i++) {
    const petal = (z) => [at(i, 0.45, -0.9 + z), at(i, 1.85, -2.3 + z), at(i + 0.93, 1.85, -2.3 + z), at(i + 0.93, 0.45, -0.9 + z)];
    skinned(k, [petal(0), petal(0.28)], () => 'dark', [i % 2 ? 'patch' : 'body', 'dark']);
    k.rod(at(i, 1.85, -2.2), at(i + 1, 1.85, -2.2), 0.17, { seg: 4, paint: 'metal' });
    k.rod(at(i, 1.1, -1.5), at(i + 1, 1.1, -1.5), 0.08, { seg: 4, paint: 'accent' });
  }
  k.rod([0, 0, -0.9], [0, 0, -1.9], 0.55, { r1: 0.72, seg: 8, paint: 'patch' });
  k.rod([0, 0, -1.9], [0, 0, -2.45], 0.72, { r1: 0.25, seg: 8, paint: 'body' });
  k.rod([0, 0, -2.4], [0, 0, -2.75], 0.22, { seg: 6, paint: 'lamp' });
}

/** The hull's eleven-cornered section at z: scaled, and lifted. */
const SECTION = [[-18, -8], [-9, -12.5], [6, -13], [17, -9], [23, -1], [20, 9], [11, 14], [2, 16], [-8, 12.5], [-17, 9], [-21, 1]];
const section = (z, sx, sy, dy = 0, dx = 0) => SECTION.map(([x, y]) => [x * sx + dx, y * sy + dy, z]);

function hull(k) {
  faceted(k, [section(-3, 0.82, 0.8), section(3, 1.04, 1), section(13, 0.92, 0.9, 1), section(22, 0.56, 0.62, 2, 1), section(29, 0.24, 0.32, 3, 1.5)], { salt: 2, stripe: (j, i) => i === 1 && (j === 4 || j === 9) });
  // The face the horns stand on: dished forward in facets, with ribs out to every horn and from each to its neighbour.
  faceted(k, [section(-3, 0.82, 0.8), section(-5.4, 0.44, 0.44)], { salt: 5, cell: 3 });
  const [great, ...rest] = HORNS.map((h) => [h.at[0], h.at[1], h.at[2] + h.deep]);
  rest.sort((a, b) => Math.atan2(a[1] - great[1], a[0] - great[0]) - Math.atan2(b[1] - great[1], b[0] - great[0]));
  rest.forEach((h, i) => {
    const next = rest[(i + 1) % rest.length];
    k.rod([great[0], great[1], -5.6], h, 0.85, { seg: 4, paint: 'patch' });
    k.rod([great[0], great[1], -6.3], [h[0], h[1], h[2] - 0.7], 0.3, { seg: 4, paint: 'metal' });
    k.rod(h, next, 0.6, { seg: 4, paint: 'metal' });
    k.rod(mid([h, next]), [great[0], great[1], -5.4], 0.32, { seg: 4, paint: 'dark' });
  });
  // The spine the crown's pipes lie along, falling away to the stern.
  faceted(k, [[[-6, 11, -1], [10, 11, -1], [8, 17, -1], [-3, 16, -1]], [[-5, 11, 9], [9, 11, 9], [6, 19.5, 9], [-1, 18.5, 9]], [[-2, 9, 19], [6, 9, 19], [4, 14, 19], [0, 14, 19]], [[0, 7, 26], [3, 7, 26], [2.6, 9, 26], [0.6, 9, 26]]], { salt: 9 });
}

/** A six-cornered section of a blade at x: from y0 to y1, sharp before and behind. */
const edged = (x, y0, y1, z0, z1) => { const y = (y0 + y1) / 2, a = (z1 - z0) * 0.3; return [[x, y0, z0 + a], [x, y, z0], [x, y1, z0 + a], [x, y1, z1 - a], [x, y, z1], [x, y0, z1 - a]]; };

/** The long blade raked up and back on the left, the short cheek on the right, each carrying three berths. */
function cheeks(k) {
  faceted(k, [edged(15, -12, 11, -7, 15), edged(28, -8, 10, -5.5, 14), edged(40, -1, 15, -1.5, 14), edged(50, 9, 17.5, 4, 14), edged(58, 17, 18.6, 11, 14)], { salt: 40, stripe: (j) => j === 1 });
  faceted(k, [edged(-15, -12, 11, -7, 15), edged(-27, -13, 9.5, -5, 13), edged(-37, -9, 4, -1, 12), edged(-45, -10, -5, 4, 11)], { salt: 60, stripe: (j) => j === 0 });
  // Each berth sits in a collar of armour that runs back into its blade.
  for (const b of BERTHS) stood(k, berthAt(b), () => {
    const hex = (r, z) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r, z]);
    for (let j = 0; j < 6; j++) {
      const m = (j + 1) % 6, a = [hex(6.9, 1.2)[j], hex(6.9, 1.2)[m], hex(5.7, 1.2)[m], hex(5.7, 1.2)[j]], c = [hex(6.2, 7)[j], hex(6.2, 7)[m], hex(5.3, 7)[m], hex(5.3, 7)[j]];
      skinned(k, [a, c], (e) => (e === 0 ? 'patch' : 'dark'), ['body', 'dark']);
    }
  });
}

/** The keel: deep under the belly, the bay's walls in it, a fang hanging before it and a tail behind. */
function keel(k) {
  const { half: X, sill, roof, fore, aft } = BAY;
  // Its root, seven-cornered and drawn to a point aft, so the stern reads as no box.
  faceted(k, [[[-11, -7, -5], [12, -7, -5], [16, -7, 7], [10, -7, 22], [0.5, -6, 29], [-9, -7, 22], [-14, -7, 7]], [[-X, roof + 0.3, fore - 2], [X, roof + 0.3, fore - 2], [X + 2.6, roof + 0.3, 6], [X + 1, roof + 0.3, aft + 2], [0, roof + 0.3, aft + 6], [-X - 1, roof + 0.3, aft + 2], [-X - 2.6, roof + 0.3, 6]]], { salt: 71 });
  // Its two walls, swept: long along the roof, short at the sill, bellied out between.
  for (const s of [-1, 1]) faceted(k, [[[s * (X + 2.6), roof, fore - 7], [s * X, roof, fore - 0.5], [s * X, roof, aft + 0.5], [s * (X + 2.6), roof, aft + 9], [s * (X + 3.8), roof, 8]], [[s * (X + 0.9), sill, fore - 1], [s * X, sill, fore - 0.5], [s * X, sill, aft + 0.5], [s * (X + 0.9), sill, aft + 1.2], [s * (X + 1.6), sill, 8]]], { salt: 80 + s });
  for (const [z, d] of [[fore, -1], [aft, 1]]) faceted(k, [[[-X, roof, z], [X, roof, z], [X, roof, z + d * 2.4], [-X, roof, z + d * 2.4]], [[-X, sill, z], [X, sill, z], [X, sill, z + d * 1.1], [-X, sill, z + d * 1.1]]], { salt: 85 + d });
  const blade = (y, z0, z1, w) => [[0, y, z0], [w, y, (z0 + z1) / 2], [0, y, z1], [-w, y, (z0 + z1) / 2]];
  faceted(k, [blade(-10, -10, -2, 3.2), blade(-20, -12, -2.6, 2.6), blade(-28, -13.4, -7, 1.5), blade(-38, -14.4, -13.8, 0.15)], { salt: 90, stripe: (j, i) => i === 1 });
  faceted(k, [blade(-10, 15, 27, 2.4), blade(-21, 16, 25, 1.6), blade(-29, 24, 25, 0.15)], { salt: 95 });
  // The bay's roof, its rails and a hanger for each of the twenty-five.
  k.box([2 * X, 0.7, aft - fore], [0, roof - 0.2, (fore + aft) / 2], { paint: 'dark', both: false });
  for (let c = 0; c < 5; c++) {
    const x = rack(c, 0)[0];
    for (const dx of [-0.55, 0.55]) k.rod([x + dx, roof - 0.9, fore], [x + dx, roof - 0.9, aft], 0.17, { seg: 4, paint: 'metal' });
    for (let r = 0; r < 5; r++) {
      const [, y, z] = rack(c, r);
      k.box([1.4, 0.4, 0.55], [x, roof - 1.0, z], { paint: 'patch', both: false, cut: 0 });
      k.rod([x, roof - 1.0, z], [x, y + 0.5, z], 0.13, { seg: 4, paint: 'metal' });
      k.box([0.7, 0.3, 0.7], [x, y + 0.55, z], { paint: 'accent', both: false, cut: 0 });
    }
  }
  for (const x of [-3.75, -1.25, 1.25, 3.75]) for (let n = 0; n < 4; n++) k.box([0.28, 0.2, 1.6], [x, roof - 0.65, fore + 1.8 + n * 3.8], { paint: 'lamp', both: false, cut: 0 });
  for (const s of [-1, 1]) for (let n = 0; n < 6; n++) k.box([0.2, 0.9, 0.9], [s * (X - 0.05), sill + 1.4, fore + 1.4 + n * 2.5], { paint: n % 2 ? 'vein' : 'soot', both: false, cut: 0 });
}

/** The stern: a drawn-out engine house with three great bells, and on the cheek's side tanks and a solar wing. */
function stern(k) {
  const house = (z, w, y0, y1) => [[1.5 - w * 0.55, y0, z], [1.5 + w * 0.55, y0, z], [1.5 + w, (y0 + y1) / 2, z], [1.5 + w * 0.6, y1, z], [1.5 - w * 0.6, y1, z], [1.5 - w, (y0 + y1) / 2, z]];
  faceted(k, [house(20, 9, -4, 11), house(30, 11.5, -4.5, 11), house(40, 9.5, -2.5, 9)], { salt: 120, stripe: (j, i) => i === 1 && (j === 2 || j === 5) });
  for (const [x, y, z, r] of [[1.5, 3.2, 46, 4.2], [8.2, 2.4, 43.5, 2.4], [-5.2, 2.4, 43.5, 2.4]]) {
    k.rod([x, y, 39], [x, y, z - r * 0.95], r * 0.72, { seg: 8, paint: 'metal' });
    k.bell([x, y, z], r, r, { seg: 10, long: 1.0, both: false, still: true });
  }
  for (const [x, y] of [[-13.8, -7], [-15.8, -3]]) {
    tank(k, [x, y, 9], [x * 0.66, y * 0.7 + 1, 23], 1.8, 'body');
    for (const t of [0.2, 0.75]) k.rod([x * lerp(1, 0.66, t), lerp(y, y * 0.7 + 1, t), lerp(9, 23, t)], [x * 0.3, y * 0.3, lerp(9, 23, t)], 0.4, { seg: 4, paint: 'metal' });
  }
  wing(k, [-9, 7, 30], [-19, 10, 36], [-1, 0, 0], 10, 7, 5);
}

/** The ram: a long faceted beak run out forward under the horns, so it has a prow from the side. */
function prow(k) {
  const cut = (z, w, y0, y1) => [[0, y0, z], [w, (y0 + y1) / 2, z], [w * 0.55, y1, z], [-w * 0.55, y1, z], [-w, (y0 + y1) / 2, z]];
  faceted(k, [cut(4, 5, -17, -8), cut(-10, 4, -18, -10.5), cut(-24, 2.4, -17.5, -12.5), cut(-38, 0.15, -15.2, -14.8)], { salt: 130, stripe: (j, i) => i === 1 && (j === 1 || j === 3) });
  k.rod([0, -12.5, -24], [0, -14.8, -38], 0.45, { seg: 4, paint: 'accent' });
}

/** The command tower: raked, stepped, aft of the crown of horns, with its rows of lit ports and its mast. */
function tower(k) {
  const floor = (y, x0, x1, z0, z1) => [[x0, y, z0 + 2], [(x0 + x1) / 2, y, z0], [x1, y, z0 + 2], [x1, y, z1], [x0, y, z1]];
  faceted(k, [floor(12, -5, 9, 7, 25), floor(21, -3.5, 7.5, 10, 25)], { salt: 140 });
  faceted(k, [floor(21, -2.4, 6.4, 12, 22), floor(27.5, -1.4, 5.4, 15, 22.5)], { salt: 150, cell: 2.6 });
  faceted(k, [floor(27.5, -3, 7, 14, 21), floor(30, -2.4, 6.4, 15, 21)], { salt: 160, cell: 2.4 });
  for (let i = -2; i <= 2; i++) k.box([1.1, 0.55, 0.3], [2 + i * 1.6, 28.8, 14.6 + Math.abs(i) * 0.7], { paint: 'lamp', both: false, cut: 0 });
  antenna(k, [3, 20, 24.5], [3.5, 31, 28], { r: 0.28, wide: 1.8 });
}

/** A bank of thrusters: a wedge housing set into the face, a row of the kit's engine bells out of it. */
export function bank(k, { count }) {
  const half = (count * NOZZLE.apart) / 2;
  const frame = (z, w, h) => [[-w, -h * 0.5, z], [-w + 0.5, -h, z], [w - 0.5, -h, z], [w, -h * 0.5, z], [w, h * 0.5, z], [w - 0.5, h, z], [-w + 0.5, h, z], [-w, h * 0.5, z]];
  skinned(k, [frame(-2.6, half + 1, 2.3), frame(0.4, half + 0.55, 1.75), frame(1.5, half + 0.2, 1.35)], (j, i) => (i ? 'dark' : j === 5 ? 'body' : 'patch'), ['dark', 'dark']);
  k.box([count * NOZZLE.apart, 0.25, 0.9], [0, 1.72, -0.5], { paint: 'accent', both: false, cut: 0 });
  for (let i = 0; i < count; i++) k.bell([(i - (count - 1) / 2) * NOZZLE.apart, 0, NOZZLE.out], NOZZLE.half, NOZZLE.half, { seg: 8, long: 1.0, both: false, still: true });
}

/** The pylon under a turret, from the face it stands on out to its ring. */
export function pylon(k, m) {
  const out = m.p.map((v, i) => v - m.n[i] * (PIVOT + 0.4) * m.s), back = add(m.from, mul(sub(m.from, out), 0.25));
  const d = v3.unit(sub(out, back)), a = v3.unit(v3.cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), b = v3.cross(d, a);
  const hex = (p, r) => Array.from({ length: 6 }, (_, i) => add(p, add(mul(a, Math.cos((i * Math.PI) / 3) * r), mul(b, Math.sin((i * Math.PI) / 3) * r))));
  faceted(k, [hex(back, 3), hex(out, 1.7 * m.s)], { salt: Math.round(m.p[0] + m.p[1]), cell: 3.6, rise: 0.14 });
  k.rod(sub(out, mul(d, 0.3)), add(out, mul(d, 0.25)), 2.25 * m.s, { seg: 6, paint: 'metal' });
}

export function body(k) {
  hull(k);
  cheeks(k);
  keel(k);
  stern(k);
  prow(k);
  tower(k);
  for (const j of JETS) stood(k, bankAt(j), () => bank(k, j));
  for (const m of MOUNTS) pylon(k, m);
}

/** A berth's inside, its mouth at the origin facing -z: a six-cornered lit well with clamps, deep enough to take a satellite. */
export function berthFrame(k) {
  const hex = (r, z) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r, z]);
  for (let j = 0; j < 6; j++) {
    const m = (j + 1) % 6, a = [hex(6.3, -0.4)[j], hex(6.3, -0.4)[m], hex(5.15, -0.4)[m], hex(5.15, -0.4)[j]], c = [hex(6.3, 5.6)[j], hex(6.3, 5.6)[m], hex(5.15, 5.6)[m], hex(5.15, 5.6)[j]];
    skinned(k, [a, c], (e) => (e === 2 ? 'patch' : e === 0 ? 'body' : 'dark'), [j % 3 ? 'body' : 'patch', 'dark']);
    slabOn(k, a, [0.2, 0.8], [0.25, 0.75], 'accent', j % 2 ? -0.3 : 0.3, j % 2 ? 0.02 : -0.02);
    // A lamp strip down the middle of each inner wall.
    const u = mul(add(a[2], a[3]), 0.5), v = mul(add(c[2], c[3]), 0.5);
    k.rod([u[0] * 0.98, u[1] * 0.98, 1.2], [v[0] * 0.98, v[1] * 0.98, 4.4], 0.16, { seg: 4, paint: 'lamp' });
  }
  skinned(k, [hex(5.4, 5.2), hex(5.4, 5.8)], () => 'dark', ['dark', 'dark']);
  for (const y of [-2, 0, 2]) k.box([4.6, 0.35, 0.3], [0, y, 5.05], { paint: 'lamp', both: false, cut: 0 });
  // The clamps: two arms in from the lower corners.
  for (const s of [-1, 1]) {
    k.rod([s * 3.4, -4, 4.6], [s * 2.4, -2.8, 2.6], 0.42, { seg: 4, paint: 'patch' });
    k.rod([s * 2.4, -2.8, 2.6], [s * 1.9, -1.4, 2.2], 0.32, { seg: 4, paint: 'accent' });
  }
}

/** A leaf of a berth's blast door, shut: hinged at the origin along y, reaching toward -s x to the middle. */
export function berthLeaf(k, s) {
  const x = (u) => -s * u;
  const outline = [[0, -4.2], [2.3, -4.55], [4.66, -4.55], [4.66, 4.55], [2.3, 4.55], [0, 4.2]];
  skinned(k, [-0.3, 0.3].map((z) => outline.map(([u, y]) => [x(u), y, z])), () => 'dark', ['patch', 'patch']);
  for (let j = 0; j < 3; j++) k.box([3.6, 2.5, 0.34], [x(2.35), -2.75 + j * 2.75, -0.38], { paint: j === 1 ? 'body' : 'patch', both: false });
  for (let n = 0; n < 6; n++) k.box([0.62, 0.62, 0.2], [x(4.25), -3.4 + n * 1.36, -0.55], { paint: n % 2 ? 'accent' : 'soot', both: false, cut: 0 });
  k.rod([0, -3.6, 0], [0, 3.6, 0], 0.4, { seg: 6, paint: 'metal' });
}

/** A door of the bay, its hinge along z through the origin, shut: it reaches to -s x. */
export function bayDoor(k, s) {
  const { half: X, fore, aft } = BAY, x = (u) => -s * u * X, z0 = fore - (fore + aft) / 2, z1 = -z0;
  const face = (y) => [[x(0.02), y, z0], [x(0.99), y, z0], [x(0.99), y, z1], [x(0.02), y, z1]];
  skinned(k, [face(-0.55), face(0.1)], () => 'dark', ['patch', 'dark']);
  armour(k, face(-0.55), [x(0.5), 1, 0], 7 + s, { cell: 3.4, rise: 0.2 });
  for (let n = 0; n < 7; n++) k.box([0.7, 0.2, 1.1], [x(0.93), -0.85, z0 + 1.1 + n * 2.2], { paint: n % 2 ? 'soot' : 'accent', both: false, cut: 0 });
  for (let n = 0; n < 5; n++) k.box([X * 0.9, 0.45, 0.45], [x(0.5), 0.28, z0 + 0.9 + (n * (z1 - z0 - 1.8)) / 4], { paint: 'metal', both: false, cut: 0 });
  for (let n = 0; n < 4; n++) k.rod([0, -0.1, z0 + 1 + n * 3.9], [0, -0.1, z0 + 3 + n * 3.9], 0.55, { seg: 8, paint: 'metal' });
}

/** A pair of launch rails hanging from the origin, `long` down. */
export function rail(k, long = 5.5) {
  for (const x of [-0.7, 0.7]) {
    k.rod([x, 0, 0], [x, -long, 0], 0.11, { seg: 4, paint: 'metal' });
    k.box([0.3, 0.3, 0.5], [x, -long, 0.1], { paint: 'accent', both: false, cut: 0 });
  }
  for (let y = -0.1; y >= -long; y -= (long - 0.1) / 3) k.rod([-0.7, y, 0], [0.7, y, 0], 0.07, { seg: 4, paint: 'dark' });
}
