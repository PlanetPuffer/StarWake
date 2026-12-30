// The marker a cruiser over your base lets down through the clouds (sim/cruiserabove.js), a drawing for each navy: a small machine that hangs over what it lights, its lamp down.
// The Hegemony's: a dark six-sided drum in a claw of three bronze plates. The Compact's: a pale lens in a broken ring. The Bloom's: a spore in claws of bone (satbelow.js, as all three). Drawn into the ship kit, up +y; the world's units are MARKER_UNIT times its own.

export const MARKER_UNIT = 1.5;
/** Where its lamp is, over its middle (the kit's units): its light comes down from there. */
export const LAMP_AT = -4.2;

/** What `draw` puts down flat ([x, z] of a sheet) stood upright, its z up, and turned `a` round the marker. */
const upright = (k, a, draw) => k.turned(([x, y, z]) => [x * Math.cos(a) - y * Math.sin(a), z, -x * Math.sin(a) - y * Math.cos(a)], draw);
const round = (n, draw) => { for (let i = 0; i < n; i++) draw((2 * Math.PI * i) / n); };
/** A stretch of a flat ring between `r0` and `r1` out, `long` radians from `a`, as a sheet's outline. */
const arc = (r0, r1, a, long, n = 8) => [r1, r0].flatMap((r, back) => Array.from({ length: n + 1 }, (_, i) => { const at = a + long * (back ? 1 - i / n : i / n); return [Math.sin(at) * r, Math.cos(at) * r]; }));
/** Its lamp, a ball half out of its collar. */
const lamp = (k, y, r) => k.drum([0, 0], [[y - r, 0.02, 0.02, 'lamp'], [y - r * 0.86, r * 0.5, r * 0.5, 'lamp'], [y - r * 0.5, r * 0.86, r * 0.86, 'lamp'], [y, r, r, 'lamp'], [y + r * 0.6, r * 0.8, r * 0.8, 'lamp']], { seg: 14, stand: [0, 0] });

function hegemony(k) {
  k.drum([0, 0], [[-3.4, 0.02, 0.02, 'dark'], [-3.4, 2.6, 2.6, 'dark'], [-2.6, 3.6, 3.6, 'body'], [-1.6, 3.6, 3.6, 'dark'], [-0.6, 4.4, 4.4, 'body'], [3.8, 4.4, 4.4, 'patch'], [4.6, 3.1, 3.1, 'body'], [5.4, 3.1, 3.1, 'patch'], [6.8, 2.2, 2.2, 'dark'], [7, 0.02, 0.02, 'dark']], { seg: 6, stand: [0, 0] });
  k.drum([0, 0], [[1, 4.36, 4.36, 'lamp'], [1.2, 4.7, 4.7, 'lamp'], [2.2, 4.7, 4.7, 'lamp'], [2.4, 4.36, 4.36, 'lamp']], { seg: 6, stand: [0, 0] });
  k.drum([0, 0], [[-5.3, 2.2, 2.2, 'metal'], [-5.4, 2.9, 2.9, 'metal'], [-4.6, 3.4, 3.4, 'metal'], [-3.2, 2.6, 2.6, 'metal']], { seg: 12, stand: [0, 0] });
  lamp(k, -4.2, 2.4);
  round(3, (a) => upright(k, a, () => {
    k.sheet([[3.6, 3.4], [8.2, 5.8], [9.4, 4.6], [8.7, 0.4], [6.8, -5.6], [6, -6.2], [6.3, 0.6], [3.6, 0.2]], 0, 1.5, { paint: 'accent' });
    k.sheet([[7.4, 4.8], [9.1, 5], [8.8, 3.4], [7.6, 2.6]], 0, 2.3, { paint: 'metal', cut: 0.25 });
  }));
}

function compact(k) {
  k.drum([0, 0], [[-2.4, 0.02, 0.02, 'dark'], [-2.4, 1.9, 1.9, 'body'], [-1.2, 2.7, 2.7, 'body'], [1, 2.9, 2.9, 'body'], [2, 2.75, 2.75, 'accent'], [2.6, 2.6, 2.6, 'body'], [3.4, 2.4, 2.4, 'body'], [5, 1.4, 1.4, 'patch'], [5.4, 0.02, 0.02, 'patch']], { seg: 18, stand: [0, 0] });
  k.drum([0, 0], [[-3.9, 1.7, 1.7, 'dark'], [-4, 2.5, 2.5, 'dark'], [-3, 2.9, 2.9, 'dark'], [-2.2, 1.8, 1.8, 'dark']], { seg: 18, stand: [0, 0] });
  lamp(k, -3.3, 2.05);
  round(3, (a) => {
    k.sheet(arc(6.6, 8.3, a - 0.78, 1.56), 1.2, 1.7, { paint: 'body' });
    k.sheet(arc(8.2, 8.75, a - 0.65, 1.3), 1.2, 0.6, { paint: 'lamp' });
    upright(k, a - Math.PI / 2, () => k.sheet([[2.3, 2.2], [6.9, 1.8], [6.9, 0.6], [2.3, 0]], 0, 0.9, { paint: 'accent' }));
  });
}

/** The Bloom's: a spore that hangs in a cage of four bone claws, its light under it. */
function bloom(k) {
  k.drum([0, 0], [[-3.2, 0.02, 0.02, 'dark'], [-3.2, 1.8, 1.8, 'dark'], [-1.8, 3.3, 3.3, 'accent'], [0.2, 3.9, 3.9, 'accent'], [0.7, 3.9, 3.9, 'lamp'], [1.1, 3.9, 3.9, 'accent'], [3.0, 3.0, 3.0, 'body'], [4.6, 1.5, 1.5, 'patch'], [5.6, 0.02, 0.02, 'patch']], { seg: 10, stand: [0, 0] });
  lamp(k, -3.4, 2.1);
  round(4, (a) => upright(k, a, () => {
    k.sheet([[2.6, 4.6], [5.2, 4.2], [7.2, 1.8], [7.0, -1.8], [4.6, -5.2], [4.0, -4.6], [5.3, -1.4], [5.2, 1.2], [3.8, 2.6], [2.4, 3.0]], 0, 1.3, { paint: 'body' });
    k.sheet([[5.4, 3.8], [7.4, 1.8], [7.3, -0.6], [6.3, -0.4], [6.3, 1.4], [5, 3]], 0, 1.9, { paint: 'accent', cut: 0.25 });
  }));
}

export const DRAW_MARKER = Object.freeze({ hegemony, compact, bloom });
export const MARKER_PAINTS = Object.freeze({
  hegemony: { body: 0x5e6670, patch: 0x747d88, dark: 0x464d56, metal: 0x8b939c, accent: 0xae7f4a, lamp: 0xffa040 },
  compact: { body: 0xd9d3c2, patch: 0xb9b4a4, dark: 0x343a44, metal: 0x8b929b, accent: 0x2b68b0, lamp: 0x9fdcff },
  bloom: { body: 0xddd3ba, patch: 0xbfb49b, dark: 0x3a2540, metal: 0x9a8f7c, accent: 0x7c4577, lamp: 0xa8e048 },
});
