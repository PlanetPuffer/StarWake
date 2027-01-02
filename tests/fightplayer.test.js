// The player of a fight's recorded music (src/audio/fightmusic.js), heard off line with the calm pieces' (calm.js) as the game drives the two: sounds made for hearing, a tone a layer (tests/fightscene.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createFight } from '../src/audio/fightmusic.js';
import { createBars } from '../src/audio/recorded.js';
import { createRng } from '../src/core/rng.js';
import { RATE, calmPack, clicks, fightPack, fightPacks, halves, largestFall, madeSounds, playScene, toneOf } from './fightscene.js';
import { madeBy } from './madekit.js';
import { createOffline } from './offlineaudio.js';

const made = madeSounds(), BAR = made.fight.bar, PHASES = Array.from({ length: 16 }, (_, i) => i / 16);
const SILENT = 0.00316; // -50 dB
const CLICK = 0.012;    // above every tone; a cut of the softest layer, whole, is over it
const play = (seconds, script, more = {}) => playScene({ ...made, rate: RATE, seconds, script, ...more });
/** When bar `b` of the scene's clock is: the calm piece starts at once. */
const at = (b) => 0.13 + b * BAR;
const tone = (s, name) => toneOf(s.left, RATE, made.hz[name]);
const near = (x, want, within, what) => assert.ok(Math.abs(x - want) <= within, `${what}: ${x}, not ${want}`);
/** The bar at which `name` is first heard at half of what it comes to in the next half second, after bar `from`. */
function onset(s, name, from) {
  const loud = tone(s, name), i0 = Math.round(s.bars.timeOf(from) * 100), i = loud.findIndex((v, k) => k >= i0 && v > SILENT);
  const full = Math.max(...loud.slice(i, i + 50)), k = loud.findIndex((v, n) => n >= i && v >= full / 2);
  return s.bars.at(k / 100);
}
/** What no change may do: stop a sound that is heard, start one late, or click; nor fall by over 6 dB in half a second, unless it may (`falls`). */
function whole(s, what, falls = 6) {
  const cut = s.ctx.cuts.filter((c) => c.loud > SILENT), sharp = Math.max(...clicks(s.left, RATE, 2700)), fall = largestFall(halves(s));
  assert.deepEqual(cut, [], `${what}: stopped while heard`);
  assert.equal(s.ctx.starts.filter((x) => x.late).length, 0, `${what}: started late`);
  assert.ok(sharp < CLICK, `${what}: a click of ${sharp.toFixed(4)}`);
  assert.ok(fall.dB <= falls, `${what}: falls ${fall.dB.toFixed(1)} dB at ${fall.at} s`);
}
/** A calm piece comes on bar `b`: it opens within its bed, each of its sounds on the one clock's bars, so that no beat of it is beside the fight's; heard at once, whole a bar later, and then one of the tune's quiet phrases. */
function calmComes(s, b, what) {
  const starts = s.ctx.starts.filter((x) => x.name.startsWith('calm') && s.bars.at(x.t) > b - 0.5), bed = tone(s, 'calm:bed'), loud = (bar) => bed[Math.round(s.bars.timeOf(bar) * 100)];
  for (const { name, t, offset } of starts) { const own = s.bars.at(t - offset + made.calm.spare); near((own - Math.round(own)) * BAR, 0, 1e-6, `${what}: ${name} on a bar`); }
  const first = (layer) => starts.find((x) => layer.test(x.name))?.t ?? Infinity;
  near(first(/calm:bed/), s.bars.timeOf(b), 0.0101, `${what}: the calm piece`);
  near(first(/calm:(first|second)/), s.bars.timeOf(b + 1), 0.0101, `${what}: its tune`);
  assert.ok(loud(b + 0.1) > SILENT && loud(b + 0.5) > 0.4 * loud(b + 1.5) && loud(b + 1) > 0.9 * loud(b + 1.5) && loud(b + 1.5) > 0.03, `${what}: the calm piece rises over a bar`);
}
const levelled = (s) => s.levels.filter(({ level }) => level !== null).map(({ t, level }) => [Math.ceil(s.bars.at(t)), level]);
/** What is heard at bar `b`, of the fight: by layer, in dB over the sound as it was made. */
const LOUD = Object.fromEntries(Object.entries(made.fight.layers).map(([name, { pieces }]) => { const { channels: [a] } = made.sounds(pieces[0]); return [name, Math.hypot(...a.subarray(4000, 12000)) / Math.sqrt(8000)]; }));
function heard(s, b) {
  const i = Math.round(s.bars.timeOf(b) * 100);
  return Object.fromEntries(Object.keys(made.fight.layers).map((name) => [name, tone(s, `fight:${name}`)[i] / LOUD[name]]).filter(([, v]) => v > 0.02).map(([name, v]) => [name, Math.round(20 * Math.log10(v) * 2) / 2]));
}
const sorted = (o) => Object.fromEntries(Object.entries(o).sort());
function atLevel(s, b, want, what) {
  const got = heard(s, b);
  assert.deepEqual(Object.keys(got).sort(), Object.keys(want).sort(), what);
  for (const [name, dB] of Object.entries(want)) near(got[name], dB, 0.6, `${what}: ${name}`);
}

