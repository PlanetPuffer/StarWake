import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import { KEYS, STEPS, createScheduler, intensityFor, layerGains, notesAt, planMusic } from '../src/audio/music.js';

const pitchClasses = (env) => new Set(KEYS[env].scale.map((i) => (KEYS[env].root + i) % 12));

test('every environment has a key', () => {
  for (const env of ENVIRONMENTS) assert.ok(KEYS[env], env);
});

test('a sector seed always plans the same music, and different seeds plan different music', () => {
  assert.deepEqual(planMusic(7, 'belt'), planMusic(7, 'belt'));
  const plans = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => JSON.stringify(planMusic(s, 'belt'))));
  assert.ok(plans.size >= 4, `only ${plans.size} distinct plans from 8 seeds`);
});

test("every note of a fight stays in the environment's scale", () => {
  for (const env of ENVIRONMENTS) {
    const plan = planMusic(3, env);
    const allowed = pitchClasses(env);
    for (let bar = 0; bar < 4; bar++) for (let step = 0; step < STEPS; step++) {
      for (const n of notesAt(plan, bar, step, 'fight')) if (n.midi !== undefined) assert.ok(allowed.has(n.midi % 12), `${env} ${n.voice} ${n.midi}`);
    }
  }
});

const voicesIn = (plan, intensity) => {
  const v = new Set();
  for (let bar = 0; bar < 4; bar++) for (let step = 0; step < STEPS; step++) for (const n of notesAt(plan, bar, step, intensity)) v.add(n.voice);
  return v;
};

test('calm is pad and arpeggio only; a fight adds bass and drums; the open gate drops the kick', () => {
  const plan = planMusic(11, 'nebula');
  assert.deepEqual([...voicesIn(plan, 'calm')].sort(), ['arp', 'pad']);
  assert.deepEqual([...voicesIn(plan, 'fight')].sort(), ['arp', 'bass', 'hat', 'kick', 'pad']);
  assert.deepEqual([...voicesIn(plan, 'lift')].sort(), ['arp', 'bass', 'hat', 'pad']);
});

test('the open gate lifts the arpeggio an octave', () => {
  const plan = planMusic(5, 'ringed');
  const arps = (intensity) => notesAt(plan, 0, plan.arp.findIndex((i) => i >= 0), intensity).find((n) => n.voice === 'arp').midi;
  assert.equal(arps('lift'), arps('fight') + 12);
});

test('layer gains follow the intensity', () => {
  assert.deepEqual(layerGains('calm'), { pad: 1, arp: 0.6, bass: 0, drums: 0 });
  assert.deepEqual(layerGains('fight'), { pad: 1, arp: 1, bass: 1, drums: 1 });
  assert.deepEqual(layerGains('lift'), { pad: 1, arp: 1, bass: 1, drums: 1 });
});

test('a wave is a fight, the open gate a lift, anything else calm', () => {
  assert.equal(intensityFor('wave'), 'fight');
  assert.equal(intensityFor('gate'), 'lift');
  for (const phase of ['arrive', 'breather', undefined]) assert.equal(intensityFor(phase), 'calm');
});

test('the scheduler queues each step once, only as far as its lookahead, in order', () => {
  let now = 0;
  const played = [];
  const s = createScheduler({ now: () => now, stepDur: 0.1, lookahead: 0.25, play: (i, t) => played.push([i, +t.toFixed(3)]) });
  s.start(); // the first step lands a little after now, so it is never late
  s.tick();
  assert.deepEqual(played, [[0, 0.05], [1, 0.15]], 'steps due before now + lookahead (0.25 is not before it)');
  const n = played.length;
  s.tick();
  assert.equal(played.length, n, 'nothing twice');
  now = 0.3;
  s.tick();
  assert.deepEqual(played.map(([i]) => i), [...played.keys()], 'steps in order, none skipped');
  assert.ok(played.at(-1)[1] <= 0.55 + 1e-9);
});

test('after a stall the scheduler skips ahead instead of playing a pile of late notes', () => {
  let now = 0;
  const played = [];
  const s = createScheduler({ now: () => now, stepDur: 0.1, lookahead: 0.25, play: (i, t) => played.push(t) });
  s.start();
  s.tick();
  now = 10; // the context was suspended (pause), or the tab slept
  played.length = 0;
  s.tick();
  assert.ok(played.length <= 4, `${played.length} notes queued after the stall`);
  assert.ok(played.every((t) => t >= 10), 'none in the past');
});
