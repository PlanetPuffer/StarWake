// How loud the game is at each stage of a fight, and how clear its warnings stand, from one flight recorded several times over (soundrecord.mjs --balance).
import { spawnSync } from 'node:child_process';
import { over } from '../../docs/mockups/soundweight/measure.js';
import { RATE } from '../../src/audio/baked/dsp.js';
import { RECORDED } from '../../scripts/film/sound.mjs';

const ALL = ['yours', 'guns', 'hits', 'ships', 'warn', 'music', 'menus'], but = (...kept) => ALL.filter((kind) => !kept.includes(kind));
/** What the sliders hold at nought for each recording: `null`, nothing. */
export const MUTED = { all: null, rest: ['music'], music: but('music'), warn: but('warn'), others: ['warn'] };

/** A recording's samples at the RATE all here is measured at. */
export function samples(pcm) {
  const b = spawnSync('ffmpeg', ['-v', 'error', '-f', 's16le', '-ar', `${RECORDED}`, '-ac', '2', '-i', '-', '-ar', `${RATE}`, '-f', 's16le', '-'], { input: Buffer.from(pcm, 'base64'), maxBuffer: 1e9 }).stdout;
  return new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
}
const less = (a, b) => a.map((v, i) => v - b[i]);
/** The stages as spans of seconds `[name, from, until]`, from what the game played (`played`, `[second, phase, 'music at level n']`), told (`told`, 'n s words') and its end. */
export function stages(played, told = [], end) {
  const at = (words) => parseFloat(told.find((t) => t.endsWith(words)) ?? 'NaN'), hurt = [at('badly hurt'), at('well again')], out = [];
  for (const [i, [from, , music]] of played.entries()) {
    const until = played[i + 1]?.[0] ?? end, level = /at level (\d)/.exec(music)?.[1] ?? null, name = level === null ? 'calm' : `level ${level}`, last = out.at(-1);
    if (last?.[0] === name) last[2] = until; else out.push([name, from, until]);
  }
  if (!(hurt[1] > hurt[0])) return out;
  return out.flatMap(([name, from, until]) => [[name, from, Math.min(until, hurt[0])], ['badly hurt', Math.max(from, hurt[0]), Math.min(until, hurt[1])], [name, Math.max(from, hurt[1]), until]]).filter(([, a, b]) => b - a > 2);
}

/** Loudness of `pcm` (two ears in turn, 16 bits) from `from` to `until`, LUFS. */
export function loudness(pcm, from, until) {
  const cut = pcm.slice(2 * Math.round(from * RATE), 2 * Math.round(until * RATE));
  const said = spawnSync('ffmpeg', ['-f', 's16le', '-ar', `${RATE}`, '-ac', '2', '-i', '-', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], { input: Buffer.from(cut.buffer), encoding: 'utf8', maxBuffer: 1e8 }).stderr;
  return Number(said.match(/I:\s+(\S+) LUFS/)[1]);
}

const ears = (pcm, from, until) => [0, 1].map((ear) => Float32Array.from({ length: Math.round((until - from) * RATE) }, (_, i) => pcm[2 * (Math.round(from * RATE) + i) + ear] / 32768));
/** The stages of a flight in figures: loudness of all, of the music in the mix (all less the rest), the rest and the music alone; how far the warnings stand over everything else (`others`), and over the music. `cuts`: the recordings, by the names of MUTED. */
export function balance(cuts, spans) {
  const s = Object.fromEntries(Object.entries(cuts).map(([k, pcm]) => [k, samples(pcm)])), mixed = s.rest && less(s.all, s.rest);
  return spans.map(([name, from, until]) => {
    const row = { name, from, until };
    for (const [k, pcm] of Object.entries({ all: s.all, mixed, rest: s.rest, music: s.music })) if (pcm) row[k] = loudness(pcm, from, until);
    if (s.warn) {
      const warn = ears(s.warn, from, until), stands = (pcm) => over(warn, ears(pcm, from, until), 0, until - from).by;
      if (warn[0].some((v) => Math.abs(v) > 1e-3)) Object.assign(row, s.others && { clear: stands(s.others) }, s.music && { above: stands(s.music) });
    }
    return row;
  });
}
export const table = (rows) => rows.map((r) => `  ${r.from.toFixed(1).padStart(5)} to ${r.until.toFixed(1).padStart(5)} s  ${r.name.padEnd(10)} ${['all', 'mixed', 'rest', 'music'].filter((k) => k in r).map((k) => `${{ all: 'all', mixed: 'music in it', rest: 'the rest', music: 'music alone' }[k]} ${r[k].toFixed(1)}`).join(', ')}${'clear' in r ? `, warnings ${r.clear.toFixed(1)} dB clear of all else` : ''}${'above' in r ? `, ${r.above.toFixed(1)} of the music` : ''}`).join('\n');
