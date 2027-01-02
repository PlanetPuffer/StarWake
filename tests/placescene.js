// The whole game's music off line: the real audio.js, conductor of the players, driven by a list of what happens, its recorded music heard as samples (offlineaudio.js). The band, and every other
// sound made from oscillators, is silent here. Used by tests/places.test.js with sounds made for hearing, and by tests/tools/placerecord.mjs with the real ones.
import { createAudio } from '../src/audio/audio.js';
import { SECTOR } from '../src/audio/score.js';
import { CALM, FIGHTS, PLACES } from '../src/audio/turns.js';
import { mergeVolume } from '../src/audio/volume.js';
import { createOffline } from './offlineaudio.js';

/** The letter that stands for -90 dB in tests/placeloud.json, each after it for one more. */
export const SILENT = 35;

/** An offline context with the rest of what mix.js and kit.js ask for: what shapes lets all through, and what sounds by itself is silent. */
function contextOf(rate) {
  const ctx = createOffline(rate), { createGain, createBufferSource } = ctx;
  const whole = (p) => Object.assign(p, {
    setTargetAtTime(v, t, over) { p.linearRampToValueAtTime(p.at(t), t); p.linearRampToValueAtTime(v, t + 3 * over); },
    setValueAtTime(v, t) { p.linearRampToValueAtTime(p.at(t), t); p.linearRampToValueAtTime(v, t + 1e-4); },
    exponentialRampToValueAtTime(v, t) { p.linearRampToValueAtTime(v, t); },
  });
  const spare = () => whole(createGain().gain);
  /** A node may lead to several. */
  const many = (n) => {
    const { connect, disconnect } = n, others = new Set();
    n.connect = (to) => { if (!to?.inputs) return to; if (!n.to) return connect(to); to.inputs.add(n); others.add(to); return to; };
    n.disconnect = (one) => {
      for (const to of one ? [one] : others) if (others.delete(to)) to.inputs.delete(n);
      if (!one || one === n.to) disconnect();
    };
    return n;
  };
  const gain = () => { const n = many(createGain()); whole(n.gain); return n; };
  const shape = () => Object.assign(gain(), { frequency: spare(), detune: spare(), Q: spare(), threshold: spare(), knee: spare(), ratio: spare(), attack: spare(), release: spare() });
  const mute = () => ({ connect: (to) => to, disconnect() {}, start() {}, stop() {}, setPeriodicWave() {}, frequency: spare(), detune: spare(), delayTime: spare(), pan: spare(), inputs: new Set() });
  return Object.assign(ctx, {
    state: 'running', resume: async () => {}, suspend: async () => {}, close: async () => {},
    createGain: gain, createBiquadFilter: shape, createDynamicsCompressor: shape, createWaveShaper: shape,
    createOscillator: mute, createDelay: mute, createChannelMerger: mute, createStereoPanner: mute, createPeriodicWave: () => ({}),
    createBufferSource: () => {
      const n = createBufferSource(), { start, stop } = n, made = (fn) => (...a) => { if (n.buffer?.name !== 'noise') fn(...a); };
      return Object.assign(n, { playbackRate: spare(), start: made(start), stop: made(stop) });
    },
    createBuffer: (n, length) => { const channels = Array.from({ length: n }, () => new Float32Array(length)); return { name: 'noise', sampleRate: rate, channels, getChannelData: (c) => channels[c], copyToChannel() {} }; },
  });
}

/**
 * Plays `seconds` of the game: `script`, what happens, `[t, (audio) => …]` by time. `packs`, by the names of turns.js; one that is not there never comes, and `late`, by name, is when one does.
 * `wait`: the seconds a sound takes to unpack. `each(t, { ctx, audio })` is asked at every step of `step` s.
 * Gives both ears, and `said`: `[t, what is heard]` whenever that changes.
 */
