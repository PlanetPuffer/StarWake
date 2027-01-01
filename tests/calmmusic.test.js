// The calm pieces: their packs in music/, the turns they take (src/audio/turns.js), and their player (src/audio/calm.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCalm } from '../src/audio/calm.js';
import { readPack } from '../src/audio/pack.js';
import { createPacks } from '../src/audio/packs.js';
import { CALM, createTurns } from '../src/audio/turns.js';
import { createRng } from '../src/core/rng.js';

const bytesOf = ({ file }) => { const b = readFileSync(new URL(`../music/${file}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

test('each calm pack is there and whole, and its pieces cover its layers\' bars', () => {
  for (const piece of CALM) {
    const bytes = bytesOf(piece), pack = readPack(bytes);
    for (const [name, { bars, pieces }] of Object.entries(pack.layers)) {
      assert.equal(pieces.length, Math.ceil(bars / pack.piece), name);
      for (const p of pieces) assert.equal(String.fromCharCode(...new Uint8Array(p, 0, 4)), 'OggS', name);
    }
    assert.throws(() => readPack(bytes.slice(0, bytes.byteLength - 10)), RangeError);
  }
});

test('all four calm pieces come, none twice running, and the Bloom\'s the commonest', () => {
  const draw = createTurns(CALM, createRng(3)), had = Array.from({ length: 5000 }, () => draw().name);
  assert.ok(had.every((x, i) => x !== had[i - 1]));
  const times = Object.fromEntries(['bloom-calm', 'synth-calm', 'piano-calm', 'title-calm'].map((name) => [name, had.filter((x) => x === name).length]));
  assert.deepEqual(times, { 'bloom-calm': 2000, 'synth-calm': 1000, 'piano-calm': 1000, 'title-calm': 1000 });
});

/** A player on a made-up clock: `to(t)` runs it there; `starts`, the clock time each source started at. */
async function player() {
  const starts = [], param = () => ({ value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }), node = () => ({ gain: param(), connect() {}, disconnect() {} });
  const calm = createCalm({ createGain: node, createBufferSource: () => ({ ...node(), start: (t) => starts.push(t), stop() {} }) }, {}, createRng(5), async () => ({}));
  let t = 0;
  const to = async (end) => { for (; t < end; t += 0.1) { calm.run(t); await null; } };
  return { calm, pack: readPack(bytesOf(CALM[0])), starts, to };
}

test('a piece starts with its air, tick and bed, every sound on the clock\'s bars', async () => {
  const { calm, pack, starts, to } = await player();
  await to(1);
  assert.equal(starts.length, 0);
  calm.play(pack);
  await to(40);
  assert.deepEqual([...new Set(calm.laid().map(([name]) => name))].filter((n) => ['air', 'tick', 'bed'].includes(n)).sort(), ['air', 'bed', 'tick']);
  assert.ok(starts[0] < 1.3, 'the first note as soon as it is unpacked');
  const phase = starts.map((t) => ((t - starts[0]) / pack.bar) % 1);
  assert.ok(phase.every((p) => Math.min(p, 1 - p) < 0.01), phase.map((p) => p.toFixed(2)).join(' '));
});

test('near something great: one swell, its horn 16 bars on, and no bed until 18 after it began', async () => {
  const { calm, pack, to } = await player();
  calm.play(pack);
  await to(8 * pack.bar);
  calm.near(true);
  await to(14 * pack.bar);
  const at = (name) => calm.laid().filter(([n]) => n === name).map(([, b]) => b), [swell] = at('swell');
  assert.equal(swell, 11);
  assert.deepEqual(at('horn'), [swell + 16]);
  await to(30.5 * pack.bar);
  assert.deepEqual(at('bed'), [swell + 18]);
});

/** A player in bar `at` of a piece when something great is near: what is laid out then, the time each source started at, and the bar's seconds. */
async function nearAt(at, pack) {
  const { calm, pack: bloom, starts, to } = await player(), { bar } = pack ?? bloom;
  calm.play(pack ?? bloom);
  await to((at - 1.5) * bar);
  const before = starts.length;
  calm.near(true);
  await to((at - 0.5) * bar);
  return { calm, to, bar, laid: calm.laid(), late: () => starts.slice(before).map((t) => Math.round((t - starts[0]) / bar)) };
}

test('a swell opens over a bed\'s last bars, whenever it comes', async () => {
  for (const [at, swell] of [[3, 5], [12, 12]]) {
    const { laid, to, bar, late } = await nearAt(at), beds = laid.filter(([n]) => n === 'bed').map(([, b]) => b);
    assert.deepEqual(laid.find(([n]) => n === 'swell'), ['swell', swell]);
    assert.deepEqual(beds, [0, swell - 11], `near in bar ${at}`);
    await to((swell + 1.5) * bar);
    assert.ok(late().includes(at), `the bed's end is heard from bar ${at}: ${late()}`);
  }
  const { laid } = await nearAt(11);
  assert.deepEqual(laid.filter(([n]) => n === 'bed'), [['bed', 0]], 'the bed under it is its own, where it should be');
});