test('with warning: a lead-in of a bar from the next bar on, the calm piece falling under it, and the layers on the bar after, at any moment of a bar', async () => {
  for (const x of PHASES) {
    const s = await play(at(13), (t, g) => { g.pack = t >= at(6 + x); }), what = `asked ${x} of a bar in`, land = s.fight.land();
    assert.equal(land, x > 0.93 ? 9 : 8, what);
    near((onset(s, 'fight:lead', 6) - land + 1) * BAR, 0, 0.0101, `${what}: the lead's stroke`);
    const lead = tone(s, 'fight:lead'), breath = Math.max(...lead.slice(...[-8, -3].map((n) => Math.round(s.bars.timeOf(land - 1) * 100) + n)));
    assert.ok(breath > 0.15 * LOUD.lead, `${what}: the breath before it, ${breath}`);
    for (const name of ['bed', 'pulse']) near((onset(s, `fight:${name}`, 6) - land) * BAR, 0, 0.0201, `${what}: ${name}`);
    atLevel(s, land + 2.5, made.fight.levels[0], what);
    for (const name of ['bed', 'air', 'tick']) assert.ok(tone(s, `calm:${name}`)[Math.round(s.bars.timeOf(land + 1) * 100)] < SILENT, `${what}: calm's ${name} is gone`);
    whole(s, what);
  }
});

test('with none: the end of a fill from the next beat, and the bed and the run on the bar after it', async () => {
  for (const x of PHASES) {
    const s = await play(at(13), (t, g) => { [g.pack, g.level] = [t >= at(6 + x), 1]; }), what = `asked ${x} of a bar in`, land = s.fight.land(), beat = Math.ceil((6 + x + 0.075) * 4) / 4;
    assert.equal(land, Math.ceil(beat), what);
    near((onset(s, 'fight:fill', 6) - beat) * BAR, 0, 0.0201, `${what}: the fill`);
    for (const name of ['bed', 'run']) near((onset(s, `fight:${name}`, 6) - land) * BAR, 0, 0.0201, `${what}: ${name}`);
    atLevel(s, land + 3.5, made.fight.levels[1], what);
    whole(s, what);
  }
});

/** A fight at `level` from bar 8 on. */
const fightAt = (level, more) => (t, g, bars) => { g.pack = t >= at(6.5); g.level = t >= at(8.2) ? level : 0; more?.(t, g, bars); };

test('up a level a bar, a fill running into the upper two, the top one with its tune as a phrase starts, for a phrase at least; down one every two bars', async () => {
  const s = await play(at(34), (t, g) => { g.pack = t >= at(6.5); g.level = t < at(8.5) ? 0 : t < at(18.3) ? 4 : 0; });
  assert.deepEqual(levelled(s), [[6, -1], [8, 0], [9, 1], [10, 2], [11, 3], [16, 4], [20, 3], [22, 2], [24, 1], [26, 0]].map(([b, l], i) => [i ? b : 7, l]));
  for (const [name, b] of [['run', 9], ['strings', 10], ['drums', 11], ['brass', 11], ['tune', 16]]) near((onset(s, `fight:${name}`, b - 0.9) - b) * BAR, 0, 0.0201, name);
  for (const [name, b] of [['fill', 10], ['big', 14]]) near((onset(s, `fight:${name}`, b - 0.9) - b) * BAR, 0, 0.0101, name);
  for (const [b, level] of [[13.5, 3], [18.5, 4], [30, 0]]) atLevel(s, b, made.fight.levels[level], `bar ${b}`);
  whole(s, 'up and down');
});

