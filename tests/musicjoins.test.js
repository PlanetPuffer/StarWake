// The music's joins in the game's own sound (src/audio/audio.js): who plays when, and that nothing heard is ever cut short.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAudio } from '../src/audio/audio.js';
import { readPack } from '../src/audio/pack.js';
import { createPacks } from '../src/audio/packs.js';
import { CALM } from '../src/audio/turns.js';
import { mergeVolume } from '../src/audio/volume.js';
import { fakeContext, fakeTimer } from './audiokit.js';

const bytesOf = (file) => { const { buffer, byteOffset, length } = readFileSync(new URL(`../music/${file}`, import.meta.url)); return buffer.slice(byteOffset, byteOffset + length); };
const { bar: BAR } = readPack(bytesOf(CALM[0].file));
const CALMLY = { scene: 'sector', stage: 0 }, WAVE = { scene: 'sector', stage: 1 }, GATE = { scene: 'sector', stage: 4 }, ON = mergeVolume({ off: false });
const PIECE = { duration: 4 * BAR + 0.2, piece: true };

/** What `param` is at `t`, a time gone by: worked out once, for the gains a whole music goes through are asked for by each of its sounds. */
const known = new WeakMap();
function valueAt(param, t) {
  if (!known.has(param)) known.set(param, new Map());
  const at = known.get(param);
  if (!at.has(t)) at.set(t, replayed(param, t));
  return at.get(t);
}
/** The same, by the events it was given. */
function replayed({ value, events }, t) {
  let v = value, from = 0, pull = null; // `pull`: the target it is drawn to
  const now = (at) => (pull ? pull.v + (v - pull.v) * Math.exp(-(at - from) / pull.over) : v);
  for (const e of events) {
    if (e.kind !== 'target' && /Ramp/.test(e.kind)) {
      if (e.at > t) return now(from) + (e.v - now(from)) * Math.max(0, t - from) / (e.at - from);
      [v, from, pull] = [e.v, e.at, null];
    } else if (e.at > t) break;
    else [v, from, pull] = e.kind === 'set' ? [e.v, e.at, null] : [now(e.at), e.at, e];
  }
  return now(t);
}

/** The game's sound on a made-up clock, its pack as `answer` gives it: `to(t)` runs it there. `calm(t)` and `band(t)`: how loud each music stands, of its own full. */
async function flown(t, { answer = async (file) => ({ ok: true, arrayBuffer: async () => bytesOf(file) }), unpack = async () => PIECE } = {}) {
  const was = globalThis.OfflineAudioContext;
  globalThis.OfflineAudioContext = class { decodeAudioData() { return unpack(); } };
  t.after(() => { globalThis.OfflineAudioContext = was; });
  const fake = fakeContext(), timer = fakeTimer(), asked = [];
  const audio = createAudio(fake.Ctx, { volume: ON, every: timer.every, later: timer.later, packs: createPacks((file) => { asked.push(file); return answer(file); }) });
  audio.setMusic(7, 'belt');
  audio.setScene(CALMLY);
  audio.resume();
  const ctx = fake.clock(), built = new Set(fake.nodes);
  const to = async (end) => { for (; ctx.currentTime < end; ctx.currentTime += 0.025) { timer.fire(); await new Promise(setImmediate); } };
  const chain = (node) => { const way = []; for (let n = node; n && n.kind !== 'comp' && !way.includes(n); n = n.to?.[0]) way.push(n); return way.filter((n) => n.kind === 'gain'); };
  const sources = fake.nodes, paths = new Map();
  let seen = sources.length; // what runs from the start is no music
  // A source's way out, noted as it starts: it is unplugged once it is over.
  const noted = async (end) => { while (ctx.currentTime < end) { await to(ctx.currentTime + 0.025); for (; seen < sources.length; seen++) if (sources[seen].began !== undefined) paths.set(sources[seen], chain(sources[seen])); } };
  const product = (way, at) => way.reduce((v, n) => v * valueAt(n.gain, at), 1);
  const recorded = () => [...paths].filter(([n]) => n.buffer?.piece).map(([n, way]) => ({ way, began: n.began, ends: Math.min(n.ends ?? Infinity, n.began + PIECE.duration - n.offset) }));
  const loud = (own, at) => Math.max(0, ...[...paths].filter(([n]) => Boolean(n.buffer?.piece) === own && n.began <= at && at < (n.ends ?? n.began + PIECE.duration)).map(([, way]) => product(own ? way.slice(1) : way.filter((n) => built.has(n)), at)));
  return { audio, ctx, asked, timer, to: noted, product, recorded, calm: (at) => loud(true, at), band: (at) => loud(false, at) };
}

