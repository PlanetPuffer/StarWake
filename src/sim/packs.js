// The Bloom's soldiers on the ground of your base (the design of its attack on Cairn, section 6): each pack is one mind and one
// lane, and a loose clump of floating soldiers about its place on that. It comes on over open ground, shoots the section of
// wall in its way down, goes in, and goes for what its job is; whoever hurts it from within reach is turned on, and whoever
// flies too near. basepods.js sets them down; the lanes, the jobs and what there is to shoot at are basevehicles.js's.
import { Vector3 } from 'three';
import { offWall } from '../gen/baseplan.js';
import { shipGap } from './boss.js';
import { openAt } from './basevehicles.js';
import { BULWARK, LOST, RACKS_OF, createBulwarks, offBody, outOf } from './bulwark.js';
import { hypot2 } from './hypot.js';
import { TURN_ON } from './vehicles.js';

/** A soldier's shot, and how often one leaves it (s, drawn anew each time so that no two keep time); it reaches as far at the ground as at a ship. */
export const BELL_FIRE = Object.freeze({ damage: 2.6, every: [1.3, 1.9], reach: 110, shot: 170, spread: 1.1 });
export const BELL = Object.freeze({ speed: 9, over: 3.2, half: 3.4, apart: 6.4 }); // units a second; how high its middle hangs over the ground; half as wide as it is; how near two of them come
const CLUMP = { wide: 11, long: 14, fewest: 7.2 }; // units: how far off the pack's place one keeps, across the way and along it, and how far apart those places lie
const FILE = { from: 34, wide: 3 };       // …drawn in so far off the wall's line to so little across it, to go in by the gap
const STRUNG = 11, CATCH = 1.35;          // the pack waits once one is so far behind its place; and one that is comes on so much faster
const HALTS = [58, 74];                   // units short of a wall that stands: each pack its own, in between
const EASY = 0.5;                         // of its speed, with what it came for in reach
const LOOK = 0.5;                         // s between two looks for something to shoot
const STEADY = 0.34, YOURS = 0.75;        // the share of a pack that stays at its work when it is shot at; and how often you are gone for before another who flies
const EASES = 2.4, TURNS = 3.5;           // how fast one gathers way and turns (a second)
const COVER = { wide: 0.62, long: 0.8, back: 13 }; // …and behind a bulwark, to so much of it across and along, and so much farther back
const STUCK = { short: 8, after: 0.8, lasts: 2.5, on: 8 }; // one that has gone round a bulwark, and stood still for so long (s) so far from its place, a building in its way, goes by the lane for so long, so far on at a time: that is clear
const CLEAR = { open: 11.4, wall: 6, from: 30, near: 25 };  // units: how far off a bulwark's body, or its wreck, a soldier's middle keeps: a body's width between them; by the wall, where the way in is no wider than it is, less
const WALL_HALF = 5;                      // units: half the wall's thickness, with what stands out of it
const CLIMB = 1.1, LEAP = 7;              // s one takes from the open pod to its place, and how high it goes over the shell's lip on the way

const _from = new Vector3(), _to = new Vector3(), _dir = new Vector3(), _p = { x: 0, z: 0, i: 0, nx: 0, nz: 0 }, _o = { far: 0, nx: 0, nz: 0 }, _v = { x: 0, z: 0 };
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * The packs on `ground` (basevehicles.js baseGround), at most `most` soldiers at once. `soldier(x, y, z, yaw)`: one made; `arms`, `clear` as createVehicles takes them; `rng` their own stream. `own(n)`: the stream the `n`th draws its places on, if not that.
 * `emit` and `press` are for the bulwark that goes ahead of some (bulwark.js).
 */
