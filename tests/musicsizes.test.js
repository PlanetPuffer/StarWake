// How much the recorded music holds over a run, in the game's own sound (src/audio/audio.js) with its real packs (packs.js): packed, unpacked, and made a step.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { createAudio } from '../src/audio/audio.js';
import { createPacks } from '../src/audio/packs.js';
import { CALM, FIGHTS, PLACES } from '../src/audio/turns.js';
import { mergeVolume } from '../src/audio/volume.js';
import { fakeContext, fakeTimer } from './audiokit.js';
import { madeBy } from './madekit.js';

setFlagsFromString('--expose-gc');
// The code runs as it is written: an optimising compiler leaves out an object here and there, which ones by chance of when it came to a function, and the count would differ by one or two from run to run.
for (const flag of ['--no-opt', '--no-maglev']) setFlagsFromString(flag);
const gc = runInNewContext('gc');

const EVERY = [...new Map([...CALM, ...FIGHTS, ...Object.values(PLACES)].map((piece) => [piece.file, piece])).values()];
const there = async (file) => {
  const { buffer, byteOffset, length } = readFileSync(new URL(`../music/${file}`, import.meta.url));
  return { ok: true, arrayBuffer: async () => buffer.slice(byteOffset, byteOffset + length) };
};
const STEPS = 2000;
const sum = (list) => list.reduce((a, b) => a + b, 0);

/** The game's sound on a made-up clock. `to(seconds)` flies it on; what is over by then ends, as in a browser. `most`: the most it has held, in MB. */
function flight() {
  const most = { packed: 0, unpacked: 0, at: '', when: '' }, unpacked = [], fake = fakeContext(), timer = fakeTimer();
  let where = '';
  const packs = createPacks(there);
  const held = () => EVERY.map((piece) => packs.of(piece)).filter(Boolean);
  // A sound of its own for each unpacking, as a browser's, held for as long as anything still has it.
  const unpack = async (bytes, rate) => {
    for (const pack of held()) {
      for (const { pieces, bars, mono } of Object.values(pack.layers)) {
        const n = pieces.indexOf(bytes);
        if (n < 0) continue;
        const duration = Math.min(pack.piece, bars - n * pack.piece) * pack.bar + 2 * pack.spare;
        const sound = { duration, mb: duration * rate * 4 * (mono ? 1 : 2) / 1e6 };
        unpacked.push(new WeakRef(sound));
        return sound;
      }
    }
    throw new Error('a piece of no pack that is kept');
  };
  const audio = createAudio(fake.Ctx, { seed: 1, volume: mergeVolume({ off: false }), every: timer.every, later: timer.later, packs, unpack });
  const end = (now) => {
    for (let i = fake.nodes.length - 1; i >= 0; i--) {
      const n = fake.nodes[i], long = n.buffer && !n.loop ? n.buffer.duration - (n.offset ?? 0) : Infinity;
      if (n.began === undefined || Math.min(n.ends ?? Infinity, n.began + long) > now) continue;
      n.onended?.();
      n.buffer = null;
      fake.nodes.splice(i, 1);
    }
  };
  let counted = 0;
  const to = async (seconds) => {
    const ctx = fake.clock();
    for (const until = ctx.currentTime + seconds; ctx.currentTime < until; ctx.currentTime += 0.025) {
      timer.fire();
      await new Promise(setImmediate);
      end(ctx.currentTime);
      const packed = sum(held().flatMap((pack) => Object.values(pack.layers).flatMap(({ pieces }) => pieces.map((p) => p.byteLength)))) / 1e6;
      most.packed = Math.max(most.packed, packed);
      if (unpacked.length === counted) continue; // what is held grows only as a piece is unpacked
      counted = unpacked.length;
      gc();
      const now = sum(unpacked.map((ref) => ref.deref()?.mb ?? 0));
      if (now > most.unpacked) Object.assign(most, { unpacked: now, when: `${where}, at ${ctx.currentTime.toFixed(1)} s` });
    }
  };
  // The player's step with the clock held: the timers' own calls, without the fake's copy of their list.
  const step = () => { for (let i = 0; i < timer.timers.length; i++) timer.timers[i](); };
  /** The bytes still held, all garbage gone, of `STEPS` steps: an object of each at the least would be 12 apiece and its place in a list 4. */
  const kept = () => {
    for (let i = 0; i < 20; i++) step(); // what it makes once and holds on to is there
    gc();
    const before = process.memoryUsage().heapUsed;
    for (let i = 0; i < STEPS; i++) step();
    gc();
    return process.memoryUsage().heapUsed - before;
  };
  /** `seconds` in the place `name`: a step makes no more objects in its second half than in its first, and keeps none. */
  const stay = async (name, seconds) => {
    where = name;
    // Layers that take turns (hyperspace's, eight bars round) cost an object more while one sounds: so the most of each half, not one look.
    const half = async () => {
      let most = 0;
      for (let i = 0; i < 4; i++) {
        await to(seconds / 8);
        most = Math.max(most, madeBy(step, Infinity));
      }
      return most;
    };
    const early = await half();
    const late = await half();
    const bytes = kept();
    assert.ok(late <= early + 0.5, `${name}: ${late} objects a step late, ${early} early`);
    assert.ok(bytes < 8 * STEPS, `${name}: ${(bytes / STEPS).toFixed(1)} bytes kept a step`);
  };
  return { audio, most, stay, to };
}

