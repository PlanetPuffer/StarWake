// A baked sound played through the mix in the place of the game's own: one of its takes, never the same twice running, and its
// tail, which alone is wide (a place in the mix folds it to one ear, mix.js). Far off there is less of the blow and more of the place.
import { USERS } from './users.js';

const PAUSE = 0.3;      // s without it before a sound changes from the plain one to the baked: never inside a burst
const SPREAD = 0.025;   // how far one shot's pitch strays from the next's
const TAIL_FAR = 0.6, TAIL_SIDE = 0.5; // the power of its nearness a tail is as loud as, and how far to the side it sits beside its blow

const RISE = 0.004;     // s one begun partway takes to be there, at the least
const LET_GO = 0.03;    // s a take that is not played out takes to fade
const DRIFT = 0.15;     // how far a run's shots stray from even time, a share of its gap

/** How many takes `run` is, for a weapon of level `x` where that counts; one without it. */
const many = (run, x = 0) => (!run ? 1 : Array.isArray(run.n) ? Math.round(run.n[0] + (run.n[1] - run.n[0]) * x) : run.n);

export function createVoices(ctx, mix, shelf, rnd = Math.random) {
  const turn = {}, over = new Set();
  /** `b` through a gain of `level` into `out` from `t`, let go after `hold`; from `skip` seconds into it, risen to over `rise`. */
  const start = (b, t, rate, level, out, { hold, skip = 0, rise = 0 } = {}) => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = level;
    if (skip > 0) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + rise); }
    s.connect(g).connect(out);
    if (skip > 0) s.start(t, skip);
    else s.start(t);
    if (!hold) return;
    g.gain.setTargetAtTime(0, t + hold, LET_GO);
    s.stop(t + hold + LET_GO * 6);
  };
  /** One of `takes`, never the one before it. */
  const pick = (recipe, takes) => {
    if (takes.length === 1) return takes[0];
    let k = Math.floor(rnd() * takes.length);
    if (k === turn[recipe]) k = (k + 1) % takes.length;
    turn[recipe] = k;
    return takes[k];
  };
  return {
    /** What `name` (an entry of `USERS`; null: none) is to be played with now, `since` seconds after yours last was, or null: the plain one. Its recipe is asked for then, if nobody has. */
    of(name, since) {
      const user = USERS[name], baked = user && shelf.ready(user.recipe);
      if (user && !baked) shelf.want([user.recipe], undefined, true);
      if (!baked) return null;
      if (!over.has(name) && since < PAUSE) return null;
      over.add(name);
      return { ...user, ...baked };
    },
    /** How fast `voice` runs for a weapon of level `x`, 0 (1) to 1 (5). */
    rate: ({ rate, sink, exact }, x = 0) => rate * (1 - sink * (sink ? x : 0)) * (exact ? 1 : 1 + (rnd() * 2 - 1) * SPREAD),
    /** Seconds of its blow, without the tail. */
    long: ({ run, takes, after }, rate, x) => (after === undefined ? 0 : x - after / rate) + (many(run, x) - 1) * (run?.gap ?? 0) + (run?.hold ? run.hold + LET_GO * 3 : takes[0].duration / rate),
    /** `voice` with one of its takes alone: to be taken up again (`begun` of `play`) as the same. */
    one: (voice) => ({ ...voice, takes: [pick(voice.recipe, voice.takes)] }),
    /** `begun`: how many seconds of it have been heard already. */
    play({ recipe, run, takes, tail, rapid, after }, now, rate, x, out, bus, level, { near = 1, side = 0, of = null } = {}, begun = 0) {
      const early = (after === undefined ? 0 : x - after / rate) - begun, t = now + Math.max(0, early); // where its blow falls `x` from now…
      const from = { skip: Math.max(0, -early) * rate, rise: begun > 0 ? RISE : Math.min(0.2, Math.max(RISE, x * 0.1)) }; // …and, of one with more before it than there is time for, the last of that
      for (let i = 0; i < many(run, x); i++) {
        const stray = i === 0 ? 0 : (rnd() - 0.5) * 2 * DRIFT * run.gap;
        start(pick(recipe, takes), t + i * (run?.gap ?? 0) + stray, rate, (run?.fall ?? 1) ** i, out, { hold: run?.hold, ...from });
      }
      const end = mix.tail(bus, t, tail.duration / rate, { near, side: side * TAIL_SIDE, level: level * near ** TAIL_FAR, gun: rapid ? `${recipe} ${Math.sign(side)}` : null, of });
      if (end) start(tail, t, rate, 1, end, from);
    },
  };
}
