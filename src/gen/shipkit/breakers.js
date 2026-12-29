// The Hegemony's vehicles, Breakers (the attack on your base; vehicleparts.js has their state's dials): brutal. A ram for a
// prow, four great track pods, a furnace showing through their sides, and one huge gun. Numbers are game units.
import { TAU, slab } from './groundparts.js';
import { TUBES, belt, dish, ease, lifts, loaded, openCoils, posed, stoodUp, tracker, trackerAt, yaws } from './vehicleparts.js';
import { LAMPS, RAILS, bothRockets, railLamps, railMuzzles, railsUp } from './rails.js';
import { ARMS, wallArms } from './wallarms.js';

/** A pod's numbers at the light hull's size; `u` times that on the heavy one. */
const POD = { wide: 2.1, long: 2.75, wheel: 1.45 };
/** A pod's belt in a side view, its middle at `z`, running round from its nose down, back and up; the run under the armour is not drawn. */
const beltOf = (z, L, u) => [[z - L, 1.95 * u], [z - L * 0.62, 0], [z + L * 0.66, 0], [z + L, 1.15 * u], [z + L * 0.72, 2.75 * u], [z - L * 0.6, 3.0 * u]];
const RUNS = [0, 1, 2, 3, 5], CLEAT = 0.78; // units between two cleats, about

/** The pods, a pair at each z of `at`, `X` out: a cleated belt round a raked frame, under its own armour, the wheel that drives it in its side; the armour of those `raised` stands higher. */
export function pods(b, { at, X, u = 1, raised = [] }) {
  const { bl, pair, move, rod, box, detail } = b, w = POD.wide * u, L = POD.long * u, R = POD.wheel * u, out = X + w / 2;
  at.forEach((z, n) => {
    const up = raised.includes(n) ? 0.4 : 0;
    pair((s) => slab(b, beltOf(z, L, u), s * (X - w / 2), s * out, { paint: 'soot', ends: ['dark', 'dark'] }));
    move([out, R, z], posed((turn, _, s) => { turn[0] = -s.walk / R; }), () => {
      rod([out - 0.1, R, z], [out + 0.2, R, z], 1.02 * u, { seg: 10, paint: 'metal', both: true });
      rod([out + 0.1, R, z], [out + 0.34, R, z], 0.42 * u, { seg: 8, paint: 'accent', both: true });
      detail(() => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bl([0.14, 0.3 * u, 0.3 * u], [out + 0.24, R + Math.cos(a) * 0.72 * u, z + Math.sin(a) * 0.72 * u], { rot: [a, 0, 0] }); } });
    }, {});
    box([w + 0.5, 1.15 * u + up, L * 1.75], [X, 2.75 * u + up / 2, z + 0.1], { nose: [0.94, 0.55], tail: [0.94, 0.7], drop: [-0.2, -0.1], cut: 0.2 });
    box([w + 0.1, 0.32, L * 1.05], [X, 3.14 * u + up + (u - 1) * 0.1, z + 0.15], { paint: 'patch', cut: 0.1 });
    bl([w + 0.62, 0.5 * u, 0.55 * u], [X, 2.6 * u, z - L * 0.62], { paint: 'accent', cut: 0.1 });
    bl([0.24, 0.95 * u, L * 0.85], [out + 0.24, 2.15 * u, z + 0.2], { paint: 'patch', cut: 0.06, rot: [0, 0, -0.12] });
    bl([0.12, 0.22, 0.7 * u], [out + 0.24, 2.95 * u, z - L * 0.45], { paint: 'lamp' });
  });
  // The cleats of them all, a moving part for each straight run of the belts: it slides on by one cleat and starts again.
  detail(() => {
    for (const i of RUNS) {
      const line = beltOf(0, L, u), [p, q] = [line[i], line[(i + 1) % line.length]], dz = q[0] - p[0], dy = q[1] - p[1], n = Math.max(1, Math.round(Math.hypot(dz, dy) / CLEAT / u)), a = Math.atan2(dy, dz), step = CLEAT * u;
      move([0, 0, 0], posed((_, slide, s) => { const t = (((s.walk / step) % 1) + 1) % 1; slide[1] = (dy / n) * t; slide[2] = (dz / n) * t; }), () => {
        for (const z of at) for (let j = 0; j < n; j++) bl([w + 0.16, 0.2, 0.36 * u], [X, p[1] + (dy * j) / n, z + p[0] + (dz * j) / n], { paint: 'metal', rot: [-a, 0, 0] });
      }, {});
    }
  });
}

const STERN = 6.4;
/**
 * Their light hull at each length it is built: how much further its `bow` and its `stern` stand out and how much wider it is to either side (`wide`) than the tank's, where its `pods` are, its struts to them, its ram's `teeth`, and its `furnace` slats between
 * two pods; `deck`: what lies on the length the longer one has more of ([from, to] of its plates).
 */
