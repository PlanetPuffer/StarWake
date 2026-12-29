// What the base is put together from: its paints, the cliffs, the fortress wall in its eight sections, the marked spots, the
// tower's heart, and what is left of a thing that was broken.
import { BASTION, GATES, LEVEL, LOWER, STRIP, STRIP_DECK, WALL, WALL_TALL, baseNoise as f, brink, gateAt, gateYaw, lowerBrink, spotHigh, topAt, wallHigh } from '../../gen/baseplan.js';
import { DEFENCE_PAINTS } from '../../gen/palettes.js';
import { KIND, SECTION, TAU, createSoup, paint } from './soup.js';

export const mix = (a, b, t) => a + (b - a) * t;
const { accent: ACCENT } = DEFENCE_PAINTS.base;

export const P = {
  white: paint(0xfff4e8, 'plate', 1.22), shell: paint(0xf0e1cf, 'plate'), patch: paint(0xcfbcae, 'plate'), fine: paint(0xfbeedd, 'fine'), dim: paint(0xa3968c, 'fine'),
  edge: paint(0xfff6ea, 'plain', 1.1), stone: paint(0xcdbfae, 'deck'), windows: paint(0xf8eadb, 'windows'), dusk: paint(0x8b8088, 'windows'),
  rose: paint(ACCENT), roseplate: paint(ACCENT, 'plate', 0.94), dark: paint(0x3b363f, 'fine'), black: paint(0x1d1a22), steel: paint(0x8e8790, 'fine'), armour: paint(0x6d6472, 'plate'), metal: paint(0xa79d97),
  deck: paint(0x77707a, 'deck'), floor: paint(0x9a908e, 'deck'), rock: paint(0xf8e9da, 'rock', 1.04), green: paint(0x6d8140, 'green'), moss: paint(0x67783f, 'green'), vine: paint(0x68833f, 'green'),
  room: paint(0xffb468, 'room'), cool: paint(0xffd9b0, 'room', 0.8), garden: paint(0xb4d08c, 'room', 0.42),
};
const lamp = (r, g, b) => [r, g, b, KIND.light];
export const L = { heart: lamp(2.0, 1.12, 0.62), gold: lamp(1.9, 1.2, 0.62), rail: lamp(1.14, 0.64, 0.33), lamp: lamp(1.3, 1.02, 0.74), rose: lamp(1.5, 0.5, 0.85), pale: lamp(1.25, 1.1, 1.0) };

/** What a piece of the base is drawn into: its shapes, its lights and its hanging green, and what else it asks for: defences, soot, smoke, fires and the lamps that glow by night. */
export function createSite() {
  return { s: createSoup(), glow: createSoup(), vines: createSoup(), guns: [], burns: [], smoke: [], fires: [], lamps: [], rim: [], heart: null };
}
/** `draw()` with everything it puts down, lights and greenery too, stood at `at` and turned by `yaw`. */
export const within = (c, at, yaw, draw) => c.s.stand(at, yaw, () => c.glow.stand(at, yaw, () => c.vines.stand(at, yaw, draw)));
/** A lamp of the paint `tone` standing at `at`, and its glow by night, `size` across (see air.js). */
export function lampAt(c, at, tone, size) { c.glow.box([0.8, 0.7, 0.8], at, tone); c.lamps.push([...c.s.at([at[0], at[1] + 0.35, at[2]]), size, tone, 0]); }
/** A vaulted hall [w, h, l] standing at `at`, ribbed, its mouth to +z lit. */
export function hall(c, at, [w, h, l], yaw) {
  within(c, at, yaw, () => {
    const { s } = c, vault = (z0, z1, more, p, ends = [null, null]) => s.hull([[z0, w / 2 + more, h + more], [z1, w / 2 + more, h + more]], p, { section: SECTION.hall, open: true, ends });
    s.box([w + 5, 7, l + 5], [0, -6, 0], P.rock, { cut: 3, cap: P.stone });
    vault(-l / 2, l / 2, 0, (_, j) => (j === 1 || j === 3 || j === 5 ? P.shell : j === 0 || j === 6 ? P.windows : P.patch), [P.shell, null]);
    for (const [z, p] of [[-l / 2, P.edge], [0, P.edge], [l / 2, P.rose]]) vault(z - 0.7, z + 0.7, 0.7, p);
    vault(l / 2 - 3, l / 2 - 2.9, -0.4, P.shell, [P.room, P.room]);
    for (const e of [-0.26, 0, 0.26]) s.box([0.6, h * (e ? 0.86 : 0.98), 0.6], [w * e, 0.6, l / 2 - 2.6], P.edge);
    lampAt(c, [0, h + 0.6, l / 2 + 0.3], L.lamp, 10);
  });
}
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

