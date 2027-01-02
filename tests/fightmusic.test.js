// The score of each fight's music, its pack, and how its layers are cut: rounds with no end that add up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { trimmed } from '../scripts/music/last.mjs';
import { folded, looped } from '../scripts/music/pack.mjs';
import * as chase from '../scripts/music/chase-fight.mjs';
import { MUSIC, fightPack, fightPacks } from './fightscene.js';

const BAR = 30 / 13, flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : 'at' in x ? [x] : Object.values(x).flatMap(flat));
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} against ${b}`);

for (const name of fightPacks()) {
  const { BEATS, DESK, DUCKS = {}, HURT, LAYERS, LENGTH, LEVELS, TOLD, WAS = {}, blows, parts, time } = await import(`../scripts/music/${name}.mjs`), ROUND = 8 * BEATS; // where its rounds begin

  test(`${name}: its pack is small enough and plays what the score says, and no more of it is unpacked at its hottest than of the orchestra's`, () => {
    const pack = fightPack(name), held = ({ layers }, names) => names.reduce((sum, layer) => sum + layers[layer].rate * (layers[layer].mono ? 1 : 2), 0);
    assert.ok(statSync(new URL(readdirSync(MUSIC).find((file) => file.startsWith(`${name}.`)), MUSIC)).size <= 1.6e6);
    for (const [what, told] of Object.entries(TOLD)) assert.deepEqual(pack[what], told, what);
    near(pack.bar, BAR);
    assert.deepEqual(Object.keys(pack.layers), Object.keys(LAYERS));
    for (const [layer, { bars, every, rate = 24000, mono = false }] of Object.entries(LAYERS)) assert.deepEqual([pack.layers[layer].bars, pack.layers[layer].every || undefined, pack.layers[layer].rate, Boolean(pack.layers[layer].mono)], [bars, every, rate, mono], layer);
    for (const names of [{ ...LEVELS.at(-1), ...HURT }, LAYERS].map(Object.keys)) assert.ok(held(pack, names) <= held(fightPack('orchestra-fight'), names), `${names}`);
  });

  test(`${name}: a bar is the one clock's, and every layer is cut from whole bars inside what is played`, () => {
    near(time(BEATS) - time(0), BAR);
    for (const [layer, { from, bars, every, loop, of = layer }] of Object.entries(LAYERS)) {
      assert.ok((from + bars) * BAR < LENGTH, layer);
      assert.ok(Object.keys(DESK).some((part) => part.startsWith(`${of}.`)), layer);
      if (loop) { near(time(ROUND), from * BAR); assert.equal(bars, every, layer); assert.equal(16 % bars, 0, layer); }
    }
    for (const part of Object.keys(DESK)) assert.ok(parts()[part], part);
    for (const part of [...Object.keys(DUCKS), ...Object.keys(WAS)]) assert.ok(part in DESK, part);
  });

  test(`${name}: what goes round plays the same notes every round, so its end leads into its beginning`, () => {
    for (const [part, notes] of Object.entries(parts())) {
      const { loop, every } = LAYERS[part.split('.')[0]] ?? {}, beats = BEATS * every;
      if (!loop) continue;
      // all that is written from half a round before the cut to the round's end, against the same a round on
      const from = (b) => flat(notes).filter(({ at }) => at > time(b) - 0.01 && at < time(b + ROUND) - 0.01).map(({ at, to = at, midi, kind, v, w = v, open = 0 }) => [(at - time(b)).toFixed(3), (to - at).toFixed(3), midi ?? kind, ...[v, w].map((x) => (x + 1e-6).toFixed(2)), open.toFixed(0)].join()).sort();
      for (let b = 0; b + beats < 3 * ROUND; b += ROUND) assert.deepEqual(from(b), from(b + beats), `${part}, from beat ${b}`);
    }
  });

  test(`${name}: each level keeps the one below, but for the slow pulse that the run takes over, and the tune begins with the round`, () => {
    LEVELS.forEach((level, n) => {
      for (const layer of Object.keys(level)) assert.ok(LAYERS[layer].loop, layer);
      if (n) assert.deepEqual(Object.keys(LEVELS[n - 1]).filter((layer) => !(layer in level)), n === 1 ? ['pulse'] : [], `level ${n}`);
    });
    for (const layer of Object.keys(HURT)) assert.ok(LAYERS[layer].loop && !LEVELS.some((level) => layer in level), layer);
    near(Math.min(...Object.entries(parts()).flatMap(([part, notes]) => (part.startsWith('tune.') ? flat(notes) : [])).map(({ at }) => at)), time(0));
  });

  test(`${name}: what is played once leads to the bar it says, and the blow falls on it`, () => {
    const LEADS = { lead: 'lead', fill: 'fill', big: 'fill' }, all = Object.entries(parts());
    for (const [layer, bars] of Object.entries(TOLD.before)) {
      const { from, bars: long } = LAYERS[layer], beat = (from + bars) * BAR, own = all.flatMap(([part, notes]) => (part.startsWith(`${LEADS[layer]}.`) ? flat(notes) : [])).filter(({ at }) => at >= from * BAR - 0.01 && at < beat + 0.01);
      assert.ok(long > bars, layer);
      assert.ok(own[0] && Math.min(...own.map(({ at }) => at)) < (from + 0.5) * BAR, `${layer} begins with its bars`);
      assert.ok(own.some(({ at }) => at < beat - 0.01 && at > beat - BAR / 4 - 0.01), `${layer} plays on into its last beat, or the last three of seven`);
    }
    if ('lead.metal' in DESK) for (const [layer, n] of [['lead', 0], ['fill', 0], ['big', 1]]) { const { at, long } = parts()[`${LEADS[layer]}.metal`][n]; near(at + long, (LAYERS[layer].from + TOLD.before[layer]) * BAR); }
    const loudest = flat(all.filter(([part]) => part.startsWith('fill.') && !part.endsWith('.metal')).map(([, notes]) => notes)).reduce((a, b) => (b.v > a.v ? b : a));
    near(loudest.at, (LAYERS.big.from + TOLD.before.big) * BAR);
    assert.ok(all.some(([part, notes]) => part.startsWith('drums.') && flat(notes).some(({ at }) => Math.abs(at - time(ROUND)) < 1e-6)), 'the full drums strike as their round begins');
    if (blows) assert.ok(blows.some((at) => Math.abs(at - time(ROUND)) < 1e-6));
  });
}
test('the chase plays the tune of its approved sample, a tone lower', () => {
  const FIRST = [64, 71, 67, 69, 62, 69, 66, 67, 64, 71], SAMPLE = [...FIRST, 74, 72, 71, 67, 69, 66, 64, ...FIRST, 76, 74, 72, 71, 72, 74, 76];
  assert.deepEqual(flat(chase.parts()['tune.horns']).filter(({ at }) => at < chase.time(8 * chase.BEATS) - 0.01).map(({ midi }) => midi + 2), SAMPLE);
});
test('a round cut from what goes on has no corner at its seam, and holds what rang on over its end', () => {
  const n = 48000, a = 50000, x = Float32Array.from({ length: a + n + 10 }, (_, i) => Math.sin(i * 0.0531) + 0.4 * Math.sin(i * 0.0173)), y = looped(x, a, n);
  const bend = (i) => Math.abs(y[(i + 1) % n] - 2 * y[i % n] + y[(i - 1 + n) % n]);
  let inside = 0;
  for (let i = 5000; i < 40000; i++) inside = Math.max(inside, bend(i));
  for (let i = n - 3000; i < n + 100; i++) assert.ok(bend(i) < inside * 1.5, `a corner at ${i - n}`);
  assert.equal(y[0], x[a]);
  near(y[n - 1], x[a - 1], 1e-6);
});

