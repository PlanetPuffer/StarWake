// The music's joins in the game's own sound (src/audio/audio.js): who plays when, and that nothing heard is ever cut short.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createAudio } from '../src/audio/audio.js';
import { readPack } from '../src/audio/pack.js';
import { createPacks } from '../src/audio/packs.js';
import { CALM, FIGHTS, PLACES, createFightTurns, createTurns } from '../src/audio/turns.js';
import { createRng } from '../src/core/rng.js';
import { mergeVolume } from '../src/audio/volume.js';
import { fakeContext, fakeTimer } from './audiokit.js';

const bytesOf = (file) => { const { buffer, byteOffset, length } = readFileSync(new URL(`../music/${file}`, import.meta.url)); return buffer.slice(byteOffset, byteOffset + length); };
const { bar: BAR } = readPack(bytesOf(CALM[0].file));
const CALMLY = { scene: 'sector', stage: 0 }, WAVE = { scene: 'sector', stage: 1 }, GATE = { scene: 'sector', stage: 4 }, ON = mergeVolume({ off: false });
const PIECE = { duration: 4 * BAR + 0.2, piece: 'calm' }, LOUD = { ...PIECE, piece: 'fight' }, HOLD = { ...PIECE, piece: 'hold' }; // the last is one cello that dies away by itself, under what comes
const LOUD_SIZES = new Map(FIGHTS.flatMap(({ file }) => Object.entries(readPack(bytesOf(file)).layers)).flatMap(([name, { pieces }]) => pieces.map((p) => [p.byteLength, name])));
const isFight = (file) => FIGHTS.some((style) => style.file === file), isStyle = (name) => FIGHTS.some((style) => style.name === name);
const drawn = (seed) => createTurns(CALM, createRng(seed).fork('music'));
const FIRST = [...Array(99).keys()].find((seed) => drawn(seed)() === CALM[0]), SECOND = [drawn(FIRST)].map((draw) => (draw(), draw()))[0]; // the page whose first calm piece is that one, and its second
const BOSS = { scene: 'iron', stage: 0, theirs: 'hegemony' };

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