// ---------- the land's own ----------
/** How far under its place the top's lip is drawn (see sinkRim). */
const RIM_SINK = 1.2;
/**
 * The lip of the top drawn under the grass, whose triangles sag below `topAt`: left at its height it showed through them in
 * white flakes. For the drawing only, once what is solid has been taken from the points as they were.
 */
export function sinkRim(c) { for (const y of c.rim) c.s.pos[y] -= RIM_SINK; }
/** Cliffs in broken steps from `edge(a)` down: `rows` of [out, down]; where the strip leaves the rock its top is cut away. `lip`: its first row lies on the drawn ground. */
function cliff(c, edge, top, rows, { seg = 420, salt = 0, lip = false } = {}) {
  const at = (i, j) => {
    const a = (i / seg) * TAU, [out, down] = rows[j], face = Math.round((a * edge(a)) / 17), rib = hash(face, salt) - 0.5, small = hash(Math.round((a * edge(a)) / 6), salt + j) - 0.5;
    const deep = Math.min(1, down / 12), r = edge(a) + out * (0.75 + 0.6 * hash(Math.round(face / 2), salt + 7 + Math.floor(j / 2))) + deep * (rib * 15 + small * 5 + 16 * f(Math.cos(a) * 400, Math.sin(a) * 400, 70, 2));
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    let y = top(x, z) - down * (1 + 0.14 * (hash(face, salt + j) - 0.5) * deep);
    if (x > 0 && down < 60 && Math.abs(z - STRIP.z) < STRIP.half + 19) y = Math.min(y, STRIP_DECK - 2);
    return [x, y, z];
  };
  const grid = Array.from({ length: seg + 1 }, (_, i) => rows.map((_, j) => at(i % seg, j)));
  for (let i = 0; i < seg; i++) for (let j = 0; j < rows.length - 1; j++) {
    const ledge = rows[j + 1][1] - rows[j][1] < 4 && j > 0, from = c.s.pos.length;
    if (lip && j === 0) c.rim.push(from + 1, from + 10, from + 16); // the y of the quad's corners on the lip: its first, and its last twice
    c.s.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j], ledge && hash(Math.round(i / 5), j + salt) > 0.25 ? P.moss : P.rock);
    if (ledge && hash(i, j + salt + 3) > 0.62) hang(c, grid[i][j + 1], grid[i + 1][j + 1], 5 + 13 * hash(i, j), 0.6);
  }
}
/** Greenery hanging over an edge from `a` to `b`, `long` at its longest. */
export function hang(c, a, b, long, out = 0.35) {
  const w = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(w / 1.3)), nx = -(b[2] - a[2]) / (w || 1), nz = (b[0] - a[0]) / (w || 1), sign = nx * (a[0]) + nz * (a[2]) > 0 ? 1 : -1;
  const p = (t, down, o) => [a[0] + (b[0] - a[0]) * t + nx * sign * o, a[1] + (b[1] - a[1]) * t + 0.25 - down, a[2] + (b[2] - a[2]) * t + nz * sign * o];
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, k = long * (0.12 + 0.88 * hash(i, a[0] + a[2]) ** 2.4) * (0.35 + 0.65 * hash(Math.floor(i / 5), a[0]));
    if (hash(Math.floor(i / 4), a[2]) > 0.8) continue;
    c.vines.quad(p(t0, 0, -1.2), p(t1, 0, -1.2), p(t1, 0, out), p(t0, 0, out), P.vine);
    c.vines.quad(p(t0, 0, out), p(t1, 0, out), p(t1 - 0.1 / n, k * 0.7, out * 1.2), p(t0 + 0.1 / n, k * 0.6, out * 1.2), P.vine);
    c.vines.tri(p(t0 + 0.1 / n, k * 0.6, out * 1.2), p(t1 - 0.1 / n, k * 0.7, out * 1.2), p((t0 + t1) / 2, k, out), P.vine);
  }
}
/** The mountain's cliffs, and boulders broken from them, on the top where `free(x, z, w)` and at their foot. */
export function cliffs(c, r, free) {
  cliff(c, brink, topAt, [[-3, 0], [0, 1.5], [2, 15], [3, 30], [15, 31.5], [18, 46], [19, 58], [33, 60], [37, 78], [44, 116]], { salt: 1, lip: true });
  cliff(c, lowerBrink, () => LOWER + 1, [[-26, -1], [0, 1], [3, 14], [5, 27], [16, 29], [19, 44], [31, 46], [36, 62], [52, 92]], { salt: 20, seg: 440 });
  // Boulders broken from it, on the top and at its foot.
  for (let i = 0; i < 330; i++) {
    const a = r.range(0, TAU), up = i % 3, d = up ? r.range(300, brink(a) - 8) : brink(a) + r.range(48, 66), x = Math.cos(a) * d, z = Math.sin(a) * d, R = r.range(1.2, 4.6);
    if (up && !free(x, z, R)) continue;
    c.s.lathe([x, (up ? topAt(x, z) : LOWER) - R * 0.4, z], [[R, 0], [R * 0.95, R * 0.55], [R * 0.6, R * (0.9 + hash(i))], [0.01, R * (1 + hash(i))]], P.rock, { seg: 5, turn: i, sx: 0.8 + 0.7 * hash(i, 2) });
  }
}

