// What a ship carries, seen on it: a small model for each primary and each secondary, drawn into the ship's own kit so it
// costs no draw call. Each is told by its back and its outline, since that is what the chase camera sees.
// A primary is drawn from its mouth (the origin) back along +Z; a secondary stands on the origin, up +Y, firing along -Z.
// The Bloom's (acid sprayer, spore pod) are growths. Units: the seat's own `u`.
const ball = (k, [x, y, z], r, paint, { both = x > 0, long = 1 } = {}) => k.hull([-1, -0.72, 0, 0.72, 1].map((t) => { const w = Math.max(0.02, Math.sqrt(1 - t * t)) * r; return [z + t * r * long, w, w, w, x, y]; }), { section: 'round', smooth: true, steps: 2, paint, both });
const tube = (k, [x, y], z0, z1, r, paint, o = {}) => k.drum([x, y], [[z0, 0.001, 0.001, 'soot'], [z0, r * 0.7, r * 0.7, paint], [z0, r, r, paint], [z1, r, r, paint], [z1, 0.001, 0.001, paint]], { seg: 12, ...o });
const kick = (s) => ({ slide: [0, 0, 0.16 * s.kick] });

export const PRIMARIES = {
  /** Two short ringed barrels side by side: the plain gun. */
  pulse(k) {
    k.move([0, 0, 0.6], kick, () => {
      for (const z of [0, 0.4, 0.56, 0.72]) k.drum([0.15, 0], [[z, 0.07, 0.07, 'dark'], [z, 0.115, 0.115, 'dark'], [z + 0.1, 0.115, 0.115, 'dark'], [z + 0.1, 0.07, 0.07, 'dark']], { seg: 10 });
      tube(k, [0.15, 0], 0.02, 1, 0.075, 'metal');
    });
    k.box([0.62, 0.3, 0.75], [0, 0, 1.2], { paint: 'accent', both: false, nose: [0.9, 0.8] });
    k.drum([0.15, 0], [[1.5, 0.12, 0.12, 'dark'], [1.68, 0.12, 0.12, 'dark'], [1.68, 0.07, 0.07, 'lamp'], [1.66, 0.001, 0.001, 'lamp']], { seg: 12 });
  },
  /** A fat drum behind three bores: a round back as wide as the gun. */
  scatter(k) {
    k.move([0, 0, 0.6], kick, () => {
      for (const a of [1.57, 3.67, 5.76]) tube(k, [0.12 * Math.cos(a), 0.12 * Math.sin(a)], 0, 0.8, 0.1, 'metal', { both: false });
      k.drum([0, 0], [[0.1, 0.24, 0.24, 'dark'], [0.1, 0.27, 0.27, 'dark'], [0.26, 0.27, 0.27, 'dark'], [0.26, 0.2, 0.2, 'dark']], { both: false, seg: 14 });
    });
    k.drum([0, 0], [[0.7, 0.25, 0.25, 'dark'], [0.76, 0.42, 0.42, 'metal'], [1.24, 0.42, 0.42, 'metal'], [1.3, 0.36, 0.36, 'dark'], [1.3, 0.14, 0.14, 'dark'], [1.42, 0.12, 0.12, 'dark'], [1.42, 0.001, 0.001, 'dark']], { both: false, seg: 16 });
    k.detail(() => { for (let i = 0; i < 6; i++) { const a = i * 1.047; tube(k, [0.25 * Math.cos(a), 0.25 * Math.sin(a)], 1.28, 1.36, 0.07, 'accent', { both: false, seg: 8 }); } });
  },
  /** Two long rails one over the other, a lit gap between, a tall block of capacitors behind. */
  rail(k) {
    k.move([0, 0, 1], kick, () => {
      for (const y of [0.19, -0.19]) k.box([0.13, 0.14, 2.1], [0, y, 1.05], { paint: 'metal', both: false, cut: 0.02 });
      k.box([0.04, 0.05, 1.9], [0, 0, 1.0], { paint: 'lamp', both: false, cut: 0 });
      for (const z of [0.14, 0.7, 1.26]) k.box([0.22, 0.62, 0.12], [0, 0, z], { paint: 'dark', both: false, cut: 0.03 });
    });
    k.box([0.32, 0.8, 0.72], [0, 0.05, 2.1], { paint: 'accent', both: false, nose: [0.8, 0.8] });
    for (const y of [0.3, 0.05, -0.2]) k.box([0.18, 0.055, 0.05], [0, y, 2.47], { paint: 'lamp', both: false, cut: 0 });
    k.box([0.07, 0.3, 0.6], [0, 0.55, 2.1], { paint: 'dark', both: false, nose: [1, 0.3] });
  },
  /** Five needles in a row out of a flat, wide box. */
  needlegun(k) {
    k.move([0, 0, 0.6], kick, () => { for (const x of [0, 0.16, 0.32]) k.rod([x, 0, 0], [x, 0, 1], 0.035, { paint: 'metal', both: x > 0, seg: 6 }); });
    k.box([0.98, 0.18, 0.16], [0, 0, 0.42], { paint: 'dark', both: false });
    k.box([1.06, 0.3, 0.8], [0, 0, 1.15], { paint: 'accent', both: false, nose: [0.9, 0.7] });
    for (const x of [0, 0.2, 0.4]) k.box([0.11, 0.07, 0.05], [x, 0.02, 1.56], { paint: 'lamp', both: x > 0, cut: 0 });
    k.box([0.3, 0.2, 0.5], [0, 0.2, 1.15], { paint: 'dark', both: false });
  },
  /** A coil of rings round a spindle, three prongs in front, a lit ball behind. */
  arccaster(k) {
    for (const a of [1.57, 3.67, 5.76]) k.rod([0.26 * Math.cos(a), 0.26 * Math.sin(a), 0.62], [0.09 * Math.cos(a), 0.09 * Math.sin(a), 0], 0.045, { r1: 0.02, paint: 'metal' });
    ball(k, [0, 0, 0.16], 0.09, 'lamp', { both: false });
    k.rod([0, 0, 0.5], [0, 0, 1.3], 0.1, { paint: 'dark' });
    for (const z of [0.6, 0.78, 0.96, 1.14]) k.drum([0, 0], [[z, 0.2, 0.2, 'accent'], [z, 0.32, 0.32, 'accent'], [z + 0.09, 0.32, 0.32, 'accent'], [z + 0.09, 0.2, 0.2, 'accent']], { both: false, seg: 14 });
    k.box([0.3, 0.3, 0.2], [0, 0, 1.36], { paint: 'dark', both: false });
    ball(k, [0, 0.08, 1.6], 0.16, 'lamp', { both: false });
    k.rod([0.24, -0.12, 1.36], [0.24, 0.3, 1.66], 0.04, { paint: 'metal', both: true });
  },
  /** One heavy six-sided barrel under a round pan of slugs. */
  ricochet(k) {
    k.move([0, 0, 0.6], kick, () => {
      k.drum([0, 0], [[0, 0.001, 0.001, 'soot'], [0, 0.11, 0.11, 'metal'], [0, 0.19, 0.19, 'metal'], [0.28, 0.19, 0.19, 'dark'], [0.32, 0.14, 0.14, 'metal'], [1.0, 0.14, 0.14, 'metal']], { both: false, seg: 6 });
    });
    k.box([0.34, 0.34, 0.8], [0, 0, 1.25], { paint: 'dark', both: false, tail: [0.8, 0.8] });
    k.drum([0, 0], [[0.18, 0.42, 0.42, 'accent'], [0.34, 0.42, 0.42, 'accent'], [0.4, 0.34, 0.34, 'dark'], [0.4, 0.1, 0.1, 'metal'], [0.46, 0.1, 0.1, 'metal'], [0.46, 0.001, 0.001, 'metal']], { both: false, seg: 16, stand: [0, 1.2] });
    k.box([0.5, 0.12, 0.3], [0, -0.05, 1.6], { paint: 'metal', both: false });
  },
  /** A lit rod held in three lens hoops: slim, bright, open. */
  beamcarbine(k) {
    k.rod([0, 0, 0.1], [0, 0, 1.5], 0.05, { paint: 'lamp' });
    for (const [z, r] of [[0, 0.17], [0.5, 0.21], [1, 0.25]]) k.drum([0, 0], [[z, r - 0.05, r - 0.05, 'dark'], [z, r, r, 'accent'], [z + 0.09, r, r, 'dark'], [z + 0.09, r - 0.05, r - 0.05, 'dark']], { both: false, seg: 16 });
    for (const a of [0.52, 2.62, 4.71]) k.rod([0.15 * Math.cos(a), 0.15 * Math.sin(a), 0.04], [0.25 * Math.cos(a), 0.25 * Math.sin(a), 1.4], 0.022, { paint: 'metal' });
    k.hull([[1.36, 0.27, 0.27, 0.27], [1.5, 0.3, 0.3, 0.3], [1.86, 0.2, 0.2, 0.2]], { section: 'facet', ends: ['dark', 'glass'] });
  },
  /** Six barrels that spin, and a box of slugs hung on its outer side (`side` 1 the right). */
  massdriver(k, side) {
    k.move([0, 0, 0.6], (s) => ({ turn: [0, 0, s.spin] }), () => {
      for (let i = 0; i < 6; i++) { const a = i * 1.047; tube(k, [0.17 * Math.cos(a), 0.17 * Math.sin(a)], 0, 1.05, 0.07, 'metal', { both: false, seg: 7 }); }
      for (const z of [0.12, 0.66]) k.drum([0, 0], [[z, 0.1, 0.1, 'dark'], [z, 0.26, 0.26, 'dark'], [z + 0.1, 0.26, 0.26, 'dark'], [z + 0.1, 0.1, 0.1, 'dark']], { both: false, seg: 12 });
    });
    k.drum([0, 0], [[1.0, 0.2, 0.2, 'dark'], [1.0, 0.31, 0.31, 'dark'], [1.5, 0.31, 0.31, 'dark'], [1.62, 0.18, 0.18, 'metal'], [1.62, 0.001, 0.001, 'metal']], { both: false, seg: 14 });
    k.box([0.4, 0.62, 0.62], [0.46 * side, 0.12, 1.25], { paint: 'accent', both: false });
    k.box([0.3, 0.14, 0.24], [0.2 * side, 0.36, 1.2], { paint: 'metal', both: false });
  },
  /** A swollen gland behind a horn spout, two lit sacs on it. */
  acidsprayer(k) {
    k.hull([[0, 0.12, 0.12, 0.12], [0.12, 0.09, 0.09, 0.09], [0.5, 0.13, 0.13, 0.13], [0.9, 0.3, 0.3, 0.28], [1.35, 0.36, 0.38, 0.32], [1.75, 0.18, 0.2, 0.18], [1.9, 0.05, 0.05, 0.05]], { section: 'round', smooth: true, steps: 3, paint: 'flesh', ends: ['vein', 'flesh'] });
    ball(k, [0.3, 0.12, 1.3], 0.17, 'vein', { long: 1.5 });
    k.hull([[0.85, 0.03, 0.04, 0.1, 0, 0.28], [1.35, 0.05, 0.05, 0.1, 0, 0.38], [1.75, 0.03, 0.03, 0.1, 0, 0.2]], { section: 'facet', paint: 'vein' });
  },
};

