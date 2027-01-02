// The places round the fights (src/audio/places.js) as the game plays them: every join of tests/placescene.js, heard by how loud the real pieces are (placeheard.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENES, SECTOR, calmly, ordinary } from '../src/audio/score.js';
import { PLACES } from '../src/audio/turns.js';
import { halves, largestFall } from './fightscene.js';
import { COMES, IS, JOINS, endsOf, hide } from './placescene.js';
import { bar, heard, packs, play } from './placeheard.js';

const BEFORE = [-0.065, -0.11]; // just before a bar: 0.15 s, too late for it, and a quarter
const moments = (n) => [...Array.from({ length: n }, (_, i) => i / n), ...BEFORE];
const MOMENTS = moments(4);
/** The moments a join is heard at: all 16 of a bar out of a fight, into one and into a run that is over. */
const momentsOf = (name) => moments(/fight|boss|to run over/.test(name) ? 16 : 6);
const SILENCE = -70, CUT = 0.0032; // dB nobody hears; and -50 dB, as a gain
const SECTORS = { calm: { scene: 'sector', stage: SECTOR.calm }, 'a fight': { scene: 'sector', stage: SECTOR.first } };
const fly = (scene, seed = 1) => [0, (audio) => { audio.setMusic(seed, 'belt'); audio.setScene(scene); audio.resume(); }];
/** The quietest and the loudest half second of each place by itself, and the most that one falls to the next, heard over `seconds` once it has come. */
const OWN = {};
const ALONE = { calm: [[fly(SECTORS.calm)], [fly(SECTORS.calm, 2)], [fly(SECTORS.calm, 5)]], 'a fight': [[fly(SECTORS['a fight'])]], ...Object.fromEntries([['map', 'map'], ['jump', 'jump'], ['run over', 'over'], ['run won', 'won']].map(([name, place]) => [name, [[fly(SECTORS.calm), [3, (audio) => audio.setPlace(place)]]]])) };
for (const [name, scripts] of Object.entries(ALONE)) {
  const seconds = name === 'run won' ? 36 : 84, all = [];
  for (const script of scripts) all.push(halves(await play(script, seconds, { deaf: 11 })).slice(120));
  OWN[name] = { low: Math.min(...all.flat()), high: Math.max(...all.flat()), fall: Math.max(...all.map((x) => largestFall(x).dB)) };
}

test('every join of the places, at any moment of a bar: it ends in the right place, nothing is cut, late or falls away, and there is no hole and no heap', async () => {
  for (const [name, { ends }] of Object.entries(JOINS)) for (const x of momentsOf(name)) {
    const at = `${name}, ${x.toFixed(2)} of a bar in`, { said, ctx, go, slept, all, from } = await heard(name, x, 3), [was, is] = endsOf(name);
    assert.match(said.at(-1)[1], ends, at);
    assert.deepEqual(ctx.cuts.filter(({ loud }) => loud > CUT), [], at);
    assert.deepEqual(ctx.starts.filter(({ name: of, t, offset }) => t + slept > go && offset > packs.jump.spare + 0.001 && of !== 'over:note'), [], `${at}: begun in its middle`);
    if (/boss/.test(name)) continue; // the band is silent here
    // in the piano's own phrases a half second falls by more; and a run that is left sinks by 6 dB each, whatever it plays
    const loud = all.slice(from), silent = / dock/.test(` ${name}`), own = silent || is === 'run over' ? OWN['run over'].fall + 0.5 : 6, most = silent ? 6 + own : own;
    const { dB, at: when } = largestFall(loud.map((x) => Math.max(x, SILENCE)));
    assert.ok(dB <= most, `${at}: falls by ${dB.toFixed(1)} dB, ${(when - 0.5).toFixed(1)} s after`);
    if (silent) continue; // before, or after
    const short = /boosted|two seconds/.test(name) ? OWN.calm.low : 0; // what was flown before the jump is still going
    const low = Math.min(OWN[was].low, OWN[is].low, short) - 3, high = Math.max(OWN[was].high, OWN[is].high) + 1.5;
    for (const [i, dB] of loud.entries()) assert.ok(dB >= low && dB <= high, `${at}: ${dB.toFixed(1)} dB ${(i / 10 - 0.5).toFixed(1)} s after, of ${low.toFixed(1)} to ${high.toFixed(1)}`);
  }
});

test('the run is over: its high D is there in a tenth of a second and does not rest till the piano plays', async () => {
  const { at, script } = JOINS['calm to run over'];
  for (const x of MOMENTS) {
    const go = at + x * bar;
    let piano = null;
    await play(script(go), go + 4 * bar, { each(t, { ctx }) {
      if (t < go + 0.1 || piano) return;
      const loud = (name) => ctx.playing().filter((s) => s.name === name).reduce((sum, s) => sum + s.loud, 0);
      if (loud('over:alone') > 0.1) piano = t - go;
      assert.ok(loud('over:note') > 0.3, `${(t - go).toFixed(2)} s after the blow`);
    } });
    assert.ok(piano > 1.2 * bar && piano < 2.4 * bar, `the piano after ${piano} s`);
  }
});

test('out of a run that is over its music sinks, and flying again brings the calm music back', async () => {
  const { said } = await play([...JOINS['run over to the dock'].script(40), [50, (audio) => { audio.setMusic(5, 'belt'); audio.setScene({ scene: 'sector', stage: 0 }); audio.resume(); }]], 62);
  assert.match(said.at(-1)[1], JOINS['map to calm'].ends);
});

