// The Swarm, as a working prototype beside the real sim (the game itself is unchanged): some hundreds of drones flown as
// one weapon by three command drones. The drones are not ships: they are a formation, slots and counts in flat arrays,
// one step for all of them. Only the three command drones are ships of the sim's, so locks, the bracket, the wing and
// every rule for a hit work on them as on any enemy. `createSwarm(sim, …)`, then `step(dt)` after each `sim.step(dt)`.
import { Vector3 } from 'three';
import { createRng } from '../../../src/core/rng.js';
import { createDamageable } from '../../../src/sim/damage.js';
import { createStaying, seal, stepStaying } from '../../../src/sim/staying.js';
import { leadTarget } from '../../../src/sim/ai.js';

export const SHAPES = Object.freeze(['wall', 'guns', 'run', 'spear', 'cage', 'defend']);

/** Every number of the fight. Damage is at sector 1's scale, times the sim's `difficulty.damage`. */
export const SWARM = { // not frozen: fights.mjs tries other numbers
  drones: [[5, 180], [8, 225], [12, 270]], // how many, by sector, evenly between
  hull: 12, scale: 1.5, hit: 5.2,          // a drone's hull (times the sector's), its size over the model's, and how near a shot takes it
  command: { hull: 640, scale: 1.35, radius: 8, knee: 0.038, free: 0.03, cover: 34, few: 3, speed: 125, bareSpeed: 48 }, // a command drone's; with `few` or fewer drones of any wing within `cover` of it, it stands in the open
  share: 0.7,                              // of the boss bar, the command drones' part; the drones are the rest
  carry: 0.8, reach: 24, most: 9, cell: 0.5,         // what a kill has left goes on to the next drone within `reach`, this share of it, at most so many; and its power cell goes up on that next one, for `cell` of a drone's hull
  blastCarry: 0.9, blastMost: 22,          // a blast breaks the nearest of those in it, at most so many, and throws the rest
  jolt: 22, thrown: 1.1,                   // a hit throws the drones this near it off their places, for so long
  form: [2.2, 2.6, 3.1],                   // seconds to change shape with three, two and one command drones left
  ragged: [1.2, 4, 7],                     // how far off its place a drone strays, the same
  lit: 1,                                  // a command drone stays lit so long after a change
  bare: 0.25,                              // with this share of its drones left or less, it is lit for good
  regroup: 3,                              // after a command drone falls, the rest are loose so long
  top: 175, accel: 330, pull: 3.2,
  wall: { hold: 6.4, off: 175, gap: 12.5, near: 110, close: 9, slide: 34, every: 2.7, first: 0.3, tell: 1, patch: 62, bolt: { speed: 135, damage: 18, radius: 3.8, life: 3.6 } },
  guns: { hold: 7.5, radius: 120, spin: 0.26, sweep: 2.6, shots: 18, tell: 0.5, bolt: { speed: 230, damage: 6, radius: 0.8, life: 1.8 } },
  run: { hold: 11, gap: 1.7, speed: 165, off: 42, missiles: 3, missile: { speed: 95, turnRate: 1.2, life: 6, damage: 20 } },
  spear: { hold: 4.6, off: 240, tell: 1.3, speed: 235, turn: 0.24, damage: 48, long: 165, wide: 32 },
  cage: { hold: 6.2, from: 135, to: 44, follow: 58, every: 0.22, tell: 0.5, damage: 45, bolt: { speed: 170, damage: 4, radius: 0.8, life: 1.6 } },
  defend: { hold: 5.5, inner: 20, outer: 32, at: 0.5, every: 0.75, tell: 0.5, bolt: { speed: 210, damage: 5, radius: 0.8, life: 2 } },
  bump: { damage: 5, every: 0.12 },        // a drone you fly into dies, and hurts you
};

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** How many drones it has at sector `s`. */
export function droneCount(s) {
  const d = SWARM.drones;
  if (s <= d[0][0]) return d[0][1];
  for (let i = 1; i < d.length; i++) if (s <= d[i][0]) return Math.round(lerp(d[i - 1][1], d[i][1], (s - d[i - 1][0]) / (d[i][0] - d[i - 1][0])));
  return d[d.length - 1][1];
}

const UP = new Vector3(0, 1, 0), ALT = new Vector3(1, 0, 0);
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _dir = new Vector3(), _slot = new Vector3(), _lead = new Vector3(), _p = new Vector3();

/** Rights and ups square to `f` (a unit vector). */
function frameOf(f, right, up) {
  right.crossVectors(Math.abs(f.y) > 0.95 ? ALT : UP, f).normalize();
  up.crossVectors(f, right).normalize();
}

/**
 * The Swarm in `sim` at sector `sector`. `from`: `(i, n) => [x, y, z]`, where drone `i` starts (its launch cells), else
 * a cloud ahead. `order`: the shapes to fly in turn, for a film (else it chooses). `onEvent(e)`: what the view hears.
 */
