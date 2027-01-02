// The calm pieces: their packs in music/, the turns they take (src/audio/turns.js), and their player (src/audio/calm.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createCalm } from '../src/audio/calm.js';
import { readPack } from '../src/audio/pack.js';
import { createPacks } from '../src/audio/packs.js';
import { CALM, FIGHTS, PLACES, createTurns } from '../src/audio/turns.js';
import { createRng } from '../src/core/rng.js';

const bytesOf = ({ file }) => { const b = readFileSync(new URL(`../music/${file}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const [FIGHT] = FIGHTS;

test('each pack is there and whole, and its pieces cover its layers\' bars', () => {
  for (const file of readdirSync(new URL('../music/', import.meta.url))) {
    const bytes = bytesOf({ file }), pack = readPack(bytes);
    for (const [name, { bars, pieces }] of Object.entries(pack.layers)) {
      assert.equal(pieces.length, Math.ceil(bars / pack.piece), name);
      for (const p of pieces) assert.equal(String.fromCharCode(...new Uint8Array(p, 0, 4)), 'OggS', name);
    }
    assert.throws(() => readPack(bytes.slice(0, bytes.byteLength - 10)), RangeError);
  }
});

test('all four calm pieces come, none twice running, each as often', () => {
  const draw = createTurns(CALM, createRng(3)), had = Array.from({ length: 5000 }, () => draw().name);
  assert.ok(had.every((x, i) => x !== had[i - 1]));
  const times = Object.fromEntries(['bloom-calm', 'synth-calm', 'piano-calm', 'title-calm'].map((name) => [name, had.filter((x) => x === name).length]));
  assert.deepEqual(times, { 'bloom-calm': 1250, 'synth-calm': 1250, 'piano-calm': 1250, 'title-calm': 1250 });
});

/** A player on a made-up clock: `to(t)` runs it there; `starts`, the clock time each source started at. */
async function player(unpack = async () => ({})) {
  const starts = [], param = () => ({ value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }), node = () => ({ gain: param(), connect() {}, disconnect() {} });
  const calm = createCalm({ createGain: node, createBufferSource: () => {
    const own = { ...node(),
      start: (at, from = 0) => { starts.push(at); sounds.push([own.buffer.of, at]); playing.set(own, at + (own.buffer.duration ?? Infinity) - from); },
      stop: () => { if (playing.has(own)) stops.push([own.buffer.of, t]); over(own); } };
    return own;
  } }, {}, createRng(5), unpack);
  const playing = new Map(), over = (source) => { if (playing.delete(source)) source.onended(); }; // each source that plays, and when it ends
  const sounds = [], stops = []; // `[its sound, when]` of each source started, and stopped before its end
  let t = 0;
  const to = async (end) => { for (; t < end; t += 0.1) { for (const [source, at] of playing) if (t >= at) over(source); calm.run(t); await null; } };
  return { calm, pack: readPack(bytesOf(CALM[0])), starts, sounds, stops, to };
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

test('however long something great is near, a piece has one swell; another once it was away and is near again, or in the next piece', async () => {
  const { calm, pack, to } = await player(), had = new Set(), { bar } = pack;
  const till = async (from, end) => { for (let b = from; b < end; b++) { await to(b * bar); for (const [name, at] of calm.laid()) if (name === 'swell') had.add(at); } return had.size; };
  calm.play(pack);
  calm.near(true);
  assert.equal(await till(1, 120), 1);
  calm.near(false);
  await till(120, 122);
  calm.near(true);
  assert.equal(await till(122, 200), 2);
  calm.play(readPack(bytesOf(CALM[3])));
  assert.equal(await till(200, 300), 3);
});

/** A player in bar `at` of its clock when something great is near: what is laid out then, the bar each source started in since, the bar's seconds, and how far into its bed the piece is there. */
async function nearAt(at, pack) {
  const { calm, pack: bloom, starts, to } = await player(), { bar } = pack ?? bloom;
  calm.play(pack ?? bloom);
  await to((at - 1.5) * bar);
  const before = starts.length, age = at - Math.max(...calm.laid().filter(([n]) => n === 'bed').map(([, b]) => b));
  calm.near(true);
  await to((at - 0.5) * bar);
  return { calm, to, bar, age, laid: calm.laid(), late: () => starts.slice(before).map((t) => Math.round((t - starts[0]) / bar)) };
}

test('from whatever bar of whichever bed a swell comes, a bed\'s last bars lie under its opening and are heard', async () => {
  for (const piece of CALM) {
    const pack = readPack(bytesOf(piece)), { bed, swell, horn } = pack.layers;
    for (let at = 2; at <= bed.every + 1; at++) { // the clock's bar: the first bed began before it, so that its bars and the second's are both gone through
      const { calm, laid, to, bar, age, late } = await nearAt(at, pack), had = (name) => laid.filter(([n]) => n === name).map(([, b]) => b), [s] = had('swell');
      const what = `${piece.name}: near in bar ${at}, bar ${age} of the bed`;
      if (age >= 7 && age < 11) {
        assert.equal(s, undefined, `${what}, it waits for the bed's end`);
        await to((at - age + 11.5) * bar);
        assert.deepEqual(calm.laid().filter(([n]) => n === 'swell' || n === 'bed').map(([n, b]) => [n, b]), [['bed', at - age], ['swell', at - age + 11]], `${what}: it comes there, before any other bed`);
      } else {
        assert.equal(s, age < 7 ? at + 2 : at, what);
        assert.ok(had('bed').includes(s - 11) && s - 11 + bed.bars >= s + 3, what);
        assert.deepEqual(had('horn'), [s + horn.from - swell.from]);
        await to((s + 1.5) * bar);
        if (age === 11) assert.equal(had('bed').filter((b) => b <= at).length, 1, `${what}: the bed under it is its own, where it should be`);
        else assert.ok(late().includes(at), `${what}: the bed's end is heard from there: ${late()}`);
      }
    }
  }
});