// ---------- marked spots ----------
/** A marked spot at (x, z): a plate with its corners marked, with defence `id` on it, or empty and lit. `R` across the half. */
export function spot(c, [x, y, z], R, id = null, yaw = 0, { base = P.white } = {}) {
  const { s, glow } = c;
  within(c, [x, y, z], yaw, () => {
    s.lathe([0, 0, 0], [[R * 1.12, -9], [R * 1.1, 0.5], [R * 1.02, 1.2], [R * 0.99, 0.9], [0.01, 0.9]], (j) => [base, P.edge, P.edge, P.deck][j], { seg: 8, turn: TAU / 16 });
    for (let k = 0; k < 4; k++) within(c, [0, 0, 0], (k * TAU) / 4, () => { // a corner's bracket
      const q = R * 0.71;
      s.box([R * 0.44, 0.55, R * 0.13], [q - R * 0.16, 1, q], P.rose, { cut: 0.05 }); s.box([R * 0.13, 0.55, R * 0.44], [q, 1, q - R * 0.16], P.rose, { cut: 0.05 });
      if (!id) { glow.box([R * 0.34, 0.12, R * 0.05], [q - R * 0.2, 1.05, q - R * 0.17], L.pale); glow.box([R * 0.05, 0.12, R * 0.34], [q - R * 0.17, 1.05, q - R * 0.2], L.pale); }
    });
    if (!id) { for (const [w, l] of [[0.5, 0.09], [0.09, 0.5]]) glow.box([R * w, 0.1, R * l], [0, 1, 0], L.pale); }
  });
  if (id && id !== 'taken') c.guns.push({ id, x, y: y + 0.95, z, yaw });
}

