// A convoy's vehicles (gen/convoys.js), drawn into the kit (kit.js): plain working machines, their loads first. One
// frame carries all four, a box spine between two sills, with iron cradles that clamp whatever rides on it: cut-cornered
// crates of goods, or round tanks of fuel. The trucks run on short fat tracks under hoods; the wagons each drive
// themselves, on shoes that clasp the one thick rail (render/convoy.js RAIL). -z is ahead, y up from the ground.
import { block, loft, ngon, pipe, plate, solid, stack, stand } from './groundparts.js';

/** A solid across the vehicle from `x0` to `x1`, its outline `line` of [z, y]. */
const slab = (k, line, x0, x1, o = {}) => solid(k, [x0, x1].map((x) => line.map(([z, y]) => [x, y, z])), { ends: ['body', 'body'], ...o });
const SIDES = [1, -1];

// ---------- what they share ----------

/** The spine and the sills from z0 to z1; between a truck's tracks (`slung`), what drives it. */
function frame(k, z0, z1, slung) {
  const mid = (z0 + z1) / 2, long = z1 - z0, gap = slung ? 0.8 : 1.6;
  block(k, [1.0, 0.42, long], [0, 0.8, mid], { paint: 'dark' });
  if (slung) block(k, [2.1, 0.5, gap * 2], [0, 0.3, 0], { paint: 'dark', cut: 0.1 });
  for (const s of SIDES) {
    block(k, [0.36, 0.62, gap * 1.7], [s * 1.28, 0.38, 0], { paint: 'patch', cut: 0.08 });
    block(k, [0.32, 0.36, long], [s * 1.3, 0.98, mid], { cut: 0.07 });
  }
  block(k, [2.6, 0.12, long - 0.1], [0, 1.2, mid], { paint: 'dark' });
}

/** An iron cradle across the frame at `z`, its horns `h` high, a latch on each. */
function cradle(k, z, h) {
  block(k, [3.0, 0.22, 0.3], [0, 1.02, z], { paint: 'metal' });
  for (const s of SIDES) {
    slab(k, [[z - 0.17, 1.05], [z + 0.17, 1.05], [z + 0.12, h], [z - 0.12, h]], s * 1.37, s * 1.55, { paint: 'metal', ends: ['metal', 'metal'] });
    block(k, [0.12, 0.3, 0.42], [s * 1.53, h - 0.55, z], { paint: 'accent' });
  }
}

/** A hood over running gear at `z`, `half` long each way, its skirts hanging to 0.74 on both sides. */
function hood(k, z, half) {
  const low = 0.74;
  block(k, [2.9, 0.2, half * 2], [0, 1.0, z], { paint: 'dark' });
  for (const s of SIDES) {
    slab(k, [[z - half, 0.86], [z - half + 0.34, low], [z + half - 0.34, low], [z + half, 0.86], [z + half, 1.3], [z - half, 1.3]], s * 1.4, s * 1.55);
    block(k, [0.06, 0.34, half * 0.9], [s * 1.57, low + 0.24, z], { paint: 'patch' });
    k.detail(() => { for (const d of [-1, 1]) block(k, [0.08, 0.1, 0.1], [s * 1.57, 1.1, z + d * half * 0.7], { paint: 'metal' }); });
  }
}

/** Where it drives and looks from: no cab, a sealed block to one side, `h` high, a slit in its slope; on a truck, a low step with its coolant drum beside it. */
function front(k, z0, z1, h) {
  const long = z1 - z0, brow = Math.min(z0 + 0.95, z1 - 0.45); // where its roof begins, over its slope
  slab(k, [[z0 + 0.1, 0.55], [z1, 0.55], [z1, 1.38], [z0 + 0.42, 1.38], [z0, 1.1]], -1.5, 1.5, { paint: 'patch', ends: ['patch', 'patch'] });
  slab(k, [[z0 + 0.24, 1.3], [z1, 1.3], [z1, h], [brow, h], [z0 + 0.24, h - 0.4]], -1.5, 0.1);
  block(k, [0.3, 0.06, (z1 - brow) * 0.9], [-0.35, h, (brow + z1) / 2], { paint: 'accent' });
  if (long > 1.5) {
    pipe(k, [0.82, 1.68, z0 + 0.7], [0.82, 1.68, z1 - 0.25], 0.42, { n: 8, paint: 'metal', ends: [true, true], cap: 'dark' });
    for (const q of [0.3, 0.72]) block(k, [1.0, 0.8, 0.14], [0.82, 1.36, z0 + long * q + 0.15], { paint: 'dark' });
  }
  block(k, [0.95, 0.24, 0.12], [-0.72, h - 0.66, z0 + 0.22], { paint: 'dark' });
  block(k, [0.5, 0.08, 0.06], [-0.88, h - 0.58, z0 + 0.15], { paint: 'lamp' });
  block(k, [0.26, 0.34, 0.26], [-1.2, h, z1 - 0.25], { paint: 'dark' });
}

