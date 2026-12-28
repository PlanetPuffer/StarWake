// Where the war round two armies is thickest (the ground war design, §3c): the front, which lies half way between their foremost
// tanks and moves as they do, and along it two or three heavy places with quiet ground between, where the shells come in salvos and
// the smoke stands; the fire that crosses it, from tanks at what they aim at and from guns dug in; and what happens there without you, a
// barrage that walks along the front and a store that goes up. What is drawn of it is wararound.js. Nothing here is of the fight: no
// shell of these hurts anyone, and none of this fire comes near you or your way.
import { createRng } from '../core/rng.js';
import { Vector3 } from 'three';
import { APART, LANES, PLACES, STRIP } from '../gen/battlefield.js';
import { gunPoint } from '../sim/pivots.js';

/** Columns of smoke: this many stand on the front at its heavy places, this many past the strip's two sides where the front goes on over the hills, and one at each post whose gun or bunker is broken; low banks of dust and smoke hang along it. */
export const STANDS = Object.freeze({ front: 5, beyond: 4, posts: PLACES, banks: 4 });
export const COLUMNS = STANDS.front + STANDS.beyond + STANDS.posts + STANDS.banks;
/** The s a puff of smoke takes to the top of its column. */
export const RISE = 38;
/** The most rounds in a burst of the fire between the lines. */
export const ROUNDS = 6;
/** Shells in the air or bursting at once, how near you none ever comes down, and how near a vehicle. */
export const SHELLS = 24, CLEAR = 60, SPARES = 20;

const EASES = 5;                 // s in which the front comes to where the armies are (a tank lost at its head does not throw it back)
const HEAVY = 3, STAYS = [18, 34]; // heavy places, and how long one lasts before the guns look for another (s)
const FAR = 75;                  // or till the front has gone this far from it
const SALVO = [4, 8], WITHIN = [0.1, 0.5], RESTS = [0.3, 1.3]; // shells in a salvo, how long after one the next comes (s), and the quiet after them
const SPREAD = [42, 30];         // how far from a heavy place's middle they fall, along and across
const STRAY = 0.12;              // one in so many falls anywhere near the front instead
const OFF_LANE = 24;             // columns stand this far off any lane's middle, so that no vehicle's lamp is lost in one's foot
const GAPS = [-215, -120, -40, 40, 120, 215]; // between the lanes, and past the outer ones
const FADES = RISE;              // s in which a column that is let go thins from its foot up: as long as its last puff takes
const FIRES = [0.01, 0.12];      // s from one burst of the fire between the lines to the next…
const ROUNDS_IN = [3, ROUNDS], GAP = [0.07, 0.11], SPEED = [210, 290]; // …its rounds, the s between them, and how fast they go
const AIMED = 0.45;              // so many are a tank's, at what it aims at; the rest come from guns dug in off the lanes…
const LAID = 4;                  // …whose gun is on it: it has fired so lately (s)
const BACK = [40, 150], OVER = [30, 150], ACROSS = 75; // …so far behind the front, at what lies so far past it and up to so far aside
const MISSES = [7, 22];          // a tank's fall so far from what it aims at
const LOW = 3.5, ARCS = [2, 9], HIGHEST = 26; // where they start and end over the ground, how high they arc at the least, and the most the land between may make of it
const ALONG = 16;               // so many places of its way are looked at
const MISS_YOU = 48, AWAY = Math.cos(0.2); // none passes nearer you than this if you fly straight on (one you turn into fades out: warfire.js), or is laid within this angle of the way to you (radians)
const WALKS = [28, 46], STRIDE = [13, 20], STEPS = [11, 16], EVERY_STEP = [0.16, 0.3]; // a barrage that walks: s between two, units and s between its shells, and how many
const STORES = [24, 40], STORE = 3.4; // a store that goes up: s between two, and how much larger than a shell it is
const HILLS = [350, 1150];       // how far out the smoke past the strip stands

const _at = new Vector3(), _way = new Vector3(), _you = new Vector3();

