// Every sound is synthesized with Web Audio: the music (planned in music.js),
// the engine hum, blasters, hits, explosions, boost, the shield-down alarm, and the
// secondaries (lock ticks and tone, missiles, the lance's charge and beam, flak,
// mines and the EMP), the scatter gun and rail driver, and the modules (cloak on
// and off, the repair hum, overdrive, the drone's launch).
//
// createAudio owns whether any of it exists: while the sound is off there is no AudioContext at all (so a muted tab
// is no source in the system's volume mixer), and every sound is a no-op. Turning it on builds the context then, on
// that click or key; turning it off closes it. Without an AudioContext (or if it refuses to start) the sound stays
// silent behind the same interface, so the game never has to check.

import { TORN } from '../render/jump.js';
import { STEPS, STEP_DUR, createScheduler, layerGains, notesAt, planMusic } from './music.js';
import { HYPERSPACE_TIME } from '../sim/hyperspace.js';
import { playHail } from './hail.js';

const MASTER = 0.7;
const MUSIC_LEVEL = 0.32;       // the band under the effects, about -10 dB
const MUSIC_LOOKAHEAD = 0.12;   // s of notes queued ahead of the clock
const MUSIC_TICK = 25;          // ms between scheduler ticks
const LAYER_FADE = STEPS * STEP_DUR / 3; // layers fade over about a bar
const ENEMY_SHOT_GAP = 0.045; // s; many enemies firing at once would otherwise drown everything
const LEAP_GAP = 0.016; // s; an arc's leaps crackle once a step at most, however many there were
const BOUNCE_GAP = 0.016; // s; and a slug's bounces whine once a step at most
const LOCK_TICK_GAP = [0.12, 0.05]; // s between lock ticks as a lock starts and as it lands
const LOCK_WARN_GAP = [0.3, 0.08];  // s between an enemy lock's warning beeps as it starts and as it lands
const MISSILE_WARN_GAP = [0.22, 0.09]; // s between a homing missile's warning chirps, and in its last second
const NOOP = () => {};
const SOUNDS = [
  'blaster', 'enemyBlaster', 'hit', 'explosion', 'boost', 'shieldDown', 'setEngine',
  'hail', 'lockTick', 'lockTone', 'lockWarn', 'missileWarn', 'paint', 'missile', 'setCharge', 'overcharged', 'beam', 'setCarbine',
  'flak', 'shellWarn', 'lungeTell', 'sacTell', 'sacBurst', 'mineDrop', 'mineArm', 'emp', 'scatter', 'rail', 'cloak', 'repair', 'overdrive', 'droneLaunch', 'siren', 'turretShot',
  'flares', 'breach', 'spray', 'spores', 'needle', 'arc', 'arcLeap', 'ricochetFire', 'ricochet', 'waveHorn', 'bossAlarm', 'bossSeal', 'gateChime', 'snareTear', 'setSnare', 'warp', 'arrival', 'heatRoar', 'pickup', 'setIntensity', 'setWind', 'setBurner',
];

/** Where the sound setting is saved: `true` muted, `false` on. */
export const MUTED_KEY = 'muted';

/** Whether the game starts muted: it does unless the player saved the sound on. */
export function startsMuted(storage) {
  return storage.get(MUTED_KEY, true) !== false;
}

/**
 * The game's sound. `muted` (true by default) is the player's setting; `resume()` and `suspend()` say whether the
 * game is being played (its menus are silent). The AudioContext is built only when the sound is on and wanted: when
 * it is turned on, or when the game plays with it on. `every(fn, ms)` runs the music's scheduler on a timer and
 * returns its cancel (tests pass their own to drive it by hand).
 */
