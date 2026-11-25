import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAudio } from '../src/audio/audio.js';

const METHODS = [
  'resume', 'suspend', 'blaster', 'enemyBlaster', 'hit', 'explosion', 'boost', 'shieldDown', 'setEngine', 'setMuted',
  'lockTick', 'lockTone', 'lockWarn', 'paint', 'missile', 'setCharge', 'beam', 'flak', 'mineDrop', 'mineArm', 'emp',
  'scatter', 'rail', 'cloak', 'repair', 'overdrive', 'droneLaunch', 'waveHorn', 'bossAlarm', 'gateChime', 'warp', 'heatRoar', 'pickup',
  'setMusic', 'setIntensity', 'flares', 'breach',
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
    audio.lockWarn(0.5);
    audio.missileWarn(false);
    audio.missileWarn(true);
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
    audio.flares();
    audio.breach(0.7);
    audio.breach(0);
    audio.waveHorn();
    audio.gateChime();
    audio.warp();
    audio.pickup('hull');
    audio.pickup('credits');
    audio.setMusic(3, 'nebula');
    audio.setIntensity('fight');
    audio.setWind(0.6);
    audio.setWind(0);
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

/**
 * A Web Audio stand-in that records every source and filter a sound builds, with its type (`log`), when each
 * source starts (`starts`, against the clock), every gain fade's target (`targets`), and every level a gain ramps
 * to (`peaks`: an envelope's peak, then its floor).
 */
function fakeContext() {
  const log = [];
  const starts = [];
  const targets = [];
  const peaks = [];
  let clock = null;
  const param = (ramps = null) => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime: (v) => ramps?.push(v), linearRampToValueAtTime() {}, setTargetAtTime: (v) => targets.push(v) });
  const node = (kind, extra = {}) => {
    const n = { kind, connect: (to) => to, disconnect() {}, start() {}, stop() {}, gain: param(peaks), frequency: param(), detune: param(), Q: param(), ...extra };
    return n;
  };
  class Ctx {
    constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 8000; this.destination = node('out'); clock = this; }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
    createGain() { return node('gain'); }
    createDynamicsCompressor() { return node('comp'); }
    createBuffer(ch, len) { const d = new Float32Array(len); return { duration: len / 8000, getChannelData: () => d }; }
    createOscillator() {
      const o = node('osc');
      let type = 'sine';
      Object.defineProperty(o, 'type', { get: () => type, set: (v) => { type = v; } });
      o.start = (t) => { log.push(`osc:${type}`); starts.push({ t: t ?? clock.currentTime, now: clock.currentTime }); };
      return o;
    }
    createBiquadFilter() {
      const f = node('filter');
      let type = 'lowpass';
      Object.defineProperty(f, 'type', { get: () => type, set: (v) => { type = v; } });
      f.connect = (to) => { log.push(`filter:${type}`); return to; };
      return f;
    }
    createBufferSource() {
      const s = node('noise');
      s.start = (t) => { log.push('noise'); starts.push({ t: t ?? clock.currentTime, now: clock.currentTime }); };
      return s;
    }
  }
  return { Ctx, log, starts, targets, peaks, clock: () => clock };
}

/** A timer the test drives by hand: `every` registers, `fire()` runs them all. */
function fakeTimer() {
  const timers = [];
  return { timers, every: (fn) => timers.push(fn), fire: () => timers.forEach((fn) => fn()) };
}

/** Run the music for `seconds` of audio clock, ticking the scheduler every 25 ms. */
function playFor(fake, timer, seconds) {
  const ctx = fake.clock();
  const end = ctx.currentTime + seconds;
  while (ctx.currentTime < end) {
    ctx.currentTime += 0.025;
    timer.fire();
  }
}

test('the music plays every voice it plans, never in the past, on one timer however often the sector changes', () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = createAudio(fake.Ctx, { every: timer.every });
  assert.equal(timer.timers.length, 0, 'no timer before there is music');
  audio.setMusic(3, 'belt');
  audio.setMusic(4, 'corona');
  assert.equal(timer.timers.length, 1);
  audio.setIntensity('fight');
  fake.starts.length = 0;
  playFor(fake, timer, 6);
  assert.ok(fake.starts.length > 40, `only ${fake.starts.length} notes in 6 s of a fight`);
  for (const s of fake.starts) assert.ok(s.t >= s.now - 1e-9, `a note at ${s.t} scheduled at ${s.now}`);
});

