// What the Crescent hauls: a wreck on a line, and the same ship awake as it leaves, at their true sizes; and `rides`, what
// the round tool stands round it for a state of it. For the first wreck, on the second winch's line: `throw` (0 to 1) how far
// the line is out, `haul` how far the wreck is in, `aft` where along the ship it then is (kit units: HELD's in the cradle). For the
// others, gunboats waiting on their lines: `others` (0 or 1), `drift` how far those have come, and `loose` (0 to 1) how far
// the one on the first winch has gone once that is shot off.
import { drawRaider } from '../../../src/gen/shipkit/raiders.js';
import { BLOOM_PAINT, wornPalette } from '../../../src/gen/palettes.js';
import { createRng } from '../../../src/core/rng.js';
import { CLEAR_Z, HELD, MOUTHS, UNIT } from '../../../src/gen/warships/crescent.js';
import { LOOK, TAU, lerp } from '../../../src/gen/warships/crescentkit.js';

// The gunboat, 10 long, which is most of what it wakes; the biggest that dies in a wave of its sector, the reaver, 14.
const HULLS = { reaver: { role: 'reaver', side: 'rogue', cage: [5.6, 4.0], hoops: [-4, 0.5, 5], shell: [[0, -3, 1.7], [-1.5, 2, 1.8]], top: 1.5 }, gunboat: { role: 'gunboat', side: 'hegemony', cage: [4.8, 3.6], hoops: [-3, 2.6], shell: [[0.4, -1, 1.5]], top: 1.6 } };
/** What has hold of a wreck: hoops of lit growth, tied along its length, big enough to be found from far off. */
function caged(k, { cage: [rx, ry], hoops, ...spec }) {
  drawRaider(k, spec);
  const p = (z, n) => { const a = (n / 8) * TAU + 0.2; return [Math.cos(a) * rx, Math.sin(a) * ry, z]; };
  for (const z of hoops) for (let i = 0; i < 8; i++) k.rod(p(z, i), p(z, i + 1), 0.34, { seg: 5, paint: 'lamp' });
  for (let i = 0; i < 8; i += 2) k.rod(p(hoops[0], i), p(hoops.at(-1), i), 0.2, { seg: 5, paint: 'lamp' });
}
/** Growth over a hull: lapped plates of the Bloom's, lit between. */
function grown(k, { shell, top, ...spec }) {
  drawRaider(k, spec);
  for (const [x, z, r] of shell) for (const s of [1, -1]) {
    k.hull([[z - r, 0.3, 0.2, 0.6, s * (x + 1.1), top], [z - r * 0.3, r * 0.6, 0.7, 0.8, s * (x + 1.1), top], [z + r, r * 0.3, 0.3, 0.6, s * (x + 1.1), top]], { section: 'facet', paint: 'accent' });
    k.rod([s * (x + 1.1), top + 0.6, z - r * 0.3], [s * (x + 1.1), top + 0.75, z + r * 0.6], 0.22, { seg: 5, paint: 'vein' });
  }
}
const ASH = { body: 0x968f84, accent: 0x7a6452, patch: 0x76706a, metal: 0x807c76, dark: 0x201e1d, glass: 0x08090a, lamp: LOOK.paints.lamp, vein: 0x1a1512, fire: 0x120d0a, mark: 0x3a3632, bar: 0x3a3632 };
const AWAKE = { ...BLOOM_PAINT, accent: LOOK.paints.accent, vein: LOOK.paints.vein }, worn = wornPalette(createRng(3), 'hegemony');
export const RIDERS = [
  ...Object.entries(HULLS).flatMap(([name, spec]) => [
    { name: `${name} wreck`, unit: 1.04, draw: (k) => caged(k, spec), palette: worn, paints: ASH },
    { name: `${name} awake`, unit: 1.04, draw: (k) => grown(k, spec), palette: { ...worn, engine: LOOK.flame.color }, paints: AWAKE, radius: 8, flame: 2.6 },
  ]),
  // A line, ten long down its -z, stretched to what it must span.
  { name: 'line', draw: (k) => k.rod([0, 0, 0], [0, 0, -10], 0.8, { seg: 6, paint: 'lamp' }), paints: { lamp: LOOK.paints.lamp } },
];

/** The point `t` of the way along `path`, by its corners' own shares of its length. */
function along(path, t) {
  const legs = path.slice(1).map((p, i) => Math.hypot(...p.map((v, k) => v - path[i][k]))), all = legs.reduce((a, b) => a + b);
  let left = Math.max(0, Math.min(1, t)) * all, i = 0;
  while (i < legs.length - 1 && left > legs[i]) left -= legs[i++];
  return path[i].map((v, k) => lerp(v, path[i + 1][k], left / legs[i]));
}
/** A line from `a` to `b` (the ship's units). */
function line(a, b) {
  const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d);
  return { model: 'line', at: a.map((v, i) => v + d[i] / 2), yaw: Math.atan2(-d[0], -d[2]), pitch: Math.asin(d[1] / l), scale: [1, 1, (l * UNIT) / 10] };
}
const WAY = [[2.4, 3.4, -17], [0.6, 1.8, -11], [0, 0.2, -6.5], HELD];
const WAITING = [{ winch: 0, way: [[1.2, 8.6, -14], [0, 5.2, -6.2]] }, { winch: 2, way: [[-2.2, -3.4, -15], [0, -1.9, -7]] }, { winch: 3, way: [[0.8, -8.4, -11.5], [0, -4.6, -5.2]] }];
/** The first wreck is awake from here on, in the third bay: grown over on its way. */
const WAKES = 4.6;
/** Where it is `aft` along the ship, and beyond the gate, where it climbs away. */
const leaving = (z) => { const d = Math.max(0, z - CLEAR_Z); return [d * d * 0.05, d * d * 0.03, z]; };

export function rides(state) {
  const { throw: thrown = 0, haul = 0, aft = HELD[2], others = 1, drift = 0, loose = 0, time = 0 } = state, list = [];
  if (thrown > 0 && aft < 60) {
    const inside = aft > HELD[2], awake = aft > WAKES, at = inside ? leaving(aft) : along(WAY, haul), slow = 1 - haul, out = Math.max(0, aft - CLEAR_Z);
    list.push({ model: awake ? 'reaver awake' : 'reaver wreck', at, yaw: Math.PI + slow * (0.9 + time * 0.12) + out * 0.07, pitch: slow * 0.5 + Math.min(0.5, out * 0.08), state: { burn: awake ? 3 + 10 * Math.min(1, Math.max(0, aft - 8) / 3) : 0, speed: awake ? 1 : 0 } });
    if (haul < 0.97 && !inside) list.push(line(MOUTHS[1], MOUTHS[1].map((v, i) => lerp(v, at[i], Math.min(1, thrown)))));
  }
  if (others) for (const [n, { winch, way }] of WAITING.entries()) {
    const free = winch === 0 ? loose : 0, p = along(way, drift).map((v, i) => v + free * [1.6, -0.8, -3][i]);
    list.push({ model: 'gunboat wreck', at: p, yaw: 1.4 * n + 0.6 + time * 0.06 * (n % 2 ? 1 : -1) + free * 2.5, pitch: 0.4 - 0.5 * n + free * 1.5 });
    if (!free) list.push(line(MOUTHS[winch], p));
  }
  return list;
}
