// The game's own sound (src/audio/audio.js, untouched), played to order: it reads its clock from here, so a sound of now
// can be queued at any moment, live or in an offline render, beside a proposed one. tests/tools/soundcheck.mjs plays the
// game's sounds through it too, and another checkout's (`make`, its createAudio).
import { createAudio } from '../../../../src/audio/audio.js';
import { normal } from '../../../../src/audio/volume.js';

/**
 * The game's sound on `ctx`, out to `destination`: `call(t, name, ...args)` plays its sound `name` at `t`, as baked on `shelf` where one is given, else the plain one.
 * `packs`: its recorded music (src/audio/packs.js); none, the band plays calm flight too. `seed`: the order of its calm pieces (src/audio/audio.js).
 */
export function createNow(ctx, destination, { make = createAudio, shelf, packs, seed } = {}) {
  let clock = 0, tick = null;
  const loops = [], done = async () => {};
  const mine = { destination, state: 'running', resume: done, suspend: done, close: done };
  const facade = new Proxy(ctx, { get(_, name) {
    if (name === 'currentTime') return clock;
    if (Object.hasOwn(mine, name)) return mine[name];
    if (typeof ctx[name] !== 'function') return ctx[name];
    return (...args) => { const n = ctx[name](...args); if (typeof n?.stop === 'function') loops.push(n); return n; };
  } });
  const audio = make(function Facade() { return facade; }, { volume: normal({ off: false }), shelf, packs, seed, every: (fn) => { tick = fn; return () => { tick = null; }; } });
  audio.resume();
  return {
    call(t, name, ...args) { clock = t; audio[name](...args); },
    /** The music's scheduler, run up to `t`. */
    music(t) { while (tick && clock < t) { clock = Math.min(t, clock + 0.025); tick(); } },
    at(t) { clock = t; },
    stop() { for (const n of loops) try { n.stop(); } catch { /* ended already */ } },
  };
}
