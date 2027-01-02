import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PerspectiveCamera, Vector3 } from 'three';
import { comingIn } from '../src/audio/arrivals.js';
import { KINDS, mergeVolume } from '../src/audio/volume.js';
import { createAudio } from '../src/audio/audio.js';
import { createRng } from '../src/core/rng.js';
import { createHearing } from '../src/audio/hearing.js';
import { BUSES, DIP, DUCKS, MUSIC_DIP, cutOf, RINGING, TURNS, createMix } from '../src/audio/mix.js';
import { levelOf } from '../src/audio/sheet.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { ALSO, EARLY, WAYS } from './soundways.js';
import { SEISMIC } from '../src/sim/seismic.js';
import { SOUND_OF, WEAPON_SOUNDS } from '../src/audio/weapons.js';
import { LOUD } from '../src/audio/turns.js';
import { fakeContext, fakeTimer } from './audiokit.js';
import { battleSector, fly, launched } from './battlekit.js';

const ON = mergeVolume({ music: 1, effects: 1, off: false });

/** The player's gains: the music's bus, and every other's. */
const gains = (music, effects) => Object.fromEntries(Object.keys(BUSES).map((name) => [name, KINDS.music.buses.includes(name) ? music : effects]));
const mixed = () => {
  const fake = fakeContext(), ctx = new fake.Ctx(), mix = createMix(ctx, ctx.destination);
  return { ...fake, ctx, mix };
};
/** What a sound's node leads through on its way to its bus: how loud it is, how dull, how far to one side. */
const way = (mix, bus, out) => {
  const [next] = out.to;
  if (next === mix.bus(bus)) return { gain: out.gain.value, cut: Infinity, pan: 0 };
  return { gain: out.gain.value, cut: next.frequency.value, pan: next.to[0].pan.value };
};
/** Bus `name`'s own duck gain (what its input leads to). */
const turned = (mix, name) => mix.bus(name).to[0].gain;

test('further off is quieter and duller, and out of hearing is nothing at all', () => {
  const { mix } = mixed();
  const heard = [1, 0.6, 0.3, 0.05].map((near) => way(mix, 'guns', mix.open('guns', 0, 1, { near, side: 0.5 })));
  for (let i = 1; i < heard.length; i++) {
    assert.ok(heard[i].gain < heard[i - 1].gain, `gain ${JSON.stringify(heard)}`);
    assert.ok(heard[i].cut <= heard[i - 1].cut, `cut ${JSON.stringify(heard)}`);
  }
  assert.ok(heard.at(-1).cut < heard[0].cut / 4);
  assert.equal(mix.open('guns', 0, 1, { near: 0.01 }), null);
});

test('a sound is heard from its side, and never from one ear alone', () => {
  const { mix } = mixed();
  let t = 0;
  const pan = (side) => way(mix, 'hits', mix.open('hits', t++, 0.1, { near: 0.8, side })).pan;
  assert.ok(pan(-1) < pan(-0.5) && pan(-0.5) < pan(0) && pan(0) < pan(0.5) && pan(0.5) < pan(1));
  assert.equal(pan(0), 0);
  assert.ok(pan(5) === pan(1) && pan(1) < 1);
});

test('one of yours in the middle is as loud as one beside it that goes through a panner', () => {
  const { mix } = mixed();
  const here = way(mix, 'yours', mix.open('yours', 0, 1)), beside = way(mix, 'yours', mix.open('yours', 0, 1, { near: 0.97, side: 0 }));
  assert.ok(Math.abs(beside.gain * Math.cos(Math.PI / 4) - 0.97 * here.gain) < 1e-9);
});

test('a place takes what it is given as one ear, so a sound there is as loud whatever else rings there', () => {
  const { mix } = mixed();
  for (const where of [mix.open('blasts', 0, 1, { near: 0.5, side: 0.5 }), mix.tail('blasts', 0, 1, { near: 0.5, side: -0.5 })]) {
    const [place] = where.to, [pan] = place.to;
    assert.deepEqual([place.channelCount, place.channelCountMode, pan.kind], [1, 'explicit', 'pan']);
  }
  assert.notEqual(mix.open('blasts', 0, 1).to[0].channelCountMode, 'explicit', 'and yours stays as wide as it is');
});

