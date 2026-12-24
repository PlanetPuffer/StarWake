// Every sound the game makes once and lets go of (the held ones, the engine and its like, are in audio.js), each:
//   bus     which of the mix's buses it plays on (mix.js BUSES); one of `yours` that comes from someone else plays on `guns`
//   takes   how many arguments of its own it has; the place it comes from (hearing.js) follows them, none being you
//   dur     how long it lasts, or a function of its arguments
//   gap     seconds at least between two of it, or a function of its first argument
//   duck    what it turns down (mix.js DUCKS), for as long as it lasts or `hold` seconds: longer than its gap, so what
//           gives way to a run of them does not pump; or a function of its arguments, `{ kind, wait, hold }` (`wait` seconds
//           from its start) or null. One that turns others down is heard though its bus is full
//   play    `(kit, t, out, ...arguments)` on the makers of kit.js
// How loud each one is stands in sheet.js.
import { TORN } from '../render/jump.js';
import { HYPERSPACE_TIME } from '../sim/hyperspace.js';
import { playHail } from './hail.js';

const STEP = 1 / 60; // s; what comes of one shot in one step of the game is one sound, however many there were
const between = (a, b) => (x) => a + (b - a) * x;
const BIG = 20; // the radius of ship (most bosses) whose end turns the rest down
/** How long a blast lasts by its ship's radius: 2 s for a frigate's, and little more for the biggest. */
const blastTime = (size) => (size <= 6 ? 0.5 + size * 0.25 : 2 + 0.6 * Math.log2(size / 6));

