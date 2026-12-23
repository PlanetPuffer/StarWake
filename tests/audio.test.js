import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playHail } from '../src/audio/hail.js';
import { createAudio, startsMuted } from '../src/audio/audio.js';
import { createStorage } from '../src/platform/storage.js';

const METHODS = [
  'resume', 'suspend', 'blaster', 'enemyBlaster', 'hit', 'explosion', 'boost', 'shieldDown', 'setEngine', 'setMuted',
  'lockTick', 'lockTone', 'lockWarn', 'paint', 'missile', 'setCharge', 'beam', 'setCarbine', 'flak', 'mineDrop', 'mineArm', 'emp',
  'scatter', 'rail', 'cloak', 'repair', 'overdrive', 'droneLaunch', 'waveHorn', 'bossAlarm', 'gateChime', 'warp', 'heatRoar', 'pickup',
  'setMusic', 'setIntensity', 'flares', 'breach', 'spray', 'spores', 'needle', 'arc', 'arcLeap', 'ricochetFire', 'ricochet', 'hail',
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
    audio.hail('compact');
    audio.hail('hegemony');
    audio.lockWarn(0.5);
    audio.missileWarn(false);
    audio.missileWarn(true);
    audio.paint();
    audio.missile(6);
    audio.setCharge(0.8);
    audio.setCharge(0);
    audio.setCarbine(0.4);
    audio.setCarbine(null);
    audio.beam();
    audio.flak();
    audio.mineDrop();
    audio.lungeTell(1, 0.6);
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
    audio.breach(0.7, 3);
    audio.waveHorn();
    audio.gateChime();
    audio.warp();
    audio.arrival(0.5);
    audio.pickup('hull');
    audio.pickup('credits');
    audio.setMusic(3, 'nebula');
    audio.setIntensity('fight');
    audio.setWind(0.6);
    audio.setWind(0);
  });
}

test('without an AudioContext the audio is silent but has the full interface, muted or not', () => {
  exercise(createAudio(undefined));
  exercise(createAudio(undefined, { muted: false }));
});

test('an AudioContext that refuses to start falls back to silence', () => {
  class Refuses { constructor() { throw new Error('blocked'); } }
  const audio = createAudio(Refuses);
  audio.setMuted(false);
  exercise(audio);
  audio.resume(); // tried again on the next play, as harmlessly
  audio.resume();
});

test('with sound on, every sound the game calls is built', () => {
  exercise(live(fakeContext().Ctx, { every: fakeTimer().every })); // a real timer would keep the test running
});

test('a fault while building the sound is raised, never passed off as a refused AudioContext', () => {
  const fake = fakeContext();
  class Faulty extends fake.Ctx { createDynamicsCompressor() { throw new Error('a bug'); } }
  const audio = createAudio(Faulty);
  assert.throws(() => audio.setMuted(false), /a bug/);
});

test('muted follows setMuted, even when silent', () => {
  const audio = createAudio(undefined);
  assert.equal(audio.muted, true, 'sound starts off');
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
  const contexts = [];
  const param = (ramps = null) => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime: (v) => ramps?.push(v), linearRampToValueAtTime() {}, setTargetAtTime: (v) => targets.push(v) });
  const node = (kind, extra = {}) => {
    const n = { kind, connect: (to) => to, disconnect() {}, start() {}, stop() {}, gain: param(peaks), frequency: param(), detune: param(), Q: param(), ...extra };
    return n;
  };
  class Ctx {
    constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 8000; this.destination = node('out'); clock = this; contexts.push(this); }
    resume() { this.state = 'running'; return Promise.resolve(); }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    close() { this.state = 'closed'; return Promise.resolve(); }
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
  return { Ctx, log, starts, targets, peaks, contexts, clock: () => clock };
}

/** A timer the test drives by hand: `every` registers (and hands back its cancel), `fire()` runs them all. */
function fakeTimer() {
  const timers = [];
  const every = (fn) => {
    timers.push(fn);
    return () => timers.splice(timers.indexOf(fn), 1);
  };
  return { timers, every, fire: () => timers.forEach((fn) => fn()) };
}

/** Sound on and the game playing, as a player who turned it on hears it. */
function live(Ctx, opts) {
  const audio = createAudio(Ctx, { ...opts, muted: false });
  audio.resume();
  return audio;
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
  const audio = live(fake.Ctx, { every: timer.every });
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
  const audio = live(fake.Ctx, { every: timer.every });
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
  live(fake.Ctx, { every: fakeTimer().every });
  assert.equal(fake.targets.length, 0);
});

