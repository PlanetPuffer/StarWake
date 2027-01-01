// The Bloom's sky guard (the design of its attack on Cairn, section 6): a gun for the sky that goes with a pack of soldiers (packs.js), whose place in the pod it has for three of them.
// It rolls along its pack's lane, behind it, by the way it points and never to a side. It plants itself off that, where it has the sky over the base and something of the base's before it, and where you can get at it.
import { Quaternion, Vector3 } from 'three';
import { offWall } from '../gen/baseplan.js';
import { openAt } from './basevehicles.js';
import { refitHull } from './boss.js';
import { hypot2 } from './hypot.js';
import { CLEAR } from './packway.js';
import { SKYGUN, createSkyguns, laidOn } from './skygun.js';

/** So many of a pod's soldiers have to stay behind for one (baseattack.js podsFor); and no more of them are out at once. */
export const SKYGUARD_COMES = Object.freeze({ for: 3, most: 2 });

/** Which pod of a wave of `n` has one, on `draw`: one of those that are not in `taken` (the places of the bulwark's and the digger's, -1: none), or -1. */
export function skyguardOf(draw, n = 1, ...taken) {
  const free = Array.from({ length: n }, (_, i) => i).filter((i) => !taken.includes(i));
  return free.length > 0 ? free[draw.int(0, free.length - 1)] : -1;
}

/**
 * Units, s, radians a second. `over`: its middle over the ground; `half`, `front`, `stern`: its body for whoever goes round it (they pass under its barrel, but `fallen`, lost, that lies so far before it); `axle`: how high its gun lies; `ahead`: how far along the lane from its
 * pack's place it comes down, and `tail`: how far behind that it keeps; `least`: it stands so long at the least; `reach`: what it stands for is no farther; `near`, `off`: it plants no farther from its pack, and goes on once that is so far away;
 * `close`, `hurry`: it looks for a place only once so near what its pack is for, or so long out of its pod; `heavy`: so much of its damage does what is heavy to it, a missile, a mortar's shell or a burst (world.js `heavily`).
 */
export const SKYGUARD = Object.freeze({ speed: 5, turns: 0.35, over: 6.95, half: 6.03, front: 4, fallen: 13.9, stern: 7.8, axle: 9.6, ahead: 19, tail: 26, climb: 2.4, plants: 1.2, lifts: 1, least: 12, reach: SKYGUN.reach, near: 200, off: 260, close: 180, hurry: 25, heavy: 1.5 });
const PARTS = [[0, 6.6], [8, 3], [11.8, 2.4], [-5.4, 2.6]]; // its ground plan: circles so far before its middle, so big
const WALL_HALF = 5, GAP = 16;            // units: half the wall with what stands out of it; how far about its middle the gap in it is open
const LEADS = 7, THERE = 0.5, CLOSE = 0.9, TURNED = 1e-6;           // units: it steers for a place so far on along its lane; and is at one it goes to
const BACKS = 13, BACK = 2, FORTH = 10, ON = 3, GRAZE = 0.1, AT_ONCE = 4, CREEPS = 0.1; // held in a tight bend: so many places behind it, so far apart, by so many on its lane before it are looked at for a way round, with so much to spare, so many a step
const PASS = 2 * CLEAR.last + 4;         // units between two that are planted: a soldier's way goes through there, and its squares join
const ROOM = 1, EVERY = 1;                // units: so much more room than it needs it wants for its way to its place, looked at so often along that: it goes by it to within THERE, and back
const OFFS = [17, 20, 24, 29], ONS = [3, 9]; // units: how far to the side of its lane its place may be, and how far on along that it turns off
const TRIES = 2 * OFFS.length * ONS.length, FARTHER = 12, AGAIN = 3; // places looked at; then so many units farther on, or so many s later where it has come no farther
const OFF_LANES = 16.4;                   // units: so far off every lane that is walked: a bulwark makes way for nobody
const SKY = 150, SIDES = 8, ENOUGH = 5, LOW = Math.tan(Math.PI / 18), SHOT = 40; // how high over the base it has to see; you can get at it, so near the ground, from so many of so many sides (and so from higher up), from so far off
const LOOKS = 0.1, BLIND = 5, STUCK = 8;  // s: between two looks at what there is to shoot at; without any for so long there is none; and held up so long on its way to its place it gives that up
const DOWN_BY = 52;                       // units: so much farther on along its lane it may come down
const HALTS = 62;                         // units short of a wall that stands, left alone
const UP = new Vector3(0, 1, 0), _a = new Vector3(), _b = new Vector3();
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

