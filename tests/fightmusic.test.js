// The score of a fight's music, and how its layers are cut: rounds with no end that add up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trimmed } from '../scripts/music/last.mjs';
import { looped } from '../scripts/music/pack.mjs';
import { DESK, DUCKS, HURT, LAYERS, LENGTH, LEVELS, TOLD, WAS, blows, parts, time } from '../scripts/music/orchestra-fight.mjs';

const BAR = 30 / 13, flat = (x) => (Array.isArray(x) ? x.flatMap(flat) : 'at' in x ? [x] : Object.values(x).flatMap(flat));
const near = (a, b, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} against ${b}`);

test('a bar is the one clock\'s, and every layer is cut from whole bars inside what is played', () => {
  near(time(4) - time(0), BAR);
  for (const [name, { from, bars, every, loop, of = name }] of Object.entries(LAYERS)) {
    assert.ok((from + bars) * BAR < LENGTH, name);
    assert.ok(Object.keys(DESK).some((part) => part.startsWith(`${of}.`)), name);
    if (loop) { near(time(32), from * BAR); assert.equal(bars, every, name); assert.equal(16 % bars, 0, name); }
  }
  for (const part of Object.keys(DESK)) assert.ok(parts()[part], part);
  for (const part of [...Object.keys(DUCKS), ...Object.keys(WAS)]) assert.ok(part in DESK, part);
});

test('what goes round plays the same notes every round, so its end leads into its beginning', () => {
  for (const [part, notes] of Object.entries(parts())) {
    if (!LAYERS[part.split('.')[0]]?.loop) continue;
    const round = (n) => flat(notes).filter(({ at }) => at > time(32 * n) - 0.01 && at < time(32 * n + 32) - 0.01).map(({ at, to = at, midi, kind, v }) => [(at - time(32 * n)).toFixed(3), (to - at).toFixed(3), midi ?? kind, (v + 1e-6).toFixed(2)].join()).sort();
    assert.deepEqual(round(1), round(2), part);
    assert.deepEqual(round(0), round(1), `${part}, the round before the cut`);
  }
});

test('each level keeps the one below, but for the slow pulse that the run takes over, and the tune begins with the round', () => {
  LEVELS.forEach((level, n) => {
    for (const layer of Object.keys(level)) assert.ok(LAYERS[layer].loop, layer);
    if (n) assert.deepEqual(Object.keys(LEVELS[n - 1]).filter((layer) => !(layer in level)), n === 1 ? ['pulse'] : [], `level ${n}`);
  });
  for (const layer of Object.keys(HURT)) assert.ok(LAYERS[layer].loop && !LEVELS.some((level) => layer in level), layer);
  near(Math.min(...flat(parts()['tune.horns']).map(({ at }) => at)), time(0));
});

test('what is played once leads to the bar it says, and the blow falls on it', () => {
  for (const [name, bars] of Object.entries(TOLD.before)) assert.ok(LAYERS[name].bars > bars, name);
  const loudest = parts()['fill.drums'].reduce((a, b) => (b.v > a.v ? b : a));
  near(loudest.at, (LAYERS.big.from + TOLD.before.big) * BAR);
  assert.ok(blows.some((at) => Math.abs(at - time(32)) < 1e-6));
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

test('layers that were trimmed alone add up to the sum trimmed', () => {
  const noise = (k) => [0, 1].map((e) => Float32Array.from({ length: 4000 }, (_, i) => Math.sin(i * i * 0.001 * k + e))), a = noise(1), b = noise(2);
  const sum = trimmed(a.map((x, e) => x.map((v, i) => v + b[e][i])), 0.5), [p, q] = [trimmed(a, 0.5), trimmed(b, 0.5)];
  sum.forEach((x, e) => x.forEach((v, i) => near(v, p[e][i] + q[e][i], 1e-5)));
});
