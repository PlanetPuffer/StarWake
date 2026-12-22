// A convoy on the move (the ground sites design, §3): its vehicles along their road (see gen/convoys.js), lead first,
// each at its place `s` along it at speed `v`. A vehicle keeps to the road's limit where it is (its top speed on the
// flat, slower on a slope or a bend, braking ahead of them), never below MIN_SPEED, so it never stalls; and it keeps
// its gap behind the vehicle ahead (a train's cars, coupled, keep it exactly). One reaching the road's end is inside
// its shelter: escaped. Pure: the world says which are down (`out`), poses its ships from it (see poseAt) and counts
// the escaped off the objective. The road's heights and the ground's normals along it are taken once, as it is made,
// so posing a vehicle costs no look at the ground.
import { Vector3 } from 'three';

export const MIN_SPEED = 4;  // a vehicle never drives slower than this on its own…
const SLOPE_SLOW = 2.5;      // …its limit on a grade g its top / (1 + SLOPE_SLOW × g)…
const LATERAL = 3;           // …on a bend no more than this sideways (v² over the bend's radius)…
const BRAKE = 4;             // …braking at this ahead of either…
const ACCEL = 3;             // …and picking up speed at this

/**
 * A convoy of a kind (see gen/convoys.js CONVOYS: its `top` speed, its `space`, whether it is `coupled`) on its plan's
 * road (`points`, each with its bridge's deck's height `y` where it has one) over `ground` (`surfaceAt`, `normalAt`, as
 * the terrain's), its vehicles `radii` long each way, lead first: lined up from the road's start, the last at it, all
 * standing still. At each point: `h` the road's height (a deck's, or the surface's) and the up a vehicle stands on
 * there (`nx`, `ny`, `nz`: the ground's normal, or the deck's).
 * `{ x, z, h, nx, ny, nz, s, limit, length, space, coupled, vehicles: [{ s, v, radius, out, escaped }] }`.
 */
export function createConvoy({ points }, { top, space, coupled = false }, ground, radii) {
  const n = points.length, f = () => new Float64Array(n), x = f(), z = f(), s = f(), h = f(), nx = f(), ny = f(), nz = f();
  const up = new Vector3();
  for (let i = 0; i < n; i++) {
    const p = points[i], onDeck = p.y !== undefined;
    x[i] = p.x; z[i] = p.z; h[i] = onDeck ? p.y : ground.surfaceAt(p.x, p.z);
    if (onDeck) deckUp(points, i, up); else ground.normalAt(p.x, p.z, up);
    nx[i] = up.x; ny[i] = up.y; nz[i] = up.z;
    s[i] = i ? s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]) : 0;
  }
  const limit = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const grade = Math.abs(h[b] - h[a]) / Math.max(1e-6, s[b] - s[a]);
    let turn = 0;
    if (i > 0 && i < n - 1) {
      const t1 = Math.atan2(z[i] - z[i - 1], x[i] - x[i - 1]), t2 = Math.atan2(z[i + 1] - z[i], x[i + 1] - x[i]);
      turn = Math.abs(Math.atan2(Math.sin(t2 - t1), Math.cos(t2 - t1)));
    }
    const bend = turn > 1e-6 ? Math.sqrt((LATERAL * (s[b] - s[a])) / 2 / turn) : Infinity; // radius: the step over the turn
    limit[i] = Math.max(MIN_SPEED, Math.min(top, top / (1 + SLOPE_SLOW * grade), bend));
  }
  for (let i = n - 2; i >= 0; i--) limit[i] = Math.min(limit[i], Math.sqrt(limit[i + 1] ** 2 + 2 * BRAKE * (s[i + 1] - s[i])));
  let at = 0;
  const vehicles = radii.map(() => null);
  for (let k = radii.length - 1; k >= 0; k--) { // the last at the road's start, each ahead its gap further on
    vehicles[k] = { s: at, v: 0, radius: radii[k], out: false, escaped: false };
    if (k > 0) at += radii[k] + radii[k - 1] + space;
  }
  return { x, z, h, nx, ny, nz, s, limit, length: s[n - 1], space, coupled, vehicles };
}

/** The up a vehicle stands on at deck point `i`: square to the deck as it climbs through the deck points beside it. */
function deckUp(points, i, out) {
  const a = points[i - 1]?.y === undefined ? points[i] : points[i - 1], b = points[i + 1]?.y === undefined ? points[i] : points[i + 1];
  const dx = b.x - a.x, dz = b.z - a.z, run = Math.hypot(dx, dz);
  if (!run) return out.set(0, 1, 0);
  const slope = (b.y - a.y) / run;
  return out.set((-slope * dx) / run, 1, (-slope * dz) / run).normalize();
}

/** The segment of `c`'s road that `s` along it falls in. */
function segmentOf(c, s) {
  let lo = 0, hi = c.s.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (c.s[mid] <= s) lo = mid; else hi = mid - 1;
  }
  return lo;
}

/** The road's limit `s` along it, between its points. */
function limitAt(c, s) {
  const i = segmentOf(c, s), t = Math.min(1, Math.max(0, (s - c.s[i]) / (c.s[i + 1] - c.s[i])));
  return c.limit[i] + (c.limit[i + 1] - c.limit[i]) * t;
}

/**
 * `c`'s vehicles still on the road (not `out`) driven `dt`, lead first: each speeds up to the limit where it is, held
 * its gap behind the one ahead (a coupled one at it, as the car just ahead goes, and free once that car is gone);
 * one reaching the road's end is `escaped` (and `out`).
 */
export function stepConvoy(c, dt) {
  let ahead = null;
  for (let k = 0; k < c.vehicles.length; k++) {
    const v = c.vehicles[k];
    if (v.out) continue;
    v.v = Math.min(limitAt(c, v.s), v.v + ACCEL * dt);
    let s = v.s + v.v * dt;
    if (ahead) {
      const most = ahead.s - (ahead.radius + v.radius + c.space);
      if (c.coupled && ahead === c.vehicles[k - 1]) { // coupled to the car just ahead; one whose car ahead is gone drives on free
        s = Math.max(v.s, most);
        v.v = ahead.v;
      } else if (s > most) {
        s = Math.max(v.s, most);
        v.v = Math.min(v.v, ahead.v);
      }
    }
    v.s = s;
    if (v.s >= c.length) {
      v.s = c.length;
      v.out = v.escaped = true;
    } else ahead = v;
  }
}

/**
 * Where `s` along `c`'s road is: `out` set to `{ x, z, y, dx, dz, nx, ny, nz }`, its place and the road's height
 * there, the road's way there (a unit), and the up a vehicle stands on there (between its points', not a unit).
 */
export function poseAt(c, s, out) {
  const i = segmentOf(c, s), j = i + 1, len = c.s[j] - c.s[i] || 1, t = Math.min(1, Math.max(0, (s - c.s[i]) / len));
  const dx = c.x[j] - c.x[i], dz = c.z[j] - c.z[i];
  out.x = c.x[i] + dx * t;
  out.z = c.z[i] + dz * t;
  out.y = c.h[i] + (c.h[j] - c.h[i]) * t;
  out.dx = dx / len;
  out.dz = dz / len;
  out.nx = c.nx[i] + (c.nx[j] - c.nx[i]) * t;
  out.ny = c.ny[i] + (c.ny[j] - c.ny[i]) * t;
  out.nz = c.nz[i] + (c.nz[j] - c.nz[i]) * t;
  return out;
}