test('a place whose pack is not there: what played goes on, and after a run there is silence', async () => {
  const { jump, over, won, ...rest } = packs;
  assert.ok(jump && over && won);
  const end = async (name) => { const { at, script, seconds } = JOINS[name]; return (await play(script(at), at + seconds, { packs: rest })).said.at(-1)[1]; };
  for (const name of ['calm to map', 'calm to jump', 'jump to calm, boosted']) assert.match(await end(name), JOINS['map to calm'].ends, name);
  assert.equal(await end('calm to run over'), '');
});

/** What main.js calls the places (its placeNow), as the joins name them; and the music of the scenes, which the same rules part into three. */
const NAMES = { over: 'run over', won: 'run won' };
const SCENE = new Set(Object.entries(SCENES).flatMap(([scene, { stages }]) => stages.map((_, stage) => ({ scene, stage }))).map((state) => (calmly(state) ? 'calm' : ordinary(state) ? 'a fight' : 'a boss')));
const AROUND = Object.keys(PLACES).map((place) => NAMES[place] ?? place), EVERY = [...SCENE, ...AROUND, 'the dock'];
/** The pairs the game never goes between, and what stands there instead. */
const NEVER = {
  'the summary comes first, and is a run over': ['jump to the dock', 'run won to the dock'],
  'you wake in calm flight, at a gate or a strip': ['jump to map', 'jump to run won'],
  'the last page is before the map': ['map to run won'],
  'the map is behind the last page': ['run won to calm', 'run won to a fight', 'run won to a boss', 'run won to jump'],
  'the way out of a run that is over is the dock': ['calm', 'a fight', 'a boss', 'map', 'jump', 'run won'].map((to) => `run over to ${to}`),
  'a run begins in calm flight or a jump': ['map', 'run over', 'run won'].map((to) => `the dock to ${to}`),
};

test('every pair of places the game goes between has its join here, and main.js knows no other place', () => {
  const [, body] = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').match(/\nfunction placeNow\(\) \{(.*?)\n\}/s);
  const said = [...body.replace(/mode === '\w+'/g, '').matchAll(/'(\w+)'/g)].map(([, place]) => place);
  assert.deepEqual([...new Set(said)].sort(), Object.keys(PLACES).sort());
  const pairs = EVERY.flatMap((a) => EVERY.filter((b) => a !== b && (AROUND.includes(a) || AROUND.includes(b))).map((b) => `${a} to ${b}`));
  const played = new Set(Object.keys(JOINS).map((name) => endsOf(name).join(' to '))), never = Object.values(NEVER).flat();
  assert.deepEqual(pairs.filter((pair) => !played.has(pair) && !never.includes(pair)), [], 'with no join');
  assert.deepEqual(never.filter((pair) => played.has(pair) || !pairs.includes(pair)), [], 'never, and yet it is played or is no pair');
});

/** A join cut into at `x` bars by what `cut(t)` says: how it stands `seconds` after. */
async function cutInto(name, x, cut, seconds) {
  const { at, script } = JOINS[name], t = at + x * bar;
  return play([...script(at), ...cut(t)].sort(([a], [b]) => a - b), t + seconds, { deaf: Infinity });
}
/** It is in place `is`: what is heard, its layers and no other source. */
function stands({ said, ctx, ticking }, is, at, ends = IS[is].ends) {
  const { layers } = IS[is], sounds = ctx.playing().map(({ name }) => name);
  assert.match(said.at(-1)[1], ends, at);
  assert.deepEqual(sounds.filter((name) => !layers?.test(name)), [], `${at}: left over`);
  if (layers) assert.ok(ctx.playing().some(({ loud }) => loud > 0.05), `${at}: nothing sounds`);
  if (is === 'the dock') assert.deepEqual([ticking, ctx.state], [0, 'suspended'], `${at}: awake`);
}
const INTO = [0.5, 1.6]; // bars

test('dying or quitting in the middle of any join ends in the run over, or in silence and sleep', async () => {
  for (const name of Object.keys(JOINS)) for (const x of INTO) for (const is of ['run over', 'the dock']) {
    const [, to] = endsOf(name);
    if (to === 'the dock' || (to === 'run over' && is === 'run over')) continue; // there is no run to lose
    stands(await cutInto(name, x, COMES[is], 16), is, `${name}, ${x} bars in: ${is}`);
  }
});

test('a tab hidden in the middle of any join sleeps, and it ends where it was to once the tab is looked at', async () => {
  for (const [name, { ends, seconds }] of Object.entries(JOINS)) for (const x of INTO) {
    const game = await cutInto(name, x, (t) => hide(t, 6), 6 + Math.max(16, seconds)), [, is] = endsOf(name), at = `${name}, hidden ${x} bars in`;
    assert.ok(game.slept > 5, `${at}: slept ${game.slept} s`);
    stands(game, is, at, ends);
  }
});

test('a second change in the middle of any join ends in the last place asked for', async () => {
  const pairs = new Set(Object.keys(JOINS).map((name) => endsOf(name).join(' to ')));
  for (const name of Object.keys(JOINS)) for (const next of EVERY) {
    const [, is] = endsOf(name);
    if (/run over|the dock/.test(next) || !pairs.has(`${is} to ${next}`)) continue; // dying and quitting are above
    for (const x of INTO) stands(await cutInto(name, x, COMES[next], next === 'run won' ? 40 : 16), next, `${name}, ${x} bars in: ${next}`);
  }
});
