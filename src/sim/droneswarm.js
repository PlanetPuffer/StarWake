// The Swarm (docs/superpowers/specs/2026-12-24-swarm-design.md): a boss of some hundreds of drones flown as one weapon by
// three command drones. The drones are not ships: they are a formation, flat arrays of places, speeds, hulls and slots made
// once as it spawns, and one step for all of them. Only the command drones are ships (the boss's `bodies`, see the world's
// embody), so the bracket, the wing and every rule for a hit work on them as on any enemy. The world calls `step` once a
// step and asks `takeBolt`, `takeShot`, `blast`, `beam` and `stun` what your side's fire meets.
// Its shapes (the design's §5): the wall, the guns, the bombing run, the spear, the cage and Defend. Whom each is for is the
// shared rule's (bossquarry.js), but the cage, which is only ever for you.
import { Quaternion, Vector3 } from 'three';
import { leadTarget } from './ai.js';
import { markFor, pickGunMark, spend } from './bossquarry.js';
import { HYPERSPACE_TIME } from './hyperspace.js';
import { LAUNCH, createLaunchShip } from './launchship.js';

/** Every number of the fight. Damage is at sector 1's scale, times the boss's (world.js damageScale). */
export const SWARM = Object.freeze({
  drones: [[5, 180], [8, 225], [12, 270]], // how many, by sector, evenly between
  hull: 12, hit: 5.2,                      // a drone's hull (times the sector's) and how near a shot's line takes it
  cover: 34, few: 3,                       // with `few` or fewer drones within `cover` of a command drone, it stands in the open
  speed: 125, bareSpeed: 48,               // a command drone's, and once it stands bare
  share: 0.7,                              // of the boss bar, the command drones' part; the drones are the rest
  carry: 0.8, reach: 24, most: 9, cell: 0.5, // what a kill has left goes on to the next drone within `reach`, this share, at most so many; its cell goes up on that one, for `cell` of a drone's hull
  glance: 0.3,                             // a slug that has yet to glance on tears with this share of the carry: the glancing is its spread
  blastCarry: 0.9, blastMost: 22,          // a blast breaks the nearest of those in it, at most so many, and throws the rest
  jolt: 22, thrown: 1.1,                   // a hit throws the drones this near it off their places, for so long
  lance: 7,                                // the Lance's reach beyond a drone's own: two ranks of them
  stun: 3,                                 // an EMP leaves every drone in it loose so long
  form: [2.2, 2.6, 3.1],                   // seconds to change shape with three, two and one command drones left
  ragged: [1.2, 4, 7],                     // how far off its place a drone strays, the same
  lit: 1,                                  // a command drone stays lit so long after a change
  bare: 0.25,                              // with this share of its drones left or less, it is lit for good
  regroup: 3,                              // after a command drone falls, the rest are loose so long
  top: 175, accel: 330, pull: 3.2,         // a drone's flight
  wall: { hold: 6.4, off: 175, gap: 12.5, near: 110, close: 9, slide: 34, every: 2.7, first: 0.3, tell: 1, patch: 62, bolt: { speed: 135, damage: 18, radius: 3.8, life: 2.4 } },
  guns: { hold: 7.5, radius: 120, spin: 0.26, sweep: 2.6, shots: 22, tell: 0.5, reach: 420, bolt: { speed: 230, damage: 7, radius: 0.8, life: 1.8 } },
  // Three loops, one a command drone, `away` off its mark. Each dives in turn (`gap` apart) past it `off` to a side, and
  // from `lead` seconds after it straightens, or `drop` short of passing, lets its missiles go: each from a drone flying the
  // dive's line, `least` or more from the mark, so a missile always has its way to come.
  run: { hold: 11, gap: 1.7, speed: 165, away: 250, off: 42, loop: 34, lead: 0.4, drop: 190, least: 150, missiles: 4, missile: { speed: 95, turnRate: 1.2, life: 6, damage: 20 } },
  // Four vanes behind one point, `long` and `wide`: they draw back and light for `tell`, then charge at `speed`, bending after
  // their mark no faster than `turn` (radians a second). It meets a ship when a drone of it, at the charge, reaches within
  // `reach` of its hull. It `needs` so many drones.
  spear: { hold: 4.6, off: 240, tell: 1.3, speed: 235, turn: 0.244, damage: 48, long: 165, wide: 32, top: 300, accel: 520, reach: 6, needs: 40 },
  // A ball round you with one way out (`gap`, the half angle of the opening, radians), closing `from` → `to` while it follows
  // no faster than `follow`, firing in; in its last `all` seconds every gun lights, and shut it strikes you in it, if `shuts`
  // or more drones stand in their places round you. It is flown only with `needs` drones or more.
  cage: { hold: 6.2, from: 135, to: 44, follow: 58, every: 0.22, tell: 0.5, all: 2, gap: 0.6, damage: 45, shuts: 40, needs: 110, bolt: { speed: 170, damage: 4, radius: 0.8, life: 1.6 } },
  defend: { hold: 5.5, inner: 20, outer: 32, every: 0.75, tell: 0.5, needs: 24, form: 0.9, back: 22, bolt: { speed: 210, damage: 5, radius: 0.8, life: 2 } },
  wallNeeds: 50,                           // the wall needs so many drones
  bump: { damage: 5, every: 0.125 },       // a drone you fly into dies, and hurts you
  drift: { near: [0.5, 2.4], last: [1.2, 5], news: 120 }, // a leaderless drone's seconds adrift, and how fast the news reaches it
});

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** How many drones it has at sector `s`. */
export function droneCount(s) {
  const d = SWARM.drones;
  if (s <= d[0][0]) return d[0][1];
  for (let i = 1; i < d.length; i++) if (s <= d[i][0]) return Math.round(lerp(d[i - 1][1], d[i][1], (s - d[i - 1][0]) / (d[i][0] - d[i - 1][0])));
  return d[d.length - 1][1];
}

const CELL = 30, BUCKETS = 512, DUE = 64;
const UP = new Vector3(0, 1, 0), ALT = new Vector3(1, 0, 0), BACK = new Vector3(0, 0, -1);
const AXES = [new Vector3(0.25, 1, 0.1), new Vector3(1, 0.25, 0.35), new Vector3(-0.55, 0.35, 1)].map((v) => v.normalize()); // a guns ring's, a command drone's each
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _dir = new Vector3(), _slot = new Vector3(), _lead = new Vector3(), _p = new Vector3(), _v = new Vector3(), _q = new Quaternion();
const _u = new Vector3(), _r = new Vector3(), _s = new Vector3(); // the run's own, used inside place()

/** Rights and ups square to `f` (a unit vector). */
function frameOf(f, right, up) {
  right.crossVectors(Math.abs(f.y) > 0.95 ? ALT : UP, f).normalize();
  up.crossVectors(f, right).normalize();
}

const keyOf = (x, y, z) => ((x + 512) & 1023) | (((y + 512) & 1023) << 10) | (((z + 512) & 1023) << 20);
const bucketOf = (key) => Math.imul(key, 0x9e3779b1) >>> 23;
const anywhere = () => true;
const SHAPES = Object.freeze(['wall', 'guns', 'run', 'spear', 'cage']), GOLDEN = 2.399963;
const NOTHING = Object.freeze([]);

/**
 * The Swarm of boss `boss` (its bodies the three command drones, arrived or arriving) at sector `sector`, its draws from
 * `rng`, its own stream. `io` is what it needs of the world: `rocks` (the field's), `damageScale(boss)`, `harm(id,
 * amount)` (what your side did to it, for whom it goes for), `hurt(ship, amount, dir)` (it meets a ship), `goesOff(o, at)` (a shot
 * with a blast goes off) and `emit(event)`.
 */
