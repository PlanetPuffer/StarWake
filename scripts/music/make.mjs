// Makes a pack of the game's music from its score: `npm run music <name> -- --notes <folder of recorded notes> [--rate 64] [--work <folder>]`.
// Each part is played in a worker (two at a time, some minutes in all), set in the hall and mixed into its layer, and every layer
// goes through the samples' last stage at one setting; the layers are cut in pieces of four bars with SPARE s at each end, packed as Opus by ffmpeg, and
// written to music/<name>.<hash>.pack, in place of the pack of that name before it. `--work` keeps the stems and the layers as WAV there,
// and uses the stems it finds. The list of recorded notes used is written to scripts/music/notes.json.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { RATE, biquad, convolve, db } from './dsp.mjs';
import { LU, glued, integrated, loudness, trimmed, write } from './last.mjs';
import { folded, looped, pack } from './pack.mjs';

const DRY = { farHorn: 0.3, voices: 0.4, violins: 0.85, violas: 0.85, metal: 0.6 }, SPARE = 0.1, PIECE = 4, BAR_S = 30 / 13;

if (!isMainThread) {
  const { score, part, notes, file } = workerData, { LENGTH, DESK, NEAR = {}, WAS = {}, parts } = await import(score), length = LENGTH * RATE;
  const { seated } = await import('./hall.mjs');
  const band = { ...await import('./blown.mjs'), ...await import('./struck.mjs'), ...await import('./pipes.mjs'), ...await import('./synth.mjs'), ...await import('./plucked.mjs'), ...await import('./wind.mjs') }, { used, ...section } = (await import('./recorded.mjs')).recorded(notes);
  Object.assign(band, section);
  const heard = band[part.split('.').at(-1)](parts()[part], length); // from seats in the hall, or close by, as it is
  const { near, far } = heard.near ? heard : seated(heard, length, { dry: NEAR[part] ?? DRY[part.split('.').at(-1)], seed: (WAS[part] ?? part).length });
  writeFileSync(file, Buffer.concat([...near, far].map((b) => Buffer.from(b.buffer, b.byteOffset, b.byteLength))));
  writeFileSync(`${file}.json`, JSON.stringify(Object.keys(used)));
  parentPort.postMessage('done');
} else {
  const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { notes: { type: 'string', default: process.env.STARWAKE_NOTES }, rate: { type: 'string', default: '64' }, work: { type: 'string' } } });
  const score = new URL(`./${name}.mjs`, import.meta.url).href;
  if (!name || !values.notes || !existsSync(fileURLToPath(score))) throw new Error('npm run music <name> -- --notes <folder of recorded notes> (or STARWAKE_NOTES)');
  const { DESK, DUCKS = {}, FULL, LAYERS, LENGTH, LEVELS, LOUD, ONCE, TOLD = {}, blows } = await import(score), { tail } = await import('./hall.mjs');
  const work = values.work ?? mkdtempSync(join(tmpdir(), 'starwake-music-')), length = LENGTH * RATE;
  mkdirSync(work, { recursive: true });
  try {
    const jobs = Object.keys(DESK).filter((part) => !existsSync(join(work, `${part}.f32`)));
    const player = async () => { for (let part; (part = jobs.shift());) await new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: { score, part, notes: values.notes, file: join(work, `${part}.f32`) } }).on('message', ok).on('error', no)); };
    await Promise.all([player(), player()]);

    const known = JSON.parse(readFileSync(join(values.notes, 'notes.json'))), here = new URL('./notes.json', import.meta.url), told = JSON.parse(readFileSync(here));
    for (const key of new Set(Object.keys(DESK).flatMap((part) => JSON.parse(readFileSync(join(work, `${part}.f32.json`)))))) {
      const { folder, name: wav } = known.find((x) => x.key === key);
      told.notes[key] = { from: `${folder}/${wav}`, sha256: createHash('sha256').update(readFileSync(join(values.notes, `${key}.f32`))).digest('hex') };
    }
    told.notes = Object.fromEntries(Object.entries(told.notes).sort(([a], [b]) => (a < b ? -1 : 1)));
    writeFileSync(here, JSON.stringify(told, null, 1) + '\n');

    // The low parts make way for each great blow.
    const duck = blows && new Float32Array(length).fill(1);
    for (const at of blows ?? []) for (let i = 0; i < 0.5 * RATE; i++) { const n = Math.round(at * RATE) + i - 240; if (n >= 0 && n < length) duck[n] = Math.min(duck[n], 1 - 0.6 * Math.exp(-i / (0.11 * RATE)) * Math.min(1, i / 240)); }
    const room = tail(), busses = {}, layers = {};
    const stem = (part) => { const raw = readFileSync(join(work, `${part}.f32`)), all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)); return [0, 1, 2].map((n) => all.subarray(n * length, (n + 1) * length)); };
    const gain = (part) => { const [l, r] = stem(part), [loud, , , tenths = 40] = DESK[part], loudest = loudness(l, r).sort((a, b) => b - a)[tenths]; return db(loud - 14 - LU(loudest)); };
    for (const layer of new Set(Object.entries(LAYERS).map(([name, { of = name }]) => of))) {
      const bus = [0, 1].map(() => new Float32Array(length)), send = new Float32Array(length), hp = biquad('high', 95, 0.6);
      for (const part of Object.keys(DESK)) {
        if (part.split('.')[0] !== layer) continue;
        const like = typeof DESK[part] === 'string' ? DESK[part] : part, [, far, cut] = DESK[like], gives = DUCKS[part], g = gain(like), [l, r, f] = stem(part);
        for (const [buf, out, by] of [[l, bus[0], g], [r, bus[1], g], [f, send, g * db(far)]]) { const low = cut ? biquad('high', cut, 0.6) : (x) => x; for (let i = 0; i < length; i++) out[i] += low(buf[i]) * by * (gives ? 1 - gives * (1 - duck[i]) : 1); }
      }
      convolve(send.map((x) => hp(x)), room, bus);
      busses[layer] = bus;
    }
    // The last stage changes with loudness: one setting for all, by the layer whose loudness is known.
    const setting = (loud) => { let start = 1; for (let pass = 0; pass < 6; pass++) start *= db(loud - integrated(glued(busses[FULL], start))); return start; };
    // A flight that went through it alone first, then again with the battle, is pressed twice: once at the loudness it had alone.
    if (ONCE !== undefined) { const start = setting(ONCE); for (const layer of Object.keys(busses)) busses[layer] = glued(busses[layer], start); }
    // A fight's layers come and go, so they are not pressed: glue would pump to players who are silent. They add up to the loudest level's loudness.
    // What a fight plays once has its players' first breath, before its beat, in the spare of its first piece.
    const spare = Math.round(SPARE * RATE), front = ({ loop }) => (LEVELS && !loop ? spare : 0);
    const cut = (bus, { from, bars, loop }) => {
      const before = front({ loop }), a = Math.round(from * BAR_S * RATE) - before, n = Math.round(bars * BAR_S * RATE) + before;
      return bus.map((x) => (loop ? looped(x, a, n) : Float32Array.from({ length: n }, (_, i) => (x[a + i] ?? 0) * Math.min(1, (n - i) / (1.5 * RATE)))));
    };
    const whole = (levels) => {
      const sum = [0, 1].map(() => new Float32Array(Math.round(16 * BAR_S * RATE)));
      for (const [layer, loud] of Object.entries(levels)) cut(trimmed(busses[layer], db(loud)), LAYERS[layer]).forEach((x, e) => { for (let i = 0; i < sum[e].length; i++) sum[e][i] += x[i % x.length]; });
      return integrated(sum);
    };
    const start = LEVELS ? db(LOUD - whole(LEVELS.at(-1))) : setting(LOUD);
    LEVELS?.forEach((levels, n) => console.log(`level ${n} ${(whole(levels) + 20 * Math.log10(start)).toFixed(1)} LUFS`));
    for (const [layer, { of = layer }] of Object.entries(LAYERS)) {
      const bus = busses[of];
      layers[layer] = cut((LEVELS ? trimmed : glued)(bus, start), LAYERS[layer]);
      if (LAYERS[layer].mono) layers[layer] = folded(layers[layer]);
      if (values.work) write(join(work, `${layer}.wav`), layers[layer]);
      console.log(layer.padEnd(7), `${LU(Math.max(...loudness(...layers[layer]))).toFixed(1)} LUFS at its loudest, peak ${(20 * Math.log10(layers[layer].reduce((m, x) => x.reduce((k, v) => Math.max(k, Math.abs(v)), m), 0))).toFixed(1)} dBFS`);
    }

    const sounds = [], list = { bar: BAR_S, spare: SPARE, piece: PIECE, ...TOLD, layers: {} };
    for (const [layer, ears] of Object.entries(layers)) {
      const { from, bars, every = 0, rate = 24000, bed, loop, mono, kbit = values.rate } = LAYERS[layer], first = front({ loop }), n = ears[0].length - first, pieces = [];
      for (let bar = 0; bar < bars; bar += PIECE) {
        const a = Math.round(bar * BAR_S * RATE) - spare, z = Math.min(n, Math.round((bar + PIECE) * BAR_S * RATE)) + spare, at = loop ? (i) => (i + n) % n : (i) => i + first;
        write(join(work, 'piece.wav'), ears.map((x) => Float32Array.from({ length: z - a }, (_, i) => x[at(a + i)] ?? 0)));
        // bitexact: the same sound gives the same bytes, with no name of the encoder and no chance number in them
        const sound = execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(work, 'piece.wav'), '-map_metadata', '-1', '-ar', String(rate), ...(mono ? ['-af', 'pan=mono|c0=c0'] : []), '-c:a', 'libopus', '-b:a', `${kbit}k`, '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'ogg', 'pipe:1'], { maxBuffer: 1 << 26 });
        pieces.push(sounds.push(sound) - 1);
      }
      list.layers[layer] = { from, bars, every, rate, bed, loop, mono, pieces };
    }
    const bytes = pack(list, sounds), hash = createHash('sha256').update(bytes).digest('hex').slice(0, 8), home = fileURLToPath(new URL('../../music/', import.meta.url)), file = `${name}.${hash}.pack`;
    mkdirSync(home, { recursive: true });
    for (const old of readdirSync(home)) if (old.startsWith(`${name}.`) && old !== file) rmSync(join(home, old));
    writeFileSync(join(home, file), bytes);
    console.log(`music/${file} ${(bytes.length / 1024).toFixed(0)} kB`);
  } finally {
    rmSync(join(work, 'piece.wav'), { force: true });
    if (!values.work) rmSync(work, { recursive: true });
  }
}