// ---------- the wall ----------
const WAY = 17, HEADROOM = 15; // half a gate's opening between its towers; and how high one that vehicles of yours drive out by is, over the plateau
/** A section of the wall (baseplan.js SECTIONS) at `level`, 0 a low bank that stops nothing; `id`: the defence on it; `down`: broken, lying open; `drives`: what stands in the Garage goes out by its gate, whose doors are drawn apart (gateDoor), and nothing lies in its way. */
export function wall(c, { sides, gun }, level, id, down, drives = false) {
  const { s } = c, from = s.mark();
  for (const i of sides) side(c, i, level, i === gun, id, down, drives && GATES.includes(i));
  if (!level || !down) return;
  // What fire has left of it: low torn stumps with ways through, its own rubble at its foot.
  s.wreck(from, (x, z) => LEVEL + 3.5 + 21 * Math.max(0, f(x, z, 34, 2) + 0.2) + 2 * f(x, z, 7, 1));
  for (const i of sides) { const a = WALL[i], b = WALL[(i + 1) % WALL.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.round(long / 26); for (let q = 0; q < k; q++) { const t = (q + 0.3 + 0.4 * hash(i, q)) / k, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t), o = 1 + 0.03 * (hash(q, i) - 0.3); if (drives && GATES.includes(i) && Math.abs(t - 0.5) * long < WAY + 12) continue; rubble(c, [x * o, LEVEL - 0.5, z * o], 9 + 5 * hash(q, i + 3), 3 + 3 * hash(q, i + 5), i * 9 + q); if (q % 2 === 0) c.burns.push([x, LEVEL + 3, z, 26]); if (q === 2) { c.smoke.push([x, LEVEL + 4, z, 1.1]); c.fires.push([x, LEVEL + 5, z, 4]); } } }
}
function side(c, i, level, armed, gun, down, drives) {
  const { s, glow } = c, a = WALL[i], b = WALL[(i + 1) % WALL.length], long = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / long, dz = (b[1] - a[1]) / long;
  const out = Math.sign(dz * a[0] - dx * a[1]) || 1, at = (t) => ({ x: a[0] + dx * t, y: LEVEL, z: a[1] + dz * t, nx: dz * out, nz: -dx * out }), yaw = Math.atan2(dz * out, -dx * out); // +z looks out
  if (!level) { // only its line: a low bank of rock and turf, a marker where each corner will be
    for (const [t0, t1] of drives ? [[0, long / 2 - WAY], [long / 2 + WAY, long]] : [[0, long]]) s.sweep((t) => at(t0 + (t1 - t0) * t), [[10, -8], [6.4, 1.6], [3, 3.1], [-2.6, 3.1], [-6, 1.4], [-10, -8]], [P.rock, P.rock, P.green, P.rock, P.rock], { steps: Math.round((t1 - t0) / 9), ...(drives && { ends: P.rock }) });
    s.lathe([a[0], LEVEL, a[1]], [[15, -8], [12, 3.2], [10.6, 3.8], [0.01, 3.8]], [P.rock, P.edge, P.stone], { seg: 8, turn: yaw });
    s.box([1.6, 9, 1.6], [a[0], LEVEL + 3, a[1]], P.white, { top: [0.5, 0.5] }); s.box([2.2, 1, 2.2], [a[0], LEVEL + 9, a[1]], P.rose);
    return;
  }
  // Every level stands on the same foot; the first is lower and bare, the second has its shields and lit gallery, the third armour hung on its face.
  const T = WALL_TALL[level], up = (v) => wallHigh(level, v), walk = up(14.4), gate = GATES.includes(i), way = WAY;
  const line = [[11, -12], [9.6, 3.2], [7.4, 4.4], [6.4, 9.2], [6.4, 11.4], [7.8, 12.4], [7.8, 14.8], [6.8, 16], [4.6, 16], [4.4, 14.4], [-2.6, 14.4], [-2.9, 9], [-8, 8.6], [-8.6, -12]].map(([u, v]) => [u, up(v)]);
  const skins = [P.rock, P.edge, P.rock, level > 1 ? P.dusk : P.patch, P.edge, P.white, level > 1 ? P.rose : P.edge, P.edge, P.fine, P.floor, P.fine, P.floor, P.rock];
  for (const [t0, t1] of gate ? [[0, long / 2 - way], [long / 2 + way, long]] : [[0, long]]) {
    s.sweep((t) => at(t0 + (t1 - t0) * t), line, skins, { steps: Math.max(2, Math.round((t1 - t0) / 18)), ends: P.shell });
    const m = Math.max(1, Math.round((t1 - t0) / 14.5)), step = (t1 - t0) / m;
    for (let k = 0; k <= m; k += level > 1 ? 1 : 2) { // buttresses from foot to walk
      const q = at(t0 + k * step);
      s.stand([q.x, LEVEL, q.z], yaw, () => { s.box([3.4, up(12) + 12, 6.4], [0, -12, 7.6], k % 2 ? P.rock : P.shell, { top: [0.72, 0.45], shift: [0, -0.9], cut: 0.7 }); s.box([2.6, 3.4 * T, 1], [0, up(12), 7.7], P.steel, { cut: 0.3 }); });
    }
    for (let k = 0; k < m; k++) {
      const q = at(t0 + (k + 0.5) * step);
      within(c, [q.x, LEVEL, q.z], yaw, () => {
        if (level > 1) s.box([step - 0.5, 3.4, 3.4], [0, walk, 5.4], k % 4 === 1 ? P.patch : P.white, { top: [0.97, 0.35], shift: [0, -1.4], cut: 0.3, cap: P.edge });
        if (level > 1 && k % 3 === 0) { s.box([3.6, 2.4, 2.4], [step * 0.2, walk, 0.6], P.steel, { cut: 0.5, top: [0.8, 0.8] }); if (!down) glow.box([1.6, 0.4, 0.2], [step * 0.2, walk + 1.2, 1.9], L.gold); }
        if (level > 2) { s.box([step - 4.6, 8, 1.5], [0, 2.6, 8.2], P.white, { cut: 0.8, top: [0.94, 0.5], shift: [0, -1.7] }); s.box([step - 7, 1, 0.5], [0, 8.4, 8], P.rose); }
      });
      if (hash(i, k + 9) > 0.5 && !down) { const [p, r] = [at(t0 + k * step + 1.5), at(t0 + (k + 1) * step - 1.5)], o = 7.6; hang(c, [p.x + p.nx * o, LEVEL + 4.6, p.z + p.nz * o], [r.x + r.nx * o, LEVEL + 4.6, r.z + r.nz * o], 7, 1.4); }
    }
  }
  // The bastion on its first corner: eight sided, in two steps; the section's gun on its head, or a small watch turret.
  const top = up(BASTION), ring = armed ? 1 : 0.8;
  s.lathe([a[0], LEVEL, a[1]], [[21, -14], [18.4, 4], [16.6, 5], [15.2, 13], [15.2, 15.4], [17.4, 17], [17.4, 20], [16, 21.4], [0.01, 21.4]].map(([r, v]) => [r * ring, up(v)]), (j) => [P.rock, P.edge, P.rock, level > 1 ? P.dusk : P.patch, P.edge, P.white, P.edge, P.floor][j], { seg: 8, turn: yaw });
  for (let k = 0; k < 8; k++) s.stand([a[0], LEVEL, a[1]], yaw + (k / 8) * TAU, () => { s.box([4, up(19) + 13, 4], [0, -13, 18.3 * ring], P.shell, { top: [0.7, 0.5], shift: [0, -1.6], cut: 0.6 }); if (level > 1 && k % 2) s.box([5, 2.1, 0.7], [0, up(17.5), 15.9 * ring], P.rose, { cut: 0.1 }); });
  if (down) return;
  if (armed) spot(c, [a[0], spotHigh({ zone: 'wall' }, level), a[1]], 11.6, gun, Math.atan2(a[0], a[1]), { base: P.shell });
  else { s.lathe([a[0], LEVEL + top, a[1]], [[7.4, 0], [6.4, 4.4], [7.6, 5], [7.6, 6], [4.6, 8.6], [0.01, 9.2]], [P.windows, P.edge, P.rose, P.white, P.shell], { seg: 8, turn: yaw }); mast(c, [a[0], LEVEL + top + 9, a[1]], 9); }
  if (!gate) return;
  const m = at(long / 2); // two slab towers, a bridge over the way, its doors half drawn
  within(c, [m.x, LEVEL, m.z], yaw, () => {
    for (const k of [-1, 1]) {
      s.box([15, up(22) + 12, 34], [k * (way + 4), -12, 0], P.rock, { top: [0.72, 0.5], cut: 4, cap: P.floor }); if (level > 1) s.box([15.6, 1.4, 25], [k * (way + 4), 8, 0], P.rose, { cut: 4 });
      s.box([8.6, 5, 12], [k * (way + 4), up(21.6), 0], P.windows, { top: [0.86, 0.7], cut: 2.4, cap: P.shell });
      s.box([1.8, up(15), 9.8], [k * (way - 3), 0, 2], P.dark); if (!drives) door(c, k, level);
      glow.box([0.5, 8 * T, 0.5], [k * (way - 3.8), 3, 7.4], L.gold); s.rod([k * (way + 4), up(26), 0], [k * (way + 4), up(41), 0], 0.4, P.metal, 0.1);
    }
    const over = drives ? Math.max(0, HEADROOM - up(15.2)) : 0; // (its bridge, so much higher on a low wall)
    s.box([2 * way + 2, 6.4 * T, 13], [0, up(16.4) + over, 0], P.white, { cut: 1.2, top: [1, 0.7], cap: P.floor }); s.box([2 * way - 5, 2.2, 0.8], [0, up(18.4) + over, 6], P.dusk); s.box([13, 7.5 * T, 3], [0, up(15.2) + over, 6], P.shell, { cut: 1.2 }); s.box([7, 3.6 * T, 0.5], [0, up(17) + over, 7.5], P.rose, { cut: 0.8 });
    s.quad([-way, 0.7, -16], [way, 0.7, -16], [way, 0.7, 20], [-way, 0.7, 20], P.floor);
  });
}