test('calm flight is the recorded piece; a fight is the band, and after it the piece comes back', async (t) => {
  const { audio, to, recorded, calm, band, asked, product } = await flown(t);
  await to(30);
  assert.equal(asked[0], CALM[0].file);
  assert.ok(calm(29) > 0.1 && band(29) === 0, `calm ${calm(29)}, band ${band(29)}`);
  audio.setScene(WAVE);
  await to(50);
  assert.ok(band(45) > 0 && calm(45) === 0, `calm ${calm(45)}, band ${band(45)}`);
  audio.setScene(CALMLY); // a breather between two waves: the band's
  await to(54);
  assert.equal(calm(53.9), 0);
  audio.setScene(WAVE);
  await to(60);
  audio.endMusic(true, null);
  audio.setScene(GATE);
  await to(90);
  assert.ok(calm(89) > 0.1 && band(89) === 0, `calm ${calm(89)}, band ${band(89)}`);
  audio.endMusic(false, 'bloom'); // lost in calm flight: there is still an ending
  audio.setScene(null);
  await to(94);
  assert.ok(band(93) > 0 && calm(93) === 0, `calm ${calm(93)}, band ${band(93)}`);
  await to(105);

  for (const { way, began, ends } of recorded()) {
    if (ends > 105) continue;
    const peak = Math.max(...Array.from({ length: 100 }, (_, i) => product(way, began + (ends - began) * i / 100)));
    assert.ok(product(way, ends) <= 0.01 * peak + 1e-9, `a sound begun at ${began.toFixed(2)} is cut at ${ends.toFixed(2)}, ${(product(way, ends) / peak).toFixed(3)} of its peak`);
  }
  const at = Array.from({ length: 260 }, (_, i) => i * 0.4), most = [calm, band].map((f) => Math.max(...at.map(f)));
  let both = 0, longest = 0;
  for (const x of at) longest = Math.max(longest, both = calm(x) > 0.25 * most[0] && band(x) > 0.25 * most[1] ? both + 0.4 : 0);
  assert.ok(longest <= 2 * BAR, `both musics stood over -12 dB for ${longest.toFixed(1)} s`);
});

test("called away for a fight: a swell ends its phrase over two bars of the fight's beat, a bed is gone in one of its own; the fight's drums wait for neither", async (t) => {
  const theirs = 240 / 96;
  for (const swelling of [true, false]) {
    const { audio, to, calm, band, recorded, product } = await flown(t);
    audio.setNear(swelling);
    await to(40);
    audio.setScene(WAVE);
    await to(50);
    const before = calm(39.9), share = (bars) => calm(40 + bars * theirs) / before, over = [0.1, 0.5, 1, 1.5].map(share);
    assert.ok(before > 0.3, `nothing played before: ${before}`);
    assert.ok([0.15, 0.2, 0.25, 0.3, 0.35].some((s) => band(40 + s) > 0), 'the fight waited');
    if (swelling) assert.ok(over[2] > 0.5 && over[3] > 0.25 && over.every((v, i) => !i || v <= over[i - 1] + 1e-9), `a swell's fall: ${over}`);
    else assert.ok(over[2] < 0.01, `a bed's fall: ${over}`);
    assert.ok(share(2.05) < 0.01, `still there after two bars: ${share(2.05)}`);
    for (const { way, began, ends } of recorded()) for (const s of [0.3, 0.6, 0.9, 1.2, 2]) if (began <= 40 && ends > 40 + s) assert.ok(product(way, 40 + s) <= product(way, 40) + 1e-9, `called away, a sound rose from ${product(way, 40)} to ${product(way, 40 + s)}`);
  }
});