test('sounds from one place share its filter and panner', () => {
  const { mix } = mixed();
  const [a, b, c] = [0.5, 0.51, -0.9].map((side) => mix.open('guns', 0, 1, { near: 0.5, side }).to[0]);
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('a bus has only so much room; a near sound may take a little more; a sound that has ended gives its place back', () => {
  for (const [name, { cap }] of Object.entries(BUSES).filter(([n]) => !KINDS.music.buses.includes(n))) {
    const { mix } = mixed();
    const fill = (near) => { let n = 0; while (n < 99 && mix.open(name, 0, 1, { near })) n++; return n; };
    assert.equal(fill(0.2), cap, name);
    assert.equal(fill(1), 2, `${name}: what a near one may take over the rest`);
    assert.equal(mix.playing(0, name), cap + 2);
    assert.equal(mix.playing(1.01, name), 0);
    assert.ok(mix.open(name, 1.01, 1, { near: 0.2 }));
  }
});

test('a sound that is over is unplugged once its last fade is out, and one still playing is not', () => {
  const { mix } = mixed();
  const [short, long] = [mix.open('guns', 0, 0.5), mix.open('guns', 0, 5)];
  mix.open('guns', 0.55, 1); // over, its fade maybe not
  assert.equal(short.to.length, 1);
  mix.open('guns', 1, 1);
  assert.equal(short.to.length, 0, 'the audio thread still asks it for its silence');
  assert.equal(long.to.length, 1);
  mix.open('hits', 9, 1); // on whatever bus the next one is
  assert.equal(long.to.length, 0);
});

test('what plays of one that is gone ends with it, and nothing else does', () => {
  const { mix } = mixed(), theirs = mix.open('warn', 0, 5, { of: 7 }), other = mix.open('warn', 0, 5, { of: 8 }), nobody = mix.open('ships', 0, 5);
  mix.cut(7, 1);
  assert.equal(mix.playing(1, 'warn'), 1);
  mix.open('hits', 2, 1);
  assert.deepEqual([theirs, other, nobody].map((s) => s.to.length), [0, 1, 1]);
});

test("a great ship's death left behind fades for half a second, and is not taken off before", () => {
  const { mix } = mixed(), death = mix.open('blasts', 0, 12, { of: 'death' });
  mix.cut('death', 3, 0.5);
  const last = death.gain.events.at(-1);
  assert.deepEqual([last.kind, last.v, last.at, last.over], ['target', 0, 3, 0.1]);
  mix.open('hits', 3.4, 1);
  assert.equal(death.to.length, 1, 'taken off in the middle of its fade');
  mix.open('hits', 4.5, 1);
  assert.equal(death.to.length, 0);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), body = (name) => main.slice(main.indexOf(`\nfunction ${name}(`), main.indexOf('\n}', main.indexOf(`\nfunction ${name}(`)));
  for (const name of ['show', 'setMode']) assert.match(body(name), /deathLeft\(\);/, `${name} lets a death sound on, or cuts it dead`);
});

test('no hit or blast turns its own bus down as far as a warning does', () => {
  for (const [name, { bus, duck }] of Object.entries(SOUNDS)) if (['hits', 'blasts'].includes(bus)) {
    const kinds = typeof duck === 'function' ? [0, 1, 20, 60, true].map((x) => duck(x)?.kind) : [duck];
    assert.ok(!kinds.some((kind) => ['warn', 'bared'].includes(kind)), `${name} turns itself down`);
  }
});

test('each kind of moment turns down what gives way to it, and that comes back', () => {
  for (const [kind, { after, dip, ...turn }] of Object.entries(DUCKS)) {
    const { mix } = mixed(), speed = (name) => (dip > 0 && MUSIC_DIP.buses.includes(name) ? [MUSIC_DIP.down, MUSIC_DIP.after] : [TURNS, after]);
    mix.duck(kind, 1, 0.5);
    for (const name of Object.keys(BUSES)) {
      const { events } = turned(mix, name);
      if (turn[name] === undefined) assert.equal(events.length, 0, `${kind} turned ${name} down`);
      else assert.deepEqual(events.map(({ v, at, over }) => [v, at, over]), [[turn[name], 1, speed(name)[0]], [1, 1.5, speed(name)[1]]], `${kind}: ${name}`);
    }
  }
});

/** What is cut of bus `name`, one after the other: each band, and how much of it is taken. */
const cutters = (mix, name) => mix.bus(name).to[0].to.filter((n) => n.type === 'bandpass').map((band) => ({ band, less: band.to[0].gain }));
const cutter = (mix, name) => cutters(mix, name)[0];
/** Where bus `name` is being turned to at `t`: the last event begun by then. */
const turnedTo = (mix, name, t) => turned(mix, name).events.filter((e) => e.at <= t).at(-1)?.v ?? 1;
const said = (param) => param.events.map(({ v, at, over }) => [v, at, over]);

test('a warning also takes its own range out of the fight while it sounds, and gives it back', () => {
  const { mix, ctx } = mixed();
  mix.duck('big', 0, 3);
  for (const name of Object.keys(BUSES)) assert.ok(!cutter(mix, name), `${name}: what is no warning cuts nothing`);
  mix.duck('warn', 1, 0.5);
  for (const name of Object.keys(BUSES)) assert.equal(cutters(mix, name).length, DIP.buses.includes(name) ? 1 : MUSIC_DIP.buses.includes(name) ? MUSIC_DIP.beside.length : 0, name);
  const { band, less } = cutter(mix, 'hits'), { take, Q } = cutOf(DUCKS.warn.dip);
  assert.deepEqual([said(less), said(band.frequency), said(band.Q)], [[[-take, 1, TURNS], [0, 1.5, DUCKS.warn.after]], [[DIP.f, 1, TURNS]], [[Q, 1, TURNS]]]);
  ctx.currentTime = 1.2;
  mix.duck('warn', 1.2, 2, 'held');
  mix.cut('held', 1.3);
  assert.deepEqual(said(less).filter(([, at]) => at > 1).at(-1).slice(0, 2), [0, 1.5], 'cut, and its dip stayed');
});

test('a lock cuts where it is strong, and a missile on you in the midst of it has the wide cut it needs', () => {
  const { mix } = mixed();
  mix.duck('lock', 1, 2, null, 1560);
  mix.duck('warn', 2, 0.3);
  const { band, less } = cutter(mix, 'yours'), lock = cutOf(DUCKS.lock.dip, DUCKS.lock.q), warn = cutOf(DUCKS.warn.dip);
  assert.deepEqual(said(band.frequency).map(([v, at]) => [v, at]), [[1560, 1], [DIP.f, 2], [1560, 2.3]]);
  assert.deepEqual(said(less).map(([v, at]) => [v, at]), [[-lock.take, 1], [-warn.take, 2], [-lock.take, 2.3], [0, 3]]);
});

const CUTS = Object.entries(DUCKS).filter(([, { dip }]) => dip > 0).map(([kind]) => kind);
/** What is left at `f` Hz of a bus cut by `cuts`, [round what, how much, how wide] one after the other: dB. */
const leftAt = (f, cuts) => cuts.reduce((db, [at, take, Q]) => {
  const x = Q * (f / at - at / f), d = 1 + x * x, re = 1 - take / d, im = (take * x) / d; // 1 less `take` of a bandpass 1 / (1 + ix)
  return db + 10 * Math.log10(re * re + im * im);
}, 0);

test('the music gives a warning the whole of its range and keeps the rest, down in a tenth of a second and slowly back', () => {
  for (const kind of CUTS) for (const name of MUSIC_DIP.buses) {
    const { mix } = mixed(), f = kind === 'lock' ? 1560 : DIP.f;
    mix.duck(kind, 1, 0.5, null, kind === 'lock' ? 1560 : undefined);
    const cuts = cutters(mix, name), last = (param) => said(param).filter(([, at]) => at === 1).at(-1);
    const left = (at) => leftAt(at, cuts.map(({ band, less }) => [last(band.frequency)[0], -last(less)[0], last(band.Q)[0]]));
    for (const at of [0.92, 1, 1.08]) assert.ok(left(f * at) < -24, `${kind}: ${left(f * at).toFixed(1)} dB at ${at} of it`);
    for (const at of [0.4, 2.5]) assert.ok(left(f * at) > -3.5, `${kind}: hollow, ${left(f * at).toFixed(1)} dB at ${at} of it`);
    for (const param of [turned(mix, name), ...cuts.map(({ less }) => less)]) {
      const [[, , down], [, at, back]] = said(param).slice(-2);
      assert.ok(down * 3 > 0.09 && down * 3 < 0.12 && back * 3 >= 0.6 && at === 1.5, `${kind}: down ${down}, back ${back}`);
    }
    assert.equal(turnedTo(mix, name, 1.2), DUCKS[kind][name], 'its share is what it was');
  }
});

test('each cut of the music acts on what the one before has left', () => {
  const { mix } = mixed();
  mix.duck('warn', 1, 0.5);
  const cuts = cutters(mix, 'music');
  assert.equal(cuts.length, MUSIC_DIP.beside.length);
  cuts.forEach(({ band }, i) => cuts.forEach((other, j) => assert.equal(band.to[0].to.includes(other.band), j > i)));
});

test('of two warnings at once the music makes room for the one the fight does, whichever came last', () => {
  for (const name of MUSIC_DIP.buses) {
    const { mix } = mixed();
    mix.duck('lock', 1, 0.5, null, 1560);
    mix.duck('warn', 1.2, 1);
    mix.duck('lock', 1.6, 1, null, 2400); // its next step, in the midst of the missile's
    const where = (bus, by) => said(cutter(mix, bus).band.frequency).map(([f, at]) => [Math.round(f / by), at]);
    assert.deepEqual(where(name, MUSIC_DIP.beside[0]), [[1560, 1], [DIP.f, 1.2], [2400, 2.2]]);
    assert.deepEqual(where(name, MUSIC_DIP.beside[0]), where('yours', 1));
  }
});

test('a lock said again and again holds the music, it does not pump', () => {
  const { mix, ctx } = mixed();
  for (let t = 1; t < 4; t += 0.27) { ctx.currentTime = t; mix.duck('lock', t, 0.35, null, 1800); }
  for (const param of [turned(mix, 'music'), cutter(mix, 'music').less]) assert.deepEqual(said(param).map(([v]) => v === 0 || v === 1), [false, true]);
});

test('with no warning the music goes through untouched, before one and after', () => {
  for (const name of MUSIC_DIP.buses) {
    const { mix, ctx } = mixed(), duck = mix.bus(name).to[0], out = [...duck.to], untouched = () => assert.deepEqual([duck.to.length, duck.to.every((n, i) => n === out[i]), duck.gain.value], [out.length, true, 1]);
    untouched();
    mix.duck('warn', 1, 0.5);
    assert.equal(duck.to.length, out.length + MUSIC_DIP.beside.length);
    ctx.currentTime = 1.5 + 10 * MUSIC_DIP.after;
    mix.open('hits', ctx.currentTime, 0.1);
    untouched();
  }
});

test('the filter stands in a bus only while a warning sounds and its cut is given back', () => {
  const { mix, ctx } = mixed(), at = (t) => { ctx.currentTime = t; mix.open('hits', t, 0.1); return Boolean(cutter(mix, 'hits')); };
  assert.ok(!at(0));
  mix.duck('warn', 0.5, 0.5);
  assert.ok(at(0.9) && at(1.3), 'taken out while it still cuts');
  assert.ok(!at(1 + 10 * DUCKS.warn.after), 'left in');
  mix.duck('lock', 4, 0.35);
  assert.ok(at(4.1), 'not put back for the next');
});

test('what lasts or runs on for over a second leaves the fight whole: 9 dB cut at the most, or a narrow piece, and a lock turns it down 3 dB', () => {
  for (const [name, { bus, dur, duck, hold, gap }] of Object.entries(SOUNDS)) for (const args of [...Object.values(WAYS[name] ?? { plain: [] }), ...(ALSO[name] ?? [])]) {
    if (bus !== 'warn' || !duck) continue;
    const { kind, hold: held } = typeof duck === 'function' ? duck(...args) ?? {} : { kind: duck, hold }, long = typeof dur === 'function' ? dur(...args) : dur;
    if (!kind || !(Math.max(long, held ?? 0) > 1 || gap)) continue; // one of a gap is asked for again and again
    const { dip = 0, q = DIP.q } = DUCKS[kind];
    assert.ok(dip <= 9 || q >= 3, `${name}: ${dip} dB`);
  }
  const { after, dip, q, ...shares } = DUCKS.lock;
  for (const [name, share] of Object.entries(shares)) assert.ok(share >= 0.7, name);
});

test('of two at once the deeper wins while it lasts, then the other for the rest of its own time', () => {
  const { mix } = mixed();
  mix.duck('alarm', 0, 1);
  mix.duck('warn', 0.5, 2);
  assert.deepEqual([0.6, 1.1, 2.4, 2.6].map((t) => turnedTo(mix, 'music', t)), [DUCKS.alarm.music, DUCKS.warn.music, DUCKS.warn.music, 1]);
});

test('what gave way to a sound that is cut comes back with it, and nothing else does', () => {
  const { mix, ctx } = mixed();
  mix.duck('stilled', 0, 7, 'it');
  mix.duck('warn', 0, 7);
  ctx.currentTime = 1;
  mix.cut('it', 1);
  assert.deepEqual(['yours', 'music'].map((name) => turnedTo(mix, name, 3)), [DUCKS.warn.yours, DUCKS.warn.music]);
});

test('a warning that is cut leaves what gave way to another still sounding turned down', () => {
  const { mix, ctx } = mixed();
  mix.duck('warn', 0, 1, 'first');
  mix.duck('warn', 0.5, 2, 'second');
  ctx.currentTime = 0.8;
  mix.cut('first', 0.8);
  assert.deepEqual([1, 2.4, 2.6].map((t) => turnedTo(mix, 'music', t)), [DUCKS.warn.music, DUCKS.warn.music, 1]);
});

test('an alarm is not held down by the warnings that come after it, however many', () => {
  const { mix, ctx } = mixed();
  mix.duck('alarm', 0, 1.2);
  for (let t = 0; t < 20; t += 0.22) {
    ctx.currentTime = t;
    mix.duck('warn', t, 0.3);
  }
  assert.deepEqual([1, 1.5, 19, 21].map((t) => turnedTo(mix, 'guns', t)), [DUCKS.alarm.guns, DUCKS.warn.guns, DUCKS.warn.guns, 1]);
  assert.deepEqual(turned(mix, 'guns').events.map(({ v, over }) => [v, over]), [[DUCKS.alarm.guns, TURNS], [DUCKS.warn.guns, DUCKS.alarm.after], [1, DUCKS.warn.after]], 'a run of them pumps');
});

test('what is to be turned down later is, whatever is before it', () => {
  const { mix } = mixed();
  mix.duck('big', 1.5, 1.4); // a capital on its way: its landing
  mix.duck('warn', 0.1, 0.3);
  assert.deepEqual([0.2, 1, 1.6, 3].map((t) => turnedTo(mix, 'guns', t)), [DUCKS.warn.guns, 1, DUCKS.big.guns, 1]);
});

test('on a full bus what others give way to takes the place of the quietest, never of its own kind', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  const far = { near: 0.3, side: 0.5, level: 1, theirs: true }, asked = (play) => { const n = fake.log.length; play(); return fake.log.length > n; };
  for (let i = 0; i < 12; i++) audio.explosion(3 + i / 10, far);
  assert.ok(!asked(() => audio.explosion(3, far)), 'the bus is not full');
  assert.ok(asked(() => audio.explosion(66, { ...far, near: 0.4 })), 'a boss broke up in silence');
  assert.equal(audio.playing('blasts'), BUSES.blasts.cap);
  for (let i = 0; i < 12; i++) { fake.clock().currentTime += 0.02; audio.shellWarn({ near: 1, side: 0.5, level: 1, theirs: true }); }
  for (const name of ['inbound', 'shieldDown', 'siren']) assert.ok(asked(() => audio[name]()), `${name} was not heard`);
  assert.ok(audio.playing('warn') <= BUSES.warn.cap + 2);
});

