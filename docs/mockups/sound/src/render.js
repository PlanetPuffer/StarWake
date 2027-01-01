// A row of sounds rendered off line, for tests/tools/soundcheck.mjs: the page's rows, and the game's own (tests/tools/soundgame.js).

export const SETTLE = 0.3; // seconds a compressor just made takes to come up to its level: nothing plays before
const CHUNK = 0.1; // seconds queued at a time

/** `render(id, which, options, seconds, more)`: row `id` of `items`, `seconds` of it, as `[left, right]` and what it cost, on a host of `createHost`. */
export const createRender = (items, createHost) => async (id, which, options = {}, seconds = 0, { rnd = Math.random, only } = {}) => {
  const item = items.find((i) => i.id === id), rate = 44100;
  const probe = new OfflineAudioContext(2, 1, rate); // its length is only known once built
  const long = seconds || Math.min(40, item.build(createHost(probe, probe.destination), which, options).length), ask = long + SETTLE;
  const off = new OfflineAudioContext(2, Math.ceil(ask * rate), rate), host = createHost(off, off.destination, { rnd });
  const piece = item.build(host, which, options);
  if (only) for (const [name, gains] of Object.entries(host.fresh.band.layers)) if (name !== only) for (const g of gains) g.disconnect(); // one layer of the band alone
  const cues = piece.cues.map(([at, fn]) => [at + SETTLE, fn]).sort((a, b) => a[0] - b[0]), fresh = which !== 'now' && host.fresh;
  let most = 0, planMs = 0;
  const plan = async (t) => { // everything due in the next CHUNK, as the game queues it: a little ahead, never the whole piece
    const t0 = performance.now();
    while (cues.length && cues[0][0] < t + CHUNK) { const [at, fn] = cues.shift(); fn(at); }
    const ready = piece.run?.(t + CHUNK, t);
    if (fresh) most = Math.max(most, fresh.mix.playing(t));
    planMs += performance.now() - t0;
    await ready; // recorded music unpacked
  };
  await plan(0);
  // A fault in a sound ends the render: unhandled, it would be left asleep for ever.
  const faults = Array.from({ length: Math.ceil(ask / CHUNK) - 1 }, (_, i) => off.suspend((i + 1) * CHUNK).then(async () => { await plan((i + 1) * CHUNK); off.resume(); }));
  const t1 = performance.now(), buf = await Promise.race([off.startRendering(), Promise.all(faults).then(() => new Promise(() => {}))]);
  const from = Math.floor(SETTLE * rate);
  return { seconds: long, rate, data: [buf.getChannelData(0).subarray(from), buf.getChannelData(1).subarray(from)], planMs, renderMs: performance.now() - t1 - planMs, made: fresh ? { ...fresh.kit.made } : null, most };
};

/**
 * The milliseconds 24 seconds of a fixed load cost the audio thread, to hold a battle's cost against on any machine: as
 * much as the game's own battle before it had a mix (2026-12-23), so a budget in these is a budget in those.
 */
export async function yardstick() {
  const off = new OfflineAudioContext(2, 24 * 44100, 44100), limit = off.createDynamicsCompressor();
  limit.connect(off.destination);
  for (let i = 0; i < 18; i++) {
    const o = off.createOscillator(), f = off.createBiquadFilter(), g = off.createGain();
    o.type = 'sawtooth';
    o.frequency.value = 80 + i * 13;
    g.gain.value = 0.01;
    f.frequency.setValueAtTime(400, 0);
    f.frequency.exponentialRampToValueAtTime(4000, 24);
    o.connect(f).connect(g).connect(limit);
    o.start();
  }
  const t = performance.now();
  await off.startRendering();
  return performance.now() - t;
}