test('called off, a fight says at once how long it still takes to go out, before it is next laid out: what comes in another key waits for it', async () => {
  for (const over of [false, true]) {
    const { fight } = await play(at(20), fightAt(3)), clock = at(20);
    assert.equal(fight.left(clock), 0);
    fight.tell(null, 0, false, false, over);
    const said = fight.left(clock);
    near(said, over ? 2 * BAR : 1.5, 0.1, `over: ${over}`);
    fight.run(clock);
    near(fight.left(clock), said, 0.001, 'and it is so');
  }
});

test('the tune comes in on a phrase\'s start whenever it is asked for, and every layer on a bar', async () => {
  for (let i = 0; i < 16; i++) {
    const s = await play(at(30), (t, g) => { g.pack = t >= at(6.5); g.level = t >= at(8.2 + i * 0.53) ? 4 : 0; }), b = onset(s, 'fight:tune', 6);
    near((b - Math.round(b)) * BAR, 0, 0.0201, 'the bar');
    assert.equal((Math.round(b) - s.fight.land()) % 4, 0, `asked ${i}: bar ${b}`);
    assert.ok(b - (8.2 + i * 0.53) < 9, `asked ${i}: waited till bar ${b}`);
    for (const name of ['run', 'strings', 'soft', 'drums', 'brass']) { const c = onset(s, `fight:${name}`, 6); near((c - Math.round(c)) * BAR, 0, 0.0201, name); }
    whole(s, `asked ${i}`);
  }
});

test('over: the last chord on the next bar, the players leave one after another, and a calm piece comes a bar later, on the same clock', async () => {
  for (const x of PHASES) for (const level of x * 16 % 4 ? [3] : [0, 1, 2, 4]) {
    const from = 21 + x, s = await play(at(32), fightAt(level, (t, g) => { g.over = t >= at(from); })), what = `level ${level}, over ${x} of a bar in`, end = x > 0.93 ? 23 : 22;
    for (const name of ['end', 'hold']) near((onset(s, `fight:${name}`, 20) - end) * BAR, 0, 0.0101, `${what}: ${name}`);
    calmComes(s, end + 1, what);
    const quietest = Math.min(...halves(s).slice(Math.round(s.bars.timeOf(end) * 10), Math.round(s.bars.timeOf(end + 4) * 10)));
    assert.ok(quietest > -30, `${what}: a hole between the chord and the calm piece, ${quietest.toFixed(1)} dB`);
    if (level === 4) assert.ok(heard(s, end + 0.6).tune === undefined && heard(s, end + 1.2).run > -14 && heard(s, end + 2).bed > -10, `${what}: the tune first, then the run, the bed last`);
    assert.deepEqual(heard(s, end + 5), {}, what);
    assert.deepEqual(s.ctx.playing().filter((p) => p.name.startsWith('fight')), [], `${what}: left over`);
    whole(s, what);
  }
});

test('hurt: from the next beat all is shut down over a bar, the heart and the low choir over it; healed, back over two', async () => {
  for (const x of PHASES) {
    const s = await play(at(30), fightAt(3, (t, g) => { g.hurt = t >= at(18 + x) && t < at(22 + x); })), what = `hurt ${x} of a bar in`, beat = Math.ceil((18 + x + 0.075) * 4) / 4;
    near((onset(s, 'fight:heart', 10) - beat) * BAR, 0, 0.03, `${what}: the heart`);
    const well = heard(s, 17.5), shut = heard(s, beat + 2);
    near(shut.heart, 5, 0.6, what);
    near(shut.choir, 5, 0.6, what);
    near(shut.run - well.run, -6, 1, `${what}: the run is low, and aside`); // its tone is under where it is shut
    atLevel(s, 27, made.fight.levels[3], `${what}: and back`);
    whole(s, what);
  }
  const s = await play(at(24), fightAt(4, (t, g) => { g.hurt = t >= at(18); })), high = heard(s, 22).tune;
  assert.ok(high === undefined || high > -40, 'and nothing of it stops');
});

