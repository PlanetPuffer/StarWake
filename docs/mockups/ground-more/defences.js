// Four new ground defences, each with a body of its own: the rocket truck, the pop-up gun, the repair rig and the flak
// battery. Two of the world's units to one of a drawing's; -z is ahead, y up from the ground. `pose(state, parts)`
// moves one and gives back its lights: { fire, glow, lamp, own: { piece: its own } }.
import { TAU, block, door, footing, ngon, pipe, plate, rungs, solid, stack, loft, stand } from '../ground-look/parts.js';
import { beam, curve } from './grow.js';

export const clamp = (v) => Math.min(1, Math.max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); }, mod = (a, b) => ((a % b) + b) % b;
const each = (n, off, f) => { for (let i = 0; i < n; i++) f(((i + off) / n) * TAU, i); };
/** A slab through x0 to x1 of a side view, `line` of [z, y]. */
export const slab = (k, line, x0, x1, o = {}) => solid(k, [x0, x1].map((x) => line.map(([z, y]) => [x, y, z])), { ends: ['body', 'body'], ...o });
/** A ring lying flat: outside and inside radii, from y0 to y1. */
export const hoop = (k, n, r0, r1, y0, y1, paint = 'metal') => stack(k, [[y0, ngon(n, r1)], [y0, ngon(n, r0)], [y1, ngon(n, r0)], [y1, ngon(n, r1)], [y0, ngon(n, r1)]], { paint, ends: [null, null] });

// ---------- running gear ----------

/** A track: `x` its middle, from z0 to z1, `w` wide, `h` high; its wheels show below a skirt. */
function track(k, x, z0, z1, w, h, wheels, s, { skirt = true, lift = 0 } = {}) {
  const q = h / 2, mid = lift + q, line = [[z0 + q * 0.5, lift + 0.03], [z1 - q * 0.5, lift + 0.03], [z1, mid - q * 0.2], [z1, mid + q * 0.35], [z1 - q * 0.6, lift + h], [z0 + q * 0.6, lift + h], [z0, mid + q * 0.35], [z0, mid - q * 0.2]];
  slab(k, line, x - w / 2, x + w / 2, { paint: 'dark', ends: ['dark', 'dark'] });
  const face = x + (s * w) / 2;
  for (let i = 0; i < wheels; i++) { const z = z0 + q + ((z1 - z0 - 2 * q) * i) / (wheels - 1); pipe(k, [face - s * 0.02, mid - q * 0.12, z], [face + s * 0.12, mid - q * 0.12, z], q * 0.78, { n: 9, paint: 'metal', cap: 'patch' }); pipe(k, [face + s * 0.1, mid - q * 0.12, z], [face + s * 0.2, mid - q * 0.12, z], q * 0.26, { n: 6, paint: 'dark' }); }
  if (skirt) slab(k, [[z0 - 0.1, mid + q * 0.3], [z1 + 0.1, mid + q * 0.3], [z1 + 0.1, lift + h + 0.14], [z0 - 0.1, lift + h + 0.14]], face - s * 0.1, face + s * 0.24, { paint: 'body' });
}
export const LINK = 0.42;
/** The links of tracks at `list` of [x, z0, z1, w, h, lift]: `top` those that run back over the wheels, or those on the ground. */
export const links = (list, top) => (k) => { for (const [x, z0, z1, w, h] of list) for (let z = z0 + 0.5; z < z1 - 0.7; z += LINK) block(k, [w + 0.1, 0.09, 0.2], [x, top ? h - 0.02 : 0.0, z], { paint: 'flesh' }); };

// ---------- the rocket truck ----------