/** A missile with its nose at -Z, its tail at `z`. */
function missile(k, [x, y, z], len, r, { nose = 'accent', skin = 'body', fins = 1.9, spike = 0 } = {}) {
  k.drum([x, y], [[z - len - spike, 0.001, 0.001, spike ? 'metal' : nose], [z - len * 0.98, r * (spike ? 0.35 : 0.55), r * (spike ? 0.35 : 0.55), nose], [z - len * 0.8, r, r, skin], [z - len * 0.24, r, r, 'accent'], [z - len * 0.14, r, r, skin], [z, r * 0.86, r * 0.86, 'dark'], [z, r * 0.6, r * 0.6, 'soot'], [z - 0.06, 0.001, 0.001, 'soot']], { both: false, seg: 10 });
  k.box([r * 2 * fins, 0.025, len * 0.22], [x, y, z - len * 0.12], { paint: 'accent', both: false, nose: [0.55, 1], cut: 0 });
  k.box([0.025, r * 2 * fins, len * 0.22], [x, y, z - len * 0.12], { paint: 'accent', both: false, nose: [1, 0.55], cut: 0 });
}

/** Each secondary: `rounds` is how many this seat holds, `one(i, draw)` draws its i-th while it is there. */
export const SECONDARIES = {
  /** Fat finned missiles on a rail, one for each charge. */
  seeker(k, { rounds, one }) {
    k.box([0.16, 0.2, 1.1], [0, 0.1, 0], { paint: 'dark', both: false });
    const at = rounds === 1 ? [[0, 0.33]] : [[-0.2, 0.22], [0.2, 0.22], [0, 0.55], [-0.38, 0.55], [0.38, 0.55]];
    if (rounds > 2) k.box([0.1, 0.5, 0.7], [0, 0.3, 0], { paint: 'dark', both: false });
    for (let i = 0; i < rounds; i++) { const [x, y] = at[i]; k.box([0.08, 0.06, 0.5], [x, y - 0.12, 0], { paint: 'metal', both: false }); one(i, () => missile(k, [x, y, 0.55], 1.1, 0.135)); }
  },
  /** Up to three long darts, a steel spike for a nose, broad fins. */
  penetrator(k, { rounds, one }) {
    k.box([0.18, 0.18, 1.0], [0, 0.09, 0], { paint: 'dark', both: false });
    if (rounds > 1) k.box([0.64, 0.08, 0.5], [0, 0.18, 0], { paint: 'metal', both: false });
    if (rounds > 2) k.box([0.1, 0.44, 0.5], [0, 0.36, 0], { paint: 'dark', both: false });
    const at = rounds === 1 ? [[0, 0.38]] : [[-0.27, 0.38], [0.27, 0.38], [0, 0.72]];
    for (let i = 0; i < rounds; i++) { const [x, y] = at[i]; one(i, () => missile(k, [x, y, 0.8], 1.3, 0.16, { fins: rounds > 1 ? 1.6 : 2.6, spike: 0.6, nose: 'metal', skin: 'dark' })); }
  },
  /** A square pod of twelve tubes; a volley spent leaves its tubes dark. */
  swarm(k, { rounds, one }) {
    k.box([0.96, 0.72, 0.95], [0, 0.4, 0], { paint: 'accent', both: false });
    k.box([0.86, 0.62, 1.0], [0, 0.4, 0], { paint: 'dark', both: false, cut: 0.02 });
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.2, y = 0.2 + j * 0.2;
      k.drum([x, y], [[0.44, 0.075, 0.075, 'soot'], [0.505, 0.075, 0.075, 'soot'], [0.505, 0.001, 0.001, 'soot']], { both: false, seg: 6 });
      one(rounds > 1 ? Math.floor((i * rounds) / 4) : 0, () => { for (const [a, b] of [[0.45, 0.54], [-0.56, -0.45]]) k.drum([x, y], [[a, 0.001, 0.001, 'metal'], [a, 0.065, 0.065, 'metal'], [b, 0.065, 0.065, 'metal'], [b, 0.001, 0.001, 'metal']], { both: false, seg: 8 }); });
    }
  },
  /** A long spar with a lit tip, its charge a bright bar down its back. */
  lance(k, { one }) {
    for (const z of [-0.4, 0.35]) k.box([0.14, 0.3, 0.16], [0, 0.15, z], { paint: 'dark', both: false });
    k.hull([[-1.25, 0.03, 0.03, 0.03, 0, 0.36], [-0.9, 0.1, 0.1, 0.1, 0, 0.36], [0.5, 0.15, 0.15, 0.15, 0, 0.36], [0.8, 0.22, 0.24, 0.2, 0, 0.36]], { section: 'facet', paint: 'metal', ends: ['lamp', 'dark'] });
    for (const z of [-0.75, -0.35, 0.05]) k.drum([0, 0.36], [[z, 0.1, 0.1, 'accent'], [z, 0.21, 0.21, 'accent'], [z + 0.08, 0.21, 0.21, 'accent'], [z + 0.08, 0.1, 0.1, 'accent']], { both: false, seg: 12 });
    one(0, () => { k.box([0.05, 0.06, 1.0], [0, 0.54, 0.25], { paint: 'lamp', both: false, cut: 0 }); ball(k, [0, 0.36, 0.84], 0.12, 'lamp', { both: false }); ball(k, [0, 0.36, -1.25], 0.08, 'lamp', { both: false }); });
  },
  /** One short fat cannon on a turntable, its shells stood round it. */
  flak(k, { rounds, one }) {
    k.drum([0, 0], [[0, 0.4, 0.4, 'dark'], [0.12, 0.4, 0.4, 'metal'], [0.12, 0.001, 0.001, 'metal']], { both: false, seg: 14, stand: [0, 0] });
    k.box([0.42, 0.34, 0.56], [0, 0.32, 0.05], { paint: 'accent', both: false, nose: [0.8, 0.8] });
    k.drum([0, 0.38], [[-0.95, 0.001, 0.001, 'soot'], [-0.9, 0.12, 0.12, 'soot'], [-0.95, 0.12, 0.12, 'dark'], [-0.95, 0.2, 0.2, 'dark'], [-0.7, 0.2, 0.2, 'dark'], [-0.7, 0.14, 0.14, 'metal'], [-0.15, 0.16, 0.16, 'metal']], { both: false, seg: 12 });
    for (let i = 0; i < rounds; i++) { const x = (i - (rounds - 1) / 2) * 0.24; one(i, () => k.drum([x, 0], [[0.1, 0.09, 0.09, 'metal'], [0.42, 0.09, 0.09, 'accent'], [0.62, 0.02, 0.02, 'accent']], { both: false, seg: 8, stand: [0, 0.46] })); }
  },
  /** A rack sloping aft with round, studded mines in it, a light on each. */
  mines(k, { rounds, one }) {
    k.box([0.86, 0.1, 1.0], [0, 0.1, 0], { paint: 'dark', both: false, rot: [0.16, 0, 0] });
    k.box([0.06, 0.34, 1.0], [0.43, 0.22, 0], { paint: 'accent', rot: [0.16, 0, 0] });
    const at = [[-0.2, 0.28, 0.3], [0.2, 0.28, 0.3], [0, 0.34, -0.06], [-0.2, 0.42, -0.36], [0.2, 0.42, -0.36], [0, 0.6, 0.12]];
    for (let i = 0; i < rounds; i++) { const [x, y, z] = at[rounds === 1 ? 2 : i]; one(i, () => {
      ball(k, [x, y, z], 0.18, 'dark', { both: false });
      k.drum([x, y], [[z - 0.03, 0.18, 0.18, 'metal'], [z - 0.03, 0.2, 0.2, 'metal'], [z + 0.03, 0.2, 0.2, 'metal'], [z + 0.03, 0.18, 0.18, 'metal']], { both: false, seg: 12 });
      k.box([0.08, 0.05, 0.08], [x, y + 0.17, z + 0.06], { paint: 'lamp', both: false, cut: 0 });
    }); }
  },
  /** A big upright hoop with a light hung in the middle of it. */
  emp(k, { one }) {
    k.box([0.94, 0.34, 0.42], [0, 0.17, 0], { paint: 'dark', both: false, nose: [0.9, 0.7], tail: [0.9, 0.7] });
    k.drum([0, 0.44], [[-0.1, 0.34, 0.34, 'accent'], [-0.1, 0.46, 0.46, 'accent'], [0.1, 0.46, 0.46, 'accent'], [0.1, 0.34, 0.34, 'accent'], [-0.1, 0.34, 0.34, 'dark']], { both: false, seg: 20 });
    k.detail(() => { for (let i = 0; i < 6; i++) { const a = 0.52 + i * 1.047; k.box([0.12, 0.16, 0.26], [0.42 * Math.cos(a), 0.44 + 0.42 * Math.sin(a), 0], { paint: 'dark', both: false, rot: [0, 0, a - 1.571] }); } });
    for (const a of [0.52, 2.62]) k.rod([0.38 * Math.cos(a), 0.44 + 0.38 * Math.sin(a), 0], [0, 0.44, 0], 0.035, { paint: 'metal' });
    k.rod([0, 0.1, 0], [0, 0.44, 0], 0.05, { paint: 'metal' });
    one(0, () => ball(k, [0, 0.44, 0], 0.13, 'lamp', { both: false }));
  },
  /** A wide tube cocked up at the sky on two legs, its shells laid behind. */
  siegemortar(k, { rounds, one }) {
    k.box([0.8, 0.1, 0.9], [0, 0.05, 0], { paint: 'dark', both: false });
    k.hull([[-0.72, 0.27, 0.27, 0.27, 0, 0.3], [-0.6, 0.27, 0.27, 0.27, 0, 0.3], [-0.58, 0.22, 0.22, 0.22, 0, 0.3], [0.2, 0.25, 0.25, 0.25, 0, 0.3], [0.32, 0.18, 0.18, 0.18, 0, 0.3]], { section: 'round', paint: (z) => (z < -0.59 ? 'accent' : 'metal'), ends: ['soot', 'dark'], rot: [0.42, 0, 0], pivot: [0, 0.3, 0.1] });
    k.rod([0.32, 0.1, -0.3], [0.2, 0.5, -0.34], 0.045, { paint: 'dark', both: true });
    for (let i = 0; i < rounds; i++) { const x = (i - (rounds - 1) / 2) * 0.27; one(i, () => k.drum([x, 0.2], [[0.12, 0.05, 0.05, 'accent'], [0.3, 0.12, 0.12, 'accent'], [0.55, 0.12, 0.12, 'dark'], [0.62, 0.07, 0.07, 'metal'], [0.62, 0.001, 0.001, 'metal']], { both: false, seg: 10 })); }
  },
  /** A knot of flesh with a lit sac for each spore. */
  sporepod(k, { rounds, one }) {
    k.hull([[-0.5, 0.08, 0.06, 0.04, 0, 0.06], [-0.1, 0.36, 0.26, 0.08, 0, 0.06], [0.35, 0.32, 0.2, 0.08, 0, 0.06], [0.6, 0.08, 0.05, 0.04, 0, 0.06]], { section: 'round', smooth: true, steps: 3, paint: 'flesh' });
    const at = rounds === 1 ? [[0, 0.44, 0]] : [[-0.24, 0.38, 0.12], [0.24, 0.38, 0.12], [0, 0.56, -0.2], [0, 0.4, 0.4]];
    for (let i = 0; i < rounds; i++) { const [x, y, z] = at[i]; k.rod([x * 0.5, 0.1, z * 0.6], [x, y, z], 0.09, { paint: 'flesh', r1: 0.12 }); one(i, () => { ball(k, [x, y, z], 0.21, 'vein', { both: false }); k.drum([x, y], [[z - 0.05, 0.18, 0.18, 'flesh'], [z - 0.05, 0.225, 0.225, 'flesh'], [z + 0.05, 0.225, 0.225, 'flesh'], [z + 0.05, 0.18, 0.18, 'flesh']], { both: false, seg: 12 }); }); }
  },
};

