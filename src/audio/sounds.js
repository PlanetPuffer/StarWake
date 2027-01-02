// Every sound the game makes once and lets go of (the held ones, the engine and its like, are in audio.js): those of the files
// imported here, each of which says at its top what its own are of (no list of them here: every new one clashed in it), and the
// rest. Each:
//   bus     which of the mix's buses it plays on (mix.js BUSES); one of `yours` that comes from someone else plays on `guns`
//   takes   how many arguments of its own it has; the place it comes from (hearing.js) follows them, none being you
//   dur     how long it lasts, or a function of its arguments
//   gap     seconds at least between two of it, or a function of its first argument
//   duck    what it turns down (mix.js DUCKS), for as long as it lasts or `hold` seconds: longer than its gap, so what
//           gives way to a run of them does not pump; or a function of its arguments, `{ kind, wait, hold }` (`wait` seconds
//           from its start; what it cuts, round `at` Hz) or null. One that turns others down is heard though its bus is full
//   sure    heard though its bus is full, in place of the quietest there; or a function of its first argument
//   play    `(kit, t, out, ...arguments)` on the makers of kit.js
// How loud each one is stands in sheet.js.
import { TORN } from '../render/jumpbeats.js';
import { AIRFIELD_SOUNDS } from './airfield.js';
import { ARRIVAL_SOUNDS } from './arrivals.js';
import { LOCKS, lockOf } from './baked/users.js';
import { BLOOM_ARMY_SOUNDS } from './bloomarmy.js';
import { BLOOM_FLYER_SOUNDS } from './bloomflyers.js';
import { BULWARK_SOUNDS } from './bulwark.js';
import { COMMUNION_SOUNDS } from './communion.js';
import { CRESCENT_SOUNDS } from './crescent.js';
import { DESTROYER_SOUNDS } from './destroyer.js';
import { DEVILFISH_SOUNDS } from './devilfish.js';
import { DIGGER_SOUNDS } from './digger.js';
import { DIVER_SOUNDS } from './diver.js';
import { DOCK_SOUNDS } from './dock.js';
import { FIGHT_SOUNDS, swallow } from './fight.js';
import { GATE_SOUNDS } from './gate.js';
import { GHOST_SOUNDS } from './ghost.js';
import { GROUNDWAR_SOUNDS } from './groundwar.js';
import { playHail } from './hail.js';
import { ORGAN_SOUNDS } from './organ.js';
import { ROGUE_GUN_SOUNDS } from './rogueguns.js';
import { SATELLITE_SOUNDS } from './satellitesounds.js';
import { SILENT_SOUNDS } from './silent.js';
import { SKYGUARD_SOUNDS } from './skyguard.js';
import { STORM_SOUNDS } from './storm.js';
import { SWARM_SOUNDS } from './swarm.js';
import { TAKEOFF_SOUNDS } from './takeoff.js';
import { TOWN_SOUNDS } from './town.js';
import { WALKER_SOUNDS } from './walker.js';
import { WARDEN_SOUNDS } from './warden.js';
import { POWER_SOUNDS, WEAPON_SOUNDS } from './weapons.js';

const STEP = 1 / 60; // s; what comes of one shot in one step of the game is one sound, however many there were
const between = (a, b) => (x) => a + (b - a) * x;

/** Each arrangement's gulp: when each swallow comes, how high it starts (Hz) and how long it lasts. */
const GULPS = Object.freeze({
  single: { at: [0], from: 230, long: 0.3 }, fan: { at: [0, 0.06, 0.12, 0.18, 0.24], from: 300, long: 0.14 },
  string: { at: [0, 0.22, 0.44, 0.66, 0.88, 1.1], from: 210, long: 0.26 }, ring: { at: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35], from: 360, long: 0.12 },
  curtain: { at: [0, 0.16], from: 150, long: 0.7 },
});