const T_TRACK = [[-1.72, -4.5, 4.5, 0.95, 1.5], [1.72, -4.5, 4.5, 0.95, 1.5]];
function truckHull(k) {
  for (const s of [1, -1]) track(k, s * 1.72, -4.5, 4.5, 0.95, 1.5, 6, s);
  slab(k, [[-4.9, 0.95], [-4.2, 0.5], [4.3, 0.5], [4.8, 1.1], [4.7, 1.9], [-4.5, 1.9]], -1.2, 1.2, { paint: 'dark', ends: ['dark', 'dark'] });
  slab(k, [[-2.3, 1.6], [4.75, 1.6], [4.6, 2.05], [-2.3, 2.05]], -2.15, 2.15, { paint: 'body' });
  // The cab: a blunt wedge that leans into the road, a slit to see by, a shield behind it against its own rockets.
  slab(k, [[-5.0, 1.3], [-2.3, 1.3], [-2.1, 3.05], [-3.5, 3.2], [-4.35, 2.5]], -1.75, 1.75, { paint: (b, j) => (j === 3 ? 'patch' : 'body') });
  slab(k, [[-4.2, 2.6], [-3.6, 3.1], [-3.66, 3.18], [-4.28, 2.68]], -1.45, 1.45, { paint: 'glass', ends: ['glass', 'glass'] });
  for (const s of [1, -1]) {
    slab(k, [[-3.5, 2.35], [-2.7, 2.35], [-2.7, 2.8], [-3.35, 2.8]], s * 1.76, s * 1.8, { paint: 'glass', ends: ['glass', 'glass'] });
    block(k, [0.5, 0.24, 0.16], [s * 1.2, 1.62, -4.92], { paint: 'lamp' });
    block(k, [0.34, 0.5, 0.5], [s * 1.95, 1.62, -4.4], { paint: 'accent' });
    pipe(k, [s * 1.6, 2.0, -1.75], [s * 1.6, 3.5, -1.55], 0.16, { n: 7, paint: 'dark' });
    block(k, [0.7, 0.62, 1.7], [s * 1.75, 2.05, 2.9], { paint: 'patch', top: [0.92, 0.96], cut: 0.1 });
    k.detail(() => { for (const z of [2.4, 3.4]) block(k, [0.74, 0.66, 0.1], [s * 1.75, 2.05, z], { paint: 'metal' }); });
  }
  slab(k, [[-2.12, 2.0], [-1.9, 2.0], [-1.55, 3.7], [-1.7, 3.75]], -2.0, 2.0, { paint: 'accent' });
  k.detail(() => { for (const x of [-1.2, -0.4, 0.4, 1.2]) slab(k, [[-1.9, 2.05], [-1.72, 2.05], [-1.42, 3.5], [-1.5, 3.55]], x - 0.08, x + 0.08, { paint: 'dark', ends: ['dark', 'dark'] }); });
  // The arms its four feet hang on.
  for (const s of [1, -1]) for (const z of [-1.0, 4.4]) { beam(k, [[s * 1.6, 1.75, z], [s * 2.5, 1.9, z], [s * 2.95, 1.75, z]], [[0.44, 0.4], [0.4, 0.36], [0.34, 0.34]], { side: [0, 0, 1], paint: 'metal' }); pipe(k, [s * 2.95, 0.9, z], [s * 2.95, 2.1, z], 0.22, { n: 7, paint: 'dark', ends: [true, true] }); }
}
const truckFeet = (k) => { for (const s of [1, -1]) for (const z of [-1.0, 4.4]) { pipe(k, [s * 2.95, 0.2, z], [s * 2.95, 1.5, z], 0.13, { n: 6, paint: 'metal' }); stack(k, [[0, rect2(0.95, 0.95, s * 2.95, z)], [0.12, rect2(0.95, 0.95, s * 2.95, z)], [0.3, rect2(0.4, 0.4, s * 2.95, z)]], { paint: 'accent', ends: ['accent', 'metal'] }); } };
const rect2 = (w, d, x, z) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
function truckTurn(k) {
  stack(k, [[2.0, ngon(12, 1.65)], [2.3, ngon(12, 1.6)]], { paint: 'dark', ends: [null, 'metal'] });
  for (const s of [1, -1]) slab(k, [[0.1, 2.25], [2.0, 2.25], [1.85, 3.0], [1.2, 3.1]], s * 0.62, s * 0.86, { paint: 'accent', ends: ['accent', 'accent'] });
}
function truckBed(k) { // what the three racks sit on
  slab(k, [[-1.9, -0.5], [0.9, -0.62], [0.9, -0.32], [-1.9, -0.32]], -2.05, 2.05, { paint: 'metal' });
  pipe(k, [-1.0, -0.6, 0], [1.0, -0.6, 0], 0.3, { n: 8, paint: 'dark', ends: [true, true] });
  for (const x of [-1.5, 0, 1.5]) block(k, [0.7, 0.3, 1.1], [x, -0.34, 0], { paint: 'accent', top: [0.8, 0.8] });
  for (const s of [1, -1]) pipe(k, [s * 0.4, -0.35, -1.4], [s * 0.4, -0.95, -0.2], 0.13, { n: 6, paint: 'metal' });
}
/** One rack: four square tubes in a frame, a rocket's nose in each. */
function rack(k) {
  for (const x of [-0.29, 0.29]) for (const y of [0.0, 0.58]) {
    loft(k, [[-4.6, sq(x, y, 0.27)], [0.7, sq(x, y, 0.27)]], { paint: 'body', ends: [null, 'soot'] });
    loft(k, [[-4.6, sq(x, y, 0.27)], [-4.6, sq(x, y, 0.21)], [-4.2, sq(x, y, 0.2)]], { paint: (b) => (b ? 'soot' : 'patch'), ends: [null, 'soot'] });
    loft(k, [[-5.0, oct(x, y, 0.03)], [-4.62, oct(x, y, 0.13)], [-4.25, oct(x, y, 0.17)]], { paint: 'fire', ends: ['fire', null] });
  }
  for (const z of [-4.1, -2.2, -0.3]) loft(k, [[z - 0.14, sq(0, 0.29, 0.64)], [z + 0.14, sq(0, 0.29, 0.64)]], { paint: z === -4.1 ? 'accent' : 'metal', ends: ['dark', 'dark'] });
  k.detail(() => { for (const z of [-3.2, -1.2]) block(k, [0.5, 0.06, 0.9], [0, 0.86, z], { paint: 'patch' }); });
}
const sq = (x, y, r) => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
export const oct = (x, y, r, n = 6) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU; return [x + Math.sin(a) * r, y - Math.cos(a) * r]; });
const rockettruck = {
  name: 'Rocket truck', wide: 11,
  pieces: {
    hull: { draw: truckHull }, over: { draw: links(T_TRACK, true) }, under: { draw: links(T_TRACK, false) }, feet: { draw: truckFeet },
    turn: { draw: truckTurn, at: [0, 0, 1.9] }, lift: { draw: truckBed, on: 'turn', at: [0, 2.85, 1.5] },
    ...Object.fromEntries([0, 1, 2].map((i) => [`rack${i}`, { draw: rack, on: 'lift', at: [(i - 1) * 1.33, 0, 0] }])),
  },
  /** `drive` how far it has gone; `set` 0 packed to 1 standing on its feet with its racks fanned; `charge` before it fires; `kick`. */
  pose({ drive = 0, set = 0, yaw = 0, pitch = 0.75, charge = 0, kick = 0 }, p) {
    const m = mod(drive, LINK), up = ease(set * 1.6), fan = ease(set * 1.8 - 0.8);
    p.over.position.z = -m; p.under.position.z = m; // the lower links stand still while it goes over them
    p.feet.position.y = 1.4 * (1 - up);
    p.turn.rotation.y = yaw * up; p.lift.rotation.x = 0.02 + (pitch - 0.02) * up; p.lift.position.z = 0.16 * kick;
    for (let i = 0; i < 3; i++) { p[`rack${i}`].rotation.y = -(i - 1) * 0.36 * fan; p[`rack${i}`].position.set((i - 1) * (1.33 + 0.27 * fan), 0, 0); }
    return { fire: 0.7 + 5.5 * charge, lamp: 0.9 - 0.6 * up, glow: 0.7 };
  },
};