test('hurt in the two upper levels the soft drums are out, so that no more than eight layers are heard; and back in the ones below', async () => {
  for (const level of [3, 4]) {
    const s = await play(at(34), fightAt(level, (t, g) => { g.hurt = t >= at(20); if (t >= at(25)) g.level = 2; })), shut = Object.keys(heard(s, 23.5));
    assert.ok(shut.length <= 8 && shut.includes('heart') && shut.includes('drums') && !shut.includes('soft'), `level ${level}: ${shut}`);
    assert.ok('soft' in heard(s, 33), `level ${level}: hurt, two levels down`);
    whole(s, `level ${level}`);
  }
});

test('paused: drums and tune are out in 0.4 s and the rest plays on; back over a bar; after a minute only the bed', async () => {
  const s = await play(at(60), fightAt(4, (t, g) => { g.paused = (t >= at(20.3) && t < at(22.3)) || t >= at(26.3); g.level = 4; }));
  const { soft, drums, tune, ...rest } = made.fight.levels[4];
  atLevel(s, 20.3 + 0.5 / BAR, rest, 'paused');
  atLevel(s, 23.6, made.fight.levels[4], 'back');
  atLevel(s, 56, { bed: 0 }, 'after a minute');
  whole(s, 'paused', 12); // drums that are to be out in 0.4 s
  const up = await play(at(40), fightAt(2, (t, g) => { g.paused = t >= at(9.5) && t < at(20); }));
  assert.ok(levelled(up).every(([b]) => b < 11 || b > 19), 'no step is taken in a pause');
  atLevel(up, 26, made.fight.levels[2], 'after it');
});

test('turned on in mid-battle: the bed and the pulse on a fresh bar, rising over it, then a level a bar', async () => {
  const s = await play(40, (t, g) => { [g.pack, g.level, g.silent] = [true, 3, true]; });
  assert.deepEqual(levelled(s).map(([, l]) => l).filter((l) => l >= 0), [0, 1, 2, 3]);
  const bed = tone(s, 'fight:bed'), t0 = s.bars.timeOf(s.fight.land());
  assert.ok(t0 < 0.3, 'at once');
  assert.ok(bed[Math.round((t0 + 0.5 * BAR) * 100)] < 0.6 * bed[Math.round((t0 + BAR) * 100) - 3]);
  assert.equal(s.ctx.starts.filter((x) => x.name.startsWith('fight:lead')).length, 0);
  atLevel(s, 10, made.fight.levels[3], 'level 3');
  whole(s, 'turned on');
});

test('the clock jumped: what played goes, and it starts again as if just turned on', async () => {
  let gone = false;
  const s = await play(at(34), fightAt(3), { step: (t) => { if (gone || t < at(18.4)) return 0.025; gone = true; return 3.2 * BAR; } });
  const after = levelled(s).filter(([b]) => b > 19);
  assert.deepEqual(after.map(([, l]) => l).filter((l) => l >= 0), [0, 1, 2, 3]);
  atLevel(s, 31, made.fight.levels[3], 'level 3 again');
  assert.deepEqual(s.ctx.cuts.filter((c) => c.loud > SILENT), []);
});

test('a piece that is not there in time: its layer falls and comes back on a bar; one that never comes leaves the rest playing', async () => {
  for (const [late, hitch] of [[13], [Infinity], [13, 0.1], [13, 0.06], [13, 0.03]]) { // `hitch`: a long frame ends so long before its bar
    const from = at(12) - hitch - 0.4, step = (t) => (t >= from && t < from + 0.025 ? 0.4 - (t - from) : 0.025);
    const slow = made.fight.layers.strings.pieces[1], s = await play(at(40), fightAt(2), { step, wait: (bytes, t) => (bytes === slow && (t < at(20) || late === Infinity) ? late : 0.05) }), what = `${late} s, a long frame to ${hitch} s before`;
    const strings = tone(s, 'fight:strings'), i = Math.round(s.bars.timeOf(12) * 100);
    assert.ok(strings[i - 60] > 0.5 * LOUD.strings && strings[i + 20] < SILENT, `${what}: gone by its bar`);
    const [a, z] = [11.5, 12.5].map((b) => Math.round(s.bars.timeOf(b) * RATE)), sharp = Math.max(...clicks(s.left.subarray(a, z), RATE, 2700).slice(5)); // the first are the cut made here
    assert.ok(sharp < 0.001, `${what}: its sound ends before it is silent, a click of ${sharp.toFixed(4)}`);
    const { strings: _, ...rest } = made.fight.levels[2];
    atLevel(s, 30, late === Infinity ? rest : made.fight.levels[2], what);
    atLevel(s, 34, made.fight.levels[2], `${what}, its next piece`);
    whole(s, what);
  }
});