/** The war round `sim`'s two armies: `front` (u, along the strip), `heavy` its places `[{ u, v, left }]`, `columns` `[{ x, y, z, u, v, kind, born, ends, high, wide }]`, `struck` the shells of this step `[{ x, y, z, size, at }]`, `fired` its bursts `[{ k (whose), from, to, lift, rounds, gap, takes, at }]` (lift: how high over the straight line they arc, takes: s of flight), and `step(dt)`. */
export function createWarLine(sim) {
  const { field, armies, places } = sim.groundFight, { at } = field, r = createRng(sim.terrain.plan.seed).fork('war line'), ground = (x, z) => sim.terrain.surfaceAt(x, z);
  const whole = (PLACES - 1) * APART, between = () => Math.max(STRIP.from + 60, Math.min(STRIP.to - 60, (armies[0].fore + whole - armies[1].fore) / 2));
  const heavy = [], struck = [], fired = [], columns = Array.from({ length: COLUMNS }, () => ({ x: 0, y: -1e4, z: 0, u: 0, v: 0, kind: null, born: -1e3, ends: -1e3, high: 0, wide: 0 }));
  let time = 0, front = between(), salvo = 0, wait = 0.5, on = null, first = 0, fires = 0, walk = null, walks = r.range(...WALKS) / 2, stores = r.range(...STORES) / 2;
  const slots = {};
  for (const kind of ['front', 'beyond', 'posts', 'banks']) { slots[kind] = columns.slice(first, first += STANDS[kind]); for (const c of slots[kind]) c.kind = kind; }

  /** Column `c` begins at (u, v). `aged`: it has stood there a while already. */
  function raise(c, u, v, high, wide, aged) {
    const x = at.x(u, v), z = at.z(u, v);
    Object.assign(c, { u, v, x, z, y: ground(x, z), high, wide, born: aged ? time - 200 : time, ends: Infinity });
  }
  /** A new heavy place on the front, well apart from those that are left. */
  function pick() {
    const v = r.pick(GAPS.filter((g) => heavy.every((h) => Math.abs(h.v - g) > 60)));
    return { u: front + r.range(-28, 28), v: v + r.range(-8, 8), left: r.range(...STAYS) };
  }
  /** The columns that stand on the front: great ones, each at a heavy place as it begins, and lesser ones. They burn on when the guns have gone elsewhere, till the front leaves them. */
  function stand(aged) {
    slots.front.forEach((c, i) => {
      const place = heavy[i % HEAVY], done = c.ends < time - FADES;
      if (c.ends === Infinity && Math.abs(c.u - front) > FAR) { c.ends = time; return; }
      if (!aged && !done) return;
      const v = i < HEAVY ? place.v : r.pick(GAPS) + r.range(-10, 10), great = i < HEAVY;
      raise(c, place.u + r.range(-22, 22), offLane(v), great ? r.range(300, 380) : r.range(150, 230), great ? r.range(24, 32) : r.range(12, 18), aged);
    });
    slots.beyond.forEach((c, i) => {
      if (c.ends === Infinity && Math.abs(c.u - front) > 2 * FAR) { c.ends = time; return; }
      if (!aged && c.ends > time - FADES) return;
      const side = i % 2 ? 1 : -1, near = i < 2;
      raise(c, front + r.range(-70, 70), side * (near ? r.range(HILLS[0], HILLS[0] + 220) + STRIP.wide : r.range(HILLS[1] - 350, HILLS[1])), r.range(340, 460), r.range(30, 48), aged);
    });
    slots.banks.forEach((c, i) => {
      if (c.ends === Infinity && Math.abs(c.u - front) > FAR * 1.4) { c.ends = time; return; }
      if (!aged && c.ends > time - FADES) return;
      const place = heavy[i % HEAVY];
      raise(c, front + r.range(-45, 45), i < 2 ? place.v + r.range(-60, 60) : r.range(-STRIP.half, STRIP.half), 16, r.range(34, 52), aged);
    });
  }
  /** `v`, moved off the lanes. */
  function offLane(v) {
    for (const l of LANES) if (Math.abs(v - l) < OFF_LANE) return l + OFF_LANE * (v < l ? -1 : 1);
    return v;
  }
  /** Whether a shell may come down at (x, z), or something `times` as large: not near you, and on nobody. */
  function spared(x, z, times = 1) {
    const p = sim.player.flight.position;
    if (Math.hypot(p.x - x, p.y - ground(x, z), p.z - z) < CLEAR * times) return false;
    for (const { driven: { list } } of armies) for (let i = 0; i < list.length; i++) { const q = list[i].ship.flight.position; if (Math.abs(q.x - x) < SPARES * times && Math.abs(q.z - z) < SPARES * times) return false; }
    return true;
  }
  function shell() {
    const stray = r.chance(STRAY), u = stray ? front + r.range(-130, 130) : on.u + r.range(-1, 1) * SPREAD[0], v = stray ? r.range(-STRIP.half, STRIP.half) : on.v + r.range(-1, 1) * SPREAD[1], x = at.x(u, v), z = at.z(u, v);
    if (spared(x, z)) strike(x, z, r.range(0.85, 1.25) * (r.chance(0.25) ? 1.5 : 1));
  }

  /** A burst of fire from `from` to `to`, unless the land is in its way, or you. */
  function burst(k, from, to) {
    const takes = from.distanceTo(to) / r.range(...SPEED), { position: p, velocity: v } = sim.player.flight;
    let lift = r.range(...ARCS);
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      _at.lerpVectors(from, to, t);
      lift = Math.max(lift, (ground(_at.x, _at.z) + 2 - _at.y) / (4 * t * (1 - t)));
    }
    if (lift > HIGHEST) return;
    _way.subVectors(to, from).normalize();
    if (_way.dot(_you.subVectors(p, from).normalize()) > AWAY) return;
    const rounds = r.int(...ROUNDS_IN), gap = r.range(...GAP);
    for (let i = 0; i <= ALONG; i++) { // (where each round is, against where you will be then)
      const t = i / ALONG;
      _at.lerpVectors(from, to, t).y += 4 * lift * t * (1 - t);
      for (let n = 0; n < rounds; n++) if (_at.distanceTo(_you.copy(v).multiplyScalar(n * gap + t * takes).add(p)) < MISS_YOU) return;
    }
    fired.push({ k, from, to, lift, rounds, gap, takes, at: time });
  }
  const over = (u, v, up) => { const x = at.x(u, v), z = at.z(u, v); return new Vector3(x, ground(x, z) + up, z); };
  /** One tank's at what it aims at, or one from a gun dug in. */
  function fire() {
    const k = r.int(0, 1), { way, driven: { list } } = armies[k], tanks = r.chance(AIMED) ? list.filter((v) => v.kind === 'tank' && v.ship.alive && v.aim?.e.alive && sim.time - v.ship.pivots[0].fired < LAID) : [];
    if (tanks.length) {
      const { ship, aim } = r.pick(tanks), p = aim.e.flight.position, a = r.range(0, 2 * Math.PI), by = r.range(...MISSES), x = p.x + by * Math.cos(a), z = p.z + by * Math.sin(a);
      burst(k, gunPoint(ship, 0, new Vector3()), new Vector3(x, ground(x, z) + 1, z));
      return;
    }
    const v = r.chance(0.7) ? r.pick(heavy).v + r.range(-45, 45) : r.range(-STRIP.half, STRIP.half);
    burst(k, over(front - way * r.range(...BACK), offLane(v), LOW), over(front + way * r.range(...OVER), v + r.range(-1, 1) * ACROSS, 1));
  }
  function strike(x, z, size) { struck.push({ x, y: ground(x, z), z, size, at: time }); }
  /** What goes on without you: a barrage walks along the front, a store goes up. */
  function happens(dt) {
    walks -= dt;
    if (walks <= 0 && !walk) {
      const side = r.pick([-1, 1]), way = r.pick([-1, 1]);
      walk = { u: front + side * r.range(25, 70), v: -way * r.range(120, STRIP.half), way, slant: r.range(-0.35, 0.35), left: r.int(...STEPS), wait: 0 };
    }
    if (walk && (walk.wait -= dt) <= 0) {
      const u = walk.u + r.range(-9, 9), x = at.x(u, walk.v), z = at.z(u, walk.v), on = r.range(...STRIDE);
      if (spared(x, z)) strike(x, z, r.range(1.1, 1.5));
      walk.v += walk.way * on;
      walk.u += walk.slant * on;
      walk.wait = r.range(...EVERY_STEP);
      if (--walk.left === 0) { walk = null; walks = r.range(...WALKS); }
    }
    stores -= dt;
    if (stores <= 0) {
      const u = front + r.pick([-1, 1]) * r.range(60, 150), v = r.pick(GAPS), x = at.x(u, v), z = at.z(u, v), clear = spared(x, z, 2.5);
      stores = clear ? r.range(...STORES) : 1;
      if (clear) strike(x, z, STORE);
    }
  }

  for (let i = 0; i < HEAVY; i++) heavy.push(pick());
  stand(true);

  return {
    heavy, columns, struck, fired,
    get front() { return front; },
    get time() { return time; },
    step(dt) {
      time += dt;
      struck.length = fired.length = 0;
      front += (between() - front) * (1 - Math.exp(-dt / EASES));
      for (let i = heavy.length - 1; i >= 0; i--) {
        const h = heavy[i];
        h.left -= dt;
        if (h.left > 0 && Math.abs(h.u - front) < FAR) continue;
        heavy.splice(i, 1);
        heavy.push(pick());
      }
      stand(false);
      for (let i = 0; i < places.length; i++) { // a column at each post, on what breaks there first
        const c = slots.posts[i], p = places[i], from = p.gun?.alive === false ? p.from.gun : p.bunker?.alive === false ? p.from.bunker : null;
        if (from && c.ends !== Infinity) raise(c, at.u(from.x, from.z), at.v(from.x, from.z), r.range(260, 340), r.range(20, 28), false);
      }
      for (fires -= dt; fires <= 0; fires += r.range(...FIRES)) fire();
      happens(dt);
      wait -= dt;
      if (wait > 0) return;
      if (salvo === 0) { salvo = r.int(...SALVO); on = r.pick(heavy); }
      shell();
      wait = --salvo > 0 ? r.range(...WITHIN) : r.range(...RESTS);
    },
  };
}