// ---------- the pop-up gun ----------

const LIP = 3.1;
function popRing(k) {
  stack(k, [[-1.4, ngon(8, 4.5)], [0.34, ngon(8, 4.2)], [0.62, ngon(8, 3.75)], [0.62, ngon(8, LIP)], [0.06, ngon(8, LIP - 0.05)]], { paint: (b, j) => (b === 3 ? 'dark' : b === 1 && j % 2 ? 'accent' : 'flesh'), ends: [null, 'soot'] });
  each(4, 0, (a) => stand(k, [0, 0, 0], [0, -a, 0], () => { block(k, [0.7, 0.34, 0.5], [0, 0.5, -3.95], { paint: 'dark', top: [0.8, 0.7] }); block(k, [0.36, 0.12, 0.1], [0, 0.62, -4.18], { paint: 'lamp' }); }));
  stand(k, [0, 0, 0], [0, 0.785 * 3, 0], () => { block(k, [1.5, 0.9, 1.2], [0, -0.1, -4.7], { paint: 'flesh', top: [0.86, 0.8], cut: 0.1 }); door(k, [0, -0.1, -5.28], 0.8); });
}
/** Half the lid, its hinge at x = 0 and its teeth at -LIP: thick, plated above, ribbed below, a strip of light along the seam. */
function popLid(k) {
  const L = LIP - 0.04, c = L * 0.4142;
  // One convex half, then the teeth stand on its edge.
  const half = [[0, c], [0, -c], [-(L - c), -L], [-L + 0.42, -L], [-L + 0.42, L], [-(L - c), L]];
  stack(k, [[-0.34, half], [0, half]], { paint: 'metal', ends: ['dark', 'body'] });
  for (const z of [-2.2, -0.75, 0.75, 2.2]) stack(k, [[-0.34, [[-L + 0.44, z - 0.6], [-L + 0.44, z + 0.6], [-L + 0.05, z + 0.4], [-L + 0.05, z - 0.4]]], [0, [[-L + 0.44, z - 0.6], [-L + 0.44, z + 0.6], [-L + 0.05, z + 0.4], [-L + 0.05, z - 0.4]]]], { paint: 'accent', ends: ['accent', 'accent'] });
  plate(k, [[-0.25, 0, 1.0], [-0.25, 0, -1.0], [-L + 0.6, 0, -2.4], [-L + 0.6, 0, 2.4]].reverse(), [0.04, 0.96], [0.04, 0.96], { rise: 0.16, paint: 'patch' });
  block(k, [0.7, 0.12, 0.7], [-1.5, 0.14, 0], { paint: 'accent' });
  for (const z of [-1.5, 0, 1.5]) block(k, [L - 0.8, 0.2, 0.24], [-L / 2 - 0.05, -0.52, z], { paint: 'metal' });
  block(k, [0.12, 0.12, 4.6], [-L + 0.5, -0.46, 0], { paint: 'fire' });
}
function popRam(k) { // the column it rises on, and the two arms that carry it
  for (const [y0, y1, r] of [[-5.5, 0.6, 1.25], [0.2, 1.7, 1.02], [1.5, 2.5, 0.8]]) { stack(k, [[y0, ngon(8, r)], [y1, ngon(8, r)]], { paint: 'metal', ends: [null, 'dark'] }); hoop(k, 8, r + 0.14, r, y1 - 0.22, y1, 'accent'); }
  stack(k, [[2.4, rect2(2.6, 1.4, 0, 0)], [2.8, rect2(2.6, 1.2, 0, 0)]], { paint: 'body', ends: ['dark', 'dark'] });
  for (const s of [1, -1]) {
    slab(k, [[-0.7, 2.5], [0.7, 2.5], [0.5, 4.2], [0.2, 4.6], [-0.2, 4.6], [-0.5, 4.2]], s * 1.05, s * 1.4, { paint: 'body', ends: ['body', 'body'] });
    pipe(k, [s * 0.9, 4.15, 0], [s * 1.6, 4.15, 0], 0.4, { n: 8, paint: 'metal', cap: 'accent' });
    pipe(k, [s * 1.22, 2.8, 0.95], [s * 1.22, 4.1, 0.5], 0.12, { n: 6, paint: 'metal' });
  }
}
function popGun(k) { // the breech and cradle: bare machinery, no house round it
  loft(k, [[-1.7, oct(0, 0, 0.62, 8)], [-0.9, oct(0, 0, 0.82, 8)], [0.9, oct(0, 0, 0.82, 8)], [1.3, oct(0, 0, 0.7, 8)]], { paint: 'body', ends: ['dark', 'metal'] });
  loft(k, [[1.25, sq(0, 0, 0.56)], [2.15, sq(0, 0, 0.5)]], { paint: 'dark', ends: ['dark', 'metal'] });
  for (const s of [1, -1]) { pipe(k, [s * 0.42, 0.8, 1.2], [s * 0.42, 0.72, -2.4], 0.2, { n: 7, paint: 'metal', ends: [true, true] }); slab(k, [[-1.6, -0.5], [-0.9, -0.95], [0.7, -0.95], [0.7, 0.3], [-0.9, 0.95], [-1.6, 0.6]], s * 0.84, s * 0.98, { paint: 'patch', ends: ['patch', 'patch'] }); }
  block(k, [0.5, 0.36, 0.9], [0, 0.86, 0.2], { paint: 'accent', top: [0.8, 0.8] });
}
function popTube(k) { // the barrel, that runs back as it fires
  loft(k, [[-4.4, oct(0, 0, 0.36, 9)], [-1.2, oct(0, 0, 0.5, 9)]], { paint: 'dark', ends: [null, null] });
  loft(k, [[-2.6, oct(0, 0, 0.54, 9)], [-1.4, oct(0, 0, 0.6, 9)]], { paint: 'metal', ends: ['dark', null] });
  for (const z of [-3.9, -3.4, -2.95]) loft(k, [[z - 0.1, oct(0, 0, 0.47, 9)], [z + 0.1, oct(0, 0, 0.47, 9)]], { paint: 'fire', ends: ['dark', 'dark'] }); // the coils that light before it fires
  // A brake as wide as the breech, slotted right through.
  for (const z of [-5.5, -5.05, -4.6]) loft(k, [[z, oct(0, 0, 0.66, 8)], [z + 0.26, oct(0, 0, 0.66, 8)]], { paint: z === -5.05 ? 'dark' : 'body', ends: ['metal', 'dark'] });
  loft(k, [[-5.45, oct(0, 0, 0.42, 8)], [-4.4, oct(0, 0, 0.42, 8)]], { paint: 'soot', ends: [null, null] });
  loft(k, [[-5.52, oct(0, 0, 0.44, 8)], [-5.515, oct(0, 0, 0.02, 8)]], { paint: 'soot', ends: [null, null] });
  loft(k, [[-5.54, oct(0, 0, 0.21, 8)], [-5.535, oct(0, 0, 0.02, 8)]], { paint: 'fire', ends: [null, null] });
}
const popup = {
  name: 'Pop-up gun', wide: 11,
  pieces: { ring: { draw: popRing }, lidr: { draw: popLid, at: [LIP - 0.02, 0.62, 0] }, lidl: { draw: popLid, at: [-LIP + 0.02, 0.62, 0], stood: [0, Math.PI, 0] }, ram: { draw: popRam }, gun: { draw: popGun, on: 'ram', at: [0, 4.15, 0] }, tube: { draw: popTube, on: 'gun' } },
  /** `up` 0 shut to 1 risen: the lid first, then the gun, its barrel straight up, then it lays; `charge`; `kick`. */
  pose({ up = 0, yaw = 0, pitch = 0.5, charge = 0, kick = 0 }, p) {
    const lid = ease(up / 0.4), rise = ease((up - 0.25) / 0.45), lay = ease((up - 0.68) / 0.32);
    p.lidr.rotation.z = -1.95 * lid; p.lidl.rotation.z = -1.95 * lid;
    p.ram.position.y = -10.4 * (1 - rise) - 0.4 * kick; p.ram.rotation.y = yaw * lay; p.ram.visible = rise > 0.01;
    p.gun.rotation.x = Math.PI / 2 + (pitch - Math.PI / 2) * lay; p.tube.position.z = 1.1 * kick;
    return { fire: 0.6 + 2.6 * lid * (1 - lay) + 5.5 * charge, lamp: 0.75, glow: 0.7 };
  },
};

