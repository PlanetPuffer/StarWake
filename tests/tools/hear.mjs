// What fightrecord.mjs and framerecord.mjs share: packs unpacked with ffmpeg, how loud a stretch is, and the file to listen to.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const RATE = 48000;
const sound = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i'];
export const ffmpeg = (...args) => {
  const { status, stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (status) throw new Error(stderr.slice(-2000));
  return stderr;
};
/** Every piece of `packs` (by name), unpacked in one go into folder `work`: by its bytes. */
export function unpacked(packs, work) {
  const pieces = Object.entries(packs).flatMap(([pack, { layers }]) => Object.entries(layers).flatMap(([name, { pieces: all, mono }]) => all.map((bytes, n) => ({ name: `${pack}:${name}:${n}`, bytes, ears: mono ? 1 : 2 }))));
  pieces.forEach(({ bytes }, i) => writeFileSync(join(work, `${i}.in`), new Uint8Array(bytes)));
  ffmpeg(...pieces.flatMap((_, i) => ['-i', join(work, `${i}.in`)]), ...pieces.flatMap(({ ears }, i) => ['-map', `${i}:a`, '-ar', String(RATE), '-ac', String(ears), '-f', 'f32le', join(work, `${i}.raw`)]));
  return new Map(pieces.map(({ name, bytes, ears }, i) => {
    const raw = readFileSync(join(work, `${i}.raw`)), all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    return [bytes, { name, sampleRate: RATE, channels: ears === 1 ? [all] : [0, 1].map((ear) => all.filter((_, k) => k % 2 === ear)) }];
  }));
}
/** Loudness by ITU-R BS.1770, without its gate, of both ears between two times. */
export function lufs({ left, right }, from, to) {
  const shelf = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], high = [1, -2, 1, -1.99004745483398, 0.99007225036621];
  const run = (x, [b0, b1, b2, a1, a2]) => { let [x1, x2, y1, y2] = [0, 0, 0, 0]; return x.map((v) => { const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; [x2, x1, y2, y1] = [x1, v, y1, y]; return y; }); };
  const power = [left, right].map((ear) => { const y = run(run(Float64Array.from(ear.subarray(from * RATE, to * RATE)), shelf), high); return y.reduce((sum, v) => sum + v * v, 0) / y.length; });
  return -0.691 + 10 * Math.log10(power[0] + power[1]);
}
/** Writes AAC to `out` by one gain that puts the true peak at `peak` dB, with `fade` s of fading at its end, and gives that gain in dB. */
export function written(out, { left, right }, work, { peak, fade }) {
  const raw = join(work, 'scene.raw'), wav = (gain) => {
    const both = new Float32Array(2 * left.length), end = left.length;
    for (let i = 0; i < end; i++) { const g = gain * Math.min(1, (end - i) / (fade * RATE)) ** 2; both[2 * i] = g * left[i]; both[2 * i + 1] = g * right[i]; }
    writeFileSync(raw, new Uint8Array(both.buffer));
  };
  wav(1);
  const gain = peak - Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(ffmpeg(...sound, raw, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-').split('True peak:')[1])[1]);
  wav(10 ** (gain / 20));
  ffmpeg(...sound, raw, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out);
  return gain;
}