export const SOUNDS = Object.freeze({
  // ---- what else is fired
  /** An arc leaping on: a soft little zap, tuned. */
  arcLeap: { bus: 'hits', takes: 0, dur: 0.05, gap: STEP, play(k, t, out) {
    k.tone('sine', 1760, 440, t + 0.02, 0.03, 0.02, out, { a: 0.003 }); } },
  /** A slug glancing off: the old falling whine. */
  ricochet: { bus: 'hits', takes: 0, dur: 0.23, gap: STEP, play(k, t, out) {
    k.burst(t, 0.012, 0.06, 'highpass', 6000, 3000, out);
    const f = 2900 * k.about(0.1);
    k.tone('sine', f, 800, t + 0.008, 0.22, 0.04, out);
    k.tone('triangle', f * 1.5, 1200, t + 0.008, 0.14, 0.012, out); } },
  /** The lance reached full overcharge: two bright ticks. */
  overcharged: { bus: 'yours', takes: 0, dur: 0.1, play(k, t, out) {
    k.tone('square', 2400, 2400, t, 0.03, 0.05, out);
    k.tone('square', 3200, 3200, t + 0.06, 0.04, 0.05, out); } },

  /** Something just off your hull as you pass it: air torn past, swelling and gone, on the side it went by. */
  closeCall: { bus: 'yours', takes: 0, dur: 0.42, play(k, t, out) {
    k.burst(t, 0.42, 0.16, 'bandpass', 420, 2600, out, { a: 0.11, q: 1.4, slide: 0.16 });
    k.burst(t + 0.08, 0.3, 0.1, 'lowpass', 1400, 180, out, { a: 0.04, deep: true }); } },

  // ---- modules and abilities
  boost: { bus: 'yours', takes: 1, dur: 0.6, play(k, t, out, on) {
    if (on) k.burst(t, 0.6, 0.12, 'bandpass', 300, 2400, out);
    else k.burst(t, 0.35, 0.05, 'bandpass', 1800, 300, out); } },

  // ---- hits and blasts
  /**
   * A breaching hit: a metallic punch, a falling square ping over a low thud. `link` (1 up): the breach chaining to
   * another ship, a short ping as its arc lands (see render/chainarc.js), each a step higher than the last. The links are asked for all at once, in the thick of the hits, so they are `sure`.
   */
  breach: { bus: 'hits', takes: 1, sure: (link) => link > 0, dur: (link = 0) => (link > 0 ? link * 0.08 + 0.07 : 0.22), play(k, t, out, link = 0) {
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
  /** An ovarch's sac bursts: a wet blast, and the wall hissing away. */
  sacBurst: { bus: 'blasts', takes: 0, dur: 1.6, play(k, t, out) {
    k.tone('sine', 160, 34, t, 0.5, 0.35, out);
    k.burst(t, 1.6, 0.12, 'bandpass', 2600, 300, out); } },
  /** The Ovarch spitting an arrangement, a gulp for each shape (`name`, sim/volleys.js): one, a quick five, a long rolling six, a round eight, or a long swallow for the curtain. */
  acidGulp: { bus: 'blasts', takes: 1, dur: (name) => GULPS[name].at.at(-1) + GULPS[name].long, play(k, t, out, name) {
    const { at, from, long } = GULPS[name];
    at.forEach((when, i) => swallow(k, t + when, out, from * (1 + 0.04 * (i % 3)), long));
  } },
  /** Its jets: a long hiss, three times over. */
  acidJets: { bus: 'blasts', takes: 0, dur: 2.3, play(k, t, out) {
    for (const at of [0.5, 0.9, 1.3]) {
      k.burst(t + at, 0.6, 0.1, 'highpass', 5200, 2600, out);
      k.burst(t + at + 0.5, 0.45, 0.06, 'bandpass', 3000, 900, out);
    }
    k.tone('sawtooth', 70, 140, t, 0.5, 0.06, out);
  } },
  /** The Maelstrom's arms swinging: heavy gears, tooth by tooth, under a groan of hinges. */
  armsGear: { bus: 'ships', takes: 0, dur: 1, play(k, t, out) {
    for (let i = 0; i < 9; i++) k.burst(t + i * 0.1, 0.05, 0.11, 'bandpass', 620 - i * 14, 260, out, { q: 2 });
    k.tone('sawtooth', 58, 44, t, 1, 0.08, out, { a: 0.2 }); } },
  /** Its orbs drawn into the ball: a rush run backwards, swelling for `seconds` and ending in silence. */
  orbsDrawn: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.16, 'bandpass', 240, 3200, out, { a: seconds * 0.94 });
    k.tone('sine', 70, 420, t, seconds, 0.1, out, { a: seconds * 0.94 }); } },
  /** Its beams' lines laid, one low tone; and a ragged crackle for each of the `wild` ones. */
  beamLines: { bus: 'warn', takes: 1, dur: 1.4, play(k, t, out, wild) {
    k.tone('sawtooth', 98, 98, t, 1.4, 0.12, out, { a: 0.08 });
    k.tone('sine', 147, 147, t, 1.4, 0.08, out, { a: 0.08 });
    for (let i = 0; i < wild; i++) k.burst(t + 0.06 + ((i * 0.37) % 1.2), 0.07, 0.07, 'highpass', 3600, 1400, out); } },
  /** The beams: a flat heavy hum, no rise and no fall. */
  beamsHum: { bus: 'blasts', takes: 0, dur: 0.8, play(k, t, out) {
    k.tone('sawtooth', 62, 62, t, 0.8, 0.2, out, { a: 0.02 });
    k.tone('square', 93, 93, t, 0.8, 0.09, out, { a: 0.02 });
    k.burst(t, 0.8, 0.09, 'lowpass', 1100, 1100, out, { a: 0.02 }); } },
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
  /**
   * Called every frame an enemy locks or paints you: a low, harsh two-note beep, quicker and higher as its
   * `progress` (0–1) rises, so it is never taken for your own lock's tick.
   */
  lockWarn: { bus: 'warn', takes: 1, dur: 0.1, gap: between(0.3, 0.08), duck: (progress) => ({ kind: 'lock', wait: 0, hold: 0.35, at: LOCKS[lockOf(progress)].at }), play(k, t, out, progress) {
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
  shieldDown: { bus: 'warn', takes: 0, dur: 0.34, duck: 'bared', play(k, t, out) {
    k.tone('square', 880, 860, t, 0.12, 0.06, out);
    k.tone('square', 440, 430, t + 0.16, 0.18, 0.06, out); } },
  /** Your hull falls under a quarter (lowhull.js): three even calls on one low note, where your shield going down is two that fall. */
  lowHull: { bus: 'warn', takes: 0, dur: 0.68, duck: 'warn', play(k, t, out) {
    for (const [at, long] of [[0, 0.11], [0.2, 0.11], [0.4, 0.27]]) k.tone('triangle', 311, 305, t + at, long, 0.09, out); } },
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
  /** A great living thing gathering itself: a growl rising through `seconds`, what it does at its top. */
  groan: { bus: 'warn', takes: 1, dur: (seconds) => seconds * 1.07, duck: 'warn', play(k, t, out, seconds) {
    const step = seconds / 6;
    for (let i = 0; i < 6; i++) { // each tone dies away, so it climbs in steps, louder each time
      const f = 110 * 1.4 ** i, loud = 0.04 + 0.012 * i;
      k.tone('sawtooth', f, f * 1.4, t + i * step, step * 1.4, loud, out);
      k.tone('sine', f * 2, f * 2.8, t + i * step, step * 1.4, loud, out);
    } } },
  /** A raided capital's bay opens to scramble: two rising wails. */
  siren: { bus: 'warn', takes: 0, dur: 1, duck: 'warn', play(k, t, out) {
    for (let i = 0; i < 2; i++) k.tone('sawtooth', 420, 880, t + i * 0.55, 0.45, 0.035, out); } },
  /** A rival's hail, by its `side`. */
  hail: { bus: 'warn', takes: 1, dur: (side) => (side === 'hegemony' ? 0.5 : 0.63), duck: 'hail', message: true, play: playHail },
  /** A recording out of a satellite begins: one soft low note, swelling and dying away. */
  recording: { bus: 'warn', takes: 0, dur: 1.2, message: true, play(k, t, out) {
    k.tone('sine', 294, 294, t, 1.2, 0.07, out, { a: 0.25 });
    k.tone('sine', 588, 588, t, 0.8, 0.012, out, { a: 0.2 }); } },
  /** The gate opens: four rising sines. */
  gateChime: { bus: 'warn', takes: 0, dur: 0.91, play(k, t, out) {
    [523, 659, 784, 1047].forEach((f, i) => k.tone('sine', f, f, t + i * 0.12, 0.55, 0.07, out)); } },

  // ---- ships coming and going
  /** A dropship glides down to land: a low sawtooth swell, a fifth over the root, through a closing filter. */
  dropship: { bus: 'ships', takes: 0, dur: 1.35, play(k, t, out) {
    const f = k.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(240, t + 1.3);
    f.connect(out);
    for (const hz of [73.4, 110]) k.tone('sawtooth', hz, hz, t, 1.35, 0.14, f, { a: 0.35 }); } },
  /** A dropship's shield fails, shot through or let go as it opens: a sheet of it tears away, and its hum runs down. */
  shieldTears: { bus: 'ships', takes: 0, dur: 1.1, play(k, t, out) {
    k.burst(t, 0.45, 0.34, 'bandpass', 3800, 700, out, { q: 0.7 });
    k.burst(t + 0.1, 0.8, 0.12, 'highpass', 5200, 2400, out);
    k.buzz('sine', 520, 130, 1.41, 1.2, t + 0.04, 1, 0.09, out, { a: 0.03 }); } },
  /** A stalker crouches before your wall: its legs groan down, then its jets light and whine up through the `seconds` till it leaps. */
  jetsTell: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.tone('sawtooth', 96, 52, t, 0.7, 0.12, out, { a: 0.05 });
    k.burst(t + 0.4, seconds - 0.4, 0.16, 'bandpass', 240, 1500, out);
    k.tone('triangle', 220, 660, t + 0.4, seconds - 0.4, 0.1, out, { a: 0.5 }); } },
  /** It goes: a hard kick of its jets, and their roar over the wall. */
  jetLeap: { bus: 'ships', takes: 0, dur: 2.6, play(k, t, out) {
    k.tone('thump', 90, 34, t, 0.4, 0.3, out, { slide: 0.2 });
    k.burst(t, 2.6, 0.24, 'bandpass', 1300, 260, out); } },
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

  // ---- the Ironmaw
  /** A launcher feeds a blade into its mouth: the rack ratchets, then the blade shrieks up to speed. */
  bladeShriek: { bus: 'warn', takes: 0, dur: 0.85, play(k, t, out) {
    for (let i = 0; i < 3; i++) k.burst(t + i * 0.07, 0.03, 0.07, 'bandpass', 1500, 900, out);
    k.tone('sawtooth', 220, 1900, t + 0.2, 0.62, 0.035, out, { a: 0.3 });
    k.tone('sine', 440, 3800, t + 0.2, 0.62, 0.02, out, { a: 0.3 }); } },
  /** A blade leaves its rail: a flat iron clack. */
  bladeClack: { bus: 'ships', takes: 0, dur: 0.16, gap: STEP, play(k, t, out) {
    k.burst(t, 0.035, 0.22, 'bandpass', 1900, 800, out);
    k.tone('square', 310, 190, t, 0.09, 0.07, out);
    k.tone('triangle', 920, 860, t, 0.16, 0.035, out); } },
  /** The Ironmaw's bow parts: its rams whine, its halves bang to their stops, and air is drawn in, deep. */
  bowDraw: { bus: 'warn', takes: 0, dur: 2.6, play(k, t, out) {
    k.tone('sawtooth', 70, 120, t, 0.8, 0.05, out, { a: 0.1 });
    k.burst(t + 0.75, 0.12, 0.18, 'lowpass', 700, 120, out);
    k.burst(t + 0.2, 2.4, 0.14, 'bandpass', 180, 900, out, { a: 1.4 });
    k.tone('sine', 38, 62, t + 0.2, 2.4, 0.16, out, { a: 1.2 }); } },
  /** Its furnace roars up through the `seconds` before it spits, and cracks wet as it does. */
  furnaceRoar: { bus: 'warn', takes: 1, dur: (seconds) => seconds + 0.3, duck: 'warn', play(k, t, out, seconds) {
    k.burst(t, seconds, 0.2, 'lowpass', 150, 1100, out, { a: seconds * 0.8 });
    k.tone('sawtooth', 55, 165, t, seconds, 0.07, out, { a: seconds * 0.7 });
    k.burst(t + seconds, 0.3, 0.3, 'bandpass', 900, 160, out);
    k.tone('sine', 140, 45, t + seconds, 0.28, 0.2, out); } },

  // ---- the Prism
  /** Its Splinter's facets flash, before a volley: four ticks of glass, closing up. */
  facets: { bus: 'warn', takes: 0, dur: 0.34, play(k, t, out) {
    [0, 0.12, 0.21, 0.28].forEach((at, i) => k.tone('triangle', 2300 + 260 * i, 2300 + 260 * i, t + at, 0.05, 0.05, out)); } },
  /** The volley leaves: a handful of crystal thrown. */
  crystals: { bus: 'blasts', takes: 0, dur: 0.3, play(k, t, out) {
    k.burst(t, 0.12, 0.12, 'highpass', 5200, 3000, out);
    for (const [i, f] of [1870, 2490, 3150].entries()) k.tone('sine', f, f * 0.94, t + i * 0.02, 0.26, 0.022, out); } },
  /** A lance's line is laid: a glass note held for the `seconds` till it comes; the locked ship's (`thick`) an octave down. */
  glassNote: { bus: 'warn', takes: 2, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds, thick) {
    const f = thick ? 330 : 660;
    for (const [part, loud] of [[1, 0.07], [2.01, 0.03], [3.98, 0.012]]) k.tone('sine', f * part, f * part, t, seconds, loud, out, { a: seconds * 0.6 });
    if (thick) k.tone('triangle', f / 2, f / 2, t, seconds, 0.08, out, { a: seconds * 0.6 }); } },
  /** The lance itself: the note breaks, over a blow; the `thick` one and the boosted heavier. */
  glassShot: { bus: 'blasts', takes: 1, dur: (thick) => (thick ? 0.8 : 0.4), play(k, t, out, thick) {
    const f = thick ? 330 : 660, long = thick ? 0.8 : 0.4;
    k.tone('sine', f * 4, f, t, long, 0.09, out);
    k.burst(t, long * 0.6, thick ? 0.2 : 0.1, 'bandpass', f * 6, f, out);
    k.tone('sine', thick ? 120 : 200, 45, t, long * 0.8, thick ? 0.3 : 0.14, out); } },
  /** The Guard glows with the shot it will send on: two glass notes climbing through its `seconds`. */
  boostTell: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    const half = seconds / 2;
    for (const [i, f] of [494, 740].entries()) {
      k.tone('sine', f, f * 1.06, t + i * half, half, 0.1, out, { a: 0.05 });
      k.tone('triangle', f * 2, f * 2.12, t + i * half, half, 0.035, out, { a: 0.05 });
      k.tone('sawtooth', f / 2, (f / 2) * 1.06, t + i * half, half, 0.03, out, { a: half * 0.5 });
    } } },
  /** …and broken off: a sour crack. */
  boostBroken: { bus: 'blasts', takes: 0, dur: 0.6, play(k, t, out) {
    k.burst(t, 0.1, 0.22, 'highpass', 2600, 1500, out);
    k.tone('triangle', 740, 520, t, 0.55, 0.08, out);
    k.tone('triangle', 784, 500, t, 0.6, 0.07, out); } },
  /** Its three ships fly together to lock: one tone rising through the `seconds` it takes. */
  lockingUp: { bus: 'ships', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.tone('sine', 82, 330, t, seconds, 0.09, out, { a: 0.5 });
    k.tone('triangle', 123, 494, t, seconds, 0.04, out, { a: 0.5 }); } },

  // ---- what you gain
  /** A drop collected: a short bright blip, higher for a credit chip. */
  pickup: { bus: 'dock', takes: 1, dur: 0.15, play(k, t, out, kind) {
    const f = kind === 'credits' ? 1320 : 880;
    k.tone('triangle', f, f * 1.5, t, 0.08, 0.07, out);
    k.tone('triangle', f * 1.5, f * 2, t + 0.07, 0.08, 0.05, out); } },
  // The other files' lists, in alphabetical order, as the imports are (tests/soundlists.test.js): two branches that each add one seldom meet.
  ...AIRFIELD_SOUNDS,
  ...ARRIVAL_SOUNDS,
  ...BLOOM_ARMY_SOUNDS,
  ...BLOOM_FLYER_SOUNDS,
  ...BULWARK_SOUNDS,
  ...COMMUNION_SOUNDS,
  ...CRESCENT_SOUNDS,
  ...DESTROYER_SOUNDS,
  ...DEVILFISH_SOUNDS,
  ...DIGGER_SOUNDS,
  ...DIVER_SOUNDS,
  ...DOCK_SOUNDS,
  ...FIGHT_SOUNDS,
  ...GATE_SOUNDS,
  ...GHOST_SOUNDS,
  ...GROUNDWAR_SOUNDS,
  ...ORGAN_SOUNDS,
  ...POWER_SOUNDS,
  ...ROGUE_GUN_SOUNDS,
  ...SATELLITE_SOUNDS,
  ...SILENT_SOUNDS,
  ...SKYGUARD_SOUNDS,
  ...STORM_SOUNDS,
  ...SWARM_SOUNDS,
  ...TAKEOFF_SOUNDS,
  ...TOWN_SOUNDS,
  ...WALKER_SOUNDS,
  ...WARDEN_SOUNDS,
  ...WEAPON_SOUNDS,
});

function lockTone(k, t, out) {
  k.tone('sine', 1760, 1760, t, 0.28, 0.08, out);
  k.tone('sine', 2637, 2637, t, 0.28, 0.035, out);
}
