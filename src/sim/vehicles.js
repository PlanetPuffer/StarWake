// The attackers' vehicles on the ground (the home-planet design's §4, "Vehicle"): tanks that break in and make for the
// tower, siege guns that lob over the wall from where they stand, and flak tracks that keep you busy. Each drives a lane of
// one of the ways laid by hand (gen/baseplan.js WAYS), measured once here, so none is ever off the open ground: side by
// side where there is room, one behind another where there is not. One behind another waits only for who is ahead of it.
import { Vector3 } from 'three';
import { FILL, LOTS, SPOTS, TOWN_FOOT, WAYS, brink, offWall } from '../gen/baseplan.js';
import { awayFrom, shipGap } from './boss.js';
import { markFor, restAfter, spend } from './bossquarry.js';
import { inSmoke } from './smoke.js';
import { SIZES } from './standins.js';

/**
 * Each kind: its `hull`, its `speed`, and its weapon: how far it `reach`es, how often it fires (`every`), what a shot does.
 * A tank's shell flies straight; its `light` gun is for ships. A siege gun's barrel is lit for `lit` before its shell leaves, which takes
 * `flies` at least and rises `lob` a second of it. A flak track fires `burst` shells, `apart`, then rests.
 */
export const VEHICLES = Object.freeze({
  tank: { hull: 150, speed: 9, reach: 200, every: 2.5, damage: 20, shot: 220, light: { reach: 250, every: 0.8, damage: 3.5, shot: 260, spread: 1.6 } },
  siegegun: { hull: 110, speed: 7, reach: 420, every: 5, damage: 50, blast: 20, lit: 2, shot: 95, flies: 2.6, lob: 26 },
  flaktrack: { hull: 110, speed: 9, reach: 450, burst: 6, apart: 0.3, rest: [2.6, 4], damage: 6, blast: 16, fuse: 14, shot: 260, spread: 2.2 },
});
/** Squad `n`'s three: two tanks, and a siege gun or a flak track in turn. */
export const squadOf = (n) => ['tank', 'tank', n % 2 ? 'flaktrack' : 'siegegun'];
/** What squads make for, a third each, and what each turns to when there is none of it left or in reach. A tank at the end of its way, by the tower, does as the first. */
export const JOBS = Object.freeze([['tower', 'gun', 'building'], ['gun', 'building', 'tower'], ['building', 'gun', 'tower']]);
const SHELLS = ['building', 'gun', 'tower']; // a siege gun's, whatever its squad's
/** One hit by a gun of yours it can reach turns on it for this long (s; fleetjobs.js TURN_TIME). */
export const TURN_ON = 8;
const LOOK = 0.5;          // s: how often one looks for something to shoot
const AHEAD = 20, BEHIND = 8, BESIDE = 11; // units: where another that goes before it stands in its way: this far along its own heading, and to either side
const LANES = { tank: [-8, 8], siegegun: -24, flaktrack: 24 }; // units off the way's middle, by whose place in its squad it is
const KEEP_OUT = 50, CLEAR_OF = 22; // those two go no nearer the wall than this along their way, and stop where their lane is this far off the middle
const SHORT = 24;          // a tank stops this far short of a section that stands
const SLOW = 0.5;          // of its speed, while a tank past the wall has what it came for in its sights
const JOINS = 6;           // the place on its lane where one just set down joins it
const TURN = 1.4;          // radians a second

// ---------- the lanes, laid out once ----------

const STEP = 6, HALF = 7, NARROW = 5, WALL_NEAR = 24, LEAN = 0.6; // units between a lane's points, a vehicle's half width with room to spare, its most off the middle by the wall; how fast a lane may leave the middle
const TAKEN = [...SPOTS.map(({ x, z, r }) => [x, z, r]), ...LOTS.map(({ x, z }) => [x, z, 27]), ...FILL.map(({ x, z }) => [x, z, 15])];
/** Whether a vehicle may stand at (x, z), the wall aside. */
export const openAt = (x, z) => Math.hypot(x, z) > TOWN_FOOT - 4 && Math.hypot(x, z) < brink(Math.atan2(z, x)) - 20 && TAKEN.every(([p, q, r]) => Math.hypot(x - p, z - q) > r + HALF);

