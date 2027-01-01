// The Bloom's shield walker, the bulwark (the design of its attack on Cairn, section 6): one that goes ahead of a pack of soldiers (packs.js), whose place in the pod it has for four of them.
// It hangs low behind a gate of great slabs, which take most of a shot from ahead and none from behind, the side or above; it goes at the nearest gun it can get at, else at the section of wall in its
// pack's way, else at the tower: well short of that it stops and settles, the lids on its back lift, and four small missiles go up one after another, tip over and dive on it. They are for what is on the
// ground, never for you. A missile on its way to it: the lids lift, six flares go up and draw it off, and its racks are empty for as long as they take to fill: the next one comes through.
import { Quaternion, Vector3 } from 'three';
import { offWall } from '../gen/baseplan.js';
import { openAt } from './basevehicles.js';
import { shipHit } from './boss.js';
import { hypot2 } from './hypot.js';
import { passing } from './packway.js';

/** So many of a pod's soldiers have to stay behind for one (baseattack.js podsFor, which lets one of them out beside it at least); and no more of them are out at once. With three less, a full base left alone was beaten too often. */
export const BULWARK_COMES = Object.freeze({ for: 4, most: 2 });
/** Units a second; how high its middle hangs over the ground, how far ahead of that its gate's face is, and half as wide as it is; so far ahead of its pack's place it goes; s it takes out of its pod. */
export const BULWARK = Object.freeze({ speed: 4.5, over: 5.46, nose: 4.76, half: 6.4, ahead: 19, climb: 2.4 });
/** Its gate: so much of a shot goes through it, from no farther round than `wide` and no higher than `high` (radians) off straight ahead. */
export const PLATES = Object.freeze({ lets: 0.3, wide: 0.95, high: 0.6 });
/** Its small missiles: `count` in a volley, `apart` (s), a volley `every` so often (s) while it has something to go at, as strong as `harm` a second; it sees a gun to go at as far off as `sees`. It stands `off` that (from its middle, or its
 * face), till that is `leaves` off, and settles in `settles` s; `before`: so far short of where its pack comes through a wall, some 45 from the face of that; `least`: no nearer, whatever stands in their way. One `flies` for so long (s), `up` so high or, over what stands between, to the next of these; its lids stay up `holds` s after the last. */
export const VOLLEY = Object.freeze({ harm: 8, count: 4, apart: 0.5, every: 9, sees: 95, off: 52, leaves: 62, before: 59, least: 30, settles: 0.8, flies: 3, up: Object.freeze([33, 48, 66, 90]), holds: 0.4 });
/** Where its missiles stand in its back, outside the flares and lower, each `[across, over its middle, behind it]`, in the turn they go. */
export const CELLS = Object.freeze([[2.03, -0.71, 0.55], [-2.03, -0.89, 2.9], [2.03, -1.06, 5.24], [-2.03, -0.71, 0.55]].map(Object.freeze));
/** Its flares: so many at once, for a missile that is `near`; its lids are up in `lifts` s; one burns for `burns` s, and what is as near within `draws` s of their going up goes for one of them, till they `meet`; s till its racks are full again. */
export const RACKS_OF = Object.freeze({ count: 6, near: 150, lifts: 0.3, burns: 2.6, draws: 0.5, up: 34, meet: 9, fills: 20, open: 1.1 });

/** One that is lost lies there for so long (s), or, where a wall or a building stands by it, for so `short`, and takes so long to sink, most of which it is in the way: nobody goes through it till then. */
export const LOST = Object.freeze({ lies: 14, short: 2, sinks: 6 });
export const STERN = 9.4; // units: how far behind its middle it ends
const SIZE = Object.freeze({ half: BULWARK.half, front: BULWARK.nose, stern: STERN }); // …of its body, for whoever goes round it (packway.js)