test('a hit on you and your kill are heard though the hits are full', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  for (let i = 0; i < 12; i++) { fake.clock().currentTime += 0.001; audio.hit('light', null, { near: 1, side: 0.5, level: 1, theirs: true }); }
  for (const [name, arg] of [['hitYou', false], ['killed', false]]) {
    const n = fake.log.length;
    audio[name](arg);
    assert.ok(fake.log.length > n, `${name} was not heard`);
  }
});

test('the band and the recorded calm music meet: the band up by 5 dB at most, the recordings down by 4 at most, the calm pieces by 2 more, that a fight is louder', () => {
  const db = (share) => 20 * Math.log10(share);
  assert.ok(db(BUSES.music.level / 0.36) <= 5.01 && db(BUSES.recorded.level) >= -4, `${BUSES.music.level}, ${BUSES.recorded.level}`);
  assert.ok(db(LOUD.calm) >= -2 && db(LOUD.fight) <= 2, `${LOUD.calm}, ${LOUD.fight}`);
  assert.ok(db(BUSES.music.level / 0.36) - db(BUSES.recorded.level) >= 8, 'a fight falls away from the swell before it');
});

test('warnings never give way, and nothing turns up', () => {
  for (const { after, dip = 0, q = 1, ...turn } of Object.values(DUCKS)) {
    assert.ok(q > 0 && !('warn' in turn) && after > 0 && dip >= 0);
    assert.ok(!DIP.buses.includes('warn'));
    for (const share of Object.values(turn)) assert.ok(share >= 0 && share < 1);
  }
});