test('a piece whose tick lies in its bed plays, its horn and its next bed where its own swell has them', async () => {
  const pack = readPack(bytesOf(CALM.find(({ name }) => name === 'synth-calm')));
  assert.ok(!pack.layers.tick);
  const { laid, calm, to, bar } = await nearAt(11, pack), from = (name) => pack.layers[name].from, [, s] = laid.find(([n]) => n === 'swell');
  assert.deepEqual(laid.filter(([n]) => n === 'horn'), [['horn', s + from('horn') - from('swell')]]);
  await to((s + 15.5) * bar);
  assert.deepEqual(calm.laid().filter(([n]) => n === 'bed'), [['bed', s + pack.layers.swell.bed]]);
});

const PACKS = CALM.map((piece) => readPack(bytesOf(piece)));
/** Whose the packed `bytes` are, by their place in PACKS. */
const ownerOf = (bytes) => PACKS.findIndex(({ layers }) => Object.values(layers).some(({ pieces }) => pieces.includes(bytes)));
/** What they unpack to: whose it is, and its seconds, a layer's last piece as long as what is left of it. */
const unpacked = async (bytes) => {
  const of = ownerOf(bytes), { layers, piece, bar, spare } = PACKS[of], { bars, pieces } = Object.values(layers).find((layer) => layer.pieces.includes(bytes));
  return { of, duration: Math.min(piece, bars - pieces.indexOf(bytes) * piece) * bar + 2 * spare };
};

test('of five sectors\' pieces only the one that plays stays unpacked, with what still falls; one that comes back plays again', async () => {
  const { calm, sounds, stops, to } = await player(unpacked), bar = Math.max(...PACKS.map((p) => p.bar));
  for (const [sector, n] of [0, 1, 2, 3, 0].entries()) {
    const from = sector * 60;
    calm.play(PACKS[n]);
    await to(from + 1.5 * bar);
    if (sector) assert.deepEqual(new Set(calm.held()), new Set([PACKS[[0, 1, 2, 3, 0][sector - 1]], PACKS[n]]), 'let go while it was heard');
    await to(from + 59);
    assert.deepEqual(calm.held(), [PACKS[n]]);
    assert.ok(sounds.some(([own, t]) => own === n && t > from && t < from + 2 * bar), `sector ${sector + 1}: its piece did not come`);
    assert.ok(sounds.every(([own, t]) => own === n || t < from + 6 * bar), 'the last one played on'); // it falls over two bars, and is laid out two ahead
  }
  assert.ok(stops.every(([own, t]) => own !== 0 || t > 60 + bar), 'stopped while it was heard');
});

