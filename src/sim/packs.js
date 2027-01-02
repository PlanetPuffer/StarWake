// The Bloom's soldiers on the ground of your base (the design of its attack on Cairn, section 6): each pack is one mind and one
// lane, and a loose clump of floating soldiers about its place on that. It comes on over open ground, shoots the section of
// wall in its way down, goes in, and goes for what its job is; whoever hurts it from within reach is turned on, and whoever
// flies too near. basepods.js sets them down; the lanes, the jobs and what there is to shoot at are basevehicles.js's.
import { Vector3 } from 'three';
import { SPOTS, offWall } from '../gen/baseplan.js';
import { shipGap } from './boss.js';
import { openAt } from './basevehicles.js';
import { DIGGER, createDiggers } from './digger.js';
import { BULWARK, LOST, RACKS_OF, VOLLEY, createBulwarks, outOf } from './bulwark.js';
import { footOf } from './groundcrew.js';
import { hypot2 } from './hypot.js';
import { CLEAR, clearAt, createWays, noWay, onto } from './packway.js';
import { SKYGUARD, createSkyguards } from './skyguard.js';
import { laidOn } from './skygun.js';
import { TURN_ON } from './vehicles.js';

/** A soldier's shot, and how often one leaves it (s, drawn anew each time so that no two keep time); it reaches as far at the ground as at a ship. */
export const BELL_FIRE = Object.freeze({ damage: 2.6, every: [1.3, 1.9], reach: 110, shot: 170, spread: 1.1 });
export const BELL = Object.freeze({ speed: 9, over: 3.2, half: 3.4, apart: 6.4 }); // units a second; how high its middle hangs over the ground; half as wide as it is; how near two of them come
const CLUMP = { wide: 11, long: 14, fewest: 7.2 }; // units: how far off the pack's place one keeps, across the way and along it, and how far apart those places lie
const FILE = { from: 34, wide: 3 };       // …drawn in so far off the wall's line to so little across it, to go in by the gap
const STRUNG = 11, CATCH = 1.35;          // the pack waits once one is so far behind its place; and one that is comes on so much faster
const NEARER = 5, WAITS = 2, KEPT = 8;    // units, s: it waits for one only while that has come so much nearer, by the way it has to go, within so long, and for all of them no longer than so: then it goes on, and they come after
const HALTS = [58, 74];                   // units short of a wall that stands: each pack its own, in between
const EASY = 0.5;                         // of its speed, with what it came for in reach
const LOOK = 0.5;                         // s between two looks for something to shoot
const STEADY = 0.34, YOURS = 0.75;        // the share of a pack that stays at its work when it is shot at; and how often you are gone for before another who flies
const EASES = 2.4, TURNS = 3.5;           // how fast one gathers way and turns (a second)
const COVER = { wide: 0.62, long: 0.8, back: 13 }; // …and behind a bulwark, to so much of it across and along, and so much farther back
const ASIDE = [0.8, -0.8, 1.6, -1.6].map((a) => [Math.cos(a), Math.sin(a)]);
const WALL_HALF = 5;                      // units: half the wall's thickness, with what stands out of it
const OFF = 7;                            // units a second: so fast at most it draws away from a bulwark's body it is too near
const SHIFTS = 14;                        // units a second: so fast at most the place one comes down at goes aside from a bulwark
const CLIMB = 1.1, LEAP = 7;              // s one takes from the open pod to its place, and how high it goes over the shell's lip on the way

const _from = new Vector3(), _to = new Vector3(), _dir = new Vector3(), _p = { x: 0, z: 0, i: 0, nx: 0, nz: 0 }, _o = { far: 0, near: 0, nx: 0, nz: 0, ox: 0, oz: 0 }, _v = { x: 0, z: 0 }, _q = { x: 0, z: 0 };
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * The packs on `ground` (basevehicles.js baseGround), at most `most` soldiers at once. `soldier(x, y, z, yaw)`: one made; `arms`, `clear` as createVehicles takes them; `rng` their own stream. `own(n)`: the stream the `n`th draws its places on, if not that.
 * `emit` and `darts` are for the bulwark that goes ahead of some (bulwark.js), and the digger that goes under the wall for others (digger.js).
 */