test('a pack whose first sounds are slow: the calm piece plays on till they are there; one whose are broken never starts, and says so', async () => {
  const slow = await play(at(18), (t, g) => { g.pack = t >= at(6.5); }, { wait: (bytes, t) => (t < at(8) && made.sounds(bytes).name.startsWith('fight') ? 7 : 0) }), { bars } = slow;
  assert.ok(tone(slow, 'calm:bed')[Math.round(bars.timeOf(9) * 100)] > 0.03 && slow.fight.land() === 11, `lands on ${slow.fight.land()}`);
  whole(slow, 'slow');
  const broken = await play(at(12), (t, g) => { g.pack = t >= at(6.5); }, { wait: (bytes) => (made.sounds(bytes).name.startsWith('fight:bed') ? Infinity : 0) });
  assert.ok(broken.fight.broken() && broken.fight.level() === null);
  assert.ok(tone(broken, 'calm:bed')[Math.round(broken.bars.timeOf(10) * 100)] > 0.03);
});

test('called off, it is out within a second and a half; with calm to follow it goes over two bars, under the calm piece; a new fight takes over from the last one\'s end', async () => {
  const off = await play(at(22), fightAt(4, (t, g) => { if (t >= at(18.4)) [g.pack, g.silent] = [false, true]; }));
  assert.deepEqual(heard(off, 18.4 + 1.6 / BAR), {});
  whole(off, 'called off, for nothing', Infinity);
  for (const x of PHASES) { // as audio.js tells it when calm flight is next
    const s = await play(at(26), fightAt(4, (t, g) => { if (t >= at(18 + x)) [g.pack, g.over] = [false, true]; })), what = `called off ${x} of a bar in, for calm`;
    assert.deepEqual(heard(s, 20.1 + x), {}, what);
    calmComes(s, x > 0.93 ? 20 : 19, what);
    whole(s, what);
  }
  for (const x of PHASES) {
    const s = await play(at(32), fightAt(2, (t, g) => { g.over = t >= at(16.5) && t < at(17 + x * 2); })), what = `again ${x * 2} bars after the chord`;
    atLevel(s, 28, made.fight.levels[2], what);
    const two = s.ctx.playing().filter((p) => p.loud > SILENT).map((p) => p.name.split(':')[1]);
    assert.equal(new Set(two).size, two.length, `${what}: ${two}`);
    whole(s, what);
  }
});

test('whatever is asked for inside whatever join, it ends in the right place with the right layers, and nothing left over', async () => {
  for (let seed = 1; seed <= 24; seed++) {
    const rng = createRng(seed).fork('fight'), last = { level: seed % 5, hurt: seed % 3 === 0, over: seed % 4 === 0 };
    let next = at(5);
    const s = await play(at(60.4), (t, g) => {
      if (t > at(40)) return Object.assign(g, last, { pack: true, paused: false });
      if (t < next) return undefined;
      next = t + rng.range(0.03, rng.chance(0.3) ? 9 : 1.6);
      const what = rng.pick(['level', 'level', 'hurt', 'hurt', 'over', 'paused', 'pack', 'pack']);
      if (what === 'level') g.level = rng.int(0, 4);
      else if (what === 'pack') g.pack = g.pack ? rng.chance(0.7) : true;
      else g[what] = !g[what];
      return undefined;
    }, { wait: (_, t) => 0.02 + (t * 37 % 1) * 0.1, step: () => rng.range(0.016, 0.06) });
    const what = `seed ${seed}`, { hurt } = made.fight;
    if (last.over) {
      assert.deepEqual(heard(s, 58), {}, what);
      assert.ok(s.ctx.playing().every((p) => p.name.startsWith('calm')), what);
    } else {
      const got = heard(s, 58), want = { ...made.fight.levels[last.level], ...(last.hurt ? hurt : {}) };
      if (!last.hurt) atLevel(s, 58, want, what);
      else for (const name of Object.keys(got)) assert.ok(name in want, `${what}: ${name} left over`);
      const names = s.ctx.playing().filter((p) => p.loud > SILENT).map((p) => p.name.split(':').slice(0, 2).join(':'));
      assert.equal(new Set(names).size, names.length, `${what}: ${names}`);
      assert.ok(names.every((n) => n.startsWith('fight')), what);
      assert.deepEqual(s.fight.laid().filter(([, out]) => out === Infinity).map(([name]) => name).sort(), Object.keys(want).sort(), `${what}: what goes on`);
    }
    whole(s, what, Infinity); // pauses and calls-off fall faster; what they may not do is cut
  }
});

