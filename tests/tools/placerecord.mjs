// The joins of the places round the fights as the game plays them, off line, from the real packs by the real players (tests/placescene.js): for each join, started at several moments of a bar, the
// largest fall in half a second, and how much a piece of it falls there by itself, the quietest half second, and what may be heard of a cut. OVER: it falls by over 6 dB, and more than the piece.
//   node tests/tools/placerecord.mjs [part of a join's name]      needs ffmpeg
//   node tests/tools/placerecord.mjs --loud      writes tests/placeloud.json, how loud each piece is by tenths of a second, which tests/places.test.js hears the joins by: after `npm run music`
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calmPack, halves, largestFall } from '../fightscene.js';
import { JOINS, SILENT, alone, playGame } from '../placescene.js';
import { RATE, unpacked } from './hear.mjs';

const only = process.argv[2] ?? '', MOMENTS = 4, work = mkdtempSync(join(tmpdir(), 'placerecord-'));
try {
  const packs = Object.fromEntries(['piano-calm', 'synth-calm', 'bloom-calm', 'title-calm', 'chase-fight', 'title', 'hangar', 'launch', 'jump', 'over', 'won'].map((name) => [name, calmPack(name)])), { bar } = packs.jump;
  const sounds = unpacked(packs, work);
  if (only === '--loud') {
    const tenths = ({ sampleRate, channels }) => Array.from({ length: Math.ceil(channels[0].length * 10 / sampleRate) }, (_, i) => {
      const of = channels.map((c) => c.subarray(i * sampleRate / 10, (i + 1) * sampleRate / 10)), power = of.reduce((sum, c) => sum + c.reduce((a, v) => a + v * v, 0) / c.length, 0) / of.length;
      return String.fromCharCode(SILENT + Math.round(Math.max(0, 90 + 10 * Math.log10(power + 1e-12))));
    }).join('');
    const pieces = Object.fromEntries([...sounds.values()].map((sound) => [sound.name, tenths(sound)]));
    writeFileSync(new URL('../placeloud.json', import.meta.url), `${JSON.stringify(pieces, null, 1)}\n`);
  } else for (const [name, { at, script, seconds }] of Object.entries(JOINS).filter(([name]) => name.includes(only))) {
    const found = [];
    for (let k = 0; k < MOMENTS; k++) {
      const go = at + k * bar / MOMENTS, made = await playGame({ packs, sounds: (bytes) => sounds.get(bytes), rate: RATE, seconds: go + seconds, script: script(go) });
      const all = halves(made), from = Math.round(go * 10) - 5, worst = largestFall(all.slice(from)), i = from + Math.round(worst.at * 10);
      const own = Math.max(...Object.keys(packs).map((pack) => { const by = alone(made, pack); return by[i - 5] - by[i]; }));
      found.push({ dB: worst.dB, own, t: from / 10 + worst.at - go, low: Math.min(...all.slice(from)), cut: Math.max(0, ...made.ctx.cuts.filter((c) => c.t > go - 1).map((c) => c.loud)), said: made.said.filter(([t]) => t >= go - 0.05).map(([t, x]) => `${(t - go).toFixed(1)} ${x}`).join(' > ') });
    }
    const worst = found.reduce((a, b) => (b.dB > a.dB ? b : a));
    console.log(`${worst.dB > Math.max(6, worst.own + 0.5) ? 'OVER ' : '     '}${name.padEnd(34)} falls ${worst.dB.toFixed(1)} dB at ${worst.t.toFixed(1)} s (a piece of it by itself ${worst.own.toFixed(1)}); quietest ${Math.min(...found.map((x) => x.low)).toFixed(0)} dB; cut at ${(20 * Math.log10(Math.max(...found.map((x) => x.cut)) + 1e-6)).toFixed(0)} dB | ${worst.said}`);
  }
} finally {
  rmSync(work, { recursive: true });
}
