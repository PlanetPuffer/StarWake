// The Bloom's shield walker, the bulwark (the design of its attack on Cairn, section 6): one that goes ahead of a pack of soldiers (packs.js), whose place in the pod it has for three of them.
// It shoots nobody. It hangs low behind a gate of great slabs, which take most of a shot from ahead and none from behind, the side or above; it goes at the nearest gun it can get at, else at the
// section of wall in its pack's way, else at the tower, and leans on that, gate first, till it gives. A missile on its way to it: the lids on its back lift, six flares go up and draw it off, and
// its racks are empty for as long as they take to fill: the next one comes through.
import { Quaternion, Vector3 } from 'three';
import { offWall } from '../gen/baseplan.js';
import { openAt } from './basevehicles.js';
import { hypot2 } from './hypot.js';

/** So many of a pod's soldiers have to stay behind for one, by the attack's size (baseattack.js podsFor); and no more of them are out at once. In a siege more do: five waves with three less beat a full base left alone too often. */
export const BULWARK_COMES = Object.freeze({ for: Object.freeze({ assault: 3, siege: 4 }), most: 2 });
/** Units a second; how high its middle hangs over the ground, how far ahead of that its gate's face is, and half as wide as it is; so far ahead of its pack's place it goes; s it takes out of its pod. */
export const BULWARK = Object.freeze({ speed: 6, over: 5.46, nose: 4.76, half: 6.4, ahead: 19, climb: 2.4 });
/** Its gate: so much of a shot goes through it, from no farther round than `wide` and no higher than `high` (radians) off straight ahead. */
export const PLATES = Object.freeze({ lets: 0.3, wide: 0.95, high: 0.6 });
/** What it leans on takes so much a second, in slow heaves so far apart (s), each landing at its end, once it has leant its weight on it for `takes` s; it sees a gun to go at so far off. */
export const LEANS = Object.freeze({ harm: 8, every: 2.8, takes: 1.6, sees: 95 });
/** Its flares: so many at once, for a missile that is `near`; its lids are up in `lifts` s; one burns for `burns` s, and what is as near within `draws` s of their going up goes for one of them, till they `meet`; s till its racks are full again. */
export const RACKS_OF = Object.freeze({ count: 6, near: 150, lifts: 0.3, burns: 2.6, draws: 0.5, up: 34, meet: 9, fills: 20, open: 1.1 });

/** One that is lost lies there for so long (s), or, where a wall or a building stands by it, for so `short`, and takes so long to sink, most of which it is in the way: nobody goes through it till then. */
export const LOST = Object.freeze({ lies: 14, short: 2, sinks: 6 });
export const STERN = 9.4; // units: how far behind its middle it ends
/** How far (x, z) is from the body of one that stands, or lies, at `p` turned `yaw`, into `out`: `far` (0: in it), and the way off it, `nx`, `nz`. */
export function offBody(p, yaw, x, z, out) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), dx = x - p.x, dz = z - p.z, along = dx * fx + dz * fz, across = dz * fx - dx * fz;
  const a = along - Math.max(-STERN, Math.min(BULWARK.nose, along)), c = across - Math.max(-BULWARK.half, Math.min(BULWARK.half, across)), far = hypot2(a, c);
  const [ka, kc] = far > 1e-6 ? [a / far, c / far] : [0, across < 0 ? -1 : 1]; // (in it: out by the side)
  return Object.assign(out, { far, nx: ka * fx - kc * fz, nz: ka * fz + kc * fx });
}

/** Who comes out of a pod of `each`, in turn: `{ i, counts, bulwark? }`; `bears`: a bulwark first, for so many of them. */
export const outOf = (each, bears) => Array.from({ length: bears ? each - bears + 1 : each }, (_, i) => (bears && i === 0 ? { i, counts: bears, bulwark: {} } : { i, counts: 1 }));
/** Which pod of wave `w`, of `n` in it, would bear one, on `draw`: one of them. */
export const bearerOf = (draw, n = 1) => draw.int(0, n - 1);

const DRIVES = new Set(['rocketcarrier', 'repairrig']); // it does not run after what can drive off
const SETTLES = 3, TRAILS = 6.5; // units: so near the place it is for it only sidles, and that waits for it once it is so far behind
const WALL_HALF = 5, TURNS = 0.9, EASES = 1.6; // units: half the wall's thickness; how fast it turns (radians a second) and gathers way
const UP = new Vector3(0, 1, 0), _p = new Vector3(), _q = new Vector3(), wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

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