test('one long frame before a bar moves neither the fight\'s first bar nor a step its fill has begun for', async () => {
  const script = (t, g) => { g.pack = t >= at(6.5); g.level = t < at(8.5) ? 0 : 4; }, smooth = levelled(await play(at(20), script)).slice(1);
  for (const b of [8, 11, 16]) for (const before of [0.14, 0.2, 0.25, 0.3, 0.4, 0.6]) for (const long of [0.15, 0.3]) {
    let done = false;
    const from = b * BAR - before + 0.1, s = await play(at(20), script, { step: (t) => { if (done || t < from) return 0.025; done = true; return long; } }), what = `${long} s, ${before} s before bar ${b}`;
    assert.deepEqual(levelled(s).slice(1), smooth, what);
    whole(s, what);
  }
  for (const before of [0.15, 0.25, 0.35]) { // with no warning, as the fill plays
    let done = false;
    const from = 7 * BAR - before + 0.1, s = await play(at(13), (t, g) => { [g.pack, g.level] = [t >= at(6.1), 1]; }, { step: (t) => { if (done || t < from) return 0.025; done = true; return 0.25; } });
    assert.equal(s.fight.land(), 7);
    whole(s, `no warning, ${before} s before`);
  }
});

test('over in the last second before a bar that is laid out already, its first or one a fill runs to: the last chord is on that bar all the same', async () => {
  for (const before of [0.9, 0.5, 0.3, 0.2]) for (const [bar, level] of [[8, 0], [11, 3], [16, 4]]) {
    const s = await play(at(bar + 8), (t, g) => { g.pack = t >= at(6.5); g.level = t < at(8.2) ? 0 : level; g.over = t >= at(bar) - before; }), what = `over ${before} s before bar ${bar}`;
    near(onset(s, 'fight:end', bar - 0.9), bar, 0.02, what);
    assert.equal(s.levels.at(-1).level, null);
    whole(s, what);
  }
});

test('hurt in the last second before a bar that is laid out already: the heart on its beat, however slow to unpack, but none before the fight has landed', async () => {
  const slow = { wait: (bytes) => (made.sounds(bytes).name.startsWith('fight') ? 0.35 : 0) };
  const s = await play(at(20), fightAt(4, (t, g) => { g.hurt = t >= at(16) - 0.9; }), slow);
  near(onset(s, 'fight:heart', 10), Math.ceil(s.bars.at(at(16) - 0.9 + 0.14) * 4) / 4, 0.02, 'before the tune');
  whole(s, 'before the tune');
  const early = await play(at(14), (t, g) => { g.pack = t >= at(6.5); g.level = 1; g.hurt = t >= at(6.6); });
  assert.ok(onset(early, 'fight:heart', 5) >= early.fight.land() - 0.02, `the heart at ${onset(early, 'fight:heart', 5)}`);
  whole(early, 'before it landed');
});

test('however short the fight, the calm piece comes a bar after its chord, whole; and none of a fight\'s sounds are kept once it is no more asked for', async () => {
  for (let long = 0; long < 8; long++) {
    const s = await play(at(26), (t, g) => { g.pack = t >= at(6.5) && t < at(22); g.over = t >= at(8.5 + long); });
    calmComes(s, 10 + long, `over in bar ${8 + long}`);
    assert.equal(s.fight.count(made.fight), 0);
    whole(s, `over in bar ${8 + long}`);
  }
  const off = await play(at(9), (t, g) => { g.pack = t >= at(6.5) && t < at(6.6); }, { wait: (bytes) => (made.sounds(bytes).name.startsWith('fight') ? 1 : 0) });
  assert.equal(off.fight.count(made.fight), 0, 'asked for and called off before it was unpacked');
});

