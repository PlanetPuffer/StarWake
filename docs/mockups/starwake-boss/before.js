// The Gate as the first round drew it: six whole warships laid round a rim. Kept only to stand beside what it became
// (gate.js), on the sheet.
import { PAINTS, TAU, engine, gun, laid, living, seam, ship } from './blocks.js';

const of = (side, draw, more = {}) => ({ draw, paints: PAINTS[side], ...more });
const RIM = 37, N = 6;
export const BEFORE = {
  name: 'first gate', origin: true, unit: 10, radius: 60, paints: PAINTS.skin,
  pieces: {
    body: of('skin', (k) => {
      for (let i = 0; i < N; i++) { // the living rim, thin under a ship and swollen where two are knit
        const a = (i / N) * TAU, arc = [0, 0.25, 0.5, 0.75, 1].map((t) => { const q = a + (t * TAU) / N; return [Math.cos(q) * RIM, Math.sin(q) * RIM, 2]; });
        living(k, arc, [[8.5, 9], [6, 6], [5, 5], [6, 6], [8.5, 9]], { n: 7, sides: 12 });
        const b = a + 0.02; engine(k, [Math.cos(b) * RIM, Math.sin(b) * RIM, 20], [], 6.6, 18);
      }
      const inner = Array.from({ length: 13 }, (_, i) => { const q = (i / 12) * TAU; return [Math.cos(q) * (RIM - 7.4), Math.sin(q) * (RIM - 7.4), 0]; });
      seam(k, inner, 0.9);
    }),
    ...Object.fromEntries(Array.from({ length: N }, (_, i) => {
      const a = ((i + 0.5) / N) * TAU, side = i % 2 ? 'hegemony' : 'compact';
      return [`ship${i}`, of(side, (k) => {
        // Its bow along the rim, turned out of it, so the ring has teeth.
        laid(k, [0, 0, 0], [0, 0, a], 1, () => {
          k.turned(([x, y, z]) => { const c = Math.cos(0.34), s = Math.sin(0.34), u = -z, w = y; return [w * c + u * s, u * c - w * s, -x]; }, () => laid(k, [side === 'compact' ? 3 : -1, 3, -8], [0, 0, -0.95], 1, () => {
            ship(k, side === 'compact' ? 'talon' : 'bastion', [0, 0, 0], [], 0.72);
            for (const [y, z, u] of side === 'compact' ? [[7.4, -11, 1.35], [8.2, 1, 1.35], [9.2, 14, 1.2]] : [[8.6, -17.5, 1.5], [9.6, -8, 1.4]]) gun(k, [0, y, z], [0, 0.35, 0], u, { n: 3, long: 9, up: 0.1 });
          }));
        });
        gun(k, [Math.cos(a) * -3.5, Math.sin(a) * -3.5, -10], [0, 0, a + Math.PI / 2], 1.5, { n: 3, long: 12, up: 0 });
      }, { on: 'body', at: [Math.cos(a) * RIM, Math.sin(a) * RIM, 0] })];
    })),
    // The door: twelve plates of living hull that grow in from the rim and shut on the middle.
    ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * TAU;
      return [`leaf${i}`, of('skin', (k) => {
        const at = (r, q, z) => [Math.cos(a + q) * r, Math.sin(a + q) * r, z], z = i % 2 ? 0.9 : -0.9, R = RIM - 6;
        k.drape([[at(R, -0.3, z), at(R, 0.3, z)], [at(R * 0.62, -0.3, z), at(R * 0.62, 0.3, z)], [at(R * 0.2, -0.32, z), at(R * 0.2, 0.32, z)]].map(([p, q]) => [p, q, [q[0], q[1], q[2] + 1], [p[0], p[1], p[2] + 1], p]), { paint: (r) => (r === 0 ? (i % 2 ? 'patch' : 'skin') : 'accent'), ends: ['flesh', 'flesh'] });
        for (const [r, w] of [[0.86, 0.2], [0.7, 0.17], [0.5, 0.13]]) k.rod(at(R * r, -w, z - 0.7), at(R * r, w, z - 0.7), 0.8, { seg: 4, paint: 'dark' });
        k.rod(at(R, -0.02, z - 0.8), at(R * 0.3, -0.02, z - 0.8), 0.9, { seg: 4, paint: 'body' });
        if (i % 3 === 0) seam(k, [at(R, -0.27, z - 0.4), at(R * 0.6, -0.27, z - 0.4), at(R * 0.22, -0.27, z - 0.4)], 0.32);
      }, { on: 'body' })];
    })),
  },
  /** `spin`: how far it has rolled; `shut` (0 to 1): its door; `out`: the ships that have left it. */
  pose({ spin = 0, shut = 0, out = [] }, p) {
    p.body.rotation.z = spin;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, leaf = p[`leaf${i}`], u = Math.min(1, Math.max(0, shut * 1.25 - (i % 3) * 0.08)); leaf.visible = u > 0.02; leaf.position.set(Math.cos(a) * (1 - u) * RIM * 0.72, Math.sin(a) * (1 - u) * RIM * 0.72, 1); }
    for (let i = 0; i < N; i++) p[`ship${i}`].visible = !out.includes(i);
  },
};
