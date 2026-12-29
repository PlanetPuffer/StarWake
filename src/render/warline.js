// Where the war round two armies is thickest (the ground war design, §3c): the front, which lies half way between their foremost
// tanks and moves as they do, and along it two or three heavy places with quiet ground between, where the shells come in salvos and
// the smoke stands; and what happens there without you, a barrage that walks along the front and a store that goes up. What is drawn of it is
// wararound.js. Nothing here is of the fight: no shell of these hurts anyone, and none comes down near you. The fire that crosses the front is the armies' own.
import { createRng } from '../core/rng.js';
import { APART, PLACES, STRIP } from '../gen/battlefield.js';

/** Columns of smoke: this many stand on the front at its heavy places, this many past the strip's two sides where the front goes on over the hills, and one at each post whose gun or bunker is broken; low banks of dust and smoke hang along it. `marks`: the thin one at the mast of each place that is fought over, in the colour of whoever holds it; `dust`: the banks that rise out of the haze where their next wave gathers. */
export const STANDS = Object.freeze({ front: 5, beyond: 4, posts: PLACES, banks: 4, marks: PLACES, dust: 7 });
export const COLUMNS = Object.values(STANDS).reduce((a, b) => a + b, 0);
/** The s a puff of smoke takes to the top of its column, and one of a mark's smoke or of a wave's dust. */
export const RISE = 38, QUICK = 11;
/** Shells in the air or bursting at once, how near you none ever comes down, and how near a vehicle. */
export const SHELLS = 32, CLEAR = 60, SPARES = 20;

const EASES = 5;                 // s in which the front comes to where the armies are (a tank lost at its head does not throw it back)
const HEAVY = 3, STAYS = [18, 34]; // heavy places, and how long one lasts before the guns look for another (s)
const FAR = 75;                  // or till the front has gone this far from it
const SALVO = [4, 8], WITHIN = [0.1, 0.5], RESTS = [0.3, 1.3]; // shells in a salvo, how long after one the next comes (s), and the quiet after them
const SPREAD = [42, 30];         // how far from a heavy place's middle they fall, along and across
const STRAY = 0.12;              // one in so many falls anywhere near the front instead
const WELL_IN = STRIP.half - 45;  // no heavy place is nearer the strip's edge than this
const APART_BY = 90;             // nor two nearer to each other, across
const FADES = RISE;              // s in which a column that is let go thins from its foot up: as long as its last puff takes
const WALKS = [28, 46], STRIDE = [13, 20], STEPS = [11, 16], EVERY_STEP = [0.16, 0.3]; // a barrage that walks: s between two, units and s between its shells, and how many
const STORES = [24, 40], STORE = 3.4; // a store that goes up: s between two, and how much larger than a shell it is
const HILLS = [350, 1150];       // how far out the smoke past the strip stands
const FOUGHT = 150, LINGERS = 6; // a place is fought over with a vehicle so near its mast along the strip whose side does not hold it (nobody's: one of each side), and for so long after (s)
const GATHERS = [0, 110], ROLLS = 9; // a wave's dust rises so far before their end of the strip, one bank after another over so many seconds of the breath, and goes on as long once the wave has begun

