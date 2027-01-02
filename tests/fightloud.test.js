// A hot fight is louder than calm flight (the music design, §7): off line, from what its parts were measured at in the real game and what the mix does to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutOf, createMix, MUSIC_DIP } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { LOUD } from '../src/audio/turns.js';
import { fakeContext } from './audiokit.js';

// LUFS, as tests/tools/soundrecord.mjs --balance measured them before either kind of music was given its LOUD: each calm piece alone over 50 s of flight, the fight's music alone at levels 3
// and 4 (both stays at it), and all the other sounds then. LOST is what the narrow cut, as MEASURED, takes of the fight
// music's loudness, in dB, for as long as it is in. New music files ask for all of it to be measured again: this test does not hear them.
const CALM = { 'piano-calm': -25.1, 'bloom-calm': -31.9, 'synth-calm': -25.8, 'title-calm': -23.9 }, FIGHT = { 3: -23.2, 4: -21.3 };
const ENGINE = -32, BATTLE = { 3: -28.2, 4: -28.8 }, LOST = 2.4, MEASURED = { dip: 24, q: 3.6, beside: [0.9, 1, 1.11] };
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
/** What is left of the recorded music's power under a missile's warning as a hot fight has it: said again and again, in force for five sixths of the time. */
function left() {
  const { Ctx } = fakeContext(), ctx = new Ctx(), mix = createMix(ctx, ctx.destination), { duck, hold, gap } = SOUNDS.missileWarn;
  for (let t = 0; t < 36; t += gap(false) + 0.01) if (t % 6 < 4.8) { ctx.currentTime = t; mix.duck(duck, t, hold); }
  const gain = mix.bus('recorded').to[0], cut = gain.to.find((n) => n.type === 'bandpass').to[0].gain;
  const share = stood(gain.gain, 6, 36, 1), taken = stood(cut, 6, 36, 0).map((v) => -v / cutOf(MUSIC_DIP.dip).take);
  return share.reduce((sum, v, i) => sum + v * v * power(-LOST * taken[i]), 0) / share.length;
}

test('a hot fight is louder than calm flight, whichever piece that plays: level 4 by 2 dB at least, level 3 never under it', () => {
  const kept = left(), { dip, q, beside } = MUSIC_DIP;
  assert.deepEqual({ dip, q, beside }, MEASURED, 'the cut is another one: measure LOST again');
  for (const [name, alone] of Object.entries(CALM)) {
    const calm = db(power(alone) * LOUD.calm ** 2 + power(ENGINE)), at = (level) => db(power(FIGHT[level]) * LOUD.fight ** 2 * kept + power(BATTLE[level]));
    assert.ok(at(4) >= calm + 2, `level 4 ${at(4).toFixed(1)} LUFS, ${name} ${calm.toFixed(1)}`);
    assert.ok(at(3) >= calm, `level 3 ${at(3).toFixed(1)} LUFS, ${name} ${calm.toFixed(1)}`);
    assert.ok(db(power(FIGHT[4]) * LOUD.fight ** 2 * kept) >= alone + db(LOUD.calm ** 2), `the music itself, against ${name}`);
  }
});
test('a warning that is said again and again leaves the recorded music nearly as full as it was, but for its cut', () => {
  assert.ok(db(left()) > -3, `${db(left()).toFixed(1)} dB`);
});