test('a sector left within the second: what played falls out whole, and only the last sector\'s piece is kept', async () => {
  const { calm, sounds, stops, to } = await player(unpacked), { bar } = PACKS[0];
  calm.play(PACKS[0]);
  await to(30);
  calm.play(PACKS[1]);
  await to(30.6);
  calm.play(PACKS[2]);
  await to(30.7);
  assert.ok(calm.held().includes(PACKS[0]) && calm.held().includes(PACKS[2]));
  await to(60);
  assert.deepEqual(calm.held(), [PACKS[2]]);
  assert.ok(sounds.some(([own, t]) => own === 2 && t < 30.7 + 2 * bar));
  assert.ok(stops.every(([, t]) => t > 30 + 2 * bar), 'cut short');
});

test('of a piece called away for a fight nothing stays unpacked once it is out; asked for again it starts on the next bar, however slow to unpack', async () => {
  let asked = 0;
  const { calm, sounds, to } = await player((bytes) => { asked++; return unpacked(bytes); }), { bar } = PACKS[0];
  calm.play(PACKS[0]);
  await to(20);
  calm.leave(20, 2);
  await to(30);
  assert.deepEqual(calm.held(), []);
  const before = asked;
  calm.play(PACKS[0]);
  await to(40);
  assert.ok(asked > before, 'not unpacked again: something held it');
  const [, back] = sounds.find(([, t]) => t > 30);
  assert.ok(back < 30 + bar + 0.2, `back at ${back}`);
});

/** A gain's loudness with its automation, by the Web Audio rules; `jumps()`, where it steps. */
function automated() {
  let events = []; // `[when, loudness, whether a ramp ends there]`
  const at = (t) => {
    const n = events.findLastIndex(([when]) => when <= t), before = events[n], after = events[n + 1];
    if (!before) return null;
    return after?.[2] ? before[1] + (after[1] - before[1]) * (t - before[0]) / (after[0] - before[0]) : before[1];
  };
  return {
    value: 1,
    cancelScheduledValues(t) { events = events.filter(([when]) => when < t); },
    setValueAtTime(v, t) { events.push([t, v, false]); },
    linearRampToValueAtTime(v, t) { events.push([t, v, true]); },
    jumps: () => events.slice(1).filter(([when, v]) => Math.abs(v - at(when - 1e-6)) > 1e-2).map(([when]) => when),
  };
}

test('no loudness ever steps, wherever in a rise or a fall a new way begins', async () => {
  for (const leftAt of [3, 7, 11, 15.5, 30]) {
    const gains = [], node = () => { const gain = automated(); gains.push(gain); return { gain, connect() {}, disconnect() {} }; };
    const calm = createCalm({ createGain: node, createBufferSource: () => ({ ...node(), start() {}, stop() {} }) }, {}, createRng(5), async () => ({}));
    calm.near(true); // from the piece's start, while its tick still rises
    calm.play(PACKS[0]);
    for (let t = 0; t < 60 * PACKS[0].bar; t += 0.1) {
      if (t >= leftAt * PACKS[0].bar) calm.near(false);
      calm.run(t);
      await null;
    }
    assert.deepEqual(gains.flatMap((g) => g.jumps()), [], `left at bar ${leftAt}`);
  }
});

test('a swell left early is not unpacked to its end, for nobody would hear it', async () => {
  const { layers: { swell }, bar } = PACKS[0], unpacked = new Set();
  const { calm, to } = await player(async (bytes) => { unpacked.add(bytes); return {}; });
  calm.near(true);
  calm.play(PACKS[0]);
  await to(7 * bar);
  calm.near(false);
  await to(50 * bar);
  const had = swell.pieces.filter((p) => unpacked.has(p)).length;
  assert.ok(had > 0 && had < swell.pieces.length - 2, `${had} of ${swell.pieces.length}`);
});

test('of a piece called away nothing more is unpacked, for what would start after its fall nobody would hear; and while it plays only what runs on is kept', async () => {
  for (let bars = 3; bars < 13; bars += 0.5) {
    let asked = 0;
    const { calm, to } = await player(async () => { asked++; return {}; }), { bar, layers: { air, tick } } = PACKS[0];
    calm.play(PACKS[0]);
    await to(bars * bar);
    assert.ok(calm.count(PACKS[0]) <= air.pieces.length + tick.pieces.length, `${calm.count(PACKS[0])} kept after ${bars} bars`);
    const before = asked;
    calm.leave(bars * bar, bar);
    await to((bars + 6) * bar);
    assert.equal(asked - before, 0, `called away after ${bars} bars`);
  }
});

