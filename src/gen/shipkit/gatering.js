// The warp gate's ring, drawn into the ships' kit (docs/mockups/space-wrecks/minesgate.jpg, A): armoured segments, each two
// rims with a groove between them that its light runs along the inner edge of, and six coils standing out of it, a lamp at
// each one's tip. In the world's units about its middle, its hole along z; its light and its lamps are render/gate.js's.
import { TAU, block, ngon, pipe, plate, run, solid, stack } from './groundparts.js';

export const RING = 30;             // where its light runs
export const COILS = 6;
export const LAMP_AT = 43;          // how far out a coil's lamp stands
export const PAINTS = Object.freeze({ body: 0x6a747e, patch: 0x505963, dark: 0x1e2227, metal: 0x9ba3a9, accent: 0x3f8f9c, glow: 0x6ff3ff });
const SEGMENTS = 24, SEAM = 0.93;   // and the share of its stretch a segment fills
const RIM = [[31, 0.4], [31.6, 1.7], [32.6, 1.9], [33.2, 3.1], [36, 3], [36.6, 1.2]]; // a rim's outline, [out, to its side], from the light round

/** A stretch of ring from angle `a` to `b`, its section `pts` ([out, z]). */
const arc = (k, a, b, pts, o) => { const n = k.fine ? 2 : 1; return solid(k, Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return pts.map(([r, z]) => [Math.cos(t) * r, Math.sin(t) * r, z]); }), { ends: ['dark', 'dark'], ...o }); };
/** `draw()` stood on the ring at angle `a`: up is out from its middle. */
const outAt = (k, a, draw) => k.turned(([x, y, z]) => [Math.cos(a) * y + Math.sin(a) * x, Math.sin(a) * y - Math.cos(a) * x, z], draw);

/** The ring, or the first `sixths` of its six like parts: a coil and the stretch that goes on from it. */
export function drawGateRing(k, sixths = COILS) {
  for (let i = 0; i < (SEGMENTS / COILS) * sixths; i++) {
    const a = (i / SEGMENTS) * TAU, b = a + (TAU / SEGMENTS) * SEAM, n = i % (SEGMENTS / COILS), bare = n > 0 && n < SEGMENTS / COILS - 1; // (its coil's cheeks lie over the rest)
    for (const s of [-1, 1]) {
      const rim = arc(k, a, b, RIM.map(([r, z]) => [r, s * z]), { paint: (_, j) => (j === 3 ? (n ? 'body' : 'patch') : j === 0 ? 'accent' : j === 4 ? 'patch' : 'dark') });
      k.detail(() => { if (bare) for (const f of [0, 1]) plate(k, rim.face(f, 3), [0.08, 0.92], f ? [0.12, 0.88] : [0.2, 0.8], { rise: 0.22, paint: f === n % 2 ? 'patch' : 'body' }); });
    }
    arc(k, a, b, [[32.4, -1.8], [37, -1.8], [37, 1.8], [32.4, 1.8]], { paint: (_, j) => (j === 1 ? 'patch' : 'dark') });
    // What feeds the coils, along the back of it, and a box on it here and there.
    if (n === 2) k.detail(() => outAt(k, (a + b) / 2, () => block(k, [3.2, 1.3, 1.7], [0, 36.9, 0], { paint: 'metal', cut: 0.3 })));
    k.detail(() => { for (const z of [-0.9, 0.9]) run(k, [0, 0.5, 1].map((t) => { const c = a + (TAU / SEGMENTS) * t; return [Math.cos(c) * 37.25, Math.sin(c) * 37.25, z]; }), 0.3, { paint: 'dark' }); });
  }
  for (let i = 0; i < sixths; i++) outAt(k, (i / COILS) * TAU, () => {
    for (const s of [-1, 1]) { // its two cheeks, over the rims
      solid(k, [[31.5, 4.2, 1.1], [36, 3.7, 1.2], [41.5, 1.5, 0.7]].map(([y, w, d]) => [[-w, s * 3 - d], [w, s * 3 - d], [w, s * 3 + d], [-w, s * 3 + d]].map(([x, z]) => [x, y, z])), { paint: (band, j) => (j % 2 ? 'dark' : band ? 'body' : 'patch'), ends: ['dark', 'metal'] });
      k.detail(() => solid(k, [[33.2, 2.5, 0.3], [39.4, 1.2, 0.3]].map(([y, w, d]) => [[-w, s * (y > 36 ? 3.95 : 4.15) - d], [w, s * (y > 36 ? 3.95 : 4.15) - d], [w, s * (y > 36 ? 3.95 : 4.15) + d], [-w, s * (y > 36 ? 3.95 : 4.15) + d]].map(([x, z]) => [x, y, z])), { paint: 'accent', ends: ['accent', 'accent'] }));
    }
    pipe(k, [0, 34, 0], [0, LAMP_AT - 0.9, 0], 1.3, { n: 8, paint: 'dark' });
    for (const y of [35.6, 37.6, 39.6]) stack(k, [[y, ngon(k.fine ? 10 : 6, 2.2)], [y + 1.1, ngon(k.fine ? 10 : 6, 2.2)]], { paint: 'metal', ends: ['dark', 'dark'] }); // its windings
    stack(k, [[LAMP_AT - 1.5, ngon(8, 1.5)], [LAMP_AT - 0.9, ngon(8, 1.1)]], { paint: 'metal', ends: ['dark', 'dark'] }); // the lamp's seat
  });
}