test("each slider turns its own; a menu hears its own sounds or the music, never the fight's", () => {
  const { mix } = mixed();
  const at = (name) => mix.bus(name).gain.events.at(-1)?.v ?? mix.bus(name).gain.value;
  mix.hear(gains(0.25, 0.5), 'play');
  for (const [name, { level }] of Object.entries(BUSES)) assert.equal(at(name), level * (KINDS.music.buses.includes(name) ? 0.25 : 0.5), name);
  mix.hear(gains(0.25, 0.5), 'dock');
  for (const name of Object.keys(BUSES)) assert.equal(at(name) > 0, name === 'dock', name);
  mix.hear(gains(0.25, 0.5), 'music');
  for (const name of Object.keys(BUSES)) assert.equal(at(name) > 0, KINDS.music.buses.includes(name), name);
  mix.hear(gains(0.25, 0.5), null);
  for (const name of Object.keys(BUSES)) assert.equal(at(name), 0, name);
  mix.hear(gains(1, 0), 'play');
  assert.equal(mix.open('yours', 0, 1), null, 'a sound was made with the effects off');
});

test('what is held on a bus turns with the level it follows, is heard when the bus is, and goes behind its wall', () => {
  const { mix } = mixed(), side = mix.bus('yours', 'ships'), at = () => side.gain.events.at(-1)?.v ?? side.gain.value;
  assert.equal(mix.bus('yours', 'ships'), side, 'one input for each level followed');
  assert.equal(mix.bus('yours', 'yours'), mix.bus('yours'));
  assert.equal(side.to[0], mix.bus('yours').to[0], 'ducked with its bus');
  mix.hear({ ...gains(1, 1), yours: 0, ships: 0.5 }, 'play');
  assert.equal(at(), 0.5);
  mix.hear({ ...gains(1, 1), ships: 0.5 }, 'dock');
  assert.equal(at(), 0, 'its bus is not heard in a menu');
  mix.muffle('yours', true, 0);
  assert.equal(side.to.at(-1), mix.bus('yours').to.at(-1), 'past the wall');
  assert.equal(mix.bus('yours', 'guns').to.at(-1), mix.bus('yours').to.at(-1), 'one made behind the wall');
});

