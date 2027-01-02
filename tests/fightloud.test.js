// A hot fight is louder than calm flight (the music design, §7): off line, from what its parts were measured at in the real game and what the mix does to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutOf, createMix, MUSIC_DIP } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { FIGHTS, LOUD } from '../src/audio/turns.js';
import { fakeContext } from './audiokit.js';

// LUFS, as tests/tools/soundrecord.mjs --balance measured them before either kind of music was given its LOUD: each calm piece alone over 50 s of flight, each fight's music alone at levels 3
// and 4 (both stays at it) and, `lost`, what the narrow cut, as MEASURED, takes of its loudness, in dB, for as long as it is in; and all the other sounds then. New music files ask for all of it to be measured again: this test does not hear them.
const CALM = { 'piano-calm': -25.1, 'bloom-calm': -31.9, 'synth-calm': -25.8, 'title-calm': -23.9 };
const STYLES = { 'orchestra-fight': { 3: -23.2, 4: -21.3, lost: 2.4 }, 'chase-fight': { 3: -23.2, 4: -21.4, lost: 2.6 }, 'synth-fight': { 3: -23.4, 4: -21, lost: 1.7 } };
const ENGINE = -32, BATTLE = { 3: -28.2, 4: -28.8 }, MEASURED = { dip: 24, q: 3.6, beside: [0.9, 1, 1.11] };
const db = (power) => 10 * Math.log10(power), power = (lufs) => 10 ** (lufs / 10);

/** Where a parameter told by setTargetAtTime stands, every 10 ms from `from` to `until`. */
function stood({ events }, from, until, value) {
  const out = [];
  for (let t = 0, i = 0, aim = value, over = 1; t < until; t += 0.01) {
    while (i < events.length && events[i].at <= t) ({ v: aim, over } = events[i++]);
    value += (aim - value) * (1 - Math.exp(-0.01 / over));
    if (t >= from) out.push(value);
  }
  return out;
}
/** What is left of a style's power under a missile's warning as a hot fight has it, when the cut takes `lost` dB of it: said again and again, in force for five sixths of the time. */
function left(lost) {
  const { Ctx } = fakeContext(), ctx = new Ctx(), mix = createMix(ctx, ctx.destination), { duck, hold, gap } = SOUNDS.missileWarn;
  for (let t = 0; t < 36; t += gap(false) + 0.01) if (t % 6 < 4.8) { ctx.currentTime = t; mix.duck(duck, t, hold); }
  const gain = mix.bus('recorded').to[0], cut = gain.to.find((n) => n.type === 'bandpass').to[0].gain;
  const share = stood(gain.gain, 6, 36, 1), taken = stood(cut, 6, 36, 0).map((v) => -v / cutOf(MUSIC_DIP.dip).take);
  return share.reduce((sum, v, i) => sum + v * v * power(-lost * taken[i]), 0) / share.length;
}

/** The whole game in a hot fight of this style, LUFS. */
const hot = (style, level) => db(power(style[level]) * LOUD.fight ** 2 * left(style.lost) + power(BATTLE[level]));

test('a hot fight is louder than calm flight, whichever style and whichever piece play: level 4 by 2 dB at least, level 3 never under it', () => {
  const { dip, q, beside } = MUSIC_DIP;
  assert.deepEqual({ dip, q, beside }, MEASURED, 'the cut is another one: measure what it takes again');
  assert.deepEqual(Object.keys(STYLES).sort(), FIGHTS.map(({ name }) => name).sort(), 'every style is measured');
  for (const [fight, style] of Object.entries(STYLES)) for (const [name, alone] of Object.entries(CALM)) {
    const calm = db(power(alone) * LOUD.calm ** 2 + power(ENGINE));
    assert.ok(hot(style, 4) >= calm + 2, `${fight}: level 4 ${hot(style, 4).toFixed(1)} LUFS, ${name} ${calm.toFixed(1)}`);
    assert.ok(hot(style, 3) >= calm, `${fight}: level 3 ${hot(style, 3).toFixed(1)} LUFS, ${name} ${calm.toFixed(1)}`);
    assert.ok(db(power(style[4]) * LOUD.fight ** 2 * left(style.lost)) >= alone + db(LOUD.calm ** 2), `the music itself, ${fight} against ${name}`);
  }
});
test('no style is a louder fight than another: their top levels are within 2 dB in the whole game', () => {
  const all = Object.values(STYLES).map((style) => hot(style, 4));
  assert.ok(Math.max(...all) - Math.min(...all) <= 2, all.map((x) => x.toFixed(1)).join(', '));
});
test('a warning that is said again and again leaves the recorded music nearly as full as it was, but for its cut', () => {
  for (const [fight, { lost }] of Object.entries(STYLES)) assert.ok(db(left(lost)) > -3, `${fight}: ${db(left(lost)).toFixed(1)} dB`);
});
