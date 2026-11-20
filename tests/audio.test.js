import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../src/audio/audio.js';

const METHODS = [
  'resume', 'suspend', 'blaster', 'enemyBlaster', 'hit', 'explosion', 'boost', 'shieldDown', 'setEngine', 'setMuted',
  'lockTick', 'lockTone', 'paint', 'missile', 'setCharge', 'beam', 'flak', 'mineDrop', 'mineArm', 'emp',
  'scatter', 'rail', 'cloak', 'repair', 'overdrive', 'droneLaunch', 'waveHorn', 'gateChime', 'warp', 'pickup',
];

function exercise(audio) {
  for (const m of METHODS) assert.equal(typeof audio[m], 'function', `${m} missing`);
  assert.doesNotThrow(() => {
    audio.resume();
    audio.suspend();
    audio.blaster();
    audio.enemyBlaster(0.5);
    audio.hit(true);
    audio.hit(false);
    audio.explosion(3, 0.8);
    audio.boost(true);
    audio.boost(false);
    audio.shieldDown();
    audio.setEngine(0.7, true);
    audio.lockTick(0.5);
    audio.lockTone();
    audio.paint();
    audio.missile(6);
    audio.setCharge(0.8);
    audio.setCharge(0);
    audio.beam();
    audio.flak();
    audio.mineDrop();
    audio.mineArm(0.5);
    audio.emp();
    audio.blaster(0.4);
    audio.scatter();
    audio.rail();
    audio.cloak(true);
    audio.cloak(false);
    audio.repair();
    audio.overdrive();
    audio.droneLaunch();
    audio.waveHorn();
    audio.gateChime();
    audio.warp();
    audio.pickup('hull');
    audio.pickup('credits');
  });
}

test('without an AudioContext the audio is silent but has the full interface', () => {
  exercise(createAudio(undefined));
});

test('an AudioContext that refuses to start falls back to silence', () => {
  class Refuses { constructor() { throw new Error('blocked'); } }
  exercise(createAudio(Refuses));
});

test('muted follows setMuted, even when silent', () => {
  const audio = createAudio(undefined);
  assert.equal(audio.muted, false);
  audio.setMuted(true);
  assert.equal(audio.muted, true);
  audio.setMuted(false);
  assert.equal(audio.muted, false);
});
