import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../src/audio/audio.js';

const METHODS = [
  'resume', 'suspend', 'blaster', 'enemyBlaster', 'hit', 'explosion', 'boost', 'shieldDown', 'setEngine', 'setMuted',
  'lockTick', 'lockTone', 'paint', 'missile', 'setCharge', 'beam', 'flak', 'mineDrop', 'mineArm', 'emp',
  'scatter', 'rail', 'cloak', 'repair', 'overdrive', 'droneLaunch', 'waveHorn', 'gateChime', 'warp', 'pickup',
  'setMusic', 'setIntensity',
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
    audio.setMusic(3, 'nebula');
    audio.setIntensity('fight');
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

/** A Web Audio stand-in that records every source and filter a sound builds, with its type. */
function fakeContext() {
  const log = [];
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = (kind, extra = {}) => {
    const n = { kind, connect: (to) => to, disconnect() {}, start() {}, stop() {}, gain: param(), frequency: param(), detune: param(), Q: param(), ...extra };
    return n;
  };
  class Ctx {
    constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 8000; this.destination = node('out'); }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    createGain() { return node('gain'); }
    createDynamicsCompressor() { return node('comp'); }
    createBuffer(ch, len) { const d = new Float32Array(len); return { duration: len / 8000, getChannelData: () => d }; }
    createOscillator() {
      const o = node('osc');
      let type = 'sine';
      Object.defineProperty(o, 'type', { get: () => type, set: (v) => { type = v; } });
      o.start = () => log.push(`osc:${type}`);
      return o;
    }
    createBiquadFilter() {
      const f = node('filter');
      let type = 'lowpass';
      Object.defineProperty(f, 'type', { get: () => type, set: (v) => { type = v; } });
      f.connect = (to) => { log.push(`filter:${type}`); return to; };
      return f;
    }
    createBufferSource() { const s = node('noise'); s.start = () => log.push('noise'); return s; }
  }
  return { Ctx, log };
}

test('every weapon, hit and blast has a sound of its own', () => {
  const { Ctx, log } = fakeContext();
  const audio = createAudio(Ctx);
  const sounds = {
    pulse: () => audio.blaster(), scatter: () => audio.scatter(), rail: () => audio.rail(),
    enemy: () => audio.enemyBlaster(1), missile: () => audio.missile(1), lance: () => audio.beam(),
    flak: () => audio.flak(), mine: () => audio.mineDrop(), emp: () => audio.emp(),
    shieldHit: () => audio.hit(true), hullHit: () => audio.hit(false), explosion: () => audio.explosion(1),
  };
  const prints = {};
  for (const [name, play] of Object.entries(sounds)) {
    log.length = 0;
    play();
    prints[name] = [...log].sort().join(' ');
  }
  const seen = new Map();
  for (const [name, print] of Object.entries(prints)) {
    assert.ok(print.length > 0, `${name} made no sound`);
    assert.ok(!seen.has(print), `${name} is built like ${seen.get(print)}: ${print}`);
    seen.set(print, name);
  }
});

test("the enemy's blaster is never built from the same waveforms as yours", () => {
  const { Ctx, log } = fakeContext();
  const audio = createAudio(Ctx);
  const waves = (play) => { log.length = 0; play(); return new Set(log.filter((l) => l.startsWith('osc:'))); };
  const mine = waves(() => audio.blaster());
  const theirs = waves(() => audio.enemyBlaster(1));
  for (const w of theirs) assert.ok(!mine.has(w), `both use ${w}`);
});
