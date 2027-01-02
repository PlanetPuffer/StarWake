// A message waits for a pause of a missile's warning, and is never lost (src/audio/waiting.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../src/audio/audio.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { mergeVolume } from '../src/audio/volume.js';
import { WAIT, createWaiting } from '../src/audio/waiting.js';
import { fakeContext } from './audiokit.js';

const STEP = 1 / 60;

/** What is said, and when, by a waiting piece with a missile chirping every `chirp` s until `gone`; `ask` is called every frame. */
function spoken(ask, { chirp = 0.22, gone = Infinity, seconds = 3 } = {}) {
  const said = [], waiting = createWaiting((name, recipe, a) => said.push({ name, a, t: now }));
  let now = 0, next = 0, over = 0; // `over`: when the last chirp was
  for (; now < seconds; now += STEP) {
    if (now >= next && now < gone) { over = now + 0.08; waiting.warned(over); next = now + chirp; }
    ask(now, (name, a) => { if (!waiting.keep(now, name, {}, a)) said.push({ name, a, t: now }); });
    waiting.run(now);
  }
  said.over = over;
  return said;
}
const once = (t, ...args) => { let done = false; return (now, say) => { if (!done && now >= t) { done = true; say(...args); } }; };

test('with no missile about a message is said at once', () => {
  const [hail, ...rest] = spoken(once(1, 'hail', 'compact'), { gone: 0 });
  assert.ok(hail.t < 1 + 2 * STEP, `${hail.t}`);
  assert.equal(rest.length, 0);
});

test("a message waits for the warning's pause, then is said", () => {
  const said = spoken(once(0.5, 'hail', 'compact'), { gone: 0.9 });
  assert.equal(said.length, 1);
  const pause = said[0].t - said.over;
  assert.ok(pause >= WAIT.pause && pause < WAIT.pause + 2 * STEP, `${pause}`);
});

test('a warning that never pauses holds a message back 1.5 s at most, urgent or not', () => {
  for (const chirp of [0.22, 0.09]) {
    const said = spoken(once(0.5, 'hail', 'compact'), { chirp });
    assert.equal(said.length, 1);
    assert.ok(Math.abs(said[0].t - 0.5 - WAIT.most) < 3 * STEP, `${said[0].t}`);
  }
});

test('of two of a kind the newest is said, once, and no later for the second; of two kinds neither is lost', () => {
  const asks = [once(0.5, 'hail', 'compact'), once(1.5, 'hail', 'hegemony'), once(1, 'recording')];
  const said = spoken((now, say) => asks.forEach((ask) => ask(now, say)), { seconds: 4 });
  assert.deepEqual(said.map(({ name, a }) => [name, a]), [['hail', 'hegemony'], ['recording', undefined]]);
  assert.ok(Math.abs(said[0].t - 2) < 3 * STEP && Math.abs(said[1].t - 2.5) < 3 * STEP);
});

test('a message keeps the place it was asked from, though that object is used again', () => {
  const said = [], waiting = createWaiting((name, recipe, a, b) => said.push(b.near)), place = { near: 0.9 };
  waiting.warned(0.1);
  assert.ok(waiting.keep(0.1, 'hail', {}, 'compact', place));
  place.near = 0.1;
  waiting.run(1);
  assert.deepEqual(said, [0.9]);
});

test('in the game: the messages wait, the warnings do not, and one of a sector gone is not said in the next', () => {
  const MESSAGES = ['hail', 'recording', 'swarmOrders', 'communionHint'];
  assert.deepEqual(Object.keys(SOUNDS).filter((name) => SOUNDS[name].message).sort(), [...MESSAGES].sort());
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: mergeVolume({ music: 0, effects: 1, off: false }) });
  audio.resume();
  audio.setMusic(1, 'space');
  const ctx = fake.clock(), sounds = (fn) => { const before = fake.starts.length; fn(); return fake.starts.length > before; };
  ctx.currentTime = 1;
  for (const name of MESSAGES) {
    audio.missileWarn(false);
    assert.ok(!sounds(() => audio[name]()), `${name} waits`);
    assert.ok(!sounds(() => audio.sayWaiting()), `${name} still waits`);
    ctx.currentTime += 0.5;
    assert.ok(sounds(() => audio.sayWaiting()), `${name} is said`);
    assert.ok(!sounds(() => audio.sayWaiting()), `${name} is said once`);
    ctx.currentTime += 5;
  }
  audio.missileWarn(false);
  for (const name of ['shieldDown', 'lowHull', 'walkerFinds']) assert.ok(sounds(() => audio[name]()), `${name} is heard at once`);
  audio.hail('compact');
  audio.setMusic(2, 'space');
  ctx.currentTime += 0.5;
  assert.ok(!sounds(() => audio.sayWaiting()), 'the last sector is not heard in this one');
  audio.missileWarn(false);
  audio.hail('compact');
  audio.finish();
  audio.resume();
  ctx.currentTime += 0.5;
  assert.ok(!sounds(() => audio.sayWaiting()), 'nor a run that is over in the next');
});