test('the fight is not heard for a moment as a menu wakes the sound: what it wakes to is set at once', () => {
  const { mix } = mixed();
  mix.hear(gains(1, 1), 'play');
  mix.hear(gains(1, 1), null); // paused, and asleep before its fade is out
  mix.hear(gains(1, 1), 'dock', true);
  for (const name of Object.keys(BUSES)) assert.deepEqual(mix.bus(name).gain.events.map(({ kind, v }) => [kind, v]), [['set', name === 'dock' ? 1 : 0]], name);
});

test("the room's echo dies away: every pass round the ring is quieter, at every pitch", () => {
  const { nodes } = mixed(), delays = nodes.filter((n) => n.kind === 'delay');
  assert.ok(delays.length > 1);
  for (const d of delays) {
    const [dull] = d.to, [fade] = dull.to;
    assert.ok(dull.Q.value <= -3 && fade.gain.value < 1, 'it would sing');
    assert.ok(fade.to.some((n) => delays.includes(n)) && d.delayTime.value > 128 / 44100);
  }
});

test("where a sound comes from follows the camera's right, and it does not leap across as it passes you", () => {
  const camera = new PerspectiveCamera(), heard = createHearing(camera);
  const side = (x, y, z) => heard(new Vector3(x, y, z)).side;
  assert.ok(side(300, 0, 0) > 0.8 && side(-300, 0, 0) < -0.8);
  assert.ok(Math.abs(side(0, 0, -300)) < 1e-9 && Math.abs(side(0, 0, 300)) < 1e-9);
  assert.ok(Math.abs(side(3, 0, 0)) < 0.1, 'three units off is not one ear');
  camera.rotateY(Math.PI); // facing the other way
  assert.ok(side(300, 0, 0) < -0.8);
  camera.position.set(0, 0, 500);
  assert.equal(heard(new Vector3(0, 0, 500)).near, 1);
  assert.equal(heard(new Vector3(0, 0, -500)).near, 0);
  assert.equal(heard(new Vector3(0, 0, -500), { least: 0.3 }).near, 0.3);
  assert.deepEqual({ ...heard(new Vector3(0, 0, 500), { level: 0.4 }) }, { near: 1, side: 0, level: 0.4, theirs: true, of: null, what: null });
  assert.deepEqual([heard(new Vector3(), { what: 'missile' }).what, heard(new Vector3()).what], ['missile', null], 'the next sound took its kind');
});