// ---------- what they carry ----------

/** A crate from z0 to z1, `top` high, its corners cut, its sides and lid ribbed in the other of the two paints; the pale ones' lids marked with one bar. */
function crate(k, z0, z1, top, paint) {
  const outline = (q) => {
    const w = (2.66 - q) / 2, h = (top - 1.32 - q) / 2, y = (top + 1.32) / 2, c = 0.22;
    return [[-w + c, -h], [w - c, -h], [w, -h + c], [w, h - c], [w - c, h], [-w + c, h], [-w, h - c], [-w, -h + c]].map(([a, b]) => [a, b + y]);
  };
  const box = loft(k, [[z0, outline(0.1)], [z0 + 0.08, outline(0)], [z1 - 0.08, outline(0)], [z1, outline(0.1)]], { paint, ends: [paint, paint] });
  const [left, lid, right] = [2, 4, 6];
  for (const face of [left, right, lid]) for (let i = 0; i < 3; i++) {
    plate(k, box.face(1, face), [0.08, 0.92], [0.05 + (i * 0.92) / 3, 0.02 + ((i + 1) * 0.92) / 3], { paint: face === lid && i === 1 && paint === 'patch' ? 'accent' : paint === 'body' ? 'patch' : 'body', rise: 0.05 });
  }
}

/** Crates between each two of the cradles at `spots`, `top` high, the cradles' horns `horns`. */
function goods(k, spots, top, horns) {
  for (let i = 0; i < spots.length - 1; i++) crate(k, spots[i] + 0.1, spots[i + 1] - 0.1, top, i % 2 ? 'patch' : 'body');
  for (const z of spots) cradle(k, z, horns);
}

const LATITUDES = [-0.98, -0.8, -0.42, -0.12, 0.2, 0.56, 0.86, 0.985], BELT = 3; // a tank's rows, and the band painted round it
/** A round tank `r` across its half about (0, y, z): pale, a painted belt round it and a strap over its top (a round cap there made an eye of it from the air), held in a ring on four legs. */
function tank(k, y, z, r) {
  stand(k, [0, y, z], [0, 0, 0], () => {
    stack(k, LATITUDES.map((q) => [q * r, ngon(12, r * Math.sqrt(1 - q * q))]), { paint: (i) => (i === BELT ? 'accent' : i === 0 ? 'dark' : 'patch'), ends: ['dark', 'patch'] });
    const [low, high] = [-0.4 * r, -0.22 * r];
    stack(k, [[low, r], [low, r * 1.1], [high, r * 1.1], [high, r]].map(([h, q]) => [h, ngon(12, q)]), { paint: 'metal', ends: [null, null] });
    const half = 0.17 * r, over = (n, q) => { const a = (n / 8 - 0.5) * 2.9; return [Math.sin(a) * r * q, Math.cos(a) * r * q]; };
    solid(k, Array.from({ length: 9 }, (_, n) => {
      const [[x0, y0], [x1, y1]] = [over(n, 0.97), over(n, 1.06)];
      return [[x0, y0, -half], [x1, y1, -half], [x1, y1, half], [x0, y0, half]];
    }), { paint: 'accent', ends: ['dark', 'dark'] });
  });
  for (const s of SIDES) for (const d of [-0.62, 0.62]) block(k, [0.22, y - 0.25 * r - 1.1, 0.22], [s * r * 0.86, 1.1, z + d * r * 0.86], { paint: 'metal' });
}

// ---------- the trucks ----------