/** Way `way` measured: its middle every STEP (`x, z`, the way across it `nx, nz`), and where it meets the wall's line (`breach`, a point's place). */
function middleOf(way) {
  const out = [];
  let breach = 0;
  way.points.forEach(([ax, az], i) => {
    if (i === way.breach) breach = out.length;
    if (i === way.points.length - 1) return void out.push({ x: ax, z: az, nx: out.at(-1).nx, nz: out.at(-1).nz });
    const [bx, bz] = way.points[i + 1], long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / STEP));
    for (let k = 0; k < n; k++) out.push({ x: ax + ((bx - ax) * k) / n, z: az + ((bz - az) * k) / n, nx: -(bz - az) / long, nz: (bx - ax) / long });
  });
  // The way across it turns over a few points where the way itself turns at one, or a lane beside it would jump there.
  const across = out.map((_, i) => { let u = 0, v = 0; for (let k = Math.max(0, i - 4); k <= Math.min(out.length - 1, i + 4); k++) { u += out[k].nx; v += out[k].nz; } const l = Math.hypot(u, v); return [u / l, v / l]; });
  return { out: out.map(({ x, z }, i) => ({ x, z, nx: across[i][0], nz: across[i][1] })), breach };
}

/**
 * The lane of `way` that runs `aside` its middle where there is room: `{ points: [{ x, z }], breach, left: [what is still to drive from each], hold }`,
 * `hold` the place on it where one that stays outside the wall stops, clear of the lanes beside it.
 */
function laneOf(way, aside) {
  const { out, breach } = middleOf(way), sign = Math.sign(aside);
  const room = out.map(({ x, z, nx, nz }) => {
    const most = offWall(x, z) < WALL_NEAR ? NARROW : Math.abs(aside);
    let a = 0;
    while (a < most && openAt(x + nx * sign * (a + 1), z + nz * sign * (a + 1)) && (most === NARROW || offWall(x + nx * sign * (a + 1), z + nz * sign * (a + 1)) > 11 + HALF)) a++;
    return a;
  });
  for (let i = 1; i < room.length; i++) room[i] = Math.min(room[i], room[i - 1] + STEP * LEAN);
  for (let i = room.length - 2; i >= 0; i--) room[i] = Math.min(room[i], room[i + 1] + STEP * LEAN);
  const points = out.map(({ x, z, nx, nz }, i) => ({ x: x + nx * sign * room[i], z: z + nz * sign * room[i] }));
  const from = breach - Math.ceil(KEEP_OUT / STEP);
  let hold = from;
  while (hold > JOINS + 1 && room[hold] < CLEAR_OF) hold--;
  return { way, points, breach, hold: room[hold] < CLEAR_OF ? from : hold, left: leftOf(points) };
}
function leftOf(points) {
  const left = new Array(points.length).fill(0);
  for (let i = points.length - 2; i >= 0; i--) left[i] = left[i + 1] + Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
  return left;
}
const lanes = new Map();
/** The lane a `kind` drives of way number `w`, `i` of its squad. */
export function laneFor(w, kind, i) {
  const aside = kind === 'tank' ? LANES.tank[i] : LANES[kind], key = `${w} ${aside}`;
  if (!lanes.has(key)) lanes.set(key, laneOf(WAYS[w], aside));
  return lanes.get(key);
}

// ---------- in the fight ----------

const UP = new Vector3(0, 1, 0), _to = new Vector3(), _from = new Vector3(), _dir = new Vector3(), _at = new Vector3();
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * The vehicles of one attack: `list`, those alive, and what they do. `world`: `{ sim, vehicle(hull, x, z, yaw) (one made), arms: { shell, light, lob,
 * flak } (a shot of `ship`'s from `from` the way `dir`, or in the time `flies`, by its numbers `st`), clear(from, to, except) (whether nothing that stands
 * or the ground is between) }`, `guns` createBaseGuns', `rng` the fight's stream.
 */