test("the same gun is on your bus when it is yours, and on everyone's when it is not", () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  audio.blaster();
  assert.deepEqual([audio.playing('yours'), audio.playing('guns')], [1, 0]);
  audio.blaster(0, { near: 0.5, side: 0.3, level: 1, theirs: true });
  assert.deepEqual([audio.playing('yours'), audio.playing('guns')], [1, 1]);
  audio.hit('light', null, { level: 0.6 });
  assert.equal(audio.playing('hits'), 1);
});

test("a penetration missile's breach is heard on every ship it chains to, all sent in one step, as plainly as on the first", () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
  audio.resume();
  const pings = [undefined, 1, 2, 3, 4, 5].map((link) => {
    fake.nodes.length = 0;
    audio.breach(link, { near: 0.4, side: 0, level: 1, theirs: true });
    const ping = fake.nodes.find((n) => n.type === 'square');
    return { at: ping.began, hz: ping.frequency.events[0].v, level: levelOf('breach', link) * Math.max(...ping.to[0].gain.events.map((e) => e.v)) };
  });
  assert.equal(audio.playing('hits'), 6);
  fake.clock().currentTime = 5;
  for (let i = 0; i < 12; i++) audio.hit('light', null, { near: 0.5, side: 0, level: 1, theirs: true });
  const full = fake.nodes.length;
  for (const link of [undefined, 1, 2, 3, 4, 5]) audio.breach(link, { near: 0.4, side: 0, level: 1, theirs: true });
  assert.equal(fake.nodes.slice(full).filter((n) => n.type === 'square').length, 5, 'a link lost in a busy fight, or the hit it starts from in place of another');
  assert.ok(audio.playing('hits') <= BUSES.hits.cap + 2);
  for (let i = 1; i < pings.length; i++) {
    assert.ok(pings[i].at > pings[i - 1].at, `link ${i} is heard with the one before it`);
    if (i > 1) assert.ok(pings[i].hz > pings[i - 1].hz, `link ${i} is no higher`);
    assert.ok(pings[i].level > pings[0].level, `link ${i} is lost under the hit it starts from`);
  }
});