test('from whatever bar of whichever bed a swell comes, a bed\'s last bars lie under its opening', async () => {
  for (const piece of CALM) {
    const pack = readPack(bytesOf(piece)), { bed, swell, horn } = pack.layers;
    for (let at = 1; at <= bed.every; at++) {
      const { laid } = await nearAt(at, pack), had = (name) => laid.filter(([n]) => n === name).map(([, b]) => b), [s] = had('swell');
      if (at >= 7 && at < 11) assert.equal(s, undefined, `${piece.name}: near in bar ${at}, it waits for the bed's end`);
      else {
        assert.equal(s, at < 7 ? at + 2 : at, `${piece.name}: near in bar ${at}`);
        assert.ok(had('bed').includes(s - 11) && s - 11 + bed.bars >= s + 3, `${piece.name}: near in bar ${at}`);
        assert.deepEqual(had('horn'), [s + horn.from - swell.from]);
      }
    }
  }
});

test('a piece whose tick lies in its bed plays, its horn and its next bed where its own swell has them', async () => {
  const pack = readPack(bytesOf(CALM.find(({ name }) => name === 'synth-calm')));
  assert.ok(!pack.layers.tick);
  const { laid, calm, to, bar } = await nearAt(11, pack), from = (name) => pack.layers[name].from;
  assert.deepEqual(laid.filter(([n]) => n === 'swell' || n === 'horn'), [['swell', 11], ['horn', 11 + from('horn') - from('swell')]]);
  await to(26.5 * bar);
  assert.deepEqual(calm.laid().filter(([n]) => n === 'bed'), [['bed', 11 + pack.layers.swell.bed]]);
});

test('a pack is fetched once, when it is wanted; a broken one not again before the next sector, and nothing is said', async () => {
  const [piece] = CALM, asked = [], settled = () => new Promise((r) => { setImmediate(r); });
  let answer = async () => ({ ok: true, arrayBuffer: async () => bytesOf(piece) });
  const packs = createPacks((file) => { asked.push(file); return answer(); });
  assert.equal(packs.of(piece), null);
  assert.equal(asked.length, 0, 'fetched before it was wanted');
  packs.want(piece);
  packs.want(piece);
  assert.ok(packs.coming(piece) && packs.of(piece) === null, 'heard of before it has come');
  await settled();
  assert.ok(packs.of(piece).layers.swell && !packs.coming(piece));
  packs.again();
  packs.want(piece);
  assert.deepEqual(asked, [piece.file]);
  packs.drop(piece);
  for (const bad of [async () => ({ ok: false }), async () => { throw new TypeError('no line'); }, async () => ({ ok: true, arrayBuffer: async () => bytesOf(piece).slice(0, 5000) })]) {
    const before = asked.length;
    packs.want(piece);
    assert.equal(asked.length, before, 'a second try in the same sector');
    packs.again();
    answer = bad;
    packs.want(piece);
    assert.equal(asked.length, before + 1);
    await settled();
    assert.ok(packs.of(piece) === null && !packs.coming(piece));
  }
});
