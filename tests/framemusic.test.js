// The music of the places round the fights (title, hangar, launch, star map and hyperspace, run over, run won): their packs in music/ against their scores in scripts/music/, and the joins between them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { MUSIC, calmPack } from './fightscene.js';

const BAR = 30 / 13, near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-3, `${what ?? ''} ${a} is not ${b}`);
const flat = (notes) => (Array.isArray(notes) ? notes.flatMap(flat) : 'at' in notes ? [notes] : Object.values(notes).flatMap(flat));
const MOST = { title: 0.6e6, hangar: 1.2e6, launch: 1.2e6, jump: 1.2e6, over: 1.2e6, won: 0.6e6 }, NAMES = Object.keys(MOST); // bytes
const scores = Object.fromEntries(await Promise.all(NAMES.map(async (name) => [name, await import(`../scripts/music/${name}.mjs`)])));
const sizeOf = (name) => statSync(new URL(readdirSync(MUSIC).find((file) => file.startsWith(`${name}.`)), MUSIC)).size;
/** The notes of `layer`, of one player if `who` is said, `at` and `to` in bars from the layer's start, in order. */
const notesOf = (name, layer, who = '') => {
  const { LAYERS, parts } = scores[name], bar = (t) => t / BAR - LAYERS[layer].from;
  return Object.entries(parts()).filter(([part]) => part.startsWith(`${layer}.`) && part.endsWith(who)).flatMap(([part, notes]) => flat(notes).map((n) => ({ ...n, part, at: bar(n.at), ...(n.to === undefined ? {} : { to: bar(n.to) }) }))).sort((a, b) => a.at - b.at);
};

test('all packs of the places together are at most 4 MB', () => assert.ok(NAMES.reduce((sum, name) => sum + sizeOf(name), 0) <= 4e6));

for (const name of NAMES) {
  const { DESK, DUCKS = {}, LAYERS, LENGTH, NEAR = {}, TOLD, parts } = scores[name];

  test(`${name}: its pack is small enough and plays what the score says`, () => {
    const pack = calmPack(name);
    assert.ok(sizeOf(name) <= MOST[name]);
    near(pack.bar, BAR);
    assert.deepEqual(pack.before, TOLD.before);
    assert.deepEqual(Object.keys(pack.layers), Object.keys(LAYERS));
    for (const [layer, { bars, every, rate = 24000, mono = false }] of Object.entries(LAYERS)) assert.deepEqual([pack.layers[layer].bars, pack.layers[layer].every || undefined, pack.layers[layer].rate, Boolean(pack.layers[layer].mono)], [bars, every, rate, mono], layer);
  });

  test(`${name}: every layer is cut from whole bars inside what is played, and what goes round comes again after all of it`, () => {
    const all = parts();
    for (const [layer, { from, bars, every, loop }] of Object.entries(LAYERS)) {
      assert.ok(Number.isInteger(from) && Number.isInteger(bars) && (from + bars) * BAR < LENGTH, layer);
      assert.ok(Object.keys(DESK).some((part) => part.startsWith(`${layer}.`)), layer);
      assert.equal(Boolean(loop), layer in TOLD.before === false, `${layer} goes round, or leads somewhere`);
      if (loop) assert.equal(bars, every, layer);
    }
    assert.deepEqual(Object.keys(all).sort(), Object.keys(DESK).sort());
    for (const part of [...Object.keys(DUCKS), ...Object.keys(NEAR)]) assert.ok(part in DESK, part);
    for (const part of Object.keys(DESK)) assert.ok(part.split('.')[0] in LAYERS, part);
    for (const { at, to = at + 1, v, midi = 60 } of flat(Object.values(all))) assert.ok(at >= 0 && to > at && at < LENGTH && v > 0 && midi > 20, `${at} ${to} ${v} ${midi}`);
  });

  test(`${name}: what goes round plays the same notes every round, so its end leads into its beginning`, () => {
    for (const [layer, { every, loop }] of Object.entries(LAYERS)) {
      if (!loop || layer === 'note') continue;
      // from four bars before the cut to the first bar of the next round, against the same a round on
      const all = notesOf(name, layer), from = (a, z) => all.filter(({ at }) => at > a - 1e-3 && at < z - 1e-3).map(({ at, to = at, midi, kind, v, w = v, open = 0, part }) => [part, midi ?? kind, ...[at - a, to - at, v, w, open].map((x) => (x + 1e-5).toFixed(3))].join()).sort();
      assert.ok(from(0, every).length, layer);
      for (const [a, z] of [[-4, 0], [0, 1]]) assert.deepEqual(from(a, z), from(a + every, z + every), `${layer}, from bar ${a}`);
    }
  });

  test(`${name}: what leads somewhere begins with its bars, plays on into the last of them, and rings on after`, () => {
    for (const [layer, bars] of Object.entries(TOLD.before)) {
      const own = notesOf(name, layer);
      assert.ok(LAYERS[layer].bars > bars, layer);
      assert.ok(own[0].at < 0.01, `${layer} begins at ${own[0].at}`);
      assert.ok(own.some(({ at, to = at }) => at < bars - 0.01 && Math.max(at, to) > bars - 0.5), `${layer} plays into its last half bar`);
      for (const { at, to = at } of own) assert.ok(Math.max(at, to) < LAYERS[layer].bars, `${layer}: a note to bar ${to}`);
    }
  });
}