test('every sound is over when it says it is, so its bus counts it right', () => {
  for (const [name, { dur, takes }] of Object.entries(SOUNDS)) {
    const ways = [...Object.entries(WAYS[name] ?? {}).filter(([label]) => !EARLY[name]?.includes(label)).map(([, args]) => args), ...(ALSO[name] ?? [])];
    assert.equal(ways.length > 0, takes > 0, `${name}: a sound with arguments wants them in tests/soundways.js`);
    for (const args of ways.length ? ways : [[]]) {
      const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() });
      audio.resume();
      fake.nodes.length = 0;
      audio[name](...args);
      const ends = Math.max(...fake.nodes.filter((n) => n.ends !== undefined).map((n) => n.ends)), says = typeof dur === 'function' ? dur(...args) : dur;
      assert.ok(Math.abs(ends - says) < 0.06, `${name} ${args}: ends at ${ends.toFixed(2)}, says ${says.toFixed(2)}`);
    }
  }
});

test('no bus is over its limit in a fleet battle flown in the sim, heard from the thick of it', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() }), sim = launched(battleSector());
  const camera = new PerspectiveCamera(), heard = createHearing(camera), most = {};
  let asked = 0, ships = 0;
  audio.resume();
  const from = sim.time, seconds = 150;
  fly(sim, seconds, (ev) => {
    fake.clock().currentTime = sim.time - from;
    const fleet = sim.enemies.filter((e) => e.alive && e.carrier !== undefined);
    if (fleet.length) camera.position.copy(fleet[0].flight.position); // heard from the thick of it
    ships = Math.max(ships, fleet.length + sim.wing.length + 1);
    // As main.js routes them.
    for (const came of comingIn([ev], sim).values()) audio.arrival(came.kind, came.side, heard(came.pos, came));
    if (ev.type === 'shot') { asked++; if (ev.owner === 'enemy') audio.foe(ev.kind, heard(ev.pos)); else audio.blaster(0, ev.owner === 'player' ? undefined : heard(ev.pos, { level: 0.4 })); }
    else if (ev.type === 'hit') audio.hit(ev.shield ? 'shield' : ev.cls, ev.effect, heard(ev.pos));
    else if (ev.type === 'explode') audio.explosion(ev.size, heard(ev.pos));
    else if (ev.type === 'missile') { if (ev.owner === 'enemy') audio.foe('explosive', heard(ev.pos)); else audio[SOUND_OF[ev.weapon]](0, heard(ev.pos)); }
    else if (ev.type === 'broadsideHit') audio.broadsideHit(heard(ev.pos));
    else if (ev.type === 'capitalBlast') audio.explosion(ev.size, heard(ev.pos));
    for (const name of Object.keys(BUSES)) most[name] = Math.max(most[name] ?? 0, audio.playing(name));
  });
  assert.ok(ships >= 25, `${ships} ships`);
  assert.ok(asked / seconds > 15, `${asked / seconds} shots a second`);
  for (const [name, { cap }] of Object.entries(BUSES)) if (name !== 'music') assert.ok(most[name] <= cap + 2, `${name}: ${most[name]} at once`);
  assert.ok(most.guns >= 5, `only ${most.guns} guns at once`);
});

test('thirty-six ships firing at once fill the guns to their limit and no further, and a near one still gets in', () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, ...fakeTimer() }), rng = createRng(36), { cap } = BUSES.guns;
  audio.resume();
  let most = 0, near = 0, letIn = 0;
  for (let t = 0; t < 10; t += rng.range(0.004, 0.012)) { // over a hundred shots a second: three times what a battle asks for
    fake.clock().currentTime = t;
    const close = rng.chance(0.05), before = audio.playing('guns');
    audio.foe('kinetic', { near: close ? 0.8 : rng.range(0.05, 0.5), side: rng.range(-1, 1), level: 1, theirs: true });
    if (close) { near++; if (audio.playing('guns') > before) letIn++; }
    most = Math.max(most, audio.playing('guns'));
  }
  assert.ok(most > cap && most <= cap + 2, `${most} at once`);
  assert.ok(letIn > 0.9 * near, `${letIn} of ${near} near ones heard`);
});