export function createDroneSwarm(sim, boss, { sector, rng, io }) {
  const S = SWARM, N = droneCount(sector), player = sim.player, tough = sim.difficulty.hull;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N); // where each drone is…
  const ox = new Float32Array(N), oy = new Float32Array(N), oz = new Float32Array(N); // …was a step ago…
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N); // …and how it moves
  const hp = new Float32Array(N), wait = new Float32Array(N), thrown = new Float32Array(N); // hull; seconds till it leaves for its place; seconds it is thrown off it
  const jx = new Float32Array(N), jy = new Float32Array(N), jz = new Float32Array(N); // its own stray
  const tell = new Float32Array(N), fuse = new Float32Array(N); // its gun's light, 0 to 1; adrift, its seconds till it breaks up
  const news = new Float32Array(N); // adrift, its seconds till the news reaches it and its lights go out; below 0, how long they have been out
  const told = new Float32Array(N); // how long its gun has been lit without a break: it fires only after the whole tell
  const state = new Uint8Array(N), wing = new Uint8Array(N), rank = new Uint16Array(N); // 0 dead, 1 flying, 2 adrift, 3 in its cell on the launch ship; whose; its place in the shape
  const lists = [0, 1, 2].map(() => new Uint16Array(N)), counts = [0, 0, 0]; // each wing's drones in the shape
  // The grid your fire asks: each bucket's first drone, each drone's next and its cell.
  const head = new Int32Array(BUCKETS), next = new Int32Array(N), cellOf = new Int32Array(N), found = new Int32Array(N);
  const nearest = new Int32Array(S.blastMost), nearestD = new Float32Array(S.blastMost);
  // Shots to come: a gun lights, and `tell` later it fires, if it still stands in its place.
  const dueI = new Int32Array(DUE), dueAt = new Float32Array(DUE), dueBolt = new Array(DUE).fill(null);
  let due = 0;

  const s = {
    N, px, py, pz, ox, oy, oz, vx, vy, vz, state, wing, tell, thrown, hp, news,
    shape: 'arrive', act: 'form', t: 0, over: LAUNCH.gone, time: 0, called: -Infinity, alive: N, killed: 0, shots: 0, done: false, spent: false,
    at: new Vector3(), way: new Vector3(0, 0, 1), right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0), bound: new Vector3(), reach: 0,
    commands: [], guarded: null, mark: null, used: { wall: 0, guns: 0, run: 0, spear: 0, cage: 0 }, boss,
    launch: null, // the ship that brings it (launchship.js), till it has gone; `called`: when it was last told to change
    paths: [], gap: new Vector3(0, 0, -1), radius: 0, // the bombing run's, a wing's each; the cage's way out and its size
  };
  const { at, way, right, up } = s;
  const drift = new Vector3(), markPos = new Vector3(), markVel = new Vector3();
  let last = null, beat = 0, phase = 0, litX = 0, litY = 0, bumped = 0, rocksIn = 0;
  const rocks = [], kOf = [0, 0, 0], weights = new Float64Array(SHAPES.length);
  const gapRight = new Vector3(), gapUp = new Vector3();
  let youMet = false, mateMet = false; // the spear has met each, this charge
  s.paths = [0, 1, 2].map(() => ({ head: new Vector3(), dive: new Vector3(), exit: new Vector3(), side: 1, starts: 0, length: 0, dived: false, said: false, dropped: 0 }));

  s.commands = boss.split.bodies.map((ship, w) => {
    const c = { ship, w, lit: 0, bare: false, defended: false, rides: true, pos: ship.flight.position.clone(), vel: new Vector3(), fell: false, sights: null };
    c.sights = (f) => f.position.distanceTo(c.pos) < S.guns.reach; // its drones' guns reach so far
    return c;
  });

  // Side-on to where it looks, its bow to one hand or the other.
  s.launch = createLaunchShip(N, boss.flight.position, _q.setFromAxisAngle(UP, rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2).premultiply(boss.flight.quaternion), boss.side);
  for (let i = 0; i < N; i++) {
    wing[i] = i % 3;
    state[i] = 3;
    hp[i] = S.hull * tough;
    s.launch.cell(i, _p);
    px[i] = ox[i] = _p.x;
    py[i] = oy[i] = _p.y;
    pz[i] = oz[i] = _p.z;
    const a = rng.range(0, 6.283), z = rng.range(-1, 1), r = Math.sqrt(1 - z * z);
    jx[i] = r * Math.cos(a); jy[i] = r * Math.sin(a); jz[i] = z;
  }
  // What it does that is to be heard (`what`), each where it is (`pos`) and for how long (`lasts`; an order has none): its launch ship
  // jumping in, a rack of it beginning to empty (`rack`, 0 the bow's) and its jumping out; its drones' lights going out in
  // a wave from a command drone that fell (`last`: the end of it); and an order to `change` shape.
  // The rest is its attacks: `mate`, when one is meant for a wingman.
  const say = (what, pos, more) => io.emit({ type: 'swarm', what, pos: pos.clone(), ...more });
  say('jumpIn', s.launch.flight.position, { lasts: HYPERSPACE_TIME });
  for (const c of s.commands) {
    c.ship.brought = s.launch; // drawn sliding in with it
    ride(c);
  }
  at.copy(boss.flight.position);
  s.bound.copy(at);
  s.reach = 200;

  let living = 3;
  const clumsy = () => 3 - living;
  const countLiving = () => {
    living = 0;
    for (const c of s.commands) if (c.ship.alive) kOf[c.w] = living++;
  };

  /** Where you are to it: where you were last seen, while it cannot see you. */
  const youAt = () => (player.unseen ? sim.lastSeen : player.flight.position);

  /** Every drone flying takes its place in the shape to come, its neighbours still beside it; the farther back, the later it leaves. */
  function deal(slow) {
    counts[0] = counts[1] = counts[2] = 0;
    for (let i = 0; i < N; i++) if (state[i] === 1) lists[wing[i]][counts[wing[i]]++] = i;
    for (let w = 0; w < 3; w++) for (let j = 0; j < counts[w]; j++) {
      const i = lists[w][j];
      rank[i] = j;
      wait[i] = (j / counts[w]) * 0.75 * slow + rng.range(0, 0.12);
      told[i] = 0;
    }
  }

  function face(from, to) {
    way.copy(to).sub(from);
    if (way.lengthSq() < 1e-6) way.set(0, 0, 1);
    way.normalize();
    frameOf(way, right, up);
  }

  // ---- whom a shape is for: the shared rule for bosses (bossquarry.js)
  const asked = { seen: true, may: anywhere, held: true };
  /** Where the ship this shape is on is now, into `markPos` and `markVel`; unseen, where you were last seen. */
  function findMark() {
    asked.seen = player.alive && !player.unseen;
    const who = markFor(boss, sim, 'shape', asked);
    s.mark = who;
    if (who) {
      markPos.copy(who.flight.position);
      markVel.copy(who.flight.velocity);
    } else {
      markPos.copy(sim.lastSeen);
      markVel.set(0, 0, 0);
    }
  }

  const mateOf = (who) => (who === player ? undefined : who.id);
  /** One blow of your side's at `pos`, before which `was` drones had fallen. */
  const sayHit = (pos, was) => say('hit', pos, { downed: s.killed - was });

  /** What to fly next: never the same twice, the one it has used least and that suits what its mark is doing. */
  function choose() {
    const pace = markVel.length() / sim.playerParams.maxSpeed, far = markPos.distanceTo(s.bound) > 420, slow = pace < 0.7;
    weights[0] = s.alive >= S.wallNeeds ? 1.1 + (pace > 0.8 ? 0.8 : 0) + (far ? 1 : 0) : 0;
    weights[1] = 1 + (pace < 0.8 ? 0.5 : 0);
    weights[2] = 1 + (far ? 0.6 : 0);
    weights[3] = s.alive >= S.spear.needs && last !== 'cage' ? 0.9 + (slow ? 1 : 0) : 0;
    weights[4] = s.alive >= S.cage.needs && living >= 2 && last !== 'spear' && player.alive ? 0.9 + (slow ? 0.8 : 0) : 0;
    let sum = 0;
    for (let i = 0; i < SHAPES.length; i++) sum += weights[i] = SHAPES[i] === last ? 0 : weights[i] / (1 + 1.5 * s.used[SHAPES[i]]);
    let x = rng.next() * sum;
    for (let i = 0; i < SHAPES.length; i++) if (weights[i] > 0 && (x -= weights[i]) <= 0) return SHAPES[i];
    return 'guns';
  }

  /** The bombing run's loops: one to each command drone, out where the swarm is, round its mark. */
  function plotRuns() {
    const R = S.run;
    _dir.copy(s.bound).sub(markPos);
    if (_dir.lengthSq() < 1) _dir.copy(BACK).applyQuaternion(player.flight.quaternion);
    _dir.normalize();
    frameOf(_dir, _a, _b);
    for (const c of s.commands) {
      if (!c.ship.alive) continue;
      const p = s.paths[c.w], k = kOf[c.w], turn = (k / living) * Math.PI * 2 + rng.range(-0.3, 0.3);
      p.head.copy(markPos).addScaledVector(_dir, R.away).addScaledVector(_a, Math.cos(turn) * 130).addScaledVector(_b, 45 + Math.sin(turn) * 80);
      p.side = rng.chance(0.5) ? 1 : -1;
      p.starts = k * R.gap;
      p.dived = p.said = false;
      p.dropped = 0;
    }
  }

  /** Path `p`'s dive line, drawn as it begins: past where its mark will be. */
  function aimRun(p) {
    const R = S.run, t = p.head.distanceTo(markPos) / R.speed;
    _a.copy(markPos).addScaledVector(markVel, t * 0.85);
    frameOf(_dir.copy(_a).sub(p.head).normalize(), _b, _c);
    _a.addScaledVector(_b, p.side * R.off).addScaledVector(_c, R.off * 0.35);
    p.dive.copy(_a).sub(p.head);
    p.length = p.dive.length();
    p.dive.normalize();
    p.exit.copy(p.dive).multiplyScalar(0.55).addScaledVector(_b, p.side * 0.75).addScaledVector(_c, 0.55).normalize();
    p.dived = true;
  }

  /** The point `u` along path `p`, into `out`: under 0 (or before it dives) round and round where it gathers, nose to tail. */
  function along(p, u, out) {
    if (!p.dived || u < 0) {
      const R = S.run.loop, turn = u / R;
      frameOf(_u.copy(markPos).sub(p.head).normalize(), _r, _s);
      return out.copy(p.head).addScaledVector(_r, Math.sin(turn) * R).addScaledVector(_s, R - Math.cos(turn) * R);
    }
    if (u <= p.length) return out.copy(p.head).addScaledVector(p.dive, u);
    const past = u - p.length, bend = Math.min(1, past / 130);
    return out.copy(p.head).addScaledVector(p.dive, p.length + past * (1 - 0.5 * bend)).addScaledVector(p.exit, past * bend * 0.8);
  }

  /** The cage's opening: a little off your nose, where you can see it. */
  function openGap() {
    _a.copy(BACK).applyQuaternion(player.flight.quaternion);
    frameOf(_a, _b, _c);
    const round = rng.range(0, Math.PI * 2), off = rng.range(0.7, 1.3);
    s.gap.copy(_a).multiplyScalar(Math.cos(off)).addScaledVector(_b, Math.sin(off) * Math.cos(round)).addScaledVector(_c, Math.sin(off) * Math.sin(round));
    frameOf(s.gap, gapRight, gapUp);
  }

  /** Begin `shape` (or, with no shape given, the next): every command drone lit, every drone given its place. */
  function begin(shape = null, guarded = null) {
    spend(boss, 'shape');
    findMark();
    shape ??= choose();
    if (shape === 'cage') { // only ever yours, whoever the rule picked
      spend(boss, 'shape');
      s.mark = player;
      markPos.copy(youAt());
    }
    if (shape !== 'defend') {
      s.used[shape]++;
      last = shape;
    }
    s.shape = shape;
    s.act = 'form';
    s.t = 0;
    s.called = s.time;
    s.guarded = guarded;
    s.over = shape === 'defend' ? S.defend.form + 0.25 * clumsy() : S.form[clumsy()];
    beat = 0;
    phase = 0;
    due = 0;
    deal(shape === 'defend' ? 0.35 : 1 + 0.25 * clumsy());
    drift.set(0, 0, 0);
    if (shape === 'wall') { // across its mark's way
      _dir.copy(markVel);
      if (_dir.lengthSq() < 100) _dir.copy(BACK).applyQuaternion((s.mark ?? player).flight.quaternion);
      _dir.normalize();
      _a.copy(s.bound).sub(markPos).normalize();
      if (_dir.dot(_a) < 0.2) _dir.lerp(_a, 0.5).normalize(); // it is leaving: round ahead of it, by the near side
      at.copy(markPos).addScaledVector(_dir, S.wall.off + 40);
      face(at, markPos);
    } else if (shape === 'spear') {
      _dir.copy(s.bound).sub(markPos);
      if (_dir.lengthSq() < 1) _dir.copy(BACK);
      at.copy(markPos).addScaledVector(_dir.normalize(), S.spear.off + 40);
      face(at, markPos);
      youMet = mateMet = false;
    } else if (shape === 'run') {
      plotRuns();
      at.copy(markPos);
    } else if (shape === 'cage') {
      openGap();
      s.radius = S.cage.from;
      at.copy(markPos);
    } else if (shape === 'guns') at.copy(markPos);
    else at.copy(guarded.pos);
    if (!guarded) for (const c of s.commands) c.lit = s.over + S.lit;
    say('change', at, { shape, id: s.commands.find((c) => c.ship.alive)?.ship.id }); // a command drone calls it
  }

  /** Drone `j` of `m` of wing `w` (the `k`th of `living`): its place in the shape now, into `out`. `j` -1: its command drone's own. */
  function place(k, j, m, w, out) {
    switch (s.shape) {
      case 'wall': {
        const g = S.wall.gap, cells = Math.ceil(m / 2), wide = Math.max(2, Math.round(Math.sqrt(cells / 1.15))), high = Math.ceil(cells / wide);
        const x0 = (k - (living - 1) / 2) * (wide * g + g * 0.35);
        if (j < 0) return out.copy(at).addScaledVector(right, x0).addScaledVector(up, (k % 2 ? 0.8 : -0.6) * g).addScaledVector(way, -20);
        const c = j >> 1, row = Math.floor(c / wide), col = row % 2 ? wide - 1 - (c % wide) : c % wide, back = j % 2;
        const x = x0 + (col - (wide - 1) / 2 + back * 0.5) * g, y = (row - (high - 1) / 2 + back * 0.5) * g;
        return out.copy(at).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(way, x * x * 0.0016 - back * 9);
      }
      case 'guns': {
        const r = S.guns.radius + 14 * k, axis = AXES[w], a = ((j < 0 ? m * 0.5 : j) / m) * Math.PI * 2 * 0.96 + s.time * S.guns.spin * (k % 2 ? -1 : 1) + k;
        frameOf(axis, _a, _b);
        const two = j < 0 ? 0 : j % 2 ? 4.5 : -4.5;
        return out.copy(at).addScaledVector(_a, Math.cos(a) * (r + two)).addScaledVector(_b, Math.sin(a) * (r + two)).addScaledVector(axis, j < 0 ? 9 : (j % 4 < 2 ? 5 : -5));
      }
      case 'run': {
        const p = s.paths[w], held = s.act === 'hold' && s.t >= p.starts, back = (j < 0 ? Math.ceil(m / 3) + 1 : Math.floor(j / 3)) * 10.5;
        const u = held && p.dived ? (s.t - p.starts) * S.run.speed - back : -back - ((s.time * 60) % (S.run.loop * Math.PI * 2));
        along(p, u, out);
        if (j < 0) return out;
        const o = (j % 3) * 2.094 + back * 0.03;
        frameOf(_u.copy(p.dived ? p.dive : way), _r, _s);
        return out.addScaledVector(_r, Math.cos(o) * 7).addScaledVector(_s, Math.sin(o) * 7);
      }
      case 'spear': {
        const P = S.spear;
        if (j < 0) return out.copy(at).addScaledVector(way, -P.long - 16 - 12 * k).addScaledVector(right, (k - (living - 1) / 2) * 16);
        const n = j * living + k, q = n >> 2, u = (q + 0.5) / Math.ceil((m * living) / 4); // four flat vanes that meet in a point
        const z = Math.sqrt(u) * P.long, r = 2 + P.wide * Math.sqrt(u) * ((q * 0.618) % 1), a = (n % 4) * (Math.PI / 2) + s.time * 0.45;
        return out.copy(at).addScaledVector(way, -z).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
      }
      case 'cage': { // a ball about its opening, so the way out holds still while the rest turns
        const M = m * living, n = (j < 0 ? m * 0.5 : j) + k * m, lip = Math.cos(S.cage.gap);
        const z = lip - ((lip + 1) * (n + 0.5)) / M, r = Math.sqrt(1 - z * z), a = n * GOLDEN + s.time * 0.22, R = j < 0 ? s.radius + 13 : s.radius;
        return out.copy(at).addScaledVector(s.gap, z * R).addScaledVector(gapRight, Math.cos(a) * r * R).addScaledVector(gapUp, Math.sin(a) * r * R);
      }
      case 'defend': {
        const g = s.guarded;
        if (j < 0) {
          if (w === g.w) return out.copy(at);
          _a.copy(g.pos).sub(youAt()).normalize();
          frameOf(_a, _b, _c);
          return out.copy(at).addScaledVector(_a, 52).addScaledVector(_b, k % 2 ? 26 : -26);
        }
        const D = S.defend, M = m * living, n = j + k * m, inside = n % 3 === 0;
        const shell = inside ? D.inner : D.outer * Math.max(0.75, Math.sqrt(M / 180)), q = inside ? n / 3 : n - n / 3, Q = inside ? M / 3 : (2 * M) / 3;
        const z = clamp(1 - (2 * (q + 0.5)) / Q, -1, 1), r = Math.sqrt(1 - z * z), a = Math.acos(z) * Math.sqrt(Q * Math.PI) + s.time * (inside ? -0.9 : 0.6);
        return out.copy(at).addScaledVector(ALT, Math.cos(a) * r * shell).addScaledVector(UP, z * shell).addScaledVector(BACK, -Math.sin(a) * r * shell);
      }
      default: return out.copy(at);
    }
  }

  // ---- its guns
  const fit = (i) => state[i] === 1 && thrown[i] <= 0;

  /** Drone `i` fires `bolt` along `dir`. */
  function shoot(i, dir, bolt) {
    _p.set(px[i], py[i], pz[i]);
    _v.copy(dir).multiplyScalar(bolt.speed);
    const source = s.commands[wing[i]].ship.id;
    if (!sim.projectiles.spawn({ pos: _p, vel: _v, damage: bolt.damage * io.damageScale(boss), owner: 'enemy', life: bolt.life, radius: bolt.radius, damageKind: 'energy', source })) return false;
    s.shots++;
    tell[i] = 1;
    return true;
  }

  /** Whom drone `i`'s gun is on, or null with nobody it can see. */
  function gunMark(i) {
    const who = s.shape === 'cage' ? player : s.commands[wing[i]].ship.ai.quarry ?? player; // the cage is only yours
    return who.alive && !who.unseen ? who : null;
  }
  /** Whether a gun lit now fires, `seconds` on, before the shape breaks up. */
  const intime = (seconds) => s.t + seconds < S[s.shape].hold;
  /** Drone `i`'s gun lights, to fire after `seconds`. */
  function sayLight(i, seconds) {
    const who = intime(seconds) ? gunMark(i) : null;
    if (who) say('light', droneAt(i, _p), { mate: mateOf(who) });
  }

  /** Drone `i` fires `bolt` at its command drone's mark, led. */
  function shootAtMark(i, bolt) {
    const who = gunMark(i);
    if (!who) return;
    _p.set(px[i], py[i], pz[i]);
    const to = leadTarget(_p, who.flight.position, who.flight.velocity, bolt.speed, _lead) ?? who.flight.position;
    if (shoot(i, _dir.copy(to).sub(_p).normalize(), bolt)) say('shot', _p);
  }

  /** Drone `i`, if it stands in its place, lights its gun to fire `bolt` after `seconds`. */
  function warn(i, bolt, seconds) {
    if (due >= DUE || !fit(i)) return;
    dueI[due] = i;
    dueAt[due] = s.time + seconds;
    dueBolt[due] = bolt;
    due++;
    sayLight(i, seconds);
  }

  function fireDue() {
    for (let k = due - 1; k >= 0; k--) {
      const i = dueI[k], ready = fit(i);
      if (ready && s.time < dueAt[k]) {
        tell[i] = Math.max(tell[i], 1 - (dueAt[k] - s.time) / S.defend.tell);
        continue;
      }
      if (ready) shootAtMark(i, dueBolt[k]);
      due--;
      dueI[k] = dueI[due];
      dueAt[k] = dueAt[due];
      dueBolt[k] = dueBolt[due];
    }
  }

  // ---- what each shape does while it holds; true when it has done
  function holdWall(dt) {
    const W = S.wall;
    _a.copy(markPos).sub(at);
    const off = _a.dot(way), sx = _a.dot(right), sy = _a.dot(up), slide = Math.hypot(sx, sy);
    drift.copy(way).multiplyScalar(off > W.near ? W.close : 0);
    if (slide > 1) drift.addScaledVector(right, (sx / slide) * Math.min(W.slide, slide)).addScaledVector(up, (sy / slide) * Math.min(W.slide, slide));
    beat += dt;
    const cycle = beat % W.every, lighting = cycle > W.every - W.tell;
    if (off < -10) return true; // its mark is through it
    const lights = lighting && !phase;
    if (lights) { // the stretch that lights is the stretch that fires
      phase = 1;
      litX = sx; litY = sy;
    }
    const fire = !lighting && phase === 1;
    if (fire) phase = 0;
    if (!lighting && !fire) return false;
    const who = s.mark ?? player, blind = !who.alive || who.unseen; // it holds its fire at what it cannot see
    const shots = s.shots;
    _c.copy(at).addScaledVector(right, litX).addScaledVector(up, litY);
    let lit = 0;
    const glow = 0.25 + 0.75 * ((cycle - (W.every - W.tell)) / W.tell);
    for (let i = 0; i < N; i++) {
      if (!fit(i) || blind) { told[i] = 0; continue; }
      const x = px[i] - at.x, y = py[i] - at.y, z = pz[i] - at.z;
      const u = x * right.x + y * right.y + z * right.z - litX, v = x * up.x + y * up.y + z * up.z - litY;
      const inside = u * u + v * v < W.patch * W.patch;
      if (lighting) {
        told[i] = inside ? told[i] + dt : 0;
        if (inside) {
          tell[i] = Math.max(tell[i], glow);
          lit++;
        }
      } else {
        if (inside && told[i] > W.tell - 2 * dt) shoot(i, way, W.bolt);
        told[i] = 0;
      }
    }
    if (lights && lit > 0 && intime(W.tell)) say('lights', _c, { mate: mateOf(who) });
    if (s.shots > shots) say('volley', _c, { mate: mateOf(who) });
    return false;
  }

  function holdGuns(dt) {
    const G = S.guns;
    drift.copy(markPos).sub(at).multiplyScalar(1.6).clampLength(0, 100);
    beat += dt;
    const each = Math.max(1, Math.round(N / G.shots)), run = (beat % G.sweep) / G.sweep, was = (((beat - dt) % G.sweep + G.sweep) % G.sweep) / G.sweep;
    for (const c of s.commands) { // a light runs round each ring; the drones it passes fire
      if (!c.ship.alive) continue;
      const list = lists[c.w], m = counts[c.w];
      for (let n = 0; n < m; n++) {
        const i = list[n];
        if (rank[i] % each) continue;
        if (!fit(i)) { told[i] = 0; continue; }
        const u = n / m, ahead = ((((u - run) % 1) + 1) % 1) * G.sweep;
        if (ahead < G.tell) {
          if (told[i] === 0 && ahead > G.tell - 2 * dt) sayLight(i, G.tell);
          tell[i] = Math.max(tell[i], 1 - ahead / G.tell);
          told[i] += dt;
        }
        if (was <= run ? u > was && u <= run : u > was || u <= run) {
          if (told[i] > G.tell - 2 * dt) shootAtMark(i, G.bolt);
          told[i] = 0;
        }
      }
    }
    return false;
  }

  function holdDefend(dt) {
    const D = S.defend, g = s.guarded;
    drift.copy(g.pos).sub(youAt()).normalize().multiplyScalar(D.back); // it backs away with what it guards
    beat += dt;
    if (beat > D.every) {
      beat = 0;
      warn(Math.floor(rng.next() * N), D.bolt, D.tell);
    }
    return !g.ship.alive;
  }

  function holdRun() {
    const R = S.run, who = s.mark ?? player, blind = !who.alive || who.unseen;
    let left = false;
    for (const c of s.commands) {
      if (!c.ship.alive) continue;
      const p = s.paths[c.w];
      if (s.t < p.starts) { left = true; continue; }
      if (!p.dived) aimRun(p);
      if (!p.said && !blind && p.dropped < R.missiles) { // or as soon as it sees its mark
        p.said = true;
        say('dive', p.head, { mate: mateOf(who) });
      }
      const run = (s.t - p.starts) * R.speed, list = lists[c.w], m = counts[c.w];
      if (run - (m / 3) * 10.5 < p.length + 120) left = true; // its tail is not yet by
      for (let n = 0; n < m; n++) if (fit(list[n])) tell[list[n]] = Math.max(tell[list[n]], 0.35); // the whole stream that dives shows it
      // So many drones apart, one lets a missile go.
      const first = Math.max(R.lead * R.speed, p.length - R.drop);
      while (p.dropped < R.missiles && run >= first + p.dropped * (m / 3 / R.missiles) * 10.5) {
        const i = blind ? -1 : bearer(list, m, Math.floor((p.dropped * m) / R.missiles), p.dive, who);
        if (i < 0 && !blind && run < p.length) break; // none flies straight and far enough off yet: it waits
        p.dropped++;
        if (i >= 0) launch(i, p.dive, who);
      }
    }
    return !left;
  }

  /** A drone of `list`'s `m`, from the `from`th on, that may let a missile go at `who`: on the dive line `dir`, far enough off; -1 none. */
  function bearer(list, m, from, dir, who) {
    const R = S.run, to = who.flight.position;
    for (let k = 0; k < m; k++) {
      const i = list[(from + k) % m];
      if (!fit(i) || gap2(i, to.x, to.y, to.z) < R.least * R.least) continue;
      const along = vx[i] * dir.x + vy[i] * dir.y + vz[i] * dir.z;
      if (along > 0 && along * along > 0.8 * (vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i])) return i;
    }
    return -1;
  }

  /** Drone `i` lets a homing missile go along `dir` at `who`. */
  function launch(i, dir, who) {
    const M = S.run.missile, pos = droneAt(i, new Vector3()), source = s.commands[wing[i]].ship.id;
    if (!sim.ordnance.spawn({
      kind: 'missile', salvo: true, pos, vel: _v.copy(dir).multiplyScalar(M.speed), damage: M.damage * io.damageScale(boss), life: M.life,
      turnRate: M.turnRate, speed: M.speed, target: who, targetId: who.id, owner: 'enemy', damageKind: 'explosive', source,
    })) return;
    tell[i] = 1;
    io.emit({ type: 'missile', pos, mouths: [pos], count: 1, homing: true, owner: 'enemy', friendly: false });
    say('drop', pos);
  }

  /** Whether a drone of the charging spear has reached ship `e`. */
  function speared(e) {
    const P = S.spear, p = e.flight.position, reach = e.radius + P.reach, n = gather(p.x, p.y, p.z, reach), least = (P.speed / 2) ** 2;
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (fit(i) && gap2(i, p.x, p.y, p.z) < reach * reach && vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i] > least) return true;
    }
    return false;
  }

  /** The spear runs through `e`. */
  const gore = (e) => {
    io.hurt(e, S.spear.damage * io.damageScale(boss), _b.copy(way).negate());
    say('gore', e.flight.position, { mate: mateOf(e) });
  };

  function holdSpear(dt) {
    const P = S.spear;
    if (s.t < P.tell) { // it draws back, and all of it lights
      const u = s.t / P.tell;
      for (let i = 0; i < N; i++) if (state[i] === 1) tell[i] = Math.max(tell[i], 0.3 + 0.6 * u);
      face(at, _a.copy(markPos).addScaledVector(markVel, 0.9));
      drift.copy(way).multiplyScalar(-26);
      return false;
    }
    _a.copy(markPos).sub(at);
    if (_a.dot(way) > 0) { // it leans after its mark, no more than `turn`
      _a.normalize();
      const angle = way.angleTo(_a);
      if (angle > 1e-4) way.lerp(_a, Math.min(1, (P.turn * dt) / angle)).normalize();
      frameOf(way, right, up);
    }
    drift.copy(way).multiplyScalar(P.speed);
    for (let i = 0; i < N; i++) if (state[i] === 1) tell[i] = Math.max(tell[i], 0.55);
    if (!youMet && player.alive && speared(player)) {
      youMet = true;
      gore(player);
    }
    if (!mateMet && s.mark && s.mark !== player && s.mark.alive && speared(s.mark)) {
      mateMet = true;
      gore(s.mark);
    }
    return false;
  }

  /** How many drones stand in their places within `r` of the shape's middle. */
  function standing(r) {
    let n = 0;
    for (let i = 0; i < N; i++) if (fit(i) && gap2(i, at.x, at.y, at.z) < r * r) n++;
    return n;
  }

  function holdCage(dt) {
    const C = S.cage;
    s.radius = lerp(C.from, C.to, clamp(s.t / (C.hold - 0.8), 0, 1));
    _a.copy(youAt()).sub(at);
    if (s.t > 0.4 && _a.length() > s.radius + 22) return true; // you are out
    drift.copy(_a).multiplyScalar(2).clampLength(0, C.follow);
    if (s.t > C.hold - C.all) for (let i = 0; i < N; i++) if (fit(i)) tell[i] = Math.max(tell[i], 0.6);
    beat += dt;
    if (beat > C.every && s.t < C.hold - 1) {
      beat = 0;
      warn(Math.floor(rng.next() * N), C.bolt, C.tell);
    }
    if (s.t < C.hold - 0.3) return false;
    if (player.alive && player.flight.position.distanceTo(at) <= s.radius && standing(s.radius + 20) >= C.shuts) {
      io.hurt(player, C.damage * io.damageScale(boss), _b.copy(_a).normalize()); // shut
      say('shut', player.flight.position);
    }
    return true;
  }

  // ---- the grid, and damage
  const deaf = () => boss.arrival > 0; // nothing hurts it while it is still jumping in
  const _spent = new Vector3();
  /** Whether drone `i` is out in the open, for your side's fire to meet: not dead, and not in its cell. */
  const out = (i) => state[i] === 1 || state[i] === 2;
  function index() {
    head.fill(-1);
    for (let i = 0; i < N; i++) {
      if (!out(i)) continue;
      const key = keyOf(Math.floor(px[i] / CELL), Math.floor(py[i] / CELL), Math.floor(pz[i] / CELL)), b = bucketOf(key);
      cellOf[i] = key;
      next[i] = head[b];
      head[b] = i;
    }
  }

  /** The drones whose cells reach within `r` of (x, y, z), into `found`; how many. */
  function gather(x, y, z, r) {
    let n = 0;
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) {
      for (let b = Math.floor((y - r) / CELL); b <= Math.floor((y + r) / CELL); b++) {
        for (let c = Math.floor((z - r) / CELL); c <= Math.floor((z + r) / CELL); c++) {
          const key = keyOf(a, b, c);
          for (let i = head[bucketOf(key)]; i >= 0; i = next[i]) if (cellOf[i] === key && state[i] !== 0) found[n++] = i;
        }
      }
    }
    return n;
  }

  const gap2 = (i, x, y, z) => (px[i] - x) ** 2 + (py[i] - y) ** 2 + (pz[i] - z) ** 2;

  /** The nearest drone within `reach` of drone `i`, or -1. */
  function nextTo(i, reach) {
    const n = gather(px[i], py[i], pz[i], reach);
    let who = -1, best = reach * reach;
    for (let k = 0; k < n; k++) {
      const j = found[k], d = gap2(j, px[i], py[i], pz[i]);
      if (j !== i && state[j] !== 0 && d < best) { best = d; who = j; }
    }
    return who;
  }

  function kill(i) {
    if (state[i] === 0) return;
    if (state[i] === 1) s.alive--;
    state[i] = 0;
    s.killed++;
  }

  /** Throw the drones within `reach` of (x, y, z) off their places. */
  function jolt(x, y, z, reach, push) {
    const n = gather(x, y, z, reach);
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (state[i] !== 1) continue;
      const dx = px[i] - x, dy = py[i] - y, dz = pz[i] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d >= reach) continue;
      const f = (push * (1 - (0.6 * d) / reach)) / Math.max(d, 1);
      vx[i] += dx * f; vy[i] += dy * f; vz[i] += dz * f;
      thrown[i] = Math.max(thrown[i], S.thrown * (1 - (0.5 * d) / reach));
    }
  }

  /** `amount` lands on drone `i`, and what it does not need goes on to the next: a big hit tears a hole, a small one takes a drone. */
  function tear(i, amount, carry) {
    let left = amount, k = i, n = 0;
    const x = px[i], y = py[i], z = pz[i];
    while (k >= 0 && left > 0.5 && n < S.most) {
      if (hp[k] <= left) {
        left = (left - hp[k]) * carry + S.cell * S.hull * tough;
        const on = nextTo(k, S.reach);
        kill(k);
        k = on;
        n++;
      } else {
        hp[k] -= left;
        thrown[k] = Math.max(thrown[k], S.thrown * 1.4); // out of its place
        const a = n * 2.4 + k;
        vx[k] += Math.cos(a) * 40; vy[k] += Math.sin(a) * 40;
        left = 0;
      }
    }
    jolt(x, y, z, S.jolt + n * 1.5, 40 + n * 3);
    return n;
  }

  /** `amount` on drone `i` alone: an arc's leap and a slug's glance take one drone each, the leaping being theirs already. */
  function strike(i, amount) {
    if (hp[i] <= amount) kill(i);
    else {
      hp[i] -= amount;
      thrown[i] = Math.max(thrown[i], S.thrown);
    }
  }

  let hitAt = 0;
  /** The first drone the way from `a` to `b` meets within `pad` of its line before `upTo` of it, but those bolt `b` has hit; -1 none. `hitAt`: how far along. */
  function first(a, b, pad, upTo, hits = null) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len2 = dx * dx + dy * dy + dz * dz;
    const r = S.hit + pad, c = s.bound, per = len2 > 1e-9 ? 1 / len2 : 0; // a mine at rest meets what reaches it
    const cx = c.x - a.x, cy = c.y - a.y, cz = c.z - a.z, tc = clamp((cx * dx + cy * dy + cz * dz) * per, 0, 1), far = s.reach + r;
    if ((cx - dx * tc) ** 2 + (cy - dy * tc) ** 2 + (cz - dz * tc) ** 2 > far * far) return -1;
    const len = Math.sqrt(len2), steps = Math.max(1, Math.ceil(len / CELL));
    let best = upTo, who = -1;
    for (let step = 0; step < steps && who < 0; step++) { // a cell's length at a time, so a fast slug finds the first
      const mid = (step + 0.5) / steps;
      const n = gather(a.x + dx * mid, a.y + dy * mid, a.z + dz * mid, len / steps / 2 + r);
      for (let k = 0; k < n; k++) {
        const i = found[k], ex = px[i] - a.x, ey = py[i] - a.y, ez = pz[i] - a.z, t = clamp((ex * dx + ey * dy + ez * dz) * per, 0, 1);
        if (t <= best && (ex - dx * t) ** 2 + (ey - dy * t) ** 2 + (ez - dz * t) ** 2 <= r * r && !(hits && hits.includes(-2 - i))) { best = t; who = i; }
      }
    }
    hitAt = best;
    return who;
  }

  /** Where drone `i` is, into `out`. */
  const droneAt = (i, out) => out.set(px[i], py[i], pz[i]);

  /** Bolt `b` of your side's leaps on from drone `i`, as an arc does from a ship: each leap a share of the one before. */
  function leap(b, i) {
    let k = i, share = 1;
    for (let n = 0; n < b.leaps; n++) {
      const on = nextTo(k, b.leap);
      if (on < 0) break;
      share *= b.falloff;
      io.emit({ type: 'arc', owner: b.owner, seed: b.serial * 8 + n, from: droneAt(k, new Vector3()), to: droneAt(on, new Vector3()) });
      strike(on, b.damage * share);
      k = on;
    }
    b.leaps = 0;
  }

  /**
   * Your side's bolt `b` this step, up to `upTo` of its way (where something else stops or meets it): what it tears. A
   * slug with a bounce left glances on to another drone. True when its step is over: spent here, or glanced off.
   */
  s.takeBolt = (b, upTo) => {
    if (deaf()) return false;
    const reach = b.burst || b.radius;
    for (let g = 0; g < 12; g++) {
      const i = first(b.prev, b.pos, reach, upTo, b.hits);
      if (i < 0) return false;
      const t = hitAt, was = s.killed, out = _spent.copy(b.prev).lerp(b.pos, t);
      b.hits.push(-2 - i);
      io.harm(b.source, b.damage);
      if (b.burst > 0) io.emit({ type: 'burst', kind: 'flak', pos: out.clone(), radius: b.burst, by: b.source });
      if (b.bounced) strike(i, b.damage);
      else tear(i, b.damage, b.bounces ? S.glance : S.carry);
      if (b.leaps) leap(b, i);
      sayHit(out, was);
      if (b.bounces) {
        const on = nextTo(i, b.bounce.reach);
        if (on >= 0) {
          sim.projectiles.bounce(b, out);
          droneAt(on, _v).sub(out).normalize().multiplyScalar(b.vel.length());
          b.vel.copy(_v);
          b.pos.copy(out);
          b.prev.copy(out);
          b.damage *= b.bounce.share;
          b.life = b.bounce.life;
          b.bounces--;
          b.pierce = 1;
          io.emit({ type: 'ricochet', owner: b.owner, pos: out.clone(), found: true });
          return true; // its step is over: it flies on from here
        }
      }
      if (--b.pierce <= 0) {
        sim.projectiles.kill(b, out);
        return true;
      }
    }
    return false;
  };

  /** A blast of `radius` at `p`: full in the middle, half at the edge, to the nearest of those in it, and the rest thrown. */
  s.blast = (p, radius, damage, source) => {
    if (deaf()) return;
    io.harm(source, damage);
    const n = gather(p.x, p.y, p.z, radius), was = s.killed;
    let kept = 0;
    for (let k = 0; k < n; k++) {
      const i = found[k], d = Math.sqrt(gap2(i, p.x, p.y, p.z));
      if (d >= radius) continue;
      let j = Math.min(kept, S.blastMost - 1);
      if (kept === S.blastMost && d >= nearestD[j]) continue;
      for (; j > 0 && nearestD[j - 1] > d; j--) { nearest[j] = nearest[j - 1]; nearestD[j] = nearestD[j - 1]; }
      nearest[j] = i; nearestD[j] = d;
      if (kept < S.blastMost) kept++;
    }
    for (let k = 0; k < kept; k++) {
      const i = nearest[k], a = damage * (1 - (0.5 * nearestD[k]) / radius);
      if (hp[i] <= a) kill(i);
      else hp[i] -= a;
    }
    if (kept > 0) sayHit(p, was);
    jolt(p.x, p.y, p.z, radius * 1.6, 90);
  };

  /**
   * Your side's missile, flak shell or mine `o` this step: whether it met a drone, within `pad` of its way. It goes off there if it
   * has a blast to go off with (the world's to say); else it tears the drone and is spent.
   */
  s.takeShot = (o, pad) => {
    if (deaf()) return false;
    const i = first(o.prev, o.pos, pad, 1);
    if (i < 0) return false;
    const at = _spent.copy(o.prev).lerp(o.pos, hitAt);
    if (!io.goesOff(o, at)) {
      io.harm(o.source, o.damage);
      io.emit({ type: 'ordnanceHit', targetId: null, pos: at.clone() });
      const was = s.killed;
      tear(i, o.damage, S.blastCarry);
      sayHit(at, was);
      sim.ordnance.kill(o);
    }
    return true;
  };

  /** A lance from `from` to `to`: a clean tunnel through every drone along it, and those beside it thrown. */
  s.beam = (from, to, damage, source) => {
    if (deaf()) return;
    io.harm(source, damage);
    _b.copy(to).sub(from);
    const len2 = _b.lengthSq();
    if (len2 < 1e-9) return;
    const was = s.killed;
    let met = -1, soonest = 2; // the first it meets
    for (let i = 0; i < N; i++) {
      if (!out(i)) continue;
      _a.set(px[i], py[i], pz[i]).sub(from);
      const t = clamp(_a.dot(_b) / len2, 0, 1), d = _a.addScaledVector(_b, -t).length();
      if (d < S.hit + S.lance) {
        strike(i, damage);
        if (t < soonest) [met, soonest] = [i, t];
      } else if (d < S.jolt && state[i] === 1) {
        vx[i] += (_a.x / d) * 60; vy[i] += (_a.y / d) * 60; vz[i] += (_a.z / d) * 60;
        thrown[i] = Math.max(thrown[i], S.thrown * (1 - (0.5 * d) / S.jolt));
      }
    }
    if (met >= 0) sayHit(droneAt(met, _v), was);
  };

  const bite = (puff) => puff.damage;
  /** Your spore pods' clouds eat every drone in them, its damage a second. */
  s.spores = (clouds, step, source) => {
    if (deaf()) return;
    let hurt = 0;
    for (let i = 0; i < N; i++) {
      if (!out(i)) continue;
      const puff = clouds.touching(droneAt(i, _v), S.hit, bite);
      if (!puff) continue;
      hurt = puff.damage * step;
      if (hp[i] > hurt) hp[i] -= hurt;
      else {
        kill(i);
        sayHit(_v, s.killed - 1); // eaten away: heard only as it goes
      }
    }
    if (hurt) io.harm(source, hurt);
  };

  /** An EMP at `pos`: every drone within `radius` is loose for `seconds`: no shape, no fire. */
  s.stun = (pos, radius) => {
    for (let i = 0; i < N; i++) if (state[i] === 1 && gap2(i, pos.x, pos.y, pos.z) < radius * radius) thrown[i] = Math.max(thrown[i], S.stun);
  };

  /** The drone flying nearest `from`, or -1 with none. */
  s.nearestDrone = (from) => {
    let who = -1, best = Infinity;
    for (let i = 0; i < N; i++) {
      if (state[i] !== 1) continue;
      const d = gap2(i, from.x, from.y, from.z);
      if (d < best) { best = d; who = i; }
    }
    return who;
  };

  /** How many drones of command drone `w`'s are still under it, those yet to leave their cells among them. */
  s.flying = (w) => {
    let n = 0;
    for (let i = 0; i < N; i++) if ((state[i] === 1 || state[i] === 3) && wing[i] === w) n++;
    return n;
  };

  /** The boss bar: each third a command drone's hull and its drones. It only falls. */
  s.bar = () => {
    let sum = 0;
    for (const c of s.commands) if (c.ship.alive) sum += S.share * (c.ship.dmg.hull / c.ship.dmg.hullMax) + (1 - S.share) * Math.min(1, s.flying(c.w) / (N / 3));
    return sum / 3;
  };

  /** A show opening with command drones already down: their drones are long gone. */
  s.dismiss = () => {
    for (const c of s.commands) {
      if (c.ship.alive || c.fell) continue;
      c.fell = true;
      for (let i = 0; i < N; i++) if (wing[i] === c.w && state[i] !== 0) { state[i] = 0; s.alive--; }
    }
    countLiving();
    index();
  };

  /** A command drone is down: its drones lose their orders and fall away, breaking up as the news reaches them; the rest scatter. */
  function commandDown(c) {
    c.fell = true;
    countLiving();
    const [lo, hi] = living ? S.drift.near : S.drift.last; // the last of them go out slower, to be watched
    let wave = 0;
    for (let i = 0; i < N; i++) {
      if (wing[i] !== c.w) continue;
      if (state[i] === 3) { state[i] = 0; s.alive--; } // never launched: it leaves as it came
      if (state[i] !== 1) continue;
      state[i] = 2;
      s.alive--;
      tell[i] = 0;
      const late = Math.sqrt(gap2(i, c.pos.x, c.pos.y, c.pos.z)) / S.drift.news; // the news reaches it
      news[i] = late;
      wave = Math.max(wave, late);
      fuse[i] = late + rng.range(lo, hi);
      vx[i] += rng.range(-12, 12); vy[i] += rng.range(-12, 12); vz[i] += rng.range(-12, 12);
    }
    say('lightsOut', c.pos, { lasts: wave, last: !living && !s.done });
    due = 0;
    spend(boss, 'shape');
    s.guarded = null;
    s.t = 0;
    s.act = 'form';
    if (!living) {
      s.done = true;
      s.shape = 'gone';
      return;
    }
    s.shape = 'loose';
    s.over = S.regroup;
  }

  const HOLDS = { wall: holdWall, guns: holdGuns, run: holdRun, spear: holdSpear, cage: holdCage, defend: holdDefend };

  /** The shape's clock: what it flies, forming or holding. */
  function stepShape(dt) {
    if (s.shape === 'loose' || s.shape === 'arrive') {
      if (s.t >= s.over && !s.launch) begin();
      return;
    }
    if (s.shape === 'cage') { // yours, whoever the rule would name
      s.mark = player;
      markPos.copy(youAt());
      markVel.copy(player.flight.velocity);
    } else findMark();
    if (s.act === 'form') {
      if (s.shape === 'guns' || s.shape === 'cage') at.lerp(markPos, 1 - Math.exp(-3 * dt));
      else if (s.shape === 'spear') face(at, markPos);
      else if (s.shape === 'run') at.copy(markPos);
      else if (s.shape === 'wall') { // still ahead of its mark as it forms
        _a.copy(markPos).addScaledVector(way, -S.wall.off);
        at.lerp(_a, 1 - Math.exp(-0.9 * dt));
        face(at, markPos);
      } else if (s.shape === 'defend') at.copy(s.guarded.pos);
      if (s.t >= s.over) {
        s.act = 'hold';
        s.t = 0;
        beat = s.shape === 'wall' ? S.wall.every - S.wall.tell - S.wall.first : 0;
      }
      if (s.shape === 'run') drift.set(0, 0, 0);
      return;
    }
    const done = HOLDS[s.shape](dt);
    at.addScaledVector(drift, dt);
    if (done || s.t >= S[s.shape].hold) begin();
  }

  /** The command drones: lit or dark, where they fly, and whether one calls the rest to it. */
  function stepCommands(dt) {
    let k = 0;
    for (const c of s.commands) {
      const { ship } = c;
      if (!ship.alive) continue;
      if (s.launch) { // on its cradle, then rising off it; dark till it has its first order to give
        if (c.rides && s.launch.t < s.launch.lifts(c.w)) ride(c);
        else rise(c, dt);
        k++;
        continue;
      }
      const m = counts[c.w], left = s.flying(c.w);
      if (!c.bare && left <= (S.bare * N) / 3) c.bare = true;
      const n = gather(c.pos.x, c.pos.y, c.pos.z, S.cover);
      let round = 0;
      for (let q = 0; q < n; q++) if (state[found[q]] === 1 && gap2(found[q], c.pos.x, c.pos.y, c.pos.z) < S.cover * S.cover) round++;
      c.lit = c.bare ? 1 : Math.max(round <= S.few || s.guarded === c ? 0.3 : 0, c.lit - dt);
      ship.hidden = c.lit <= 0; // dark, it is not marked; a shot that meets it still hurts it
      const guarding = s.shape === 'defend' && s.guarded === c;
      if (ship.stun > 0 || s.shape === 'loose' || s.shape === 'arrive') c.vel.multiplyScalar(Math.exp(-0.8 * dt));
      else if (s.act === 'form' && s.t < 0.8 && !guarding) c.vel.multiplyScalar(Math.exp(-3 * dt)); // it sends its drones off before it moves itself
      else if (guarding) c.vel.lerp(drift, 1 - Math.exp(-2 * dt));
      else {
        place(k, -1, Math.max(1, m), c.w, _slot);
        _a.copy(_slot).sub(c.pos).multiplyScalar(2.4).add(drift).clampLength(0, c.bare ? S.bareSpeed : s.shape === 'spear' ? S.spear.speed + 10 : S.speed);
        c.vel.add(_a.sub(c.vel).clampLength(0, 260 * dt));
      }
      c.pos.addScaledVector(c.vel, dt);
      if (guarding && s.act === 'hold') at.copy(c.pos);
      k++;
      ship.flight.position.copy(c.pos);
      ship.flight.velocity.copy(c.vel);
      _a.copy(c.vel.lengthSq() > 3600 ? c.vel : _b.copy(player.flight.position).sub(c.pos)).normalize();
      ship.flight.quaternion.rotateTowards(_q.setFromUnitVectors(BACK, _a), 2.5 * dt);
      pickGunMark(ship, boss, sim, dt, c.sights);
      // Hurt to half its hull (it seals there), it calls the rest back to it, once.
      if (!c.defended && ship.phase >= 2 && s.shape !== 'loose' && s.shape !== 'arrive') {
        c.defended = true;
        if (s.alive >= S.defend.needs) begin('defend', c);
        c.lit = 1.2;
      }
    }
  }

  /** Command drone `c` on its cradle. */
  function ride(c) {
    const { flight } = c.ship;
    s.launch.cradle(c.w, c.pos);
    c.vel.copy(s.launch.flight.velocity);
    c.ship.hidden = true;
    flight.position.copy(c.pos);
    flight.velocity.copy(c.vel);
    flight.quaternion.copy(s.launch.flight.quaternion);
  }

  /** …and up off it, coming round to face you. */
  function rise(c, dt) {
    const { flight } = c.ship;
    c.rides = false;
    s.launch.aloft(c.w, _slot).sub(c.pos).multiplyScalar(2.2 / LAUNCH.lifts).clampLength(0, S.speed).add(s.launch.flight.velocity);
    c.vel.add(_slot.sub(c.vel).clampLength(0, 150 * dt));
    c.pos.addScaledVector(c.vel, dt);
    flight.position.copy(c.pos);
    flight.velocity.copy(c.vel);
    flight.quaternion.rotateTowards(_q.setFromUnitVectors(BACK, _a.copy(player.flight.position).sub(c.pos).normalize()), 1.5 * dt);
  }

  /** The launch ship's clock: its drones leave their cells as their time comes, and it goes. */
  function stepLaunch(dt) {
    const l = s.launch, was = l.t;
    l.step(dt);
    for (const { w, fell } of s.commands) { // a rack is a command drone's own: with it down, there is nothing left in it
      const { from, lasts } = l.racks[w];
      if (!fell && was < from && l.t >= from) say('rack', l.rack(w, _p), { lasts, rack: w });
    }
    if (was < LAUNCH.leaves && l.t >= LAUNCH.leaves) say('jumpOut', l.flight.position, { lasts: LAUNCH.gone - LAUNCH.leaves });
    for (let i = 0; i < N; i++) {
      if (state[i] !== 3) continue;
      if (l.t < l.due(i)) {
        l.cell(i, _p);
        ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i];
        px[i] = _p.x; py[i] = _p.y; pz[i] = _p.z;
        continue;
      }
      l.cell(i, _p, _v);
      state[i] = 1;
      wait[i] = LAUNCH.clear;
      _v.multiplyScalar(LAUNCH.out).add(l.flight.velocity);
      vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
    }
    if (l.gone) s.launch = null;
  }

  function stepDrones(dt) {
    const ragged = S.ragged[Math.min(2, clumsy())], charging = s.shape === 'spear' && s.act === 'hold';
    const top = charging ? S.spear.top : S.top, accel = charging ? S.spear.accel : S.accel;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let i = 0; i < N; i++) {
      if (state[i] === 0) continue;
      if (state[i] === 3) { sx += px[i]; sy += py[i]; sz += pz[i]; n++; continue; } // the launch ship has it
      ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i];
      tell[i] = Math.max(0, tell[i] - dt * 3.5);
      if (state[i] === 2) { // adrift: no engine, no orders
        fuse[i] -= dt;
        news[i] -= dt;
        if (fuse[i] <= 0) { kill(i); continue; }
      } else {
        const w = wing[i];
        if (thrown[i] > 0) { // off its place: it drifts and rights itself
          thrown[i] -= dt;
          const d = Math.exp(-1.6 * dt);
          vx[i] *= d; vy[i] *= d; vz[i] *= d;
        } else if (s.launch && s.shape === 'arrive') { // straight out of its cell, then to its place in the ranks beside the ship
          if (wait[i] > 0) wait[i] -= dt;
          else {
            s.launch.rank(i, _slot);
            const e = 1 - Math.exp(-3.5 * dt), v = s.launch.flight.velocity;
            vx[i] += ((_slot.x - px[i]) * 1.6 + v.x - vx[i]) * e; vy[i] += ((_slot.y - py[i]) * 1.6 + v.y - vy[i]) * e; vz[i] += ((_slot.z - pz[i]) * 1.6 + v.z - vz[i]) * e;
          }
        } else if (s.shape === 'loose' || s.shape === 'arrive') {
          const d = Math.exp(-0.7 * dt), a = s.time * 1.3 + i;
          vx[i] = vx[i] * d + jx[i] * 14 * dt + Math.cos(a) * 9 * dt; vy[i] = vy[i] * d + jy[i] * 14 * dt; vz[i] = vz[i] * d + jz[i] * 14 * dt + Math.sin(a) * 9 * dt;
        } else if (wait[i] > 0) {
          wait[i] -= dt;
          const d = Math.exp(-2.2 * dt);
          vx[i] *= d; vy[i] *= d; vz[i] *= d;
        } else {
          place(kOf[w], rank[i], Math.max(1, counts[w]), w, _slot);
          const wob = s.time * 0.9 + i, stray = ragged * (0.7 + 0.3 * Math.sin(wob));
          let ax = (_slot.x + jx[i] * stray - px[i]) * S.pull + drift.x, ay = (_slot.y + jy[i] * stray - py[i]) * S.pull + drift.y, az = (_slot.z + jz[i] * ragged - pz[i]) * S.pull + drift.z;
          const v = Math.sqrt(ax * ax + ay * ay + az * az);
          if (v > top) { ax *= top / v; ay *= top / v; az *= top / v; }
          ax -= vx[i]; ay -= vy[i]; az -= vz[i];
          const q = Math.sqrt(ax * ax + ay * ay + az * az), g = accel * dt, u = q > g ? g / q : 1;
          vx[i] += ax * u; vy[i] += ay * u; vz[i] += az * u;
        }
      }
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      sx += px[i]; sy += py[i]; sz += pz[i]; n++;
    }
    part(dt);
    if (n) {
      s.bound.set(sx / n, sy / n, sz / n);
      let far = 0;
      for (let i = 0; i < N; i++) if (state[i]) far = Math.max(far, gap2(i, s.bound.x, s.bound.y, s.bound.z));
      s.reach = Math.sqrt(far);
    } else {
      s.reach = 0;
      s.spent = s.done && !s.launch;
    }
  }

  /** Rocks and planets part them: a drone never dies on one, nor flies inside it. */
  function part(dt) {
    rocksIn -= dt;
    if (rocksIn <= 0) {
      rocksIn = 0.25;
      rocks.length = 0;
      for (const r of io.rocks) if (r.alive) near(r);
      for (const b of sim.bodies) near(b);
    }
    for (const r of rocks) {
      const R = r.radius + 4;
      for (let i = 0; i < N; i++) {
        if (!out(i)) continue;
        const dx = px[i] - r.pos.x, dy = py[i] - r.pos.y, dz = pz[i] - r.pos.z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R * R || d2 < 1e-6) continue;
        const f = R / Math.sqrt(d2);
        px[i] = r.pos.x + dx * f; py[i] = r.pos.y + dy * f; pz[i] = r.pos.z + dz * f;
      }
      for (const c of s.commands) if (c.ship.alive) pushOut(c, r.pos, r.radius);
    }
  }

  function near(r) {
    const d = s.reach + r.radius + 60;
    if (r.pos.distanceToSquared(s.bound) < d * d) rocks.push(r);
  }

  /** Command drone `c` out of the ball of `radius` at `pos`. */
  function pushOut(c, pos, radius) {
    const { ship } = c, R = radius + ship.radius;
    _a.copy(c.pos).sub(pos);
    const d2 = _a.lengthSq();
    if (d2 >= R * R || d2 < 1e-6) return;
    c.pos.copy(pos).addScaledVector(_a, R / Math.sqrt(d2));
    ship.flight.position.copy(c.pos);
  }

  /** A missile of your side's loosed with no lock turns for the drones ahead of it. */
  function seek(o) {
    if (o.kind !== 'missile' || o.target || o.owner === 'enemy') return;
    _p.copy(o.pos).addScaledVector(o.vel, 0.9);
    const i = first(o.pos, _p, 26, 1);
    if (i < 0) return;
    const speed = o.vel.length();
    o.vel.lerp(droneAt(i, _v).sub(o.pos).setLength(speed), 0.08).setLength(speed);
  }

  /** The one you fly into dies, and hurts you. */
  function bump(dt) {
    bumped -= dt;
    if (!player.alive || s.done || bumped > 0) return;
    const p = player.flight.position, reach = player.radius + 3, n = gather(p.x, p.y, p.z, reach);
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (state[i] !== 1 || gap2(i, p.x, p.y, p.z) >= reach * reach) continue;
      bumped = S.bump.every;
      droneAt(i, _v).sub(p).normalize();
      kill(i);
      io.hurt(player, S.bump.damage * io.damageScale(boss), _v);
      say('bump', p);
      return;
    }
  }

  /** The drone your swarm pod may paint next: the one nearest your nose's line within `cone` degrees and not yet `painted`. */
  const marks = [], made = [], offered = [null];
  const droneTarget = (i) => {
    if (marks[i]) return marks[i];
    const mark = {
      id: -2 - i, drone: i, hidden: false, arrival: 0, radius: S.hit, side: boss.side,
      flight: { position: new Vector3(px[i], py[i], pz[i]), velocity: new Vector3(vx[i], vy[i], vz[i]), quaternion: new Quaternion() },
      get alive() { return state[i] === 1; },
    };
    made.push(mark);
    return (marks[i] = mark);
  };
  s.paintable = (from, aim, cone, painted) => {
    if (deaf()) return NOTHING;
    const least = Math.cos((cone * Math.PI) / 180);
    let who = -1, best = least;
    for (let i = 0; i < N; i++) {
      if (state[i] !== 1 || (marks[i] && painted.includes(marks[i]))) continue;
      const dx = px[i] - from.x, dy = py[i] - from.y, dz = pz[i] - from.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const c = d > 1e-6 ? (dx * aim.x + dy * aim.y + dz * aim.z) / d : 0;
      if (c > best) { best = c; who = i; }
    }
    if (who < 0) return NOTHING;
    offered[0] = droneTarget(who);
    return offered;
  };

  /** Start `shape` now (for a test's or a tool's sake: the fight chooses its own). */
  s.begin = (shape, guarded = null) => {
    if (s.launch) { // it has been and gone, and left them in their ranks
      for (let i = 0; i < N; i++) {
        if (state[i] !== 3) continue;
        state[i] = 1;
        s.launch.rank(i, _p);
        px[i] = ox[i] = _p.x; py[i] = oy[i] = _p.y; pz[i] = oz[i] = _p.z;
      }
      for (const c of s.commands) if (c.rides) { c.rides = false; s.launch.aloft(c.w, c.pos); c.vel.set(0, 0, 0); }
      s.launch = null;
    }
    countLiving();
    begin(shape, guarded);
  };

  s.step = (dt) => {
    s.time += dt;
    countLiving();
    const here = !(boss.arrival > 0);
    if (here) {
      s.t += dt;
      if (s.launch) stepLaunch(dt);
      for (const c of s.commands) if (!c.ship.alive && !c.fell) commandDown(c);
      if (!s.done) stepShape(dt);
      if (s.done) due = 0;
      fireDue();
      stepCommands(dt);
      stepDrones(dt);
    }
    for (const m of made) {
      const i = m.drone;
      m.flight.position.set(px[i], py[i], pz[i]);
      m.flight.velocity.set(vx[i], vy[i], vz[i]);
    }
    index();
    if (here) {
      sim.ordnance.forEachActive(seek);
      bump(dt);
    }
    if (!s.done) boss.flight.position.copy(s.bound); // its place is the middle of its drones
  };

  index();
  return s;
}