// ---------- the repair rig ----------

const PODS = [[-2.5, -3.0], [2.5, -3.0], [-2.5, 3.0], [2.5, 3.0]], R_TRACK = PODS.map(([x, z]) => [x, z - 1.45, z + 1.45, 1.15, 1.15]);
function rigHull(k) {
  for (const [x, z] of PODS) { track(k, x, z - 1.45, z + 1.45, 1.15, 1.15, 3, Math.sign(x), { skirt: false }); block(k, [0.95, 0.4, 1.5], [x, 1.12, z], { paint: 'accent', top: [0.8, 0.7] }); }
  // Four legs down to them from a plate: it stands high and wide.
  for (const [x, z] of PODS) beam(k, [[x * 0.28, 2.15, z * 0.36], [x * 0.75, 2.1, z * 0.8], [x, 1.5, z]], [[1.0, 0.7], [0.9, 0.62], [0.7, 0.5]], { side: [0, 1, 0], paint: 'body' });
  stack(k, [[1.75, ngon(8, 1.9)], [2.4, ngon(8, 2.1)], [2.6, ngon(8, 1.8)]], { paint: 'body', ends: ['dark', 'dark'] });
  hoop(k, 12, 1.75, 1.3, 2.6, 2.8);
  // Spare plate in a rack at one end, a drum of cable at the other.
  for (let i = 0; i < 4; i++) stand(k, [-0.75 + i * 0.5, 2.0, 2.6], [0.12, 0, 0], () => block(k, [0.16, 1.5, 1.7], [0, 0, 0], { paint: i % 2 ? 'patch' : 'metal' }));
  block(k, [2.4, 0.3, 2.0], [0, 1.85, 2.6], { paint: 'dark' });
  pipe(k, [-0.9, 2.15, -2.5], [0.9, 2.15, -2.5], 0.62, { n: 9, paint: 'dark', ends: [true, true], cap: 'accent' });
}
function rigHouse(k) {
  slab(k, [[-1.2, 0], [2.3, 0], [2.6, 0.6], [2.4, 1.7], [0.2, 1.9], [-1.2, 1.4]], -1.45, 0.35, { paint: 'body' });
  slab(k, [[1.1, 0], [2.7, 0], [3.0, 0.5], [2.8, 1.5], [1.1, 1.5]], -1.55, 1.55, { paint: 'accent' }); // the weight that balances its arm
  // Its cab hangs out on one side, all glass ahead.
  slab(k, [[-2.0, 0.1], [0.2, 0.1], [0.2, 1.95], [-1.3, 1.95], [-2.0, 1.1]], -2.0, -1.0, { paint: (b, j) => (j === 3 ? 'glass' : 'patch'), ends: ['patch', 'patch'] });
  slab(k, [[-1.8, 0.75], [-0.2, 0.75], [-0.2, 1.7], [-1.25, 1.7], [-1.8, 1.05]], -2.04, -2.0, { paint: 'glass', ends: ['glass', 'glass'] });
  block(k, [0.5, 0.12, 0.5], [-0.6, 1.88, 1.0], { paint: 'dark' }); stack(k, [[2.0, shift(ngon(6, 0.2), -0.6, 1.0)], [2.4, shift(ngon(6, 0.16), -0.6, 1.0)]], { paint: 'lamp', ends: [null, 'lamp'] });
  for (const s of [0.55, 1.35]) slab(k, [[-1.0, 0.1], [0.9, 0.1], [0.2, 1.5], [-0.3, 1.5]], s - 0.12, s + 0.12, { paint: 'metal', ends: ['metal', 'metal'] }); // the boom's own feet
}
export const shift = (line, x, z) => line.map(([a, b]) => [a + x, b + z]);
/** A lattice arm out to -z: four chords and their braces. */
function lattice(k, long, a, b, paint) {
  const w = (t) => a + (b - a) * t, n = Math.round(long / 1.1);
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pipe(k, [x * w(0), y * w(0), 0], [x * w(1), y * w(1), -long], 0.12, { n: 4, paint });
  for (let i = 0; i < n; i++) { const [u, v] = [i / n, (i + 1) / n], s = i % 2 ? 1 : -1; for (const x of [-1, 1]) { pipe(k, [x * w(u), s * w(u), -long * u], [x * w(v), -s * w(v), -long * v], 0.075, { n: 4, paint }); } pipe(k, [s * w(u), w(u), -long * u], [-s * w(v), w(v), -long * v], 0.075, { n: 4, paint }); }
}
function rigBoom(k) { lattice(k, 5.4, 0.42, 0.3, 'accent'); pipe(k, [-0.5, 0, 0], [0.5, 0, 0], 0.34, { n: 8, paint: 'metal', ends: [true, true] }); pipe(k, [-0.45, 0, -5.4], [0.45, 0, -5.4], 0.36, { n: 8, paint: 'metal', ends: [true, true] }); pipe(k, [0, 0.3, -1.2], [0, 0.95, -4.2], 0.16, { n: 6, paint: 'metal' }); pipe(k, [0, 0.95, -4.1], [0, 0.45, -5.3], 0.09, { n: 5, paint: 'dark' }); }
function rigStick(k) { lattice(k, 4.1, 0.28, 0.2, 'accent'); block(k, [0.6, 0.6, 0.9], [0, -0.3, 0.35], { paint: 'dark' }); pipe(k, [-0.32, 0, -4.1], [0.32, 0, -4.1], 0.27, { n: 8, paint: 'metal', ends: [true, true] }); }
/** Its hand: three fingers round a torch. */
function rigHand(k) {
  loft(k, [[-0.55, oct(0, 0, 0.42, 8)], [0.1, oct(0, 0, 0.3, 8)]], { paint: 'body', ends: ['dark', 'dark'] });
  each(3, 0.5, (a) => { const p = (r, z) => [Math.sin(a) * r, Math.cos(a) * r, z]; beam(k, curve([p(0.36, -0.4), p(0.78, -0.95), p(0.66, -1.6), p(0.3, -1.95)]), [[0.26, 0.2], [0.28, 0.2], [0.2, 0.15], [0.08]], { paint: 'metal' }); });
  loft(k, [[-1.5, oct(0, 0, 0.09, 6)], [-0.5, oct(0, 0, 0.17, 6)]], { paint: 'dark', ends: ['fire', null] });
  loft(k, [[-1.62, oct(0, 0, 0.13, 6)], [-1.42, oct(0, 0, 0.13, 6)]], { paint: 'fire', ends: ['fire', 'fire'] });
}
/** Two stub arms at its front hold the next plate up like a shield. */
function rigPlate(k) {
  for (const s of [1, -1]) beam(k, [[s * 0.5, 0, 0], [s * 0.85, -0.25, -0.9], [s * 0.7, -0.5, -1.7]], [[0.32], [0.32], [0.28]], { paint: 'metal' });
  stand(k, [0, -0.7, -1.75], [-0.16, 0, 0], () => { block(k, [2.5, 1.5, 0.16], [0, 0, 0], { paint: 'patch', top: [0.94, 1] }); block(k, [0.5, 1.52, 0.2], [0, 0, 0], { paint: 'accent' }); });
}
const rig = {
  name: 'Repair rig', wide: 11,
  pieces: {
    hull: { draw: rigHull }, over: { draw: links(R_TRACK, true) }, under: { draw: links(R_TRACK, false) }, plate: { draw: rigPlate, at: [0, 2.0, -2.9] },
    house: { draw: rigHouse, at: [0, 2.8, 0] }, boom: { draw: rigBoom, on: 'house', at: [0.95, 1.4, 0] }, stick: { draw: rigStick, on: 'boom', at: [0, 0, -5.4] }, hand: { draw: rigHand, on: 'stick', at: [0, 0, -4.1] },
  },
  /** `drive` how far it has gone; `reach` 0 folded to 1 over its work; `yaw` its house; `weld` its torch. */
  pose({ drive = 0, reach = 0, yaw = 0, weld = 0, time = 0 }, p) {
    const m = mod(drive, LINK), r = ease(reach), w = weld * r;
    p.over.position.z = -m; p.under.position.z = m;
    p.house.rotation.y = yaw + 0.03 * w * Math.sin(time * 2.3);
    p.boom.rotation.x = 0.5 + 0.3 * r + 0.02 * w * Math.sin(time * 3.1); p.stick.rotation.x = -2.55 + 0.9 * r; p.hand.rotation.x = 0.9 - 0.85 * r + 0.06 * w * Math.sin(time * 5);
    p.plate.rotation.x = 0.06 * Math.sin(time * 0.9);
    return { fire: 0.5 + 6 * w, lamp: 0.55 + 0.9 * Math.max(0, Math.sin(time * 5)) ** 4, glow: 0.7 };
  },
};

