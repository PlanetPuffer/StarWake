// Pair B, the hawks: two small birds of prey, each a great gun along its back, one strong engine under the gun's breech, and wings that
// swing out for a fight and lie back along the hull when it is over. The Compact's are a gull's, the Hegemony's a broad pair of armoured shoulders with a pod on each end.
import { NONE, ROUND, blade, blockMuzzle, breech, brick, ease, hoop, line, mix, petals, roundMuzzle, shell, slabWing, slabs, slid, tile, vent } from './parts.js';

const THROW = 0.42, BOTH = [1, -1];
/** A half section with a hard chine down each flank. */
const CHINE = [[0, 1], [0.3, 0.97], [0.62, 0.74], [0.93, 0.18], [1, 0], [0.9, -0.2], [0.55, -0.86], [0.26, -1], [0, -1]];

export function compactHawk(k, s) {
  const G = 0.6, E = -0.06;
  const body = k.hull([[-2.05, 0.04, 0.03, 0.04, 0, -0.2], [-1.5, 0.22, 0.15, 0.17, 0, -0.17], [-0.5, 0.45, 0.36, 0.34, 0, -0.1], [0.7, 0.53, 0.44, 0.46, 0, E], [1.42, 0.47, 0.45, 0.45, 0, E]], { section: CHINE, smooth: true, steps: 2, cuts: [-1.62, 1.16, 1.32], paint: (z) => (z < -1.62 || (z > 1.16 && z < 1.32) ? 'patch' : 'body'), ends: ['patch', 'dark'] });
  petals(k, s, [0, E, 1.4], 0.47);
  for (const side of BOTH) { // blue down each flank over the chine, lit along its upper edge
    const flank = (u, v, off) => body.at(mix(-1.2, 1.08, v), side * mix(1.7 + 0.5 * v, 4.7 + 0.8 * v, u), off);
    tile(k, flank, { nu: 3, nv: 4, rise: 0.03, paint: 'accent' });
    line(k, flank, [0, 0.02], [0, 0.98], 0.07, { n: 4, rise: 0.05 });
  }
  // The gun's cradle, grown up out of its back: a fairing with the breech in its end.
  const cradle = k.hull([[-0.75, 0.2, 0.18, 0.3, 0, G], [-0.35, 0.33, 0.31, 0.5, 0, G], [0.7, 0.35, 0.34, 0.5, 0, G], [1.08, 0.28, 0.28, 0.4, 0, G]], { section: ROUND, smooth: true, steps: 1, cuts: [0.52, 0.7], paint: (z) => (z > 0.52 && z < 0.7 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  breech(k, s, [0, G, 1.08], 0.25);
  vent(k, s, (u, v, off) => cradle.at(mix(-0.25, 0.45, v), mix(-1.3, 1.3, u), off), 1);
  // The coils, open above to your seat, between two jaws that lean away from them in a fight.
  k.rod([0, G, -0.5], [0, G, -1.75], 0.14, { paint: 'lamp', seg: 10 });
  for (let i = 0; i < 4; i++) hoop(k, s, [0, G], -0.95 - 0.27 * i, 0.15, 0.1, 0.25 - 0.012 * i, i % 2 ? 'dark' : 'metal');
  for (const side of BOTH) k.move([side * 0.3, G - 0.1, -0.35], (st) => ({ turn: [0, side * 0.05 * st.act, -side * 0.1 * st.act], slide: [side * 0.05 * st.act, -0.02 * st.act, 0] }), () => {
    shell(k, side, [0, G], [Math.PI * 0.36, Math.PI * 0.82], [[-2.0, 0.19, 0.16], [-1.8, 0.29, 0.24], [-1.1, 0.35, 0.3], [-0.92, 0.355, 0.305], [-0.2, 0.39, 0.33]], { n: 3, paint: (i) => (i === 0 ? 'patch' : i === 2 ? 'accent' : 'body') });
    brick(k, [0.16, 0.16, 0.3], [side * 0.29, G - 0.1, -0.36], 'metal');
  });
  k.move([0, G, -1.6], slid(THROW), () => {
    k.rod([0, G, -1.5], [0, G, -3.1], 0.125, { paint: 'metal', seg: 10 });
    hoop(k, s, [0, G], -2.72, 0.46, 0.1, 0.175, 'patch', { side: 'dark' });
    roundMuzzle(k, s, [0, G], -3.6, 0.62, 0.23);
  });
  // The wings: a gull's, up from the shoulder and down to the tip.
  for (const side of BOTH) {
    const path = (t) => {
      const x = (u) => 0.36 + 1.72 * u, y = (u) => -0.02 + 0.62 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.72 * u)) - 0.5 * u * u, d = [x(t + 0.01) - x(t - 0.01), y(t + 0.01) - y(t - 0.01)], l = Math.hypot(...d);
      return { at: [x(t), y(t) - 0.22], out: [-d[1] / l, d[0] / l], lead: -0.62 + 1.55 * t ** 1.25, trail: 1.16 + 1.0 * t - 0.18 * Math.sin(Math.PI * t), thick: mix(0.24, 0.07, t) };
    };
    k.move([side * 0.44, 0, 0.75], (st) => ({ turn: [0.08 * st.pitch * st.act, -side * 0.7 * (1 - st.act), side * (0.22 * (1 - st.act)) - 0.1 * st.roll * st.act], slide: [side * 0.1 * (1 - st.act), 0.05 * (1 - st.act), 0.1 * (1 - st.act)] }), () => {
      const face = blade(k, side, path, { paint: (t, c, outer) => (c < 0.1 ? 'patch' : outer ? 'body' : 'patch') });
      const swoosh = (u, v, off) => face(mix(0.16, 0.93, u), mix(mix(0.18, 0.46, u), mix(0.72, 0.58, u), v), off);
      tile(k, swoosh, { nu: 5, nv: 2, rise: 0.028, paint: 'accent' });
      line(k, swoosh, [0.02, 0], [0.98, 0], 0.11, { n: 5, rise: 0.045 });
      for (let i = 0; i < 3; i++) tile(k, (u, v, off) => face(mix(0.17 + 0.25 * i, 0.39 + 0.25 * i, u), mix(0.79, 1.03, v), off), { rise: 0.025, lift: 0.06, paint: 'patch', edge: 'dark' });
      line(k, (u, v, off) => face(u, v, off), [0.18, 1.012], [0.9, 1.012], 0.03, { n: 3, rise: 0.02, low: -0.05 }); // lit all along its back edge
      brick(k, [0.05, 0.3, 0.8], [side * path(1).at[0], path(1).at[1] - 0.02, 1.62], 'accent', { nose: 0.3 });
      brick(k, [0.07, 0.1, 0.05], [side * path(1).at[0], path(1).at[1] - 0.02, 2.04], 'lamp');
    });
    k.rod([side * 0.44, 0.0, 0.2], [side * 0.44, 0.0, 1.12], 0.13, { paint: 'dark', seg: 8 });
    // Under its tail a fin leans out each side.
    k.sheet([[0, 0.55], [0.72, 1.35], [0.72, 1.78], [0, 1.4]], 0, 0.07, { ...NONE, paint: 'body', edge: 'patch', rot: [0, 0, side > 0 ? -0.95 : Math.PI + 0.95], pivot: [0, 0, 0], cut: 0.02 });
  }
}

// A shoulder, out from the hull to its pod.
const SHOULDER = [[0.42, 0.06, -0.5, 1.06, 0.26], [0.9, 0.2, -0.62, 1.16, 0.3], [1.42, 0.12, -0.42, 1.24, 0.28], [1.72, 0.04, -0.3, 1.28, 0.24]];
export function hegemonyHawk(k, s) {
  const G = 0.66, E = -0.06;
  const body = k.hull([[-1.75, 0.2, 0.1, 0.14, 0, -0.2], [-1.3, 0.36, 0.26, 0.32, 0, -0.14], [-0.5, 0.48, 0.42, 0.46, 0, -0.08], [1.1, 0.54, 0.46, 0.5, 0, E], [1.42, 0.48, 0.42, 0.46, 0, E]], { section: 'block', cuts: [-1.5, 1.2], paint: (z, n) => (z < -1.5 || z > 1.2 ? 'dark' : Math.abs(n) > 2 && Math.abs(n) < 3 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  slabs(k, s, [0, E, 1.4], 0.52, 0.44);
  for (const side of BOTH) { // cheeks of orange over its nose, louvres behind them
    tile(k, (u, v, off) => body.at(mix(-1.24, -0.2, v), side * mix(1.15, 2.9, u), off), { nu: 2, rise: 0.06, lift: 0.08, paint: 'accent' });
    line(k, (u, v, off) => body.at(v, side * u, off), [3.1, -1.1], [3.1, -0.3], 0.14, { rise: 0.05 });
  }
  // The gun's house: a square block on its back, its breech in the end.
  const house = k.hull([[-0.85, 0.27, 0.22, 0.4, 0, G], [-0.5, 0.38, 0.33, 0.5, 0, G], [0.85, 0.38, 0.33, 0.5, 0, G], [1.06, 0.31, 0.27, 0.4, 0, G]], { section: 'block', cuts: [0.42, 0.66], paint: (z) => (z > 0.42 && z < 0.66 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  breech(k, s, [0, G, 1.06], 0.27, { ring: 'square', lugs: 4 });
  vent(k, s, (u, v, off) => house.at(mix(-0.4, 0.3, v), mix(-0.75, 0.75, u), off), 1, { paint: 'accent' });
  // The hot tube and its square collars, open above, between two buffers that take the kick.
  k.rod([0, G, -0.6], [0, G, -1.85], 0.15, { paint: 'lamp', seg: 8 });
  for (let i = 0; i < 4; i++) k.drum([0, G], [[-1.0 - 0.27 * i, 0.1, 0.1, 'dark'], [-1.0 - 0.27 * i, 0.25, 0.25, i % 2 ? 'dark' : 'metal'], [-0.86 - 0.27 * i, 0.25, 0.25, 'dark'], [-0.86 - 0.27 * i, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
  for (const side of BOTH) k.move([side * 0.3, G - 0.08, -0.35], (st) => ({ slide: [side * 0.12 * st.act, 0, 0] }), () => {
    k.hull([[-2.1, 0.05, 0.12, 0.2, side * 0.26, G - 0.06], [-1.8, 0.08, 0.19, 0.28, side * 0.32, G - 0.06], [-0.3, 0.09, 0.21, 0.32, side * 0.37, G - 0.06]], { section: 'block', cuts: [-1.45, -1.05], paint: (z) => (z > -1.45 && z < -1.05 ? 'accent' : 'patch'), ends: ['dark', 'dark'] });
    brick(k, [0.24, 0.16, 0.3], [side * 0.26, G - 0.06, -0.62], 'metal');
  });
  k.move([0, G, -1.6], slid(THROW), () => {
    k.rod([0, G, -1.5], [0, G, -3.05], 0.15, { paint: 'metal', seg: 8 });
    k.drum([0, G], [[-2.8, 0.1, 0.1, 'dark'], [-2.8, 0.21, 0.21, 'patch'], [-2.3, 0.21, 0.21, 'dark'], [-2.3, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
    blockMuzzle(k, s, [0, G], -3.65, 0.74, 0.26);
  });
  for (const side of BOTH) {
    k.move([side * 0.5, 0.06, 0.7], (st) => ({ turn: [0.07 * st.pitch * st.act, -side * 0.4 * (1 - st.act), side * 0.1 * (1 - st.act) - 0.08 * st.roll * st.act], slide: [side * 0.06 * (1 - st.act), 0, 0.1 * (1 - st.act)] }), () => {
      slabWing(k, side, SHOULDER, { flip: -1, inside: false });
      // The pod: a wedge of armour standing taller than the wing, an engine of its own in the end.
      const X = side * 1.86;
      k.move([side * 1.86, 0, 0.4], (st) => ({ turn: [0, side * 0.4 * (1 - st.act), 0], slide: [side * 0.2 * (1 - st.act), 0, 0] }), () => { // it keeps its nose, and its fire, straight
      const pod = k.hull([[-1.12, 0.07, 0.12, 0.2, X, -0.06], [-0.5, 0.17, 0.36, 0.42, X, -0.02], [0.95, 0.19, 0.4, 0.44, X, 0], [1.28, 0.16, 0.3, 0.34, X, 0]], { section: 'block', ends: ['dark', 'dark'] });
      tile(k, (u, v, off) => pod.at(mix(-0.42, 0.86, v), side * mix(1.1, 3.6, u), off), { rise: 0.05, paint: 'accent' });
      tile(k, (u, v, off) => pod.at(mix(-0.3, 0.2, v), mix(-0.9, 0.9, u), off), { nu: 2, rise: 0.05, paint: 'patch', edge: 'dark' });
      line(k, (u, v, off) => pod.at(v, side * u, off), [2.4, -0.34], [2.4, 0.3], 0.16, { rise: 0.07 });
      k.coarser(0.99, () => k.bell([X, -0.02, 1.42], 0.15, 0.3, { ...NONE, still: true, throat: true, ring: 'square', depth: 0.8 }));
      });
    });
    k.rod([side * 0.5, 0.06, 0], [side * 0.5, 0.06, 1.1], 0.15, { paint: 'metal', seg: 6 });
  }
  // Its shells, a box of them on the side away from you, and the belt over into the breech.
  k.move([s * 0.5, 0.95, 0.2], (st) => ({ slide: [-s * 0.07 * st.kick, 0, 0] }), () => {
    for (let i = 0; i < 3; i++) { const x = s * (0.2 + 0.17 * i), y = G + 0.33 + 0.02 * i - 0.035 * i * i; k.rod([x, y, 0.36], [x, y, -0.08], 0.065, { paint: 'accent', seg: 6 }); k.rod([x, y, -0.07], [x, y, -0.22], 0.055, { r1: 0.015, paint: 'metal', seg: 6 }); }
  });
  k.box([0.36, 0.56, 0.8], [s * 0.6, 0.55, 0.2], { ...NONE, paint: 'patch', cut: 0.05 });
}