/** The bulwarks of `packs` (packs.js, which steps them in turn); `press(ship, on, harm)`: what one does to what it leans on; `lane(lane, far, i)`: the place so far along it; `whole(pack)`: the section in its way, if that stands. */
export function createBulwarks({ sim, emit, press }, { ground, lane: along, whole }) {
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
  function gunNear(p) {
    let best = null, least = LEANS.sees;
    for (const { e, kind } of ground.marks) {
      if (kind !== 'gun' || !e.alive || DRIVES.has(e.role)) continue;
      const { x, z } = e.flight.position, d = hypot2(x - p.x, z - p.z);
      if (d < least && offWall(x, z) >= WALL_HALF + BULWARK.half && straight(p, x, z, e.radius + BULWARK.half + 9)) [best, least] = [e, d]; // (one on the wall goes with its section)
    }
    return best;
  }
  /** How far along `lane` its gate meets the wall: a way may come at that aslant. */
  function touches({ points, went, breach }) {
    const off = WALL_HALF + BULWARK.nose - 0.4, far = (i) => offWall(points[i].x, points[i].z);
    let i = breach;
    while (i > 1 && far(i - 1) < off) i--;
    const [a, b] = [far(i - 1), far(i)];
    return went[i - 1] + (went[i] - went[i - 1]) * Math.max(0, Math.min(1, (a - off) / (a - b || 1)));
  }
  /** …and how far along its lane it can go: to that, while it stands. */
  const endOf = (pack) => (whole(pack) ? (pack.touch ??= touches(pack.lane)) : pack.end);
  /** Where along its lane it goes on, once it has done with a gun: the nearest place it can get to straight. */
  function backOn(pack, b) {
    const { points, went } = pack.lane, { x, z } = b.ship.flight.position, last = whole(pack) ? pack.lane.breach : points.length - 1;
    let near = Infinity;
    for (let i = 0; i <= last; i++) {
      const d = hypot2(points[i].x - x, points[i].z - z) + (straight(b.ship.flight.position, points[i].x, points[i].z) ? 0 : 1e4);
      if (d < near) [near, b.i, b.far] = [d, Math.min(i, points.length - 2), went[i]];
    }
  }

  /** It goes to (x, z), no nearer than `off`; how far off it is. */
  function goes(b, x, z, dt, off = 0) {
    const { flight: f } = b.ship, p = f.position, far = hypot2(x - p.x, z - p.z), left = Math.max(0, far - off), pace = b.ship.stun > 0 ? 0 : Math.min(BULWARK.speed, left * 1.2) * (far < SETTLES ? 1 : Math.max(0, Math.cos(b.yaw - Math.atan2(p.x - x, p.z - z)))); // (so near it sidles, as it faces)
    const e = 1 - Math.exp(-EASES * dt), k = far > 0.01 ? pace / far : 0;
    f.velocity.x += ((x - p.x) * k - f.velocity.x) * e;
    f.velocity.z += ((z - p.z) * k - f.velocity.z) * e;
    p.x += f.velocity.x * dt;
    p.z += f.velocity.z * dt;
    const y = high(p.x, p.z) + BULWARK.over;
    f.velocity.y = (y - p.y) * 3;
    p.y += (y - p.y) * Math.min(1, 4 * dt);
    if (far > SETTLES && b.ship.stun <= 0) { const by = wrap(Math.atan2(p.x - x, p.z - z) - b.yaw); b.yaw += Math.sign(by) * Math.min(Math.abs(by), TURNS * dt); }
    return left;
  }
  /** `on` has its weight against it. */
  function leans(b, on, dt) {
    b.leans = on;
    b.lean = Math.min(1, b.lean + dt / LEANS.takes);
    if (b.lean < 1 || (b.wait -= dt) > 0) return;
    b.wait += LEANS.every;
    press(b.ship, on, LEANS.harm * LEANS.every);
  }

  function march(pack, b, dt) {
    if ((b.look -= dt) <= 0) {
      b.look += 0.5;
      const was = b.gun;
      if (!b.gun?.alive) b.gun = gunNear(b.ship.flight.position);
      if (was && !b.gun) backOn(pack, b);
    }
    const p = b.ship.flight.position, wall = whole(pack);
    b.off = Boolean(b.gun);
    let on = null;
    if (b.gun) { if (b.gun.alive && goes(b, b.gun.flight.position.x, b.gun.flight.position.z, dt, BULWARK.nose + 0.5 * b.gun.radius) < 1.2) on = b.gun; }
    else {
      const { lane } = pack, end = endOf(pack);
      const waits = pack.bells.some((o) => o !== b && o.ship.alive) && !pack.there && !(wall && pack.far > lane.went[lane.breach] - pack.halt - 1); // (at the wall it goes on by itself)
      b.far = Math.max(b.far, Math.min(end, b.far + (b.short < TRAILS ? BULWARK.speed * dt : 0), waits ? pack.far + BULWARK.ahead : Infinity));
      const at = along(lane, b.far, b.i), { x, z } = at;
      b.i = at.i;
      const left = goes(b, x, z, dt);
      b.short = left;
      if (b.far >= end - 0.1 && left < SETTLES / 2) on = wall ?? ground.marks.find((m) => m.kind === 'tower' && m.e.alive)?.e ?? null;
      if (on) { const q = wall ? lane.points[lane.breach + 1] ?? on.flight.position : on.flight.position, by = wrap(Math.atan2(p.x - q.x, p.z - q.z) - b.yaw); b.yaw += Math.sign(by) * Math.min(Math.abs(by), TURNS * dt); }
    }
    if (on && b.ship.stun <= 0) return leans(b, on, dt);
    b.lean = Math.max(0, b.lean - 2 * dt);
    if (b.lean === 0) b.leans = null;
    b.wait = 0;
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
    if (b.lifting) {
      b.lids = Math.min(1, b.lids + dt / RACKS_OF.lifts);
      if (b.lids === 1 && b.full === 1) toss(b);
      if (b.full < 1 && (b.shuts -= dt) <= 0) b.lifting = false;
    } else {
      b.lids = Math.max(0, b.lids - dt / 0.9);
      b.full = Math.min(1, b.full + dt / RACKS_OF.fills);
      if (b.full === 1 && ship.stun <= 0 && coming(ship)) Object.assign(b, { lifting: true, shuts: RACKS_OF.open });
    }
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
    of: (far, i, from, bears) => ({ bulwark: true, off: false, counts: bears, climbs: BULWARK.climb, far, i, out: from.clone().setY(from.y + 1.5), gun: null, short: 0, leans: null, lean: 0, wait: 0, lids: 0, full: 1, lifting: false, shuts: 0, flares: [] }),
    end: endOf,
    step(pack, b, dt) {
      if (b.climbs > 0) climbs(pack, b, dt); else march(pack, b, dt);
      b.way = b.yaw;
      b.ship.flight.quaternion.setFromAxisAngle(UP, b.yaw);
      racks(b, dt);
    },
  };
}