export function createPacks({ sim, soldier, arms, clear, emit, darts }, { ground, rng, own = null }) {
  const packs = [], list = [], wrecks = [], solid = [], { marks, closes, lane: laneOf } = ground;
  const garage = Boolean(ground.ways[0].garage), high = (x, z) => sim.terrain.surfaceAt(x, z);
  const whole = (pack) => pack.section?.alive ? pack.section : null;
  /** What drives for the base, each a body as broad as it is long that makes way for others (`yields`): where it stands, and where it is going to. `cars`: those there are to go round now; on its own spot one is not, nobody comes there. */
  const crew = marks.filter(({ e }) => e.ai?.drive).map(({ e, at }) => {
    const r = footOf(e), body = () => ({ x: 0, z: 0, fx: 0, fz: -1, half: r, front: r, stern: r, nose: r, goes: 0, turn: 0, comes: false });
    return { spot: SPOTS.find((o) => o.id === at), stands: { ship: e, climbs: 0, to: null, yaw: 0, yields: true, body: body() }, comes: { ship: e, climbs: 1, to: { x: 0, z: 0 }, yaw: 0, yields: true, body: body() } };
  });
  const cars = [];
  function carsNow() {
    cars.length = 0;
    for (let i = 0; i < crew.length; i++) {
      const { spot, stands, comes } = crew[i], { way } = stands.ship.ai.drive, p = stands.ship.flight.position, to = way.at(-1);
      if (!stands.ship.alive) continue;
      if (!spot || to || hypot2(p.x - spot.x, p.z - spot.z) > 1) cars.push(stands);
      if (to) { comes.to.x = to.x; comes.to.z = to.z; cars.push(comes); }
    }
  }

  /** The place `far` along `lane` from its start, near its point `i`, into `_p`, and the way across it there. */
  function along(lane, far, i) {
    const points = lane.points, went = lane.went, last = points.length - 2;
    while (i < last && went[i + 1] < far) i++;
    while (i > 0 && went[i] > far) i--;
    const a = points[i], b = points[i + 1], k = Math.min(1, Math.max(0, (far - went[i]) / (went[i + 1] - went[i] || 1))), x = b.x - a.x, z = b.z - a.z, l = hypot2(x, z) || 1;
    _p.x = a.x + x * k; _p.z = a.z + z * k; _p.i = i; _p.nx = -z / l; _p.nz = x / l;
    return _p;
  }
  /** How far along its lane, to which its bulwark keeps, `pack` is by its way, which may go round things. */
  const laidOf = (pack) => onto(pack.way.went, pack.way.laid, pack.far);
  /** How far along its way `pack` halts, before a section that stands. */
  const haltsAt = ({ way, lane, halt }) => onto(way.laid, way.went, lane.went[lane.breach]) - halt;
  const ways = createWays({ garage, solid, half: BELL.half, wall: WALL_HALF + BELL.half, free: (pack, x, z) => free(pack, x, z), whole });
  const bulwarks = createBulwarks({ sim, emit, darts }, { ground, cars, lane: along, laidOf, haltsAt, whole });
  const diggers = createDiggers({ sim, emit, hits: darts?.hits }, { ground, list, wrecks, cars, lane: along, whole, ways, rng: rng.fork('diggers') });
  const skyguards = createSkyguards({ sim, emit, clear, arms }, { ground, packs, list, solid, lane: along, laidOf, whole });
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

  /** The place of `b` as its pack stands, into `_p`: drawn in to the lane where something stands there, or a bulwark the pack's way goes round. */
  function placeOf(pack, b) {
    const far = Math.min(pack.end, Math.max(0, pack.far + aheadOf(pack, b))), p = along(pack.way, far, b.i), { x, z, nx, nz } = p;
    b.i = p.i;
    const near = offWall(x, z), wide = near < FILE.from ? Math.min(1, (FILE.wide + (near / FILE.from) * CLUMP.wide) / CLUMP.wide) : pack.lead ? COVER.wide : 1;
    const most = ways.wants(x, z);
    for (let k = wide; k > 0.05; k -= 0.25) {
      const px = x + nx * b.off[0] * k, pz = z + nz * b.off[0] * k;
      if (free(pack, px, pz) && ways.wants(px, pz) <= most) return Object.assign(p, { x: px, z: pz });
    }
    return p;
  }

  /** How far pack `pack` may go on, along its way: short of a section that stands. */
  const upTo = (pack) => (whole(pack) ? Math.max(pack.far, haltsAt(pack)) : pack.end);

  /** `pack` goes round what stands across its way, or lies there; and round where a bulwark is going to stand, once that is settled. */
  function skirts(pack) {
    pack.looks = sim.time + LOOK;
    if (whole(pack)) return;
    const stands = [...wrecks, ...cars, ...list.filter((b) => b.bulwark && b.climbs === 0).map((b) => bulwarks.standOf(b)).filter(Boolean)];
    const front = pack.bells.reduce((most, b) => (b.bulwark || b.digger || b.skyguard || !b.ship.alive ? most : Math.max(most, aheadOf(pack, b))), 0);
    const way = stands.length > 0 ? ways.skirts(pack, pack.way, pack.far, front, (far) => along(pack.way, far, 0), stands) : null;
    if (way) {
      pack.way = way;
      pack.end = way.went.at(-1);
      for (const b of pack.bells) if (!b.bulwark) b.i = 0;
    }
    pack.past.clear();
    for (const s of stands.filter((o) => o.of)) { // (one that is still to walk there: those before it go aside to that side)
      let least = 60;
      for (let far = pack.far; far <= pack.end; far += 4) { const { x, z } = along(pack.way, far, 0), d = hypot2(x - s.body.x, z - s.body.z); if (d < least) { least = d; pack.past.set(s.of, ways.across(s, x, z)); } }
    }
  }

  function drive(pack, dt) {
    let behind = 0, busy = false, on = 0;
    const lead = (pack.lead = leadOf(pack));
    for (const b of pack.bells) {
      if (!b.ship.alive || b.climbs > 0 || b.bulwark || b.digger || b.skyguard) continue;
      on++;
      if (b.stands < WAITS) behind = Math.max(behind, b.short);
      busy ||= Boolean(b.on && b.on.job);
    }
    pack.kept = pack.all && behind > STRUNG ? pack.kept + dt : 0;
    if (!pack.all || (pack.kept > 0 && pack.kept < KEPT) || (on === 0 && !lead)) return;
    if (sim.time >= pack.looks) skirts(pack);
    const go = Math.min(upTo(pack), pack.far + BELL.speed * (busy && !whole(pack) ? EASY : 1) * dt);
    pack.far = lead && lead.far < bulwarks.end(pack) ? Math.max(pack.far, Math.min(go, onto(pack.way.laid, pack.way.went, lead.far - BULWARK.ahead + 1))) : go; // (in its cover, no faster than it goes)
    if (pack.far >= pack.end) pack.there = true;
  }

  /** Whether what is left of bulwark `b` lies in the open, with room to go by on either side of it. */
  function inOpen({ pack, yaw, ship, body }) {
    const { x, z } = ship.flight.position, fx = -Math.sin(yaw), fz = -Math.cos(yaw), c = body.half + CLEAR.open;
    return [1, -1].every((side) => [-body.stern - CLEAR.open, -body.stern, 0, body.front + CLEAR.open].every((a) => free(pack, x + a * fx - side * c * fz, z + a * fz + side * c * fx)));
  }
  /** Soldier `b`, at `p`, going at `v` ({ x, z }): never into a bulwark's body, and off it, as far as the way it goes has room. */
  function keepsOff(b, p, v) {
    for (let i = 0; i < solid.length; i++) {
      const o = solid[i];
      if (ways.wide(o, p.x, p.z)) continue;
      const clear = Math.min(clearAt(p.x, p.z), Math.max(CLEAR.last, b.path.room));
      const { far, near, nx, nz, ox, oz } = ways.offOne(o, p.x, p.z, _o, v.x, v.z);
      if (far >= clear) continue;
      const turn = o.body.turn * ((p.x - o.body.x) * nz - (p.z - o.body.z) * nx); // (its side comes round at him so fast)
      const into = Math.max(0, turn - v.x * nx - v.z * nz) * Math.min(1, (clear - far) / 2) + Math.min(OFF, 4 * (clear - far));
      v.x += into * nx;
      v.z += into * nz;
      const on = Math.max(0, -v.x * ox - v.z * oz) * Math.max(0, Math.min(1, (CLEAR.last + 2 - near) / 2)) + 12 * Math.max(0, CLEAR.last - near); // (straight off where it is: to the side of one that walks at him it is no farther, however hard he is pushed; the nearer the harder, whatever pushes it in)
      v.x += on * ox;
      v.z += on * oz;
    }
  }
  /** How `b`, `left` to go to its place, comes on: how long since it was last any nearer (`stands`), while it is far behind. One that is stunned is waited for. */
  function comesOn(b, left, held, dt) {
    if (b.short <= STRUNG) { b.least = Infinity; b.stands = 0; b.longer = false; return; }
    if (left < b.least - NEARER || (left > b.least + 1 && !b.longer)) { b.longer ||= left > b.least; b.least = left; b.stands = 0; } else if (!held) b.stands += dt; // (once it may turn out farther than it looked)
  }

  /** One at `p` that a wall or a building stops goes aside along that, at `v`; whether it could. */
  function slides(pack, p, v, dt) {
    for (const [c, s] of ASIDE) {
      const x = c * v.x - s * v.z, z = s * v.x + c * v.z;
      if (free(pack, p.x + x * dt, p.z + z * dt)) { v.x = x; v.z = z; p.x += x * dt; p.z += z * dt; return true; }
    }
    return false;
  }

  function move(pack, b, dt) {
    const { ship } = b, { flight: f } = ship, p = f.position;
    if (b.climbs > 0) { // out over the shell's lip, up and down again
      b.climbs = Math.max(0, b.climbs - dt);
      const k = 1 - b.climbs / CLIMB, e = k * k * (3 - 2 * k), at = ways.beside(pack, placeOf(pack, b), b.to), far = b.down ? hypot2(at.x - b.to.x, at.z - b.to.z) : 0, on = far > SHIFTS * dt && solid.length > 0 ? (SHIFTS * dt) / far : 1;
      b.down = true;
      const x = (b.to.x += (at.x - b.to.x) * on), z = (b.to.z += (at.z - b.to.z) * on); // (they make room for it there; a bulwark that comes by moves that no faster than this)
      const was = _from.copy(p);
      p.set(b.out.x + (x - b.out.x) * e, 0, b.out.z + (z - b.out.z) * e);
      p.y = b.out.y + (high(x, z) + BELL.over - b.out.y) * e + LEAP * 4 * k * (1 - k);
      f.velocity.copy(p).sub(was).divideScalar(dt);
      b.way = Math.atan2(b.out.x - x, b.out.z - z);
      return;
    }
    const held = ship.stun > 0, at = ways.beside(pack, placeOf(pack, b), p);
    b.short = hypot2(at.x - p.x, at.z - p.z);
    const left = ways.next(pack, b.path, p, at, sim.time, _q), { x, z } = _q;
    comesOn(b, left, held, dt);
    let vx = x - p.x, vz = z - p.z;
    const most = held ? 0 : BELL.speed * (b.short > 4 ? CATCH : 1), far = hypot2(vx, vz), k = far > 0.01 ? Math.min(most, left * 1.6) / far : 0;
    vx *= k; vz *= k;
    for (const o of list) { // none leans on another, nor stands where one is coming down
      if (o === b || o.bulwark || o.skyguard || o.ship.under || !o.ship.alive || held) continue;
      const q = o.climbs > 0 ? o.to : o.ship.flight.position, dx = p.x - q.x, dz = p.z - q.z, far = hypot2(dx, dz), apart = BELL.apart * 0.5 * (b.room + o.room);
      if (far < apart && far > 1e-3) { const push = (20 * (apart - far)) / apart / far; vx += dx * push; vz += dz * push; }
    }
    _v.x = vx; _v.z = vz;
    keepsOff(b, p, _v); // (one that is stunned is shoved aside too)
    vx = _v.x; vz = _v.z;
    const e = 1 - Math.exp(-EASES * dt);
    f.velocity.x += (vx - f.velocity.x) * e;
    f.velocity.z += (vz - f.velocity.z) * e;
    const nx = p.x + f.velocity.x * dt, nz = p.z + f.velocity.z * dt;
    if (free(pack, nx, nz) || !free(pack, p.x, p.z)) { p.x = nx; p.z = nz; } else if (free(pack, nx, p.z)) { p.x = nx; f.velocity.z = 0; } else if (free(pack, p.x, nz)) { p.z = nz; f.velocity.x = 0; } else if (!slides(pack, p, f.velocity, dt)) f.velocity.x = f.velocity.z = 0;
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
        if (m.kind !== kind || !m.e.alive || m.e.hidden) continue;
        const d = shipGap(m.e, at, 1);
        if (d <= least && clear(at, aimAt(m.e, at, _to), m.e)) [best, least] = [m.e, d];
      }
      if (best) return best;
    }
    return null;
  }
  const aimAt = (e, at, out) => laidOn(sim.terrain, e, at.y + 3, out);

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
    scars: diggers.scars, // (digger.js)
    list,
    /** How many soldiers they are, a bulwark as those it came for. */
    strong: () => list.reduce((n, b) => n + b.counts, 0),
    /** A pack of `n` begins at `spot`, the `k`th of them, on the way it stands beside; `bears`: with a bulwark in the place of so many of them; `digs`: with a digger; `guards`: with a sky guard. */
    begin(k, w, spot, each, { bears = 0, digs = 0, guards = 0 } = {}) {
      const n = outOf(each, bears, digs, guards).length, draw = own?.(k) ?? rng, lane = measured(laneOf(w, 'pack', k % 2)), { points, breach, went } = lane;
      let i = 0;
      points.forEach((p, j) => { if (j < breach && hypot2(p.x - spot.x, p.z - spot.z) < hypot2(points[i].x - spot.x, points[i].z - spot.z)) i = j; });
      const pack = { n: k, lane, way: lane, past: new Map(), looks: 0, gap: points[breach], section: closes(lane.way), job: ground.jobOf('tank', k), far: went[i], start: i, lead: null, end: went.at(-1), halt: Math.max(bears ? VOLLEY.before + BULWARK.ahead - 1 : 0, draw.range(...HALTS)), places: clump(n, draw), bells: [], bears, digs, guards, kept: 0, all: false, there: false, foe: null, until: -Infinity };
      if (bears) { const { x, z } = along(lane, pack.far + BULWARK.ahead, i); pack.leads = { x, z }; } // (where it comes down, out of the pod)
      packs.push(pack);
      return pack;
    },
    /** The next soldier of `pack`, its `i`th, climbs out of the shell that stands at `from`; `last`: no more will. */
    climbs(pack, from, last = false, i = pack.bells.length) {
      const bulwark = pack.bears && i === 0, digger = pack.digs && i === 0, skyguard = pack.guards && i === 0, off = bulwark ? [0, BULWARK.ahead] : pack.places[i], yaw = rng.range(-Math.PI, Math.PI), ship = soldier(from.x, from.y, from.z, yaw, bulwark ? 'bulwark' : digger ? 'digger' : skyguard ? 'skyguard' : 'bell');
      const b = { ship, counts: 1, pack, off, i0: i, i: 0, short: 0, climbs: CLIMB, out: from.clone(), to: { x: from.x, z: from.z }, yaw, nod: 0, way: yaw, kick: 0, charge: 0, room: rng.range(0.9, 1.35), wait: rng.range(0.4, 2.2), look: rng.range(0, LOOK), on: null, fired: -Infinity, path: noWay(), least: Infinity, longer: false, stands: 0, down: false, steady: rng.chance(STEADY), ...(bulwark && bulwarks.of(pack.far + BULWARK.ahead, pack.start, from, pack.bears)), ...(digger && diggers.of(pack, pack.far + DIGGER.ahead, pack.start, from, pack.digs)), ...(skyguard && skyguards.of(ship, pack.lane, pack.far + SKYGUARD.ahead, pack.start, from, pack.guards)) };
      ship.ai.hitBy = -1;
      ship.ai.shots = 0;
      pack.bells.push(b);
      list.push(b);
      if (last) pack.all = true;
      return b;
    },
    /** `pack`, `each` in its pod, for the record of an attack fought above as well (podsboth.js), and its soldiers, `inside` more of them still in the shell; `now`: the sim's time. */
    kept(pack, each, inside, now, share) {
      const bells = pack.bells.flatMap((b) => (b.ship.alive ? [{ i: b.i0, hull: b.ship.dmg.hull / b.ship.dmg.hullMax, at: b.climbs > 0 ? null : b.ship.flight.position.toArray(), stands: b.ship.atTower === undefined ? null : now - Math.max(b.ship.atTower, b.ship.spottedAt ?? -Infinity), counts: share * b.counts, ...(b.bulwark && { bulwark: { full: b.full, yaw: b.yaw, ahead: b.far - laidOf(pack), wait: b.wait, passed: marks.filter((m) => b.passed.has(m.e)).map((m) => m.at) } }), ...(b.digger && { digger: diggers.kept(b) }), ...(b.skyguard && { skyguard: skyguards.kept(b) }) }] : []));
      if (inside > 0) for (const { counts, ...v } of outOf(each, pack.bears, pack.digs, pack.guards).slice(pack.bells.length)) bells.push({ ...v, hull: 1, at: null, stands: null, counts: share * counts });
      return { pack: { far: laidOf(pack), halt: pack.halt, places: pack.places, there: pack.there }, squad: bells };
    },
    /** The `n`th pack, on way `w` from `spot`, as it was left (`from`, or null: it has come out whole since, `each` of them) `went` s ago (`share`: as in `kept`): it has gone on as far as it would have; `now`: the sim's time. */
    again(n, w, spot, each, { pack: from, squad, went, bears, digs, guards }, now, share) {
      const pack = this.begin(n, w, spot, each, { bears, digs, guards }), all = squad ?? outOf(each, bears, digs, guards).map((v) => ({ ...v, hull: 1, at: null, stands: null })), led = all.some((v) => v.bulwark), down = pack.far + BULWARK.ahead; // (how far along its bulwark came down: maybe past where it would have stopped, and it does not go back)
      Object.assign(pack, from, { all: true });
      pack.far = Math.min(upTo(pack), pack.far + (led ? BULWARK.speed : BELL.speed) * went);
      pack.there = pack.far >= pack.end;
      for (const { i, hull, at, stands, bulwark, digger, skyguard, counts } of all) {
        const [ax, az] = bulwark ? [0, Math.min(bulwark.ahead ?? BULWARK.ahead, Math.max(down, bulwarks.end(pack)) - pack.far)] : pack.places[i], p = ways.beside(pack, placeOf(pack, { off: [ax, az], i: 0 }), pack.gap), stayed = at && went === 0, x = stayed ? at[0] : p.x, z = stayed ? at[2] : p.z, y = high(x, z) + (bulwark ? BULWARK.over : BELL.over), b = this.climbs(pack, new Vector3(x, y, z), true, i);
        b.climbs = 0;
        b.ship.flight.velocity.set(0, 0, 0); // (it stands where it was, and has not just been set down)
        if (bulwark) Object.assign(b, { counts: squad ? Math.round(counts / share) : counts, yaw: bulwark.yaw ?? Math.atan2(pack.lane.points[p.i].x - pack.lane.points[p.i + 1].x, pack.lane.points[p.i].z - pack.lane.points[p.i + 1].z), full: Math.min(1, (bulwark.full ?? 1) + went / RACKS_OF.fills), wait: Math.max(0, (bulwark.wait ?? 0) - went), far: pack.far + az, i: p.i });
        if (skyguard) { b.counts = squad ? Math.round(counts / share) : counts; skyguards.again(b, skyguard, went, at, all.length === 1); }
        if (digger) { b.counts = squad ? Math.round(counts / share) : counts; diggers.again(b, digger.phase ? digger : null, went, at); }
        if (bulwark) for (const m of marks) if (bulwark.passed?.includes(m.at)) b.passed.add(m.e); // (given up before, and still is; `marks` names only guns by `at`)
        if (bulwark || skyguard) { solid.push(b); ways.step(); } // (its soldiers' places are off it)
        b.ship.dmg.hull = b.ship.dmg.hullMax * hull;
        if (stands !== null) b.ship.atTower = now - stands - went;
      }
      return pack;
    },
    /** No more of `pack` will come out. */
    ends(pack) { pack.all = true; },
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) if (!list[i].ship.alive) { const [b] = list.splice(i, 1); if (b.skyguard) skyguards.dies(b); if (b.bulwark || b.skyguard) { Object.assign(b, { lost: sim.time, lies: inOpen(b) ? LOST.lies : LOST.short }); wrecks.push(b); } else if (b.digger) diggers.dies(b); }
      for (let i = wrecks.length - 1; i >= 0; i--) if (sim.time - wrecks[i].lost > wrecks[i].lies + 0.7 * LOST.sinks) wrecks.splice(i, 1);
      solid.length = 0; // (the bulwarks, the sky guards and what drives for the base: there are those to go round)
      for (const b of list) if (b.bulwark || b.skyguard) solid.push(b);
      for (const b of wrecks) solid.push(b);
      carsNow();
      for (const b of cars) solid.push(b);
      ways.step(dt);
      for (const pack of packs) {
        drive(pack, dt);
        for (const b of pack.bells) {
          if (b.bulwark) bulwarks.flies(b, dt);
          if (!b.ship.alive) continue;
          if (b.bulwark) { struck(pack, b); bulwarks.step(pack, b, dt); } else if (b.digger) { struck(pack, b); diggers.step(b, dt); continue; } else if (b.skyguard) { struck(pack, b); skyguards.step(b, dt); continue; } else { move(pack, b, dt); fight(pack, b, dt); }
          if (pack.there && b.climbs === 0) ground.reached(b.ship);
        }
      }
    },
  };
}

/** How far ahead of its pack's place, by the way that goes, soldier `b` has its own. */
export const aheadOf = (pack, b) => (pack.bears && !b.bulwark ? COVER.long * b.off[1] - COVER.back : b.off[1]);
/** Where its shot leaves it: so far ahead of its middle, and so high over that. */
export const MUZZLE = Object.freeze({ ahead: 3.47, up: 1.02 });

const lanes = new WeakMap();
/** `lane` (basevehicles.js laneFor) with how far each of its points lies along it. */
function measured(lane) {
  if (!lanes.has(lane)) {
    const went = [0];
    for (let i = 1; i < lane.points.length; i++) went.push(went[i - 1] + hypot2(lane.points[i].x - lane.points[i - 1].x, lane.points[i].z - lane.points[i - 1].z));
    lanes.set(lane, { ...lane, went, laid: went });
  }
  return lanes.get(lane);
}