test('a sound that is over is let go, not held until its layer ends', async () => {
  const ended = [], sources = [], param = () => ({ value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }), node = () => ({ gain: param(), connect() {}, disconnect() {} });
  const calm = createCalm({ createGain: node, createBufferSource: () => { const s = { ...node(), start() {}, stop() { ended.push(s); } }; sources.push(s); return s; } }, {}, createRng(5), async () => ({}));
  let t = 0;
  const to = async (end) => { for (; t < end; t += 0.1) { calm.run(t); await null; } };
  calm.play(PACKS[0]);
  await to(4.5 * PACKS[0].bar);
  const [first] = sources;
  first.onended();
  calm.leave(20);
  await to(40);
  assert.ok(ended.length && !ended.includes(first), 'a source that had ended was still held');
});

test('a pack is fetched once, when it is wanted; a broken one not again before the next sector, and nothing is said', async () => {
  const [piece, next] = CALM, asked = [], settled = () => new Promise((r) => { setImmediate(r); });
  let answer = async () => ({ ok: true, arrayBuffer: async () => bytesOf(piece) });
  const packs = createPacks((file) => { asked.push(file); return file === piece.file ? answer() : [FIGHT, PLACES.over, PLACES.jump].some((x) => x.file === file) ? { ok: true, arrayBuffer: async () => bytesOf({ file }) } : new Promise(() => {}); }), of = (file) => asked.filter((x) => x === file).length;
  packs.fights([FIGHT]);
  packs.turn();
  packs.calms(piece, next);
  assert.equal(packs.of(piece), null);
  assert.equal(asked.length, 0, 'fetched before it was wanted');
  packs.fetch();
  packs.fetch();
  assert.ok(packs.coming(piece) && packs.of(piece) === null, 'heard of before it has come');
  assert.deepEqual(asked, [piece.file], 'the next one asked for beside it');
  for (let i = 0; i < 4; i++) await settled();
  assert.ok(packs.of(piece).layers.swell && !packs.coming(piece));
  assert.ok(packs.of(FIGHT).levels.length, "the fight's pack was not there by itself");
  assert.deepEqual(asked, [piece.file, PLACES.over.file, PLACES.jump.file, FIGHT.file, next.file]);
  packs.drop(piece);
  for (const bad of [async () => ({ ok: false }), async () => { throw new TypeError('no line'); }, async () => ({ ok: true, arrayBuffer: async () => bytesOf(piece).slice(0, 5000) })]) {
    const before = of(piece.file);
    packs.fetch();
    assert.equal(of(piece.file), before, 'a second try in the same sector');
    packs.turn();
    packs.calms(piece, next);
    answer = bad;
    packs.fetch();
    assert.equal(of(piece.file), before + 1);
    await settled();
    assert.ok(packs.of(piece) === null && !packs.coming(piece));
  }
  assert.equal(of(next.file), 1);
});

test('a request that hangs is given up after a minute, and what waited behind it is fetched; one no longer wanted, at once', async () => {
  const sent = new Map(), due = new Set(), settled = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => { setImmediate(r); }); };
  let hangs = CALM[0].file;
  const packs = createPacks((file, signal) => {
    sent.set(file, signal);
    return file === hangs ? new Promise((_, lost) => { signal.addEventListener('abort', () => lost(signal.reason)); }) : Promise.resolve({ ok: true, arrayBuffer: async () => bytesOf({ file }) });
  }, (fn, ms) => { const own = { fn, ms }; due.add(own); return () => due.delete(own); });
  packs.fights([FIGHT]);
  packs.calms(CALM[0], CALM[1]);
  packs.fetch();
  await settled();
  assert.ok(packs.coming(CALM[0]) && packs.of(FIGHT) === null);
  assert.deepEqual([...due].map(({ ms }) => ms), [60000]);
  for (const { fn } of due) fn();
  await settled();
  assert.ok(sent.get(CALM[0].file).aborted && packs.broken(CALM[0]), 'still waited for');
  assert.ok([FIGHT, PLACES.over, PLACES.jump, CALM[1]].every((piece) => packs.of(piece)), 'nothing else came');
  assert.equal(due.size, 0, 'the time of a pack that came runs on');
  hangs = CALM[2].file;
  packs.calms(CALM[1], CALM[2]);
  packs.fetch();
  await settled();
  assert.ok(!sent.get(hangs).aborted);
  packs.calms(CALM[1], CALM[3]);
  await settled();
  assert.ok(sent.get(hangs).aborted && due.size === 0, 'still on its way, for a card no longer wanted');
});