test('every weapon, hit, blast and passage has a sound of its own', () => {
  const { Ctx, log } = fakeContext();
  const audio = live(Ctx);
  const sounds = {
    pulse: () => audio.blaster(), scatter: () => audio.scatter(), rail: () => audio.rail(),
    enemy: () => audio.enemyBlaster(1), missile: () => audio.missile(1), lance: () => audio.beam(), overcharged: () => audio.overcharged(),
    flak: () => audio.flak(), shellWarn: () => audio.shellWarn(), mine: () => audio.mineDrop(), emp: () => audio.emp(),
    shieldHit: () => audio.hit(true), hullHit: () => audio.hit(false), explosion: () => audio.explosion(1),
    strongShieldHit: () => audio.hit(true, 1, 'strong'), weakShieldHit: () => audio.hit(true, 1, 'weak'),
    strongHullHit: () => audio.hit(false, 1, 'strong'), weakHullHit: () => audio.hit(false, 1, 'weak'),
    sealedHullHit: () => audio.hit(false, 1, 'sealed'), bossSeal: () => audio.bossSeal(),
    warp: () => audio.warp(), heatRoar: () => audio.heatRoar(),
    flares: () => audio.flares(), breach: () => audio.breach(1), lockWarn: () => audio.lockWarn(0),
    spray: () => audio.spray(), spores: () => audio.spores(1), needle: () => audio.needle(), arc: () => audio.arc(), arcLeap: () => audio.arcLeap(1), ricochetFire: () => audio.ricochetFire(), ricochet: () => audio.ricochet(1),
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
  const audio = live(Ctx);
  const waves = (play) => { log.length = 0; play(); return new Set(log.filter((l) => l.startsWith('osc:'))); };
  const mine = waves(() => audio.blaster());
  const theirs = waves(() => audio.enemyBlaster(1));
  for (const w of theirs) assert.ok(!mine.has(w), `both use ${w}`);
});

test("the same sector's music asked for again plays on instead of starting over (a planet sector's legs)", () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = live(fake.Ctx, { every: timer.every });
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
  const audio = live(fake.Ctx);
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
  const audio = live(fake.Ctx);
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

test('with no saved sound preference the game starts muted; a saved one is kept', () => {
  const saved = (value) => {
    const items = new Map();
    const store = createStorage('t', { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) });
    if (value !== undefined) store.set('muted', value);
    return store;
  };
  assert.equal(startsMuted(saved()), true, 'no preference: off');
  assert.equal(startsMuted(saved(false)), false, 'saved on');
  assert.equal(startsMuted(saved(true)), true, 'saved off');
});

test('muted, the game builds no AudioContext at all, even while it plays', () => {
  const fake = fakeContext();
  const audio = createAudio(fake.Ctx, { every: fakeTimer().every });
  audio.resume();
  audio.setMusic(3, 'belt');
  audio.blaster();
  audio.setEngine(0.5, false);
  audio.suspend();
  assert.equal(fake.contexts.length, 0);
  assert.equal(fake.log.length, 0);
});

test('turning sound on builds the AudioContext then, held suspended while paused, and the game plays as before', () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = createAudio(fake.Ctx, { every: timer.every });
  audio.setMusic(3, 'belt'); // a sector already under way, paused
  audio.suspend();
  audio.setMuted(false);
  assert.equal(fake.contexts.length, 1, 'built on the click that turned it on');
  assert.equal(fake.contexts[0].state, 'suspended', 'and silent while the game stays paused');
  audio.resume();
  assert.equal(fake.contexts[0].state, 'running');
  audio.blaster();
  assert.ok(fake.log.length > 0, 'the blaster made no sound');
  fake.starts.length = 0;
  playFor(fake, timer, 2);
  assert.ok(fake.starts.length > 0, "this sector's music was not playing");
});

test('a saved "on" preference builds the AudioContext when the game first plays, not at load', () => {
  const fake = fakeContext();
  const audio = createAudio(fake.Ctx, { muted: false, every: fakeTimer().every });
  assert.equal(fake.contexts.length, 0, 'nothing at load, on the title screen');
  audio.resume();
  assert.equal(fake.contexts.length, 1);
  audio.blaster();
  assert.ok(fake.log.length > 0);
  audio.suspend();
  audio.resume();
  assert.equal(fake.contexts.length, 1, 'one context across a pause');
});

test('turning sound off closes the AudioContext and its music timer; on again builds a fresh one', () => {
  const fake = fakeContext();
  const timer = fakeTimer();
  const audio = live(fake.Ctx, { every: timer.every });
  audio.setMusic(3, 'belt');
  assert.equal(timer.timers.length, 1);
  audio.setMuted(true);
  assert.equal(fake.contexts[0].state, 'closed');
  assert.equal(timer.timers.length, 0, 'the music timer outlived its context');
  fake.log.length = 0;
  audio.blaster();
  audio.setMusic(4, 'corona');
  assert.equal(fake.log.length, 0, 'a sound played while muted');
  audio.suspend();
  audio.resume();
  assert.equal(fake.contexts.length, 1, 'playing on, muted, built a context');
  audio.setMuted(false);
  assert.equal(fake.contexts.length, 2);
  assert.equal(fake.contexts[1].state, 'running', 'still playing: it plays on');
  assert.equal(timer.timers.length, 1, "the sector's music picked up again");
  fake.starts.length = 0;
  playFor(fake, timer, 2);
  assert.ok(fake.starts.length > 0);
});

test("a hail's two notes: a chime for the Compact, a hammer for the Hegemony, low and soft under the warnings", () => {
  const notes = (side) => {
    const out = [], burst = [];
    playHail(side, 0, (type, from, to, at, dur, gain) => out.push({ from, at, gain }), (...n) => burst.push(n));
    return { out, burst };
  };
  for (const side of ['compact', 'hegemony']) {
    const { out, burst } = notes(side);
    assert.equal(new Set(out.map((n) => n.at)).size, 2, `${side}: two notes`);
    assert.ok(out.every((n) => n.from <= 1100 && n.gain <= 0.1), `${side}: low and soft`);
    assert.equal(burst.length > 0, side === 'hegemony');
  }
});
