// Makes a pack of the game's music from its score: `npm run music <name> -- --notes <folder of recorded notes> [--rate 64] [--work <folder>]`.
// Each part is played in a worker (two at a time, some minutes in all), set in the hall and mixed into its layer; a round is laid over its
// own start so that it meets itself; the layers are cut in pieces of four bars with SPARE s at each end, packed as Opus by ffmpeg, and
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
import { LU, integrated, loudness, write } from './last.mjs';
import { pack } from './pack.mjs';

const SPARE = 0.1, PIECE = 4, BAR_S = 30 / 13;

if (!isMainThread) {
  const { score, part, notes, file } = workerData, { LENGTH, DESK, parts } = await import(score), length = LENGTH * RATE;
  const { seated } = await import('./hall.mjs');
  const band = { ...await import('./blown.mjs'), ...await import('./struck.mjs'), ...await import('./pipes.mjs') }, { used, ...section } = (await import('./recorded.mjs')).recorded(notes);
  Object.assign(band, section);
  const { near, far } = seated(band[part.split('.').at(-1)](parts()[part], length), length, { dry: DESK[part][3], seed: part.length });
  writeFileSync(file, Buffer.concat([...near, far].map((b) => Buffer.from(b.buffer, b.byteOffset, b.byteLength))));
  writeFileSync(`${file}.json`, JSON.stringify(Object.keys(used)));
  parentPort.postMessage('done');
} else {
  const { values, positionals: [name] } = parseArgs({ allowPositionals: true, options: { notes: { type: 'string', default: process.env.STARWAKE_NOTES }, rate: { type: 'string', default: '64' }, work: { type: 'string' } } });
  const score = new URL(`./${name}.mjs`, import.meta.url).href;
  if (!name || !values.notes || !existsSync(fileURLToPath(score))) throw new Error('npm run music <name> -- --notes <folder of recorded notes> (or STARWAKE_NOTES)');
  const { BEATS, DESK, FULL, LAYERS, LENGTH, LOUD, time } = await import(score), { tail } = await import('./hall.mjs');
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

    const room = tail(), from = Math.round(time(0) * RATE), layers = {};
    for (const [layer, { bars, at, once }] of Object.entries(LAYERS)) {
      const bus = [0, 1].map(() => new Float32Array(length)), send = new Float32Array(length);
      for (const [part, [loud, far, cut]] of Object.entries(DESK)) {
        if (part.split('.')[0] !== layer) continue;
        const raw = readFileSync(join(work, `${part}.f32`)), all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)), [l, r, f] = [0, 1, 2].map((n) => all.subarray(n * length, (n + 1) * length));
        const steps = loudness(l, r).sort((a, b) => b - a), g = db(loud - 14 - LU(steps[Math.floor(steps.length * 0.04)]));
        for (const [buf, out, gain] of [[l, bus[0], g], [r, bus[1], g], [f, send, g * db(far)]]) { const hp = cut ? biquad('high', cut, 0.6) : (x) => x; for (let i = 0; i < length; i++) out[i] += hp(buf[i]) * gain; }
      }
      const hp = biquad('high', 95, 0.6);
      convolve(send.map((x) => hp(x)), room, bus);
      const n = Math.round(bars * BAR_S * RATE), round = Math.round(BEATS * 60 / 104 * RATE), start = from + (once ? Math.round(at * BAR_S * RATE) : 0);
      layers[layer] = bus.map((x) => {
        const a = biquad('high', 27, 0.7), b = biquad('shelfHigh', 3200, 0.5, 4), c = biquad('peak', 290, 0.7, -2), y = x.map((v) => c(b(a(v))));
        if (once) return y.slice(start, start + n).map((v, i) => v * Math.min(1, (n - i) / (1.5 * RATE)));
        const out = new Float32Array(round);
        for (let i = 0; i < length; i++) out[(((i - from) % round) + round) % round] += y[i];
        return out;
      });
    }
    const whole = [0, 1].map((e) => layers[FULL[0]][e].map((_, i) => FULL.reduce((s, k) => s + (layers[k][e][i] ?? 0), 0))), up = db(LOUD - integrated(whole));
    let peak = 0;
    for (const x of whole) for (const v of x) peak = Math.max(peak, Math.abs(v) * up);
    for (const ears of Object.values(layers)) for (const x of ears) for (let i = 0; i < x.length; i++) x[i] *= up;
    for (const [layer, ears] of Object.entries(layers)) { if (values.work) write(join(work, `${layer}.wav`), ears); console.log(layer.padEnd(7), `${LU(Math.max(...loudness(...ears))).toFixed(1)} LUFS at its loudest`); }
    console.log(`all of it ${LOUD} LUFS, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS`);

    const spare = Math.round(SPARE * RATE), sounds = [], list = { bar: BAR_S, spare: SPARE, piece: PIECE, layers: {} };
    for (const [layer, ears] of Object.entries(layers)) {
      const { bars, at, once = false, rate } = LAYERS[layer], n = ears[0].length, pieces = [];
      for (let bar = 0; bar < bars; bar += PIECE) {
        const a = Math.round(bar * BAR_S * RATE) - spare, z = Math.min(n, Math.round((bar + PIECE) * BAR_S * RATE)) + spare;
        const cut = ears.map((x) => Float32Array.from({ length: z - a }, (_, i) => { const k = a + i; return once ? x[k] ?? 0 : x[(k + n) % n]; }));
        write(join(work, 'piece.wav'), cut);
        // bitexact: the same sound gives the same bytes, with no name of the encoder and no chance number in them
        const sound = execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', join(work, 'piece.wav'), '-map_metadata', '-1', '-ar', String(rate), '-c:a', 'libopus', '-b:a', `${values.rate}k`, '-fflags', '+bitexact', '-flags:a', '+bitexact', '-f', 'ogg', 'pipe:1'], { maxBuffer: 1 << 26 });
        pieces.push(sounds.push(sound) - 1);
      }
      list.layers[layer] = { bars, at, once, rate, pieces };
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