test('a game without its music folder asks once in all; one pack that is not there is not asked for again, the others are', async () => {
  const fly = async (there) => {
    const asked = [], packs = createPacks(async (file) => { asked.push(file); return there(file) ? { ok: true, arrayBuffer: async () => bytesOf({ file }) } : { ok: false, status: 404 }; });
    for (let n = 0; n < 9; n++) {
      packs.turn();
      packs.calms(CALM[n % 4], CALM[(n + 1) % 4]);
      packs.fetch();
      for (let i = 0; i < 3; i++) await new Promise((r) => { setImmediate(r); });
      assert.equal(packs.of(CALM[n % 4]) !== null, there(CALM[n % 4].file));
      assert.ok(!packs.coming(CALM[n % 4]), 'waited for');
    }
    return asked;
  };
  assert.equal((await fly(() => false)).length, 1);
  const lacks = CALM[2].file, asked = await fly((file) => file !== lacks);
  assert.equal(asked.filter((file) => file === lacks).length, 1);
});

test('the packs of this sector and of the next are kept, and of no other; one left behind on its way is not kept when it comes', async () => {
  const waiting = new Map(), settled = () => new Promise((r) => { setImmediate(r); });
  const packs = createPacks((file) => new Promise((come) => { waiting.set(file, () => come({ ok: true, arrayBuffer: async () => bytesOf({ file }) })); }));
  packs.fights([FIGHT]);
  const come = async (n) => { waiting.get(CALM[n].file)?.(); await settled(); for (const { file } of [PLACES.over, PLACES.jump, FIGHT]) { waiting.get(file)?.(); await settled(); } };
  const kept = () => CALM.filter((p) => packs.of(p)).map((p) => p.name), enter = (n, next = (n + 1) % 4) => { packs.turn(); packs.calms(CALM[n], CALM[next]); packs.fetch(); };
  for (const n of [0, 1, 2, 3, 0]) {
    enter(n);
    await come(n);
    assert.ok(packs.of(CALM[n]));
    await come((n + 1) % 4);
    assert.ok(packs.of(CALM[(n + 1) % 4]) && packs.of(FIGHT) && packs.of(PLACES.over) && packs.of(PLACES.jump) && kept().length <= 2, kept().join(' '));
  }
  enter(2, 3); // and on, before it has come
  enter(3, 0);
  enter(0, 3);
  enter(3, 0);
  await come(2);
  assert.ok(!packs.of(CALM[2]), 'kept, though two sectors back');
  enter(1, 2);
  assert.ok(packs.coming(CALM[1]), 'not asked for again');
});

test('taking off wants the launch and the first sector\'s piece; the next one\'s waits till the launch\'s music is over, which is told once', async () => {
  const asked = [], packs = createPacks(async (piece) => { asked.push(piece); return { ok: true, arrayBuffer: async () => bytesOf({ file: piece }) }; });
  packs.fights([FIGHT]);
  const fetched = async () => { for (let i = 0; i < 20; i++) { packs.fetch(); await new Promise((r) => { setImmediate(r); }); } return CALM.filter((p) => packs.of(p)).map((p) => p.name); };
  packs.calms(CALM[0], CALM[3]); // the run before's has gone, and the next card's turn is to come
  packs.between([PLACES.hangar, PLACES.launch]);
  await fetched();
  packs.takeOff();
  packs.between(null);
  assert.deepEqual(await fetched(), [CALM[0].name], 'the run before\'s piece is done with');
  assert.ok(packs.of(PLACES.launch) && packs.of(PLACES.hangar), 'the hangar plays till its next bar, and once more if you turn back');
  packs.calms(CALM[0], CALM[1]); // the run begins, under the launch's music
  assert.deepEqual(await fetched(), [CALM[0].name], 'no room for two calm pieces yet');
  assert.ok(packs.of(PLACES.launch) && !asked.includes(CALM[1].file));
  assert.deepEqual([packs.landed(), packs.landed()], [true, false]);
  assert.deepEqual(await fetched(), [CALM[0].name, CALM[1].name]);
  assert.ok(packs.of(PLACES.launch) === null && packs.of(PLACES.hangar) === null, 'the launch is over, and is held still');
});