/** Who comes out of a pod of `each`, in turn: `{ i, counts, bulwark?, digger?, skyguard? }`; `bears`: a bulwark first, for so many of them; `digs`: a digger (digger.js); `guards`: a sky guard (skyguard.js). */
export function outOf(each, bears, digs = 0, guards = 0) {
  const taken = bears || digs || guards, lead = bears ? { bulwark: {} } : digs ? { digger: {} } : { skyguard: {} };
  return Array.from({ length: taken ? each - taken + 1 : each }, (_, i) => (i > 0 || !taken ? { i, counts: 1 } : { i, counts: taken, ...lead }));
}
/** Which pod of wave `w`, of `n` in it, would bear one, on `draw`: one of them. */
export const bearerOf = (draw, n = 1) => draw.int(0, n - 1);

const DRIVES = new Set(['rocketcarrier', 'repairrig']); // it does not run after what can drive off
const SETTLES = 3, TRAILS = 6.5; // units: so near the place it is for it only sidles, and that waits for it once it is so far behind
const LEADS = 4, WIDE = 4, SAME = 1e-6; // units: so far ahead on its way to a gun it looks for room; and so much room it leaves beside what drives for the base, which brakes as far short of it
const LOOKS = 3, HOLDS = 20, GETS = 10, FREE = 3; // units: so far apart are the places on its way round a vehicle it looks for room at; s: so long at most it stands before those it cannot get round, in all, till it has got on by `GETS`; and so long its way has to have been free by then before it goes on
const WALL_HALF = 5, TURNS = 0.9, EASES = 1.6; // units: half the wall's thickness; how fast it turns (radians a second) and gathers way
const STILL = 0.5, FACES = 0.15, CLEARS = 0.6, PARTS = 24; // units a second, radians: it settles once it goes no faster, and faces it so nearly; units: so wide of what stands in its way a missile keeps; and in how many parts its way is looked over
const SPREAD = Object.freeze([-0.8, 0.6, -0.3, 1]); // of a third of how large its aim is, at most 3 units: how far to a side of its middle each comes down
const UP = new Vector3(0, 1, 0), _p = new Vector3(), _q = new Vector3(), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _s = { x: 0, z: 0, bars: null }, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** What goes through of a hit on bulwark `ship` that flew `vel`, or came from `from` (toward who fired); `past`: its plates are nothing to it, a missile or what bursts. */
export function plateShare(ship, vel, from, past = false) {
  if (past) return 1;
  if (vel && vel.lengthSq() > 0) _p.copy(vel).negate();
  else if (from && from.lengthSq() > 0) _p.copy(from);
  else return 1; // (it came from nowhere: heat, a cloud)
  _p.normalize().applyQuaternion(_turn.copy(ship.flight.quaternion).invert());
  return Math.asin(Math.min(1, Math.max(-1, _p.y))) < PLATES.high && Math.abs(Math.atan2(_p.x, -_p.z)) < PLATES.wide ? PLATES.lets : 1;
}
const _turn = new Quaternion();

/** Where a missile that left `a` for `b` is, `k` (0 to 1) of its time on, into `out`: up `up` units, over, and down on that from above. */
export function wayOf(a, b, up, k, out) {
  const e = k * (0.55 + 0.45 * k), u = 1 - e, l = 3 * u * u * e, m = 3 * u * e * e, p = u * u * u + l + 0.12 * m, q = 0.88 * m + e * e * e;
  return out.set(p * a.x + q * b.x, p * a.y + q * b.y + (l + m) * up, p * a.z + q * b.z);
}

/** The bulwarks of `packs` (packs.js, which steps them in turn); `darts`: `hits(ship, on, harm, way)`, what one of its missiles, come `way`, does to what it was for, and `bars(ship, from, to, harm)`, whether a dome or a wall of light stops it on its way
 * (then `to` is where); `lane(lane, far, i)`: the place so far along it; `laidOf(pack)`: how far along that its pack is; `haltsAt(pack)`: how far along its way that halts before a section; `whole(pack)`: the section in its way, if that stands;
 * `cars`: what drives for the base, where it is and where it is going to (packs.js), each with its `body`. */