/** The war round `sim`'s two armies: `front` (u, along the strip), `heavy` its places `[{ u, v, left }]`, `columns` `[{ x, y, z, u, v, kind, side (of a mark: whose colour, null: pale), born, ends, high, wide }]`, `struck` the shells of this step `[{ x, y, z, size, at }]`, and `step(dt)`. */
export function createWarLine(sim) {
  const { field, armies, places, exchanges } = sim.groundFight, { at } = field, r = createRng(sim.terrain.plan.seed).fork('war line'), ground = (x, z) => sim.terrain.surfaceAt(x, z);
  const whole = (PLACES - 1) * APART, between = () => Math.max(STRIP.from + 60, Math.min(STRIP.to - 60, (armies[0].fore + whole - armies[1].fore) / 2));
  const heavy = [], struck = [], columns = Array.from({ length: COLUMNS }, () => ({ x: 0, y: -1e4, z: 0, u: 0, v: 0, kind: null, side: null, born: -1e3, ends: -1e3, high: 0, wide: 0 }));
  let time = 0, front = between(), salvo = 0, wait = 0.5, on = null, first = 0, walk = null, walks = r.range(...WALKS) / 2, stores = r.range(...STORES) / 2;
  const slots = {}, own = r.fork('marks and dust'), fought = places.map(() => -Infinity); // `fought`: when each place last was
  let breath = -1; // how long the breath before their next wave has been on, or below 0
  for (const kind of Object.keys(STANDS)) { slots[kind] = columns.slice(first, first += STANDS[kind]); for (const c of slots[kind]) c.kind = kind; }

  /** Column `c` begins at (u, v). `aged`: it has stood there a while already. */
  function raise(c, u, v, high, wide, aged) {
    const x = at.x(u, v), z = at.z(u, v);
    Object.assign(c, { u, v, x, z, y: ground(x, z), high, wide, born: aged ? time - 200 : time, ends: Infinity });
  }
  /** A new heavy place on the front, well apart from those that are left: where two squads are at it, if there is such a place. */
  function pick() {
    const clear = (v) => heavy.every((h) => Math.abs(h.v - v) > APART_BY), hot = exchanges.map((x) => x.across).filter(clear);
    let v = hot.length ? r.pick(hot) + r.range(-25, 25) : 0;
    for (let tries = 0; !hot.length && (tries === 0 || (tries < 12 && !clear(v))); tries++) v = r.range(-WELL_IN, WELL_IN);
    return { u: front + r.range(-28, 28), v, left: r.range(...STAYS) };
  }
  /** Where a column may stand near (u, v): in a pit on the front, where nobody drives, that has none yet. */
  function pitBy(u, v) {
    let best = { u: front, v }, least = Infinity;
    for (const p of field.pits) if (Math.abs(p.u - front) < FAR - 15) { const d = Math.hypot(p.u - u, p.v - v); if (d < least && slots.front.every((c) => c.ends !== Infinity || c.u !== p.u || c.v !== p.v)) [best, least] = [p, d]; }
    return best;
  }
  /** The columns that stand on the front: great ones, each at a heavy place as it begins, and lesser ones. They burn on when the guns have gone elsewhere, till the front leaves them. */
  function stand(aged) {
    slots.front.forEach((c, i) => {
      const place = heavy[i % HEAVY], done = c.ends < time - FADES;
      if (c.ends === Infinity && Math.abs(c.u - front) > FAR) { c.ends = time; return; }
      if (!aged && !done) return;
      const great = i < HEAVY, { u, v } = pitBy(place.u + r.range(-22, 22), great ? place.v : r.range(-WELL_IN, WELL_IN));
      raise(c, u, v, great ? r.range(300, 380) : r.range(150, 230), great ? r.range(24, 32) : r.range(12, 18), aged);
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
  /** Whether a vehicle of army `a` is by the mast of place `p`. */
  function near({ driven: { list } }, p) {
    for (let i = 0; i < list.length; i++) { const { alive, flight: { position: q } } = list[i].ship; if (alive && Math.abs(at.u(q.x, q.z) - p.u) < FOUGHT) return true; }
    return false;
  }
  /** Smoke at the mast of each place that is fought over, in its holder's colour, or whoever's is taking it; let go as nobody fights for it any more or the colour is another's. */
  function mark() {
    slots.marks.forEach((c, i) => {
      const p = places[i], side = p.side ?? p.by;
      if (p.by !== null || armies.every((a) => a.side === p.side || near(a, p))) fought[i] = time;
      const on = time - fought[i] < LINGERS;
      if (c.ends === Infinity) { if (!on || c.side !== side) c.ends = time; return; }
      if (!on || c.ends > time - QUICK) return;
      raise(c, p.u + own.range(-5, 5), at.v(p.mast.x, p.mast.z) + own.range(-5, 5), own.range(95, 125), own.range(5, 6.5), false);
      c.side = side;
    });
  }
  /** Dust along the haze at their end while their next wave gathers. */
  function gather(dt) {
    const { breath: on } = armies[1].forces.waves;
    breath = on ? Math.max(0, breath) + dt : -1;
    slots.dust.forEach((c, i) => {
      if (c.ends === Infinity) { if (!on) c.ends = time + ROLLS; return; }
      if (!on || c.ends > time - QUICK || breath < (i / STANDS.dust) * ROLLS) return;
      raise(c, STRIP.to - own.range(...GATHERS), own.range(-1, 1) * STRIP.half * 1.3, own.range(30, 62), own.range(42, 74), false);
    });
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
      const u = front + r.pick([-1, 1]) * r.range(60, 150), v = r.range(-WELL_IN, WELL_IN), x = at.x(u, v), z = at.z(u, v), clear = spared(x, z, 2.5);
      stores = clear ? r.range(...STORES) : 1;
      if (clear) strike(x, z, STORE);
    }
  }

  for (let i = 0; i < HEAVY; i++) heavy.push(pick());
  stand(true);

  return {
    heavy, columns, struck,
    get front() { return front; },
    get time() { return time; },
    step(dt) {
      time += dt;
      struck.length = 0;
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
      mark();
      gather(dt);
      happens(dt);
      wait -= dt;
      if (wait > 0) return;
      if (salvo === 0) { salvo = r.int(...SALVO); on = r.pick(heavy); }
      shell();
      wait = --salvo > 0 ? r.range(...WITHIN) : r.range(...RESTS);
    },
  };
}