const TRACKS = SIDES.flatMap((s) => [[s * 0.82, -4.05, -1.05], [s * 0.82, 1.05, 4.05]]), TRACK = [1.2, 0.95]; // four short fat units, [x, from, to] each; how wide and high
function truck(k, load) {
  frame(k, -3.9, 4.15, true);
  const [w, h] = TRACK;
  for (const [x, a, b] of TRACKS) {
    slab(k, [[a + 0.62, 0.04], [b - 0.62, 0.04], [b, 0.5], [b - 0.2, h], [a + 0.2, h], [a, 0.5]], x - w / 2, x + w / 2, { paint: 'dark', ends: ['dark', 'dark'] });
    const o = x + Math.sign(x) * (w / 2 + 0.02);
    slab(k, [[a + 0.8, 0.18], [b - 0.8, 0.18], [b - 0.4, 0.5], [a + 0.4, 0.5]], o, o + Math.sign(x) * 0.06, { paint: 'metal', ends: ['metal', 'metal'] });
    for (const [z, y] of [[a + 0.3, 0.24], [b - 0.3, 0.24]]) block(k, [w + 0.06, 0.12, 0.26], [x, y, z], { paint: 'metal' });
  }
  hood(k, -2.54, 1.66);
  hood(k, 2.54, 1.6);
  front(k, -4.2, -1.5, 2.05);
  block(k, [2.3, 0.36, 0.2], [0, 0.84, 4.12], { paint: 'dark' });
  block(k, [0.5, 0.09, 0.06], [-0.8, 1.0, 4.23], { paint: 'lamp' });
  load();
}

// ---------- the wagons ----------

/** The one rail a wagon rides (render/convoy.js draws it, as much bigger as its wagons stand): its head's half width, its top and its underside, and its web's half width. */
export const RAIL = Object.freeze({ half: 0.63, top: 0.745, neck: 0.55, web: 0.385 });
const LOOSE = [0.05, 0.015, 0.03]; // the shoe's play round its head: at its sides, over it and under it
/** What clasps the rail at `z`: a pad on its head, a jaw down each side and a lip under it. It passes over the rail's own clamps. */
function shoe(k, z) {
  const half = RAIL.half + LOOSE[0], top = RAIL.top + LOOSE[1], under = RAIL.neck - LOOSE[2];
  block(k, [2 * half + 0.5, 0.2, 2.7], [0, top + 0.02, z], { paint: 'dark' });
  for (const s of SIDES) {
    block(k, [0.2, top + 0.1 - 0.42, 2.5], [s * (half + 0.12), 0.42, z], { paint: 'metal' });
    block(k, [0.3, under - 0.44, 2.4], [s * (half - 0.08), 0.42, z], { paint: 'metal' });
    for (const d of [-0.8, 0.8]) block(k, [0.5, 0.36, 0.4], [s * 1.12, 0.66, z + d], { paint: 'metal' });
  }
}
function wagon(k, load) {
  frame(k, -4.95, 4.95, false);
  for (const z of [-3.3, 3.3]) {
    hood(k, z, 1.62);
    shoe(k, z);
  }
  front(k, -5.2, -4.3, 2.3);
  block(k, [2.5, 0.9, 0.3], [0, 1.1, 4.95], { cut: 0.1 });
  block(k, [0.5, 0.09, 0.06], [-0.8, 1.6, 5.12], { paint: 'lamp' });
  load();
}

const TRUCK_REACH = 5.4202314752800005;
/**
 * The four vehicles, by their plans' designs (gen/shipplan.js), as ground.js GROUND has a defence: `foot` the height of
 * their middle over the ground they stand on, `reach` the radius their size goes by, and `deck` the top of their load,
 * where a flak gun rides.
 */
export const VEHICLES = Object.freeze({
  hauler: { foot: 1.2, reach: TRUCK_REACH, deck: 2.8, draw: (k) => truck(k, () => goods(k, [-1.2, 0.52, 2.24, 3.96], 2.8, 2.3)) },
  tanker: { foot: 1.2, reach: TRUCK_REACH, deck: 3.8, draw: (k) => truck(k, () => {
    for (const z of [0.02, 2.72]) tank(k, 2.5, z, 1.27);
    for (const z of [-1.3, 1.37, 4.0]) cradle(k, z, 1.9);
  }) },
  'box car': { foot: 1, reach: 7.25, deck: 4.1, draw: (k) => wagon(k, () => goods(k, [-4.1, -2.0, 0.1, 2.2, 4.65], 3.95, 2.75)) },
  'tank car': { foot: 1, reach: 7.5, deck: 4.1, draw: (k) => wagon(k, () => {
    for (const z of [-2.75, 0.15, 3.05]) tank(k, 2.6, z, 1.4);
    for (const z of [-4.2, -1.3, 1.6, 4.5]) cradle(k, z, 1.95);
  }) },
});
