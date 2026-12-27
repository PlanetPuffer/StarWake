// How ground targets read from their shaded side (the surface look design, §2), measured on real shots:
//   node tests/tools/groundlit.mjs [--out dir] [--seed N] [--reuse] [--grounds ice,rocky]
// Runs the `ground-lit` shot scenario on the GPU (scripts/shot-scenarios.mjs; `--reuse` measures the shots already in `out`), then
// for each ground and paint, from 250 off with lamps and beacon hidden: the share of the targets' pixels near black
// (CIE L* under 15), their median L*, and the colour difference (CIE ΔE76) between their median and the ground's behind
// them, their own shadow taken away with them (and the median of each pixel's own difference: over a ground of two tones the ground's median is neither),
// and to what is seen close round them (2 to 12 pixels off), their shadow and all. Writes `sheet-near.png` and `sheet-far.png` (every paint on every ground, lamps and beacon on) beside the shots.
// The design asks: at most 15% near black, a median L* of at least 22 and ΔE at least 15, for every convoy paint on
// rock, snow, sand, lava and city and the brood on alien ground; a fixed target and a guard are printed for the record.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync, inflateSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const option = (flag, fallback) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : fallback);
const out = resolve(root, option('--out', 'shots/ground-lit'));
const GROUNDS = option('--grounds', 'rocky,ice,desert,lava,city,alien').split(',');
const LIMITS = { black: 0.15, L: 22, dE: 15 };

if (!args.includes('--reuse')) {
  const run = spawnSync(process.execPath, [join(root, 'scripts/shot.mjs'), 'ground-lit', '--sector', '9', '--seed', option('--seed', '7'), '--out', out, '--port', option('--port', '5400'), '--gpu'], { stdio: 'inherit', cwd: root, env: { ...process.env, GROUNDS: GROUNDS.join(',') } });
  if (run.status !== 0) process.exit(1);
}

/** An 8-bit RGB or RGBA PNG's pixels (as Chrome saves a screenshot): `{ width, height, data }`, three bytes a pixel. */
function readPng(file) {
  const b = readFileSync(file);
  let at = 8, width = 0, height = 0, channels = 0;
  const data = [];
  while (at < b.length) {
    const length = b.readUInt32BE(at), type = b.toString('latin1', at + 4, at + 8), body = b.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') [width, height, channels] = [body.readUInt32BE(0), body.readUInt32BE(4), body[9] === 6 ? 4 : 3];
    if (type === 'IDAT') data.push(body);
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(data)), stride = width * channels, lines = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, v = raw[y * (stride + 1) + 1 + x];
      const a = x >= channels ? lines[i - channels] : 0, up = y ? lines[i - stride] : 0, c = y && x >= channels ? lines[i - stride - channels] : 0;
      const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c);
      lines[i] = v + [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][filter];
    }
  }
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) lines.copy(rgb, i * 3, i * channels, i * channels + 3);
  return { width, height, data: rgb };
}

function writePng(file, { width, height, data }) {
  const chunk = (type, body) => {
    const head = Buffer.alloc(4), tail = Buffer.alloc(4), named = Buffer.concat([Buffer.from(type, 'latin1'), body]);
    head.writeUInt32BE(body.length);
    tail.writeUInt32BE(crc32(named));
    return Buffer.concat([head, named, tail]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) data.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (t * 24389 / 27 + 16) / 116);
/** An sRGB byte triple in CIE Lab (D65). */
function lab(r, g, b) {
  const [R, G, B] = [r, g, b].map((v) => linear(v / 255));
  const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = f(0.2126 * R + 0.7152 * G + 0.0722 * B), z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
const medianLab = (pixels) => [0, 1, 2].map((k) => median(pixels.map((p) => p[k])));

/** The figures of the targets `name`d: their pixels where the mask is drawn, against what stands behind them. */
function measure(name) {
  const [bare, none, mask] = ['bare', 'none', 'mask'].map((k) => readPng(join(out, `ground-lit-${name}-${k}.png`)));
  const own = [], behind = [], round = [], { width, height } = mask, near = new Uint8Array(width * height); // 2: a target's or on its edge, 1: close to one
  const mark = (at, r, as) => { const x = at % width, y = (at - x) / width; for (let j = Math.max(0, y - r); j <= Math.min(height - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(width - 1, x + r); i++) near[j * width + i] = Math.max(near[j * width + i], as); };
  for (let i = 0; i < mask.data.length; i += 3) {
    const [r, g, b] = [mask.data[i], mask.data[i + 1], mask.data[i + 2]];
    if (r < 200 || b < 200 || g > 90) continue;
    mark(i / 3, 12, 1);
    mark(i / 3, 2, 2);
    own.push(lab(bare.data[i], bare.data[i + 1], bare.data[i + 2]));
    behind.push(lab(none.data[i], none.data[i + 1], none.data[i + 2]));
  }
  near.forEach((as, at) => { if (as === 1) round.push(lab(...bare.data.subarray(at * 3, at * 3 + 3))); });
  if (own.length < 30) return { pixels: own.length };
  const a = medianLab(own), b = medianLab(behind), c = medianLab(round);
  return { pixels: own.length, black: own.filter((p) => p[0] < 15).length / own.length, L: a[0], dE: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), round: Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]), each: own.map((p, i) => Math.hypot(...p.map((v, k) => v - behind[i][k]))).sort((x, y) => x - y)[Math.floor(own.length / 2)] };
}