/** Leaf `k` (-1 or 1) of a gate's doors, half drawn, in the gate's own frame. */
function door({ s }, k, level) {
  s.box([8.5, wallHigh(level, 15.5), 2.6], [k * (WAY - 8.2), 0, 1], P.roseplate, { cut: 0.4 }); s.box([6.4, 1, 0.4], [k * (WAY - 8.4), 7, 2.5], P.edge);
}
/** The same leaf of the gate in side `i` by itself, where it opens and shuts (build.js). */
export function gateDoor(c, i, k, level) {
  const [x, z] = gateAt(i);
  within(c, [x, LEVEL, z], gateYaw(i), () => door(c, k, level));
}

// ---------- broken things, and their mending ----------
/** A heap at `at`, `R` across the half and `h` high: slabs, ribs and rock fallen on each other. */
export function rubble(c, [x, y, z], R, h, salt) {
  c.s.lathe([x, y, z], [[R, 0], [R * 0.7, h * 0.4], [R * 0.36, h * 0.72], [0.01, h * 0.8]], (j, k) => (hash(j * 7 + k, salt) > 0.5 ? P.rock : P.dark), { seg: 7, turn: salt, sx: 0.8 + 0.5 * hash(salt, 1), sz: 0.8 + 0.5 * hash(salt, 2) });
  for (let k = 0; k < 9; k++) {
    const a = hash(k, salt) * TAU, d = R * (0.15 + 0.85 * hash(k, salt + 1)), lean = (hash(k, salt + 2) - 0.5) * 1.5, cs = Math.cos(lean), sn = Math.sin(lean);
    c.s.stand([x + Math.cos(a) * d, y + h * 0.75 * (1 - d / R), z + Math.sin(a) * d], hash(k, salt + 3) * TAU, () => c.s.turned(([p, q, r]) => [p * cs - q * sn, p * sn + q * cs, r], () => c.s.box([2 + 5 * hash(k, salt + 4), 0.8 + 1.4 * hash(k, salt + 5), 1.6 + 3 * hash(k, salt + 6)], [0, -0.6, 0], [P.shell, P.rock, P.steel, P.patch, P.dark][k % 5], { cut: 0.3 })));
  }
}
/** Scaffolding round a box [w, h, l] standing at the origin: poles, planked floors, braces, and a small crane by it. */
export function scaffold(c, [w, h, l], { crane = true } = {}) {
  const { s, glow } = c, X = w / 2, Z = l / 2, n = Math.max(1, Math.round(w / 9)), m = Math.max(1, Math.round(l / 9)), floors = Math.max(1, Math.round(h / 7)), ends = (from, to, k) => Array.from({ length: k }, (_, i) => mix(from, to, i / k));
  const foot = [...ends(-X, X, n).map((x) => [x, Z]), ...ends(Z, -Z, m).map((z) => [X, z]), ...ends(X, -X, n).map((x) => [x, -Z]), ...ends(-Z, Z, m).map((z) => [-X, z])];
  foot.forEach(([x, z], i) => { const [p, q] = foot[(i + 1) % foot.length]; s.rod([x, 0, z], [x, h + 2.4 * hash(i, 4), z], 0.32, P.steel, 0.32, 4); for (let k = 0; k < floors; k++) { const y = (h * k) / floors, t = (h * (k + 1)) / floors; if ((i + k) % 3 === 0) s.rod([x, y, z], [p, t, q], 0.2, P.metal, 0.2, 3); s.rod([x, t + 1.6, z], [p, t + 1.6, q], 0.16, P.metal, 0.16, 3); } });
  for (let k = 1; k <= floors; k++) { const y = (h * k) / floors - 0.3; for (const e of [-1, 1]) { s.box([w + 2.4, 0.5, 2.2], [0, y, e * Z], P.edge); s.box([2.2, 0.5, l], [e * X, y, 0], P.edge); } }
  for (const [x, z] of [[X, Z], [-X, -Z]]) glow.box([0.8, 0.8, 0.8], [x, h + 2.6, z], L.gold);
  if (crane) jib(c, [X + 1.5, 0, -Z - 1.5], h + 13, w * 0.95 + 8, -0.9);
}
/** A tower crane at `at`, `h` high, its arm `reach` long and turned by `yaw`; `load()` drawn at its hook, `drop` under the arm. */
export function jib(c, at, h, reach, yaw, { load = null, drop = h * 0.36, out = 0.72 } = {}) {
  const { s, glow } = c, t = Math.max(0.8, h * 0.032), arm = h + t * 2.4;
  within(c, at, yaw, () => {
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.rod([x * t, 0, z * t], [x * t, h, z * t], t * 0.2, P.rose, t * 0.2, 4);
    for (let y = 0, k = 0; y < h - 1; y += t * 2.4, k++) for (const e of [-1, 1]) { const v = Math.min(h, y + t * 2.4), q = k % 2 ? 1 : -1; s.rod([-t * q, y, e * t], [t * q, v, e * t], t * 0.12, P.rose, t * 0.12, 3); s.rod([e * t, y, t * q], [e * t, v, -t * q], t * 0.12, P.rose, t * 0.12, 3); }
    s.box([t * 5, t * 0.8, t * 5], [0, 0, 0], P.shell, { cut: 0.4 }); s.box([t * 3, t * 2.6, t * 3.4], [0, h, 0], P.white, { cut: t * 0.5, cap: P.edge }); s.box([t * 2, t * 1.2, 0.3], [0, h + t * 0.9, t * 1.75], P.cool);
    s.box([t * 1.3, t * 1.3, reach], [0, arm, reach / 2], P.rose, { top: [0.4, 0.98] }); s.box([t * 1.3, t * 1.1, reach * 0.36], [0, arm, -reach * 0.18], P.rose); s.box([t * 2.6, t * 2.6, t * 3], [0, h + t * 1.1, -reach * 0.34], P.steel, { cut: 0.3 });
    s.rod([0, h + t * 2, 0], [0, h + t * 7, 0], t * 0.4, P.rose, t * 0.2, 4); for (const z of [reach * 0.7, -reach * 0.33]) s.rod([0, h + t * 6.8, 0], [0, h + t * 3.4, z], t * 0.1, P.dark, t * 0.1, 3);
    const z = reach * out; s.box([t * 1.5, t * 0.7, t * 2], [0, arm - t * 0.6, z], P.steel); s.rod([0, arm, z], [0, arm - drop, z], t * 0.1, P.dark, t * 0.1, 3); glow.box([t * 0.5, t * 0.5, t * 0.5], [0, h + t * 7, 0], L.rose);
    if (load) within(c, [0, arm - drop, z], 0, load);
  });
}