const LIGHT = Object.freeze({
  tank: { bow: 0, stern: 0, wide: 0, pods: [-3.75, 3.85], struts: [-3.6, 3.7], teeth: [0.75, 1.55, 2.35], furnace: [0.05] },
  flaktank: { bow: -2, stern: -1, wide: 0, pods: [-2.75, 2.85], struts: [-2.6, 2.7], teeth: [0.75, 1.55, 2.35], furnace: [] },
  rack: { bow: -1.2, stern: -0.4, wide: 1.4, pods: [-3.3, 3.4], struts: [-3.15, 3.25], teeth: [0.75, 1.55, 2.35, 3.15, 3.95], furnace: [0.05] },
  siegegun: { bow: 3, stern: 3, wide: 0, pods: [-6.9, -0.35, 6.85], struts: [-6.8, -0.35, 6.7], teeth: [0.75, 1.55, 2.35], furnace: [-3.62, 3.25], deck: [-5.3, -2.6] },
});
/** Their light hull, which any of the mounts below stands on, its deck flat behind the ram. */
const body = ({ bow, stern, wide, pods: at, struts, teeth, furnace, deck = null }) => (b) => {
  const { hull, plate, box, bl, pair, vent, rod, hose, detail, drum, row } = b, F = -bow, A = STERN + stern;
  const h = hull([[F - 6.4, 1.9 + wide, 0.7, 0.7, 0, 2.2], [F - 4.7, 2.4 + wide, 1.25, 1.05, 0, 2.3], [A - 1.5, 2.45 + wide, 1.35, 1.05, 0, 2.3], [A, 2.1 + wide, 0.9, 0.85, 0, 2.4]], { section: 'belt', steps: 2, ends: ['dark', 'dark'] });
  for (const [z0, z1] of [[-5.8, -4.2], [-4.1, -2.4]]) plate(h, [F + z0, F + z1], [0, 2.8], { rise: 0.07, lift: 0.14, both: true });
  for (const z of struts) { rod([1.6 + wide, 1.7, z], [3.2 + wide, 1.6, z], 0.55, { both: true, seg: 8 }); bl([1.6, 0.5, 1.7], [2.6 + wide, 2.75, z], { cut: 0.12 }); }
  // The ram, its teeth to either side.
  pair((s) => slab(b, [[-9.1, 0.75], [-8.2, 0.35], [-6.0, 0.7], [-5.6, 3.1], [-6.5, 3.15], [-8.0, 2.0]].map(([z, y]) => [F + z, y]), s * 0.02, s * (2.9 + wide), { paint: 'body', ends: ['patch', 'patch'] }));
  teeth.forEach((x, i) => box([0.52, 0.75, 2.3], [x, 1.25, F - 8.9], { paint: i % 2 ? 'metal' : 'accent', nose: [0.35, 0.3], cut: 0.08, both: true }));
  pair((s) => slab(b, [[-9.7, 1.0], [-7.6, 0.2], [-5.6, 0.8], [-5.3, 3.5], [-6.4, 3.55]].map(([z, y]) => [F + z, y]), s * (2.9 + wide), s * (3.35 + wide), { paint: 'patch', ends: ['patch', 'patch'] }));
  vent([3.6 + 2 * wide, 0.45], [0, 2.72, F - 7.1], { rot: [0.72, 0, 0], slats: 3 });
  // The furnace between the pods, its slats at either flank, and its pipes.
  for (const z of furnace) {
    vent([1.7, 1.05], [2.5 + wide, 2.2, z], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.34 });
    detail(() => hose([[1.95, 1.4, -1.25], [2.75, 1.25, -0.35], [2.75, 1.25, 0.55], [1.95, 1.4, 1.35]].map(([x, y, q]) => [x + wide, y, z + q]), 0.15, { paint: 'metal' }));
  }
  if (deck) { // plates over the length it has more of, a walk of bolts down either edge, and its spare cleats
    const [z0, z1] = deck, mid = (z0 + z1) / 2;
    plate(h, [z0, mid - 0.06], [0, 2.8], { rise: 0.07, lift: 0.14, both: true }); plate(h, [mid + 0.06, z1], [0, 2.8], { rise: 0.07, lift: 0.14, both: true, paint: 'patch' });
    row([1.5, 3.72, z0 + 0.3], [1.5, 3.72, z1 - 0.3], 5, [0.18, 0.24, 0.18]);
  }
  // Its stern: two throats.
  drum([1.15 + wide / 2, 2.35], [[A - 0.12, 0.001, 0.001, 'fire', 0.9], [A - 0.1, 0.5, 0.46, 'fire', 0.5], [A + 0.45, 0.62, 0.56, 'soot']], { seg: 10, both: true });
  drum([1.15 + wide / 2, 2.35], [[A - 0.4, 0.8, 0.72, 'dark'], [A + 0.45, 0.74, 0.68, 'metal'], [A + 0.45, 0.6, 0.55, 'soot']], { seg: 10, both: true });
  pods(b, { at, X: 3.75 + wide });
};

/** Two stacks at the back corners of the deck, hot inside. */
function stacks({ box, bl, vent }, x, y, z) {
  box([1.0, 1.7, 1.5], [x, y + 0.5, z], { rot: [-0.45, 0, 0], cut: 0.16, paint: 'dark', tail: [0.85, 0.85] });
  vent([0.68, 1.05], [x, y + 0.86, z + 0.76], { rot: [0.45, Math.PI, 0], slats: 3, deep: 0.16, frame: 'metal' });
  bl([1.06, 0.26, 0.3], [x, y + 1.15, z - 0.35], { paint: 'accent', rot: [-0.45, 0, 0] });
}

/** Their heavy hull: where its ring and its deck are, its `pods` and how far `out`, its light gun, its `stacks` and its engine house, its furnace slats; `bow`, `stern` as the light one's. */
const HEAVY = { ring: 1.2, deck: 5.1, bow: 0, stern: 0, pods: [-8.6, 0.2, 9.0], raised: [1], out: 5.0, light: [-4.9, 5.4, -8.2], lightSize: 1.2, stacks: [9.0, 11.0], house: [9.7, 4.6], furnace: [4.6, -4.2] };
/** …and a quarter longer, on four pods a side, as a battle has it: `aft` is what stands on the deck behind the ring. */
const LONG = { ...HEAVY, bow: 3.7, stern: 3.7, pods: [-12.3, -3.95, 4.4, 12.7], raised: [1, 2], light: [-4.9, 5.4, -11.9], stacks: [10.7, 12.7, 14.7], house: [12.3, 6.8], furnace: [8.5, 0.2, -8.1] };
/** A plough across it where the light one has a ram, an engine house with its stacks behind the ring, a light gun of its own. */
const heavy = ({ ring: Z, bow, stern: A, pods: at, raised, out, light, lightSize, stacks: hot, house, furnace, aft = null }) => (b) => {
  const { hull, plate, box, bl, pair, vent, rod, drum, row, detail, hose } = b, F = -bow, more = bow + A;
  const h = hull([[F - 11, 2.4, 0.9, 0.8, 0, 2.9], [F - 8.6, 3.3, 1.7, 1.3, 0, 3.0], [A + 10, 3.4, 1.8, 1.3, 0, 3.0], [A + 12.4, 2.8, 1.2, 1.0, 0, 3.1]], { section: 'belt', steps: 2, ends: ['dark', 'dark'] });
  for (const [z0, z1] of [[-10.2, -8.0], [-7.9, -5.6], [-5.5, -3.6]]) plate(h, [F + z0, F + z1], [0, 2.8], { rise: 0.08, lift: 0.18, both: true });
  pods(b, { at, X: out, u: 1.29, raised });
  for (const z of at) rod([2.4, 2.2, z], [out - 0.8, 2.0, z], 0.72, { both: true, seg: 8 });
  // The plough: one blade, its teeth, two arms to the hull.
  pair((s) => slab(b, [[-15.2, 0.7], [-13.9, 0.15], [-12.6, 0.5], [-12.1, 4.2], [-13.0, 4.7], [-13.9, 2.6]].map(([z, y]) => [F + z, y]), s * 0.03, s * 6.5, { paint: 'body', ends: ['patch', 'patch'] }));
  pair((s) => slab(b, [[-15.8, 0.9], [-13.6, 0.1], [-11.7, 0.6], [-11.4, 4.8], [-12.7, 5.1]].map(([z, y]) => [F + z, y]), s * 6.5, s * 7.0, { paint: 'patch', ends: ['patch', 'patch'] }));
  for (const [x, p] of [[1.0, 'metal'], [2.3, 'accent'], [3.6, 'metal'], [4.9, 'accent'], [6.0, 'metal']]) box([0.72, 0.8, 2.6], [x, 0.95, F - 14.9], { paint: p, nose: [0.3, 0.3], cut: 0.1, both: true });
  box([1.5, 1.2, 5.4], [2.2, 3.0, F - 10.6], { paint: 'dark', cut: 0.2, both: true }); vent([5.4, 0.6], [0, 4.1, F - 12.95], { rot: [0.5, 0, 0], slats: 4 });
  for (const x of [3.9, 4.9]) bl([0.7, 0.4, 0.3], [x, 4.86, F - 12.7], { paint: 'lamp' });
  // Its deck: the ring, the engine house and its stacks, vents down either flank, bins.
  bl([6.2, 0.5, 11.6 + more], [0, 4.85, 1.0 + (A + F) / 2], { both: false, paint: 'body', cut: 0.12 }); for (const z of [F - 3.4, A + 5.6]) bl([6.3, 0.3, 0.7], [0, 5.02, z], { both: false, paint: 'accent', cut: 0.08 });
  drum([0, 0], [[4.7, 3.7, 3.7, 'dark'], [5.15, 3.6, 3.6, 'metal'], [5.18, 3.1, 3.1, 'accent'], [5.22, 2.9, 2.9, 'soot'], [5.22, 0.001, 0.001, 'soot']], { seg: 22, both: false, stand: [0, Z] });
  box([5.8, 1.7, house[1]], [0, 5.0, house[0]], { both: false, cut: 0.4, nose: [0.85, 0.6], tail: [0.9, 0.7] }); bl([4.4, 0.3, 1.2], [0, 5.95, house[0] - 0.4], { both: false, paint: 'accent' });
  for (const z of hot) { box([1.2, 2.3, 1.6], [1.9, 6.3, z], { rot: [-0.42, 0, 0], cut: 0.2, paint: 'dark', tail: [0.85, 0.85] }); vent([0.8, 1.3], [1.9, 6.7, z + 0.86], { rot: [0.42, Math.PI, 0], slats: 3, deep: 0.18, frame: 'metal' }); }
  for (const z of furnace) vent([1.9, 1.2], [3.42, 2.9, z], { rot: [0, -Math.PI / 2, 0], slats: 4, deep: 0.4 });
  drum([1.5, 3.1], [[A + 12.2, 0.001, 0.001, 'fire', 0.9], [A + 12.24, 0.7, 0.6, 'fire', 0.5], [A + 13.0, 0.85, 0.75, 'soot']], { seg: 10, both: true });
  drum([1.5, 3.1], [[A + 11.8, 1.08, 0.95, 'dark'], [A + 13.0, 1.0, 0.9, 'metal'], [A + 13.0, 0.8, 0.7, 'soot']], { seg: 10, both: true });
  row([-1.4, 4.8, F - 6.2], [1.4, 4.8, F - 6.2], 4, [0.5, 0.2, 0.3], 'lamp', { both: false }); box([2.4, 0.8, 1.7], [0, 5.05, F - 7.9], { both: false, paint: 'dark', cut: 0.15 });
  box([1.1, 1.3, 2.6], [4.9, 4.9, A + 8.4], { paint: 'dark', cut: 0.16, both: true });
  detail(() => { hose([[2.6, 5.2, A + 7.4], [3.4, 5.2, A + 6.4], [3.4, 4.9, A + 4.6]], 0.16, { paint: 'metal' }); hose([[4.6, 4.0, F - 7.4], [4.6, 5.0, F - 7.4], [4.6, 5.0, F - 9.4], [4.6, 4.0, F - 9.4]], 0.09, { paint: 'metal' }); });
  box([1.8, 0.9, 2.2], [-4.9, 4.8, light[2]], { both: false, paint: 'dark', cut: 0.14 }); tracker(b, light, lightSize);
  if (aft) aft(b);
};

