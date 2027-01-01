// The Bloom's digger on the ground of your base (the design of its attack on Cairn, section 6, and its "Built" note): a ring of
// five lapped blades round a hot heart, in the place of three soldiers of a pod. It is one wheel, and goes nowhere but by
// rolling on its rim. Out of its pod it rolls along its pack's lane, tips blades first and cuts itself under; the ground
// breaks over it in a line, each break where it was made for good; it comes up inside the wall, rolls to what is nearest of
// the base's and drills that. Down there no gun hurts it, but what bursts over it or hits as hard throws it out, and out it
// stays: it rolls to the wall, slowly, and drills that from outside. packs.js steps it. Pure of drawing: what it looks like
// is `phase`, `t` (s into that), `roll`, `yaw`, `tip`, `face`, `spin` and `breaks` of each (see `of`), and the `digger` events.
import { Vector3 } from 'three';
import { inWall, offWall } from '../gen/baseplan.js';
import { openAt } from './basevehicles.js';
import { BULWARK } from './bulwark.js';
import { shipGap } from './boss.js';
import { DIGGER_STANDS } from './diggerstands.js';
import { hypot2, hypot3 } from './hypot.js';

/** So many of a pod's soldiers stay behind for one (baseattack.js podsFor); and no more of them than that are there at once. */
export const DIGGER_COMES = Object.freeze({ for: 3, most: 2 });
export const DIGGER = Object.freeze({
  radius: 4.76,   // units: from its middle to its blades' tips, as docs/mockups/bloom-army draws it
  half: 3.4,      // …and what it is held to where it goes among what stands: as wide as a soldier
  speed: 9,       // units a second, rolling: as fast as its pack
  slow: 6,        // …and once it has been thrown out, for good
  down: 9,        // …and under the ground
  ahead: 14,      // units before its pack it comes down out of the pod
  deep: 5.8,      // units: how far under the ground its middle is, all of it out of sight
  bites: 0.5,     // s between two bites
  harm: 4.9,      // hull a second it drills off a thing: what three soldiers shoot off it (packs.js BELL_FIRE)
  close: 1.2,     // units from its middle to the nearest of the face it drills, laid flat on that: its blades are through it, its ring is against it
  leaps: 7,       // units: how high it is thrown over the ground
  shaken: 14,     // units: how near its place a missile without a blast of its own must strike the ground over it to reach it (world.js)
});
/** s each phase takes; those not named here last as long as the way does. */
export const DIGGER_TIME = Object.freeze({ climbs: 1.1, rolls: 4.2, tips: 0.8, cuts: 1.4, rises: 1.3, thrown: 1, stands: 1.4, sets: 0.9 });
/** Units between two breaks of the ground over it, and how many of them are kept at most: more than a lane is long. */
export const BREAKS = Object.freeze({ apart: 5, most: 160 });

/**
 * What it has drilled, each thing and place once, for its scar as seen (render/diggerscar.js) and for the record of a fight in both places (podsboth.js): so many at most, the fallen's the first to go; the seconds of
 * work after which a scar gets no deeper; units within which it is the same place; and how flat on the face it lies before it has begun one.
 */
export const SCARRED = Object.freeze({ most: 24, late: 14, near: 2, flat: 0.95 });
const TURNS = 2.6, LEADS = 7;    // radians a second it turns on its way; units ahead on it that it steers for
const TOUCH = 0.3;               // units of air between its rim and what it has rolled up to
const LOOK = 0.7;                // s between two looks round for what to drill, with nothing found
const ROOM = 5, WALL_HALF = 5;   // units it comes up clear of any other's middle beside its own radius; half the wall's thickness
const STEP = 1.5;                // units: how finely it tries the way to where it drills
const FIRST = ['building', 'gun', 'garage'], DRIVES = new Set(['rocketcarrier', 'repairrig']); // (it does not run after what drives off)
const UP = new Vector3(0, 1, 0), _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _way = new Vector3(), _o = new Vector3(), _q = { x: 0, z: 0 }, _to = { x: 0, z: 0 };
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), smooth = (k) => k * k * (3 - 2 * k);

/** Which pod of a wave of `n` bears one, on `draw`: any but the `taken`th, which bears a bulwark (-1: none does); -1: no pod is left for one. */
export function diggerOf(draw, n = 1, taken = -1) {
  const free = n - Number(taken >= 0);
  if (free < 1) return -1;
  const i = draw.int(0, free - 1);
  return taken >= 0 && i >= taken ? i + 1 : i;
}