// ---------- the heart ----------
/** The tower's heart at `at`, `R` across the half: what the enemy comes for. A burning core held by rings. */
export function heart(c, at, R, yaw) {
  const { s, glow } = c;
  glow.lathe(at, Array.from({ length: 9 }, (_, i) => { const a = (i / 8 - 0.5) * Math.PI; return [Math.max(0.01, Math.cos(a) * R * 0.72), Math.sin(a) * R * 0.86]; }), L.heart, { seg: 16 });
  c.heart = { at, R };
  s.stand(at, yaw, () => {
    for (const tilt of [0.42, -0.5]) s.turned(([x, y, z]) => [x, y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) + z * Math.cos(tilt)], () => {
      s.lathe([0, 0, 0], [[R * 1.12, -0.9], [R * 1.3, -0.9], [R * 1.3, 0.9], [R * 1.12, 0.9], [R * 1.12, -0.9]], [P.roseplate, P.rose, P.roseplate, P.steel], { seg: 24 });
      for (let k = 0; k < 6; k++) s.stand([0, 0, 0], (k / 6) * TAU, () => s.box([2.4, 3, 2], [0, -1.5, R * 1.24], P.edge, { cut: 0.4 }));
    });
  });
}

// ---------- small things ----------
export function mast(c, [x, y, z], h, { bars = 3, lamp = L.rose } = {}) {
  c.s.rod([x, y, z], [x, y + h, z], h * 0.016 + 0.12, P.metal, 0.08, 5);
  for (let k = 0; k < bars; k++) { const v = y + h * (0.55 + k * 0.13), w = h * (0.13 - k * 0.03); c.s.rod([x - w, v, z], [x + w, v, z], 0.13, P.metal, 0.13, 4); }
  if (lamp) c.glow.box([0.7, 0.7, 0.7], [x, y + h, z], lamp);
}
/** Boxes of works on a roof, `n` of them in [w, l] about the middle. */
export function litter(c, [w, l], y, n, salt) {
  for (let k = 0; k < n; k++) { const h = 0.8 + 1.7 * hash(k, salt); c.s.box([1.4 + 2.6 * hash(k, salt + 1), h, 1.4 + 3 * hash(k, salt + 2)], [(hash(k, salt + 3) - 0.5) * w, y - 0.2, (hash(k, salt + 4) - 0.5) * l], [P.steel, P.shell, P.dark][k % 3], { cut: 0.3, top: [0.85, 0.85] }); }
}
/** A dish of radius `R` on a leg, looking the way of +z and up. */
export function dish(c, [x, y, z], R, tilt = 0.7) {
  const { s, glow } = c, cs = Math.cos(tilt), sn = Math.sin(tilt);
  s.turned(([a, b, d]) => [x + a, y + b * cs - d * sn, z + b * sn + d * cs], () => {
    s.lathe([0, 0, 0], [[R * 0.16, -R * 0.2], [R * 0.6, 0.02 * R], [R, R * 0.36], [R * 1.03, R * 0.4], [R * 0.96, R * 0.38], [R * 0.55, R * 0.08], [0.01, 0]], (j, i) => (j < 2 ? P.shell : j < 4 ? P.rose : i % 6 === 0 ? P.dim : P.fine), { seg: 24 });
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; s.rod([Math.cos(a) * R * 0.8, R * 0.26, Math.sin(a) * R * 0.8], [0, R * 0.8, 0], R * 0.025, P.metal, R * 0.02, 4); }
    s.lathe([0, R * 0.74, 0], [[0.01, 0], [R * 0.09, 0.02 * R], [R * 0.09, R * 0.14], [0.01, R * 0.18]], P.dark, { seg: 8 }); glow.box([R * 0.07, R * 0.04, R * 0.07], [0, R * 0.7, 0], L.gold);
  });
}

