// Where a capital's main batteries are and how they lie on another capital (see render/batteries.js, which swings and draws
// them, and broadside.js, whose shells leave their muzzles): each one's arc, read off its ship's hull, and its aim. Pure.
import { Quaternion, Vector3 } from 'three';
import { hullOf, shipHit } from './boss.js';
import { solidExtent } from './solids.js';

const DEG = Math.PI / 180;
export const READY = 2 * DEG;      // trained on a rival, between broadsides
const LOFT = 9 * DEG;              // laid to fire: this over the line to the rival…
const MOST_UP = 14 * DEG;          // …and no higher than this
const HOLD_PAST = 20 * DEG;        // a mark past a battery's arc by no more than this is followed to the arc's end…
const FIRE_PAST = 8 * DEG;         // …and by no more than this, fired at from there
const MARK_HALF = 300;             // each lays on the rival's length no further than this from its middle
const MASKED = 30 * DEG;           // see trains

const STEP = 2.5 * DEG;            // the arcs are read off the hull in steps of this
const STEPS = Math.round((2 * Math.PI) / STEP);
const BARREL = 3.5;                // a barrel's clearance round its line
const HOUSING = 20;                // out to here its barrels are over its own housing
const LANE = 500;                  // its line of fire is clear of its own ship this far

const _v = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _side = new Vector3();

/** A battery's outer barrels lie this far either side of its middle line, unless its solid says otherwise (`aside`). */
const ASIDE = 7;

/** The barrel's way at `yaw` (positive toward its right) and `elev` (up off its deck), in the ship's frame, into `out`. */
export function barrelWay(gun, yaw, elev, out) {
  return out.copy(gun.fwd).multiplyScalar(Math.cos(yaw) * Math.cos(elev))
    .addScaledVector(gun.right, Math.sin(yaw) * Math.cos(elev))
    .addScaledVector(gun.up, Math.sin(elev));
}

const plans = new WeakMap();

/**
 * The main batteries of `plan`, read off its solids once: each its `name`, `pivot` (where its barrels turn), `up`, `fwd`
 * (its rest aim), `right`, barrel `length`, its outer barrels `aside`, the `unit` it is drawn to and how deep its `foot` is (none: the common one), the arc its barrels can swing through from rest without fouling the ship
 * (`min` to `max`, yaw), `clear`, at each STEP of yaw whether its line of fire misses its own ship, and the `section` of
 * the ship it stands in.
 */
export function mainGuns(plan) {
  if (plans.has(plan)) return plans.get(plan);
  const frame = { position: new Vector3(), quaternion: new Quaternion() }; // the ship's own
  const [fore, mid, aft] = (plan.sections ?? []).map((s) => s.z);
  const guns = (plan.mounts ?? []).filter((m) => m.kind === 'main').map((m) => {
    const barrels = plan.solids.find((s) => s.part === 'barrels' && s.mount === m.name);
    const up = new Vector3(...m.up), fwd = new Vector3(...m.aim);
    const gun = {
      name: m.name, up, fwd, right: new Vector3().crossVectors(fwd, up),
      pivot: new Vector3(...barrels.center).addScaledVector(fwd, -barrels.half[2]), length: 2 * barrels.half[2], aside: barrels.aside ?? ASIDE, unit: m.unit, foot: m.foot,
      min: -Math.PI, max: Math.PI, clear: new Array(STEPS),
    };
    // Its own housing is no obstacle: the barrels turn in it. Nor are any barrels, which turn too, nor what lies wholly under their level, which they never point below.
    const under = (s) => (s.type === 'hull' ? Math.max(...s.corners.map((p) => _a.fromArray(p).dot(up))) : solidExtent(s.type === 'box' ? { type: 'box', half: _a.fromArray(s.half) } : { outer: s.outer ?? s.radius, half: s.half })) + _b.fromArray(s.center).sub(gun.pivot).dot(up) < -2 * BARREL;
    const others = { flight: frame, hull: hullOf({ solids: plan.solids.filter((s) => s.part !== 'barrels' && !(s.part === 'turret' && s.mount === m.name) && !under(s)) }) };
    // Whether any of its barrels' lines, `from` to `to` along them, comes within `pad` of the ship.
    const meets = (yaw, elev, from, to, pad) => [0, -gun.aside, gun.aside].some((aside) => {
      barrelWay(gun, yaw, elev, _v);
      barrelWay(gun, yaw + Math.PI / 2, 0, _side);
      _a.copy(gun.pivot).addScaledVector(_side, aside).addScaledVector(_v, from);
      _b.copy(gun.pivot).addScaledVector(_side, aside).addScaledVector(_v, to);
      return shipHit(others, _a, _b, pad, 1) !== null;
    });
    for (let i = 0; i < STEPS; i++) gun.clear[i] = !meets(-Math.PI + i * STEP, LOFT, gun.length, LANE, 0);
    for (const way of [1, -1]) {
      let to = 0;
      while (Math.abs(to) < Math.PI - 1e-6 && !meets(to + way * STEP, READY, HOUSING, gun.length + BARREL, BARREL)) to += way * STEP;
      gun[way > 0 ? 'max' : 'min'] = to;
    }
    gun.section = gun.pivot.z < (fore + mid) / 2 ? 0 : gun.pivot.z > (mid + aft) / 2 ? 2 : 1;
    return gun;
  });
  plans.set(plan, guns);
  return guns;
}

/** Whether `gun` can fire at yaw `yaw`: inside its arc, its line clear of its own ship. */
export const bears = (gun, yaw) => yaw >= gun.min && yaw <= gun.max && gun.clear[Math.round((yaw + Math.PI) / STEP) % STEPS];

/**
 * Whether `gun` trains on a mark at `yaw`: a clear line there, or one within MASKED of it, so a spoke or a mast
 * across its way holds it on the rival, silent, and does not send it home; a side its own ship hides leaves it at rest.
 */
const trains = (gun, yaw) => bears(gun, yaw) || bears(gun, yaw - MASKED) || bears(gun, yaw + MASKED);

const _lay = { yaw: 0, elev: READY, follows: false, clear: false };

/**
 * How `gun` lies on a rival capital, its middle at `at` and its length along `axis` (both in the gun's ship's frame): on
 * the point of the rival's length nearest abeam of it. `yaw` its barrels' turn, held to its arc; `elev` their lay to
 * fire, LOFT over the line; `follows` whether it trains on it at all; `clear` whether it can fire there. With no `axis`
 * it only looks at the point `at`, along the line. In a holder reused by every call.
 */
export function layOn(gun, at, axis = null) {
  const along = axis ? Math.min(MARK_HALF, Math.max(-MARK_HALF, _v.copy(gun.pivot).sub(at).dot(axis))) : 0;
  _v.copy(at).sub(gun.pivot);
  if (axis) _v.addScaledVector(axis, along);
  const aim = Math.atan2(_v.dot(gun.right), _v.dot(gun.fwd));
  _lay.yaw = Math.min(gun.max, Math.max(gun.min, aim));
  _lay.elev = Math.min(MOST_UP, Math.max(READY, Math.asin(_v.normalize().dot(gun.up)) + (axis ? LOFT : 0)));
  _lay.clear = Math.abs(aim - _lay.yaw) <= FIRE_PAST && bears(gun, _lay.yaw);
  _lay.follows = Math.abs(aim - _lay.yaw) <= HOLD_PAST && trains(gun, _lay.yaw);
  return _lay;
}