/**
 * The diggers of `packs` (packs.js). `list`: all of theirs that live on the ground, each `{ ship, room, digger? }`; `lane(lane, far, i)`: the place so far along it; `whole(pack)`, `ways` as packs.js has them;
 * `hits(ship, on, harm, way)`: what a bite does; `rng`: their own stream.
 */
export function createDiggers({ sim, emit, hits }, { ground, list, wrecks, cars, lane: along, whole, ways, rng }) {
  const high = (x, z) => sim.terrain.surfaceAt(x, z), garage = Boolean(ground.ways[0].garage), R = DIGGER.radius;
  const drilled = []; // { n, on, x, y, z, yaw, worked }: of each, the `n`th; what, where its middle stood and how it faced as the scar began, and the seconds worked there since
  const tells = (b, what, more) => emit({ type: 'digger', what, id: b.ship.id, pos: b.ship.flight.position.clone(), yaw: b.yaw, ...more });
  const isOpen = (x, z, half = DIGGER.half) => openAt(x, z, half, garage);

  /** What the rest of the fight sees of it in `phase`: in the ground at all (`digs`), what is heavy throws it out; right under it (`under`), nobody finds it and nothing else hurts it. */
  function lies({ ship }, phase) {
    ship.hidden = ship.under = phase === 'under';
    ship.digs = ship.under || phase === 'cuts' || phase === 'rises';
  }
  function to(b, phase, what = phase, more) {
    b.phase = phase;
    b.t = 0;
    lies(b, phase);
    if (what) tells(b, what, more);
  }

  /** Whether what is left of a bulwark lies at (x, z). */
  const inWreck = (x, z) => wrecks.some(({ ship: { flight: { position: p }, radius } }) => hypot2(p.x - x, p.z - z) < R + radius + 1);
  /** Whether one that drives for the base stands within `more` of its reach of (x, z), or is going to. */
  const carAt = (x, z, more) => cars.some(({ ship, climbs, to }) => { const at = climbs > 0 ? to : ship.flight.position; return hypot2(at.x - x, at.z - z) < R + ship.radius + more; });
  /** Whether nobody stands within its reach of (x, z): theirs, yours, or what drives and lies on your ground. */
  function clearOf(b, x, z) {
    const off = (e, reach) => !e.alive || hypot2(e.flight.position.x - x, e.flight.position.z - z) > R + reach || Math.abs(e.flight.position.y - high(x, z)) > 30;
    for (const o of list) if (o !== b && !o.ship.under && !off(o.ship, o.digger ? R + 1 : o.ship.radius + 1)) return false;
    if (inWreck(x, z)) return false;
    for (const { e, kind } of ground.marks) if (kind === 'car' && !off(e, e.radius + 1)) return false;
    if (carAt(x, z, 1)) return false;
    if (!off(sim.player, sim.player.radius + 1)) return false;
    for (const e of sim.wing) if (!off(e, e.radius + 1)) return false;
    return true;
  }
  /** The place on its lane nearest `far`, no nearer the start than `least` nor past `most`, where it can come up: open ground, off the wall, nobody on it. */
  function upAt(b, far, least, most) {
    const { lane } = b.pack;
    let open = far;
    for (let d = 0; d <= most - least; d += 3) for (let s = 1; s >= -1; s -= 2) {
      const at = far + s * d;
      if (at < least || at > most) continue;
      const { x, z } = along(lane, at, 0);
      if (offWall(x, z) < WALL_HALF + R || !isOpen(x, z)) continue;
      if (clearOf(b, x, z)) return at;
      if (open === far) open = at;
    }
    return open;
  }

  // ---------- what it drills ----------

  /** Whether a ring that stands at (x, z) keeps off all that stands but `on`. */
  function offAll(on, x, z, room) {
    _c.set(x, high(x, z) + R, z);
    for (const s of sim.standing) if (s !== on && s.alive && shipGap(s, _c, 1, room) < room) return false;
    for (const { e, kind } of ground.marks) if (kind === 'gun' && e !== on && e.alive && shipGap(e, _c, 1, room) < room) return false;
    return true;
  }
  /** How far before `d` its middle stands with its rim against the face, still upright. */
  const SETS = R + TOUCH - DIGGER.close;
  /** Where its blades meet `on`, as that is drawn (diggerstands.js): the doors at it from open ground, `{ x, z, dx, dz, back }` each, its middle with its rim at the face, the way it goes in and how far back it starts straight for it. */
  function doorsAt(on) {
    const { position: p, quaternion: q } = on.flight, s = on.stand, level = s?.level ?? '', kind = s?.kind === 'wall' ? `${s.at}.${level}` : s ? `${s.id}${s.kind === 'tower' ? '' : level}` : on.role;
    const own = s ? s.yaw ?? 0 : 2 * Math.atan2(q.y, q.w), c = Math.cos(own), n = Math.sin(own), about = s?.kind === 'wall' || s?.kind === 'tower' ? _o.set(0, 0, 0) : _o.copy(p), doors = [];
    for (const [px, pz, way] of DIGGER_STANDS[kind] ?? []) {
      const a = (way * Math.PI) / 180, lx = Math.cos(a), lz = Math.sin(a), dx = lx * c + lz * n, dz = lz * c - lx * n;
      const x = about.x + px * c + pz * n - dx * SETS, z = about.z + pz * c - px * n - dz * SETS;
      if (s?.kind === 'wall') { // (from outside, clear of the gate's towers)
        let back = 8;
        while (back < 20 && shipGap(on, _c.set(x - dx * back, high(x - dx * back, z - dz * back) + R, z - dz * back), 1) < R) back += STEP;
        doors.push({ x, z, dx, dz, back });
        continue;
      }
      for (let back = 0; back < 32; back += STEP) {
        const fx = x - dx * back, fz = z - dz * back;
        if (offWall(fx, fz) < WALL_HALF + DIGGER.half || !offAll(on, fx, fz, 3)) break;
        if (isOpen(fx, fz)) { doors.push({ x, z, dx, dz, back }); break; }
      }
    }
    return doors;
  }
  /** Whether a bulwark has yet to come by (x, z), or stands there: those make way for nobody. */
  function onWayOf(o, x, z) {
    const { lane } = o.pack, last = lane.went.at(-1), clear = R + BULWARK.half + 1;
    for (let far = Math.min(o.far, last); ; far = Math.min(last, far + 4)) {
      const at = along(lane, far, 0);
      if (hypot2(at.x - x, at.z - z) < clear) return true;
      if (far >= last) return false;
    }
  }
  /** Whether another has door `d`: a digger, or a bulwark on its way, or what is left of one, anywhere from the face to where it starts straight for it. */
  function taken(b, d) {
    for (const o of list) if (o !== b && o.digger && o.ship.alive && o.door && hypot2(o.door.x - d.x, o.door.z - d.z) < 2 * R + 1) return true;
    for (let back = 0; ; back = Math.min(d.back, back + 6)) {
      const x = d.x - d.dx * back, z = d.z - d.dz * back;
      if (inWreck(x, z) || carAt(x, z, 1) || list.some((o) => o.ship.alive && ((o.bulwark && onWayOf(o, x, z)) || (o.skyguard && o.phase !== 'goes' && hypot2(o.ship.flight.position.x - x, o.ship.flight.position.z - z) < R + 10)))) return true;
      if (back >= d.back) return false;
    }
  }
  /** The way at `on` nearest to (x, z) that is free. */
  function doorOf(b, on, x, z) {
    const off = (d) => hypot2(d.x - d.dx * d.back - x, d.z - d.dz * d.back - z), doors = doorsAt(on).sort((p, q) => off(p) - off(q));
    return doors.find((d) => !taken(b, d)) ?? null;
  }
  /** What it goes for from (x, z), and by which door, into `b`: the nearest of the base's inside the wall, its tower once there is no other. */
  function picks(b, x, z) {
    b.on = b.door = null;
    if (b.out && whole(b.pack) && !b.inside) {
      b.door = doorBefore(b, b.pack.section);
      if (b.door) b.on = b.pack.section;
      return;
    }
    const all = [];
    let tower = null;
    for (const { e, kind } of ground.marks) {
      if (kind === 'tower') tower = e;
      if (!e.alive || !(FIRST.includes(kind) || kind === 'tower') || DRIVES.has(e.role)) continue;
      const p = e.flight.position;
      if (inWall(p.x, p.z, WALL_HALF + R)) all.push({ e, d: hypot2(p.x - x, p.z - z) + (kind === 'tower' ? 1e4 : 0) }); // (a gun on the wall goes with its section, one outside is left: its way there may be through what stands)
    }
    all.sort((p, q) => p.d - q.d);
    for (const { e } of all) if ((b.door = doorOf(b, e, x, z))) { b.on = e; b.tower = e === tower; return; }
  }
  /** Where it drills the section of wall in its lane's way, from outside: by where the lane meets that. */
  function doorBefore(b, on) {
    const { lane } = b.pack, { x, z } = along(lane, lane.went[lane.breach], 0);
    return doorOf(b, on, x, z);
  }

  /** What the record calls the thing of mark `m`. */
  const thingOf = ({ e, kind, at }) => `${kind} ${at ?? e.stand.at}`;
  /** The scar `b` works on `on` from where it stands: the one that is there, or a new one. */
  function scarOf(b, on) {
    const p = b.ship.flight.position, here = (d) => d.on === on && hypot2(d.x - p.x, d.z - p.z) < SCARRED.near;
    let d = b.scar && here(b.scar) ? b.scar : drilled.find(here);
    if (d) return d;
    drilled.push((d = { n: (drilled.at(-1)?.n ?? -1) + 1, on, x: p.x, y: p.y, z: p.z, yaw: b.yaw, worked: 0 }));
    if (drilled.length > SCARRED.most) drilled.splice(Math.max(0, drilled.findIndex((o) => !o.on.alive)), 1);
    return d;
  }

  // ---------- how it goes ----------

  /** It stands with its rim on the ground at (x, z), or `sink` lower; what it rolled there is by how far it came. */
  function stands(b, x, z, dt, rolls = true) {
    const { position: p, velocity: v } = b.ship.flight, y = high(x, z) + R - b.sink;
    if (rolls) b.roll += hypot3(x - p.x, y - p.y, z - p.z) / R;
    v.set((x - p.x) / dt, (y - p.y) / dt, (z - p.z) / dt);
    p.set(x, y, z);
  }
  /** Whether one of theirs before it will not make way: another digger, the elder of the two; a bulwark, on the way to where it goes under (later it goes round those). */
  function held(b) {
    const p = b.ship.flight.position, sx = -Math.sin(b.yaw), sz = -Math.cos(b.yaw);
    for (const o of list) {
      if (o === b || !((o.bulwark && b.phase === 'rolls') || (o.digger && !o.ship.under)) || !o.ship.alive) continue;
      const q = o.ship.flight.position, dx = q.x - p.x, dz = q.z - p.z, far = hypot2(dx, dz);
      if (far < 2 * R + 1 + (o.bulwark ? 5 : 0) && dx * sx + dz * sz > far * 0.5 && (o.bulwark || o.ship.id < b.ship.id)) return true;
    }
    return false;
  }
  /** Whether one that drives for the base is before it as it goes straight for its door, or back from there. */
  function carBefore(b) {
    const p = b.ship.flight.position, back = b.off ? -1 : 1, sx = -back * Math.sin(b.yaw), sz = -back * Math.cos(b.yaw);
    return cars.some(({ ship, climbs }) => { const dx = ship.flight.position.x - p.x, dz = ship.flight.position.z - p.z, far = hypot2(dx, dz); return climbs === 0 && far < R + ship.radius + 2 && dx * sx + dz * sz > far * 0.5; });
  }
  /** It rolls for (x, z), at most `pace` a second, turning as it goes: by the way it points, never to a side. True once it is there. */
  function rollsTo(b, x, z, pace, dt, round = true) {
    const { ship } = b, p = ship.flight.position;
    let left = hypot2(x - p.x, z - p.z);
    if (ship.stun > 0 || held(b)) { stands(b, p.x, p.z, dt); return false; }
    _to.x = x; _to.z = z;
    if (round) { left = ways.next(b.pack, b.path, p, _to, sim.time, _q); x = _q.x; z = _q.z; }
    const far = hypot2(x - p.x, z - p.z);
    if (left < 0.4) return true; // (all that is left of the way; a corner of it is only passed)
    const by = far > 0 ? wrap(Math.atan2(p.x - x, p.z - z) - b.yaw) : 0;
    b.yaw = wrap(b.yaw + Math.sign(by) * Math.min(Math.abs(by), TURNS * dt));
    const go = Math.min(far, left, pace * Math.max(0, Math.cos(by)) ** 2 * dt), nx = p.x - Math.sin(b.yaw) * go, nz = p.z - Math.cos(b.yaw) * go;
    const may = !round || isOpen(nx, nz) || !isOpen(p.x, p.z);
    stands(b, may ? nx : p.x, may ? nz : p.z, dt);
    return false;
  }
  /** The place `far` along its lane, or beside what stands on that. */
  const offBodies = (b, far) => ways.beside(b.pack, along(b.pack.lane, far, b.i), b.ship.flight.position);
  /** …along its lane, to `far` along it: it steers for a place a little ahead of where it has got to there. */
  function rollsOn(b, far, pace, dt) {
    const p = b.ship.flight.position, at = offBodies(b, b.far), off = hypot2(at.x - p.x, at.z - p.z);
    b.i = at.i;
    if (b.far >= far && off < 1) return true;
    const { x, z } = offBodies(b, Math.min(far, b.far + LEADS));
    rollsTo(b, x, z, pace, dt);
    if (off < LEADS) b.far = Math.min(far, b.far + pace * dt);
    return false;
  }

  /** The ground over it at (x, z) broke at `when`, for good: whether it did. */
  function marks(b, x, z, when) {
    if (b.broken >= BREAKS.most || offWall(x, z) < WALL_HALF + 1) return false; // (the wall stands over it there)
    const n = 4 * b.broken++;
    b.breaks[n] = x; b.breaks[n + 1] = high(x, z); b.breaks[n + 2] = z; b.breaks[n + 3] = when;
    return true;
  }
  /** …now: told once, and never moved. */
  function breaksAt(b, x, z) {
    if (marks(b, x, z, sim.time)) emit({ type: 'digger', what: 'breaks', id: b.ship.id, pos: new Vector3(x, high(x, z), z), yaw: b.yaw, n: b.broken - 1 });
  }

  /** Thrown out of the ground, hurt: to the nearest open place on its lane, on the side of the wall it was on, and never under again. */
  function thrown(b) {
    const { lane } = b.pack, wall = lane.went[lane.breach], p = b.ship.flight.position;
    b.out = true;
    b.ship.thrown = false;
    b.inside = b.far > wall && (b.phase === 'rises' || offWall(p.x, p.z) >= WALL_HALF + R);
    const at = b.inside ? upAt(b, b.far, wall, lane.went.at(-1)) : upAt(b, Math.min(b.far, wall - WALL_HALF - R - 4), 0, wall - WALL_HALF - R - 4), { x, z, i } = along(lane, at, 0);
    b.far = at; b.i = i;
    b.from.copy(p);
    b.goal.set(x, high(x, z) + R, z);
    b.on = b.door = null;
    to(b, 'thrown', 'out', { to: b.goal.clone(), hull: b.ship.dmg.hull / b.ship.dmg.hullMax });
  }

  // ---------- its phases, a step of each ----------

  const PHASES = {
    /** Over the shell's lip and down before its pack. */
    climbs(b, dt) {
      const k = Math.min(1, b.t / DIGGER_TIME.climbs), e = smooth(k), { position: p, velocity: v } = b.ship.flight;
      _a.copy(p);
      p.lerpVectors(b.from, b.goal, e);
      p.y += DIGGER.leaps * 4 * k * (1 - k);
      v.copy(p).sub(_a).divideScalar(dt);
      if (k === 1) { b.climbs = 0; to(b, 'rolls'); }
    },
    rolls(b, dt) {
      const { lane } = b.pack;
      if (rollsOn(b, Math.max(b.far, lane.went[lane.breach] - 40), DIGGER.speed, dt)) { const p = b.ship.flight.position; stands(b, p.x, p.z, dt); } // (it goes under well before the wall)
      if (b.t >= DIGGER_TIME.rolls && b.ship.stun <= 0) to(b, 'tips');
    },
    tips(b, dt) {
      const p = b.ship.flight.position;
      b.tip = smooth(Math.min(1, b.t / DIGGER_TIME.tips));
      stands(b, p.x, p.z, dt);
      if (b.t >= DIGGER_TIME.tips) { to(b, 'cuts'); breaksAt(b, p.x, p.z); }
    },
    /** It saws itself down on the spot, turning. */
    cuts(b, dt) {
      const p = b.ship.flight.position;
      b.sink = (R + DIGGER.deep) * smooth(Math.min(1, b.t / DIGGER_TIME.cuts));
      b.spin += SPINS * dt;
      stands(b, p.x, p.z, dt, false);
      if (b.t < DIGGER_TIME.cuts) return;
      to(b, 'under');
      b.next = b.far + BREAKS.apart;
      b.up = -1;
    },
    under(b, dt) {
      const { lane } = b.pack, wall = lane.went[lane.breach], inner = wall + WALL_HALF + R + 2, last = lane.went.at(-1);
      b.spin += SPINS * dt;
      const go = DIGGER.down * dt, p = b.ship.flight.position, on = along(lane, b.far, b.i), dx = on.x - p.x, dz = on.z - p.z, off = hypot2(dx, dz);
      if (off > go) { // (it went under beside what stood on its lane: back to that first, at the same pace)
        b.yaw = Math.atan2(-dx, -dz);
        stands(b, p.x + dx / off * go, p.z + dz / off * go, dt, false);
        return;
      }
      const left = (b.up >= 0 ? b.up : last) - b.far;
      b.far += Math.sign(left) * Math.min(Math.abs(left), go - off);
      const { x, z, i, nx, nz } = along(lane, b.far, b.i);
      b.i = i;
      b.yaw = Math.atan2(-nz, nx);
      stands(b, x, z, dt, false);
      if (b.far >= b.next) { breaksAt(b, x, z); b.next += BREAKS.apart; }
      if (b.up < 0 && b.far >= wall - 30) b.up = risesAt(b, inner, last);
      if (b.up < 0 || Math.abs(b.far - b.up) > 0.01) return;
      const at = upAt(b, b.far, inner, last);
      if (Math.abs(at - b.far) > 0.01) { b.up = at; return; } // (somebody has come to stand there)
      b.inside = true;
      breaksAt(b, x, z);
      to(b, 'rises');
    },
    rises(b, dt) {
      const p = b.ship.flight.position, k = smooth(Math.min(1, b.t / DIGGER_TIME.rises));
      b.sink = (R + DIGGER.deep) * (1 - k);
      b.tip = 1 - k;
      b.spin += SPINS * dt;
      stands(b, p.x, p.z, dt, false);
      if (b.t >= DIGGER_TIME.rises) { b.sink = b.tip = 0; to(b, 'goes', null); }
    },
    thrown(b, dt) {
      const k = Math.min(1, b.t / DIGGER_TIME.thrown), { position: p, velocity: v } = b.ship.flight;
      _a.copy(p);
      p.lerpVectors(b.from, b.goal, k);
      p.y += DIGGER.leaps * 4 * k * (1 - k);
      v.copy(p).sub(_a).divideScalar(dt);
      b.sink = 0;
      b.tip *= 1 - k;
      if (k === 1) to(b, 'stands');
    },
    /** Shaken, it stands where it fell a while. */
    stands(b, dt) {
      const p = b.ship.flight.position;
      stands(b, p.x, p.z, dt);
      if (b.t >= DIGGER_TIME.stands && b.ship.stun <= 0) to(b, 'goes', null);
    },
    /** On top, for good: to where it can go straight at what it is for, and at that. */
    goes(b, dt) {
      const { lane } = b.pack, p = b.ship.flight.position, pace = b.out ? DIGGER.slow : DIGGER.speed;
      if (b.on && !b.on.alive) b.on = b.door = null;
      if (b.off) { // (it backs away from where it drilled, to open ground)
        if (carBefore(b) || rollsTo(b, b.off.x, b.off.z, pace, dt, false)) b.off = null;
        return;
      }
      if (!b.on) {
        b.look -= dt;
        if (b.look > 0) { stands(b, p.x, p.z, dt); return; }
        b.look = LOOK;
        picks(b, p.x, p.z);
        b.straight = false;
        if (!b.on) { stands(b, p.x, p.z, dt); return; }
      }
      const d = b.door, wall = b.on === b.pack.section, before = lane.went[lane.breach] - 30;
      if (!b.straight) {
        if (wall && b.far < before) rollsOn(b, before, pace, dt);
        else if (rollsTo(b, d.x - d.dx * d.back, d.z - d.dz * d.back, pace, dt)) b.straight = true;
      } else if (carBefore(b)) { // (it looks for another way at it, or for something else)
        stands(b, p.x, p.z, dt);
        b.on = b.door = null;
        b.look = LOOK;
      } else if (rollsTo(b, d.x, d.z, pace, dt, false)) { b.bite = DIGGER.bites; b.scar = null; to(b, 'drills', 'drills', { on: b.on.id, at: new Vector3(d.x + d.dx * R, p.y, d.z + d.dz * R) }); }
    },
    /** It lays itself flat on the face and turns; each bite is a share of what it does a second. */
    drills(b, dt) {
      const d = b.door, on = b.on?.alive ? b.on : null, stun = b.ship.stun > 0;
      if (!stun) b.face = Math.min(1, Math.max(0, b.face + (on ? dt : -dt) / DIGGER_TIME.sets));
      const near = SETS * smooth(b.face), was = b.yaw;
      b.yaw = wrap(was + wrap(Math.atan2(-d.dx, -d.dz) - was) * Math.min(1, 6 * dt));
      stands(b, d.x + d.dx * near, d.z + d.dz * near, dt, false);
      if (on && b.face >= SCARRED.flat) {
        b.scar = scarOf(b, on);
        if (!stun) b.scar.worked = Math.min(SCARRED.late, b.scar.worked + dt);
      }
      if (!on) {
        if (b.face > 0) return;
        b.off = d.back > 0 ? { x: d.x - d.dx * d.back, z: d.z - d.dz * d.back } : null;
        b.on = b.door = null;
        b.look = 0;
        to(b, 'goes', null);
        return;
      }
      if (stun || b.face < 1) return;
      b.spin += SPINS * dt;
      if (b.tower) ground.reached(b.ship);
      b.bite -= dt;
      if (b.bite > 0) return;
      b.bite += DIGGER.bites;
      hits(b.ship, on, DIGGER.harm * DIGGER.bites, _way.set(d.dx, 0, d.dz));
    },
  };
  /** Where on its lane, inside the wall, it comes up: by what it will drill. */
  function risesAt(b, inner, last) {
    const { lane } = b.pack, { x, z } = along(lane, inner, 0);
    picks(b, x, z);
    if (!b.on) return inner;
    let best = inner, least = Infinity;
    const dx = b.door.x - b.door.dx * b.door.back, dz = b.door.z - b.door.dz * b.door.back;
    for (let far = inner; far <= last; far += 3) { const q = along(lane, far, 0), d = hypot2(q.x - dx, q.z - dz); if (d < least) [best, least] = [far, d]; }
    return upAt(b, best, inner, last);
  }

  return {
    /** Every scar it and its like have made; what the record keeps of them, a thing by its kind and its place (a gun stands where the section of wall under it does), and them again from that. */
    scars: {
      list: drilled,
      kept: () => drilled.filter((d) => d.on.alive).map(({ on, ...d }) => ({ ...d, thing: thingOf(ground.marks.find(({ e }) => e === on)) })),
      again(kept = []) {
        for (const { thing, ...d } of kept) {
          const on = ground.marks.find((m) => m.e.alive && thingOf(m) === thing)?.e;
          if (on) drilled.push({ ...d, on }); // (what has fallen meanwhile has none)
        }
      },
    },
    /** What `packs.js` adds of a digger to one of its own, come out of a shell at `from`, `far` along its pack's lane (by point `i`), for `counts` soldiers. */
    of(pack, far, i, from, counts) {
      const { x, z, i: at, nx, nz } = along(pack.lane, far, i);
      return {
        digger: true, counts, room: 2, far, i: at, phase: 'climbs', t: 0, from: from.clone(), goal: new Vector3(x, high(x, z) + R, z),
        yaw: Math.atan2(-nz, nx) + rng.range(-0.5, 0.5), // its heading: the plane of its wheel, and the way it rolls
        roll: 0,   // radians it has rolled on its rim
        spin: 0,   // …and turned as it cuts or drills
        tip: 0,    // 0 on its rim, 1 blades first into the ground
        face: 0,   // 0 its rim toward what it drills, 1 flat on that
        sink: 0,   // units its rim is under the ground
        breaks: new Float64Array(4 * BREAKS.most), broken: 0, // the breaks of the ground over it, the first `broken`: x, y, z and when, each
        out: false, inside: false, on: null, tower: false, door: null, straight: false, off: null, look: 0, bite: 0, up: -1, next: 0,
        scar: null, // what it has drilled that it works now, of `drilled`
      };
    },
    step(b, dt) {
      b.t += dt;
      if (b.ship.thrown) thrown(b);
      PHASES[b.phase](b, dt);
      if (b.phase !== 'climbs') b.climbs = 0;
      b.ship.flight.quaternion.setFromAxisAngle(UP, b.yaw);
    },
    /** One is down. */
    dies(b) { lies(b, 'dies'); tells(b, 'dies', { phase: b.phase }); },
    /** What of `b` the record of a fight in both places keeps (podsboth.js); the breaks by how long ago each was. */
    kept: (b) => ({
      phase: b.phase, t: b.t, far: b.far, next: b.next, yaw: b.yaw, out: b.out, inside: b.inside, breaks: Array.from(b.breaks.subarray(0, 4 * b.broken), (v, i) => (i % 4 === 3 ? sim.time - v : v)),
      off: b.phase === 'drills' ? { x: b.door.x - b.door.dx * b.door.back, z: b.door.z - b.door.dz * b.door.back } : null,
    }),
    /** `b` as `from` left it `went` s ago (null: it had just come out), and where it has got to since; `at`: where it was. */
    again(b, from, went, at) {
      const { lane } = b.pack, wall = lane.went[lane.breach], inner = wall + WALL_HALF + R + 2, last = lane.went.at(-1), { out = false, breaks = [] } = from ?? {}, p = b.ship.flight.position;
      Object.assign(b, { out, inside: from?.inside ?? false, far: from?.far ?? b.far, climbs: 0, yaw: from?.yaw ?? b.yaw, broken: breaks.length / 4 });
      breaks.forEach((v, i) => { b.breaks[i] = i % 4 === 3 ? sim.time - went - v : v; });
      let phase = 'goes', t = 0, still = went === 0;
      if (from?.phase === 'rises' && from.t + went < DIGGER_TIME.rises) [phase, t] = ['rises', from.t + went];
      else if (b.inside) { if (at) still = true; else place(b, upAt(b, Math.max(inner, b.far), inner, last)); b.off = from.off; }
      else if (out) { still = false; place(b, upAt(b, Math.min(b.far + DIGGER.slow * went, Math.max(b.far, wall - 30)), 0, wall - WALL_HALF - R - 4)); }
      else [phase, t] = dived(b, from, went, wall, inner, last);
      if (phase === 'rises' || phase === 'cuts' || phase === 'under') {
        const k = smooth(Math.min(1, t / DIGGER_TIME[phase === 'rises' ? 'rises' : 'cuts']));
        b.sink = (R + DIGGER.deep) * (phase === 'under' ? 1 : phase === 'cuts' ? k : 1 - k);
        b.tip = phase === 'rises' ? 1 - k : 1;
      } else if (phase === 'tips') b.tip = smooth(t / DIGGER_TIME.tips);
      if (still && at) p.fromArray(at); else p.copy(place(b, b.far)).y -= b.sink;
      b.phase = phase;
      b.t = t;
      lies(b, phase);
      b.ship.flight.velocity.set(0, 0, 0);
      b.ship.flight.quaternion.setFromAxisAngle(UP, b.yaw);
    },
  };
  /** How far `b` has got on its way in, `went` s after `from`: along its lane, with the ground it broke meanwhile; its phase, and for how long it has been in that. */
  function dived(b, from, went, wall, inner, last) {
    const { rolls, tips, cuts, rises } = DIGGER_TIME, down = rolls + tips, dives = down + cuts;
    const begun = { rolls: 0, tips: rolls, cuts: down }[from?.phase], was = from?.phase === 'under' ? dives : begun === undefined ? 0 : begun + from.t, all = was + went;
    b.far = Math.max(b.far, Math.min(b.far + DIGGER.speed * Math.max(0, Math.min(all, rolls) - was), wall - 40));
    if (was < down && all >= down) { const { x, z } = place(b, b.far); marks(b, x, z, sim.time - all + down); }
    if (all < rolls) return ['rolls', all];
    if (all < down) return ['tips', all - rolls];
    if (all < dives) return ['cuts', all - down];
    const start = b.far, since = all - Math.max(was, dives);
    let next = from?.phase === 'under' ? from.next : start + BREAKS.apart, far = Math.min(last, start + DIGGER.down * since);
    b.up = far >= wall - 30 ? risesAt(b, inner, last) : -1;
    const there = b.up >= 0 && far >= b.up;
    if (there) far = b.up;
    for (; next <= far; next += BREAKS.apart) { const { x, z } = place(b, next); marks(b, x, z, sim.time - since + (next - start) / DIGGER.down); }
    b.next = next;
    b.far = far;
    if (!there) return ['under', since + (from?.phase === 'under' ? from.t : 0)];
    const up = since - Math.max(0, far - start) / DIGGER.down, { x, z } = place(b, far);
    marks(b, x, z, sim.time - up);
    b.inside = true;
    return up < rises ? ['rises', up] : ['goes', 0];
  }
  function place(b, far) { const { x, z, i } = along(b.pack.lane, far, 0); b.far = far; b.i = i; return _b.set(x, high(x, z) + R, z); }
}
const SPINS = 7; // radians a second its blades turn as it cuts