test('the same note on both sides of a seam is no louder in it, nor are strangers softer', () => {
  const n = 48000, a = 50000, same = Float32Array.from({ length: a + n }, (_, i) => Math.sin(2 * Math.PI * i * 480 / n)), y = looped(same, a, n);
  for (let i = 0; i < n; i++) near(y[i], same[a + i], 1e-4);
  const other = same.map((x, i) => (i < a ? Math.sin(2 * Math.PI * i * 777 / n) : x)), z = looped(other, a, n).subarray(n - 2000, n - 880);
  near(Math.sqrt(z.reduce((s, v) => s + v * v, 0) / z.length), Math.SQRT1_2, 0.08);
});

test('two ears made one are as loud in each as they were', () => {
  const l = Float32Array.from({ length: 5000 }, (_, i) => Math.sin(i * 0.1)), r = l.map((x, i) => 0.5 * x + 0.3 * Math.sin(i * 0.27)), power = (x) => x.reduce((s, v) => s + v * v, 0);
  const [one, two] = folded([l, r]);
  assert.deepEqual(one, two);
  near(power(one) / ((power(l) + power(r)) / 2), 1, 1e-3);
});

test('layers that were trimmed alone add up to the sum trimmed', () => {
  const noise = (k) => [0, 1].map((e) => Float32Array.from({ length: 4000 }, (_, i) => Math.sin(i * i * 0.001 * k + e))), a = noise(1), b = noise(2);
  const sum = trimmed(a.map((x, e) => x.map((v, i) => v + b[e][i])), 0.5), [p, q] = [trimmed(a, 0.5), trimmed(b, 0.5)];
  sum.forEach((x, e) => x.forEach((v, i) => near(v, p[e][i] + q[e][i], 1e-5)));
});