const PAINTS = ['hegemony', 'compact', 'rogue'];
const BROOD = ['brood']; // drawn in the Bloom's one paint
let failed = 0;
console.log('ground   paint      pixels  near black  median L*  ΔE to ground  ΔE pixel by pixel  ΔE to what is round them');
for (const ground of GROUNDS) {
  for (const paint of [...(ground === 'alien' ? BROOD : PAINTS), 'target', 'guard']) {
    if (!existsSync(join(out, `ground-lit-${ground}-${paint}-mask.png`))) {
      console.log(`${ground.padEnd(8)} ${paint.padEnd(10)} no shot`);
      failed++;
      continue;
    }
    const m = measure(`${ground}-${paint}`), ours = paint !== 'target' && paint !== 'guard';
    if (m.black === undefined) {
      console.log(`${ground.padEnd(8)} ${paint.padEnd(10)} ${String(m.pixels).padStart(6)}  too few pixels to measure`);
      if (ours) failed++;
      continue;
    }
    const bad = ours && (m.black > LIMITS.black || m.L < LIMITS.L || m.dE < LIMITS.dE);
    if (bad) failed++;
    console.log(`${ground.padEnd(8)} ${paint.padEnd(10)} ${String(m.pixels).padStart(6)}  ${`${Math.round(m.black * 100)}%`.padStart(10)}  ${m.L.toFixed(0).padStart(9)}  ${m.dE.toFixed(0).padStart(12)}  ${m.each.toFixed(0).padStart(17)}  ${m.round.toFixed(0).padStart(23)}${bad ? '  MISSES' : ''}`);
  }
}
console.log(failed ? `${failed} miss the design's targets` : 'every paint meets the design\'s targets');

/** Every paint on every ground: the middle `w` by `h` of each `kind` shot, `scale`d up, rows the grounds. */
function sheet(kind, w, h, scale) {
  const gap = 4, cw = w * scale, ch = h * scale;
  const rows = GROUNDS.map((ground) => (ground === 'alien' ? BROOD : PAINTS).map((p) => join(out, `ground-lit-${ground}-${p}-${kind}.png`)).filter(existsSync)).filter((r) => r.length);
  if (!rows.length) return;
  const width = PAINTS.length * (cw + gap), height = rows.length * (ch + gap), data = Buffer.alloc(width * height * 3);
  rows.forEach((row, y) => row.forEach((file, x) => {
    const png = readPng(file), x0 = (png.width - w) >> 1, y0 = (png.height - h) >> 1;
    for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
      const from = ((y0 + Math.floor(j / scale)) * png.width + x0 + Math.floor(i / scale)) * 3;
      png.data.copy(data, ((y * (ch + gap) + j) * width + x * (cw + gap) + i) * 3, from, from + 3);
    }
  }));
  const file = join(out, `sheet-${kind}.png`);
  writePng(file, { width, height, data });
  console.log(file);
}
sheet('near', 320, 200, 1);
sheet('far', 160, 100, 2);
process.exitCode = failed ? 1 : 0;