export const SOUNDS = Object.freeze({
  // ---- guns and what else is fired
  /** The pulse blasters; an ally's and a drone's too. */
  blaster: { bus: 'yours', takes: 0, dur: 0.1, play(k, t, out) {
    const f = 1250 * k.about(0.04);
    k.tone('square', f, f * 0.22, t, 0.09, 0.05, out);
    k.tone('triangle', f * 2, f * 0.5, t, 0.07, 0.04, out);
    k.burst(t, 0.03, 0.04, 'highpass', 5000, 3000, out); } },
  /** An Ironclad's turret: a low, heavy thud of a charge leaving, under the pilot's own guns. */
  turretShot: { bus: 'yours', takes: 0, dur: 0.18, play(k, t, out) {
    k.tone('sine', 150, 55, t, 0.18, 0.14, out);
    k.tone('triangle', 420, 160, t, 0.1, 0.03, out);
    k.burst(t, 0.07, 0.05, 'lowpass', 1400, 400, out); } },
  /** A shotgun: a thump, the blast, and the pellets' rattle just after. */
  scatter: { bus: 'yours', takes: 0, dur: 0.16, play(k, t, out) {
    k.tone('sine', 190, 48, t, 0.16, 0.28, out);
    k.burst(t, 0.16, 0.2, 'lowpass', 3000, 300, out);
    k.burst(t + 0.03, 0.12, 0.06, 'bandpass', 2400, 1200, out); } },
  /** A crack, then a ring like struck metal (two inharmonic partials), over a recoil thud. */
  rail: { bus: 'yours', takes: 0, dur: 0.6, play(k, t, out) {
    k.burst(t, 0.05, 0.22, 'highpass', 7000, 3000, out);
    k.tone('sine', 1870, 1840, t, 0.6, 0.05, out);
    k.tone('sine', 2710, 2690, t, 0.45, 0.03, out);
    k.tone('sine', 120, 46, t, 0.3, 0.22, out); } },
  /** The enemy's guns: a falling saw, its pitch wobbled by a sine (FM) into a buzz nothing of yours makes. */
  enemyBlaster: { bus: 'guns', takes: 0, dur: 0.16, play(k, t, out) {
    const f = 560 * k.about(0.04), mod = k.ctx.createOscillator(), depth = k.ctx.createGain();
    mod.type = 'sine';
    mod.frequency.value = 73;
    depth.gain.value = 180;
    mod.connect(depth).connect(k.tone('sawtooth', f, f / 4, t, 0.16, 0.06, out).frequency);
    mod.start(t);
    mod.stop(t + 0.2); } },
  /** The acid sprayer: a short wet hiss over a soft falling blip, quiet, as it fires fast. */
  spray: { bus: 'yours', takes: 0, dur: 0.07, play(k, t, out) {
    k.burst(t, 0.07, 0.05, 'bandpass', 2200, 900, out);
    k.tone('sawtooth', 520, 260, t, 0.06, 0.015, out); } },
  /** The Needle gun: a fast, light, high tick, softer than the pulse blasters, as it fires sixteen a second. */
  needle: { bus: 'yours', takes: 0, dur: 0.035, play(k, t, out) {
    const f = 3200 * k.about(0.03);
    k.tone('triangle', f, f * 0.6, t, 0.035, 0.018, out);
    k.burst(t, 0.015, 0.02, 'highpass', 7500, 4000, out); } },
  /** An Arc caster's bolt: a dry, crackling zap, a short burst of noise that flutters. */
  arc: { bus: 'yours', takes: 0, dur: 0.05, play(k, t, out) {
    const f = 2600 * k.about(0.1);
    for (let i = 0; i < 4; i++) k.burst(t + i * 0.011, 0.009, 0.05 * (1 - i * 0.18), 'bandpass', i % 2 ? f * 1.7 : f, f * 0.6, out);
    k.tone('sawtooth', 190, 90, t, 0.05, 0.018, out); } },
  /** An arc leaping on: a quieter crackle. */
  arcLeap: { bus: 'hits', takes: 0, dur: 0.05, gap: STEP, play(k, t, out) {
    k.burst(t + 0.02, 0.012, 0.025, 'bandpass', 3800, 1800, out);
    k.burst(t + 0.036, 0.012, 0.018, 'bandpass', 2400, 1200, out); } },
  /** A Ricochet gun's slug leaving: a heavy, short crack, lighter than the rail driver's. */
  ricochetFire: { bus: 'yours', takes: 0, dur: 0.14, play(k, t, out) {
    k.burst(t, 0.035, 0.13, 'highpass', 4200, 1600, out);
    k.tone('square', 330, 120, t, 0.06, 0.045, out);
    k.tone('sine', 150, 60, t, 0.14, 0.15, out); } },
  /** A slug glancing off: the old falling whine. */
  ricochet: { bus: 'hits', takes: 0, dur: 0.23, gap: STEP, play(k, t, out) {
    k.burst(t, 0.012, 0.06, 'highpass', 6000, 3000, out);
    const f = 2900 * k.about(0.1);
    k.tone('sine', f, 800, t + 0.008, 0.22, 0.04, out);
    k.tone('triangle', f * 1.5, 1200, t + 0.008, 0.14, 0.012, out); } },
  missile: { bus: 'yours', takes: 1, dur: 0.62, play(k, t, out, count = 1) {
    const loud = Math.min(1.6, 0.8 + count * 0.08);
    k.tone('triangle', 420, 80, t, 0.07, 0.1 * loud, out);
    k.burst(t + 0.02, 0.6, 0.12 * loud, 'bandpass', 380, 2800, out); } },
  /** The lance reached full overcharge: two bright ticks. */
  overcharged: { bus: 'yours', takes: 0, dur: 0.1, play(k, t, out) {
    k.tone('square', 2400, 2400, t, 0.03, 0.05, out);
    k.tone('square', 3200, 3200, t + 0.06, 0.04, 0.05, out); } },
  beam: { bus: 'yours', takes: 0, dur: 0.7, play(k, t, out) {
    k.burst(t, 0.6, 0.2, 'highpass', 5000, 700, out);
    k.tone('sawtooth', 1400, 90, t, 0.5, 0.11, out);
    k.tone('sine', 85, 38, t, 0.7, 0.3, out); } },
  flak: { bus: 'yours', takes: 0, dur: 0.09, play(k, t, out) {
    k.tone('square', 320, 110, t, 0.09, 0.08, out);
    k.burst(t, 0.08, 0.1, 'lowpass', 2400, 700, out); } },
  mineDrop: { bus: 'yours', takes: 0, dur: 0.12, play(k, t, out) {
    k.tone('sine', 200, 70, t, 0.12, 0.14, out);
    k.burst(t, 0.04, 0.06, 'lowpass', 1500, 400, out); } },
  mineArm: { bus: 'yours', takes: 0, dur: 0.13, play(k, t, out) {
    k.tone('square', 1500, 1500, t, 0.035, 0.04, out);
    k.tone('square', 1500, 1500, t + 0.09, 0.035, 0.04, out); } },
  /** A wub: a low saw through a resonant lowpass swept by a slowing sine, over the discharge's hiss. */
  emp: { bus: 'yours', takes: 0, dur: 0.92, play(k, t, out) {
    const f = k.ctx.createBiquadFilter(), lfo = k.ctx.createOscillator(), sweep = k.ctx.createGain();
    f.type = 'lowpass';
    f.Q.value = 6;
    f.frequency.value = 500;
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(8, t);
    lfo.frequency.exponentialRampToValueAtTime(2, t + 0.9);
    sweep.gain.value = 420;
    lfo.connect(sweep).connect(f.frequency);
    lfo.start(t);
    lfo.stop(t + 0.95);
    f.connect(out);
    k.tone('sawtooth', 55, 38, t, 0.91, 0.3, f, { a: 0.01 });
    k.burst(t, 0.9, 0.14, 'bandpass', 3500, 180, out); } },

  // ---- modules and abilities
  boost: { bus: 'yours', takes: 1, dur: 0.6, play(k, t, out, on) {
    if (on) k.burst(t, 0.6, 0.12, 'bandpass', 300, 2400, out);
    else k.burst(t, 0.35, 0.05, 'bandpass', 1800, 300, out); } },
  /** Cloaking falls away into a hush; uncloaking rises back out of it. */
  cloak: { bus: 'yours', takes: 1, dur: 0.7, play(k, t, out, on) {
    if (on) {
      k.burst(t, 0.7, 0.1, 'bandpass', 2600, 200, out);
      k.tone('sine', 660, 210, t, 0.6, 0.06, out);
    } else {
      k.burst(t, 0.45, 0.1, 'bandpass', 220, 2600, out);
      k.tone('sine', 220, 660, t, 0.4, 0.06, out);
    } } },
  /** A soft hum that fades over the repair's three seconds. */
  repair: { bus: 'yours', takes: 0, dur: 3, play(k, t, out) {
    k.tone('triangle', 196, 247, t, 3, 0.06, out);
    k.tone('sine', 294, 370, t, 3, 0.04, out); } },
  overdrive: { bus: 'yours', takes: 0, dur: 0.45, play(k, t, out) {
    k.tone('sawtooth', 110, 990, t, 0.45, 0.06, out);
    k.burst(t, 0.45, 0.08, 'bandpass', 400, 4200, out); } },
  droneLaunch: { bus: 'yours', takes: 0, dur: 0.18, play(k, t, out) {
    k.tone('triangle', 900, 1800, t, 0.08, 0.05, out);
    k.tone('triangle', 1400, 2400, t + 0.1, 0.08, 0.05, out); } },
  /** Flares thrown: a hiss under three quick pops. */
  flares: { bus: 'yours', takes: 0, dur: 0.5, play(k, t, out) {
    k.burst(t, 0.5, 0.09, 'highpass', 5000, 2500, out);
    for (let i = 0; i < 3; i++) {
      k.tone('square', 700 - i * 90, 250, t + i * 0.07, 0.04, 0.05, out);
      k.burst(t + i * 0.07, 0.03, 0.08, 'bandpass', 1800, 900, out);
    } } },

  // ---- hits and blasts
  /**
   * Shields ring like glass (high inharmonic sines and a sparkle); the hull crunches. `effect` is the hit's matchup
   * (see sim/matchups.js): a strong hit rings out with a sharp bright crack on top; a weak one is a dull muffled tap. A hit on a boss's
   * `sealed` hull clanks off it: a short dull knock on plate, with none of the crunch.
   */
  hit: { bus: 'hits', takes: 2, dur: 0.18, play(k, t, out, shield, effect) {
    if (effect === 'weak') {
      if (shield) { // glass, muffled
        k.tone('sine', 2200, 2050, t, 0.08, 0.025, out);
        k.tone('triangle', 1500, 1400, t, 0.06, 0.02, out);
      } else k.tone('triangle', 70, 40, t, 0.08, 0.05, out); // a dull thud
      k.burst(t, 0.06, 0.06, 'lowpass', 600, 200, out);
      return;
    }
    if (effect === 'sealed') {
      k.tone('triangle', 310, 285, t, 0.07, 0.05, out);
      k.tone('sine', 740, 700, t, 0.05, 0.02, out);
      return;
    }
    if (shield) {
      k.tone('sine', 3100, 2950, t, 0.18, 0.05, out);
      k.tone('sine', 4650, 4400, t, 0.12, 0.03, out);
      k.burst(t, 0.06, 0.05, 'bandpass', 7000, 5000, out);
    } else {
      k.burst(t, 0.12, 0.14, 'lowpass', 1100, 250, out);
      k.burst(t, 0.09, 0.08, 'bandpass', 2200, 700, out);
      k.tone('square', 95, 45, t, 0.12, 0.05, out);
    }
    if (effect === 'strong') {
      k.tone('sawtooth', 1900, 900, t, 0.07, 0.04, out);
      k.burst(t, 0.04, 0.07, 'highpass', 4500, 3000, out);
    } } },
  /**
   * A breaching hit: a metallic punch, a falling square ping over a low thud. `link` (1 up): the breach chaining to
   * another ship, a short ping as its arc lands (see render/chainarc.js), each a step higher than the last.
   */
  breach: { bus: 'hits', takes: 1, dur: (link = 0) => (link > 0 ? link * 0.08 + 0.07 : 0.22), play(k, t, out, link = 0) {
    if (link > 0) {
      const at = t + link * 0.08, f = 900 + link * 140; // the arcs' STEP
      k.tone('square', f * 1.5, f, at, 0.07, 0.035, out);
      k.burst(at, 0.03, 0.04, 'highpass', 4000, 2500, out);
      return;
    }
    k.tone('square', 900, 300, t, 0.16, 0.06, out);
    k.tone('triangle', 1350, 1200, t, 0.22, 0.03, out);
    k.tone('sine', 80, 40, t, 0.2, 0.2, out);
    k.burst(t, 0.05, 0.08, 'highpass', 3500, 2000, out); } },
  /** A boom over a sub drop, with a crackle of debris in its tail; `size` the radius of what blew up. */
  explosion: { bus: 'blasts', takes: 1, dur: blastTime, duck: (size) => (size > BIG ? { kind: 'big', wait: 0, hold: 1.2 } : null), play(k, t, out, size) {
    const dur = blastTime(size), loud = Math.min(1, 0.4 + size / 3);
    k.burst(t, dur, 0.35 * loud, 'lowpass', 1800, 160, out);
    k.tone('sine', 90, 32, t, 0.45, 0.4 * loud, out);
    k.burst(t + 0.08, dur * 0.8, 0.07 * loud, 'highpass', 2500, 900, out); } },
  /** An ovarch's sac bursts: a wet blast, and the wall hissing away. */
  sacBurst: { bus: 'blasts', takes: 0, dur: 1.6, play(k, t, out) {
    k.tone('sine', 160, 34, t, 0.5, 0.35, out);
    k.burst(t, 1.6, 0.12, 'bandpass', 2600, 300, out); } },
  /** A spore pod's cloud breaking open: a soft, breathy puff under a low wobble. */
  spores: { bus: 'blasts', takes: 0, dur: 0.5, play(k, t, out) {
    k.burst(t, 0.5, 0.1, 'lowpass', 900, 250, out);
    k.burst(t + 0.05, 0.35, 0.04, 'bandpass', 1400, 600, out);
    k.tone('triangle', 140, 90, t, 0.4, 0.05, out); } },
  /** A boss's hull seals at its phase mark: a heavy slam, and one long low note ringing through the plate. */
  bossSeal: { bus: 'blasts', takes: 0, dur: 1.1, play(k, t, out) {
    k.burst(t, 0.18, 0.2, 'lowpass', 900, 140, out);
    k.tone('sine', 196, 196, t, 1.1, 0.12, out);
    k.tone('triangle', 392, 388, t, 0.8, 0.05, out);
    k.tone('sine', 541, 536, t, 0.5, 0.03, out); } }, // off the octave, as struck plate rings

  // ---- locks, tells and alarms
  /** Called every frame a seeker lock builds; ticks faster and higher as `progress` (0–1) rises. */
  lockTick: { bus: 'warn', takes: 1, dur: 0.03, gap: between(0.12, 0.05), play(k, t, out, progress) {
    const f = 700 + 900 * progress;
    k.tone('square', f, f, t, 0.03, 0.035, out); } },
  /** Your own lock is on. */
  lockTone: { bus: 'warn', takes: 0, dur: 0.28, play: lockTone },
  /** A sniper aims, a boss charges its beam: the same tone, with the rest turned down under it. */
  tell: { bus: 'warn', takes: 0, dur: 0.28, duck: 'warn', hold: 0.8, play: lockTone },
  /**
   * Called every frame an enemy locks or paints you: a low, harsh two-note beep, quicker and higher as its
   * `progress` (0–1) rises, so it is never taken for your own lock's tick.
   */
  lockWarn: { bus: 'warn', takes: 1, dur: 0.1, gap: between(0.3, 0.08), duck: 'warn', hold: 0.35, play(k, t, out, progress) {
    const f = 380 + 420 * progress;
    k.tone('sawtooth', f, f, t, 0.05, 0.03, out);
    k.tone('sawtooth', f * 1.5, f * 1.5, t + 0.05, 0.05, 0.025, out); } },
  /**
   * Called every frame a missile homes on you: a high falling sine chirp, quicker while one is `urgent` (in its last
   * second). Its smooth sweep is never taken for your own lock's square tick, nor for an enemy lock's low beep.
   */
  missileWarn: { bus: 'warn', takes: 1, dur: 0.08, gap: (urgent) => (urgent ? 0.09 : 0.22), duck: 'warn', hold: 0.3, play(k, t, out) {
    k.tone('sine', 2400, 1300, t, 0.08, 0.06, out); } },
  paint: { bus: 'warn', takes: 0, dur: 0.06, play(k, t, out) { k.tone('triangle', 1300, 1700, t, 0.06, 0.05, out); } },
  shieldDown: { bus: 'warn', takes: 0, dur: 0.34, duck: 'warn', play(k, t, out) {
    k.tone('square', 880, 860, t, 0.12, 0.06, out);
    k.tone('square', 440, 430, t + 0.16, 0.18, 0.06, out); } },
  /** A shell coming in for its marked ring: a whistle falling till it bursts. */
  shellWarn: { bus: 'warn', takes: 0, dur: 0.75, play(k, t, out) {
    k.tone('sine', 1700, 480, t, 0.75, 0.07, out);
    k.tone('triangle', 1712, 486, t, 0.75, 0.03, out);
    k.burst(t, 0.75, 0.05, 'bandpass', 2600, 800, out); } }, // the air it tears
  /** An ovarch's sac swelling to burst: two warning pips, and a whine rising through the `seconds` of its tell. */
  sacTell: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    for (const at of [0, 0.18]) k.tone('square', 640, 640, t + at, 0.1, 0.05, out);
    k.tone('sawtooth', 90, 520, t, seconds, 0.09, out);
    k.tone('sine', 180, 1040, t, seconds, 0.08, out);
    k.burst(t, seconds, 0.04, 'bandpass', 300, 2400, out); } },
  /** A leviathan poised to lunge: a growl rising through the `seconds` of its tell, the strike at its top. */
  lungeTell: { bus: 'warn', takes: 1, dur: (seconds) => seconds * 1.07, duck: 'warn', play(k, t, out, seconds) {
    const step = seconds / 6;
    for (let i = 0; i < 6; i++) { // each tone dies away, so it climbs in steps, louder each time
      const f = 110 * 1.4 ** i, loud = 0.04 + 0.012 * i;
      k.tone('sawtooth', f, f * 1.4, t + i * step, step * 1.4, loud, out);
      k.tone('sine', f * 2, f * 2.8, t + i * step, step * 1.4, loud, out);
    } } },
  /** A raided capital's bay opens to scramble: two rising wails. */
  siren: { bus: 'warn', takes: 0, dur: 1, duck: 'warn', play(k, t, out) {
    for (let i = 0; i < 2; i++) k.tone('sawtooth', 420, 880, t + i * 0.55, 0.45, 0.035, out); } },
  /** A boss is inbound: three falling two-tone blasts of a square-wave klaxon. */
  bossAlarm: { bus: 'warn', takes: 0, dur: 1.22, duck: 'alarm', play(k, t, out) {
    for (let i = 0; i < 3; i++) {
      k.tone('square', 620, 440, t + i * 0.42, 0.18, 0.05, out);
      k.tone('square', 465, 330, t + i * 0.42 + 0.2, 0.18, 0.05, out);
    } } },
  /** A rival's hail, by its `side`. */
  hail: { bus: 'warn', takes: 1, dur: (side) => (side === 'hegemony' ? 0.5 : 0.63), duck: 'hail', play: playHail },
  /** The gate opens: four rising sines. */
  gateChime: { bus: 'warn', takes: 0, dur: 0.91, play(k, t, out) {
    [523, 659, 784, 1047].forEach((f, i) => k.tone('sine', f, f, t + i * 0.12, 0.55, 0.07, out)); } },

  // ---- ships coming and going
  /** A wave arrives: a low sawtooth swell, a fifth over the root, through a closing filter. */
  waveHorn: { bus: 'ships', takes: 0, dur: 1.35, play(k, t, out) {
    const f = k.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(240, t + 1.3);
    f.connect(out);
    for (const hz of [73.4, 110]) k.tone('sawtooth', hz, hz, t, 1.35, 0.14, f, { a: 0.35 }); } },
  /**
   * A ship in from hyperspace: a rush falling over its arrival, `time` long, landing on a low thump as it arrives; a
   * capital ship's longer, deeper and heavier. `big` (a boss or a capital): the rest gives way as it lands.
   */
  arrival: { bus: 'ships', takes: 2, dur: (time = HYPERSPACE_TIME) => time + 0.35 * Math.sqrt(time / HYPERSPACE_TIME),
    duck: (time = HYPERSPACE_TIME, big = false) => (big ? { kind: 'big', wait: time * 0.6, hold: 1.4 } : null),
    play(k, t, out, time = HYPERSPACE_TIME) {
      const heavy = time / HYPERSPACE_TIME;
      k.burst(t, time, 0.16, 'bandpass', 4200 / heavy, 260 / Math.sqrt(heavy), out);
      k.tone('sine', 1300 / heavy, 160 / heavy, t, time, 0.05, out);
      k.tone('sine', 120 / Math.sqrt(heavy), 45 / Math.sqrt(heavy), t + time, 0.35 * Math.sqrt(heavy), 0.2, out); } },
  /** The jump: a rushing noise sweep over a falling tone. */
  warp: { bus: 'ships', takes: 0, dur: 1.1, play(k, t, out) {
    k.burst(t, 1.1, 0.22, 'bandpass', 300, 5200, out);
    k.tone('sine', 880, 55, t, 1.1, 0.16, out); } },
  /** A jump trap takes you (render/jump.js TORN): the tunnel's hum bends down as it leans, then a crack, then quiet. */
  snareTear: { bus: 'ships', takes: 0, dur: TORN.crack + 0.2, play(k, t, out) {
    k.tone('sawtooth', 165, 49, t, TORN.crack, 0.05, out);
    k.tone('sine', 110, 33, t, TORN.crack, 0.14, out);
    k.burst(t + TORN.crack, 0.14, 0.4, 'highpass', 2600, 700, out);
    k.tone('square', 96, 38, t + TORN.crack, 0.18, 0.09, out); } },
  /** Through a planet's atmosphere: a low roar swelling and dying away under the hiss of the air. */
  heatRoar: { bus: 'ships', takes: 0, dur: 2.2, play(k, t, out) {
    k.burst(t, 2.2, 0.32, 'lowpass', 160, 700, out);
    k.burst(t + 0.15, 1.6, 0.1, 'bandpass', 2600, 800, out); } },

  // ---- what you gain
  /** A drop collected, or something bought: a short bright blip, higher for a credit chip. */
  pickup: { bus: 'dock', takes: 1, dur: 0.15, play(k, t, out, kind) {
    const f = kind === 'credits' ? 1320 : 880;
    k.tone('triangle', f, f * 1.5, t, 0.08, 0.07, out);
    k.tone('triangle', f * 1.5, f * 2, t + 0.07, 0.08, 0.05, out); } },
});

function lockTone(k, t, out) {
  k.tone('sine', 1760, 1760, t, 0.28, 0.08, out);
  k.tone('sine', 2637, 2637, t, 0.28, 0.035, out);
}