test('the game paused between two waves is no rest: the band goes on, and the piece waits out what was left of it', async (t) => {
  const { audio, to, calm, band } = await flown(t);
  audio.setScene(WAVE);
  await to(20);
  audio.setScene(CALMLY);
  await to(23);
  audio.pause();
  await to(53);
  audio.resume();
  await to(55.5);
  assert.ok(calm(55.4) === 0 && [20, 30, 40, 50, 55].some((at) => band(at) > 0), `calm ${calm(55.4)}`);
  await to(75);
  assert.ok(calm(74.9) > 0.1, 'rested, and no piece came');
});

test('what music is heard can be asked: a piece by its name, the band, and both while one gives way to the other', async (t) => {
  const { audio, to } = await flown(t), heard = new Set();
  const until = async (end) => { for (let at = end - 20; at < end; at += 0.5) { await to(at + 0.5); heard.add(audio.music()); } };
  assert.equal(audio.music(), '');
  await to(20);
  assert.equal(audio.music(), CALM[0].name);
  audio.setScene(WAVE);
  await until(40);
  assert.deepEqual([...heard], [CALM[0].name, `${CALM[0].name}, band`, 'band'].filter((x) => heard.has(x)));
  assert.equal(audio.music(), 'band');
  audio.setScene(GATE);
  await to(60);
  assert.equal(audio.music(), CALM[0].name);
});

for (const [what, how] of [['missing', { answer: async () => ({ ok: false }) }], ['one that cannot be unpacked', { unpack: async () => { throw new Error('no'); } }]]) {
  test(`the pack ${what}: the band's calm music, at once and without a word`, async (t) => {
    const { to, band, calm } = await flown(t, how);
    await to(3);
    assert.ok(band(2.9) > 0 && calm(2.9) === 0);
  });
}

test('a pack that does not come is waited for 4 s, and then left for this stretch', async (t) => {
  const { to, band } = await flown(t, { answer: () => new Promise(() => {}) });
  await to(7);
  assert.equal(band(3.8), 0);
  assert.ok(band(6.9) > 0);
});

test('the next sector\'s piece is fetched while this one is flown, after this one\'s own: at the jump it is there, and nothing is waited for', async (t) => {
  let line = true;
  const { audio, asked, to, calm, band } = await flown(t, { answer: (file) => (line ? Promise.resolve({ ok: true, arrayBuffer: async () => bytesOf(file) }) : new Promise(() => {})) });
  await to(20);
  assert.equal(new Set(asked).size, 2);
  line = false; // from here on nothing more comes
  audio.setMusic(8, 'belt');
  await to(40);
  assert.equal(audio.music(), CALM.find(({ file }) => file === asked[1]).name);
  for (let at = 21; at < 39; at += 0.5) assert.ok(calm(at) > 0.1 && band(at) === 0, `a hole, or the band, at ${at}`);
});

test('a piece still on its way keeps the next one\'s from being asked for', async (t) => {
  const { asked, to } = await flown(t, { answer: () => new Promise(() => {}) });
  await to(2);
  assert.equal(asked.length, 1);
});

test('no piece is fetched with the music off', async () => {
  const off = [], { every, later } = fakeTimer(), silent = createAudio(fakeContext().Ctx, { every, later, packs: createPacks((f) => { off.push(f); return new Promise(() => {}); }) });
  silent.setMusic(1, 'belt');
  silent.resume();
  silent.setVolume({ ...ON, music: 0 });
  assert.deepEqual(off, []);
  silent.setVolume(ON);
  assert.equal(off.length, 1);
});
