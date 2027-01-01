// A baked sound played through the mix in the place of the game's own: one of its takes, never the same twice running, and its
// tail, which alone is wide. Far off there is less of the blow and more of the place.
import { USERS } from './users.js';

const PAUSE = 0.3;      // s without it before a sound changes from the plain one to the baked: never inside a burst
const SPREAD = 0.025;   // how far one shot's pitch strays from the next's
const TAIL_FAR = 0.6, TAIL_SIDE = 0.5; // the power of its nearness a tail is as loud as, and how far to the side it sits beside its blow

export function createVoices(ctx, mix, shelf, rnd = Math.random) {
  const turn = {}, over = new Set();
  /** `b` through a gain of `level` into `out` from `t`. */
  const start = (b, t, rate, level, out) => {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = b;
    s.playbackRate.value = rate;
    g.gain.value = level;
    s.connect(g).connect(out);
    s.start(t);
  };
  return {
    /** What sound `name` is to be played with now, `since` seconds after it last was, or null: the plain one. Its recipe is asked for then, if nobody has. */
    of(name, since) {
      const user = USERS[name], baked = user && shelf.ready(user.recipe);
      if (user && !baked) shelf.want([user.recipe], undefined, true);
      if (!baked) return null;
      if (!over.has(name) && since < PAUSE) return null;
      over.add(name);
      let k = Math.floor(rnd() * baked.takes.length);
      if (k === turn[user.recipe]) k = (k + 1) % baked.takes.length;
      turn[user.recipe] = k;
      return { ...user, ...baked, take: baked.takes[k] };
    },
    /** How fast `voice` runs for a weapon of level `x`, 0 (1) to 1 (5). */
    rate: ({ rate, sink }, x) => rate * (1 - sink * (sink ? x : 0)) * (1 + (rnd() * 2 - 1) * SPREAD),
    play({ recipe, take, tail, rapid }, t, rate, out, bus, level, { near = 1, side = 0 } = {}) {
      start(take, t, rate, 1, out);
      const end = mix.tail(bus, t, tail.duration / rate, { near, side: side * TAIL_SIDE, level: level * near ** TAIL_FAR, gun: rapid ? `${recipe} ${Math.sign(side)}` : null });
      if (end) start(tail, t, rate, 1, end);
    },
  };
}