test('the bars of the calm piece and the fight are one clock\'s, and slow frames move nothing off it', async () => {
  for (const slow of [0.1, 0.19]) {
    const s = await play(at(34), fightAt(4, (t, g) => { g.over = t >= at(24.2); }), { step: slow });
    for (const name of ['fight:bed', 'fight:run', 'fight:drums', 'fight:tune', 'fight:end']) near((onset(s, name, 5) + 0.5) % 1 * BAR, BAR / 2, 0.0201, name);
    for (const { name, t, offset } of s.ctx.starts) { const b = s.bars.at(t - offset + 0.1); near(b * BAR, Math.round(b) * BAR, 1e-6, `${name} at ${t}`); }
    whole(s, `a frame every ${slow} s`);
  }
});

test('a fight that climbs, is hurt, is won, or is won and begun again holds under 40 MB of music unpacked, the calm piece that falls counted in', async () => {
  const REAL = { calm: calmPack() }, FIGHTS = fightPacks().map(fightPack);
  const MB = (name, fight) => { const [kind, layer] = name.split(':'), { layers, piece, bar, spare } = REAL[kind] ?? fight; return (Math.min(piece, layers[layer].bars) * bar + 2 * spare) * layers[layer].rate * 4 * (layers[layer].mono ? 1 : 2) / 1e6; };
  const within = (t, from, to) => t >= at(from) && t < at(to);
  const courses = [
    ...[8.2, 10.2, 12.7].map((up) => [`up at ${up}, hurt, won`, 44, (t, g) => { g.pack = t >= at(6.5); g.level = within(t, up, 30.2) ? 4 : 0; g.hurt = within(t, 19.3, 25.2); g.over = t >= at(33.5); }]),
    ...[7.5, 8.5, 9.5].map((from) => [`at its hottest and hurt from the first, at ${from}`, 20, (t, g) => { g.pack = t >= at(from); g.level = g.pack ? 4 : 0; g.hurt = true; }]),
    ...[1, 2, 3].map((rest) => [`won, and the next one hurt ${rest} bars on`, 40, (t, g) => { g.pack = t >= at(6.5); g.level = 4; g.hurt = t > at(15); g.over = within(t, 22.2, 22.2 + rest); }]),
  ];
  for (const [what, bars, script] of courses) {
    let most = { sum: 0 };
    // each unpacked sound its own object, as a browser's: the same piece unpacked twice is held twice
    const s = await play(at(bars), script, { ...made, sounds: (bytes) => ({ ...made.sounds(bytes) }), wait: 0.05, each: (clock, { ctx, calm, fight }) => {
      const held = new Set(ctx.playing().map(({ buffer }) => buffer)), add = (buffer) => { if (buffer) held.add(buffer); return 0; };
      fight.count(made.fight, add);
      calm.count(made.calm, add);
      const sum = Math.max(...FIGHTS.map((pack) => [...held].reduce((n, { name }) => n + MB(name, pack), 0)));
      if (sum > most.sum) most = { sum, bar: ((clock - at(0)) / BAR).toFixed(1), names: [...held].map(({ name }) => name).sort().join(' ') };
    } });
    assert.ok(most.sum < 40, `${what}: ${most.sum.toFixed(1)} MB in bar ${most.bar}: ${most.names}`);
    if (what.endsWith('won')) assert.equal(s.fight.count(made.fight), 0);
    whole(s, what);
  }
});

test('a fight that goes on makes nothing of a frame, and keeps few of its sounds unpacked', async () => {
  const s = await play(at(22), fightAt(4)), { ctx, fight } = s;
  assert.ok(s.most.sounds <= 18, `${s.most.sounds} sounds kept`);
  assert.ok(s.most.layers <= 10, `${s.most.layers} layers at once`);
  const t = s.bars.timeOf(Math.floor(s.bars.at(ctx.currentTime)) + 0.4);
  fight.tell(made.fight, 4, false, false, false);
  fight.run(t);
  const each = madeBy(() => { fight.tell(made.fight, 4, false, false, false); fight.run(t); fight.holds(t); });
  assert.ok(each < 0.5, `${each} a frame`);
  const idle = createFight(createOffline(RATE), { inputs: new Set() }, createBars());
  assert.ok(madeBy(() => { idle.tell(null); idle.run(1); idle.holds(1); }) < 0.5);
});