export async function playGame({ packs, late = {}, sounds, rate, seconds, script, step = 0.025, wait = 0.05, each = null, seed = 1 }) {
  const ctx = contextOf(rate), ticks = new Set(), due = [], waiting = [], broken = new Set();
  const every = (fn) => { ticks.add(fn); return () => ticks.delete(fn); };
  const later = (fn, ms) => { const one = { at: ctx.currentTime + ms / 1000, fn }; due.push(one); return () => { const i = due.indexOf(one); if (i >= 0) due.splice(i, 1); }; };
  const unpack = (bytes) => new Promise((ok, no) => { waiting.push({ at: ctx.currentTime + wait, done: () => { const s = sounds(bytes); if (s) ok(s); else no(); } }); });
  const names = new Map([...CALM, ...FIGHTS, ...Object.entries(PLACES).map(([name, { file }]) => ({ name: name === 'map' ? 'jump' : name, file }))].map(({ name, file }) => [file, name]));
  const here = ({ file }) => { const name = names.get(file); return !broken.has(file) && ctx.currentTime >= (late[name] ?? 0) ? packs[name] ?? null : null; };
  const shelf = { of: () => null, want() {}, get: () => null };
  const audio = createAudio(function Ctx() { return ctx; }, {
    volume: mergeVolume({ music: 1, effects: 0, off: false }), every, later, shelf, unpack,
    packs: { fetch() {}, turn() {}, fights() {}, of: here, coming: (piece) => !here(piece) && late[names.get(piece.file)] > ctx.currentTime, drop: ({ file }) => broken.add(file) },
  });
  const [left, right] = [0, 1].map(() => new Float32Array(Math.ceil(seconds * rate))), said = [], todo = [...script];
  audio.setMusic(seed, 'belt');
  let t = 0;
  while (t < seconds) {
    while (todo.length && todo[0][0] <= t + 1e-9) todo.shift()[1](audio);
    for (const list of [due, waiting]) for (const one of list.filter((x) => x.at <= t)) { list.splice(list.indexOf(one), 1); (one.fn ?? one.done)(); }
    await null; await null; await null;
    for (const tick of [...ticks]) tick();
    const heard = audio.music();
    if (heard !== said.at(-1)?.[1]) said.push([t, heard]);
    each?.(t, { ctx, audio });
    t += typeof step === 'number' ? step : step(t);
    ctx.playTo(t, left, right);
  }
  return { left, right, rate, ctx, audio, said, ticking: ticks.size };
}

const quiet = { scene: 'sector', stage: SECTOR.calm }, wave = { scene: 'sector', stage: SECTOR.first }, boss = { scene: 'iron', stage: 1, theirs: 'hegemony' };
const fly = (scene = quiet) => [0, (audio) => { audio.setScene(scene); audio.resume(); }], place = (t, name) => [t, (audio) => audio.setPlace(name)];
/** A jump at `t` that is over in `long` s, into `scene`. */
const jump = (t, long, scene, seed = 2) => [[t, (audio) => { audio.setPlace('jump'); audio.setMusic(seed, 'belt'); }], [t + long, (audio) => { audio.setPlace(null); audio.setScene(scene); }]];
const fall = (t) => [t, (audio) => { audio.setScene(null); audio.setPlace('over'); }];
const summary = (t) => [t, (audio) => audio.finish()], dock = (t) => [t, (audio) => audio.setPlace(null)];

/** Every pair of places that the game goes between, of those round the fights: `script(t)` has it come at `t`, which is `at` s or a little after; `seconds`, how long it is heard from there. */
export const JOINS = {
  'calm flight by itself': { at: 30, seconds: 14, script: () => [fly()] },
  'calm to map': { at: 30, seconds: 14, script: (t) => [fly(), place(t, 'map')] },
  'map to calm': { at: 30, seconds: 14, script: (t) => [fly(), place(t - 8, 'map'), place(t, null)] },
  'map to jump': { at: 30, seconds: 9, script: (t) => [fly(), place(t - 8, 'map'), place(t, 'jump')] },
  'calm to jump': { at: 30, seconds: 9, script: (t) => [fly(), place(t, 'jump')] },
  'a fight to jump': { at: 30, seconds: 9, script: (t) => [fly(wave), place(t, 'jump')] },
  'a fight to map': { at: 30, seconds: 14, script: (t) => [fly(wave), place(t, 'map')] },
  'jump to calm': { at: 30, seconds: 16, script: (t) => [fly(), ...jump(t - 9, 9, quiet)] },
  'jump to calm, boosted': { at: 30, seconds: 16, script: (t) => [fly(), place(t - 8, 'map'), ...jump(t, 0.8, quiet)] },
  'jump to calm, of two seconds': { at: 30, seconds: 16, script: (t) => [fly(), ...jump(t, 2, quiet)] },
  'jump to a fight': { at: 30, seconds: 14, script: (t) => [fly(), ...jump(t - 9, 9, wave)] },
  'jump to a fight, boosted': { at: 30, seconds: 14, script: (t) => [fly(), ...jump(t, 0.8, wave)] },
  'jump to a boss': { at: 30, seconds: 2.5, script: (t) => [fly(), ...jump(t - 9, 9, boss)] },
  'calm to run over': { at: 30, seconds: 20, script: (t) => [fly(), fall(t), summary(t + 2.5)], fall: 12 },
  'a fight to run over': { at: 30, seconds: 20, script: (t) => [fly(wave), fall(t), summary(t + 2.5)], fall: 20 },
  'map to run over': { at: 30, seconds: 20, script: (t) => [fly(), place(t - 8, 'map'), fall(t), summary(t)], fall: 12 },
  'jump to run over': { at: 30, seconds: 20, script: (t) => [fly(), place(t - 6, 'jump'), fall(t), summary(t)], fall: 20 },
  'run over to the dock': { at: 40, seconds: 5, script: (t) => [fly(), fall(t - 16), summary(t - 13.5), dock(t)], fall: 99 },
  'calm to run won': { at: 30, seconds: 32, script: (t) => [fly(), place(t, 'won')] },
  'run won to map, its page shut': { at: 30, seconds: 14, script: (t) => [fly(), place(t - 12, 'won'), place(t, 'map')] },
};
