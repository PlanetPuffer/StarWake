// Which calm piece sounds when, in the game's own sound (src/audio/audio.js) with its real packs, and what each calm opens with.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAudio } from '../src/audio/audio.js';
import { createCalm } from '../src/audio/calm.js';
import { readPack } from '../src/audio/pack.js';
import { createPacks } from '../src/audio/packs.js';
import { CALM } from '../src/audio/turns.js';
import { mergeVolume } from '../src/audio/volume.js';
import { createRng } from '../src/core/rng.js';
import { fakeContext, fakeTimer } from './audiokit.js';

const bytesOf = (file) => { const b = readFileSync(new URL(`../music/${file}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const there = async (file) => ({ ok: true, arrayBuffer: async () => bytesOf(file) });
const isCalm = (file) => CALM.some((piece) => piece.file === file);
const CALMLY = { scene: 'sector', stage: 0 }, WAVE = { scene: 'sector', stage: 1 };

/** The game's sound of a page of `seed`, in a sector. `to(seconds)` flies on, and gives every set of music heard; `most`: the calm packs at hand at most. */
async function flown(seed, answer = there, unpack = async () => ({ duration: 9.5 })) {
  const fake = fakeContext(), timer = fakeTimer(), packs = createPacks(answer), at = { most: 0 };
  const audio = createAudio(fake.Ctx, { seed, volume: mergeVolume({ off: false }), every: timer.every, later: timer.later, packs, unpack });
  audio.setMusic(7, 'belt');
  audio.setScene(CALMLY);
  audio.resume();
  const ctx = fake.clock();
  const to = async (seconds) => {
    const heard = [];
    for (const end = ctx.currentTime + seconds; ctx.currentTime < end; ctx.currentTime += 0.05) {
      timer.fire();
      await new Promise(setImmediate);
      if (heard.at(-1) !== audio.music()) heard.push(audio.music());
      at.most = Math.max(at.most, CALM.filter((piece) => packs.of(piece)).length);
    }
    return heard;
  };
  /** A fight of `seconds`, and the calm after it: the last thing heard. */
  const calmAfter = async (seconds = 12, calm = 24) => {
    audio.setScene(WAVE);
    await to(seconds);
    audio.setScene(CALMLY);
    return (await to(calm)).at(-1);
  };
  return { audio, to, calmAfter, at };
}

test('a sector of five fights: another piece after each, all four within eight calms, two packs at hand at most; another order on another visit', async () => {
  const orders = new Set();
  for (const seed of [1, 2, 3, 4]) {
    const { to, calmAfter, at } = await flown(seed), had = [(await to(20)).at(-1)];
    for (let n = 0; n < 7; n++) had.push(await calmAfter());
    assert.ok(had.every((name, n) => CALM.some((piece) => piece.name === name) && name !== had[n - 1]), had.join(' '));
    assert.equal(new Set(had).size, 4, had.join(' '));
    assert.equal(at.most, 2);
    orders.add(had.join());
  }
  assert.ok(orders.size > 1);
});

test('one unbroken calm: after about two minutes the next piece comes under the last, with no hole', async () => {
  const { to } = await flown(1);
  const [first] = (await to(95)).filter(Boolean), then = await to(60);
  assert.equal(then.length, 3, then.join(' | '));
  assert.ok(then[0] === first && then[1].split(', ').length === 2 && then[1].includes(first) && then[2] !== first, then.join(' | '));
});

test('the next piece late: what played comes back; broken: another card; not to be unpacked: what played, and then another, never the band', async () => {
  const first = []; // the first calm pack asked for is there, the others as each case has them
  const answering = (others) => { let one = null; return (file) => { if (!isCalm(file)) return there(file); one ??= file; return file === one ? there(file) : others(file); }; };
  const late = await flown(1, answering(() => new Promise(() => {})));
  first.push((await late.to(20)).at(-1), await late.calmAfter());
  assert.ok(first[0] && first[0] === first[1], first.join(' '));
  let refused = null;
  const broken = await flown(1, answering((file) => ((refused ??= file) === file ? { ok: false, status: 500 } : there(file))));
  const was = (await broken.to(20)).at(-1), next = await broken.calmAfter();
  assert.ok(next !== was && next !== 'band' && next, `${was}, ${next}`);
  const seen = [], bad = new Set(), spoilt = await flown(1, async (file) => { const answer = await there(file); return { ok: true, arrayBuffer: async () => { const bytes = await answer.arrayBuffer(); if (isCalm(file) && seen.push(file) === 2) for (const { pieces } of Object.values(readPack(bytes).layers)) for (const p of pieces) bad.add(p.byteLength); return bytes; } }; },
    async (bytes) => { if (bad.has(bytes.byteLength)) throw new Error('spoilt'); return { duration: 9.5 }; });
  const before = (await spoilt.to(20)).at(-1), after = await spoilt.calmAfter(), then = await spoilt.calmAfter(); // the third's pack is fetched only once the second is heard
  assert.ok(before !== 'band' && after === before && then !== before && CALM.find(({ name }) => name === then).file !== seen[1], `${before}, ${after}, ${then}`);
});

test('the next piece cannot be unpacked while the third is still on its way: what played comes back, not the band', async () => {
  const seen = [], bad = new Set(), { to, calmAfter } = await flown(1, async (file) => {
    if (isCalm(file) && seen.push(file) > 2) return new Promise(() => {});
    if (file === seen[1]) for (const { pieces } of Object.values(readPack(bytesOf(file)).layers)) for (const p of pieces) bad.add(p.byteLength);
    return there(file);
  }, async (bytes) => { if (bad.has(bytes.byteLength)) throw new Error('spoilt'); return { duration: 9.5 }; });
  const before = (await to(20)).at(-1), after = await calmAfter();
  assert.ok(before && before !== 'band');
  assert.equal(after, before);
});

test('a pack that comes late in a calm the band has begun: the band gives way to it once it can sound', async () => {
  let come = null;
  const slow = async () => { for (let i = 0; i < 100; i++) await new Promise(setImmediate); return { duration: 9.5 }; }; // 5 s to unpack
  const { to } = await flown(1, (file) => (isCalm(file) && !come ? new Promise((r) => { come = () => r(there(file)); }) : there(file)), slow);
  assert.equal((await to(8)).at(-1), 'band');
  come();
  const then = await to(24);
  assert.ok(CALM.some(({ name }) => name === then.at(-1)), then.join(' | '));
  assert.ok(then.every(Boolean), `silence while it is unpacked: ${then.join(' | ')}`);
});

test('a calm opens on its bed and a phrase of its tune within 3 s, the tick after them; of three beds running at most one has no phrase', async () => {
  for (const { name, file } of CALM) for (let seed = 0; seed < 12; seed++) {
    const param = () => ({ value: 1, ways: [], cancelScheduledValues() {}, linearRampToValueAtTime(v, t) { this.ways.push([t, v]); } }), lanes = [];
    const node = () => { const own = { gain: param(), connect() {}, disconnect() {}, start() {}, stop() {} }; lanes.push(own); return own; };
    const calm = createCalm({ createGain: node, createBufferSource: node }, {}, createRng(seed), async () => ({})), pack = readPack(bytesOf(file));
    calm.play(pack);
    const beds = new Map(), phrases = new Map();
    for (let t = 0; t < 200; t += 0.1) {
      calm.run(t);
      await null;
      for (const [layer, bar] of calm.laid()) if (layer === 'bed') beds.set(bar, null); else if (layer === 'first' || layer === 'second') phrases.set(bar, layer);
    }
    const [opens] = phrases.keys(), starts = [...beds.keys()];
    assert.ok(starts[0] < 0 && opens >= 0 && opens <= 2, `${name}: bed ${starts[0]}, phrase ${opens}`);
    const full = starts.map((b) => [...phrases].some(([p, layer]) => p - pack.layers[layer].from === b));
    assert.ok(full.every((x, n) => x || (n > 1 && full[n - 1] && full[n - 2])), `${name}: ${full}`);
    const tick = lanes.slice(1).find(({ gain }) => gain.ways.some(([, v]) => v > 0.1 && v < 0.2)); // out of all its lanes only the tick's comes in by steps
    assert.ok(tick.gain.ways.filter(([t]) => t < 7).every(([, v]) => v === 0) && Math.max(...tick.gain.ways.map(([, v]) => v)) === 0.5, name);
  }
});