const GUN = 2, _tip = new Quaternion(), X = new Vector3(1, 0, 0); // which of its hit boxes is its gun (shipplan.js skyguardDesign)
/** The gun among its hit boxes turned about its axle to where it points, its body at `yaw`: `at`: how it lay when this was last done, and how far ahead of the axle the box's middle is. */
function laysGun(ship, yaw, at) {
  const { aim } = ship.skyguard, round = aim.yaw - yaw, { hull } = ship, box = hull.solids[GUN];
  if (round === at.round && aim.pitch === at.pitch) return;
  at.round = round; at.pitch = aim.pitch;
  box.turn.setFromAxisAngle(UP, round).multiply(_tip.setFromAxisAngle(X, aim.pitch));
  box.inv.copy(box.turn).invert();
  box.center.set(0, 0, at.ahead).applyQuaternion(box.turn).y += SKYGUN.axle;
  refitHull(hull);
}

/** The sky guards of createPacks (packs.js), which hands them over as they climb out: `packs`, `list` its own, `solid` the bodies on the ground, `lane` its `along`, `laidOf` how far along its lane a pack is, `whole` the section still in its way. */
export function createSkyguards({ sim, emit, clear, arms }, { ground, packs, list, solid, lane: along, laidOf, whole }) {
  const high = (x, z) => sim.terrain.surfaceAt(x, z), garage = Boolean(ground.ways[0].garage), { marks } = ground, guns = createSkyguns({ sim, emit, clear, arms }, { ground, list, whole, lives });

  const tells = (b, what) => emit({ type: 'skyguard', what, id: b.ship.id, pos: b.ship.flight.position.clone(), yaw: b.yaw });
  function to(b, phase) { b.phase = phase; b.t = 0; tells(b, phase); }
  /** Whether it may stand at (x, z), pointing by `yaw`: with all its length off the buildings and the wall, but in the gap; `more`: with so much to spare. */
  function fits(pack, x, z, yaw, more = 0) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    for (let i = 0; i < PARTS.length; i++) {
      const on = PARTS[i][0], r = PARTS[i][1] + more, px = x + fx * on, pz = z + fz * on;
      if (!openAt(px, pz, r, garage) || (offWall(px, pz) < WALL_HALF + r && (whole(pack) || hypot2(px - pack.gap.x, pz - pack.gap.z) > GAP))) return false;
    }
    return true;
  }
  /** How far (x, z) is off a body whose middle is (ox, oz), pointing by (`fx`, `fz`). */
  function offBody(x, z, ox, oz, fx, fz, { front, stern, half }) {
    const dx = x - ox, dz = z - oz, on = dx * fx + dz * fz;
    return hypot2(Math.max(0, on - front, -stern - on), Math.max(0, Math.abs(dz * fx - dx * fz) - half));
  }
  /** Whether one corner at least of a body standing as `a` ({ x, z, yaw }) is nearer than PASS to one standing as `c`. */
  function corners(a, c) {
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), { front, stern, half } = SKYGUARD;
    for (let k = 0; k < 4; k++) {
      const on = k & 1 ? front : -stern, by = k & 2 ? half : -half;
      if (offBody(a.x + on * fx - by * fz, a.z + on * fz + by * fx, c.x, c.z, -Math.sin(c.yaw), -Math.cos(c.yaw), SKYGUARD) < PASS) return true;
    }
    return false;
  }
  /** Whether planted at its spot it would leave no way for a soldier between it and another that has chosen one: two such are a wall to who is by them. */
  const shuts = (b) => list.some((o) => o.skyguard && o !== b && o.ship.alive && o.leg !== 'lane' && (corners(b.spot, o.spot) || corners(o.spot, b.spot)));
  /** How far along `lane` it comes down, `far` or the first place on from there that leaves such a way by those planted: it waits there for its pack, that comes out behind it. */
  function downAt(lane, far, i) {
    for (let on = far; on < Math.min(far + DOWN_BY, lane.went[lane.went.length - 1]); on += 2) {
      const at = along(lane, on, i);
      if (!shuts({ spot: { x: at.x, z: at.z, yaw: Math.atan2(-at.nz, at.nx) } })) return on;
    }
    return far;
  }
  /** Whether another body is in its way at (x, z), going by (`sx`, `sz`); both 0: is there at all, or is to be: a digger's way under, the place another of them has chosen. */
  function taken(b, x, z, sx, sz) {
    const r = PARTS[0][1], still = sx === 0 && sz === 0;
    for (let i = 0; i < solid.length; i++) {
      const o = solid[i].body;
      if (solid[i] !== b && offBody(x, z, o.x, o.z, o.fx, o.fz, o) < r + 1 && (still || (x - o.x) * sx + (z - o.z) * sz < 0)) return true;
    }
    for (let i = 0; i < list.length; i++) {
      const o = list[i], q = o.ship.flight.position;
      if (still && o.skyguard && o !== b && o.ship.alive && o.leg !== 'lane' && offBody(x, z, o.spot.x, o.spot.z, -Math.sin(o.spot.yaw), -Math.cos(o.spot.yaw), SKYGUARD) < r + 1) return true;
      if (!o.digger || !o.ship.alive) continue;
      if (!o.ship.under && hypot2(q.x - x, q.z - z) < r + o.ship.radius + 1 && (still || (q.x - x) * sx + (q.z - z) * sz > 0)) return true;
      if (still && o.door && hypot2(o.door.x - x, o.door.z - z) < r + o.ship.radius + 8) return true;
    }
    for (let i = 0; i < marks.length; i++) {
      const e = marks[i].e, q = e.flight.position;
      if (marks[i].kind === 'car' && e.alive && hypot2(q.x - x, q.z - z) < r + e.radius && (still || (q.x - x) * sx + (q.z - z) * sz > 0)) return true;
    }
    return false;
  }
  /** It turns to `yaw`, as far as there is room; by how much it was off. */
  function turns(b, yaw, dt) {
    const p = b.ship.flight.position, by = wrap(yaw - b.yaw), next = wrap(b.yaw + Math.sign(by) * Math.min(Math.abs(by), SKYGUARD.turns * dt));
    if (fits(b.pack, p.x, p.z, next) || !fits(b.pack, p.x, p.z, b.yaw)) b.yaw = next;
    return Math.abs(by);
  }
  /** It rolls `go` units on, by the way it points (less than 0: back). */
  function rolls(b, go, dt) {
    const p = b.ship.flight.position, s = Math.sign(go), sx = -Math.sin(b.yaw), sz = -Math.cos(b.yaw);
    let x = p.x + sx * go, z = p.z + sz * go;
    if (go !== 0 && (taken(b, x, z, s * sx, s * sz) || (!fits(b.pack, x, z, b.yaw) && fits(b.pack, p.x, p.z, b.yaw)))) { x = p.x; z = p.z; b.stuck += dt; } else if (go !== 0) b.stuck = 0;
    const y = high(x, z) + SKYGUARD.over;
    b.ship.flight.velocity.set((x - p.x) / dt, (y - p.y) / dt, (z - p.z) / dt);
    p.set(x, y, z);
  }
  /** It rolls for (x, z), turning as it goes. */
  function rollsTo(b, x, z, dt) {
    const p = b.ship.flight.position, far = hypot2(x - p.x, z - p.z);
    if (far < THERE) { rolls(b, 0, dt); return; }
    const by = turns(b, Math.atan2(p.x - x, p.z - z), dt);
    rolls(b, Math.min(far, SKYGUARD.speed * Math.max(0, Math.cos(by)) ** 2 * dt), dt);
  }
  /** Whether there is room, with `more` to spare, to turn at (x, z) from `yaw` by `by`; and to roll from there `far` on (less than 0: back), pointing by `yaw`. */
  function turnFits(pack, x, z, yaw, by, more) {
    const n = Math.ceil((Math.abs(by) * PARTS[2][0]) / EVERY);
    for (let k = 0; k <= n; k++) if (!fits(pack, x, z, yaw + (n && (by * k) / n), more)) return false;
    return true;
  }
  function rollFits(pack, x, z, yaw, far, more) {
    const n = Math.ceil(Math.abs(far) / EVERY), sx = -Math.sin(yaw) * far, sz = -Math.cos(yaw) * far;
    for (let k = 1; k <= n; k++) if (!fits(pack, x + (sx * k) / n, z + (sz * k) / n, yaw, more)) return false;
    return true;
  }
  /** Held between buildings, it looks for a way round, a few a step: so far straight back, a turn, straight on to its lane no farther than `end`, and a turn into that. Into `b.bend` once there is one. */
  function seeksRound(b, end, dt) {
    const { pack } = b, { lane } = pack, p = b.ship.flight.position;
    b.stuck += dt;
    for (let i = 0; i < AT_ONCE; i++) {
      const n = b.tried++ % (BACKS * FORTH), back = BACK * Math.floor(n / FORTH), far = Math.min(end, b.far - LEADS + ON * (FORTH - (n % FORTH)));
      const x = p.x + Math.sin(b.yaw) * back, z = p.z + Math.cos(b.yaw) * back, at = along(lane, far, b.i), tx = at.x, tz = at.z, way = Math.atan2(-at.nz, at.nx);
      const yaw = Math.atan2(x - tx, z - tz), on = hypot2(tx - x, tz - z);
      if ((tx - p.x) * at.nz - (tz - p.z) * at.nx < ON / 2 || (back > 0 && taken(b, x, z, 0, 0)) || !rollFits(pack, p.x, p.z, b.yaw, -back, 0)) continue;
      if (!turnFits(pack, x, z, b.yaw, wrap(yaw - b.yaw), GRAZE) || !rollFits(pack, x, z, yaw, on, GRAZE) || !turnFits(pack, tx, tz, yaw, wrap(way - yaw), GRAZE)) continue;
      b.bend = { step: 0, x, z, yaw, tx, tz, way, far };
      b.stuck = 0;
      return;
    }
  }
  /** It goes that way round; with something else in it by now, it looks again. */
  function goesRound(b, dt) {
    const w = b.bend;
    if (b.stuck > STUCK) { b.bend = null; b.stuck = 0; return; }
    if (w.step === 0) { if (straight(b, w.x, w.z, -1, dt)) w.step = 1; } else if (w.step === 2) { if (straight(b, w.tx, w.tz, 1, dt)) w.step = 3; } else {
      rolls(b, 0, dt);
      if (turns(b, w.step === 1 ? w.yaw : w.way, dt) < TURNED) { if (w.step === 1) w.step = 2; else { b.bend = null; b.far = w.far; } }
    }
  }
  /** It rolls along its lane, no farther than `end`; whether it is there. */
  function follows(b, end, dt) {
    if (b.bend) { goesRound(b, dt); return false; }
    const { lane } = b.pack, p = b.ship.flight.position, { x, z } = p, { yaw } = b, at = along(lane, b.far, b.i), off = hypot2(at.x - p.x, at.z - p.z);
    b.i = at.i;
    if (b.far >= end && (at.x - x) * at.nz - (at.z - z) * at.nx <= 0) { rolls(b, 0, dt); return true; }
    const more = Math.max(0, b.far + LEADS - end), on = along(lane, b.far + LEADS - more, b.i); // (straight on past its end: a place near by would bring it round)
    rollsTo(b, on.x + on.nz * more, on.z - on.nx * more, dt);
    if (hypot2(p.x - x, p.z - z) > CREEPS * SKYGUARD.speed * dt || Math.abs(wrap(b.yaw - yaw)) > TURNED) b.tried = 0; else if (!taken(b, x, z, -Math.sin(yaw), -Math.cos(yaw))) seeksRound(b, end, dt);
    if (off < LEADS) b.far = Math.min(end, b.far + SKYGUARD.speed * dt);
    return false;
  }
  /** It rolls straight on (`way` 1) or back (-1) till it is level with (x, z); whether it is. */
  function straight(b, x, z, way, dt) {
    const p = b.ship.flight.position, left = way * ((p.x - x) * Math.sin(b.yaw) + (p.z - z) * Math.cos(b.yaw));
    rolls(b, way * Math.min(Math.max(0, left), SKYGUARD.speed * dt), dt);
    return left <= SKYGUARD.speed * dt;
  }

  /** Whether any of its pack but itself lives. */
  function lives(b) { for (let i = 0; i < b.pack.bells.length; i++) if (b.pack.bells[i] !== b && b.pack.bells[i].ship.alive) return true; return false; }
  /** How far its pack is from (x, z); 0 with none of that left. */
  function packOff(b, x, z) {
    if (!lives(b)) return 0;
    const at = along(b.pack.way, b.pack.far, 0);
    return hypot2(at.x - x, at.z - z);
  }
  /** How far along its lane it may go; `alone`: the rest of its pack is dead. */
  function upTo(b, alone = !lives(b)) {
    const pack = b.pack, lane = pack.lane, went = lane.went;
    return (!alone ? laidOf(pack) : whole(pack) ? went[lane.breach] - HALTS : went[went.length - 1]) - SKYGUARD.tail;
  }
  /** Whether it has rolled in far enough, or long enough, to look for a place: what its pack is for is the section of wall that stands in its way, or else where its lane ends. */
  function cameIn(b) {
    const pack = b.pack, p = b.ship.flight.position, goal = whole(pack) ? pack.gap : pack.lane.points[pack.lane.points.length - 1];
    return b.age >= SKYGUARD.hurry || hypot2(goal.x - p.x, goal.z - p.z) <= SKYGUARD.close;
  }
  /** Whether it has a clear line from (x, z) to `mark`, the section in `pack`'s way or the base's tower: what it shoots at there, never the guns (skygun.js CLASS). */
  function sees(mark, x, z, pack) {
    const e = mark.e, kind = mark.kind;
    if ((kind === 'wall' ? e !== whole(pack) : kind !== 'tower') || !e.alive || e.hidden) return false;
    const q = e.flight.position;
    if (hypot2(q.x - x, q.z - z) > SKYGUARD.reach) return false;
    _a.set(x, high(x, z) + SKYGUARD.axle, z);
    return clear(_a, laidOn(sim.terrain, e, _a.y, _b), e);
  }
  function offLanes(x, z) {
    for (let i = 0; i < packs.length; i++) {
      const lane = packs[i].lane, points = lane.points;
      let seen = false;
      for (let j = 0; j < i && !seen; j++) seen = packs[j].lane === lane;
      if (!seen) for (let j = 0; j < points.length; j++) if (hypot2(points[j].x - x, points[j].z - z) < OFF_LANES) return false;
    }
    return true;
  }
  /** The next place it might plant itself at, into `b.spot`: whether there is room there and all the way to it, which is its way back as well: on its lane it turns, from there it rolls straight in. */
  function roomAt(b) {
    const s = b.spot, pack = b.pack, off = (s.n % 2 ? -1 : 1) * OFFS[(s.n >> 1) % OFFS.length];
    s.far = Math.min(pack.lane.went.at(-1), b.far + ONS[Math.floor(s.n / (2 * OFFS.length))]);
    const at = along(pack.lane, s.far, b.i), ax = at.x, az = at.z, nx = at.nx, nz = at.nz; // (copied: packOff goes along a lane too)
    s.ax = ax; s.az = az; s.x = ax + nx * off; s.z = az + nz * off;
    s.yaw = Math.atan2(ax - s.x, az - s.z);
    if (packOff(b, s.x, s.z) > SKYGUARD.near || !offLanes(s.x, s.z) || taken(b, s.x, s.z, 0, 0) || shuts(b)) return false;
    const way = (s.way = Math.atan2(-nz, nx)), by = wrap(s.yaw - way);
    return turnFits(pack, ax, az, way, by, ROOM) && rollFits(pack, ax, az, s.yaw, Math.abs(off), ROOM);
  }
  /** One more look at a place: one of its lines, or whether there is room at the next. True once it has found one. */
  function looks(b) {
    const s = b.spot;
    if (s.n >= TRIES) {
      if (b.far < s.from + FARTHER && sim.time < s.again) return false;
      s.n = 0; s.step = 0; s.from = b.far; s.again = sim.time + AGAIN;
    }
    const x = s.x, z = s.z, step = s.step++;
    let ok = true;
    if (step === 0) ok = roomAt(b);
    else {
      const y = high(x, z);
      _a.set(x, y + SKYGUARD.axle, z);
      if (step === 1) ok = clear(_a, _b.set(0.4 * x, y + SKY, 0.4 * z), null) && clear(_a, _b.set(x, y + SKY, z), null);
      else if (step < 2 + SIDES) {
        const a = ((step - 2) * 2 * Math.PI) / SIDES;
        if (step === 2) s.sides = 0;
        _a.y = y + SKYGUARD.over;
        if (clear(_a, _b.set(x + SHOT * Math.cos(a), _a.y + SHOT * LOW, z + SHOT * Math.sin(a)), null)) s.sides++;
        ok = step < 1 + SIDES || s.sides >= ENOUGH;
      } else {
        const m = marks[step - 2 - SIDES];
        ok = Boolean(m);
        if (m && sees(m, x, z, b.pack)) {
          const p = b.ship.flight.position; // (it has rolled on meanwhile, and another may have chosen it)
          if ((p.x - s.ax) * Math.sin(s.way) + (p.z - s.az) * Math.cos(s.way) >= 0 && !taken(b, x, z, 0, 0) && !shuts(b)) return true;
          ok = false;
        }
      }
    }
    if (!ok) { s.n++; s.step = 0; }
    return false;
  }
  /** What there is to shoot at from where it stands is looked for, one of them at a time. */
  function watches(b) {
    if (sim.time < b.looked) return;
    b.looked = sim.time + LOOKS;
    const p = b.ship.flight.position;
    if (sees(marks[b.on % marks.length], p.x, p.z, b.pack)) b.seen = sim.time; else b.on++;
  }
  /** It keeps to its lane, and looks for another place from here on. */
  function onLane(b) { b.leg = 'lane'; b.stuck = 0; b.spot.n = TRIES; b.spot.from = b.far; b.spot.again = sim.time + AGAIN; }

  function goes(b, dt) {
    const s = b.spot, pack = b.pack, p = b.ship.flight.position;
    if (b.leg === 'back') { // by the way it came; with that shut it plants itself again where it is
      if (b.stuck > STUCK) to(b, 'plants'); else if (straight(b, s.ax, s.az, -1, dt)) b.leg = 'round';
    } else if (b.leg === 'round') { // on its lane it turns as it did there, the other way, and only then rolls on
      rolls(b, 0, dt);
      if (turns(b, s.way, dt) < TURNED) onLane(b);
    } else if (b.leg === 'out') {
      if (b.stuck > STUCK) { b.leg = 'back'; b.stuck = 0; } else if (straight(b, s.x, s.z, 1, dt)) to(b, 'plants');
    } else if (b.leg === 'turns') { // to where it leaves its lane, and round
      if (b.stuck > STUCK) onLane(b);
      else if (!b.at) { if (follows(b, s.far, dt)) { if (hypot2(s.ax - p.x, s.az - p.z) < CLOSE) b.at = true; else onLane(b); } } else { rolls(b, 0, dt); if (turns(b, s.yaw, dt) < TURNED) b.leg = 'out'; }
    } else if (!b.bend && cameIn(b) && looks(b)) { b.leg = 'turns'; b.at = false; b.stuck = 0; b.far = Math.min(b.far, s.far); } else follows(b, Math.max(b.far, upTo(b)), dt);
  }
  function climbs(b, dt) {
    b.climbs = Math.max(0, b.climbs - dt);
    const f = b.ship.flight, p = f.position, k = 1 - b.climbs / SKYGUARD.climb, e = k * k * (3 - 2 * k), at = along(b.pack.lane, b.far, b.i), x = at.x, z = at.z;
    b.i = at.i; b.to.x = x; b.to.z = z; b.yaw = Math.atan2(-at.nz, at.nx);
    _a.copy(p);
    p.set(b.out.x + (x - b.out.x) * e, b.out.y + (high(x, z) + SKYGUARD.over - b.out.y) * e + 36 * e * (1 - e), b.out.z + (z - b.out.z) * e);
    f.velocity.copy(p).sub(_a).divideScalar(dt);
  }

  return {
    /** What `ship`, come for `counts` soldiers, has besides what any of its pack has (packs.js `climbs`), `ahead` along its `lane`, or a little farther. `ship.skyguard` is what the drawing reads: made here, and written in place from then on (`fires`: when the shot is due that its light gathers for, null for none; `heavy`: that is one for the ground). */
    of(ship, lane, ahead, i, from, counts) {
      const far = downAt(lane, ahead, i);
      ship.skyguard = { phase: 'goes', t: 0, aim: { yaw: 0, pitch: 0 }, fires: null, fired: -Infinity, heavy: false, stunned: false };
      const gun = ship.hull.solids[GUN];
      gun.turn = new Quaternion(); gun.inv = new Quaternion();
      return { skyguard: true, lain: { round: 0, pitch: 0, ahead: gun.center.z }, counts, age: 0, climbs: SKYGUARD.climb, far, i, phase: 'goes', t: 0, leg: 'lane', at: false, stuck: 0, bend: null, tried: 0, looked: 0, on: 0, seen: 0, spot: { n: 0, step: 0, from: far, again: 0, far, x: 0, z: 0, ax: 0, az: 0, yaw: 0, sides: 0 }, body: { x: from.x, z: from.z, fx: 0, fz: 1, nose: SKYGUARD.front, comes: true, half: SKYGUARD.half, front: SKYGUARD.front, stern: SKYGUARD.stern } };
    },
    step(b, dt) {
      const ship = b.ship, g = ship.skyguard, p = ship.flight.position, stunned = b.climbs === 0 && ship.stun > 0;
      if (stunned && !g.stunned) tells(b, 'stunned');
      g.stunned = stunned;
      if (b.climbs === 0) b.age += dt; // (since it came out of its pod)
      if (b.climbs > 0) { climbs(b, dt); g.aim.yaw = b.yaw; } else if (stunned) rolls(b, 0, dt);
      else {
        b.t += dt;
        if (b.phase === 'goes') goes(b, dt);
        else {
          rolls(b, 0, dt);
          if (b.phase === 'plants') { if (b.t >= SKYGUARD.plants) { to(b, 'stands'); b.seen = sim.time; } } else if (b.phase === 'stands') {
            watches(b);
            if (b.t >= SKYGUARD.least - SKYGUARD.plants && (packOff(b, p.x, p.z) > SKYGUARD.off || sim.time - b.seen > BLIND)) to(b, 'lifts');
          } else if (b.t >= SKYGUARD.lifts) { to(b, 'goes'); b.leg = 'back'; b.stuck = 0; }
        }
      }
      b.way = b.yaw;
      ship.flight.quaternion.setFromAxisAngle(UP, b.yaw);
      g.phase = b.phase; g.t = b.t;
      if (b.climbs === 0) guns.step(b, dt); // (skygun.js: it alone writes `aim`, `fires`, `fired` and `heavy` from here on)
      laysGun(ship, b.yaw, b.lain);
    },
    /** It is lost, and lies where it is with its gun on the ground before it: nobody passes under that now. */
    dies(b) { b.body.front = b.body.nose = SKYGUARD.fallen; tells(b, 'dies'); },
    /** How it stands, for the record of an attack fought above as well. */
    kept: ({ phase, t, age, far, yaw, leg, at, spot, on, ship }) => ({ phase, t, age, far, yaw, leg, turned: at, on, aim: { ...ship.skyguard.aim }, spot: { ...spot } }),
    /** `b` as `from` left it (nothing of it: it was still in its pod) `went` s ago; `stayed`: where it was, or null (it was not out yet); `alone`: as in `upTo` (its pack is not all back yet). On its lane it has gone on with its pack, from where it came down; off it, it is where it was. */
    again(b, { turned, aim, ...from }, went, stayed, alone) {
      const { ship, pack } = b, { flight: f, skyguard: g } = ship;
      if (from.phase) {
        Object.assign(b, from, { at: turned, t: from.t + went, age: from.age + went, spot: { ...from.spot, again: 0 }, seen: sim.time });
        Object.assign(g.aim, aim);
      } else b.age = went;
      if (b.leg === 'lane') b.far = Math.max(from.far ?? 0, Math.min((from.far ?? pack.lane.went[pack.start] + SKYGUARD.ahead) + SKYGUARD.speed * went, upTo(b, alone)));
      const { x, z, i, nx, nz } = along(pack.lane, b.far, 0);
      b.i = i;
      if (stayed && b.far - from.far < 1) f.position.set(stayed[0], stayed[1], stayed[2]);
      else {
        b.yaw = Math.atan2(-nz, nx);
        f.position.set(x, high(x, z) + SKYGUARD.over, z);
      }
      if (!from.phase) g.aim.yaw = b.yaw;
      b.way = b.yaw; g.phase = b.phase; g.t = b.t;
      f.quaternion.setFromAxisAngle(UP, b.yaw);
    },
  };
}
