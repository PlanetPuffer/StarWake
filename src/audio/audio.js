// Every sound is synthesized with Web Audio: an ambient drone pad, the engine
// hum, blasters, hits, explosions, boost, the shield-down alarm, and the
// secondaries (lock ticks and tone, missiles, the lance's charge and beam, flak,
// mines and the EMP), the scatter gun and rail driver, and the modules (cloak on
// and off, the repair hum, overdrive, the drone's launch). Without an
// AudioContext (or if it refuses to start) a silent stand-in with the same
// interface is returned, so the game never has to check.

const MASTER = 0.7;
const ENEMY_SHOT_GAP = 0.045; // s; many enemies firing at once would otherwise drown everything
const LOCK_TICK_GAP = [0.12, 0.05]; // s between lock ticks as a lock starts and as it lands
const NOOP = () => {};

function silent() {
  const a = {
    muted: false,
    resume: NOOP, suspend: NOOP, blaster: NOOP, enemyBlaster: NOOP, hit: NOOP,
    explosion: NOOP, boost: NOOP, shieldDown: NOOP, setEngine: NOOP,
    lockTick: NOOP, lockTone: NOOP, paint: NOOP, missile: NOOP, setCharge: NOOP, beam: NOOP,
    flak: NOOP, mineDrop: NOOP, mineArm: NOOP, emp: NOOP,
    scatter: NOOP, rail: NOOP, cloak: NOOP, repair: NOOP, overdrive: NOOP, droneLaunch: NOOP,
    waveHorn: NOOP, gateChime: NOOP, warp: NOOP, pickup: NOOP,
    setMuted(m) { a.muted = !!m; },
  };
  return a;
}

function noiseBuffer(ctx, seconds, brown) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const white = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = white;
  }
  return buf;
}