/** The page's first screens, then a run of four sectors, each calm flight, a fight, calm again, hyperspace with its star map, the last one won, its theme first; then a death in a fifth, and the hangar again. `hot`: every fight is at its hottest and hurt from its first moment, and not as it climbs. */
async function run({ hot = false } = {}) {
  const { audio, most, stay, to } = flight();
  audio.setPlace('title');
  const page = new EventTarget();
  audio.wakenBy(page);
  page.dispatchEvent(new Event('pointerdown'));
  await stay('the title', 30);
  audio.setPlace('hangar');
  await to(12); // the title's piece is heard out
  assert.equal(audio.music(), 'title');
  await to(12);
  await stay('the hangar', 100);
  assert.equal(audio.music(), 'hangar');
  /** Off your base, over it for `seconds`; the sector flown to is told as you leave it. */
  const takeOff = async (seconds) => {
    audio.setPlace('launch');
    audio.resume();
    await stay('the launch', seconds);
    assert.match(audio.music(), /launch/);
  };
  await takeOff(hot ? 7 : 40);
  for (let sector = 1; sector <= 4; sector++) {
    audio.setMusic(sector, 'belt', sector === 4);
    audio.setScene({ scene: 'sector', stage: 0 });
    audio.setPlace(null);
    audio.resume();
    await stay(`sector ${sector}, calm`, 40);
    audio.setScene({ scene: 'sector', stage: 1 });
    if (!hot) await stay(`sector ${sector}, a fight begun`, 16);
    audio.setHeat(4);
    audio.setHurt(hot);
    await stay(`sector ${sector}, a fight`, 40);
    audio.setHurt(true);
    await stay(`sector ${sector}, a fight, hurt`, 20);
    audio.setHurt(false);
    audio.setHeat(0);
    audio.setScene({ scene: 'sector', stage: 0 });
    await stay(`sector ${sector}, calm after it`, 24);
    if (sector === 4) {
      audio.setPlace('won');
      await stay('the run won', 12);
      await to(28); // its theme is played out, and hyperspace comes by itself
      assert.equal(audio.music(), 'jump');
    } else audio.setPlace('jump');
    await stay(`sector ${sector}, the star map and the jump`, 32);
    if (sector === 2) { // on a visit to your own base, and off again to the same star map
      audio.setPlace(null);
      await stay('the way in to your base', 12);
      audio.setPlace('hangar');
      await stay('docked within a run', 24);
      assert.equal(audio.music(), 'hangar');
      await takeOff(hot ? 7 : 40);
      audio.setPlace('jump');
      await stay('the star map after a visit', 24);
    }
  }
  audio.setMusic(5, 'belt');
  audio.setPlace(null);
  audio.setScene({ scene: 'sector', stage: 1 });
  await stay('the last fight', 20);
  audio.setPlace('over');
  await stay('the run over', 40);
  audio.finish();
  audio.setPlace('hangar');
  await stay('the hangar after it', 100);
  return most;
}

// The two limits of the design (2027-01-01-music-design.md, "Unpacked music in memory"): 40 MB in a fight's usual courses, 48 MB in any.
for (const [what, hot, limit] of [['whose fights climb', false, 40], ['whose fights are at their hottest from the first', true, 48]]) {
  test(`a run ${what} holds under 8 MB of music packed and ${limit} MB unpacked, and a step keeps nothing and makes no more late in a place than early`, async () => {
    const most = await run({ hot });
    assert.ok(most.packed < 8, `${most.packed.toFixed(2)} MB packed`);
    assert.ok(most.unpacked < limit, `${most.unpacked.toFixed(1)} MB unpacked, ${most.when}`);
  });
}