export function createSwarm(sim, { seed = 1, sector = 5, count = droneCount(sector), order = null, from = null, onEvent = () => {}, drawCommand = null } = {}) {
  const rng = createRng(seed).fork('swarm'), N = count, S = SWARM, player = sim.player;
  const tough = sim.difficulty.hull, sting = () => sim.difficulty.damage;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N);       // where each drone is…
  const ox = new Float32Array(N), oy = new Float32Array(N), oz = new Float32Array(N);       // …was a step ago…
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);       // …and how it moves
  const hp = new Float32Array(N), wait = new Float32Array(N), thrown = new Float32Array(N); // hull; seconds till it leaves for its new place; seconds it is thrown off it
  const tell = new Float32Array(N), order_ = new Float32Array(N), jx = new Float32Array(N), jy = new Float32Array(N), jz = new Float32Array(N); // its gun's light, 0 to 1; the order passing through it; its own stray
  const state = new Uint8Array(N), wing = new Uint8Array(N), rank = new Uint16Array(N);     // 0 dead, 1 flying, 2 adrift (its command drone gone); whose; its place in the shape
  const fuse = new Float32Array(N);                                                          // an adrift drone's seconds till it breaks up
  const slotOf = Array.from({ length: 3 }, () => []);

  // The middle and way of the shape, in the world: `f` toward you.
  const at = new Vector3(), way = new Vector3(0, 0, 1), right = new Vector3(1, 0, 0), up = new Vector3(0, 1, 0), drift = new Vector3();
  const swarm = {
    N, px, py, pz, ox, oy, oz, vx, vy, vz, state, wing, tell, orders: order_, thrown, hp, wait,
    shape: 'arrive', act: 'form', t: 0, over: 0, time: 0, alive: N, commands: [], at, way, right, up, killed: 0, shots: 0, hits: 0,
    log: [], done: false, defended: null, bound: new Vector3(), reach: 0,
  };
  let last = null, used = { wall: 0, guns: 0, run: 0, spear: 0, cage: 0 }, next = 0, beat = 0, phase = 0, bumped = 0, struck = false, rocksT = 0;
  const rocks = [], paths = [], axes = [new Vector3(0.25, 1, 0.1), new Vector3(1, 0.25, 0.35), new Vector3(-0.55, 0.35, 1)].map((v) => v.normalize());

  // ---- the command drones: three ships of the sim's, their hull, their place
  const living = () => swarm.commands.filter((c) => c.ship.alive);
  for (let w = 0; w < 3; w++) {
    _p.copy(player.flight.position).add(_a.set((w - 1) * 60, 20, -420));
    const ship = sim.spawnEnemy('scrap', _p, undefined, 7 + w, { fenced: true });
    ship.dmg = createDamageable({ hull: S.command.hull * tough });
    ship.dmg.staying = createStaying(ship.dmg.hullMax, S.command.knee, [S.defend.at], S.command.free);
    ship.radius = S.command.radius;
    ship.class = 'armoured';
    ship.hidden = true;
    swarm.commands.push({ ship, w, lit: 0, bare: false, defended: false, was: ship.dmg.hull, pos: _p.clone(), prev: _p.clone(), vel: new Vector3(), fell: -1 });
    drawCommand?.(ship);
  }

  for (let i = 0; i < N; i++) {
    wing[i] = i % 3;
    rank[i] = Math.floor(i / 3);
    slotOf[wing[i]].push(i);
    state[i] = 1;
    hp[i] = S.hull * tough;
    const s = from ? from(i, N) : [rng.range(-160, 160), rng.range(-70, 70), -430 + rng.range(-60, 60)];
    px[i] = ox[i] = from ? s[0] : player.flight.position.x + s[0];
    py[i] = oy[i] = from ? s[1] : player.flight.position.y + s[1];
    pz[i] = oz[i] = from ? s[2] : player.flight.position.z + s[2];
    const a = rng.range(0, 6.283), z = rng.range(-1, 1), r = Math.sqrt(1 - z * z);
    jx[i] = r * Math.cos(a); jy[i] = r * Math.sin(a); jz[i] = z;
  }

  for (let i = 0; i < N; i++) at.add(_a.set(px[i], py[i], pz[i]));
  at.divideScalar(N);

  const clumsy = () => Math.max(0, 3 - living().length);
  const flying = (w) => slotOf[w].filter((i) => state[i] === 1);

  /** Every drone flying takes its place in the shape to come, its neighbours still beside it; the farther back, the later it leaves. */
  function deal(slow = 1) {
    for (let w = 0; w < 3; w++) {
      const mine = flying(w);
      slotOf[w] = mine;
      mine.forEach((i, j) => { rank[i] = j; wait[i] = (j / Math.max(1, mine.length)) * 0.75 * slow + rng.range(0, 0.12); });
    }
  }

  function face(p, target) {
    way.copy(target).sub(p).normalize();
    frameOf(way, right, up);
  }

  /** What to fly next: never the same twice, the one it has used least and that suits what you are doing. */
  function choose() {
    if (order) return order[Math.min(next++, order.length - 1)];
    const f = player.flight, live = living().length, most = sim.playerParams.maxSpeed, pace = f.velocity.length() / most;
    const d = f.position.distanceTo(at), left = swarm.alive;
    const w = {
      wall: left >= 50 ? 1.1 + (pace > 0.8 ? 0.8 : 0) + (d > 420 ? 1 : 0) : 0,
      guns: 1 + (pace < 0.8 ? 0.5 : 0),
      run: 1 + (d > 350 ? 0.6 : 0),
      spear: last === 'cage' ? 0 : 0.9 + (pace < 0.5 ? 1 : 0),
      cage: left >= 110 && live >= 2 && last !== 'spear' ? 0.9 + (pace < 0.7 ? 0.8 : 0) : 0,
    };
    let sum = 0;
    for (const k in w) { w[k] = k === last ? 0 : w[k] / (1 + 1.5 * used[k]); sum += w[k]; }
    let x = rng.next() * sum;
    for (const k in w) if ((x -= w[k]) <= 0 && w[k] > 0) return k;
    return 'guns';
  }

  /** Begin shape `shape`: everyone lit who commands, every drone given its place. */
  function begin(shape, guard = null) {
    const f = player.flight;
    if (shape in used) { used[shape]++; last = shape; }
    swarm.defended = null;
    swarm.shape = shape;
    swarm.act = 'form';
    swarm.t = 0;
    swarm.over = shape === 'defend' ? 0.9 + 0.25 * clumsy() : S.form[clumsy()];
    swarm.defended = guard;
    beat = 0;
    due.length = 0;
    phase = 0;
    struck = false;
    deal(shape === 'defend' ? 0.35 : 1 + 0.25 * clumsy());
    drift.set(0, 0, 0);
    if (shape === 'wall') { // across your way
      _dir.copy(f.velocity);
      if (_dir.lengthSq() < 100) _dir.set(0, 0, -1).applyQuaternion(f.quaternion);
      _dir.normalize();
      _a.copy(at).sub(f.position).normalize();
      if (_dir.dot(_a) < 0.2) _dir.lerp(_a, 0.5).normalize(); // you are leaving: round ahead of you, by the near side
      at.copy(f.position).addScaledVector(_dir, S.wall.off + 40);
      face(at, f.position);
    } else if (shape === 'spear') {
      _dir.copy(at).sub(f.position);
      if (_dir.lengthSq() < 1) _dir.set(0, 0, -1);
      at.copy(f.position).addScaledVector(_dir.normalize(), S.spear.off + 40);
      face(at, f.position);
    } else if (shape === 'run') plotRuns();
    else if (shape === 'cage' || shape === 'guns') at.copy(f.position);
    for (const c of living()) if (!guard) c.lit = swarm.over + S.lit;
    swarm.log.push([swarm.time, shape]);
    onEvent({ type: 'change', shape });
  }

  /** The dives, one to a command drone: from out where the swarm is, past you at `run.off`, and away. */
  function plotRuns() {
    const f = player.flight, live = living(), R = S.run;
    paths.length = 0;
    live.forEach((c, k) => {
      const a = (k / live.length) * Math.PI * 2 + rng.range(-0.3, 0.3);
      _dir.copy(at).sub(f.position);
      if (_dir.lengthSq() < 1) _dir.set(0, 0, -1).applyQuaternion(f.quaternion);
      _dir.normalize();
      frameOf(_dir, _a, _b);
      const h = f.position.clone().addScaledVector(_dir, 250).addScaledVector(_a, Math.cos(a) * 130).addScaledVector(_b, 45 + Math.sin(a) * 80);
      paths.push({ w: c.w, head: h, side: rng.chance(0.5) ? 1 : -1, starts: k * R.gap, dive: null, dropped: 0 });
    });
  }
  /** Its dive's line, drawn as it begins: past where you will be. */
  function aimRun(p) {
    const f = player.flight, R = S.run, d = p.head.distanceTo(f.position), t = d / R.speed;
    const q = f.position.clone().addScaledVector(f.velocity, t * 0.85), dir = q.clone().sub(p.head).normalize();
    frameOf(dir, _a, _b);
    q.addScaledVector(_a, p.side * R.off).addScaledVector(_b, R.off * 0.35);
    dir.copy(q).sub(p.head).normalize();
    p.dive = dir;
    p.length = q.distanceTo(p.head);
    p.exit = dir.clone().multiplyScalar(0.55).addScaledVector(_a, p.side * 0.75).addScaledVector(_b, 0.55).normalize();
    onEvent({ type: 'dive', pos: p.head.clone() });
  }
  /** A point `s` along dive `p` (under 0: still circling where it gathers). */
  function along(p, s, out) {
    if (!p.dive || s < 0) { // a slow ring, nose to tail, where it gathers
      const a = s / 34;
      frameOf(_c.copy(player.flight.position).sub(p.head).normalize(), _a, _b);
      return out.copy(p.head).addScaledVector(_a, Math.sin(a) * 34).addScaledVector(_b, 34 - Math.cos(a) * 34);
    }
    if (s <= p.length) return out.copy(p.head).addScaledVector(p.dive, s);
    const past = s - p.length, bend = Math.min(1, past / 130);
    return out.copy(p.head).addScaledVector(p.dive, p.length + past * (1 - 0.5 * bend)).addScaledVector(p.exit, past * bend * 0.8);
  }

  /** Drone `j` of `m` of wing `w` (the `k`th of `K` with a command drone): its place in the shape now, into `out`. `j` -1: the command drone's own. */
  function place(k, K, j, m, w, out) {
    const f = player.flight, t = swarm.t, held = swarm.act === 'hold';
    switch (swarm.shape) {
      case 'wall': {
        const g = S.wall.gap, cells = Math.ceil(m / 2), wide = Math.max(2, Math.round(Math.sqrt(cells / 1.15))), high = Math.ceil(cells / wide), x0 = (k - (K - 1) / 2) * (wide * g + g * 0.35);
        if (j < 0) return out.copy(at).addScaledVector(right, x0).addScaledVector(up, (k % 2 ? 0.8 : -0.6) * g).addScaledVector(way, -20);
        const c = j >> 1, row = Math.floor(c / wide), col = row % 2 ? wide - 1 - (c % wide) : c % wide, back = j % 2;
        const x = x0 + (col - (wide - 1) / 2 + back * 0.5) * g, y = (row - (high - 1) / 2 + back * 0.5) * g;
        return out.copy(at).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(way, Math.abs(x) * Math.abs(x) * 0.0016 - back * 9);
      }
      case 'guns': {
        const r = S.guns.radius + 14 * k, axis = axes[w], a = ((j < 0 ? m * 0.5 : j) / m) * Math.PI * 2 * 0.96 + swarm.time * S.guns.spin * (k % 2 ? -1 : 1) + k;
        frameOf(axis, _a, _b);
        const two = j < 0 ? 0 : j % 2 ? 4.5 : -4.5;
        return out.copy(at).addScaledVector(_a, Math.cos(a) * (r + two)).addScaledVector(_b, Math.sin(a) * (r + two)).addScaledVector(axis, j < 0 ? 9 : (j % 4 < 2 ? 5 : -5));
      }
      case 'run': {
        const p = paths.find((x) => x.w === w);
        if (!p) return out.copy(at);
        const s = (held ? t - p.starts : -1) * S.run.speed, step = (j < 0 ? Math.ceil(m / 3) + 1 : Math.floor(j / 3)) * 10.5;
        const u = p.dive ? s - step : -step - (swarm.time * 60) % (34 * 2 * Math.PI);
        along(p, u, out);
        const o = j < 0 ? 0 : (j % 3) * 2.094 + step * 0.03;
        frameOf(_c.copy(p.dive ?? way).normalize(), _a, _b);
        return j < 0 ? out : out.addScaledVector(_a, Math.cos(o) * 7).addScaledVector(_b, Math.sin(o) * 7);
      }
      case 'spear': {
        const P = S.spear;
        if (j < 0) return out.copy(at).addScaledVector(way, -P.long - 16 - 12 * k).addScaledVector(right, (k - (K - 1) / 2) * 16);
        const n = j * K + k, q = n >> 2, u = (q + 0.5) / Math.ceil((m * K) / 4), z = Math.sqrt(u) * P.long, r = 2 + P.wide * Math.sqrt(u) * ((q * 0.618) % 1), a = (n % 4) * (Math.PI / 2) + swarm.time * 0.45; // four flat vanes that meet in a point, as a missile's fins do
        return out.copy(at).addScaledVector(way, -z).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
      }
      case 'cage': {
        const R = cageRadius(), M = m * K, n = (j < 0 ? m * 0.5 : j) + k * m, z = 1 - (2 * (n + 0.5)) / M, r = Math.sqrt(1 - z * z), a = Math.acos(z) * Math.sqrt(M * Math.PI) + swarm.time * 0.22, q = j < 0 ? R + 13 : R;
        return out.copy(at).addScaledVector(ALT, Math.cos(a) * r * q).addScaledVector(UP, z * q).add(_a.set(0, 0, Math.sin(a) * r * q));
      }
      case 'defend': {
        const g = swarm.defended, c = g.pos;
        if (j < 0) {
          if (w === g.w) return out.copy(at);
          _a.copy(c).sub(f.position).normalize();
          frameOf(_a, _b, _c);
          return out.copy(at).addScaledVector(_a, 52).addScaledVector(_b, k % 2 ? 26 : -26);
        }
        const M = m * K, n = j + k * m, inside = n % 3 === 0, shell = inside ? S.defend.inner : S.defend.outer * Math.max(0.75, Math.sqrt(M / 180)), q = inside ? n / 3 : n - n / 3, Q = inside ? M / 3 : (2 * M) / 3;
        const z = clamp(1 - (2 * (q + 0.5)) / Q, -1, 1), r = Math.sqrt(1 - z * z), a = Math.acos(z) * Math.sqrt(Q * Math.PI) + swarm.time * (inside ? -0.9 : 0.6);
        return out.copy(at).addScaledVector(ALT, Math.cos(a) * r * shell).addScaledVector(UP, z * shell).add(_a.set(0, 0, Math.sin(a) * r * shell));
      }
      default: return out.set(0, 0, 0);
    }
  }
  const cageRadius = () => {
    const C = S.cage;
    return swarm.act === 'hold' ? lerp(C.from, C.to, clamp(swarm.t / (C.hold - 0.8), 0, 1)) : C.from;
  };

  /** An enemy bolt of drone `i`'s along `dir`. */
  function shoot(i, dir, bolt) {
    _p.set(px[i], py[i], pz[i]);
    if (sim.projectiles.spawn({ pos: _p, vel: _b.copy(dir).multiplyScalar(bolt.speed), damage: bolt.damage * sting(), owner: 'enemy', life: bolt.life, radius: bolt.radius, damageKind: 'energy' })) {
      swarm.shots++;
      tell[i] = 1;
      onEvent({ type: 'shot', i });
    }
  }
  const due = []; // shots to come: a gun lights, and `tell` later it fires, if it still stands in its place
  /** One drone still in its place, at random, lights its gun and will fire `bolt` at you. */
  function warn({ tell: wait, bolt }) {
    const i = Math.floor(rng.next() * N);
    if (state[i] === 1 && thrown[i] <= 0) due.push({ i, at: swarm.time + wait, wait, bolt });
  }
  function fireDue() {
    for (let k = due.length - 1; k >= 0; k--) {
      const d = due[k], ready = state[d.i] === 1 && thrown[d.i] <= 0;
      if (ready && swarm.time < d.at) { tell[d.i] = Math.max(tell[d.i], 1 - (d.at - swarm.time) / d.wait); continue; }
      if (ready) shoot(d.i, leadOn(d.i, d.bolt), d.bolt);
      due.splice(k, 1);
    }
  }
  const leadOn = (i, bolt) => {
    _p.set(px[i], py[i], pz[i]);
    const t = leadTarget(_p, player.flight.position, player.flight.velocity, bolt.speed, _lead) ?? player.flight.position;
    return _dir.copy(t).sub(_p).normalize();
  };
  /** Hurt the player `amount` now, through the sim's own rules: a bolt set down on them. */
  function strike(amount, fromDir, what) {
    _p.copy(player.flight.position).addScaledVector(fromDir, 0.5);
    sim.projectiles.spawn({ pos: _p, vel: _b.copy(fromDir).multiplyScalar(-60), damage: amount * sting(), owner: 'enemy', life: 0.1, radius: 3, damageKind: 'kinetic' });
    onEvent({ type: 'struck', what });
  }

  // ---- what each shape does while it holds
  const HOLD = {
    wall(dt) {
      const W = S.wall, f = player.flight;
      _a.copy(f.position).sub(at);
      const off = _a.dot(way), sx = _a.dot(right), sy = _a.dot(up), slide = Math.hypot(sx, sy);
      drift.copy(way).multiplyScalar(off > W.near ? W.close : 0);
      if (slide > 1) drift.addScaledVector(right, (sx / slide) * Math.min(W.slide, slide)).addScaledVector(up, (sy / slide) * Math.min(W.slide, slide));
      beat += dt;
      const cycle = beat % W.every, lit = cycle > W.every - W.tell;
      if (off < -10) return true; // you are through it
      const px0 = sx, py0 = sy;
      let fired = false;
      for (let i = 0; i < N; i++) {
        if (state[i] !== 1) continue;
        _p.set(px[i], py[i], pz[i]).sub(at);
        const near = Math.hypot(_p.dot(right) - (phase ? swarm.mx : px0), _p.dot(up) - (phase ? swarm.my : py0)) < W.patch && thrown[i] <= 0;
        if (lit) {
          if (near) tell[i] = Math.max(tell[i], 0.25 + 0.75 * ((cycle - (W.every - W.tell)) / W.tell));
        } else if (phase === 1 && near) { shoot(i, way, W.bolt); fired = true; }
      }
      if (lit && !phase) { phase = 1; swarm.mx = px0; swarm.my = py0; onEvent({ type: 'tell', what: 'wall' }); } // the stretch that lights is the stretch that fires
      else if (!lit && phase) { phase = 0; if (fired) onEvent({ type: 'volley' }); }
      return false;
    },
    guns(dt) {
      const G = S.guns;
      _a.copy(player.flight.position).sub(at);
      drift.copy(_a).multiplyScalar(1.6).clampLength(0, 100);
      beat += dt;
      const each = Math.max(1, Math.round(N / G.shots)), run = (beat % G.sweep) / G.sweep, was = ((beat - dt) % G.sweep + G.sweep) % G.sweep / G.sweep;
      living().forEach((c) => { // a light runs round each ring; the drones it passes fire
        const list = slotOf[c.w], m = list.length;
        for (let n = 0; n < m; n++) {
          const i = list[n];
          if (state[i] !== 1 || thrown[i] > 0) continue;
          const u = n / m, ahead = ((u - run) % 1 + 1) % 1 * G.sweep;
          if (rank[i] % each) continue;
          if (ahead < G.tell) tell[i] = Math.max(tell[i], 1 - ahead / G.tell);
          const passed = was <= run ? u > was && u <= run : u > was || u <= run;
          if (passed && beat > G.tell) shoot(i, leadOn(i, G.bolt), G.bolt);
        }
      });
      return false;
    },
    run() {
      const R = S.run;
      let left = false;
      for (const p of paths) {
        if (!swarm.commands[p.w].ship.alive) continue;
        if (!p.dive && swarm.t >= p.starts) aimRun(p);
        if (!p.dive) { left = true; continue; }
        const s = (swarm.t - p.starts) * R.speed, m = slotOf[p.w].length, tail = s - (m / 3) * 10.5;
        if (tail < p.length + 120) left = true;
        const each = (m / 3) / R.missiles;
        while (p.dropped < R.missiles && s - p.dropped * each * 10.5 > p.length - 190) { // every so many drones, one lets a missile go
          const j = Math.min(m - 1, Math.floor(p.dropped * each) * 3), i = slotOf[p.w].findIndex((x, n) => n >= j && state[x] === 1 && thrown[x] <= 0);
          p.dropped++;
          if (i < 0) continue;
          const d = slotOf[p.w][i];
          _p.set(px[d], py[d], pz[d]);
          sim.ordnance.spawn({ kind: 'missile', pos: _p, vel: _b.copy(p.dive).multiplyScalar(R.missile.speed), damage: R.missile.damage * sting(), life: R.missile.life, turnRate: R.missile.turnRate, speed: R.missile.speed, target: player, targetId: player.id, owner: 'enemy', damageKind: 'explosive' });
          tell[d] = 1;
          onEvent({ type: 'missile', pos: _p.clone() });
        }
      }
      return !left;
    },
    spear(dt) {
      const P = S.spear, f = player.flight;
      if (swarm.t < P.tell) {
        const u = swarm.t / P.tell;
        for (let i = 0; i < N; i++) if (state[i] === 1) tell[i] = Math.max(tell[i], 0.7 * u * u);
        face(at, _a.copy(f.position).addScaledVector(f.velocity, 0.9));
        drift.copy(way).multiplyScalar(-26); // it draws back
        if (!phase) { phase = 1; onEvent({ type: 'tell', what: 'spear' }); }
        return false;
      }
      if (phase === 1) { phase = 2; onEvent({ type: 'charge' }); }
      _a.copy(f.position).sub(at);
      if (_a.dot(way) > 0) { // it leans after you, no more than `turn`
        _a.normalize();
        const angle = way.angleTo(_a);
        if (angle > 1e-4) way.lerp(_a, Math.min(1, (P.turn * dt) / angle)).normalize();
        frameOf(way, right, up);
      }
      drift.copy(way).multiplyScalar(P.speed);
      if (!struck) {
        _a.copy(f.position).sub(at);
        const z = -_a.dot(way), r = Math.sqrt(Math.max(0, _a.lengthSq() - z * z));
        if (z > -6 && z < P.long && r < 5 + 0.75 * P.wide * Math.sqrt(clamp(z / P.long, 0, 1))) { struck = true; swarm.hits++; strike(P.damage, _b.copy(way).negate(), 'spear'); }
      }
      for (let i = 0; i < N; i++) if (state[i] === 1) tell[i] = Math.max(tell[i], 0.55);
      return false;
    },
    cage(dt) {
      const C = S.cage, f = player.flight, R = cageRadius();
      _a.copy(f.position).sub(at);
      const out = _a.length() > R + 22;
      drift.copy(_a).multiplyScalar(2).clampLength(0, C.follow);
      if (out && swarm.t > 0.4) { onEvent({ type: 'broken' }); return true; }
      beat += dt;
      if (beat > C.every && swarm.t < C.hold - 1) {
        beat = 0;
        warn(C);
      }
      const shut = clamp((swarm.t - (C.hold - 2)) / 1.6, 0, 1);
      if (shut > 0) for (let i = 0; i < N; i++) if (state[i] === 1) tell[i] = Math.max(tell[i], shut);
      if (swarm.t >= C.hold - 0.3 && !struck) { struck = true; swarm.hits++; strike(C.damage, _b.copy(_a).normalize(), 'cage'); onEvent({ type: 'shut' }); }
      return false;
    },
    defend(dt) {
      const D = S.defend, g = swarm.defended;
      _a.copy(g.pos).sub(player.flight.position).normalize();
      drift.copy(_a).multiplyScalar(22); // it backs away with what it guards
      beat += dt;
      if (beat > D.every) {
        beat = 0;
        warn(D);
      }
      return !g.ship.alive;
    },
  };

  // ---- damage
  const cell = 30, grid = new Map(), used_ = [];
  const keyOf = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;
  function index() {
    for (const a of used_) a.length = 0;
    used_.length = 0;
    for (let i = 0; i < N; i++) {
      if (state[i] === 0) continue;
      const k = keyOf(Math.floor(px[i] / cell), Math.floor(py[i] / cell), Math.floor(pz[i] / cell));
      let a = grid.get(k);
      if (!a) grid.set(k, (a = []));
      if (!a.length) used_.push(a);
      a.push(i);
    }
  }
  function near(x, y, z, r, fn) {
    for (let a = Math.floor((x - r) / cell); a <= Math.floor((x + r) / cell); a++) for (let b = Math.floor((y - r) / cell); b <= Math.floor((y + r) / cell); b++) for (let c = Math.floor((z - r) / cell); c <= Math.floor((z + r) / cell); c++) {
      const list = grid.get(keyOf(a, b, c));
      if (list) for (let n = 0; n < list.length; n++) fn(list[n]);
    }
  }
  let _near = -1, _best = 0;
  function nearestTo(i, reach) {
    _near = -1;
    _best = reach * reach;
    const x = px[i], y = py[i], z = pz[i];
    near(x, y, z, reach, (k) => {
      if (k === i || state[k] === 0) return;
      const d = (px[k] - x) ** 2 + (py[k] - y) ** 2 + (pz[k] - z) ** 2;
      if (d < _best) { _best = d; _near = k; }
    });
    return _near;
  }
  function kill(i, delay, by) {
    if (state[i] === 1) swarm.alive--;
    state[i] = 0;
    swarm.killed++;
    onEvent({ type: 'down', i, x: px[i], y: py[i], z: pz[i], vx: vx[i], vy: vy[i], vz: vz[i], delay, by });
  }
  /** Throw the drones round (x, y, z) off their places. */
  function jolt(x, y, z, reach = S.jolt, push = 48) {
    near(x, y, z, reach, (k) => {
      if (state[k] !== 1) return;
      const dx = px[k] - x, dy = py[k] - y, dz = pz[k] - z, d = Math.hypot(dx, dy, dz);
      if (d >= reach) return;
      const s = (push * (1 - (0.6 * d) / reach)) / Math.max(d, 1);
      vx[k] += dx * s; vy[k] += dy * s; vz[k] += dz * s;
      thrown[k] = Math.max(thrown[k], S.thrown * (1 - (0.5 * d) / reach));
    });
  }
  /** `amount` lands on drone `i`, and what it does not need goes on to the next: a big hit tears a hole, a small one a drone. */
  function tear(i, amount, carry = S.carry) {
    let left = amount, k = i, n = 0;
    const x = px[i], y = py[i], z = pz[i];
    while (k >= 0 && left > 0.5 && n < S.most) {
      if (hp[k] <= left) {
        left = (left - hp[k]) * carry + S.cell * S.hull * tough;
        const on = nearestTo(k, S.reach);
        kill(k, n * 0.035, on);
        k = on;
        n++;
      } else {
        hp[k] -= left;
        thrown[k] = Math.max(thrown[k], S.thrown * 1.4); // out of its place, trailing sparks
        const a = n * 2.4 + k;
        vx[k] += Math.cos(a) * 40; vy[k] += Math.sin(a) * 40;
        onEvent({ type: 'hurt', i: k });
        left = 0;
      }
    }
    jolt(x, y, z, S.jolt + n * 1.5, 40 + n * 3);
    return n;
  }
  /** A blast of `radius` at `p`: full in the middle, half at the edge, to every drone in it. */
  function blast(p, radius, damage) {
    const hit = [];
    near(p.x, p.y, p.z, radius, (k) => { if (state[k]) { const d = Math.hypot(px[k] - p.x, py[k] - p.y, pz[k] - p.z); if (d < radius) hit.push([k, d]); } });
    hit.sort((a, b) => a[1] - b[1]);
    for (const [k, d] of hit.slice(0, S.blastMost)) {
      const a = damage * (1 - (0.5 * d) / radius);
      if (hp[k] <= a) kill(k, d / 260, -1);
      else hp[k] -= a;
    }
    jolt(p.x, p.y, p.z, radius * 1.6, 90);
    return hit.length;
  }

  /** The first drone the way from `a` to `b` meets within `pad`, or -1. */
  function meets(a, b, pad) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len2 = dx * dx + dy * dy + dz * dz, len = Math.sqrt(len2), r = S.hit + pad;
    if (len2 < 1e-9) return -1;
    const cx = swarm.bound.x - a.x, cy = swarm.bound.y - a.y, cz = swarm.bound.z - a.z, tc = clamp((cx * dx + cy * dy + cz * dz) / len2, 0, 1), far = swarm.reach + r;
    if ((cx - dx * tc) ** 2 + (cy - dy * tc) ** 2 + (cz - dz * tc) ** 2 > far * far) return -1;
    let best = 2, who = -1;
    const steps = Math.max(1, Math.ceil(len / cell)), seen = Math.max(r, 1);
    for (let s = 0; s < steps && who < 0; s++) { // a cell's length at a time, so a fast slug finds the first
      const t0 = s / steps, t1 = (s + 1) / steps, mx = a.x + dx * (t0 + t1) / 2, my = a.y + dy * (t0 + t1) / 2, mz = a.z + dz * (t0 + t1) / 2;
      near(mx, my, mz, len / steps / 2 + seen, (k) => {
        if (state[k] === 0) return;
        const ex = px[k] - a.x, ey = py[k] - a.y, ez = pz[k] - a.z, t = clamp((ex * dx + ey * dy + ez * dz) / len2, 0, 1);
        if ((ex - dx * t) ** 2 + (ey - dy * t) ** 2 + (ez - dz * t) ** 2 <= r * r && t < best) { best = t; who = k; }
      });
    }
    return who;
  }

  /** Your side's fire, and what it meets. */
  function takeFire() {
    sim.projectiles.forEachActive((b) => {
      if (b.owner === 'enemy') return;
      for (let g = 0; g < 6 && b.active; g++) {
        const i = meets(b.prev, b.pos, b.radius);
        if (i < 0) return;
        const n = tear(i, b.damage, b.leaps ? 1 : S.carry);
        onEvent({ type: 'bite', i, n, x: px[i], y: py[i], z: pz[i] });
        if (--b.pierce <= 0) { _p.set(px[i], py[i], pz[i]); sim.projectiles.kill(b, _p); }
      }
    });
    sim.ordnance.forEachActive((o) => {
      if (o.owner === 'enemy') return;
      if (o.kind === 'missile' && !o.target) { // loosed with no lock, it turns for the drones once near them
        const i = meets(o.pos, _c.copy(o.pos).addScaledVector(o.vel, 0.9), 26);
        if (i >= 0) o.vel.lerp(_c.set(px[i], py[i], pz[i]).sub(o.pos).setLength(o.speed), 0.08).setLength(o.speed);
      }
      const i = meets(o.prev, o.pos, o.kind === 'missile' ? 1.5 : Math.max(2, o.fuse * 0.6));
      if (i < 0 || (o.kind === 'mine' && o.arm > 0)) return;
      _p.set(px[i], py[i], pz[i]);
      const n = o.blast > 0 ? blast(_p, o.blast, o.damage) : tear(i, o.damage, S.blastCarry);
      onEvent({ type: 'boom', x: _p.x, y: _p.y, z: _p.z, n, radius: o.blast || 14 });
      sim.ordnance.kill(o);
    });
  }
  /** A lance's beam, or an EMP, from the sim's own events. */
  function hear(events) {
    for (const e of events) {
      if (e.type === 'beam' && e.owner !== 'enemy') {
        const hit = [];
        for (let i = 0; i < N; i++) {
          if (!state[i]) continue;
          _a.set(px[i], py[i], pz[i]).sub(e.from);
          _b.copy(e.to).sub(e.from);
          const t = clamp(_a.dot(_b) / _b.lengthSq(), 0, 1);
          if (_a.addScaledVector(_b, -t).length() < S.hit + 7) hit.push([i, t]);
        }
        for (const [i, t] of hit) { kill(i, t * 0.25, -1); jolt(px[i], py[i], pz[i], 26, 30); }
      } else if (e.type === 'burst' && e.by === player.id && e.kind !== 'nova') { // a flak shell or a mine that went off by its own fuse
        const stats = player.secondaries.find((s) => s.id === e.kind)?.stats;
        const n = blast(e.pos, e.radius, stats?.damage ?? 30);
        onEvent({ type: 'boom', x: e.pos.x, y: e.pos.y, z: e.pos.z, n, radius: e.radius });
      } else if (e.type === 'burst' && e.kind === 'nova' && e.owner === 'player') blast(e.pos, e.radius, player.shield.novaDamage);
      else if (e.type === 'emp' && e.owner !== 'enemy') {
        near(e.pos.x, e.pos.y, e.pos.z, e.radius, (i) => { if (Math.hypot(px[i] - e.pos.x, py[i] - e.pos.y, pz[i] - e.pos.z) < e.radius) thrown[i] = Math.max(thrown[i], 3); });
      }
    }
  }

  /** A command drone is down: its drones lose their orders and fall away, breaking up as the news reaches them; the rest scatter. */
  function commandDown(c) {
    c.fell = swarm.time;
    onEvent({ type: 'commandDown', w: c.w, pos: c.pos.clone() });
    for (const i of slotOf[c.w]) {
      if (state[i] !== 1) continue;
      state[i] = 2;
      swarm.alive--;
      const d = Math.hypot(px[i] - c.pos.x, py[i] - c.pos.y, pz[i] - c.pos.z);
      wait[i] = d / 120; // when its lights go
      fuse[i] = wait[i] + (living().length ? rng.range(0.5, 2.4) : rng.range(1.2, 5)); // the last of them go out slower, to be watched
      vx[i] += rng.range(-12, 12); vy[i] += rng.range(-12, 12); vz[i] += rng.range(-12, 12);
    }
    if (!living().length) {
      swarm.done = true;
      swarm.shape = 'gone';
      onEvent({ type: 'over' });
      return;
    }
    swarm.shape = 'loose';
    swarm.act = 'form';
    swarm.t = 0;
    swarm.over = S.regroup;
    swarm.log.push([swarm.time, 'loose']);
  }

  /** The bar: each third a command drone and its drones. */
  swarm.bar = () => {
    let sum = 0;
    for (const c of swarm.commands) if (c.ship.alive) sum += S.share * (c.ship.dmg.hull / c.ship.dmg.hullMax) + (1 - S.share) * Math.min(1, flying(c.w).length / (N / 3));
    return sum / 3;
  };
  swarm.living = living;
  swarm.hear = hear;
  swarm.begin = begin;
  swarm.cageRadius = cageRadius;

  swarm.step = (dt) => {
    swarm.time += dt;
    swarm.t += dt;
    const f = player.flight, live = living();
    // the shape's clock
    if (!swarm.done) {
      if (swarm.shape === 'loose' || swarm.shape === 'arrive') {
        if (swarm.t >= swarm.over) begin(choose());
      } else if (swarm.act === 'form') {
        if (swarm.shape === 'guns' || swarm.shape === 'cage') at.lerp(f.position, 1 - Math.exp(-3 * dt));
        else if (swarm.shape === 'wall') { // still ahead of you as it forms
          _a.copy(f.position).addScaledVector(way, -S.wall.off);
          at.lerp(_a, 1 - Math.exp(-0.9 * dt));
          face(at, f.position);
        } else if (swarm.shape === 'spear') face(at, f.position);
        else if (swarm.shape === 'defend') at.copy(swarm.defended.pos);
        if (swarm.t >= swarm.over) { swarm.act = 'hold'; swarm.t = 0; beat = swarm.shape === 'wall' ? S.wall.every - S.wall.tell - S.wall.first : 0; onEvent({ type: 'formed', shape: swarm.shape }); }
      } else {
        const ended = HOLD[swarm.shape](dt), hold = S[swarm.shape].hold;
        at.addScaledVector(drift, dt);
        if (ended || swarm.t >= hold) begin(choose());
      }
    }
    if (swarm.done) due.length = 0;
    fireDue();
    // the command drones: lit or dark, hurt or guarded
    const K = Math.max(1, live.length);
    live.forEach((c, k) => {
      stepStaying(c.ship.dmg.staying, dt); // (the sim steps only its own boss's)
      const { ship } = c, m = Math.max(1, slotOf[c.w].length), left = flying(c.w).length;
      if (!c.bare && left <= (S.bare * N) / 3) { c.bare = true; onEvent({ type: 'bare', w: c.w }); }
      let round = 0;
      near(c.pos.x, c.pos.y, c.pos.z, S.command.cover, (i) => { if (state[i] === 1 && (px[i] - c.pos.x) ** 2 + (py[i] - c.pos.y) ** 2 + (pz[i] - c.pos.z) ** 2 < S.command.cover ** 2) round++; });
      c.lit = c.bare ? 1 : Math.max(round <= S.command.few ? 0.3 : 0, swarm.defended === c ? 0.3 : 0, c.lit - dt);
      ship.hidden = c.lit <= 0 || swarm.shape === 'arrive';
      c.prev.copy(c.pos);
      const guarded = swarm.shape === 'defend' && swarm.defended === c;
      if (swarm.shape === 'loose' || swarm.shape === 'arrive') { c.vel.multiplyScalar(Math.exp(-0.8 * dt)); c.pos.addScaledVector(c.vel, dt); }
      else if (swarm.act === 'form' && swarm.t < 0.8 && !guarded) { c.vel.multiplyScalar(Math.exp(-3 * dt)); c.pos.addScaledVector(c.vel, dt); } // it sends its drones off before it moves itself
      else if (guarded) { c.vel.lerp(drift, 1 - Math.exp(-2 * dt)); c.pos.addScaledVector(c.vel, dt); if (swarm.act === 'hold') at.copy(c.pos); }
      else {
        place(k, K, -1, m, c.w, _slot);
        _a.copy(_slot).sub(c.pos).multiplyScalar(2.4).add(drift).clampLength(0, swarm.shape === 'spear' ? 245 : c.bare ? S.command.bareSpeed : S.command.speed);
        c.vel.add(_a.sub(c.vel).clampLength(0, 260 * dt));
        c.pos.addScaledVector(c.vel, dt);
      }
      ship.flight.position.copy(c.pos);
      ship.flight.velocity.copy(c.vel);
      // Hurt to half its hull, it calls the rest back to it, once.
      if (!c.defended && ship.dmg.hull <= S.defend.at * ship.dmg.hullMax + 0.01 && swarm.shape !== 'loose') {
        c.defended = true;
        seal(ship.dmg.staying); // as at any boss's phase mark: nothing more for 5 s, while they come
        if (swarm.alive >= 24) begin('defend', c);
        c.lit = 1.2;
        onEvent({ type: 'defend', w: c.w });
      }
    });
    for (const c of swarm.commands) if (!c.ship.alive && c.fell < 0) commandDown(c);

    // the drones
    const ragged = S.ragged[clumsy()], top = swarm.shape === 'spear' && swarm.act === 'hold' ? 300 : S.top;
    const now = living(), kOf = [0, 0, 0], KK = Math.max(1, now.length);
    now.forEach((c, k) => { kOf[c.w] = k; });
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let i = 0; i < N; i++) {
      if (state[i] === 0) continue;
      ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i];
      tell[i] = Math.max(0, tell[i] - dt * 3.5);
      if (state[i] === 2) { // adrift: no engine, no orders
        wait[i] -= dt;
        fuse[i] -= dt;
        if (fuse[i] <= 0) { state[i] = 0; onEvent({ type: 'down', i, x: px[i], y: py[i], z: pz[i], vx: vx[i], vy: vy[i], vz: vz[i], delay: 0, by: -2 }); continue; }
      } else {
        const w = wing[i];
        if (thrown[i] > 0) { // off its place: it drifts and rights itself
          thrown[i] -= dt;
          const d = Math.exp(-1.6 * dt);
          vx[i] *= d; vy[i] *= d; vz[i] *= d;
        } else if (swarm.shape === 'loose' || swarm.shape === 'arrive') {
          const d = Math.exp(-0.7 * dt), a = swarm.time * 1.3 + i;
          vx[i] = vx[i] * d + jx[i] * 14 * dt + Math.cos(a) * 9 * dt; vy[i] = vy[i] * d + jy[i] * 14 * dt; vz[i] = vz[i] * d + jz[i] * 14 * dt + Math.sin(a) * 9 * dt;
        } else if (wait[i] > 0) {
          wait[i] -= dt;
          const d = Math.exp(-2.2 * dt);
          vx[i] *= d; vy[i] *= d; vz[i] *= d;
        } else {
          place(kOf[w], KK, rank[i], Math.max(1, slotOf[w].length), w, _slot);
          const wob = swarm.time * 0.9 + i;
          let ax = (_slot.x + jx[i] * ragged * (0.7 + 0.3 * Math.sin(wob)) - px[i]) * S.pull + drift.x, ay = (_slot.y + jy[i] * ragged * (0.7 + 0.3 * Math.cos(wob)) - py[i]) * S.pull + drift.y, az = (_slot.z + jz[i] * ragged - pz[i]) * S.pull + drift.z;
          const s = Math.hypot(ax, ay, az);
          if (s > top) { ax *= top / s; ay *= top / s; az *= top / s; }
          ax -= vx[i]; ay -= vy[i]; az -= vz[i];
          const q = Math.hypot(ax, ay, az), g = (swarm.shape === 'spear' ? 520 : S.accel) * dt;
          const u = q > g ? g / q : 1;
          vx[i] += ax * u; vy[i] += ay * u; vz[i] += az * u;
        }
      }
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      sx += px[i]; sy += py[i]; sz += pz[i]; n++;
    }
    // rocks part them
    if ((rocksT -= dt) <= 0) {
      rocksT = 0.25;
      rocks.length = 0;
      if (n) for (const r of sim.asteroids ?? []) if (r.alive && r.pos.distanceTo(swarm.bound) < swarm.reach + r.radius + 60) rocks.push(r);
    }
    for (const r of rocks) for (let i = 0; i < N; i++) {
      if (state[i] === 0) continue;
      const dx = px[i] - r.pos.x, dy = py[i] - r.pos.y, dz = pz[i] - r.pos.z, d2 = dx * dx + dy * dy + dz * dz, R = r.radius + 4;
      if (d2 >= R * R || d2 < 1e-6) continue;
      const s = R / Math.sqrt(d2);
      px[i] = r.pos.x + dx * s; py[i] = r.pos.y + dy * s; pz[i] = r.pos.z + dz * s;
    }
    if (n) {
      swarm.bound.set(sx / n, sy / n, sz / n);
      let far = 0;
      for (let i = 0; i < N; i++) if (state[i]) far = Math.max(far, (px[i] - swarm.bound.x) ** 2 + (py[i] - swarm.bound.y) ** 2 + (pz[i] - swarm.bound.z) ** 2);
      swarm.reach = Math.sqrt(far);
    } else swarm.reach = 0;
    index();
    takeFire();
    // an order's light: out through a command drone's own as it changes them
    for (let i = 0; i < N; i++) if (order_[i] > 0) order_[i] = Math.max(0, order_[i] - dt * 2.6);
    if (swarm.act === 'form' && swarm.t < 1.4) for (const c of now) for (const i of slotOf[c.w]) {
      if (state[i] !== 1) continue;
      const d = Math.hypot(px[i] - c.pos.x, py[i] - c.pos.y, pz[i] - c.pos.z), front = swarm.t * 260;
      if (d < front && d > front - 40) order_[i] = 1;
    }
    // one you fly into
    if (player.alive && !swarm.done && (bumped -= dt) <= 0) {
      const p = f.position;
      let i = -1;
      near(p.x, p.y, p.z, 7, (k) => { if (state[k] === 1 && (px[k] - p.x) ** 2 + (py[k] - p.y) ** 2 + (pz[k] - p.z) ** 2 < 36) i = k; });
      if (i >= 0) { bumped = S.bump.every; kill(i, 0, -1); strike(S.bump.damage, _b.set(0, 0, -1).applyQuaternion(f.quaternion), 'bump'); }
    }
  };
  return swarm;
}