test('the title has sixteen bars or more, the hangar thirty-two with its rests, and the run over goes twenty-four before it repeats', () => {
  for (const [name, layer, least] of [['title', 'loop', 16], ['hangar', 'music', 32], ['over', 'alone', 24]]) assert.ok(scores[name].LAYERS[layer].bars >= least, name);
  // of the hangar's five eights the piano has the tune in two, never one after the other, and a few notes at most in the rest
  const tune = notesOf('hangar', 'music', 'music.felt').map(({ at }) => Math.floor(at / 8 + 1e-6)), many = [0, 1, 2, 3, 4].map((eight) => tune.filter((x) => x === eight).length);
  assert.ok([0, 3].every((n) => many[n] >= 10) && [1, 2, 4].every((n) => many[n] <= 5), many.join(' '));
});

test('the one note of a run that is over sounds through all of its round, and unpacked takes less than 0.4 MB', () => {
  const { pieces, rate, mono, bars } = calmPack('over').layers.note;
  for (const { at, to, midi } of notesOf('over', 'note')) { assert.ok(at <= -3 && to >= bars + 1); assert.equal(Math.round(midi) % 12, 2); }
  assert.ok(pieces.length * (bars * BAR + 0.2) * rate * (mono ? 1 : 2) * 4 < 0.4e6);
});

test('the star map lies over every calm piece: it has D and A alone', () => {
  for (const { midi } of notesOf('jump', 'map')) assert.ok([2, 9].includes(midi % 12), `${midi}`);
});

// Calm flight through its own player is -22.8 LUFS over two minutes, the mean of the piano's, the orchestra's and the synths' (1 January 2027). What is said here is what make.mjs sets the packs to.
test('the title, the hangar and the run over are quieter than calm flight, by 6 dB at most; launch, hyperspace and the won run are louder', () => {
  const calm = -22.8, { title, hangar, launch, jump, over, won } = Object.fromEntries(NAMES.map((name) => [name, scores[name].LOUD - calm]));
  for (const [name, by] of Object.entries({ title, hangar, over })) assert.ok(by < -2 && by >= -6, `${name} ${by}`);
  for (const [name, by] of Object.entries({ launch, jump, won })) assert.ok(by > 2 && by <= 6.1, `${name} ${by}`);
});

test('each place is led into by a note of the next', () => {
  const held = (name, layer, who, b) => notesOf(name, layer, who).filter(({ at, to }) => at <= b + 1e-3 && to > b + 0.1).map(({ midi }) => Math.round(midi));
  const first = (name, layer, who) => notesOf(name, layer, who).filter(({ at }) => at > -1e-3 && at < 0.01).map(({ midi }) => Math.round(midi));
  // the horn's C is the fifth of the piano's first chord; the piano's F comes home on that chord's root
  assert.ok(held('title', 'out', 'farHorn', 2).includes(72) && first('hangar', 'music', 'left.felt').some((midi) => midi % 12 === 5));
  assert.ok(first('hangar', 'music', 'left.felt').length && held('over', 'out', 'out.felt', 2).includes(65));
  // the won run's last chord keeps the A that the title begins with
  assert.ok(held('won', 'whole', 'violins', scores.won.TOLD.before.whole).includes(81) && first('title', 'intro', 'violins').includes(81));
  // the launch leaves the calm's tick, one on each half bar, over and after the join
  assert.deepEqual(notesOf('launch', 'out', 'tick').map(({ at }) => Math.round(at * 1e3) / 1e3), Array.from({ length: 11 }, (_, n) => n / 2));
  // the hangar's pulse is the riff's own string, which comes in alone, before the bows and the drums
  const low = (notes) => notes.map(({ midi }) => Math.round(midi)).sort((a, b) => a - b)[0];
  assert.equal(low(notesOf('hangar', 'lead', 'lead.pulse')), low(notesOf('launch', 'start', 'run.riff')));
  for (const who of ['drums', 'violins']) assert.ok(notesOf('launch', 'start', `start.${who === 'drums' ? 'sample.' : 'strings.'}${who}`)[0].at > 1.99);
});