test('when a wave ends the band fades out instead of stopping dead', () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = createAudio(fake.Ctx, { every: timer.every });
  audio.setMusic(3, 'belt');
  audio.setIntensity('fight');
  playFor(fake, timer, 2);
  fake.targets.length = 0;
  audio.setIntensity('calm');
  assert.deepEqual([...fake.targets].sort(), [0, 0, 0, 0.6, 1], 'each layer fades to its calm level');
  fake.log.length = 0;
  playFor(fake, timer, 0.6);
  assert.ok(fake.log.includes('osc:sawtooth'), 'the bass stopped at once instead of fading with its layer');
  assert.ok(fake.log.includes('noise'), 'the hats stopped at once instead of fading with their layer');
});

test('the layers start at their calm levels rather than fading down to them', () => {
  const fake = fakeContext();
  createAudio(fake.Ctx, { every: fakeTimer().every });
  assert.equal(fake.targets.length, 0);
});

test('every weapon, hit, blast and passage has a sound of its own', () => {
  const { Ctx, log } = fakeContext();
  const audio = createAudio(Ctx);
  const sounds = {
    pulse: () => audio.blaster(), scatter: () => audio.scatter(), rail: () => audio.rail(),
    enemy: () => audio.enemyBlaster(1), missile: () => audio.missile(1), lance: () => audio.beam(),
    flak: () => audio.flak(), mine: () => audio.mineDrop(), emp: () => audio.emp(),
    shieldHit: () => audio.hit(true), hullHit: () => audio.hit(false), explosion: () => audio.explosion(1),
    strongShieldHit: () => audio.hit(true, 1, 'strong'), weakShieldHit: () => audio.hit(true, 1, 'weak'),
    strongHullHit: () => audio.hit(false, 1, 'strong'), weakHullHit: () => audio.hit(false, 1, 'weak'),
    warp: () => audio.warp(), heatRoar: () => audio.heatRoar(),
    flares: () => audio.flares(), breach: () => audio.breach(1), lockWarn: () => audio.lockWarn(0),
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

test("the same sector's music asked for again plays on instead of starting over (a planet sector's legs)", () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = createAudio(fake.Ctx, { every: timer.every });
  audio.setMusic(3, 'belt');
  playFor(fake, timer, 2);
  const queued = Math.max(...fake.starts.map((s) => s.t));
  fake.starts.length = 0;
  audio.setMusic(3, 'belt');
  playFor(fake, timer, 0.5);
  assert.ok(fake.starts.length > 0);
  assert.ok(Math.min(...fake.starts.map((s) => s.t)) > queued - 1e-9, 'notes queued again over the ones already playing: it started over');
});

test("an elite's repair, overdrive and flares fall off with distance as its other sounds do, and are silent out of hearing", () => {
  const fake = fakeContext();
  const audio = createAudio(fake.Ctx);
  const loudest = (play) => {
    fake.log.length = 0;
    fake.peaks.length = 0;
    play();
    return { made: fake.log.length, peak: Math.max(0, ...fake.peaks) };
  };
  for (const name of ['repair', 'overdrive', 'flares']) {
    const near = loudest(() => audio[name]());
    const far = loudest(() => audio[name](0.25));
    assert.ok(near.made > 0, `${name} made no sound`);
    assert.ok(Math.abs(far.peak - 0.25 * near.peak) < 1e-9, `${name}: ${far.peak} at a quarter, ${near.peak} near`);
    assert.equal(loudest(() => audio[name](0)).made, 0, `${name} out of hearing`);
  }
});

test("an enemy lock's warning beeps come faster as the lock lands, never closer than its gap", () => {
  const fake = fakeContext();
  const audio = createAudio(fake.Ctx);
  const ctx = fake.clock();
  const beeps = (progress, seconds) => {
    const at = [];
    const end = ctx.currentTime + seconds;
    for (; ctx.currentTime < end; ctx.currentTime += 0.01) {
      const before = fake.starts.length;
      audio.lockWarn(progress);
      if (fake.starts.length > before) at.push(ctx.currentTime);
    }
    return at;
  };
  const starting = beeps(0, 3);
  ctx.currentTime += 1;
  const landing = beeps(1, 3);
  const gaps = (at) => at.slice(1).map((t, i) => t - at[i]);
  for (const g of gaps(starting)) assert.ok(g >= 0.3 - 1e-9 && g < 0.32, `starting: ${g}`);
  for (const g of gaps(landing)) assert.ok(g >= 0.08 - 1e-9 && g < 0.1, `landing: ${g}`);
  assert.ok(landing.length > 3 * starting.length, `${landing.length} beeps landing, ${starting.length} starting`);
});