/** What stands on the longer deck behind the ring: a shield vehicle's six cells, … */
const cells = ({ drum, rod, bl }) => {
  for (const z of [2.7, 5.0, 7.3]) { drum([1.6, 0], [[5.0, 1.12, 1.12, 'metal'], [5.6, 1.12, 1.12, 'dark'], [5.6, 0.86, 0.86, 'vein'], [6.7, 0.86, 0.86, 'vein'], [6.7, 1.12, 1.12, 'body'], [7.3, 1.0, 1.0, 'accent'], [7.3, 0.001, 0.001, 'accent']], { seg: 12, both: true, stand: [0, z] }); bl([1.0, 0.5, 0.6], [0, 5.3, z], { both: false, paint: 'patch' }); }
  rod([0, 5.35, 1.4], [0, 5.35, 8.4], 0.3, { both: false, seg: 8, paint: 'metal' });
};
/** …what the great rockets' fire is turned up by, … */
const deflector = ({ box, rod, pair, ...b }) => {
  pair((s) => slab(b, [[6.3, 4.9], [8.4, 7.0], [8.9, 7.0], [8.9, 4.9]], s * 2.8, s * 3.3, { paint: 'patch', ends: ['patch', 'patch'] }));
  box([5.6, 0.5, 2.9], [0, 5.95, 7.35], { both: false, paint: 'soot', cut: 0.1, rot: [-0.785, 0, 0] }); for (const x of [0.9, 1.8]) box([0.3, 0.3, 2.7], [x, 6.2, 7.2], { paint: 'dark', cut: 0, both: true, rot: [-0.785, 0, 0] });
};
/** …and an arc gun's dynamo, lying across. */
const dynamo = ({ box, rod, hose, bl }) => {
  box([5.0, 0.7, 2.6], [0, 5.3, 7.3], { both: false, paint: 'patch', cut: 0.2 }); rod([-1.9, 6.1, 7.3], [1.9, 6.1, 7.3], 1.12, { both: false, seg: 14, paint: 'body' });
  for (const x of [0.55, 1.5]) rod([x - 0.2, 6.1, 7.3], [x + 0.2, 6.1, 7.3], 1.3, { both: true, seg: 14, paint: 'dark' }); rod([1.9, 6.1, 7.3], [2.5, 6.1, 7.3], 0.7, { both: true, seg: 10, paint: 'vein' });
  hose([[1.2, 5.6, 6.2], [1.5, 5.7, 5.4], [1.2, 5.0, 4.9]], 0.2, { paint: 'metal' });
};

