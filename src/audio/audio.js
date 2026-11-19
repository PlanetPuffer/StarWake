// Every sound is synthesized with Web Audio: an ambient drone pad, the engine
// hum, blasters, hits, explosions, boost and the shield-down alarm. Without an
// AudioContext (or if it refuses to start) a silent stand-in with the same
// interface is returned, so the game never has to check.

const MASTER = 0.7;
const ENEMY_SHOT_GAP = 0.045; // s; many enemies firing at once would otherwise drown everything
const NOOP = () => {};

function silent() {
  const a = {
    muted: false,
    resume: NOOP, suspend: NOOP, blaster: NOOP, enemyBlaster: NOOP, hit: NOOP,
    explosion: NOOP, boost: NOOP, shieldDown: NOOP, setEngine: NOOP,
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

  let lastEnemyShot = -1;
  const audio = {
    muted: false,
    resume() {
      if (ctx.state !== 'running') ctx.resume().catch(NOOP);
    },
    suspend() {
      if (ctx.state === 'running') ctx.suspend().catch(NOOP);
    },
    blaster() {
      const t = ctx.currentTime, f = 900 * (1 + (Math.random() - 0.5) * 0.08);
      tone('square', f, f * 0.2, t, 0.11, 0.07);
      burst(t, 0.05, 0.05, 'highpass', 3000, 1500);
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
    setMuted(m) {
      audio.muted = !!m;
      master.gain.setTargetAtTime(audio.muted ? 0 : MASTER, ctx.currentTime, 0.03);
    },
  };
  return audio;
}