export function createBulwarks({ sim, emit, darts }, { ground, cars, lane: along, laidOf, haltsAt, whole }) {
  const high = (x, z) => sim.terrain.surfaceAt(x, z), garage = Boolean(ground.ways[0].garage);
  let lit = 0;

  /** Whether it can go straight from `p` to (x, z): over open ground but for the last `own` units, and through no wall. */
  function straight(p, x, z, own = 0) {
    const far = hypot2(x - p.x, z - p.z), n = Math.ceil(far / 4);
    for (let i = 1; i < n; i++) {
      const k = i / n, a = p.x + (x - p.x) * k, b = p.z + (z - p.z) * k;
      if (offWall(a, b) < WALL_HALF + BULWARK.half * 0.8 || (!openAt(a, b, BULWARK.half * 0.8, garage) && far * (1 - k) > own)) return false;
    }
    return true;
  }
  function gunNear({ passed, ship: { flight: { position: p } } }) {
    let best = null, least = VOLLEY.sees;
    for (const { e, kind } of ground.marks) {
      if (kind !== 'gun' || !e.alive || DRIVES.has(e.role)) continue;
      const { x, z } = e.flight.position, d = hypot2(x - p.x, z - p.z);
      if (d < least && !passed.has(e) && offWall(x, z) >= WALL_HALF + BULWARK.half && straight(p, x, z, e.radius + BULWARK.half + 9)) [best, least] = [e, d]; // (one on the wall goes with its section)
    }
    return best;
  }
  const towerOf = () => ground.marks.find((m) => m.kind === 'tower' && m.e.alive)?.e ?? null;
  /** The heart of what `b` goes at: of a section of wall, where its pack means to come through. */
  const heartOf = (b, on) => (on.stand?.kind === 'wall' ? b.pack.gap : on.flight.position);
  /** What one at `p` flies at of `e`, into `out`: its `heart`, `aside` units to a side of that; of what stands, a little way into the face it shows there, no higher than a little over the ground. */
  function middleOf(e, { x, z }, p, out, aside = 0) {
    out.set(x, e.stand ? high(x, z) + 6 : e.flight.position.y, z);
    const l = hypot2(out.x - p.x, out.z - p.z) || 1, dx = (out.x - p.x) / l, dz = (out.z - p.z) / l;
    out.x -= dz * aside;
    out.z += dx * aside;
    if (!e.stand) return out;
    _c.set(out.x - dx * l, out.y, out.z - dz * l);
    const t = shipHit(e, _c, out, 0, 1);
    if (t === null) return aside ? middleOf(e, { x, z }, p, out) : out;
    out.lerpVectors(_c, out, t);
    out.x += dx * 0.4;
    out.z += dz * 0.4;
    return out;
  }
  /** How far along its lane it goes: short of the wall while that stands (its pack halts BULWARK.ahead behind it), then short of the tower. */
  function endOf(pack) {
    const { went, points, breach } = pack.lane;
    if (whole(pack)) return Math.max(0, went[breach] - VOLLEY.before);
    if (pack.stop !== undefined) return pack.stop;
    const tower = towerOf();
    let i = breach;
    if (tower) while (i < points.length - 1 && hypot2(middleOf(tower, tower.flight.position, points[i], _a).x - points[i].x, _a.z - points[i].z) > VOLLEY.off) i++;
    return (pack.stop = tower ? went[i] : went.at(-1));
  }
  /** The body of `b` where it stands or, once its pack is through the wall, is going to for good: before the tower. */
  function standOf(b) {
    if (b.off) return b.aim ? b : null;
    if (whole(b.pack) || !towerOf()) return null;
    const { x, z } = along(b.pack.lane, endOf(b.pack), 0), tower = towerOf(), at = middleOf(tower, tower.flight.position, { x, z }, _a), l = hypot2(at.x - x, at.z - z) || 1;
    return { of: b, body: { x, z, fx: (at.x - x) / l, fz: (at.z - z) / l, nose: BULWARK.nose, ...SIZE } };
  }
  /** Where along its lane it goes on, once it has done with a gun: the nearest place it can get to straight. */
  function backOn(pack, b) {
    const { points, went } = pack.lane, { x, z } = b.ship.flight.position, last = whole(pack) ? pack.lane.breach : points.length - 1;
    let near = Infinity;
    for (let i = 0; i <= last; i++) {
      const d = hypot2(points[i].x - x, points[i].z - z) + (straight(b.ship.flight.position, points[i].x, points[i].z) ? 0 : 1e4);
      if (d < near) [near, b.i, b.far] = [d, Math.min(i, points.length - 2), went[i]];
    }
  }

  /** How far off the middle of the vehicle's body `o` it keeps. */
  const ringOf = (o) => Math.SQRT2 * o.half + BULWARK.half + WIDE;
  /** Whether there is room for it at (x, z): as far off what is built as its lane is, and off the wall. */
  const room = (x, z) => openAt(x, z, undefined, garage) && offWall(x, z) >= WALL_HALF + BULWARK.half;
  /** Whether there is at (x, z), and from `p`, where it stands, all the way there, out of the vehicles (`all`: and of where they are going to, here and below). */
  function opens(p, x, z, all) {
    const n = Math.max(1, Math.ceil(hypot2(x - p.x, z - p.z) / LOOKS));
    for (let i = n; i > 0; i--) {
      const a = p.x + ((x - p.x) * i) / n, b = p.z + ((z - p.z) * i) / n;
      if (!room(a, b)) return false;
      for (let k = 0; k < cars.length; k++) {
        const o = cars[k].body, off = hypot2(a - o.x, b - o.z);
        if ((all || cars[k].climbs === 0) && off < o.half + BULWARK.half + 1 && off < hypot2(p.x - o.x, p.z - o.z)) return false; // (out of one that has come too near it may go)
      }
    }
    return true;
  }
  /** How far off (x, z), across its way, the ring round the vehicle's body `o` begins on `side`, or ends on the other; NaN: that is not abreast of it. */
  function ringAt(o, x, z, nx, nz, side) {
    const ring = ringOf(o), on = (x - o.x) * nz - (z - o.z) * nx;
    return side * Math.sqrt(ring * ring - on * on) - (x - o.x) * nx - (z - o.z) * nz;
  }
  /** Whether the place `by` off (x, z) across its way is within no such ring. */
  function clears(x, z, by, nx, nz, all) {
    for (let i = 0; i < cars.length; i++) if ((all || cars[i].climbs === 0) && by > ringAt(cars[i].body, x, z, nx, nz, -1) + SAME && by < ringAt(cars[i].body, x, z, nx, nz, 1) - SAME) return false;
    return true;
  }
  /** The place (x, z) on its way, which goes across (nx, nz) there, into `_s`: where vehicles of the base's are on that, on the ring round one of them, out of every other's, the nearest to where it is itself of those with room for it there, abreast of that one and all the way; whether there is one. */
  function finds(p, x, z, nx, nz, all) {
    _s.x = x; _s.z = z;
    if (clears(x, z, 0, nx, nz, all)) return true;
    const own = (p.x - x) * nx + (p.z - z) * nz;
    let least = Infinity;
    for (let i = 0; i < cars.length; i++) for (let side = 1; side > -2; side -= 2) {
      const o = cars[i].body, by = ringAt(o, x, z, nx, nz, side), off = Math.abs(by - own), wide = side * ringOf(o);
      if ((all || cars[i].climbs === 0) && off < least && clears(x, z, by, nx, nz, all) && room(o.x + wide * nx, o.z + wide * nz) && opens(p, x + by * nx, z + by * nz, all)) [_s.x, _s.z, least] = [x + by * nx, z + by * nz, off];
    }
    return least < Infinity;
  }
  /** That place; with none, the one that leaves out where vehicles are only going to (they give way). With none either, once it is near: where it is itself, and `bars`, the vehicle that stands or drives before it. */
  function aside(b, x, z, nx, nz) {
    const p = b.ship.flight.position;
    _s.bars = null;
    if (finds(p, x, z, nx, nz, true) || finds(p, x, z, nx, nz, false)) return _s;
    let near = TRAILS + LEADS;
    for (let i = 0; i < cars.length; i++) {
      const { ship, body: o, climbs } = cars[i], off = ship === b.aim ? -Infinity : hypot2(p.x - o.x, p.z - o.z) - ringOf(o); // (the one it fires at already, while that is in its way)
      if (climbs === 0 && off < near && hypot2(x - o.x, z - o.z) < ringOf(o)) [_s.x, _s.z, _s.bars, near] = [p.x, p.z, ship, off];
    }
    return _s;
  }
  const turns = (b, x, z, dt) => { const { x: px, z: pz } = b.ship.flight.position, by = wrap(Math.atan2(px - x, pz - z) - b.yaw); b.yaw += Math.sign(by) * Math.min(Math.abs(by), TURNS * dt); return Math.abs(by); };
  /** It goes to (x, z), no nearer than `off`, once it has got up from where it settled; how far off it is. */
  function goes(b, x, z, dt, off = 0) {
    const { flight: f } = b.ship, p = f.position, far = hypot2(x - p.x, z - p.z), left = Math.max(0, far - off), pace = b.ship.stun > 0 || b.settles > 0 ? 0 : Math.min(BULWARK.speed, left * 1.2) * (far < SETTLES ? 1 : Math.max(0, Math.cos(b.yaw - Math.atan2(p.x - x, p.z - z)))); // (so near it sidles, as it faces)
    const e = 1 - Math.exp(-EASES * dt), k = far > 0.01 ? pace / far : 0;
    f.velocity.x += ((x - p.x) * k - f.velocity.x) * e;
    f.velocity.z += ((z - p.z) * k - f.velocity.z) * e;
    p.x += f.velocity.x * dt;
    p.z += f.velocity.z * dt;
    const y = (high(p.x, p.z) + BULWARK.over - p.y) * Math.min(1, 4 * dt);
    f.velocity.y = y / dt;
    p.y += y;
    if (far > SETTLES && b.ship.stun <= 0 && b.settles === 0) turns(b, x, z, dt);
    return left;
  }
  /** How high its missiles go for `on`: the lowest that keeps clear of all that stands but that; 0: none does. */
  function clearOf(b, on) {
    const { position: p } = b.ship.flight;
    middleOf(on, heartOf(b, on), p, _b);
    return VOLLEY.up.find((up) => {
      _p.copy(p);
      for (let i = 1; i <= PARTS; i++) {
        wayOf(p, _b, up, i / PARTS, _q);
        for (const s of sim.standing) if (s !== on && s.alive && shipHit(s, _p, _q, CLEARS, 1) !== null) return false;
        _p.copy(_q);
      }
      return true;
    }) ?? 0;
  }
  /** Whether it stands where it can send its missiles at `on`, now `far` off, and near enough at `near`. */
  function reaches(b, on, far, near) {
    if (b.aim === on) return far < near + VOLLEY.leaves - VOLLEY.off;
    if (far > near) return false;
    if (b.sees !== on || b.look > b.looked) [b.sees, b.up] = [on, clearOf(b, on)]; // (looked over again as often as it looks round)
    b.looked = b.look;
    return b.up > 0;
  }

  function sends(b, on) {
    const { ship } = b, { position: p } = ship.flight, i = VOLLEY.count - b.sends, [x, y, z] = CELLS[i], from = new Vector3(x, y, z).applyAxisAngle(UP, b.yaw).add(p), to = middleOf(on, heartOf(b, on), p, new Vector3(), SPREAD[i] * Math.min(3, on.radius / 3));
    b.missiles.push({ flight: { position: from.clone(), velocity: new Vector3() }, i, left: VOLLEY.flies, on, from, to, off: to.clone().sub(on.flight.position), up: b.up });
    emit({ type: 'bulwarkMissile', id: ship.id, pos: from.clone() });
  }
  /** With `on` before it (or null: what it was at is gone) it settles, its lids lift, its missiles go up, and it waits for the next volley. */
  function works(b, on, dt) {
    const { velocity: v, position: p } = b.ship.flight;
    b.aim = on;
    b.wait = Math.max(0, b.wait - dt);
    if (on && b.ship.stun > 0) return;
    if (!b.opens) {
      const faces = on && (middleOf(on, heartOf(b, on), p, _a), Math.abs(wrap(Math.atan2(p.x - _a.x, p.z - _a.z) - b.yaw)) < FACES);
      b.settles = faces && hypot2(v.x, v.z) < STILL ? Math.min(1, b.settles + dt / VOLLEY.settles) : Math.max(0, b.settles - dt / VOLLEY.settles);
    }
    if (!on) b.sends = 0;
    else if (b.settles === 1 && b.wait === 0 && !b.opens) Object.assign(b, { opens: true, sends: VOLLEY.count, next: 0, wait: VOLLEY.every });
    if (!b.opens || b.lids < 1) return;
    b.next -= dt;
    if (b.sends > 0 && b.next <= 0) {
      sends(b, on);
      b.sends--;
      b.next += b.sends > 0 ? VOLLEY.apart : VOLLEY.holds;
    }
    if (b.sends === 0 && b.next <= 0) b.opens = false;
  }
  /** With `bars` in its way and no way round (null: there is one), `on` units on along its way to its gun, or on its lane: whether it stands before that, and, where that stands and its missiles get at it, goes for it.
   * `b.held`, from then till it has got on by GETS: `s` it was held up in all, `free`: how long there has been a way again; `over`: that is enough, or it cannot hit what stands there: it goes on with its marks. */
  function halts(b, bars, on, dt) {
    let h = b.held;
    if (h && h.gun !== b.gun) [h.gun, h.on] = [b.gun, on]; // (another way, from here)
    if (h && on > h.on + GETS) h = b.held = null;
    if (!bars) { if (h) h.free += dt; return false; }
    h ??= b.held = { gun: b.gun, on, s: 0, free: 0, over: false };
    h.s += dt;
    h.free = 0;
    if (h.over) return false;
    const { x, z } = bars.flight.position, { position: p } = b.ship.flight, far = hypot2(x - p.x, z - p.z), drives = passing(bars), at = !drives && reaches(b, bars, far, VOLLEY.off) ? bars : null;
    h.over = h.s > HOLDS || (!drives && !at);
    if (h.over) return false;
    if (at) goes(b, x, z, dt, far); else goes(b, p.x, p.z, dt); // (to what only drives by it does not turn)
    works(b, at, dt);
    return true;
  }
  /** Whether it goes at its marks from where that held it up: till its way has been free for FREE. */
  const stays = ({ held }) => Boolean(held?.over) && held.free < FREE;
  /** Its missiles in the air, each on its way to where its aim is, or stood. */
  function darting(b, dt) {
    let n = 0;
    for (let i = 0; i < b.missiles.length; i++) {
      const m = b.missiles[i], { position: p, velocity: v } = m.flight;
      m.left = Math.max(0, m.left - dt);
      if (m.on.alive) m.to.copy(m.on.flight.position).add(m.off);
      wayOf(m.from, m.to, m.up, 1 - m.left / VOLLEY.flies, _a);
      v.copy(_a).sub(p).divideScalar(dt);
      const harm = (VOLLEY.harm * VOLLEY.every) / VOLLEY.count, bars = darts.bars(b.ship, p, _a, harm), met = bars || !m.on.alive ? null : shipHit(m.on, p, _a, 0, 1);
      if (met === null) p.copy(_a); else p.lerp(_a, met);
      if (!bars && met === null && m.left > 0) { b.missiles[n++] = m; continue; }
      if (!bars && m.on.alive) darts.hits(b.ship, m.on, harm, v);
      emit({ type: 'bulwarkHit', at: p.clone() });
    }
    b.missiles.length = n;
  }

  function march(pack, b, dt) {
    const p = b.ship.flight.position;
    if ((b.look -= dt) <= 0) {
      b.look += 0.5;
      const was = b.gun;
      if (!b.gun?.alive && !b.opens) b.gun = gunNear(b);
      if (was && !b.gun) backOn(pack, b);
    }
    const wall = whole(pack);
    if (b.gun) {
      const { x, z } = b.gun.flight.position, half = 0.5 * b.gun.radius, far = hypot2(x - p.x, z - p.z);
      let on = b.gun.alive && reaches(b, b.gun, far, VOLLEY.off + half) ? b.gun : null, left = on ? 0 : Math.max(0, far - VOLLEY.least - half);
      const dx = (x - p.x) / far, dz = (z - p.z) / far, at = left > LEADS ? aside(b, p.x + dx * LEADS, p.z + dz * LEADS, -dz, dx) : null, ends = left === 0 || Boolean(at?.bars); // (round what is on its way there; `ends`: it gets no nearer)
      b.off = true;
      if (halts(b, at?.bars, -far, dt)) return;
      if (left > 0 && stays(b)) [on, left] = [b.gun.alive && reaches(b, b.gun, far, Infinity) ? b.gun : null, 0]; // (from where it is, then)
      if (left > LEADS) goes(b, at.x, at.z, dt); else goes(b, x, z, dt, far - left); // (in reach of it, it stands and turns to it)
      works(b, on, dt);
      if (ends && !on && b.gun.alive) { // nothing it sends gets there: it gives that one up for good
        b.passed.add(b.gun);
        b.gun = null;
        backOn(pack, b);
      }
      return;
    }
    const { lane } = pack, end = endOf(pack);
    const waits = pack.bells.some((o) => o !== b && o.ship.alive) && !pack.there && !(wall && pack.far > haltsAt(pack) - 1); // (at the wall it goes on by itself)
    const next = Math.max(b.far, Math.min(end, b.far + (b.short < TRAILS ? BULWARK.speed * dt : 0), waits ? laidOf(pack) + BULWARK.ahead : Infinity));
    const mark = wall ?? towerOf(), ends = b.far >= end - 0.1 && mark !== null && b.aim === mark; // (at the end of its way, at what it came for: nobody is in its way there)
    const at = along(lane, next, b.i), { x, z, bars } = aside(b, at.x, at.z, at.nx, at.nz), halted = !ends && halts(b, bars, b.far, dt), stands = stays(b);
    b.off = Boolean(b.held?.over); // (its pack goes on without it, till it has got on)
    if (halted) return;
    if (!stands && b.settles === 0) [b.far, b.i] = [next, at.i];
    b.short = stands ? goes(b, p.x, p.z, dt) : goes(b, x, z, dt);
    const on = stands || (b.far >= end - 0.1 && (b.aim || b.short < SETTLES / 2)) ? mark : null; // (at the end of its way, or from there)
    if (on && b.aim !== on) b.up = clearOf(b, on) || VOLLEY.up.at(-1);
    if (on && b.settles === 0 && b.ship.stun <= 0) { const { x: ax, z: az } = middleOf(on, heartOf(b, on), p, _a); turns(b, ax, az, dt); }
    works(b, on, dt);
  }

  // ---------- its flares ----------

  const homes = (o, ship) => o.kind === 'missile' && o.owner !== 'enemy' && o.target === ship && o.targetId === ship.id && o.pos.distanceTo(ship.flight.position) < RACKS_OF.near;
  function coming(ship) {
    let near = false;
    sim.ordnance.forEachActive((o) => { near ||= homes(o, ship); });
    return near;
  }
  function toss(b) {
    const { ship } = b, { position: p } = ship.flight;
    b.full = 0;
    for (let i = 0; i < RACKS_OF.count; i++) {
      const s = i % 2 ? -1 : 1, z = 0.55 + 2.33 * Math.floor(i / 2), at = _p.set(0.76 * s, 0, z).applyAxisAngle(UP, b.yaw).add(p).clone(), out = 0.34 + 0.12 * Math.floor(i / 2);
      const velocity = _q.set(s * out, 1, (i / 2 - 1.2) * 0.28).normalize().multiplyScalar(RACKS_OF.up * (1 - 0.05 * i)).applyAxisAngle(UP, b.yaw).clone();
      b.flares.push({ id: `flare ${++lit}`, i, alive: true, radius: 1, left: RACKS_OF.burns * (1 - 0.04 * i), flight: { position: at, velocity, quaternion: new Quaternion() }, takes: null });
    }
    emit({ type: 'bulwarkFlares', id: ship.id, pos: p.clone() });
  }
  function racks(b, dt) {
    const { ship } = b;
    b.lids = b.lifting || b.opens ? Math.min(1, b.lids + dt / RACKS_OF.lifts) : Math.max(0, b.lids - dt / 0.9);
    if (b.lifting) {
      if (b.lids === 1 && b.full === 1) toss(b);
      if (b.full < 1 && (b.shuts -= dt) <= 0) b.lifting = false;
    } else {
      b.full = Math.min(1, b.full + dt / RACKS_OF.fills);
      if (b.full === 1 && ship.stun <= 0 && coming(ship)) Object.assign(b, { lifting: true, shuts: RACKS_OF.open });
    }
  }
  /** Its flares in the air, and what they draw. */
  function burning(b, dt) {
    const { ship } = b;
    if (b.flares.length === 0) return;
    const drawn = b.flares[0].left > RACKS_OF.burns - b.flares[0].i * 0.04 * RACKS_OF.burns - RACKS_OF.draws;
    for (const f of b.flares) {
      f.flight.position.addScaledVector(f.flight.velocity, dt);
      f.flight.velocity.multiplyScalar(0.3 ** dt);
      if ((f.left -= dt) <= 0) f.alive = false;
    }
    sim.ordnance.forEachActive((o) => {
      if (drawn && homes(o, ship)) { // it goes for the one of them that is nobody's yet, the nearest to it
        const free = b.flares.filter((f) => f.alive && !f.takes).sort((x, y) => x.flight.position.distanceToSquared(o.pos) - y.flight.position.distanceToSquared(o.pos))[0];
        if (free) { free.takes = o; [o.target, o.targetId] = [free, free.id]; }
      }
      const f = b.flares.find((g) => g.alive && g === o.target);
      if (!f || o.pos.distanceTo(f.flight.position) > RACKS_OF.meet) return;
      f.alive = false;
      emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone() });
      sim.ordnance.kill(o);
    });
    b.flares = b.flares.filter((f) => f.alive);
  }

  /** …out of its pod: it lies on its stern in it, stands up out of it, folded, and comes down before it, open. */
  function climbs(pack, b, dt) {
    b.climbs = Math.max(0, b.climbs - dt);
    const { flight: f } = b.ship, p = f.position, k = 1 - b.climbs / BULWARK.climb, e = k * k * (3 - 2 * k), { x, z, i } = along(pack.lane, b.far, b.i), was = _q.copy(p);
    b.i = i;
    Object.assign(b.to, { x, z });
    p.set(b.out.x + (x - b.out.x) * e, 0, b.out.z + (z - b.out.z) * e);
    p.y = b.out.y + (high(x, z) + BULWARK.over - b.out.y) * e + 9 * 4 * e * (1 - e);
    f.velocity.copy(p).sub(was).divideScalar(dt);
    b.yaw = Math.atan2(b.out.x - x, b.out.z - z);
  }

  return {
    /** What a bulwark, come for `bears` soldiers, has besides what any of its pack has (packs.js `climbs`), `far` along its lane. */
    of: (far, i, from, bears) => ({ bulwark: true, body: { x: from.x, z: from.z, fx: 0, fz: 1, nose: BULWARK.nose, comes: true, ...SIZE }, off: false, counts: bears, climbs: BULWARK.climb, far, i, out: from.clone().setY(from.y + 1.5), gun: null, passed: new Set(), short: 0, aim: null, sees: null, looked: 0, up: 0, held: null, settles: 0, opens: false, sends: 0, next: 0, wait: 0, missiles: [], lids: 0, full: 1, lifting: false, shuts: 0, flares: [] }),
    end: endOf, standOf,
    step(pack, b, dt) {
      if (b.climbs > 0) climbs(pack, b, dt); else march(pack, b, dt);
      b.way = b.yaw;
      b.ship.flight.quaternion.setFromAxisAngle(UP, b.yaw);
      racks(b, dt);
    },
    /** What it sent up flies on, whether it still stands or not. */
    flies(b, dt) { burning(b, dt); darting(b, dt); },
  };
}
