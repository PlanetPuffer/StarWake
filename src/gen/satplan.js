// What the sim and the picture both read of the satellite over Cairn (docs/superpowers/specs/2026-12-28-satellite-design.md; drawn in shipkit/satellites.js, flown in sim/satellite.js): for each of its four
// levels its solids, its berths, its guns, its racks and its great gun, in its own frame (its front -Z, +Y away from the planet), in the world's units.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const TAU = Math.PI * 2;
/** The world's units to one of level I to IV's own. */
export const SAT_UNIT = Object.freeze([5, 6.2, 7.7, 7.7]);
/** The size of each level's berths, in its own units: 4.5 of the world's at each, for the ships they hold are as big at any level. */
export const BERTH_SIZE = Object.freeze(SAT_UNIT.map((unit) => 4.5 / unit));
/** The great gun: the pivot it hangs by and its mouth's distance from that, in the drawing's own units; how far over level it lifts and under level it drops (radians). */
export const GREAT = Object.freeze({ pivot: Object.freeze([0, -9.1, 0]), long: 15.4, up: 0.75, down: Math.PI / 2 });
/** How far its yoke is let down on its column, in those units, with the gun `aim` under level (raised: under 0): so its barrel clears the ring and the guns under the keeps, whichever way it points. */
export const greatDrop = (aim) => 17.5 * Math.max(0, -aim - 0.28);

const UPRIGHT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
/** The point `r` out at angle `a` (0 ahead, round to the right), `y` up. */
const polar = (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r];
const quarter = (i, off = 0.5) => ((i + off) / 4) * TAU;
/** An upright post from y0 to y1, `r` round, at `x`, `z`. */
const post = (y0, y1, r, x = 0, z = 0) => ({ type: 'cylinder', center: [x, (y0 + y1) / 2, z], radius: r, half: (y1 - y0) / 2, turn: UPRIGHT });
/** A box from `a` to `b`, `w` across and `h` thick. */
function spar(a, b, w, h) {
  const A = new Vector3(...a), z = new Vector3(...b).sub(A), half = z.length() / 2, mid = A.clone().addScaledVector(z, 0.5), x = new Vector3(0, 1, 0).cross(z.normalize()).normalize();
  return { type: 'box', center: mid.toArray(), half: [w / 2, h / 2, half], turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z)) };
}
/** Its two sails, as satellites.js `sails` lays them. */
const sails = (y, x, long, wide, up) => [0, Math.PI].map((yaw, i) => {
  const about = new Quaternion().setFromEuler(new Euler(0, yaw, 0)), turn = about.clone().multiply(new Quaternion().setFromEuler(new Euler(i ? 0.5 : -0.5, 0, up, 'YXZ')));
  return { type: 'box', center: new Vector3(long / 2, 0, 0).applyQuaternion(turn).add(new Vector3(x, 0, 0).applyQuaternion(about)).add(new Vector3(0, y, 0)).toArray(), half: [long / 2, 0.2, wide / 2], turn };
});
const arms = (q, y) => [0, 1, 2, 3].map((i) => spar(polar(quarter(i), 1.5, y), polar(quarter(i), q, y), 1.2, 1.3));
const ring = (q, y, w, h) => Array.from({ length: 16 }, (_, i) => spar(polar((i / 16) * TAU, q, y), polar(((i + 1) / 16) * TAU, q, y), w, h));

/** A ship held in the jaws of the berth that stands at `from`, its arm `long` out at angle `a` and `s` its size: its place, and the way out of it. */
const held = (from, a, long, s) => ({ pos: polar(a, long + 1.6 * s).map((v, k) => v + from[k]), out: polar(a, 1) });
/** Gun `i`: its muzzles' turning point, which way is up for it, the angle its house faces at rest and its size; `lifts`: its barrels do too. */
const gun = (at, a, s, up = 1) => ({ pos: [at[0], at[1] + up * 0.72 * s, at[2]], up, faces: a, long: 2.6 * s, lifts: up > 0 });