export function createAudio(Ctx = globalThis.AudioContext, { muted = true, every = repeat } = {}) {
  let sound = null; // the built sound, while it is on
  let inPlay = false; // between resume() and suspend()
  let music = null; // this sector's music, played again by a sound built mid-sector
  function start() {
    if (sound || audio.muted || typeof Ctx !== 'function') return;
    let ctx;
    try {
      ctx = new Ctx();
    } catch {
      return; // refused: silent
    }
    sound = buildSound(ctx, every);
    if (music) sound.setMusic(music.seed, music.environment);
    if (!inPlay) sound.suspend();
  }
  const audio = {
    muted: !!muted,
    resume() {
      inPlay = true;
      start();
      sound?.resume();
    },
    suspend() {
      inPlay = false;
      sound?.suspend();
    },
    /** This sector's music, from its seed and environment, kept for a sound built later in the sector. */
    setMusic(seed, environment) {
      music = { seed, environment };
      sound?.setMusic(seed, environment);
    },
    setMuted(m) {
      audio.muted = !!m;
      if (!audio.muted) start();
      else if (sound) {
        sound.close();
        sound = null;
      }
    },
  };
  // Three arguments at most, passed as they are (a default fills in an undefined one): no array per call, as the
  // setters are called every frame.
  for (const name of SOUNDS) audio[name] = (a, b, c) => sound?.[name](a, b, c);
  return audio;
}

