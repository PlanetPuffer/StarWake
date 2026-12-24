// A plain hull for the ship kit's tests and for tests/tools/arsenal.mjs (not a test file itself): just enough body to
// seat weapons in, with the seats a hull gives arm() (gen/shipkit/arsenal.js): a gun on each wing, a well on the
// spine for the first secondary and one on each wing for the second.

// Enough of a 2D canvas for the panel texture (render/kitship.js) in node; the browser has its own.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
export const stubCanvas = () => { globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; };

export function testHull(k) {
  k.hull([[-2.6, 0.1, 0.08, 0.08], [-1.6, 0.5, 0.3, 0.26], [0.4, 0.66, 0.36, 0.3], [1.9, 0.6, 0.3, 0.28]], { section: 'belt', paint: (z, s) => (s > 4 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
  k.wing([[0.5, 0, -0.5, 1.5, 0.22], [2.3, 0, 0.2, 1.4, 0.12]], { paint: (i, c) => (c > 0.8 ? 'accent' : 'body') });
  k.bell([0.45, -0.02, 2.5], 0.34);
  return {
    flame: 1.2,
    guns: [{ at: [1.95, 0, -1.0], u: 0.62 }],
    secondary: [{ at: [0, 0.34, 0.5], u: 0.7 }, { at: [1.2, 0.09, 0.55], u: 0.6, pair: true }],
  };
}
