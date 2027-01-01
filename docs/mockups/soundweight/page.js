// What render.mjs asks of its page: the events of one sample or the fight, old or new, rendered off line through the game's mix.
import { dice } from '../../../src/audio/baked/dsp.js';
import { FIGHT, FIGHT_LONG } from './items.js';
import { createPlayer, heavy } from './player.js';
import { HEAVY } from './sounds.js';

const bytesOf = ({ takes, tail }) => 4 * [...takes, ...tail].reduce((n, x) => n + x.length, 0);
const SETTLE = 0.3, RATE = 48000; // s the mix takes to come to its level: cut off again
export async function render(events, seconds, which, options, seed = 5) {
  const off = new OfflineAudioContext(2, Math.ceil((seconds + SETTLE) * RATE), RATE), player = createPlayer(off, which, { ...options, rnd: dice(seed) });
  const at = new Map();
  let fault = null; // a sound that throws would leave the context waiting for ever
  for (const [t, name, arg] of events) { const block = Math.round(((t + SETTLE) * RATE) / 128); at.set(block, [...(at.get(block) ?? []), [name, arg]]); }
  for (const [block, calls] of at) off.suspend((block * 128) / RATE).then(() => { try { for (const [name, arg] of calls) player.call(off.currentTime, name, arg); } catch (e) { fault ??= e; } off.resume(); });
  const t0 = performance.now(), b = await off.startRendering();
  if (fault) throw fault;
  const cost = performance.now() - t0, from = Math.ceil(SETTLE * RATE);
  return { ears: [0, 1].map((i) => b.getChannelData(i).slice(from)), cost };
}
export const text = (ears) => { // 32-bit, the ears in turn, as base64
  const n = ears[0].length, x = new Float32Array(n * 2), out = [];
  for (let i = 0; i < n; i++) { x[2 * i] = ears[0][i]; x[2 * i + 1] = ears[1][i]; }
  const bytes = new Uint8Array(x.buffer);
  for (let i = 0; i < bytes.length; i += 32766) out.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 32766))));
  return out.join('');
};
globalThis.soundweight = {
  /** One gun of the film by itself, fired at `times`. */
  async sample(name, times, which, options) { const { ears, cost } = await render(times.map((t) => [t, name]), Math.max(...times) + 3.5, which, options); return { pcm: text(ears), cost }; },
  /** One sound of `PAIRS` by itself, `seed` for another take. */
  async one(name, which, seconds, options, seed) { const { ears, cost } = await render([[0, name]], seconds, which, options, seed); return { pcm: text(ears), cost }; },
  async fight(which, options) { const { ears, cost } = await render(FIGHT, FIGHT_LONG, which, options); return { pcm: text(ears), cost }; },
  bakeAll: () => Object.keys(HEAVY).map((name) => { const t0 = performance.now(), b = heavy(name); return { name, ms: performance.now() - t0, bytes: bytesOf(b), seconds: b.takes[0].length / RATE }; }),
};