test("a seismic charge's silence: all of the world near nothing for its 0.35 s and back at the ring, and warnings as clear as ever", () => {
  const { mix } = mixed(), { duck, hold, dur, bus } = SOUNDS.silence;
  assert.deepEqual([bus, hold ?? dur], ['warn', SEISMIC.hush]);
  mix.duck(duck, 1, hold ?? dur);
  for (const name of Object.keys(BUSES).filter((b) => b !== 'warn' && b !== 'dock')) {
    const { events } = turned(mix, name);
    assert.deepEqual(events.map(({ at }) => at), [1, 1 + SEISMIC.hush], name);
    assert.ok(events[0].v <= 0.05 && events[1].v === 1 && events[1].over <= 0.03, name);
  }
  assert.equal(turned(mix, 'warn').events.length, 0);
});

test('a sound that rings on past its place is not cut, and is unplugged when it has rung out', () => {
  const { mix } = mixed(), out = mix.open('guns', 0, 0.5, { rings: 2 });
  mix.open('guns', 1, 0.1);
  assert.equal(mix.playing(1, 'guns'), 1, 'it still holds its place');
  assert.deepEqual([out.to.length, out.gain.events.length], [1, 0], 'its ring is cut');
  mix.open('guns', 2.2, 0.1);
  assert.equal(out.to.length, 0);
});

test('more rings than a bus carries: the quietest and oldest is let go over 60 ms, and only of its own bus', () => {
  const { mix } = mixed(), mine = mix.open('yours', 0, 0.1, { rings: 9, near: 0.03 }), outs = [];
  const faded = (out) => out.gain.events.filter((e) => e.kind === 'target' && e.v === 0);
  for (let i = 0; i < 12; i++) outs.push(mix.open('guns', i * 0.2, 0.1, { rings: 9, near: i === 3 ? 0.1 : 0.5 }));
  mix.playing(3, 'guns');
  mix.playing(3, 'yours');
  const gone = outs.filter((out) => faded(out).length > 0);
  assert.equal(outs.length - gone.length, RINGING, 'so many ring on');
  assert.ok(gone.includes(outs[3]) && gone.includes(outs[0]), 'not the quietest and the oldest');
  assert.equal(faded(gone[0])[0].over * 3, 0.06, 'cut, not let go');
  assert.equal(faded(mine).length, 0, "your own gun's ring is dropped for others'");
});

test('what rings on of one that is gone ends with it', () => {
  const { mix } = mixed(), out = mix.open('guns', 0, 0.1, { rings: 5, of: 7 });
  mix.cut(7, 1);
  assert.ok(out.gain.events.some((e) => e.v === 0));
});

test('with the baked sounds, which ring longer, as many are heard as with the plain ones', () => {
  const heard = (baked) => {
    const take = { duration: 1.5 }, shelf = { want() {}, ready: () => (baked ? { takes: [take, take], tail: { duration: 2 }, rapid: false } : undefined) };
    const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: ON, shelf, ...fakeTimer() });
    audio.resume();
    const there = { near: 0.4, side: 0, level: 1, theirs: true }, count = { launches: 0, others: 0 };
    for (let i = 0; i < 40; i++) {
      for (const [t, of, play] of [[i * 0.1, 'launches', () => audio.seeker(0, there)], [i * 0.1 + 0.05, 'others', () => audio.foe('kinetic', there)]]) {
        fake.clock().currentTime = t;
        const before = fake.nodes.length;
        play();
        if (fake.nodes.slice(before).some((n) => n.kind === 'gain')) count[of]++;
      }
    }
    return count;
  };
  const plain = heard(false), baked = heard(true);
  assert.ok(baked.launches >= plain.launches && baked.others >= plain.others, `${JSON.stringify(baked)} against ${JSON.stringify(plain)}`);
});

test("the tails a cut warning hushed come back with the buses, and another warning's stay hushed", () => {
  const { mix, ctx } = mixed(), to = (tail) => tail.gain.events.at(-1)?.v ?? tail.gain.value;
  const before = mix.tail('yours', 0, 5, {});
  mix.duck('warn', 0, 4, 'boss');
  const under = mix.tail('yours', 0, 5, {});
  ctx.currentTime = 0.5;
  mix.cut('boss', 0.5);
  assert.deepEqual([to(before), to(under), to(mix.tail('yours', 0.5, 1, {}))], [1, 1, 1]);
  mix.duck('alarm', 0.5, 4, 'trap');
  mix.duck('warn', 0.5, 1, 'other');
  mix.cut('other', 0.6);
  assert.ok(to(before) < 1 && to(mix.tail('yours', 0.6, 1, {})) < 1);
});