// ---------- the town's steps ----------
/** Points round the origin at `R` (a number or by angle), `n` of them, unevenly: the corners of a terrace. */
export function corners(r, R, n, rough = 0.09) {
  const at = typeof R === 'function' ? R : () => R;
  return Array.from({ length: n }, (_, i) => { const a = ((i + r.range(-0.25, 0.25)) / n) * TAU, out = at(a) * (1 + r.range(-rough, rough)); return [Math.cos(a) * out, Math.sin(a) * out]; });
}
/** A terrace's ground at `y`: a worn stone edge all along, then green. */
export function terraceTop(c, pts, y, inner = P.green) {
  const n = pts.length, ring = (k, up = 0) => [...pts, pts[0]].map(([x, z]) => [x * k, y + up, z * k]), rows = [ring(1.004, 0.9), ring(0.975, 0.9), ring(0.97, 0.05), ring(0.9, 0), ring(0.72, 0), ring(0.4, 0)];
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { const at = (r, t) => mix3(r[i], r[i + 1], t); c.s.quad(at(rows[j], q / 3), at(rows[j + 1], q / 3), at(rows[j + 1], (q + 1) / 3), at(rows[j], (q + 1) / 3), j < 2 ? P.edge : j === 2 ? P.stone : inner); }
}
export const mix3 = (a, b, t) => a.map((v, k) => mix(v, b[k], t));
