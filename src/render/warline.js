// Where the war round two armies is thickest (the ground war design, §3c): the front, which lies half way between their foremost
// tanks and moves as they do, and along it one or two heavy places with quiet ground between, where the shells come in salvos and
// the smoke stands. What is drawn of it is wararound.js. Nothing here is of the fight: no shell of these hurts anyone.
import { createRng } from '../core/rng.js';
import { APART, LANES, PLACES, STRIP } from '../gen/battlefield.js';

/** Columns of smoke: this many stand on the front at its heavy places, this many past the strip's two sides where the front goes on over the hills, and one on each of the last so many posts broken; low banks of dust and smoke hang along it. */
export const STANDS = Object.freeze({ front: 4, beyond: 4, posts: 4, banks: 5 });
export const COLUMNS = STANDS.front + STANDS.beyond + STANDS.posts + STANDS.banks;
/** Shells in the air or bursting at once, how near you none ever comes down, and how near a vehicle. */
export const SHELLS = 12, CLEAR = 60, SPARES = 20;

const EASES = 5;                 // s in which the front comes to where the armies are (a tank lost at its head does not throw it back)
const HEAVY = 2, STAYS = [18, 34]; // heavy places, and how long one lasts before the guns look for another (s)
const FAR = 75;                  // or till the front has gone this far from it
const SALVO = [4, 8], WITHIN = [0.12, 0.7], RESTS = [1.5, 5]; // shells in a salvo, how long after one the next comes (s), and the quiet after them
const SPREAD = [42, 30];         // how far from a heavy place's middle they fall, along and across
const STRAY = 0.12;              // one in so many falls anywhere near the front instead
const OFF_LANE = 24;             // columns stand this far off any lane's middle, so that no vehicle's lamp is lost in one's foot
const GAPS = [-215, -120, -40, 40, 120, 215]; // between the lanes, and past the outer ones
const FADES = 26;                // s in which a column that is let go thins from its foot up
const HILLS = [350, 1150];       // how far out the smoke past the strip stands

/** The war round `sim`'s two armies: `front` (u, along the strip), `heavy` its places `[{ u, v, left }]`, `columns` `[{ x, y, z, u, v, kind, born, ends, high, wide }]`, `struck` the shells of this step `[{ x, y, z, size, at }]`, and `step(dt)`. */
export function createWarLine(sim) {
  const { field, armies, places } = sim.groundFight, { at } = field, r = createRng(sim.terrain.plan.seed).fork('war line'), ground = (x, z) => sim.terrain.surfaceAt(x, z);
  const whole = (PLACES - 1) * APART, between = () => Math.max(STRIP.from + 60, Math.min(STRIP.to - 60, (armies[0].fore + whole - armies[1].fore) / 2));
  const heavy = [], struck = [], columns = Array.from({ length: COLUMNS }, () => ({ x: 0, y: -1e4, z: 0, u: 0, v: 0, kind: null, born: -1e3, ends: -1e3, high: 0, wide: 0 }));
  let time = 0, front = between(), salvo = 0, wait = 0.5, on = null, first = 0;
  const slots = {}, burnt = new Set();
  for (const kind of ['front', 'beyond', 'posts', 'banks']) { slots[kind] = columns.slice(first, first += STANDS[kind]); for (const c of slots[kind]) c.kind = kind; }

  /** Column `c` begins at (u, v). `aged`: it has stood there a while already. */
  function raise(c, u, v, high, wide, aged) {
    const x = at.x(u, v), z = at.z(u, v);
    Object.assign(c, { u, v, x, z, y: ground(x, z), high, wide, born: aged ? time - 200 : time, ends: Infinity });
  }
  /** A new heavy place on the front, on the other side of it from the one that is left. */
  function pick() {
    const other = heavy[0], taken = other ? Math.sign(other.v) : 0, v = r.pick(GAPS.filter((g) => Math.sign(g) !== taken));
    return { u: front + r.range(-28, 28), v: v + r.range(-8, 8), left: r.range(...STAYS) };
  }
  /** The columns that stand on the front, two at each heavy place, one great and one less. */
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
      raise(c, front + r.range(-45, 45), i < 3 ? place.v + r.range(-60, 60) : r.range(-STRIP.half, STRIP.half), 16, r.range(34, 52), aged);
    });
  }
  /** `v`, moved off the lanes. */
  function offLane(v) {
    for (const l of LANES) if (Math.abs(v - l) < OFF_LANE) return l + OFF_LANE * (v < l ? -1 : 1);
    return v;
  }
  /** Whether a shell may come down at (x, z): not near you, and on nobody. */
  function spared(x, z) {
    const p = sim.player.flight.position;
    if (Math.hypot(p.x - x, p.y - ground(x, z), p.z - z) < CLEAR) return false;
    for (const { driven: { list } } of armies) for (let i = 0; i < list.length; i++) { const q = list[i].ship.flight.position; if (Math.abs(q.x - x) < SPARES && Math.abs(q.z - z) < SPARES) return false; }
    return true;
  }
  function shell() {
    const stray = r.chance(STRAY), u = stray ? front + r.range(-130, 130) : on.u + r.range(-1, 1) * SPREAD[0], v = stray ? r.range(-STRIP.half, STRIP.half) : on.v + r.range(-1, 1) * SPREAD[1], x = at.x(u, v), z = at.z(u, v);
    if (!spared(x, z)) return;
    struck.push({ x, y: ground(x, z), z, size: r.range(0.7, 1) * (r.chance(0.25) ? 1.5 : 1), at: time });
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
      for (const p of places) for (const of of ['gun', 'bunker']) { // a column on each gun and bunker broken, the last few of them
        const e = p[of];
        if (!e || e.alive || burnt.has(e)) continue;
        burnt.add(e);
        const { x, z } = p.from[of];
        raise(slots.posts.reduce((a, b) => (b.born < a.born ? b : a)), at.u(x, z), at.v(x, z), r.range(260, 340), r.range(20, 28), false);
      }
      wait -= dt;
      if (wait > 0) return;
      if (salvo === 0) { salvo = r.int(...SALVO); on = r.pick(heavy); }
      shell();
      wait = --salvo > 0 ? r.range(...WITHIN) : r.range(...RESTS);
    },
  };
}