const WALL = { y: 7.6 };
/** Coils in a ribbed drum on the ring, two girders of arms, a post of light at the end of each. */
function shield(b) {
  const { box, bl, drum, rod, hose } = b, { y } = WALL, Z = HEAVY.ring, y0 = HEAVY.deck, high = 6, [lo, hi] = ARMS.post, mid = (lo + hi) / 2, tall = hi - lo;
  drum([0, 0], [[y0, 3.1, 3.1, 'metal'], [y0 + 0.6, 3.2, 3.2, 'body'], [y0 + 1.2, 2.5, 2.5, 'dark'], [y0 + 1.3, 1.7, 1.7, 'vein'], [y0 + high - 0.7, 1.7, 1.7, 'vein'], [y0 + high - 0.6, 2.4, 2.4, 'body'], [y0 + high, 2.0, 2.0, 'accent'], [y0 + high + 0.3, 0.6, 0.6, 'lamp'], [y0 + high + 0.8, 0.01, 0.01, 'lamp']], { seg: 16, both: false, stand: [0, Z] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; bl([0.5, high - 1, 0.7], [Math.sin(a) * 2.15, y0 + high / 2 + 0.1, Z + Math.cos(a) * 2.15], { both: false, rot: [0, a, 0], paint: i % 2 ? 'patch' : 'accent' }); }
  box([9.6, 1.3, 2.4], [0, y - 1.5, ARMS.z], { both: false, paint: 'dark', cut: 0.2 }); box([3.4, 1.2, 4.6], [0, y - 1.9, -2.2], { both: false, paint: 'patch', cut: 0.2 }); box([2.4, 1.6, 2.0], [0, y - 2.6, ARMS.z], { both: false, paint: 'metal', cut: 0.2 });
  hose([[1.6, 6.4, -1.4], [3.0, 6.9, -2.4], [3.6, 6.4, -3.4]], 0.2, { paint: 'metal' });
  wallArms(b, y, {
    arm(x, along) {
      rod([x, y - 1.0, along(0)], [x, y + 1.0, along(0)], 0.95, { both: true, seg: 10, paint: 'accent' });
      box([1.1, 1.3, ARMS.long], [x, y, along(0.5)], { cut: 0.2, both: true }); box([0.5, 0.4, ARMS.long * 0.8], [x, y + 0.8, along(0.5)], { paint: 'accent', both: true });
      for (const t of [0.3, 0.62]) box([1.5, 1.7, 0.8], [x, y, along(t)], { paint: 'dark', cut: 0.2, both: true });
      rod([x, y - 0.8, along(0.1)], [x, y - 0.8, along(0.8)], 0.24, { both: true, seg: 6, paint: 'metal' }); rod([x - 0.3, y, along(1)], [x + ARMS.off, y, along(1)], 0.62, { both: true, seg: 10, paint: 'metal' });
    },
    post(x, z) {
      box([1.5, tall, 1.3], [x, mid, z], { paint: 'patch', cut: 0.3, both: true }); bl([0.6, tall - 1.4, 0.3], [x, mid, z - 0.72], { paint: 'vein' }); bl([0.3, tall - 1.4, 0.6], [x + 0.8, mid, z], { paint: 'vein' });
      for (const q of [lo, hi]) box([2.1, 0.9, 1.9], [x, q, z], { paint: 'accent', cut: 0.24, both: true });
    },
  });
}

/** One great rocket lying along z about [x, y], its nose at `z0`: a fat warhead with a blunt cap, bands, a throat with fire deep in it; `ring` its section. */
function greatRocket({ drum }, x, y, z0, ring, seg) {
  const r = 1.36, row = (z, a, paint) => [z0 + z, a, a, paint];
  drum([x, y], [row(0, 0.001, 'accent'), row(0, 0.5, 'accent'), row(0.9, 1.0, 'accent'), row(2.6, r + 0.08, 'accent'), row(3.4, r + 0.08, 'lamp'), row(3.7, r, 'dark'), row(4.3, r, 'body'), row(9.6, r, 'body'), row(9.8, r + 0.06, 'accent'), row(10.7, r + 0.06, 'accent'), row(10.9, r, 'body'), row(15.2, r, 'patch'), row(16.4, 1.05, 'metal'), row(17.6, 1.2, 'metal'), row(17.6, 0.9, 'soot')], { ring, seg, both: false });
  drum([x, y], [row(17.6, 0.9, 'soot'), row(16.9, 0.7, 'fire'), row(16.9, 0.001, 'fire')], { ring, seg: 12, both: false });
}
/** Two rockets as long as the hull, side by side on rails that stand up over the ring. */
function greatrockets(b) {
  const { box, bl, move, pair, rod, drum, hose, vent } = b, { y, z, over, nose, tail } = RAILS, X = RAILS.aside.hegemony, up = y + over, Z = HEAVY.ring, long = nose + tail, mid = z - (nose - tail) / 2;
  drum([0, 0], [[5.1, 2.9, 2.9, 'metal'], [5.6, 2.6, 2.6, 'dark']], { seg: 18, both: false, stand: [0, Z] });
  pair((s) => slab(b, [[z - 2.2, 4.9], [z - 1.0, 6.9], [z + 1.0, 6.9], [z + 2.0, 4.9]], s * 4.0, s * 4.8, { paint: 'patch', ends: ['body', 'body'] })); rod([3.4, y, z], [5.1, y, z], 0.7, { both: true, seg: 10, paint: 'accent' });
  box([5.0, 0.8, 1.6], [0, 5.3, -5.2], { both: false, paint: 'dark', cut: 0.14 });
  move([0, y, z], railsUp(), () => {
    box([7.2, 0.8, 2.0], [0, y, z], { both: false, paint: 'dark', cut: 0.14 });
    box([0.9, 0.6, long - 2.4], [X, y + 0.55, mid - 0.4], { paint: 'body', cut: 0.12, both: true });
    for (const q of [z - 11.4, z - 6.0, z - 0.8]) { box([7.4, 0.7, 1.0], [0, y + 0.45, q], { both: false, paint: 'dark', cut: 0.12 }); box([0.6, 2.7, 1.0], [3.75, y + 1.75, q], { paint: 'patch', cut: 0.14, both: true }); }
    box([0.5, 0.6, long - 3.0], [3.8, up + 0.2, mid], { paint: 'dark', cut: 0.1, both: true });
    bothRockets(b, 'hegemony', (x, h) => {
      greatRocket(b, x, h, z - nose, 'round', 16);
      for (const a of [0.55, Math.PI - 0.55]) if (Math.cos(a) * x > 0) bl([0.24, 1.5, 3.0], [x + Math.cos(a) * 1.5, h + Math.sin(a) * 1.7, z + tail - 3.4], { both: false, paint: 'accent', rot: [0, 0, a - Math.PI / 2], top: [1, 0.55] });
      bl([0.24, 1.3, 3.0], [x, h + 1.9, z + tail - 3.4], { both: false, paint: 'accent', top: [1, 0.55] });
    });
    railLamps(b, (q) => bl([0.62, 0.3, 1.2], [3.8, up + 0.6, q], { paint: 'vein' }));
  });
  vent([2.6, 0.5], [0, 5.3, -6.02], { slats: 4, both: false });
  hose([[2.6, 5.2, 5.4], [3.0, 6.0, 4.6], [3.1, 6.2, 3.6]], 0.18, { paint: 'metal' });
}

const ARC = { y: 8.6, hinge: [0, 8.6, HEAVY.ring - 2], tip: HEAVY.ring - 16 };
/** Two horns curved out and in again, with the charge between them, on a turned house; four coils stand open on its back. */
function arcgun(b) {
  const { box, bl, move, hull, drum, rod, vent, load, hose } = b, { y } = ARC, Z = HEAVY.ring;
  move([0, 5.2, Z], yaws(0), () => {
    drum([0, 0], [[5.2, 3.0, 3.0, 'metal'], [5.7, 3.2, 3.2, 'body'], [7.5, 2.7, 2.7, 'dark']], { seg: 18, both: false, stand: [0, Z] });
    box([5.6, 3.0, 6.0], [0, y, Z + 0.6], { both: false, cut: 0.5, nose: [0.8, 0.8], tail: [0.75, 0.7] }); box([1.0, 2.3, 4.6], [3.1, y - 0.1, Z + 0.6], { paint: 'patch', cut: 0.2, both: true }); bl([3.4, 0.4, 1.4], [0, y + 1.6, Z - 1.0], { both: false, paint: 'accent', cut: 0.1 });
    vent([3.0, 1.2], [0, y - 0.2, Z + 3.66], { rot: [0, Math.PI, 0], slats: 4 });
    openCoils(b, y + 1.0, [Z + 0.6, Z + 2.6], 1.5);
    move(ARC.hinge, lifts(0), () => {
      box([3.6, 1.7, 2.2], [0, y, Z - 2.9], { both: false, paint: 'dark', cut: 0.3 });
      hull([[Z - 16.4, 0.3, 0.34, 0.34, 1.3, y], [Z - 14.8, 0.6, 0.7, 0.7, 2.1, y], [Z - 11.2, 0.85, 1.0, 1.0, 3.2, y], [Z - 7.2, 0.95, 1.15, 1.15, 3.2, y], [Z - 3.6, 0.95, 1.15, 1.15, 2.2, y]], { section: 'block', smooth: true, steps: 3, both: true, cuts: [Z - 13.4], paint: (q) => (q < Z - 13.4 ? 'accent' : 'body'), ends: ['metal', 'dark'] });
      for (const [q, x] of [[Z - 12.2, 2.9], [Z - 10.0, 3.26], [Z - 7.8, 3.24], [Z - 5.6, 2.8]]) box([2.2, 2.6, 0.7], [x, y, q], { paint: 'dark', cut: 0.26, both: true });
      [[Z - 5.0, 1.5, 0.3], [Z - 6.7, 1.95, 0.12], [Z - 8.9, 2.25, 0], [Z - 11.1, 2.2, -0.14], [Z - 13.2, 1.65, -0.26]].forEach(([q, x, r], i) => load(0, 3 + i, () => bl([0.34, 1.2, 1.4], [x, y, q], { paint: 'vein', rot: [0, r, 0] }))); // the charge runs out along their inner sides
      drum([0, y], [[Z - 6.6, 0.01, 0.01, 'vein'], [Z - 6.2, 0.8, 0.8, 'vein'], [Z - 5.2, 1.1, 1.1, 'vein'], [Z - 4.4, 0.8, 0.8, 'metal'], [Z - 3.4, 0.9, 0.9, 'metal']], { seg: 12, both: false });
      hose([[1.2, y + 0.9, Z - 3.4], [1.8, y + 1.6, Z - 4.6], [2.2, y + 1.0, Z - 5.8]], 0.18, { paint: 'metal' });
    });
  });
}

const TANK = { foot: [0, 3.62, 0.5], gun: [0, 4.9, -2.4], tip: -11.2, light: [-1.9, 6.57, 1.0], lightSize: 1.15 };
function tank(b) {
  const { box, bl, barrel, move, hull, vent, row, rod, hose, detail, drum } = b, y = 4.95, g = TANK.gun[1];
  stacks(b, 1.55, 3.6, 5.0);
  drum([0, 0], [[3.3, 2.5, 2.5, 'dark'], [3.72, 2.45, 2.45, 'metal'], [3.78, 2.2, 2.2, 'soot'], [3.78, 0.001, 0.001, 'soot']], { seg: 18, both: false, stand: [0, 0.5] });
  move(TANK.foot, yaws(0), () => {
    hull([[-2.9, 1.7, 0.6, 0.9, 0, y - 0.1], [-1.7, 2.6, 1.15, 1.15, 0, y], [2.9, 2.75, 1.3, 1.15, 0, y], [4.6, 2.2, 1.0, 0.6, 0, y + 0.15]], { section: 'block', paint: 'dark', steps: 2, ends: ['dark', 'dark'] });
    for (const [z, x, w] of [[-1.9, 2.5, 0.35], [0.6, 2.75, 0.3], [3.0, 2.75, 0.25]]) box([0.75, 2.0, 2.35], [x + 0.15, y + 0.05, z], { nose: [0.9, z < 0 ? 0.6 : 0.95], cut: 0.2, rot: [0, -w * 0.3, 0.14] });
    box([3.6, 0.36, 2.6], [0, y + 1.32, 0.1], { cut: 0.12, both: false }); box([2.9, 0.3, 1.2], [0, y + 1.4, 2.3], { cut: 0.1, paint: 'accent', both: false });
    bl([0.8, 0.5, 1.0], [2.62, y + 0.1, -2.0], { paint: 'accent', cut: 0.1 });
    // The hammer gun: a caged breech with its coils lit, a square barrel, a muzzle as big as a door.
    move(TANK.gun, lifts(0), () => {
      box([2.7, 1.75, 1.7], [0, g, -3.1], { both: false, nose: [0.75, 0.8], cut: 0.25 });
      rod([0.92, g + 0.62, -3.4], [0.92, g + 0.62, -6.0], 0.2, { both: true, paint: 'dark', seg: 6 }); rod([0.92, g + 0.62, -5.9], [0.92, g + 0.62, -6.9], 0.12, { both: true, paint: 'metal', seg: 6 });
      move([0, g, -4], posed((_, slide, s) => { slide[2] = 1.5 * s.turrets[0].kick; }), () => {
        const coils = [0.6, 0.7, 0.8].flatMap((t) => { const last = t === 0.8, r = last ? 0.95 : 0.84; return [[t, 0.62, 'vein'], [t + 0.06, 0.62, 'vein'], [t + 0.06, r, 'dark'], [last ? 1 : t + 0.1, r, 'dark']]; });
        barrel([0, g], TANK.tip, -3.3, [[0, 0.86, 'accent'], [0.06, 0.95, 'accent'], [0.11, 0.95, 'dark'], [0.11, 0.7, 'heat'], [0.14, 0.7, 'heat'], [0.14, 0.95, 'body'], [0.24, 0.95, 'body'], [0.26, 0.56, 'metal'], [0.52, 0.6, 'metal'], [0.52, 0.78, 'body'], [0.6, 0.84, 'body'], ...coils], 0.5, { ring: 'square', seg: 14, deep: 1.2, glow: 'vein', flat: 0.92 });
        bl([0.24, 0.3, 1.1], [0.9, g, -10.3]); // the brake's side slots
        bl([0.5, 0.2, 2.1], [0, g + 0.92, -7.6], { paint: 'body', both: false, cut: 0.06 });
        hose([[0.75, g + 0.55, -4.2], [1.2, g - 0.2, -4.6], [0.8, g - 0.5, -5.8]], 0.1, { paint: 'metal' });
      });
    });
    // Right: a box of missiles, tipped up. Left: the gun that follows ships.
    const mx = 2.2, my = y + 1.5;
    move([mx, my, 2.6], posed((turn, _, s) => { turn[0] = 0.42 * s.act; }), () => {
      box([1.9, 1.05, 2.9], [mx, my + 0.42, 1.6], { both: false, cut: 0.14 }); box([2.0, 0.3, 0.9], [mx, my + 0.9, 2.1], { both: false, cut: 0.08, paint: 'accent' });
      for (const i of [-1, 0, 1]) for (const j of [0, 1]) { bl([0.5, 0.42, 0.12], [mx + i * 0.58, my + 0.2 + j * 0.46, 0.13], { paint: 'soot', both: false }); bl([0.26, 0.24, 0.2], [mx + i * 0.58, my + 0.2 + j * 0.46, 0.1], { paint: 'lamp', both: false }); }
    });
    bl([0.7, 0.5, 0.6], [mx, my - 0.05, 2.6], { both: false });
    tracker(b, TANK.light, TANK.lightSize);
    // Its back: bins, a hatch, an aerial, lamps.
    bl([1.5, 0.9, 0.9], [1.15, y + 0.1, 4.8], { cut: 0.14 }); vent([1.1, 0.5], [1.15, y + 0.12, 5.3], { rot: [0, Math.PI, 0], slats: 3 });
    detail(() => { rod([0.4, y + 0.9, 3.2], [0.4, y + 1.72, 3.2], 0.5, { paint: 'dark', seg: 8 }); rod([-0.9, y + 1.2, 3.6], [-1.1, y + 4.2, 4.3], 0.05, { paint: 'metal', seg: 4 }); });
    row([0.55, y + 0.98, -2.05], [1.3, y + 0.9, -2.05], 2, [0.4, 0.14, 0.2], 'lamp');
  });
}

const SIEGE = { hinge: [0, 5.0, 3.6], lift: 0.72, out: 2.4, tip: -9.8, coils: 6, coil: 1.04, legs: 0.05, sight: -2.2 }; // (`out`: how far its tube still runs out as it sets; lying flat it stands well clear of its coils, a long barrel seen from above)
/** …and as a battle has it, longer, further back on the longer hull, with three coils more (its `legs` stand out between its last two pods). */
const SIEGE_LONG = { ...SIEGE, hinge: [0, 5.0, 6.6], out: 3.4, tip: -12.4, coils: 9, legs: 3.25, sight: -5.2 };
const siegegun = (S) => (b) => {
  const back = S.hinge[2] - SIEGE.hinge[2], on = SIEGE.coil * (S.coils - SIEGE.coils), fore = back - on, leg = S.legs; // `fore`: how far on its jacket ends
  const { box, bl, barrel, move, vent, row, rod, hose, detail, drum, load, pair } = b, [, y, z] = S.hinge, square = { ring: 'square', seg: 14 };
  // Its cradle: two cheeks as thick as the ram, and the rams that lift the gun.
  pair((s) => slab(b, [[0.4, 3.2], [1.6, 4.6], [2.9, 5.9], [4.3, 5.9], [5.5, 4.4], [5.9, 3.0]].map(([q, h]) => [q + back, h]), s * 1.75, s * 2.35, { paint: 'patch', ends: ['body', 'body'] }));
  rod([2.2, y, z], [2.62, y, z], 0.78, { both: true, seg: 10, paint: 'accent' }); rod([2.6, y, z], [2.74, y, z], 0.4, { both: true, seg: 8, paint: 'metal' });
  vent([1.3, 0.6], [2.37, 3.95, z + 0.3], { rot: [0, -Math.PI / 2, 0], slats: 3 });
  // Its legs: a pair thrown out between the pods, a pair of spades behind.
  const folded = (s) => 1 - ease(s.act, 0, 0.42);
  bl([1.2, 1.0, 1.3], [2.6, 3.2, leg], { cut: 0.1 });
  move([3.0, 3.5, leg], posed((turn, _, s) => { turn[2] = 1.75 * folded(s); }), () => {
    rod([3.0, 3.5, leg - 0.65], [3.0, 3.5, leg + 0.65], 0.42, { both: true, seg: 8, paint: 'metal' });
    box([4.6, 0.75, 0.95], [5.0, 2.55, leg], { rot: [0, 0, -0.44], cut: 0.14, paint: 'patch' }); bl([2.2, 0.16, 0.6], [4.6, 3.16, leg], { paint: 'accent', rot: [0, 0, -0.44] });
    rod([5.2, 1.95, leg], [7.0, 1.1, leg], 0.2, { both: true, seg: 6, paint: 'metal' });
    box([1.5, 0.5, 1.9], [7.1, 0.3, leg], { cut: 0.16, paint: 'dark' }); rod([7.05, 0.3, leg], [7.05, 1.6, leg], 0.36, { both: true, seg: 8, paint: 'metal' });
    for (const q of [-0.67, 0.65]) bl([0.34, 0.8, 0.3], [7.4, -0.12, leg + q], { paint: 'accent' });
  });
  bl([1.0, 1.0, 0.9], [1.9, 3.1, back + 6.2], { cut: 0.1 });
  move([1.9, 3.1, back + 6.5], posed((turn, _, s) => { turn[0] = -1.7 * folded(s); }), () => {
    rod([1.35, 3.1, back + 6.5], [2.45, 3.1, back + 6.5], 0.4, { both: true, seg: 8, paint: 'metal' });
    box([0.9, 0.8, 4.0], [1.9, 1.95, back + 8.0], { rot: [0.62, 0, 0], cut: 0.14, paint: 'patch' }); bl([0.6, 0.16, 1.8], [1.9, 2.72, back + 7.7], { paint: 'accent', rot: [0.62, 0, 0] });
    box([1.9, 1.7, 0.5], [1.9, 0.35, back + 9.7], { rot: [0.5, 0, 0], cut: 0.14, paint: 'dark', nose: [0.7, 0.8] });
    for (const q of [1.3, 2.5]) bl([0.3, 1.0, 0.36], [q, -0.1, back + 9.75], { paint: 'metal', rot: [0.5, 0, 0] });
  });
  // The gun: a jacket of coils, and the tube that runs out of it.
  move(S.hinge, posed((turn, _, s) => { turn[0] = SIEGE.lift * ease(s.act, 0.36, 0.78); }), () => {
    box([3.1, 2.3, 2.6], [0, y, z + 0.4], { both: false, cut: 0.3, tail: [0.85, 0.85] });
    box([2.5, 0.3, 1.7], [0, y + 1.24, z + 0.3], { both: false, paint: 'accent', cut: 0.1 });
    vent([1.7, 1.2], [0, y, z + 1.76], { rot: [0, Math.PI, 0], slats: 4 });
    barrel([0, y], fore - 4.7, z - 0.7, [[0, 1.42, 'accent'], [0.07, 1.42, 'accent'], [0.09, 1.0, 'dark'], [0.93, 1.0, 'dark'], [1, 1.4, 'dark']], 1.12, { ...square, deep: 1.4 });
    for (let i = 0; i < S.coils; i++) { // its ribs, with a coil between each two
      const q = back + 1.6 - i * SIEGE.coil, ring = (from, to, r, paint) => drum([0, y], [[from, 1.0, 1.0, paint], [from, r, r, paint], [to, r, r, paint], [to, 1.0, 1.0, paint]], { ring: 'square', seg: 12, both: false });
      detail(() => ring(q - 0.4, q + 0.4, 1.38, 'body'));
      load(0, i, () => ring(q - 0.64, q - 0.4, 1.3, 'vein'));
    }
    box([0.4, 0.6, 6.7 + on], [1.42, y - 0.1, back - 1.15 - on / 2], { cut: 0.1 });
    rod([1.2, y - 1.05, back + 1.9], [1.2, y - 1.05, fore - 2.6], 0.24, { both: true, seg: 6, paint: 'dark' }); rod([1.2, y - 1.05, fore - 2.5], [1.2, y - 1.05, fore - 4.4], 0.14, { both: true, seg: 6, paint: 'metal' });
    move([0, y, fore - 4], posed((_, slide, s) => { slide[2] = 1.4 * s.turrets[0].kick - S.out * ease(s.act, 0.7, 1); }), () => {
      barrel([0, y], S.tip, fore - 0.4, [[0, 1.12, 'accent'], [0.14, 1.2, 'accent'], [0.16, 0.92, 'heat'], [0.22, 0.92, 'heat'], [0.24, 0.98, 'metal'], [0.95, 0.98, 'metal'], [0.95, 1.13, 'dark'], [1, 1.13, 'dark']], 0.66, { ...square, deep: 1.5, glow: 'vein' });
      box([3.0, 1.7, 1.5], [0, y, S.tip + 1.35], { both: false, cut: 0.35, paint: 'accent' }); for (const q of [0.95, 1.75]) bl([3.04, 0.7, 0.36], [0, y + 0.1, S.tip + q], { both: false, paint: 'soot' }); // a muzzle broader than the tube, seen from above
    });
  });
  // Its next shells, in plain sight on the deck behind.
  for (const x of [0, 0.95]) { rod([x, 3.75, back + 4.9], [x, 3.75, back + 6.5], 0.4, { both: x > 0, seg: 8, paint: 'accent' }); rod([x, 3.75, back + 6.5], [x, 3.75, back + 6.95], 0.4, { both: x > 0, seg: 8, r1: 0.12, paint: 'lamp' }); }
  // Hoses, and the sight on its shoulder.
  hose([[2.0, 3.6, back + 5.7], [2.8, 4.3, back + 5.2], [2.7, 5.0, back + 4.4]], 0.13, { paint: 'metal' });
  box([0.7, 1.7, 1.0], [1.7, 3.6, S.sight], { both: false, paint: 'patch' }); bl([0.42, 0.42, 0.1], [1.7, 4.1, S.sight - 0.52], { both: false, paint: 'lamp' });
  row([-0.4, 3.6, S.sight - 0.4], [-1.0, 3.6, S.sight - 0.4], 2, [0.4, 0.2, 0.3], 'lamp', { both: false });
};

const FLAK = { gun: [0, 6.3, 0.9], out: 2.75, round: 0.88, tip: -6.6, barrels: 7 };
/** The turret of quick guns that stands on its ring, by turret 0; with a `name` it can come off. */
export function flakTurret(b, name = null) {
  const { box, bl, barrel, move, hull, vent, rod, detail, drum, pair } = b, [, y, Z] = FLAK.gun, X = FLAK.out;
  move([0, 3.7, Z], yaws(0), () => {
    hull([[-1.5, 0.9, 1.4, 1.0, 0, 4.7], [-0.4, 1.3, 2.4, 1.0, 0, 4.7], [2.2, 1.3, 2.4, 1.0, 0, 4.7], [3.4, 1.1, 1.0, 1.0, 0, 4.7]], { section: 'block', steps: 2, ends: ['dark', 'dark'] });
    bl([1.7, 0.36, 2.0], [0, 7.2, 0.8], { both: false, paint: 'accent' });
    vent([1.0, 1.3], [0, 5.0, -1.52], { slats: 3 });
    // The hopper behind, its shells going over and down into each gun.
    box([4.6, 2.2, 2.3], [0, 4.95, 4.6], { both: false, cut: 0.25, paint: 'patch', nose: [0.9, 0.95] }); bl([3.4, 0.2, 1.4], [0, 6.12, 4.6], { both: false });
    vent([1.0, 0.8], [1.35, 5.0, 5.78], { rot: [0, Math.PI, 0], slats: 3 }); bl([1.1, 0.5, 2.36], [1.65, 5.9, 4.6], { paint: 'accent', cut: 0.1 });
    belt(b, [1.55, 5.95, 3.1], 1.45, 0.62, 0.05, Math.PI - 0.35, 7);
    move(FLAK.gun, lifts(0), () => {
      rod([1.0, y, Z], [X - 0.6, y, Z], 0.62, { both: true, seg: 8, paint: 'metal' });
      box([2.9, 2.8, 2.5], [X, y, 0.85], { cut: 0.5, tail: [0.8, 0.8] }); box([3.0, 0.5, 1.2], [X, y + 0.95, 0.8], { paint: 'accent', cut: 0.1 }); vent([1.1, 1.1], [X + 1.47, y - 0.2, 0.9], { rot: [0, -Math.PI / 2, 0], slats: 3 });
      move([X, y, 0], posed((turn, _, s) => { turn[2] = s.spin; }), () => pair((s) => { // seven barrels round one, each side's about its own middle
        const x = s * X;
        rod([x, y, 0.0], [x, y, -5.6], 0.34, { both: false, seg: 6, paint: 'dark' }); rod([x, y, -5.5], [x, y, -5.9], 0.34, { both: false, r1: 0.1, seg: 6, paint: 'lamp' });
        for (let i = 0; i < FLAK.barrels; i++) { const a = (i / FLAK.barrels) * TAU; barrel([x + s * Math.sin(a) * FLAK.round, y + Math.cos(a) * FLAK.round], FLAK.tip, -0.1, [[0, 0.3, 'accent'], [0.15, 0.27, 'accent'], [1, 0.22, 'metal']], 0.15, { seg: 5, deep: 0.4, both: false }); }
        for (const q of [-4.9, -2.2]) drum([x, y], [[q, 0.3, 0.3, 'body'], [q, 1.24, 1.24, 'body'], [q + 0.42, 1.24, 1.24, 'dark'], [q + 0.42, 0.3, 0.3, 'dark']], { seg: 10, both: false });
      }));
    });
    dish(b, [0, 8.7, 2.5], 1.35, 2.0);
    detail(() => rod([0.7, 6.2, 2.6], [1.0, 9.6, 3.3], 0.05, { seg: 4, paint: 'metal', both: true }));
  }, { far: true, name });
}
const flaktank = (lamps = true) => (b) => {
  const { row, drum } = b, [, , Z] = FLAK.gun;
  drum([0, 0], [[3.3, 2.6, 2.6, 'dark'], [3.75, 2.5, 2.5, 'metal'], [3.8, 2.2, 2.2, 'soot'], [3.8, 0.001, 0.001, 'soot']], { seg: 14, both: false, stand: [0, Z] });
  if (lamps) row([0.5, 3.6, -3.0], [1.1, 3.6, -3.0], 2, [0.42, 0.2, 0.3], 'lamp');
  flakTurret(b);
};

const RACK = { hinge: [0, 6.0, 1.7], ring: 0.5, low: 7.1, apart: [1.8, 1.2], tip: -4.7 };
const tubeAt = ([c, r]) => [c * RACK.apart[0], RACK.low + r * RACK.apart[1]];
/** Twelve small rockets in a slab of a frame that stands up over the stern, open above: from the air the upper four lie side by side in it, and are gone one by one as they fire; behind, a nozzle for each. */
function rack(b) {
  const { box, bl, move, pair, rod, drum, vent } = b, [, y, z] = RACK.hinge;
  move([0, 3.7, RACK.ring], yaws(0), () => {
    drum([0, 0], [[3.4, 2.1, 2.1, 'metal'], [4.3, 2.3, 2.3, 'body'], [4.6, 1.9, 1.9, 'dark']], { seg: 14, both: false, stand: [0, RACK.ring] });
    box([4.2, 0.9, 4.0], [0, 4.4, 0.6], { both: false, cut: 0.25, nose: [0.8, 0.6] }); vent([2.0, 0.34], [0, 4.4, -1.44], { slats: 3, both: false });
    pair((s) => slab(b, [[0.2, 4.4], [0.9, 6.3], [2.5, 6.3], [3.4, 4.4]], s * 2.1, s * 2.6, { paint: 'patch', ends: ['body', 'body'] })); rod([1.95, y, z], [2.75, y, z], 0.55, { both: true, seg: 10, paint: 'accent' });
    move(RACK.hinge, stoodUp(), () => {
      box([3.8, 0.7, 5.6], [0, y - 0.1, -0.2], { both: false, paint: 'dark', cut: 0.12 });
      box([7.0, 3.0, 5.6], [0, y + 1.8, 0.4], { both: false }); bl([6.6, 0.1, 5.4], [0, y + 3.3, 0.4], { both: false, paint: 'soot' }); bl([0.3, 0.7, 5.5], [0, y + 3.6, 0.4], { both: false, paint: 'metal' }); bl([0.3, 0.7, 5.5], [1.8, y + 3.6, 0.4], { paint: 'metal' }); box([0.5, 4.0, 5.6], [3.45, y + 2.3, 0.4], { cut: 0.2 }); for (const q of [-1.6, 2.4]) box([0.6, 4.3, 0.6], [3.55, y + 2.3, q], { paint: 'accent', cut: 0.2 });
      bl([6.6, 3.0, 0.2], [0, y + 1.8, -2.42], { both: false, paint: 'soot' });
      bl([0.16, 1.6, 2.2], [3.78, y + 2.3, 0.4], { paint: 'patch' });
      for (const at of TUBES) { const [x, h] = tubeAt(at); if (at[1] < 2) rod([x, h, -2.9], [x, h, -2.4], 0.52, { both: false, seg: 10, paint: 'metal' }); rod([x, h, 3.1], [x, h, 3.42], 0.56, { both: false, seg: 8, paint: 'soot' }); }
      loaded(b, (c, r) => { const [x, h] = tubeAt([c, r]); rod([x, h, -2.7], [x, h, RACK.tip], 0.5, { both: false, r1: 0.1, seg: 10, paint: 'accent' }); if (r === 2) { rod([x, h, 2.9], [x, h, -0.9], 0.6, { both: false, seg: 10, paint: 'body' }); rod([x, h, -0.9], [x, h, -2.7], 0.6, { both: false, seg: 10, paint: 'accent' }); } });
    });
  });
}

/** The longer heavy hull with `aft` behind its ring, and what shots meet of it: the hull and the engine house. */
const longHull = (aft, ring = HEAVY.ring) => ({ draw: heavy({ ...LONG, aft, ring }), foot: 4.4, light: trackerAt(LONG.light, LONG.lightSize), bands: [11.2, 3.4, -13.4, 1.3] });
const LONG_BOXES = [[0, 2.7, -1.4, 6.9, 2.7, 18.1], [0, 6.2, 12.7, 2.9, 1.5, 3.7]];

/**
 * Their hulls: the drawing, how far under its middle the ground is (`foot`), and the radius its size goes by (`reach`: what shots, blasts and other ships meet, about its half length, its gun's reach not counted), and, where it is broad, `swings`: how much farther to the side another gives way to one that may turn (units);
 * and the mounts, what stands on a hull's ring: each kind's drawing, and where its guns hinge and fire from (vehicles.js).
 */
export const BREAKERS = Object.freeze({
  hulls: { light: { draw: body(LIGHT.tank), foot: 3.4, reach: 8.6, bands: [4.4, 1.0, -5.9, 0.65] }, heavy: { draw: heavy(HEAVY), foot: 4.4, reach: 13.6, light: trackerAt(HEAVY.light, HEAVY.lightSize), bands: [7.6, 3.2, -9.7, 1.3] } },
  mounts: {
    shield: { hull: 'heavy', draw: shield, gun: [0, HEAVY.deck + 3, HEAVY.ring], muzzles: [] },
    greatrockets: { hull: 'heavy', draw: greatrockets, gun: [0, RAILS.y, RAILS.z], muzzles: railMuzzles('hegemony'), plates: LAMPS },
    arcgun: { hull: 'heavy', draw: arcgun, turns: HEAVY.ring, gun: ARC.hinge, muzzles: [[0, ARC.y, ARC.tip]], plates: 8 },
    tank: { draw: tank, turns: TANK.foot[2], gun: TANK.gun, muzzles: [[0, TANK.gun[1], TANK.tip]], light: trackerAt(TANK.light, TANK.lightSize) },
    siegegun: { draw: siegegun(SIEGE), gun: SIEGE.hinge, lift: SIEGE.lift, tip: SIEGE.tip - SIEGE.out, plates: SIEGE.coils },
    rack: { draw: rack, turns: RACK.ring, gun: RACK.hinge, plates: TUBES.length, muzzles: TUBES.map((at) => [...tubeAt(at), RACK.tip]) },
    flaktank: { draw: flaktank(), turns: FLAK.gun[2], gun: FLAK.gun, muzzles: [1, -1].map((s) => [s * FLAK.out, FLAK.gun[1] + FLAK.round, FLAK.tip]) },
  },
  fields: {
    flaktank: { hull: { draw: body(LIGHT.flaktank), foot: 3.4, bands: [3.6, 0.65, -4.9, 0.45] }, size: 0.72, by: [1, 1, 1], to: [-0.95, -0.7], reach: 6.8, long: 5.0, wide: 3.8, draws: flaktank(false) },
    rack: { hull: { draw: body(LIGHT.rack), foot: 3.4, bands: [4.2, 0.8, -5.3, 0.55] }, size: 1.12, by: [1.57, 1.03, 1.12], to: [0.3, 0.3], reach: 9.4, long: 8.6, wide: 7.4 },
    siegegun: { hull: { draw: body(LIGHT.siegegun), foot: 3.4, bands: [7, 2.9, -8.6, 1.2] }, size: 1.18, by: [1.18, 1.18, 1.18], reach: 14, long: 13.4, wide: 6.2, mount: { draw: siegegun(SIEGE_LONG), gun: SIEGE_LONG.hinge, lift: SIEGE.lift, tip: SIEGE_LONG.tip - SIEGE_LONG.out, plates: SIEGE_LONG.coils },
      boxes: [[0, 2.1, -1.6, 6.1, 2.1, 13.4], [0, 5.5, 8.7, 2.8, 1.7, 3.3], [0, 5.9, -2.6, 1.9, 1.9, 12.6]], moves: { lifts: [0, SIEGE.lift, 0.36, 0.78] } },
    shield: { hull: longHull(cells, HEAVY.ring - 6.5), by: [1, 1, 1], to: [0, -6.5], ahead: 6.5, reach: 17.5, long: 18.1, wide: 7.0, boxes: [...LONG_BOXES, [0, 8.4, HEAVY.ring - 6.5, 3.2, 3.4, 3.2]] },
    greatrockets: { hull: longHull(deflector), by: [1, 1, 1.25], to: [0, -0.65], rails: 1.25, reach: 17.5, long: 18.1, wide: 7.0, boxes: [...LONG_BOXES, [0, 8.3, -5.4, 4.1, 2.4, 11.3]], moves: { lifts: [0, RAILS.lift, 0, 1] } },
    arcgun: { hull: longHull(dynamo), by: [1.15, 1.15, 1.15], to: [-0.77, -0.18], reach: 17.5, long: 18.1, wide: 7.0, boxes: [...LONG_BOXES, [0, 9.5, 2.3, 4.1, 5.0, 3.6], [0, 9.1, -10.1, 4.9, 1.5, 7.6]], moves: { turns: true } },
  },
});