// ---------- the flak battery ----------

const COLS = 5, WIDE = 1.5, AXLE = [0, 5.0, 0.7];
function batteryBase(k) {
  footing(k, 12, 6.4, 0.45, { deep: 1.6 });
  hoop(k, 16, 5.1, 4.6, 0.45, 0.68);
  for (const [a, w] of [[2.2, 3.4], [-2.2, 3.4], [0.95, 2.6], [-0.95, 2.6]]) stand(k, [0, 0, 0], [0, -a, 0], () => { block(k, [w, 1.5, 0.8], [0, -0.3, -6.35], { paint: 'flesh', top: [0.94, 0.55], cut: 0.12 }); });
  stand(k, [0, 0, 0], [0, Math.PI, 0], () => { for (const x of [-1.1, 0, 1.1]) block(k, [0.9, 0.7, 0.9], [x, 0.3, -5.9], { paint: x ? 'patch' : 'accent', top: [0.92, 0.92] }); });
}
function batteryTurn(k) {
  stack(k, [[0.66, ngon(12, 4.9)], [1.05, ngon(12, 4.75)]], { paint: 'dark', ends: [null, 'metal'] });
  for (const s of [1, -1]) {
    const x = s * 4.35, foot = (z) => beam(k, [[x, 1.0, z], [x * 0.995, 3.0, (z + 0.7 * 1.2) / 2.2], [x * 0.99, 5.0, 0.7]], [[0.75, 0.6], [0.66, 0.55], [0.8, 0.6]], { side: [0, 0, 1], paint: 'body' });
    foot(-2.2); foot(3.4);
    slab(k, [[-1.3, 1.6], [2.6, 1.6], [2.2, 2.2], [-0.9, 2.2]], x - 0.16, x + 0.16, { paint: 'accent', ends: ['accent', 'accent'] });
    pipe(k, [x - s * 0.5, 5.0, 0.7], [x + s * 0.6, 5.0, 0.7], 0.72, { n: 10, paint: 'metal', cap: 'accent' });
    block(k, [1.0, 1.2, 1.5], [s * 4.15, 1.0, 0.6], { paint: 'patch', top: [0.9, 0.85], cut: 0.12 }); // the motors that lift it
    // The masts its shells go up by, behind.
    for (const q of [-0.42, 0.42]) block(k, [0.16, 6.4, 0.2], [s * 3.45 + q, 1.0, 4.35], { paint: 'metal' });
    for (const y of [2.6, 4.6, 7.2]) block(k, [1.1, 0.16, 0.3], [s * 3.45, y, 4.35], { paint: 'accent' });
  }
  block(k, [8.0, 0.3, 1.5], [0, 1.0, 3.9], { paint: 'dark' });
  k.detail(() => { for (const s of [1, -1]) rungs(k, [s * 4.72, 1.4, 2.1], 7, 0.42, 0.5, s > 0 ? -Math.PI / 2 : Math.PI / 2); });
}
/** What holds the ten barrels: two girders and the toothed arcs it is lifted by. */
function batteryCradle(k) {
  const w = COLS * WIDE;
  for (const [z, h] of [[-0.55, 2.7], [1.25, 2.5]]) block(k, [w + 0.3, h, 0.55], [0, -h / 2, z], { paint: 'body', top: [1, 1], cut: 0.16 });
  block(k, [w + 0.1, 0.5, 2.2], [0, -1.6, 0.35], { paint: 'accent' });
  for (const s of [1, -1]) {
    slab(k, [[-0.8, 0.9], [0.9, 0.9], [1.9, -0.4], [1.5, -2.0], [0.2, -2.6], [-0.9, -1.7]], s * (w / 2 + 0.18), s * (w / 2 + 0.42), { paint: 'metal', ends: ['metal', 'metal'] });
  }
}
/** Two barrels of the ten, one over the other: sleeve, slits that show their heat, a flared mouth. */
function barrels(k) {
  for (const y of [-0.62, 0.62]) {
    const o = (r, n = 8) => oct(0, y, r, n);
    loft(k, [[-7.6, o(0.24)], [-3.2, o(0.31)], [-0.4, o(0.36)]], { paint: 'dark', ends: [null, null] });
    loft(k, [[-3.5, o(0.42)], [-0.9, o(0.46)]], { paint: 'metal', ends: ['dark', null] });
    for (const a of [0.25, 0.5, 0.75, 1]) { const [x, q] = [Math.sin(a * TAU + 0.4) * 0.44, Math.cos(a * TAU + 0.4) * 0.44]; pipe(k, [x, y + q, -3.35], [x, y + q, -1.1], 0.08, { n: 4, paint: 'vein' }); }
    loft(k, [[-8.35, o(0.44)], [-8.2, o(0.46)], [-7.5, o(0.28)]], { paint: (b) => (b ? 'metal' : 'patch'), ends: [null, null] });
    loft(k, [[-8.35, o(0.44)], [-8.3, o(0.3)], [-7.9, o(0.22)]], { paint: 'fire', ends: [null, 'fire'] });
    loft(k, [[-5.7, o(0.37)], [-5.3, o(0.37)]], { paint: 'vein', ends: ['dark', 'dark'] });
  }
}
/** The ten breech blocks on one bar, that drops open. */
function breech(k) {
  block(k, [COLS * WIDE + 0.2, 0.34, 0.4], [0, -0.17, 0.1], { paint: 'dark' });
  for (let i = 0; i < COLS; i++) for (const y of [0.35, 1.55]) loft(k, [[0, oct((i - 2) * WIDE, y, 0.5, 8)], [0.7, oct((i - 2) * WIDE, y, 0.46, 8)], [0.95, oct((i - 2) * WIDE, y, 0.26, 8)]], { paint: 'patch', ends: ['vein', 'accent'] });
  for (let i = 0; i < COLS; i++) block(k, [0.3, 2.0, 0.3], [(i - 2) * WIDE, 0, 0.3], { paint: 'metal' });
}
const hoist = (k) => { for (const s of [1, -1]) { block(k, [1.0, 0.16, 1.5], [s * 3.45, 0, 3.6], { paint: 'dark' }); for (const x of [-0.26, 0.26]) loft(k, [[2.95, oct(s * 3.45 + x, 0.4, 0.06)], [3.35, oct(s * 3.45 + x, 0.4, 0.22)], [4.2, oct(s * 3.45 + x, 0.4, 0.22)]], { paint: (b) => (b ? 'patch' : 'accent'), ends: ['accent', 'metal'] }); } };
const flakbattery = {
  name: 'Flak battery', wide: 17,
  pieces: {
    base: { draw: batteryBase }, turn: { draw: batteryTurn }, cradle: { draw: batteryCradle, on: 'turn', at: AXLE },
    ...Object.fromEntries(Array.from({ length: COLS }, (_, i) => [`pair${i}`, { draw: barrels, on: 'cradle', at: [(i - 2) * WIDE, 0, 0], own: true }])),
    breech: { draw: breech, on: 'cradle', at: [0, -0.95, 1.55], own: true }, hoist: { draw: hoist, on: 'turn' },
  },
  /** `lit` 0 to 1 its barrels lighting in turn; `kick` as all go; `cool` 1 just fired to 0 ready: tipped up, breeches open, glowing. */
  pose({ yaw = 0, pitch = 0.45, lit = 0, kick = 0, cool = 0, time = 0 }, p) {
    const open = ease(cool * 6) * ease((1 - cool) * 14), own = {};
    p.turn.rotation.y = yaw; p.cradle.rotation.x = pitch;
    for (let i = 0; i < COLS; i++) { p[`pair${i}`].rotation.y = -(i - 2) * 0.05; p[`pair${i}`].position.z = 1.3 * kick; own[`pair${i}`] = { fire: 0.04 + 3.2 * ease((lit * COLS - i) * 2), glow: 0.06 + 0.62 * cool ** 1.4 }; }
    p.breech.rotation.x = 1.75 * open; own.breech = { fire: 0, glow: 0.06 + 0.5 * cool };
    p.hoist.position.y = 1.3 + 4.4 * (open ? 0.5 - 0.5 * Math.cos(time * 2.1) : 0);
    return { fire: 0.3, lamp: 0.7, glow: 0.7, own };
  },
};
export const DEFENCES = { rockettruck, popup, rig, flakbattery };
