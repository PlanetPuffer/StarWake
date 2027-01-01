// Three main themes to choose from, each in its own style. Renders one and mixes it:
//   node docs/mockups/themestyles/make.mjs <B|C|D> <folder> [--only part,part] [--from s --to s] [--notes <folder>] [--jobs 2]
// <folder>/<style>/<part>.f32 is kept, so a second run with --only makes those parts alone anew. `--only none` only mixes.
// --from, --to: a short piece of it, for trying (its parts are kept apart). --notes: see ../musicscale/recorded.mjs.
// Out: <folder>/<style>.wav, <style>-tune.wav (who carries the tune) and <style>-rest.wav, before the last stage.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RATE, biquad, convolve, db } from '../musicscale/dsp.mjs';

/** The events of `x` that lie in `a` to `b` seconds, moved to begin at 0. */
function cut(x, a, b) {
  if (Array.isArray(x)) return x.map((y) => cut(y, a, b)).filter((y) => y && (!Array.isArray(y) || y.length));
  if (x && 'at' in x) return x.at >= a - 1e-6 && x.at < b ? { ...x, at: x.at - a, ...(x.to ? { to: x.to - a } : {}) } : null;
  return x && Object.fromEntries(Object.entries(x).map(([k, y]) => [k, cut(y, a, b)]));
}
if (isMainThread) {
  const { values: { only, from = '0', to, notes, jobs = '2' }, positionals: [style, folder] } = parseArgs({ allowPositionals: true, options: Object.fromEntries(['only', 'from', 'to', 'notes', 'jobs'].map((k) => [k, { type: 'string' }])) });
  const { LENGTH, PARTS, TARGET, TILT = 0 } = await import(`./style${style}.mjs`), end = Number(to ?? LENGTH), out = `${folder}/${style}${to ? '-try' : ''}`, seconds = end - from + (to ? 1.5 : 0), length = Math.round(seconds * RATE);
  mkdirSync(out, { recursive: true });
  const todo = only === 'none' ? [] : only ? only.split(',') : Object.keys(PARTS), wait = todo.slice();
  await Promise.all(Array.from({ length: Number(jobs) }, async () => {
    while (wait.length) {
      const name = wait.shift(), at = Date.now();
      await new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: { style, name, out, notes, from: Number(from), to: end, length } }).on('exit', (c) => (c ? fail(new Error(name)) : done())).on('error', fail));
      console.log(name, ((Date.now() - at) / 1000).toFixed(1), 's');
    }
  }));
  const { tail } = await import('../musicscale/hall.mjs'), { LU, finish, loudness, write } = await import('../musicscale/last.mjs');
  const answer = tail(), sums = {};
  for (const part of ['tune', 'rest']) {
    const bus = [new Float32Array(length), new Float32Array(length)], send = new Float32Array(length);
    for (const [name, { loud, far = -12, low = 0, high = 0, tune }] of Object.entries(PARTS)) {
      if (Boolean(tune) !== (part === 'tune') || (to && !todo.includes(name) && only !== 'none')) continue;
      const raw = readFileSync(`${out}/${name}.f32`), all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), [l, r, f] = [0, 1, 2].map((n) => all.slice(n * length, (n + 1) * length));
      const steps = loudness(l, r).sort((a, b) => b - a), g = db(loud - 14 - LU(steps[Math.floor(steps.length * 0.04)]));
      for (const [buf, to_, gain] of [[l, bus[0], g], [r, bus[1], g], [f, send, g * db(far)]]) {
        const hp = low ? biquad('high', low, 0.6) : (x) => x, lp = high ? biquad('low', high, 0.6) : (x) => x;
        for (let i = 0; i < length; i++) to_[i] += lp(hp(buf[i])) * gain;
      }
    }
    const hp = biquad('high', 130, 0.6), slopes = bus.map(() => biquad('shelfHigh', 3200, 0.5, TILT));
    for (let i = 0; i < length; i++) send[i] = hp(send[i]);
    convolve(send, answer, bus);
    sums[part] = bus.map((b, e) => b.map(slopes[e]));
    write(`${folder}/${style}-${part}.wav`, sums[part]);
  }
  write(`${folder}/${style}.wav`, finish(sums.tune.map((b, e) => b.map((x, i) => x + sums.rest[e][i])), TARGET));
} else {
  const { style, name, out, notes, from, to, length } = workerData, { PARTS } = await import(`./style${style}.mjs`), { play, player, dry = 0.9 } = PARTS[name], events = cut(play, from, to);
  const { recorded } = player.code ? {} : await import('../musicscale/recorded.mjs');
  let near, far;
  if (player.code) ({ near, far } = player.code(events, length, player));
  else ({ near, far } = (await import('../musicscale/hall.mjs')).seated(recorded(notes)[player](events, length), length, { dry, seed: name.length }));
  for (const part of [...near, far]) for (let i = 0; i < length; i += 97) if (!Number.isFinite(part[i])) throw new Error(`${name} is broken at ${i / RATE} s`);
  writeFileSync(`${out}/${name}.f32`, Buffer.concat([...near, far].map((b) => Buffer.from(b.buffer, b.byteOffset, b.byteLength))));
}
