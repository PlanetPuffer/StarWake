// The joins of the places round the fights as the game plays them, off line, from the real packs by the real players (tests/placescene.js): for each join, started at several moments of a bar, the
// largest fall in half a second, the quietest half second, and what may be heard of a cut.
//   node tests/tools/placerecord.mjs [part of a join's name]      needs ffmpeg
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calmPack, halves, largestFall } from '../fightscene.js';
import { JOINS, playGame } from '../placescene.js';
import { RATE, unpacked } from './hear.mjs';

const only = process.argv[2] ?? '', MOMENTS = 4, work = mkdtempSync(join(tmpdir(), 'placerecord-'));
try {
  const packs = Object.fromEntries(['piano-calm', 'synth-calm', 'bloom-calm', 'title-calm', 'chase-fight', 'jump', 'over', 'won'].map((name) => [name, calmPack(name)])), { bar } = packs.jump;
  const sounds = unpacked(packs, work);
  for (const [name, { at, script, seconds, fall = 6 }] of Object.entries(JOINS).filter(([name]) => name.includes(only))) {
    const found = [];
    for (let k = 0; k < MOMENTS; k++) {
      const go = at + k * bar / MOMENTS, made = await playGame({ packs, sounds: (bytes) => sounds.get(bytes), rate: RATE, seconds: go + seconds, script: script(go) });
      const all = halves(made), from = Math.round(go * 10) - 5, worst = largestFall(all.slice(from));
      found.push({ dB: worst.dB, t: from / 10 + worst.at - go, low: Math.min(...all.slice(from)), cut: Math.max(0, ...made.ctx.cuts.filter((c) => c.t > go - 1).map((c) => c.loud)), said: made.said.filter(([t]) => t >= go - 0.05).map(([t, x]) => `${(t - go).toFixed(1)} ${x}`).join(' > ') });
    }
    const worst = found.reduce((a, b) => (b.dB > a.dB ? b : a));
    console.log(`${worst.dB > fall ? 'OVER ' : '     '}${name.padEnd(34)} falls ${worst.dB.toFixed(1)} dB at ${worst.t.toFixed(1)} s; quietest ${Math.min(...found.map((x) => x.low)).toFixed(0)} dB; cut at ${(20 * Math.log10(Math.max(...found.map((x) => x.cut)) + 1e-6)).toFixed(0)} dB | ${worst.said}`);
  }
} finally {
  rmSync(work, { recursive: true });
}