export function createVehicles({ sim, vehicle, arms, clear }, { guns, rng }) {
  const list = [];
  let squads = 0;
  const ground = (x, z) => sim.terrain.surfaceAt(x, z);
  const section = (n) => sim.standing.find((s) => s.stand.at === `wall${n}`) ?? null;
  const whole = (lane) => section(lane.way.section);

  /** A way from landing ground `id`: one whose section is down, if there is, or any. */
  function wayFrom(id) {
    const own = WAYS.map((way, w) => ({ way, w })).filter(({ way }) => way.from === id), open = own.filter(({ way }) => !section(way.section));
    return rng.pick(open.length ? open : own).w;
  }

  /** Three set down by a dropship at `spot` of landing ground `id`: they join their lanes from there. */
  function setDown(id, spot) {
    const w = wayFrom(id), n = squads++;
    const squad = squadOf(n).map((kind, i) => {
      const whole = laneFor(w, kind, i), [first] = whole.points, [mx, mz] = WAYS[w].points[0], a = { x: spot.x + first.x - mx, z: spot.z + first.z - mz }, points = [a, ...whole.points.slice(JOINS)], b = points[1];
      const lane = { way: whole.way, points, breach: whole.breach - JOINS + 1, hold: whole.hold - JOINS + 1, left: leftOf(points) }, st = VEHICLES[kind], ship = vehicle(st.hull, a.x, a.z, Math.atan2(a.x - b.x, a.z - b.z));
      ship.ai.hitBy = -1; // the id of who last hit it
      return { ship, kind, st, lane, next: 1, job: kind === 'siegegun' ? SHELLS : JOBS[n % 3], yaw: Math.atan2(a.x - b.x, a.z - b.z), high: ship.flight.position.y - ground(a.x, a.z), look: rng.range(0, LOOK), wait: rng.range(0.5, 2), light: rng.range(0, 1), aim: null, turned: null, until: 0, lit: 0, shots: 0, i, waits: false };
    });
    list.push(...squad);
    return squad;
  }

  // ---------- driving ----------

  const leftFor = (v) => { const p = v.lane.points[v.next], f = v.ship.flight.position; return p ? v.lane.left[v.next] + Math.hypot(p.x - f.x, p.z - f.z) : 0; };
  /** How far it is along its lane to the wall's line (below 0: past it). */
  const toWall = (v) => leftFor(v) - v.lane.left[v.lane.breach];
  /** Whether someone with less of their way still to go than `v` is in its way to (x, z): of any two only one ever waits. */
  function held(v, x, z) {
    const p = v.ship.flight.position, mine = leftFor(v), wx = x - p.x, wz = z - p.z, long = Math.hypot(wx, wz) || 1;
    return list.some((o) => {
      if (o === v || !o.ship.alive) return false;
      const q = o.ship.flight.position, dx = q.x - p.x, dz = q.z - p.z, on = (dx * wx + dz * wz) / long;
      if (on > AHEAD || on < -BEHIND || Math.abs(dx * wz - dz * wx) / long > BESIDE) return false;
      const left = leftFor(o);
      return left < mine || (left === mine && o.ship.id < v.ship.id);
    });
  }

  /** Before it has come to its wall, a way in that is open and nearer than its own is taken instead, by the open ground between. */
  function reroute(v) {
    if (v.kind !== 'tank' || v.gone || toWall(v) < SHORT || !whole(v.lane)) return;
    const p = v.ship.flight.position;
    let best = null, least = toWall(v);
    WAYS.forEach((way, w) => {
      if (section(way.section)) return;
      const [x, z] = way.points[way.breach - 1], d = Math.hypot(x - p.x, z - p.z);
      if (d < least) [best, least] = [w, d];
    });
    if (best === null) return;
    const lane = laneFor(best, v.kind, v.i), first = lane.points.findIndex((_, i) => i >= lane.breach - Math.round(30 / STEP)), to = lane.points[first], by = sim.terrain.wayTo(p.x, p.z, to.x, to.z);
    if (!by) return;
    const points = [{ x: p.x, z: p.z }, ...by, ...lane.points.slice(first)];
    v.lane = { way: lane.way, points, breach: points.length - lane.points.length + lane.breach, left: leftOf(points) };
    v.next = 1;
    v.gone = true; // once is enough
  }

  function drive(v, dt) {
    const f = v.ship.flight, p = f.position;
    f.velocity.set(0, 0, 0);
    v.waits = false;
    if (v.ship.stun > 0 || v.lit > 0) return;
    const to = v.lane.points[v.next];
    if (!to) return;
    const gap = toWall(v);
    if (v.kind === 'tank' ? gap > -1 && gap <= SHORT && whole(v.lane) : v.next > v.lane.hold) return;
    if (held(v, to.x, to.z)) return void (v.waits = true);
    const want = Math.atan2(p.x - to.x, p.z - to.z), off = wrap(want - v.yaw), most = TURN * dt, left = Math.hypot(to.x - p.x, to.z - p.z);
    v.yaw += Math.min(most, Math.max(-most, off));
    f.quaternion.setFromAxisAngle(UP, v.yaw);
    const speed = v.st.speed * (v.kind === 'tank' && gap < 0 && v.aim && v.aim.kind === v.job[0] && v.next < v.lane.points.length - 1 && v.job[0] !== 'tower' ? SLOW : 1) * Math.max(0, Math.cos(off)); // (it drives on as it swings round, slower)
    const go = Math.min(left, speed * dt);
    if (left > 1e-6) {
      p.x += ((to.x - p.x) / left) * go;
      p.z += ((to.z - p.z) / left) * go;
      f.velocity.set(-Math.sin(v.yaw) * speed, 0, -Math.cos(v.yaw) * speed);
    }
    p.y = ground(p.x, p.z) + v.high;
    if (left - go < 0.5) v.next++;
  }

  // ---------- what it shoots at ----------

  const muzzle = (v, out) => out.copy(v.ship.flight.position).setY(ground(v.ship.flight.position.x, v.ship.flight.position.z) + SIZES[v.kind].gun);
  /** Where a shot at `e` is laid: a gun's middle, or the nearest of what stands, a little up it. */
  function spotOn(e, from, out) {
    if (!e.stand) return out.copy(e.flight.position);
    awayFrom(e, from, _dir);
    return out.copy(from).addScaledVector(_dir, -shipGap(e, from, 1) - 0.5);
  }
  const kindOf = (e) => e.stand?.kind ?? 'gun';
  /** Whether `v` may shoot at `e`: standing, in its reach, and, but for a siege gun's lob, with nothing in between. */
  function may(v, e) {
    if (!e.alive || (e.stand?.kind !== 'tower' && inSmoke(sim.smoke, e.flight.position))) return false; // (smoke hides all but the tower)
    muzzle(v, _from);
    if (shipGap(e, _from, 1) > v.st.reach) return false;
    return v.kind === 'siegegun' || clear(_from, spotOn(e, _from, _at), e);
  }
  /** Whether tank `v` stands at the end of its way, at the tower's foot. */
  const atTower = (v) => v.kind === 'tank' && !v.lane.points[v.next];
  /** What `v` shoots at now: who has just hit it, the wall it stands before, then by its job, nearest first. */
  function pick(v) {
    const { ai } = v.ship, by = v.kind === 'tank' && ai.hitBy >= 0 ? guns.guns.find((g) => g.ship.id === ai.hitBy)?.ship : null;
    if (by && by !== v.turned && may(v, by)) Object.assign(v, { turned: by, until: sim.time + TURN_ON });
    ai.hitBy = -1;
    if (v.turned && (sim.time > v.until || !v.turned.alive)) v.turned = sim.time > v.until + TURN_ON ? null : v.turned;
    if (v.turned?.alive && sim.time <= v.until && may(v, v.turned)) return { e: v.turned, kind: 'gun' };
    const wall = v.kind === 'tank' && toWall(v) > 0 && toWall(v) < SHORT + 3 * AHEAD ? whole(v.lane) : null;
    if (wall && may(v, wall)) return { e: wall, kind: 'wall' };
    muzzle(v, _to);
    for (const kind of atTower(v) ? JOBS[0] : v.job) {
      const near = [...(kind === 'gun' ? guns.guns.map((g) => g.ship) : sim.standing.filter((s) => s.stand.kind === kind))].map((e) => ({ e, d: shipGap(e, _to, 1) })).filter(({ d }) => d <= v.st.reach).sort((a, b) => a.d - b.d);
      const found = near.find(({ e }) => may(v, e));
      if (found) return { e: found.e, kind };
    }
    return null;
  }

  function fire(v, dt) {
    const { ship, st } = v;
    v.wait = Math.max(0, v.wait - dt);
    if (ship.stun > 0) return;
    if (v.kind === 'flaktrack') return flak(v);
    v.look -= dt;
    if (v.look <= 0 && v.lit === 0) { v.look += LOOK; v.aim = pick(v); reroute(v); }
    if (v.kind === 'tank') light(v, dt);
    if (v.lit > 0) {
      v.lit = Math.max(0, v.lit - dt);
      ship.ai.charge = v.lit > 0 ? 1 - v.lit / st.lit : 0; // how far its barrel is lit
      if (v.lit > 0) return;
      muzzle(v, _from);
      if (v.aim?.e.alive) {
        const at = spotOn(v.aim.e, _from, _at), flies = Math.max(st.flies, _from.distanceTo(at) / st.shot);
        arms.lob(ship, _from, at, flies, st);
      }
      return;
    }
    if (v.wait > 0 || !v.aim?.e.alive) return;
    if (atTower(v)) ship.atTower ??= sim.time;
    v.wait = st.every;
    if (v.kind === 'siegegun') {
      v.lit = st.lit;
      return;
    }
    muzzle(v, _from);
    arms.shell(ship, _from, _dir.copy(spotOn(v.aim.e, _from, _at)).sub(_from).normalize(), st);
  }

  /** A tank's light gun goes for the nearest ship of yours, you before another as near: of them only you can hurt it (your wing's fire is for what flies). */
  function light(v, dt) {
    const g = v.st.light, { ship } = v, p = sim.player;
    v.light -= dt;
    if (v.light > 0) return;
    v.light = g.every;
    muzzle(v, _from);
    let best = null, least = g.reach;
    for (const e of [p, ...sim.wing]) {
      if (!e.alive || e.unseen || e.arrival > 0 || e.side !== p.side) continue;
      const far = e.flight.position.distanceTo(_from);
      if (far > g.reach || far * (e === p ? 0.6 : 1) >= least) continue;
      if (clear(_from, e.flight.position, e)) [best, least] = [e, far * (e === p ? 0.6 : 1)];
    }
    if (best) arms.light(ship, _from, best, g);
  }

  /** A flak track's bursts, at you, or one time in four another of your side's ships (see bossquarry.js markFor). */
  function flak(v) {
    const { ship, st } = v, at = ship.flight.position, may = (f) => f.position.distanceTo(at) <= st.reach;
    if (v.wait > 0) return;
    const mark = markFor(ship, sim, 'shot', { seen: sim.player.alive && !sim.player.unseen, may, held: v.shots > 0, share: 0.25, squad: true });
    if (!mark) {
      v.shots = 0;
      v.wait = LOOK;
      return;
    }
    muzzle(v, _from);
    arms.flak(ship, _from, mark, st);
    v.wait = st.apart;
    if (++v.shots < st.burst) return;
    v.shots = 0;
    v.wait = restAfter(ship, 'shot', rng.range(...st.rest), sim.time, 0);
    spend(ship, 'shot');
  }

  return {
    list, setDown,
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) if (!list[i].ship.alive) list.splice(i, 1);
      for (const v of list) { drive(v, dt); fire(v, dt); }
    },
  };
}
