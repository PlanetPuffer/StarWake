// The game's own sound as it is today (src/audio/audio.js, untouched), played to order: it reads its clock from here, so
// a sound of now can be queued at any moment, live or in an offline render, beside a proposed one.
import { createAudio } from '../../../../src/audio/audio.js';

/** Today's sound on `ctx`, out to `destination`: `call(t, name, ...args)` plays its sound `name` at `t`. */
export function createNow(ctx, destination) {
  let clock = 0, tick = null;
  const loops = [];
  const make = (name) => (...args) => ctx[name](...args);
  const facade = { destination, state: 'running', sampleRate: ctx.sampleRate, resume: async () => {}, suspend: async () => {}, close: async () => {} };
  Object.defineProperty(facade, 'currentTime', { get: () => clock });
  for (const name of ['createGain', 'createBiquadFilter', 'createDynamicsCompressor', 'createBuffer']) facade[name] = make(name);
  for (const name of ['createOscillator', 'createBufferSource']) facade[name] = () => { const n = ctx[name](); loops.push(n); return n; };
  const audio = createAudio(function Facade() { return facade; }, { muted: false, every: (fn) => { tick = fn; return () => { tick = null; }; } });
  audio.resume();
  return {
    call(t, name, ...args) { clock = t; audio[name](...args); },
    /** The music's scheduler, run up to `t`. */
    music(t) { while (tick && clock < t) { clock = Math.min(t, clock + 0.025); tick(); } },
    at(t) { clock = t; },
    stop() { for (const n of loops) try { n.stop(); } catch { /* ended already */ } },
  };
}