/** The game's sound on a made-up clock, its packs as `answer` gives them, the fight's only with `fights`: `to(t)` runs it there. `calm(t)`, `fight(t)` and `band(t)`: how loud each music stands, of its own full. */
const there = async (file) => ({ ok: true, arrayBuffer: async () => bytesOf(file) });
async function flown(t, { fights = false, early = false, answer = (file) => (fights || !isFight(file) ? there(file) : { ok: false, status: 404 }), unpack = async (bytes) => ({ undefined: PIECE, hold: HOLD }[LOUD_SIZES.get(bytes.byteLength)] ?? LOUD) } = {}) {
  const was = globalThis.OfflineAudioContext;
  globalThis.OfflineAudioContext = class { decodeAudioData(bytes) { return unpack(bytes); } };
  t.after(() => { globalThis.OfflineAudioContext = was; });
  const fake = fakeContext(), timer = fakeTimer(), asked = [];
  const audio = createAudio(fake.Ctx, { seed: FIRST, volume: ON, every: timer.every, later: timer.later, packs: createPacks(answer && ((file) => { asked.push(file); return answer(file); })) });
  if (early) audio.resume(); // the sound is there before any music is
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
  const loud = (own, at) => Math.max(0, ...[...paths].filter(([n]) => n.buffer?.piece === own && n.began <= at && at < (n.ends ?? n.began + PIECE.duration)).map(([, way]) => product(own ? way.slice(1) : way.filter((n) => built.has(n)), at)));
  const chords = () => [...paths.keys()].filter((n) => n.buffer === HOLD).map((n) => n.began); // when a fight's last chord was struck
  /** The sound turned off and on, and `seconds` of the new one, whose clock begins at 0. */
  const soundAgain = async (seconds) => {
    audio.setVolume(mergeVolume({ off: true }));
    audio.setVolume(ON);
    for (const now = fake.clock(); now.currentTime < seconds; now.currentTime += 0.025) { timer.fire(); await new Promise(setImmediate); }
  };
  return { audio, ctx, soundAgain, asked, timer, to: noted, product, recorded, chords, calm: (at) => loud('calm', at), fight: (at) => loud('fight', at), band: (at) => loud(undefined, at) };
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
  assert.equal(audio.music(), SECOND.name);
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

for (const [what, answer] of [['no page to fetch from', null], ['no music folder', async () => ({ ok: false, status: 404 })], ['no line', async () => { throw new TypeError('no line'); }], ['no answer, after 4 s', () => new Promise(() => {})]]) {
  test(`off your base with no pack at all, ${what}: the band plays there`, async (t) => {
    const { audio, to, band } = await flown(t, { answer });
    await to(1);
    audio.setPlace('hangar');
    audio.suspend();
    await to(6);
    audio.setPlace('launch');
    audio.resume();
    await to(20);
    assert.ok(audio.music() === 'band' && band(19) > 0, `${audio.music()}, at ${band(19)}`);
  });
}

test('the first sector\'s piece never comes: what played over your base is out 4 s after you are there, and the band plays; the next one\'s never: after the jump the last piece comes back', async (t) => {
  for (const [place, come] of [['launch', 0], ['jump', 1]]) { // and how many calm pieces do come
    const sent = [], { audio, to, band, calm } = await flown(t, { answer: (file) => (CALM.some((piece) => piece.file === file) && sent.push(file) > come ? new Promise(() => {}) : there(file)) });
    if (!come) audio.setPlace('hangar');
    await to(10);
    audio.setPlace(place);
    await to(30);
    audio.setMusic(8, 'belt');
    audio.setPlace(null);
    await to(33);
    if (!come) assert.equal(audio.music(), place, 'it is waited for');
    await to(46);
    if (come) assert.ok(audio.music() === CALM[0].name && calm(45) > 0.1 && [33, 37, 41, 45].every((at) => band(at) === 0), `after ${place}: ${audio.music()}, at ${calm(45)}`);
    else assert.ok(audio.music() === 'band' && band(45) > 0, `after ${place}: ${audio.music()}, at ${band(45)}`);
  }
});

test('the next sector\'s piece is fetched while this one is flown, after this one\'s own: at the jump it is there, and nothing is waited for', async (t) => {
  let line = true;
  const { audio, asked, to, calm, band } = await flown(t, { fights: true, answer: (file) => (line ? Promise.resolve({ ok: true, arrayBuffer: async () => bytesOf(file) }) : new Promise(() => {})) });
  await to(20);
  assert.equal(new Set(asked).size, 7, 'two calm pieces, the three fights and the two places a run may come to at any moment');
  line = false; // from here on nothing more comes
  audio.setPlace('jump');
  await to(30);
  audio.setMusic(8, 'belt');
  audio.setPlace(null);
  await to(50);
  assert.equal(audio.music(), SECOND.name);
  for (let at = 1; at < 49; at += 0.5) assert.equal(band(at), 0, `the band at ${at}`);
  for (let at = 21; at < 39; at += 0.5) assert.ok(calm(at) > 0.1, `a hole at ${at}`);
});

test('the run won is fetched in the story\'s last sector, and let go of in the next', async () => {
  const packs = createPacks(there), fetched = async (sector) => { packs.turn(sector); for (let i = 0; i < 20; i++) { packs.fetch(); await new Promise(setImmediate); } return packs.of(PLACES.won) !== null; };
  assert.deepEqual([await fetched(false), await fetched(true), await fetched(false)], [false, true, false]);
});

test('a piece still on its way keeps the next one\'s from being asked for', async (t) => {
  const { asked, to } = await flown(t, { answer: () => new Promise(() => {}) });
  await to(2);
  assert.equal(asked.length, 1);
});

test('the next sector\'s piece waits for the end of the launch\'s music, an example heard on the settings page while you are paused or not', async (t) => {
  const { audio, ctx, asked, timer, to } = await flown(t), calm = () => asked.filter((file) => CALM.some((piece) => piece.file === file)).length;
  audio.setPlace('launch');
  audio.setMusic(8, 'belt'); // the run's first sector
  await to(6);
  const before = calm();
  audio.pause();
  await to(ctx.currentTime + 2);
  audio.setPage(true);
  audio.sample('music');
  for (let i = 0; i < 200; i++) { timer.fire(); await new Promise(setImmediate); }
  assert.ok(audio.music(), 'no example is heard');
  assert.equal(calm(), before, 'the example let the next piece in');
  audio.setPage(false);
  audio.resume();
  await to(ctx.currentTime + 6);
  assert.equal(calm(), before, 'the next piece came in with the launch still on');
  audio.setPlace(null);
  await to(ctx.currentTime + 24);
  assert.equal(calm(), before + 1);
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

/** No sound of recorded music that ended by `till` was heard as it did, if it was cut short. */
function unbroken({ recorded, product }, till) {
  for (const { way, began, ends } of recorded()) {
    if (ends > till) continue;
    const peak = Math.max(...Array.from({ length: 100 }, (_, i) => product(way, began + (ends - began) * i / 100)));
    assert.ok(product(way, ends) <= 0.01 * peak + 1e-9, `a sound begun at ${began.toFixed(2)} is cut at ${ends.toFixed(2)}, ${(product(way, ends) / peak).toFixed(3)} of its peak`);
  }
}
/** From `a` to `b` music is always heard, but for `gap` s at most, and two are not both over -12 dB for more than `heap`. */
function joined(game, a, b, { gap = 0.6, heap = 2 * BAR } = {}) {
  const at = Array.from({ length: Math.round((b - a) / 0.1) }, (_, i) => a + i * 0.1), all = [game.calm, game.fight, game.band].map((f) => at.map(f)), most = all.map((x) => Math.max(...x) || 1);
  let none = 0, both = 0;
  at.forEach((t, i) => {
    const stand = all.filter((x, n) => x[i] > 0.25 * most[n]).length;
    none = all.some((x) => x[i] > 0) ? 0 : none + 0.1;
    both = stand > 1 ? both + 0.1 : 0;
    assert.ok(none <= gap + 1e-9, `nothing heard for ${none.toFixed(1)} s at ${t.toFixed(1)}`);
    assert.ok(both <= heap, `two musics stand for ${both.toFixed(1)} s at ${t.toFixed(1)}`);
  });
  unbroken(game, b);
}
/** In a recorded fight at level 3 since 20 s, now 45 s. */
async function fighting(t, more) {
  const game = await flown(t, { fights: true, ...more }), { audio, to } = game;
  await to(20);
  audio.setScene(WAVE);
  await to(23);
  audio.setHeat(3);
  await to(45);
  assert.ok(isStyle(audio.music()), audio.music());
  return game;
}

test('an ordinary fight is the recorded one, its breathers too, and its chord leads to the next calm piece; the band is not heard', async (t) => {
  const game = await fighting(t), { audio, to, calm, fight, band } = game;
  assert.ok(calm(44) === 0 && fight(44) > 0.2);
  audio.setScene(CALMLY);
  audio.setHeat(1);
  await to(49);
  assert.ok(fight(48.9) > 0 && calm(48.9) === 0 && !game.chords().length, 'a breather, and the fight was over');
  audio.setScene({ scene: 'sector', stage: 3 });
  audio.setHeat(2);
  await to(60);
  assert.equal(audio.fightLevel(), 2);
  audio.endMusic(true, null);
  audio.setScene(GATE);
  await to(64);
  audio.setScene(GATE);
  await to(85);
  assert.equal(audio.fightLevel(), null);
  assert.equal(audio.music(), SECOND.name);
  for (let at = 1; at < 85; at += 0.1) assert.equal(band(at), 0, `the band at ${at}`);
  joined(game, 2, 85, { heap: 4 * BAR }); // the calm piece comes a bar after the chord, over the bed that falls for four (how loud that is: fightplayer.test.js)
});

test('a fight with no last wave, left behind: after 6 s its chord, and the calm piece', async (t) => {
  const game = await fighting(t), { audio, to, calm, fight } = game;
  audio.setScene(CALMLY);
  await to(50);
  assert.equal(calm(49.9), 0);
  await to(75);
  assert.ok(game.chords().length === 1 && game.chords()[0] > 45 + 6 && game.chords()[0] < 45 + 6 + BAR + 1, `its chord at ${game.chords()}`);
  assert.ok(calm(74) > 0.1 && fight(74) === 0);
  joined(game, 20, 75, { heap: 4 * BAR });
});

test('a boss arrives in mid fight: its drums at once, the recorded fight out under them in a second and a half; he dies and a wave fights on: it comes back under his last chord', async (t) => {
  const game = await fighting(t), { audio, to, fight, band } = game;
  audio.setScene(BOSS);
  await to(60);
  assert.ok([0.2, 0.4, 0.6, 0.8].some((s) => band(45 + s) > 0), 'his drums waited');
  assert.ok(fight(46.7) === 0 && fight(45.5) > 0, `${fight(45.5)}, ${fight(46.7)}`);
  audio.endMusic(true, null);
  audio.setScene(WAVE);
  await to(90);
  assert.equal(fight(63), 0, 'the fight came over the ending');
  assert.ok(fight(70) > 0.1 && band(70) === 0);
  joined(game, 40, 90, { gap: 1 });
});

test('you fall in a fight: it is out in a second and a half under the lost ending, and then nothing', async (t) => {
  const game = await fighting(t), { audio, to, fight, band } = game;
  audio.endMusic(false, 'bloom');
  audio.setScene(null);
  await to(60);
  assert.ok([1, 2, 3].some((s) => band(45 + s) > 0), 'no ending');
  assert.equal(fight(46.7), 0);
  assert.ok(band(59) === 0 && game.calm(59) === 0 && fight(59) === 0);
  joined(game, 40, 49);
});

test('a jump out of a fight: it is out within two bars, and the next sector\'s calm piece comes without the band', async (t) => {
  const game = await fighting(t), { audio, to, calm, fight, band } = game;
  audio.setMusic(8, 'belt');
  audio.setScene(CALMLY);
  await to(70);
  assert.equal(fight(45.1 + 2 * BAR), 0);
  assert.ok(calm(49) > 0.1, 'the calm piece waited');
  for (let at = 46; at < 70; at += 0.1) assert.equal(band(at), 0, `the band at ${at}`);
  joined(game, 40, 70, { gap: 1 });
});

test('a run left from its pause: the music sinks over a second and a half, then the sound sleeps; the next run hears nothing of the last', async (t) => {
  const game = await fighting(t), { audio, to, ctx, fight, timer } = game;
  audio.pause();
  await to(48);
  audio.suspend();
  await to(49.7);
  const left = [0, 0.2, 0.5, 1, 1.6].map((s) => fight(48 + s));
  assert.ok(left[1] > 0.3 * left[0] && left[4] === 0 && left.every((v, i) => !i || v <= left[i - 1]), `${left}`);
  assert.equal(ctx.state, 'running', 'asleep before it was silent');
  timer.pass();
  await to(50);
  assert.equal(ctx.state, 'suspended');
  const from = ctx.currentTime;
  audio.setMusic(9, 'belt');
  audio.setScene(CALMLY);
  audio.resume();
  await to(from + 12);
  for (let at = from + 0.1; at < from + 12; at += 0.1) assert.equal(fight(at), 0, `the last run's fight at ${at}`);
  assert.ok(game.calm(from + 11) > 0.1);
});

test('a dock\'s sound as a run is left from its pause: the music sinks on under it, with no cut, and the sound sleeps after both', async (t) => {
  for (const wait of [0, 0.1, 0.4, 1]) {
    const game = await fighting(t), { audio, to, ctx, fight, timer } = game, was = `${wait} s in`;
    audio.pause();
    await to(48);
    audio.suspend();
    if (wait) await to(48 + wait);
    audio.buy();
    await to(49.7);
    const left = Array.from({ length: 33 }, (_, i) => fight(48 + i * 0.05));
    assert.ok(left[10] > 0.05 * left[0] && left.at(-1) < 0.01 * left[0], `${was}: ${left}`);
    assert.ok(left.every((v, i) => !i || (v <= left[i - 1] + 1e-9 && left[i - 1] - v < 0.25 * left[0])), `${was}: cut, or up again: ${left}`);
    timer.pass();
    await to(50);
    timer.pass();
    await new Promise(setImmediate);
    assert.equal(ctx.state, 'suspended', was);
    assert.equal(timer.timers.length, 0, `${was}: the music's timer runs on`);
  }
});

test('fights take turns: one goes on in its style through a breather and a pause, and when its enemies are back in eight bars; the next has another; a boss and a base draw none', async (t) => {
  const game = await flown(t, { fights: true }), { audio, to } = game, styles = [];
  const styleAt = async (at) => { await to(at); return audio.music(); };
  await to(20);
  audio.setScene({ ...WAVE, base: true });
  await to(24);
  audio.setScene(BOSS);
  await to(28);
  audio.setScene(CALMLY);
  await to(54);
  for (const at of [55, 155, 255]) {
    await to(at);
    audio.setScene(WAVE);
    const style = await styleAt(at + 8);
    audio.setScene(CALMLY);
    await to(at + 12); // a breather
    audio.setScene(WAVE);
    assert.equal(await styleAt(at + 16), style, 'after a breather');
    audio.pause();
    await to(at + 20 + 9 * BAR);
    audio.resume();
    assert.equal(await styleAt(at + 22 + 9 * BAR), style, 'after a pause');
    audio.setScene(CALMLY);
    await to(at + 24 + 9 * BAR + 7 * BAR);
    assert.equal(audio.fightLevel(), null, 'it was not over');
    audio.setScene(WAVE);
    assert.equal(await styleAt(at + 32 + 16 * BAR), style, 'back in eight bars');
    audio.setScene(CALMLY);
    styles.push(style);
  }
  const bag = createFightTurns({ fights() {}, of: () => ({ bar: BAR }) }, createRng(7).fork('music:fights')), cards = styles.map(() => { bag.fly(Infinity); bag.begin(); return bag.now().name; });
  assert.deepEqual(styles, cards, 'the boss or the base drew a card');
});

test('a sound turned on before there is any music has the recorded fights too', async (t) => {
  const { audio, to } = await flown(t, { fights: true, early: true });
  await to(20);
  audio.setScene(WAVE);
  await to(30);
  assert.match(audio.music(), /-fight$/);
});

test('the sound turned off and on: a fight that was going on keeps its style', async (t) => {
  const { audio, to, soundAgain } = await flown(t, { fights: true });
  await to(20);
  audio.setScene(WAVE);
  await to(30);
  const style = audio.music();
  assert.match(style, /-fight$/);
  await soundAgain(8);
  assert.equal(audio.music(), style);
});

test('the sound turned off and on in a long calm: the next fight has another style all the same', async (t) => {
  const { audio, to, soundAgain } = await flown(t, { fights: true });
  await to(20);
  audio.setScene(WAVE);
  await to(30);
  const style = audio.music();
  audio.setScene(CALMLY);
  await to(60);
  audio.setScene(WAVE);
  await soundAgain(8);
  assert.match(audio.music(), /-fight$/);
  assert.notEqual(audio.music(), style);
});

test('an attack on your base keeps the band: its waves play no recorded fight, and its last breath no chord of one', async (t) => {
  const game = await flown(t, { fights: true }), { audio, to, fight, band, chords } = game;
  await to(20);
  audio.setScene({ ...WAVE, base: true });
  await to(45);
  for (let at = 21; at < 45; at += 0.5) assert.ok(fight(at) === 0, `the recorded fight at ${at}`);
  assert.ok(Array.from({ length: 40 }, (_, i) => band(30 + i / 10)).some((v) => v > 0), 'nothing played');
  audio.setScene(CALMLY);
  await to(70);
  assert.deepEqual(chords(), []);
});

test('the fight\'s pack not there as a fight starts, or its sounds not to be unpacked: the band plays all of that fight', async (t) => {
  let come;
  const late = await flown(t, { answer: (file) => (isFight(file) ? new Promise((r) => { come = () => r(there(file)); }) : there(file)) });
  await late.to(20);
  late.audio.setScene(WAVE);
  await late.to(25);
  come();
  await late.to(40);
  late.audio.setScene(CALMLY);
  await late.to(44);
  late.audio.setScene(WAVE);
  await late.to(50);
  for (const at of [24, 30, 38, 48]) assert.ok(late.fight(at) === 0 && Array.from({ length: 20 }, (_, i) => late.band(at + i / 10)).some((v) => v > 0), `at ${at}`);
  late.audio.setScene(GATE);
  await late.to(80);
  late.audio.setScene(WAVE);
  await late.to(95);
  assert.ok(isStyle(late.audio.music()), 'and the next is recorded');
  const bad = await flown(t, { fights: true, unpack: async (bytes) => { if (LOUD_SIZES.has(bytes.byteLength)) throw new Error('no'); return PIECE; } });
  await bad.to(20);
  bad.audio.setScene(WAVE);
  await bad.to(40);
  assert.equal(bad.audio.music(), 'band');
  joined(bad, 10, 40);
});