function repeat(fn, ms) {
  const id = setInterval(fn, ms);
  return () => clearInterval(id);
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

/** Every sound, built on `ctx`; `close()` lets go of the context and the music's timer. */
function buildSound(ctx, every) {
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
  function burst(t, dur, peak, filterType, f0, f1, dest) {
    const src = ctx.createBufferSource();
    src.buffer = white;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    src.connect(f).connect(envelope(t, peak, 0.006, dur, dest));
    src.start(t, Math.random() * Math.max(0, white.duration - dur - 0.05)); // leave room for the whole sound
    src.stop(t + dur + 0.05);
  }

  // The music: a bus under the effects, one gain per layer so the band can thin out and fill in.
  const musicBus = ctx.createGain();
  musicBus.gain.value = MUSIC_LEVEL;
  musicBus.connect(master);
  let intensity = 'calm';
  const layer = {};
  for (const [name, level] of Object.entries(layerGains(intensity))) {
    layer[name] = ctx.createGain();
    layer[name].gain.value = level;
    layer[name].connect(musicBus);
  }
  const padTone = ctx.createBiquadFilter();
  padTone.type = 'lowpass';
  padTone.frequency.value = 1100;
  padTone.connect(layer.pad);
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
  /** One note per voice: the pad swells under the bar, the arpeggio plucks, the bass growls, the drums tap. */
  const voices = {
    pad(n, t) {
      const len = n.length * STEP_DUR;
      for (const detune of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = hz(n.midi);
        o.detune.value = detune;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.03, t + len * 0.35);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len * 1.05);
        o.connect(g).connect(padTone);
        o.start(t);
        o.stop(t + len * 1.1);
      }
    },
    arp(n, t) {
      tone('triangle', hz(n.midi), hz(n.midi), t, 0.22, 0.09, layer.arp);
    },
    bass(n, t) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(160, t + n.length * STEP_DUR);
      f.connect(layer.bass);
      tone('sawtooth', hz(n.midi), hz(n.midi), t, n.length * STEP_DUR, 0.16, f);
    },
    kick(n, t) {
      tone('sine', 130, 42, t, 0.2, 0.5, layer.kick);
    },
    hat(n, t) {
      burst(t, 0.035, 0.06, 'highpass', 8000, 6000, layer.hat);
    },
  };
  let plan = null;
  const playing = { seed: null, environment: null }; // what `plan` was made from
  function setLayers(at) {
    const gains = layerGains(intensity);
    for (const name of Object.keys(layer)) layer[name].gain.setTargetAtTime(gains[name], at, LAYER_FADE);
  }
  const scheduler = createScheduler({
    now: () => ctx.currentTime,
    stepDur: STEP_DUR,
    lookahead: MUSIC_LOOKAHEAD,
    play(i, t) {
      for (const n of notesAt(plan, Math.floor(i / STEPS), i % STEPS, intensity)) voices[n.voice](n, t);
    },
  });
  let stopTicking = null;

  // Engine: brown noise and a low saw through a lowpass that opens with speed.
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

  // Wind, in a planet's atmosphere: white noise through a bandpass that rises and opens with speed.
  const windFilter = ctx.createBiquadFilter();
  windFilter.type = 'bandpass';
  windFilter.frequency.value = 400;
  windFilter.Q.value = 0.7;
  const windGain = ctx.createGain();
  windGain.gain.value = 0;
  windFilter.connect(windGain).connect(master);
  const windNoise = ctx.createBufferSource();
  windNoise.buffer = white;
  windNoise.loop = true;
  windNoise.connect(windFilter);
  windNoise.start();

  // A burner's fire near you on a Bloom pilot's own ground (see sim/landingforce.js): a low roar that gutters.
  const fireFilter = ctx.createBiquadFilter();
  fireFilter.type = 'bandpass';
  fireFilter.frequency.value = 340;
  fireFilter.Q.value = 0.6;
  const gutter = ctx.createGain();
  const flutter = ctx.createOscillator();
  flutter.frequency.value = 7.5;
  const flutterDepth = ctx.createGain();
  flutterDepth.gain.value = 0.35;
  flutter.connect(flutterDepth).connect(gutter.gain);
  flutter.start();
  const fireGain = ctx.createGain();
  fireGain.gain.value = 0;
  fireFilter.connect(gutter).connect(fireGain).connect(master);
  const fireNoise = ctx.createBufferSource();
  fireNoise.buffer = white;
  fireNoise.loop = true;
  fireNoise.connect(fireFilter);
  fireNoise.start();

  // The lance's charge: a rising whine that only sounds while the trigger charges it, and climbs on as it overcharges.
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

  // The Snare's lines: a taut note each, close enough to beat against one another (see setSnare).
  const snareGains = [220, 277.2, 331].map((freq) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.value = 0;
    osc.connect(gain).connect(master);
    osc.start();
    return gain;
  });
  // The beam carbine: a soft two-note hum while its beam is up, rising as it warms (see setCarbine).
  const beamGain = ctx.createGain();
  beamGain.gain.value = 0;
  const beamFilter = ctx.createBiquadFilter();
  beamFilter.type = 'lowpass';
  beamFilter.frequency.value = 600;
  beamFilter.connect(beamGain).connect(master);
  const beamTones = [['triangle', 1], ['sine', 1.5]].map(([type, ratio]) => {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = 130 * ratio;
    osc.connect(beamFilter);
    osc.start();
    return { osc, ratio };
  });

  let lastEnemyShot = -1;
  let lastLeap = -1;
  let lastBounce = -1;
  let lastLockTick = -1;
  let lastLockWarn = -1;
  let lastMissileWarn = -1;
  return {
    resume() {
      if (ctx.state !== 'running') ctx.resume().catch(NOOP);
    },
    suspend() {
      if (ctx.state === 'running') ctx.suspend().catch(NOOP);
    },
    /** The pulse blasters; `gain` below 1 for the wingman drone's quieter guns. */
    blaster(gain = 1) {
      const t = ctx.currentTime, f = 1250 * (1 + (Math.random() - 0.5) * 0.08);
      tone('square', f, f * 0.22, t, 0.09, 0.05 * gain);
      tone('triangle', f * 2, f * 0.5, t, 0.07, 0.04 * gain);
      burst(t, 0.03, 0.04 * gain, 'highpass', 5000, 3000);
    },
    /** An Ironclad's turret: a low, heavy thud of a charge leaving, under the pilot's own guns. */
    turretShot() {
      const t = ctx.currentTime;
      tone('sine', 150, 55, t, 0.18, 0.14);
      tone('triangle', 420, 160, t, 0.1, 0.03);
      burst(t, 0.07, 0.05, 'lowpass', 1400, 400);
    },
    /** A shotgun: a thump, the blast, and the pellets' rattle just after. */
    scatter() {
      const t = ctx.currentTime;
      tone('sine', 190, 48, t, 0.16, 0.28);
      burst(t, 0.16, 0.2, 'lowpass', 3000, 300);
      burst(t + 0.03, 0.12, 0.06, 'bandpass', 2400, 1200);
    },
    /** A crack, then a ring like struck metal (two inharmonic partials), over a recoil thud. */
    rail() {
      const t = ctx.currentTime;
      burst(t, 0.05, 0.22, 'highpass', 7000, 3000);
      tone('sine', 1870, 1840, t, 0.6, 0.05);
      tone('sine', 2710, 2690, t, 0.45, 0.03);
      tone('sine', 120, 46, t, 0.3, 0.22);
    },
    /** The enemy's guns: a falling saw, its pitch wobbled by a sine (FM) into a buzz nothing of yours makes. */
    enemyBlaster(gain = 1) {
      const t = ctx.currentTime;
      if (gain < 0.02 || t - lastEnemyShot < ENEMY_SHOT_GAP) return;
      lastEnemyShot = t;
      const carrier = ctx.createOscillator();
      carrier.type = 'sawtooth';
      carrier.frequency.setValueAtTime(560, t);
      carrier.frequency.exponentialRampToValueAtTime(140, t + 0.16);
      const mod = ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.value = 73;
      const depth = ctx.createGain();
      depth.gain.value = 180;
      mod.connect(depth).connect(carrier.frequency);
      carrier.connect(envelope(t, 0.06 * gain, 0.004, 0.16));
      for (const o of [carrier, mod]) {
        o.start(t);
        o.stop(t + 0.21);
      }
    },
    /**
     * Shields ring like glass (high inharmonic sines and a sparkle); the hull crunches. `effect` is the hit's matchup
     * (see sim/matchups.js): a strong hit rings out with a sharp bright crack on top; a weak one is a dull muffled tap. A hit on a boss's
     * `sealed` hull clanks off it: a short dull knock on plate, with none of the crunch.
     */
    hit(shield, gain = 1, effect = null) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      if (effect === 'weak') {
        if (shield) { // glass, muffled
          tone('sine', 2200, 2050, t, 0.08, 0.025 * gain);
          tone('triangle', 1500, 1400, t, 0.06, 0.02 * gain);
        }
        else tone('triangle', 70, 40, t, 0.08, 0.05 * gain); // a dull thud
        burst(t, 0.06, 0.06 * gain, 'lowpass', 600, 200);
        return;
      }
      if (effect === 'sealed') {
        tone('triangle', 310, 285, t, 0.07, 0.05 * gain);
        tone('sine', 740, 700, t, 0.05, 0.02 * gain);
        return;
      }
      if (shield) {
        tone('sine', 3100, 2950, t, 0.18, 0.05 * gain);
        tone('sine', 4650, 4400, t, 0.12, 0.03 * gain);
        burst(t, 0.06, 0.05 * gain, 'bandpass', 7000, 5000);
      } else {
        burst(t, 0.12, 0.14 * gain, 'lowpass', 1100, 250);
        burst(t, 0.09, 0.08 * gain, 'bandpass', 2200, 700);
        tone('square', 95, 45, t, 0.12, 0.05 * gain);
      }
      if (effect === 'strong') {
        tone('sawtooth', 1900, 900, t, 0.07, 0.04 * gain);
        burst(t, 0.04, 0.07 * gain, 'highpass', 4500, 3000);
      }
    },
    /** A boom over a sub drop, with a crackle of debris in its tail. */
    explosion(size, gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime, dur = 0.5 + size * 0.25, loud = Math.min(1, 0.4 + size / 3) * gain;
      burst(t, dur, 0.35 * loud, 'lowpass', 1800, 160);
      tone('sine', 90, 32, t, 0.45, 0.4 * loud);
      burst(t + 0.08, dur * 0.8, 0.07 * loud, 'highpass', 2500, 900);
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
    setEngine(speed, boosting) {
      const t = ctx.currentTime, b = boosting ? 1 : 0;
      engGain.gain.setTargetAtTime(0.05 + speed * 0.08 + b * 0.08, t, 0.15);
      engFilter.frequency.setTargetAtTime(220 + speed * 500 + b * 900, t, 0.2);
      engTone.frequency.setTargetAtTime(42 + speed * 20 + b * 25, t, 0.2);
    },
    /** The wind's strength, 0 (none: space) to 1 (full boost in atmosphere). */
    setWind(level) {
      const t = ctx.currentTime;
      windGain.gain.setTargetAtTime(level * 0.14, t, 0.25);
      windFilter.frequency.setTargetAtTime(300 + level * 1400, t, 0.3);
    },
    /** How loud a burner's fire is near you, 0 (none) to 1 (on top of it). */
    setBurner(level) { fireGain.gain.setTargetAtTime(level * 0.5, ctx.currentTime, 0.2); },
    /** Called every frame a seeker lock builds; ticks faster and higher as `progress` (0–1) rises. */
    lockTick(progress) {
      const t = ctx.currentTime;
      if (t - lastLockTick < LOCK_TICK_GAP[0] + (LOCK_TICK_GAP[1] - LOCK_TICK_GAP[0]) * progress) return;
      lastLockTick = t;
      const f = 700 + 900 * progress;
      tone('square', f, f, t, 0.03, 0.035);
    },
    /**
     * Called every frame an enemy locks or paints you: a low, harsh two-note beep, quicker and higher as its
     * `progress` (0–1) rises, so it is never taken for your own lock's tick.
     */
    lockWarn(progress) {
      const t = ctx.currentTime;
      if (t - lastLockWarn < LOCK_WARN_GAP[0] + (LOCK_WARN_GAP[1] - LOCK_WARN_GAP[0]) * progress) return;
      lastLockWarn = t;
      const f = 380 + 420 * progress;
      tone('sawtooth', f, f, t, 0.05, 0.03);
      tone('sawtooth', f * 1.5, f * 1.5, t + 0.05, 0.05, 0.025);
    },
    /**
     * Called every frame a missile homes on you: a high falling sine chirp, quicker while one is `urgent` (in its last
     * second). Its smooth sweep is never taken for your own lock's square tick, nor for an enemy lock's low beep.
     */
    missileWarn(urgent) {
      const t = ctx.currentTime;
      if (t - lastMissileWarn < MISSILE_WARN_GAP[urgent ? 1 : 0]) return;
      lastMissileWarn = t;
      tone('sine', 2400, 1300, t, 0.08, 0.06);
    },
    hail(side) {
      playHail(side, ctx.currentTime, tone, burst);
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
      tone('triangle', 420, 80, t, 0.07, 0.1 * loud);
      burst(t + 0.02, 0.6, 0.12 * loud, 'bandpass', 380, 2800);
    },
    /** The lance's charge, 0 (silent) to 1 (charged), then on to 2 at full overcharge. */
    setCharge(level) {
      const t = ctx.currentTime;
      chargeGain.gain.setTargetAtTime(level > 0 ? 0.02 + 0.05 * Math.min(1, level) + 0.02 * Math.max(0, level - 1) : 0, t, 0.04);
      chargeOsc.frequency.setTargetAtTime(180 + 620 * level, t, 0.04);
      chargeFilter.frequency.setTargetAtTime(700 + 1800 * level, t, 0.04);
    },
    /** The beam carbine's hum: `warmth` 0 (just opened) to 1 (warm) while its beam is up; null lets it fall away. */
    setCarbine(warmth) {
      const t = ctx.currentTime, on = warmth !== null;
      beamGain.gain.setTargetAtTime(on ? 0.03 + 0.035 * warmth : 0, t, on ? 0.03 : 0.1); // gone by the time the gun is cold
      if (!on) return;
      for (const { osc, ratio } of beamTones) osc.frequency.setTargetAtTime((130 + 90 * warmth) * ratio, t, 0.05);
      beamFilter.frequency.setTargetAtTime(600 + 900 * warmth, t, 0.05);
    },
    /** The lance reached full overcharge: two bright ticks. */
    overcharged() {
      const t = ctx.currentTime;
      tone('square', 2400, 2400, t, 0.03, 0.05);
      tone('square', 3200, 3200, t + 0.06, 0.04, 0.05);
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
    /** A shell coming in for its marked ring: a whistle falling till it bursts. */
    shellWarn(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      tone('sine', 1700, 480, t, 0.75, 0.07 * gain);
      tone('triangle', 1712, 486, t, 0.75, 0.03 * gain);
      burst(t, 0.75, 0.05 * gain, 'bandpass', 2600, 800); // the air it tears
    },
    /** An ovarch's sac swelling to burst: two warning pips, and a whine rising through the `seconds` of its tell. */
    sacTell(seconds, gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      for (const at of [0, 0.18]) tone('square', 640, 640, t + at, 0.1, 0.05 * gain);
      tone('sawtooth', 90, 520, t, seconds, 0.09 * gain);
      tone('sine', 180, 1040, t, seconds, 0.08 * gain);
      burst(t, seconds, 0.04 * gain, 'bandpass', 300, 2400);
    },
    /** It bursts: a wet blast, and the wall hissing away. */
    sacBurst(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      tone('sine', 160, 34, t, 0.5, 0.35 * gain);
      burst(t, 1.6, 0.12 * gain, 'bandpass', 2600, 300);
    },
    /** A leviathan poised to lunge: a growl rising through the `seconds` of its tell, the strike at its top. */
    lungeTell(seconds, gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime, step = seconds / 6;
      for (let k = 0; k < 6; k++) { // each tone dies away, so it climbs in steps, louder each time
        const f = 110 * 1.4 ** k, loud = (0.04 + 0.012 * k) * gain;
        tone('sawtooth', f, f * 1.4, t + k * step, step * 1.4, loud);
        tone('sine', f * 2, f * 2.8, t + k * step, step * 1.4, loud);
      }
    },
    mineDrop() {
      const t = ctx.currentTime;
      tone('sine', 200, 70, t, 0.12, 0.14);
      burst(t, 0.04, 0.06, 'lowpass', 1500, 400);
    },
    mineArm(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      tone('square', 1500, 1500, t, 0.035, 0.04 * gain);
      tone('square', 1500, 1500, t + 0.09, 0.035, 0.04 * gain);
    },
    /** A wub: a low saw through a resonant lowpass swept by a slowing sine, over the discharge's hiss. */
    emp() {
      const t = ctx.currentTime;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 6;
      f.frequency.value = 500;
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(8, t);
      lfo.frequency.exponentialRampToValueAtTime(2, t + 0.9);
      const sweep = ctx.createGain();
      sweep.gain.value = 420;
      lfo.connect(sweep).connect(f.frequency);
      const saw = ctx.createOscillator();
      saw.type = 'sawtooth';
      saw.frequency.setValueAtTime(55, t);
      saw.frequency.exponentialRampToValueAtTime(38, t + 0.9);
      saw.connect(f).connect(envelope(t, 0.3, 0.01, 0.9));
      for (const o of [lfo, saw]) {
        o.start(t);
        o.stop(t + 0.95);
      }
      burst(t, 0.9, 0.14, 'bandpass', 3500, 180);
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
    /** A soft hum that fades over the repair's three seconds; `gain` its falloff (an elite's, from afar). */
    repair(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      tone('triangle', 196, 247, t, 3, 0.06 * gain);
      tone('sine', 294, 370, t, 3, 0.04 * gain);
    },
    overdrive(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      tone('sawtooth', 110, 990, t, 0.45, 0.06 * gain);
      burst(t, 0.45, 0.08 * gain, 'bandpass', 400, 4200);
    },
    /** Flares thrown: a hiss under three quick pops; `gain` its falloff (another ship's, from afar). */
    flares(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      burst(t, 0.5, 0.09 * gain, 'highpass', 5000, 2500);
      for (let k = 0; k < 3; k++) {
        tone('square', 700 - k * 90, 250, t + k * 0.07, 0.04, 0.05 * gain);
        burst(t + k * 0.07, 0.03, 0.08 * gain, 'bandpass', 1800, 900);
      }
    },
    /**
     * A breaching hit: a metallic punch, a falling square ping over a low thud. `link` (1 up): the breach chaining to
     * another ship, a short ping as its arc lands (see render/chainarc.js), each a step higher than the last.
     */
    breach(gain = 1, link = 0) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      if (link > 0) {
        const at = t + link * 0.08, f = 900 + link * 140; // the arcs' STEP
        tone('square', f * 1.5, f, at, 0.07, 0.035 * gain);
        burst(at, 0.03, 0.04 * gain, 'highpass', 4000, 2500);
        return;
      }
      tone('square', 900, 300, t, 0.16, 0.06 * gain);
      tone('triangle', 1350, 1200, t, 0.22, 0.03 * gain);
      tone('sine', 80, 40, t, 0.2, 0.2 * gain);
      burst(t, 0.05, 0.08 * gain, 'highpass', 3500, 2000);
    },
    /** The acid sprayer: a short wet hiss over a soft falling blip, quiet, as it fires fast. */
    spray() {
      const t = ctx.currentTime;
      burst(t, 0.07, 0.05, 'bandpass', 2200, 900);
      tone('sawtooth', 520, 260, t, 0.06, 0.015);
    },
    /** The Needle gun: a fast, light, high tick, softer than the pulse blasters, as it fires sixteen a second. */
    needle() {
      const t = ctx.currentTime, f = 3200 * (1 + (Math.random() - 0.5) * 0.06);
      tone('triangle', f, f * 0.6, t, 0.035, 0.018);
      burst(t, 0.015, 0.02, 'highpass', 7500, 4000);
    },
    /** An Arc caster's bolt: a dry, crackling zap, a short burst of noise that flutters. */
    arc() {
      const t = ctx.currentTime, f = 2600 * (1 + (Math.random() - 0.5) * 0.2);
      for (let k = 0; k < 4; k++) burst(t + k * 0.011, 0.009, 0.05 * (1 - k * 0.18), 'bandpass', k % 2 ? f * 1.7 : f, f * 0.6);
      tone('sawtooth', 190, 90, t, 0.05, 0.018);
    },
    /** An arc leaping on: a quieter crackle; `gain` its falloff. */
    arcLeap(gain = 1) {
      const t = ctx.currentTime;
      if (gain < 0.02 || t - lastLeap < LEAP_GAP) return;
      lastLeap = t;
      burst(t + 0.02, 0.012, 0.025 * gain, 'bandpass', 3800, 1800);
      burst(t + 0.036, 0.012, 0.018 * gain, 'bandpass', 2400, 1200);
    },
    /** A Ricochet gun's slug leaving: a heavy, short crack, lighter than the rail driver's. */
    ricochetFire() {
      const t = ctx.currentTime;
      burst(t, 0.035, 0.13, 'highpass', 4200, 1600);
      tone('square', 330, 120, t, 0.06, 0.045);
      tone('sine', 150, 60, t, 0.14, 0.15);
    },
    /** A slug glancing off: the old falling whine; `gain` its falloff. */
    ricochet(gain = 1) {
      const t = ctx.currentTime;
      if (gain < 0.02 || t - lastBounce < BOUNCE_GAP) return;
      lastBounce = t;
      burst(t, 0.012, 0.06 * gain, 'highpass', 6000, 3000);
      const f = 2900 * (1 + (Math.random() - 0.5) * 0.2);
      tone('sine', f, 800, t + 0.008, 0.22, 0.04 * gain);
      tone('triangle', f * 1.5, 1200, t + 0.008, 0.14, 0.012 * gain);
    },
    /** A spore pod's cloud breaking open: a soft, breathy puff under a low wobble; `gain` its falloff. */
    spores(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      burst(t, 0.5, 0.1 * gain, 'lowpass', 900, 250);
      burst(t + 0.05, 0.35, 0.04 * gain, 'bandpass', 1400, 600);
      tone('triangle', 140, 90, t, 0.4, 0.05 * gain);
    },
    droneLaunch() {
      const t = ctx.currentTime;
      tone('triangle', 900, 1800, t, 0.08, 0.05);
      tone('triangle', 1400, 2400, t + 0.1, 0.08, 0.05);
    },
    /** A raided capital's bay opens to scramble: two rising wails. */
    siren() {
      const t = ctx.currentTime;
      for (let i = 0; i < 2; i++) tone('sawtooth', 420, 880, t + i * 0.55, 0.45, 0.035);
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
    /** A boss is inbound: three falling two-tone blasts of a square-wave klaxon. */
    bossAlarm() {
      const t = ctx.currentTime;
      for (let i = 0; i < 3; i++) {
        tone('square', 620, 440, t + i * 0.42, 0.18, 0.05);
        tone('square', 465, 330, t + i * 0.42 + 0.2, 0.18, 0.05);
      }
    },
    /** A boss's hull seals at its phase mark: a heavy slam, and one long low note ringing through the plate. */
    bossSeal(gain = 1) {
      if (gain < 0.02) return;
      const t = ctx.currentTime;
      burst(t, 0.18, 0.2 * gain, 'lowpass', 900, 140);
      tone('sine', 196, 196, t, 1.1, 0.12 * gain);
      tone('triangle', 392, 388, t, 0.8, 0.05 * gain);
      tone('sine', 541, 536, t, 0.5, 0.03 * gain); // off the octave, as struck plate rings
    },
    /** The gate opens: four rising sines. */
    gateChime() {
      const t = ctx.currentTime;
      [523, 659, 784, 1047].forEach((freq, i) => tone('sine', freq, freq, t + i * 0.12, 0.55, 0.07));
    },
    /** A jump trap takes you (render/jump.js TORN): the tunnel's hum bends down as it leans, then a crack, then quiet. */
    snareTear() {
      const t = ctx.currentTime;
      tone('sawtooth', 165, 49, t, TORN.crack, 0.05);
      tone('sine', 110, 33, t, TORN.crack, 0.14);
      burst(t + TORN.crack, 0.14, 0.4, 'highpass', 2600, 700);
      tone('square', 96, 38, t + TORN.crack, 0.18, 0.09);
    },
    /** The Snare's lines held on you, a taut hum for each of `lines` still whole (0: none). */
    setSnare(lines) {
      const t = ctx.currentTime;
      snareGains.forEach((gain, i) => gain.gain.setTargetAtTime(i < lines ? 0.012 : 0, t, 0.08));
    },
    /** The jump: a rushing noise sweep over a falling tone. */
    warp() {
      const t = ctx.currentTime;
      burst(t, 1.1, 0.22, 'bandpass', 300, 5200);
      tone('sine', 880, 55, t, 1.1, 0.16);
    },
    /**
     * A ship in from hyperspace: a rush falling over its arrival, `time` long, landing on a low thump as it arrives
     * (`gain` by distance); a capital ship's longer, deeper and heavier.
     */
    arrival(gain = 1, time = HYPERSPACE_TIME) {
      const t = ctx.currentTime, heavy = time / HYPERSPACE_TIME;
      burst(t, time, 0.16 * gain, 'bandpass', 4200 / heavy, 260 / Math.sqrt(heavy));
      tone('sine', 1300 / heavy, 160 / heavy, t, time, 0.05 * gain);
      tone('sine', 120 / Math.sqrt(heavy), 45 / Math.sqrt(heavy), t + time, 0.35 * Math.sqrt(heavy), 0.2 * gain);
    },
    /** Through a planet's atmosphere: a low roar swelling and dying away under the hiss of the air. */
    heatRoar() {
      const t = ctx.currentTime;
      burst(t, 2.2, 0.32, 'lowpass', 160, 700);
      burst(t + 0.15, 1.6, 0.1, 'bandpass', 2600, 800);
    },
    /** A drop collected: a short bright blip, higher for a credit chip. */
    pickup(kind) {
      const t = ctx.currentTime;
      const f = kind === 'credits' ? 1320 : 880;
      tone('triangle', f, f * 1.5, t, 0.08, 0.07);
      tone('triangle', f * 1.5, f * 2, t + 0.07, 0.08, 0.05);
    },
    /** This sector's music, from its first bar; the music already playing plays on. */
    setMusic(seed, environment) {
      if (seed === playing.seed && environment === playing.environment) return;
      Object.assign(playing, { seed, environment });
      plan = planMusic(seed, environment);
      scheduler.start();
      if (stopTicking) return;
      // A timer rather than the game loop, so a slow frame never starves the queue; while the context is
      // suspended (pause, menus) nothing is queued.
      stopTicking = every(() => {
        if (ctx.state === 'running') scheduler.tick();
      }, MUSIC_TICK);
    },
    /** 'calm', 'fight' or 'lift' (see music.js intensityFor); layers fade to it over about a bar. */
    setIntensity(next) {
      if (next === intensity) return;
      intensity = next;
      setLayers(ctx.currentTime);
    },
    close() {
      stopTicking?.();
      ctx.close().catch(NOOP);
    },
  };
}