export function createPacks({ sim, soldier, arms, clear, emit, press }, { ground, rng, own = null }) {
  const packs = [], list = [], wrecks = [], solid = [], { marks, closes, lane: laneOf } = ground;
  const garage = Boolean(ground.ways[0].garage), high = (x, z) => sim.terrain.surfaceAt(x, z);
  const whole = (pack) => pack.section?.alive ? pack.section : null;

  /** The place `far` along `lane` from its start, near its point `i`, into `_p`, and the way across it there. */
  function along(lane, far, i) {
    const { points, went } = lane, last = points.length - 2;
    while (i < last && went[i + 1] < far) i++;
    while (i > 0 && went[i] > far) i--;
    const a = points[i], b = points[i + 1], long = went[i + 1] - went[i] || 1, k = Math.min(1, Math.max(0, (far - went[i]) / long)), x = b.x - a.x, z = b.z - a.z, l = hypot2(x, z) || 1;
    return Object.assign(_p, { x: a.x + x * k, z: a.z + z * k, i, nx: -z / l, nz: x / l });
  }
  const bulwarks = createBulwarks({ sim, emit, press }, { ground, lane: along, whole });
  /** The bulwark that goes ahead of `pack`, while it does. */
  const leadOf = (pack) => pack.bells.find((b) => b.bulwark && b.ship.alive && !b.off) ?? null;

  /** Whether a soldier may hang at (x, z): off every building and gun, and off the wall but in the gap `pack` has made in it. */
  const free = (pack, x, z) => openAt(x, z, BELL.half, garage) && (offWall(x, z) > WALL_HALF + BELL.half || (!whole(pack) && hypot2(x - pack.gap.x, z - pack.gap.z) < 16));

  /** Places for `n` of a pack about its own, `[across, along]` each, uneven and none beside another, one of them near the middle: never a row, never a ring. */
  function clump(n, rng) {
    const out = [];
    for (let tries = 0, room = CLUMP.fewest; out.length < n; tries++) {
      const a = rng.range(0, 2 * Math.PI), r = out.length === 0 ? 0.3 * rng.next() : Math.sqrt(rng.next()), at = [CLUMP.wide * r * Math.cos(a), CLUMP.long * r * Math.sin(a)];
      if (tries % 40 === 39) room *= 0.9;
      if (out.every((o) => hypot2(o[0] - at[0], o[1] - at[1]) > room)) out.push(at);
    }
    return out;
  }

  /** The place of `b` as its pack stands, into `_p`: drawn in to the lane where something stands there. */
  function placeOf(pack, b) {
    const far = Math.min(pack.end, Math.max(0, pack.far + (pack.bears && !b.bulwark ? COVER.long * b.off[1] - COVER.back : b.off[1]))), p = along(pack.lane, far, b.i), { x, z, nx, nz } = p;
    b.i = p.i;
    const near = offWall(x, z), wide = near < FILE.from ? Math.min(1, (FILE.wide + (near / FILE.from) * CLUMP.wide) / CLUMP.wide) : pack.lead ? COVER.wide : 1;
    for (let k = wide; k > 0.05; k -= 0.25) {
      const px = x + nx * b.off[0] * k, pz = z + nz * b.off[0] * k;
      if (free(pack, px, pz)) return Object.assign(p, { x: px, z: pz });
    }
    return p;
  }

  /** How far pack `pack` may go on: short of a section that stands. */
  const upTo = (pack) => (whole(pack) ? Math.max(pack.far, pack.lane.went[pack.lane.breach] - pack.halt) : pack.end);

  function drive(pack, dt) {
    let behind = 0, busy = false, on = 0;
    const lead = (pack.lead = leadOf(pack));
    for (const b of pack.bells) {
      if (!b.ship.alive || b.climbs > 0 || b.bulwark) continue;
      on++;
      if (b.short > behind && !(b.short > STRUNG && byWreck(b.ship.flight.position))) behind = b.short; // (one held up at a wreck is not waited for: the others stand in its way till they go on)
      busy ||= Boolean(b.on && b.on.job);
    }
    if (!pack.all || behind > STRUNG || (on === 0 && !lead)) return;
    const go = Math.min(upTo(pack), pack.far + BELL.speed * (busy && !whole(pack) ? EASY : 1) * dt);
    pack.far = lead && lead.far < pack.end ? Math.max(pack.far, Math.min(go, lead.far - BULWARK.ahead + 1)) : go; // (in its cover, no faster than it goes)
    if (pack.far >= pack.end) pack.there = true;
  }

  /** How far a soldier at `p` keeps from a bulwark, standing or lost. */
  const clearAt = (p) => (offWall(p.x, p.z) < CLEAR.from ? CLEAR.wall : CLEAR.open);
  /** Where bulwark `o` stands or lies: one coming out of its pod, where it comes down. */
  const bodyOf = (o) => (o.climbs > 0 && o.ship.alive ? o.to : o.ship.flight.position);
  /** Whether what is left of a bulwark lies near `p`. */
  const byWreck = (p) => wrecks.some((o) => offBody(o.ship.flight.position, o.yaw, p.x, p.z, _o).far < CLEAR.near);
  /** Soldier `b`, at `p`, for (x, z) at `v` ({ x, z }): off every bulwark's body, and round by the side it began on, till it is stuck there. */
  function rounds(b, p, x, z, v) {
    const clear = clearAt(p);
    for (const o of solid) {
      const at = bodyOf(o), { far, nx, nz } = offBody(at, o.yaw, p.x, p.z, _o);
      if (far >= clear) continue;
      b.strayed = true;
      const into = -(v.x * nx + v.z * nz), k = Math.min(1, (clear - far) / 2);
      if (b.round !== o) [b.round, b.side] = [o, (x - p.x) * (at.z - p.z) - (z - p.z) * (at.x - p.x) > 0 ? -1 : 1]; // (by whichever side of its way that lies less on)
      if (into > 0) { v.x += k * into * (nx + b.side * nz); v.z += k * into * (nz - b.side * nx); }
      v.x += 4 * (clear - far) * nx;
      v.z += 4 * (clear - far) * nz;
    }
  }
  /** Its place at `q`, off every bulwark's body. */
  function beside(q) {
    const clear = clearAt(q);
    for (const o of solid) { const { far, nx, nz } = offBody(bodyOf(o), o.yaw, q.x, q.z, _o); if (far < clear) { q.x += (clear - far) * nx; q.z += (clear - far) * nz; } }
    return q;
  }

  /** The nearest place on the lane of `pack` to `p`, and a little on from there, no farther than the pack is, into `_p`. */
  function onLane({ lane, far: most }, p) {
    const { points, went } = lane;
    let least = Infinity, on = 0, at = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i], dx = points[i + 1].x - a.x, dz = points[i + 1].z - a.z, k = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))), x = a.x + dx * k, z = a.z + dz * k, far = hypot2(x - p.x, z - p.z);
      if (far < least) [least, on, at] = [far, went[i] + k * (went[i + 1] - went[i]), i];
    }
    return along(lane, Math.min(most, on + STUCK.on), at);
  }

  function move(pack, b, dt) {
    const { ship } = b, { flight: f } = ship, p = f.position;
    if (b.climbs > 0) { // out over the shell's lip, up and down again
      b.climbs = Math.max(0, b.climbs - dt);
      const k = 1 - b.climbs / CLIMB, e = k * k * (3 - 2 * k), { x, z } = beside(placeOf(pack, b));
      Object.assign(b.to, { x, z }); // (they make room for it)
      const was = _from.copy(p);
      p.set(b.out.x + (x - b.out.x) * e, 0, b.out.z + (z - b.out.z) * e);
      p.y = b.out.y + (high(x, z) + BELL.over - b.out.y) * e + LEAP * 4 * k * (1 - k);
      f.velocity.copy(p).sub(was).divideScalar(dt);
      b.way = Math.atan2(b.out.x - x, b.out.z - z);
      return;
    }
    const held = ship.stun > 0, at = beside(placeOf(pack, b));
    b.short = hypot2(at.x - p.x, at.z - p.z);
    b.back = Math.max(0, b.back - dt);
    b.stood = b.strayed && b.short > STUCK.short && b.back === 0 && !held && hypot2(f.velocity.x, f.velocity.z) < 1 ? b.stood + dt : 0;
    if (b.stood > STUCK.after) [b.back, b.side] = [STUCK.lasts, -b.side];
    const { x, z } = b.back > 0 ? beside(onLane(pack, p)) : at;
    let vx = x - p.x, vz = z - p.z;
    const most = held ? 0 : BELL.speed * (b.short > 4 ? CATCH : 1), k = b.short > 0.01 ? Math.min(most, b.short * 1.6) / b.short : 0;
    vx *= k; vz *= k;
    for (const o of list) { // none leans on another, nor stands where one is coming down
      if (o === b || o.bulwark || !o.ship.alive || held) continue;
      const q = o.climbs > 0 ? o.to : o.ship.flight.position, dx = p.x - q.x, dz = p.z - q.z, far = hypot2(dx, dz), apart = BELL.apart * 0.5 * (b.room + o.room);
      if (far < apart && far > 1e-3) { const push = (20 * (apart - far)) / apart / far; vx += dx * push; vz += dz * push; }
    }
    if (!held) { _v.x = vx; _v.z = vz; rounds(b, p, x, z, _v); vx = _v.x; vz = _v.z; }
    const e = 1 - Math.exp(-EASES * dt);
    f.velocity.x += (vx - f.velocity.x) * e;
    f.velocity.z += (vz - f.velocity.z) * e;
    const nx = p.x + f.velocity.x * dt, nz = p.z + f.velocity.z * dt;
    if (free(pack, nx, nz) || !free(pack, p.x, p.z)) { p.x = nx; p.z = nz; } else if (free(pack, nx, p.z)) { p.x = nx; f.velocity.z = 0; } else if (free(pack, p.x, nz)) { p.z = nz; f.velocity.x = 0; } else f.velocity.x = f.velocity.z = 0;
    const y = high(p.x, p.z) + BELL.over;
    f.velocity.y = (y - p.y) * 4;
    p.y += (y - p.y) * Math.min(1, 6 * dt);
    if (hypot2(f.velocity.x, f.velocity.z) > 1.5) b.way += wrap(Math.atan2(-f.velocity.x, -f.velocity.z) - b.way) * Math.min(1, TURNS * dt);
  }

  // ---------- whom they shoot ----------

  const within = (e, at) => e.alive && !e.unseen && !(e.arrival > 0) && shipGap(e, at, 1) <= BELL_FIRE.reach;
  /** Who hit `b`: you, one of yours, or a gun of the base's. */
  const whoHit = (id) => (id === sim.player.id ? sim.player : sim.wing.find((w) => w.id === id) ?? marks.find((m) => m.e.id === id)?.e ?? null);
  function struck(pack, b) {
    const by = b.ship.ai.hitBy;
    b.ship.ai.hitBy = -1;
    const e = by >= 0 ? whoHit(by) : null;
    if (e) [pack.foe, pack.until] = [e, sim.time + TURN_ON];
  }
  /** Whoever flies within its reach: you three times in four, else the nearest other. */
  function flier(at) {
    const p = sim.player, you = within(p, at);
    let other = null, least = Infinity;
    for (const w of sim.wing) if (w.side === p.side && within(w, at)) { const d = w.flight.position.distanceToSquared(at); if (d < least) [other, least] = [w, d]; }
    return you && (!other || rng.chance(YOURS)) ? p : other;
  }
  /** What of its pack's job `b` may shoot from where it is: the nearest of the first kind that has any. */
  function work(pack, at) {
    for (const kind of pack.there ? ground.atGoal : pack.job) {
      let best = null, least = BELL_FIRE.reach;
      for (const m of marks) {
        if (m.kind !== kind || !m.e.alive) continue;
        const d = shipGap(m.e, at, 1);
        if (d <= least && clear(at, aimAt(m.e, at, _to), m.e)) [best, least] = [m.e, d];
      }
      if (best) return best;
    }
    return null;
  }
  /** Where on `e` a shot from `at` is laid: its middle, or as high as it stands of what is tall. */
  const aimAt = (e, at, out) => { out.copy(e.flight.position); if (e.stand) out.y = Math.min(out.y, Math.max(at.y + 3, high(out.x, out.z) + 6)); return out; };

  function look(pack, b) {
    const at = _from.copy(b.ship.flight.position), foe = sim.time < pack.until && !b.steady ? pack.foe : null, wall = whole(pack);
    if (foe && within(foe, at) && clear(at, aimAt(foe, at, _to), foe)) return { e: foe, job: false };
    if (wall && shipGap(wall, at, 1) <= BELL_FIRE.reach) return { e: wall, job: true };
    const job = work(pack, at);
    if (job) return { e: job, job: true };
    const up = flier(at);
    return up && clear(at, up.flight.position, up) ? { e: up, job: false } : null;
  }

  function fight(pack, b, dt) {
    const { ship } = b, p = ship.flight.position;
    struck(pack, b);
    b.kick = Math.max(0, b.kick - 3.2 * dt);
    if (ship.stun > 0 || b.climbs > 0) return;
    b.wait -= dt;
    b.look -= dt;
    if (b.look <= 0) {
      b.look += LOOK;
      b.on = look(pack, b);
    }
    const on = b.on?.e;
    let want = b.way;
    if (on?.alive) {
      aimAt(on, p, _to);
      want = Math.atan2(p.x - _to.x, p.z - _to.z);
      b.nod += (Math.atan2(_to.y - p.y, hypot2(_to.x - p.x, _to.z - p.z)) - b.nod) * Math.min(1, 5 * dt);
    } else b.nod += (0 - b.nod) * Math.min(1, 3 * dt);
    const off = wrap(want - b.yaw);
    b.yaw += Math.sign(off) * Math.min(Math.abs(off), TURNS * dt);
    b.charge = on && b.wait < 0.35 ? 1 - Math.max(0, b.wait) / 0.35 : 0;
    if (!on?.alive || b.wait > 0 || Math.abs(off) > 0.12 || !within(on, p)) return;
    _from.set(p.x - Math.sin(b.yaw) * MUZZLE.ahead, p.y + MUZZLE.up, p.z - Math.cos(b.yaw) * MUZZLE.ahead);
    if (on.stand || on.grounded) aimAt(on, p, _to).sub(_from).normalize();
    else arms.lead(_from, on, BELL_FIRE, _to);
    arms.light(ship, _from, _dir.copy(_to), BELL_FIRE, 'spit');
    b.wait = rng.range(...BELL_FIRE.every);
    b.kick = 1;
    ship.ai.shots++;
    b.fired = sim.time;
  }

  return {
    /** Every pack that has come out, in turn: its `bells`, `{ ship, yaw (its top's), nod, way (the way it goes), kick, charge }` each. */
    packs,
    /** The soldiers that live, as the HUD, the satellite and the fight count what drives: `{ ship, counts, pack }`. */
    list,
    /** How many soldiers they are, a bulwark as those it came for. */
    strong: () => list.reduce((n, b) => n + b.counts, 0),
    /** A pack of `n` begins at `spot`, the `k`th of them, on the way it stands beside; `bears`: with a bulwark among them. */
    begin(k, w, spot, each, bears = false) {
      const n = outOf(each, bears).length, draw = own?.(k) ?? rng, lane = measured(laneOf(w, 'tank', k % 2)), { points, breach, went } = lane;
      let i = 0;
      points.forEach((p, j) => { if (j < breach && hypot2(p.x - spot.x, p.z - spot.z) < hypot2(points[i].x - spot.x, points[i].z - spot.z)) i = j; });
      const pack = { n: k, lane, gap: points[breach], section: closes(lane.way), job: ground.jobOf('tank', k), far: went[i], start: i, lead: null, end: went.at(-1), halt: draw.range(...HALTS), places: clump(n, draw), bells: [], bears, all: false, there: false, foe: null, until: -Infinity };
      if (bears) { const { x, z } = along(lane, pack.far + BULWARK.ahead, i); pack.leads = { x, z }; } // (where it comes down, out of the pod)
      packs.push(pack);
      return pack;
    },
    /** The next soldier of `pack`, its `i`th, climbs out of the shell that stands at `from`; `last`: no more will. */
    climbs(pack, from, last = false, i = pack.bells.length) {
      const bulwark = pack.bears && i === 0, off = bulwark ? [0, BULWARK.ahead] : pack.places[i], yaw = rng.range(-Math.PI, Math.PI), ship = soldier(from.x, from.y, from.z, yaw, bulwark ? 'bulwark' : 'bell');
      const b = { ship, counts: 1, pack, off, i0: i, i: 0, short: 0, climbs: CLIMB, out: from.clone(), to: { x: from.x, z: from.z }, yaw, nod: 0, way: yaw, kick: 0, charge: 0, room: rng.range(0.9, 1.35), wait: rng.range(0.4, 2.2), look: rng.range(0, LOOK), on: null, fired: -Infinity, round: null, side: 1, strayed: false, stood: 0, back: 0, steady: rng.chance(STEADY), ...(bulwark && bulwarks.of(pack.far + BULWARK.ahead, pack.start, from)) };
      ship.ai.hitBy = -1;
      ship.ai.shots = 0;
      pack.bells.push(b);
      list.push(b);
      if (last) pack.all = true;
      return b;
    },
    /** `pack`, `each` in its pod, for the record of an attack fought above as well (podsboth.js), and its soldiers, `inside` more of them still in the shell; `now`: the sim's time. */
    kept(pack, each, inside, now, share) {
      const bells = pack.bells.flatMap((b) => (b.ship.alive ? [{ i: b.i0, hull: b.ship.dmg.hull / b.ship.dmg.hullMax, at: b.climbs > 0 ? null : b.ship.flight.position.toArray(), stands: b.ship.atTower === undefined ? null : now - Math.max(b.ship.atTower, b.ship.spottedAt ?? -Infinity), counts: share * b.counts, ...(b.bulwark && { bulwark: { full: b.full, yaw: b.yaw, ahead: b.far - pack.far } }) }] : []));
      if (inside > 0) for (const { counts, ...v } of outOf(each, pack.bears).slice(pack.bells.length)) bells.push({ ...v, hull: 1, at: null, stands: null, counts: share * counts });
      return { pack: { far: pack.far, halt: pack.halt, places: pack.places, there: pack.there }, squad: bells };
    },
    /** The `n`th pack, on way `w` from `spot`, as it was left (`from`, or null: it has come out whole since, `each` of them) `went` s ago (`share`: as in `kept`): it has gone on as far as it would have; `now`: the sim's time. */
    again(n, w, spot, each, { pack: from, squad, went, bears }, now, share) {
      const pack = this.begin(n, w, spot, each, bears), all = squad ?? outOf(each, bears).map((v) => ({ ...v, hull: 1, at: null, stands: null })), led = all.some((v) => v.bulwark);
      Object.assign(pack, from, { all: true });
      pack.far = Math.min(upTo(pack), pack.far + (led ? BULWARK.speed : BELL.speed) * went);
      pack.there = pack.far >= pack.end;
      for (const { i, hull, at, stands, bulwark, counts } of all) {
        const [ax, az] = bulwark ? [0, Math.min(bulwark.ahead ?? BULWARK.ahead, bulwarks.end(pack) - pack.far)] : pack.places[i], p = beside(placeOf(pack, { off: [ax, az], i: 0 })), stayed = at && went === 0, x = stayed ? at[0] : p.x, z = stayed ? at[2] : p.z, y = high(x, z) + (bulwark ? BULWARK.over : BELL.over), b = this.climbs(pack, new Vector3(x, y, z), true, i);
        b.climbs = 0;
        if (bulwark) solid.push(b);
        if (bulwark) Object.assign(b, { counts: squad ? Math.round(counts / share) : counts, yaw: bulwark.yaw ?? Math.atan2(pack.lane.points[p.i].x - pack.lane.points[p.i + 1].x, pack.lane.points[p.i].z - pack.lane.points[p.i + 1].z), full: Math.min(1, (bulwark.full ?? 1) + went / RACKS_OF.fills), far: pack.far + az, i: p.i });
        b.ship.dmg.hull = b.ship.dmg.hullMax * hull;
        if (stands !== null) b.ship.atTower = now - stands - went;
      }
      return pack;
    },
    /** No more of `pack` will come out. */
    ends(pack) { pack.all = true; },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) if (!list[i].ship.alive) { const [b] = list.splice(i, 1); if (b.bulwark) { b.lost = sim.time; wrecks.push(b); } }
      while (wrecks.length && sim.time - wrecks[0].lost > LOST.lies + LOST.sinks) wrecks.shift();
      solid.length = 0; // (the bulwarks there are to go round)
      for (const b of list) if (b.bulwark) solid.push(b);
      for (const b of wrecks) solid.push(b);
      for (const pack of packs) {
        drive(pack, dt);
        for (const b of pack.bells) {
          if (!b.ship.alive) continue;
          if (b.bulwark) { struck(pack, b); bulwarks.step(pack, b, dt); } else { move(pack, b, dt); fight(pack, b, dt); }
          if (pack.there && b.climbs === 0) ground.reached(b.ship);
        }
      }
    },
  };
}

/** Where its shot leaves it: so far ahead of its middle, and so high over that. */
export const MUZZLE = Object.freeze({ ahead: 3.47, up: 1.02 });

const lanes = new WeakMap();
/** `lane` (basevehicles.js laneFor) with how far each of its points lies along it. */
function measured(lane) {
  if (!lanes.has(lane)) {
    const went = [0];
    for (let i = 1; i < lane.points.length; i++) went.push(went[i - 1] + hypot2(lane.points[i].x - lane.points[i - 1].x, lane.points[i].z - lane.points[i - 1].z));
    lanes.set(lane, { ...lane, went });
  }
  return lanes.get(lane);
}
