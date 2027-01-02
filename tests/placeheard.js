// The joins of tests/placescene.js with sounds made for hearing: as long as the real pieces of `npm run music`, and as loud by tenths of a second (placeloud.json, by placerecord.mjs --loud).
import { readFileSync } from 'node:fs';
import { createRng } from '../src/core/rng.js';
import { calmPack, halves } from './fightscene.js';
import { JOINS, SILENT, playGame } from './placescene.js';

export const RATE = 2000;
export const packs = Object.fromEntries(['piano-calm', 'synth-calm', 'bloom-calm', 'title-calm', 'chase-fight', 'title', 'hangar', 'launch', 'jump', 'over', 'won'].map((name) => [name, calmPack(name)])), { bar } = packs.jump;
const LOUD = JSON.parse(readFileSync(new URL('./placeloud.json', import.meta.url)));
/** The sound of each piece, by its packed bytes: noise, whose power over a half second is the real piece's. */
export const noises = new Map(Object.entries(packs).flatMap(([pack, { layers }]) => Object.entries(layers).flatMap(([name, { pieces }]) => pieces.map((bytes, n) => {
  const key = `${pack}:${name}:${n}`, rng = createRng(1).fork(key), tenth = RATE / 10;
  return [bytes, { name: `${pack}:${name}`, sampleRate: RATE, channels: [Float32Array.from({ length: LOUD[key].length * tenth }, (_, i) => (rng.next() < 0.5 ? -1 : 1) * 10 ** ((LOUD[key].charCodeAt(Math.floor(i / tenth)) - SILENT - 90) / 20))] }];
}))));
export const play = (script, seconds, more = {}) => playGame({ packs, sounds: (bytes) => noises.get(bytes), rate: RATE, seconds, script, ...more });
/** The first bar at or after the time join `name` is for: recorded music's bars count from its first sound; the band has none. */
const origins = new Map();
async function barOf(name, page) {
  const { at, script } = JOINS[name];
  const key = `${name} ${page}`;
  if (!origins.has(key)) {
    const [{ t, offset } = { t: 0, offset: 0 }] = (await play(script(at), 6, { deaf: 9, page })).ctx.starts;
    origins.set(key, t - offset + packs.jump.spare);
  }
  return origins.get(key) + Math.ceil((at - origins.get(key)) / bar) * bar;
}
/** The join `name`, on a page of seed `page`, asked for `x` of a bar after one begins, and heard for `more` s longer: what playGame gives, when it was asked for, and `all`, the loudness of each half second, by tenths; that at `from` is the last before the join. */
export async function heard(name, x, more = 0, page = 1) {
  const { script, seconds } = JOINS[name], go = await barOf(name, page) + x * bar, game = await play(script(go), go + seconds + more, { deaf: go - 1.5, page });
  return { ...game, go, all: halves(game, go + seconds), from: Math.round(go * 10) - 5 };
}