/** A slot with nothing in it: a bare plate with its bolts. */
const bare = (k) => { k.box([0.5, 0.07, 0.7], [0, 0.035, 0], { paint: 'dark', both: false }); k.box([0.14, 0.05, 0.4], [0, 0.09, 0], { paint: 'metal', both: false }); };

/**
 * Puts `loadout` ({ primary, secondaries: [{ id, charges } or null, …] }, its open slots only) on a ship drawn in `k`: its primary at every
 * gun seat (`guns`: { at: its mouth, u, on }), each open slot's secondary at that slot's seat (`secondary`: { at, u, dir, on,
 * pair }: `pair` the same weapon both sides, sharing its charges out; `on`, for either, the moving part it rides).
 */
export function arm(k, { guns, secondary }, loadout) {
  const seated = (on, left, put) => (on === undefined ? put() : k.ride(on, left, put));
  for (const { at: [x, y, z], u, on } of guns) for (const s of [1, -1]) seated(on, x * s < 0, () => k.place([x * s, y, z], u, () => PRIMARIES[loadout.primary](k, s)));
  loadout.secondaries.forEach((item, slot) => {
    const seat = secondary[slot], sides = seat.pair ? [1, -1] : [1];
    sides.forEach((s, side) => {
      const [x, y, z] = seat.at, mine = item ? Array.from({ length: item.charges }, (_, n) => n).filter((n) => n % sides.length === side || item.charges === 1) : [];
      const put = () => k.place([x * s, y, z], seat.u, () => (item ? SECONDARIES[item.id](k, { rounds: Math.max(1, mine.length), one: (i, draw) => { if (i < mine.length) k.load(slot, mine[i], draw); } }) : bare(k)), seat.dir ?? 1);
      seated(seat.on, x * s < 0, put);
    });
  });
}