/** A wingman looks for a new drone to shoot this often (seconds). */
const REPICK = 1;

/**
 * What wingman `w` shoots with no ship to go for: the drone nearest it (the middle of the mass is where you stand, inside a
 * ring), as something with a place and a speed. Null while it has other work: a job, a post, leaving, or a turn that is not its.
 */
export function massFoe(w, sim) {
  const s = sim.swarm;
  if (!s || s.done || s.shape === 'arrive' || w.side !== sim.player.side || w.role === 'rival' || w.job || w.leaving || w.rally
    || (w.carrier ?? null) !== null || (w.mind.duty !== null && w.mind.duty !== 'hunt')) return null;
  const m = (w.massFoe ??= { flight: { position: new Vector3(), velocity: new Vector3() }, radius: SWARM.hit, i: -1, until: 0, swarm: null });
  if (m.swarm !== s || m.i < 0 || s.state[m.i] !== 1 || sim.time >= m.until) {
    m.swarm = s;
    m.i = s.nearestDrone(w.flight.position);
    m.until = sim.time + REPICK;
  }
  if (m.i < 0) return null;
  m.flight.position.set(s.px[m.i], s.py[m.i], s.pz[m.i]);
  m.flight.velocity.set(s.vx[m.i], s.vy[m.i], s.vz[m.i]);
  return m;
}