export function createAudio(Ctx = globalThis.AudioContext) {
  if (typeof Ctx !== 'function') return silent();
  let ctx;
  try {
    ctx = new Ctx();
  } catch {
    return silent();
  }

  const master = ctx.createGain();
  master.gain.value = MASTER;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  const white = noiseBuffer(ctx, 2, false);
  const brown = noiseBuffer(ctx, 4, true);

  /** Exponential attack/decay on a fresh gain node feeding `dest`. */
  function envelope(t, peak, attack, decay, dest = master) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    g.connect(dest);
    return g;
  }
  function tone(type, f0, f1, t, dur, peak, dest) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(envelope(t, peak, 0.004, dur, dest));
    o.start(t);
    o.stop(t + dur + 0.05);
  }
  function burst(t, dur, peak, filterType, f0, f1) {
    const src = ctx.createBufferSource();
    src.buffer = white;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    src.connect(f).connect(envelope(t, peak, 0.006, dur));
    src.start(t, Math.random() * Math.max(0, white.duration - dur - 0.05)); // leave room for the whole sound
    src.stop(t + dur + 0.05);
  }

  // Ambient pad: a detuned open fifth drifting under a slow filter sweep.
  const padFilter = ctx.createBiquadFilter();
  padFilter.type = 'lowpass';
  padFilter.frequency.value = 420;
  const padGain = ctx.createGain();
  padGain.gain.value = 0.05;
  padFilter.connect(padGain).connect(master);
  for (const [freq, type, detune] of [[55, 'sawtooth', -6], [82.41, 'triangle', 4], [110, 'sawtooth', 7], [164.81, 'triangle', -3]]) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.detune.value = detune;
    o.connect(padFilter);
    o.start();
  }
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoDepth = ctx.createGain();
  lfoDepth.gain.value = 180;
  lfo.connect(lfoDepth).connect(padFilter.frequency);
  lfo.start();

  // Engine: brown noise and a low saw through a lowpass that opens with throttle.
  const engFilter = ctx.createBiquadFilter();
  engFilter.type = 'lowpass';
  engFilter.frequency.value = 300;
  const engGain = ctx.createGain();
  engGain.gain.value = 0;
  engFilter.connect(engGain).connect(master);
  const engNoise = ctx.createBufferSource();
  engNoise.buffer = brown;
  engNoise.loop = true;
  engNoise.connect(engFilter);
  engNoise.start();
  const engTone = ctx.createOscillator();
  engTone.type = 'sawtooth';
  engTone.frequency.value = 46;
  const engToneGain = ctx.createGain();
  engToneGain.gain.value = 0.25;
  engTone.connect(engToneGain).connect(engFilter);
  engTone.start();

  // The lance's charge: a rising whine that only sounds while the trigger charges it.
  const chargeOsc = ctx.createOscillator();
  chargeOsc.type = 'sawtooth';
  chargeOsc.frequency.value = 180;
  const chargeFilter = ctx.createBiquadFilter();
  chargeFilter.type = 'bandpass';
  chargeFilter.frequency.value = 900;
  chargeFilter.Q.value = 2;
  const chargeGain = ctx.createGain();
  chargeGain.gain.value = 0;
  chargeOsc.connect(chargeFilter).connect(chargeGain).connect(master);
  chargeOsc.start();

  let lastEnemyShot = -1;
  let lastLockTick = -1;
  const audio = {
    muted: false,
    resume() {
      if (ctx.state !== 'running') ctx.resume().catch(NOOP);
    },
    suspend() {
      if (ctx.state === 'running') ctx.suspend().catch(NOOP);
    },
    /** The pulse blasters; `gain` below 1 for the wingman drone's quieter guns. */
    blaster(gain = 1) {
      const t = ctx.currentTime, f = 900 * (1 + (Math.random() - 0.5) * 0.08);
      tone('square', f, f * 0.2, t, 0.11, 0.07 * gain);
      burst(t, 0.05, 0.05 * gain, 'highpass', 3000, 1500);
    },
    scatter() {
      const t = ctx.currentTime;
      burst(t, 0.13, 0.17, 'lowpass', 3200, 380);
      tone('square', 250, 85, t, 0.11, 0.07);
    },
    rail() {
      const t = ctx.currentTime;
      burst(t, 0.07, 0.2, 'highpass', 6500, 2600);
      tone('sawtooth', 2600, 280, t, 0.26, 0.08);
      tone('sine', 120, 48, t, 0.32, 0.2);
    },
    enemyBlaster(gain = 1) {
      const t = ctx.currentTime;
      if (gain < 0.02 || t - lastEnemyShot < ENEMY_SHOT_GAP) return;
      lastEnemyShot = t;
      tone('sawtooth', 520, 120, t, 0.16, 0.06 * gain);
    },
    hit(shield, gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      if (shield) tone('sine', 1600, 700, t, 0.09, 0.08 * gain);
      else {
        burst(t, 0.12, 0.14 * gain, 'lowpass', 1200, 300);
        tone('sine', 150, 60, t, 0.14, 0.12 * gain);
      }
    },
    explosion(size, gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime, dur = 0.5 + size * 0.25, loud = Math.min(1, 0.4 + size / 3) * gain;
      burst(t, dur, 0.35 * loud, 'lowpass', 1800, 160);
      tone('sine', 90, 32, t, 0.45, 0.4 * loud);
    },
    boost(on) {
      const t = ctx.currentTime;
      if (on) burst(t, 0.6, 0.12, 'bandpass', 300, 2400);
      else burst(t, 0.35, 0.05, 'bandpass', 1800, 300);
    },
    shieldDown() {
      const t = ctx.currentTime;
      tone('square', 880, 860, t, 0.12, 0.06);
      tone('square', 440, 430, t + 0.16, 0.18, 0.06);
    },
    setEngine(throttle, boosting) {
      const t = ctx.currentTime, b = boosting ? 1 : 0;
      engGain.gain.setTargetAtTime(0.05 + throttle * 0.08 + b * 0.08, t, 0.15);
      engFilter.frequency.setTargetAtTime(220 + throttle * 500 + b * 900, t, 0.2);
      engTone.frequency.setTargetAtTime(42 + throttle * 20 + b * 25, t, 0.2);
    },
    /** Called every frame a seeker lock builds; ticks faster and higher as `progress` (0–1) rises. */
    lockTick(progress) {
      const t = ctx.currentTime;
      if (t - lastLockTick < LOCK_TICK_GAP[0] + (LOCK_TICK_GAP[1] - LOCK_TICK_GAP[0]) * progress) return;
      lastLockTick = t;
      const f = 700 + 900 * progress;
      tone('square', f, f, t, 0.03, 0.035);
    },
    lockTone() {
      const t = ctx.currentTime;
      tone('sine', 1760, 1760, t, 0.28, 0.08);
      tone('sine', 2637, 2637, t, 0.28, 0.035);
    },
    paint() {
      tone('triangle', 1300, 1700, ctx.currentTime, 0.06, 0.05);
    },
    missile(count = 1) {
      const t = ctx.currentTime, loud = Math.min(1.6, 0.8 + count * 0.08);
      burst(t, 0.55, 0.12 * loud, 'bandpass', 500, 3200);
      tone('sawtooth', 160, 640, t, 0.3, 0.04 * loud);
    },
    /** The lance's charge, 0 (silent) to 1 (full). */
    setCharge(level) {
      const t = ctx.currentTime;
      chargeGain.gain.setTargetAtTime(level > 0 ? 0.02 + 0.05 * level : 0, t, 0.04);
      chargeOsc.frequency.setTargetAtTime(180 + 620 * level, t, 0.04);
      chargeFilter.frequency.setTargetAtTime(700 + 1800 * level, t, 0.04);
    },
    beam() {
      const t = ctx.currentTime;
      burst(t, 0.6, 0.2, 'highpass', 5000, 700);
      tone('sawtooth', 1400, 90, t, 0.5, 0.11);
      tone('sine', 85, 38, t, 0.7, 0.3);
    },
    flak() {
      const t = ctx.currentTime;
      tone('square', 320, 110, t, 0.09, 0.08);
      burst(t, 0.08, 0.1, 'lowpass', 2400, 700);
    },
    mineDrop() {
      tone('sine', 240, 130, ctx.currentTime, 0.14, 0.09);
    },
    mineArm(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      tone('square', 1500, 1500, t, 0.035, 0.04 * gain);
      tone('square', 1500, 1500, t + 0.09, 0.035, 0.04 * gain);
    },
    emp() {
      const t = ctx.currentTime;
      tone('sine', 130, 28, t, 0.9, 0.4);
      burst(t, 0.9, 0.18, 'bandpass', 3500, 180);
      tone('square', 62, 41, t, 0.5, 0.06);
    },
    /** Cloaking falls away into a hush; uncloaking rises back out of it. */
    cloak(on) {
      const t = ctx.currentTime;
      if (on) {
        burst(t, 0.7, 0.1, 'bandpass', 2600, 200);
        tone('sine', 660, 210, t, 0.6, 0.06);
      } else {
        burst(t, 0.45, 0.1, 'bandpass', 220, 2600);
        tone('sine', 220, 660, t, 0.4, 0.06);
      }
    },
    /** A soft hum that fades over the repair's three seconds. */
    repair() {
      const t = ctx.currentTime;
      tone('triangle', 196, 247, t, 3, 0.06);
      tone('sine', 294, 370, t, 3, 0.04);
    },
    overdrive() {
      const t = ctx.currentTime;
      tone('sawtooth', 110, 990, t, 0.45, 0.06);
      burst(t, 0.45, 0.08, 'bandpass', 400, 4200);
    },
    droneLaunch() {
      const t = ctx.currentTime;
      tone('triangle', 900, 1800, t, 0.08, 0.05);
      tone('triangle', 1400, 2400, t + 0.1, 0.08, 0.05);
    },
    /** A wave arrives: a low sawtooth swell, a fifth over the root, through a closing filter. */
    waveHorn() {
      const t = ctx.currentTime;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(240, t + 1.3);
      f.connect(envelope(t, 0.14, 0.35, 1.0));
      for (const freq of [73.4, 110]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq;
        o.connect(f);
        o.start(t);
        o.stop(t + 1.45);
      }
    },
    /** The gate opens: four rising sines. */
    gateChime() {
      const t = ctx.currentTime;
      [523, 659, 784, 1047].forEach((freq, i) => tone('sine', freq, freq, t + i * 0.12, 0.55, 0.07));
    },
    /** The jump: a rushing noise sweep over a falling tone. */
    warp() {
      const t = ctx.currentTime;
      burst(t, 1.1, 0.22, 'bandpass', 300, 5200);
      tone('sine', 880, 55, t, 1.1, 0.16);
    },
    /** A drop collected: a short bright blip, higher for a credit chip. */
    pickup(kind) {
      const t = ctx.currentTime;
      const f = kind === 'credits' ? 1320 : 880;
      tone('triangle', f, f * 1.5, t, 0.08, 0.07);
      tone('triangle', f * 1.5, f * 2, t + 0.07, 0.08, 0.05);
    },
    setMuted(m) {
      audio.muted = !!m;
      master.gain.setTargetAtTime(audio.muted ? 0 : MASTER, ctx.currentTime, 0.03);
    },
  };
  return audio;
}