const LEVELS = [
  { solids: [post(-4.1, -1.5, 1.1), post(-1.7, 1.6, 2), post(1.6, 3.4, 0.9), post(3.4, 5.6, 1.8), ...sails(0, 2.7, 6.2, 3.5, 0)], berths: [held([0, -2.1, -0.6], 0, 2.2, BERTH_SIZE[0])], guns: [], racks: [] },
  {
    solids: [post(-4.7, -1.5, 1.3), post(-1.7, 1.9, 2.4), post(1.9, 4.4, 1), post(4.4, 6.6, 1.9), ...arms(6.2, -0.2), ...sails(3.4, 0.9, 6.6, 3.2, 0.42)],
    berths: [held([0, -2.7, -0.8], 0, 2.6, BERTH_SIZE[1]), held([0, -2.7, 0.8], Math.PI, 2.6, BERTH_SIZE[1])], guns: [0, 1, 2, 3].map((i) => gun(polar(quarter(i), 5.4, 0.52), quarter(i), 1)), racks: [],
  },
  {
    solids: [post(-5.3, -1.5, 1.5), post(-1.7, 2.3, 2.8), post(2.3, 5.8, 1.1), post(5.8, 8.2, 2.1), ...arms(8.2, -0.2), ...ring(9, -0.2, 1.7, 2.1), ...sails(4.2, 1, 7.6, 3.4, 0.4)],
    berths: [0, 1, 2, 3].map((i) => held(polar(quarter(i, 0), 9.4, -0.2), quarter(i, 0), 1.6, BERTH_SIZE[2])), guns: [0, 1, 2, 3].map((i) => gun(polar(quarter(i), 9, 0.85), quarter(i), 1.15)),
    racks: [0, 1, 2, 3].map((i) => polar(quarter(i, 0) + 0.36, 9, 1.8)),
  },
  {
    solids: [
      post(-4.9, -1.5, 1.9), post(-1.7, 2.6, 3.5), post(2.6, 5.7, 2.3), post(5.7, 7.6, 1.2), post(7.4, 9.9, 2.3), post(-9.9, -4.7, 2.5), ...arms(9.6, -0.2), ...ring(10.6, -0.2, 2.1, 2.7),
      ...[0, 1, 2, 3].map((i) => { const [x, , z] = polar(quarter(i), 10.6); return post(-2.6, 3.4, 1.7, x, z); }), ...sails(6.2, 1.2, 8.6, 3.8, 0.24),
    ],
    berths: [0, 1, 2, 3].map((i) => held(polar(quarter(i, 0), 11.2, -0.2), quarter(i, 0), 1.6, BERTH_SIZE[3])),
    guns: [...[0, 1, 2, 3].map((i) => gun(polar(quarter(i), 10.6, 3.35), quarter(i), 1.25)), ...[0, 1, 2, 3].map((i) => gun(polar(quarter(i), 10.6, -2.55), quarter(i), 0.8, -1))],
    racks: [0, 1, 2, 3].map((i) => polar(quarter(i, 0) + 0.33, 10.6, 2.2)),
  },
];

/** Level I to IV as the world has it: `solids` and the `radius` round them all (a plan of a hull: boss.js hullOf), `berths` { pos, out }, `guns` { pos, up, faces, long, lifts }, `racks` [x, y, z], and `great`, the pivot of its gun, or null. */
export const SAT_PLANS = Object.freeze(LEVELS.map(({ solids, berths, guns, racks }, n) => {
  const unit = SAT_UNIT[n], world = (p) => p.map((v) => v * unit);
  return Object.freeze({
    solids: solids.map((s) => ({ ...s, center: world(s.center), half: Array.isArray(s.half) ? world(s.half) : s.half * unit, ...(s.radius && { radius: s.radius * unit }) })),
    radius: Math.max(...solids.map((s) => Math.hypot(...s.center) + Math.hypot(...[s.half, s.radius ?? 0].flat()))) * unit, mounts: [],
    berths: berths.map(({ pos, out }) => ({ pos: world(pos), out })), guns: guns.map((g) => ({ ...g, pos: world(g.pos), long: g.long * unit })), racks: racks.map(world), great: n === 3 ? { pos: world(GREAT.pivot), long: GREAT.long * unit } : null,
  });
}));

/** Where it is in Cairn's sky, as the ground sees it: `round` from south by east and `high` over level (radians), `far` off. */
export const SAT_SKY = Object.freeze({ round: 2.42, high: 0.593, far: 2250 });
