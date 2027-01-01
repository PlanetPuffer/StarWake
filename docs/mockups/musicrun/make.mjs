// Renders the run's parts, each only as long as it plays, and mixes them place by place. What did not change is not rendered again.
//   node docs/mockups/musicrun/make.mjs <folder> --notes <folder of recorded notes> [--mix] (only mixes)
// Out: <folder>/run.wav, tune.wav and rest.wav (before the last stage). A join alone: cut run.wav at the times this prints.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { RATE, biquad, chance, convolve, db } from '../musicscale/dsp.mjs';
import { AT, GAP, LENGTH, LOUD, PARTS, time } from './run.mjs';

const DRY = { farHorn: 0.3, choir: 0.35, voices: 0.4, organ: 0.5, horns: 0.6, trombones: 0.75, violins: 0.85, violas: 0.85, drums: 0.9, metal: 0.6, floor: 1.3, pulse: 1.2, harp: 0.7 };
const events = (x) => (Array.isArray(x) ? x.flatMap(events) : 'at' in x ? [x] : Object.values(x).flatMap(events));
const moved = (x, by) => (Array.isArray(x) ? x.map((y) => moved(y, by)) : 'at' in x ? { ...x, at: x.at - by, ...(x.to ? { to: x.to - by } : {}) } : Object.fromEntries(Object.entries(x).map(([k, y]) => [k, moved(y, by)])));
/** Where a part's stem begins, in samples, how long it is, and the name it is kept under. */
function stem(name) {
  const { play, player, dry } = PARTS[name], all = events(play), a = Math.max(0, Math.floor((Math.min(...all.map((e) => e.at)) - 0.3) * RATE)), b = Math.ceil(Math.min(LENGTH, Math.max(...all.map((e) => Math.max(e.to ?? 0, e.at + (e.long ?? 0) + (e.kind === 'gong' ? 5 : 1)))) + 2.5) * RATE);
  return { a, length: b - a, file: `${name}-${createHash('md5').update(JSON.stringify([play, player.code?.name ?? player, dry, a, b])).digest('hex').slice(0, 8)}.f32` };
}
if (isMainThread) {
  const { values: { notes, mix }, positionals: [out] } = parseArgs({ allowPositionals: true, options: { notes: { type: 'string' }, mix: { type: 'boolean' } } });
  mkdirSync(`${out}/stems`, { recursive: true });
  const kept = existsSync(`${out}/stems/kept.json`) ? JSON.parse(readFileSync(`${out}/stems/kept.json`)) : {}, wait = mix ? [] : Object.keys(PARTS).filter((n) => !existsSync(`${out}/stems/${stem(n).file}`));
  console.log('to render', wait.length);
  await Promise.all([0, 1].map(async () => {
    while (wait.length) {
      const name = wait.shift(), begun = Date.now(), { file } = stem(name);
      await new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: { name, out, notes } }).on('message', done).on('error', (e) => fail(new Error(`${name}: ${e.stack}`))));
      if (kept[name] && kept[name] !== file && existsSync(`${out}/stems/${kept[name]}`)) unlinkSync(`${out}/stems/${kept[name]}`);
      kept[name] = file; writeFileSync(`${out}/stems/kept.json`, JSON.stringify(kept));
      console.log(name, ((Date.now() - begun) / 1000).toFixed(1), 's');
    }
  }));
  const { tail } = await import('../musicscale/hall.mjs'), { LU, finish, integrated, loudness, write } = await import('../musicscale/last.mjs'), answer = tail(), total = Math.ceil(LENGTH * RATE), pair = () => [new Float32Array(total), new Float32Array(total)];
  const line = (l, b) => { const i = l.findIndex(([x]) => x > b); if (!i) return l[0][1]; if (i < 0) return l.at(-1)[1]; const [x0, y0] = l[i - 1], [x1, y1] = l[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
  // beats at each hundredth of a second, for what moves
  const beats = []; for (let n = 0, b = 0; n <= LENGTH * 100 + 1; n++) { while (time(b + 1 / 48) < n / 100) b += 1 / 48; beats.push(b); }
  const sums = { tune: pair(), rest: pair() }, blows = events(Object.entries(PARTS).filter(([n]) => /^boss.*drums/.test(n)).map(([, p]) => p.play)).filter((e) => e.kind === 'great' && e.v > 0.6);
  const duck = new Float32Array(total).fill(1);
  for (const { at } of blows) for (let i = 0; i < 0.5 * RATE; i++) { const n = Math.floor(at * RATE) + i - 240; if (n < total) duck[n] = Math.min(duck[n], 1 - 0.6 * Math.exp(-i / (0.11 * RATE)) * Math.min(1, i / 240)); }
  let drawn = null; // what hyperspace stretches
  for (const place of Object.keys(LOUD)) {
    const bus = { tune: pair(), rest: pair() }, send = { tune: new Float32Array(total), rest: new Float32Array(total) }, pull = pair();
    for (const [name, { loud, far, low, high, tune, level, shut, ducked, stretch }] of Object.entries(PARTS)) {
      if (name.split('.')[0] !== place) continue;
      const { a, length, file } = stem(name), raw = readFileSync(`${out}/stems/${file}`), all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4), to = tune ? 'tune' : 'rest', ears = [0, 1, 2].map((n) => all.slice(n * length, (n + 1) * length));
      const steps = loudness(ears[0], ears[1]).sort((x, y) => y - x), g = db(loud - 14 - LU(steps[Math.floor(steps.length * 0.04)]));
      ears.forEach((ear, e) => {
        const dest = e < 2 ? bus[to][e] : send[to], gain = g * (e < 2 ? 1 : db(far)), hp = low ? biquad('high', low, 0.6) : (x) => x, lp = high ? biquad('low', high, 0.6) : (x) => x;
        let k = 1, one = 0, two = 0, now = 1;
        for (let i = 0; i < length && a + i < total; i++) {
          if (i % 480 === 0) { const b = beats[Math.floor((a + i) / 480)]; if (shut) k = 1 - Math.exp(-2 * Math.PI * Math.min(15000, line(shut, b)) / RATE); now = level ? db(line(level, b)) : 1; }
          let x = lp(hp(ear[i]));
          if (shut) { one += (x - one) * k; two += (one - two) * k; x = two; }
          x *= gain * now * (ducked ? duck[a + i] : 1); dest[a + i] += x;
          if (stretch && e < 2) pull[e][a + i] += x;
        }
      });
    }
    const from = time(place === 'blow' ? AT.over : AT[place]), ends = Object.values(AT), until = place === 'blow' ? from + 3 : time(ends[ends.indexOf(AT[place]) + 1]), cutout = [0, 1].map((e) => bus.tune[e].map((x, i) => x + bus.rest[e][i]).slice(Math.floor(from * RATE), Math.floor(until * RATE))), g = db(LOUD[place] - integrated(cutout));
    if (place === 'hurt' || place === 'fight') { drawn ??= pair(); for (const e of [0, 1]) for (let i = 0; i < total; i++) drawn[e][i] += pull[e][i] * g; }
    if (place === 'hyper') { // the last of the fight, drawn out nine times and lifted: grains of 0.4 s, far more slowly read than laid
      const rnd = chance(5), grain = Math.round(0.4 * RATE), start = time(AT.hyper) - 1.3, hp = [0, 1].map(() => biquad('high', 140, 0.7));
      const laid = pair();
      for (let t = -1; t < 7; t += 0.05) { const src = Math.floor((start + (t + 1) / 9 + 0.04 * rnd.noise()) * RATE), put = Math.floor((time(AT.hyper) + t) * RATE), v = Math.min(1, (t + 1) / 1.1) * (t < 2 ? 1 : ((7 - t) / 5) ** 1.5); for (const e of [0, 1]) for (let i = 0; i < grain; i++) laid[e][put + i] += drawn[e][src + i] * v * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / grain)) * 1.5; }
      for (const e of [0, 1]) for (let i = 0; i < total; i++) { const x = hp[e](laid[e][i]) / g; bus.rest[e][i] += x; send.rest[i] += x * 0.35; }
    }
    for (const to of ['tune', 'rest']) {
      const hp = biquad('high', 110, 0.6); for (let i = 0; i < total; i++) send[to][i] = hp(send[to][i]);
      convolve(send[to], answer, bus[to]);
      for (const e of [0, 1]) for (let i = 0; i < total; i++) sums[to][e][i] += bus[to][e][i] * g;
    }
    console.log(place.padEnd(7), from.toFixed(2), 'gain', (20 * Math.log10(g)).toFixed(1));
  }
  // the one beat of nothing
  const [p, q] = GAP.map((b) => Math.floor(time(b) * RATE));
  for (const s of Object.values(sums)) for (const x of s) for (let i = p; i < q; i++) x[i] *= 0.01 + 0.99 * Math.max(Math.exp(-(i - p) / (0.07 * RATE)), 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (q - i) / 960)));
  for (const [k, s] of Object.entries(sums)) write(`${out}/${k}.wav`, s);
  write(`${out}/run.wav`, finish(sums.tune.map((x, e) => x.map((y, i) => y + sums.rest[e][i])), -17));
} else {
  const { name, out, notes } = workerData, { play, player, dry } = PARTS[name], { a, length, file } = stem(name), mine = moved(play, a / RATE);
  let near, far;
  if (player.code) ({ near, far } = player.code(mine, length, player));
  else {
    const m = '../musicscale/', band = { ...await import(`${m}blown.mjs`), ...await import(`${m}bowed.mjs`), ...await import(`${m}struck.mjs`), ...await import(`${m}wind.mjs`), ...await import(`${m}plucked.mjs`), ...(await import(`${m}recorded.mjs`)).recorded(notes), ...await import('../spacemusic/players.mjs') };
    ({ near, far } = (await import(`${m}hall.mjs`)).seated(band[player](mine, length), length, { dry: dry ?? DRY[player] ?? 1, seed: name.length }));
  }
  const three = [...near, ...(Array.isArray(far) ? far : [far])];
  for (const x of three) for (let i = 0; i < length; i += 97) if (!Number.isFinite(x[i])) throw new Error(`broken at ${i / RATE} s`);
  writeFileSync(`${out}/stems/${file}`, Buffer.concat(three.map((x) => Buffer.from(x.buffer, x.byteOffset, x.byteLength))));
  parentPort.postMessage('done');
}
