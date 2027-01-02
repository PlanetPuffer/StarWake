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
    state: 'running', resume: async () => { ctx.state = 'running'; }, suspend: async () => { ctx.state = 'suspended'; }, close: async () => {},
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
 * Nothing is put in the ears till `deaf` s, which is the quicker; all else goes its way.
 * Gives both ears; `said`: `[t, what is heard]` whenever that changes; and `slept`, the seconds it was asleep.
 */
export async function playGame({ packs, late = {}, sounds, rate, seconds, script, step = 0.025, wait = 0.05, each = null, seed = 1, deaf = 0 }) {
  const ctx = contextOf(rate), ticks = new Set(), due = [], waiting = [], broken = new Set();
  const every = (fn) => { ticks.add(fn); return () => ticks.delete(fn); };
  let t = 0, slept = 0; // s gone by, and those of them asleep, through which the context's own time stands
  const later = (fn, ms) => { const one = { at: t + ms / 1000, fn }; due.push(one); return () => { const i = due.indexOf(one); if (i >= 0) due.splice(i, 1); }; };
  const unpack = (bytes) => new Promise((ok, no) => { waiting.push({ at: t + wait, done: () => { const s = sounds(bytes); if (s) ok(s); else no(); } }); });
  const names = new Map([...CALM, ...FIGHTS, ...Object.entries(PLACES).map(([name, { file }]) => ({ name: name === 'map' ? 'jump' : name, file }))].map(({ name, file }) => [file, name]));
  const here = ({ file }) => { const name = names.get(file); return !broken.has(file) && ctx.currentTime >= (late[name] ?? 0) ? packs[name] ?? null : null; };
  const shelf = { of: () => null, want() {}, get: () => null };
  ctx.deaf = deaf;
  const audio = createAudio(function Ctx() { return ctx; }, {
    volume: mergeVolume({ music: 1, effects: 0, off: false }), every, later, shelf, unpack,
    packs: { fetch() {}, turn() {}, fights() {}, of: here, coming: (piece) => !here(piece) && late[names.get(piece.file)] > ctx.currentTime, drop: ({ file }) => broken.add(file) },
  });
  const [left, right] = [0, 1].map(() => new Float32Array(Math.ceil(seconds * rate))), said = [], todo = [...script];
  audio.setMusic(seed, 'belt');
  while (t < seconds) {
    while (todo.length && todo[0][0] <= t + 1e-9) todo.shift()[1](audio);
    for (const list of [due, waiting]) for (const one of list.filter((x) => x.at <= t)) { list.splice(list.indexOf(one), 1); (one.fn ?? one.done)(); }
    await null; await null; await null;
    for (const tick of [...ticks]) tick();
    const heard = audio.music();
    if (heard !== said.at(-1)?.[1]) said.push([t, heard]);
    each?.(t, { ctx, audio });
    const more = typeof step === 'number' ? step : step(t);
    t += more;
    if (ctx.state === 'suspended') slept += more;
    else ctx.playTo(t - slept, ...[left, right].map((x) => x.subarray(Math.round(slept * rate))));
  }
  return { left, right, rate, ctx, audio, said, slept, ticking: ticks.size };
}

const quiet = { scene: 'sector', stage: SECTOR.calm }, wave = { scene: 'sector', stage: SECTOR.first }, boss = { scene: 'iron', stage: 1, theirs: 'hegemony' };
const fly = (scene = quiet) => [0, (audio) => { audio.setScene(scene); audio.resume(); }], place = (t, name) => [t, (audio) => audio.setPlace(name)];
/** A jump at `t` that is over in `long` s, into `scene`. */
const jump = (t, long, scene, seed = 2) => [[t, (audio) => { audio.setPlace('jump'); audio.setMusic(seed, 'belt'); }], [t + long, (audio) => { audio.setPlace(null); audio.setScene(scene); }]];
const fall = (t) => [t, (audio) => { audio.setScene(null); audio.setPlace('over'); }];
const summary = (t) => [t, (audio) => audio.finish()], dock = (t) => [t, (audio) => audio.setPlace(null)];

const CALMLY = /^[\w-]+-calm$/, MAP = /^map, [\w-]+-calm$/;
/** What was fought is won at `t`, the gate open; and a new run begins at `t`. */
const won = (t) => [[t, (audio) => audio.setScene({ scene: 'sector', stage: SECTOR.gate })]];
export const launch = (t) => [[t, (audio) => { audio.setMusic(5, 'belt'); audio.setScene(quiet); audio.resume(); }]];

/** Every pair of places that the game goes between, of those round the fights: `script(t)` has it come at `t`, which is `at` s or a little after; `seconds`, how long it is heard from there. */
export const JOINS = {
  'calm flight by itself': { ends: CALMLY, at: 30, seconds: 14, script: () => [fly()] },
  'calm to map': { ends: MAP, at: 30, seconds: 14, script: (t) => [fly(), place(t, 'map')] },
  'map to calm': { ends: CALMLY, at: 30, seconds: 14, script: (t) => [fly(), place(t - 8, 'map'), place(t, null)] },
  'map to jump': { ends: /^jump$/, at: 30, seconds: 9, script: (t) => [fly(), place(t - 8, 'map'), place(t, 'jump')] },
  'calm to jump': { ends: /^jump$/, at: 30, seconds: 9, script: (t) => [fly(), place(t, 'jump')] },
  'a fight to jump': { ends: /^jump$/, at: 30, seconds: 9, script: (t) => [fly(wave), place(t, 'jump')] },
  'a fight to map': { ends: /^map, chase-fight$/, at: 30, seconds: 14, script: (t) => [fly(wave), place(t, 'map')] },
  'jump to calm': { ends: CALMLY, at: 30, seconds: 16, script: (t) => [fly(), ...jump(t - 9, 9, quiet)] },
  'jump to calm, boosted': { ends: CALMLY, at: 30, seconds: 16, script: (t) => [fly(), place(t - 8, 'map'), ...jump(t, 0.8, quiet)] },
  'jump to calm, of two seconds': { ends: CALMLY, at: 30, seconds: 16, script: (t) => [fly(), ...jump(t, 2, quiet)] },
  'jump to a fight': { ends: /^chase-fight$/, at: 30, seconds: 14, script: (t) => [fly(), ...jump(t - 9, 9, wave)] },
  'jump to a fight, boosted': { ends: /^chase-fight$/, at: 30, seconds: 14, script: (t) => [fly(), ...jump(t, 0.8, wave)] },
  'jump to a boss': { ends: /^band$/, at: 30, seconds: 2.5, script: (t) => [fly(), ...jump(t - 9, 9, boss)] },
  'calm to run over': { ends: /^over$/, at: 30, seconds: 20, script: (t) => [fly(), fall(t), summary(t + 2.5)], fall: 12 },
  'a fight to run over': { ends: /^over$/, at: 30, seconds: 20, script: (t) => [fly(wave), fall(t), summary(t + 2.5)], fall: 20 },
  'map to run over': { ends: /^over$/, at: 30, seconds: 20, script: (t) => [fly(), place(t - 8, 'map'), fall(t), summary(t)], fall: 12 },
  'jump to run over': { ends: /^over$/, at: 30, seconds: 20, script: (t) => [fly(), place(t - 6, 'jump'), fall(t), summary(t)], fall: 20 },
  'run over to the dock': { ends: /^$/, at: 40, seconds: 5, script: (t) => [fly(), fall(t - 16), summary(t - 13.5), dock(t)], fall: 99 },
  'calm to run won': { ends: MAP, at: 30, seconds: 32, script: (t) => [fly(), place(t, 'won')] },
  'run won to map, its page shut': { ends: MAP, at: 30, seconds: 14, script: (t) => [fly(), place(t - 12, 'won'), place(t, 'map')] },
  'a boss to map': { ends: /^map, band$/, at: 30, seconds: 14, script: (t) => [fly(boss), place(t, 'map')] },
  'a boss to jump': { ends: /^jump$/, at: 30, seconds: 9, script: (t) => [fly(boss), ...won(t - 3), place(t, 'jump')] },
  'a boss to run over': { ends: /^over$/, at: 30, seconds: 20, script: (t) => [fly(boss), fall(t), summary(t + 2.5)] },
  'a boss to run won': { ends: MAP, at: 30, seconds: 32, script: (t) => [fly(boss), ...won(t - 3), place(t, 'won')] },
  'a fight to run won': { ends: MAP, at: 30, seconds: 32, script: (t) => [fly(wave), ...won(t - 3), place(t, 'won')] },
  'map to a boss': { ends: /^band$/, at: 30, seconds: 2.5, script: (t) => [fly(boss), place(t - 8, 'map'), place(t, null)] },
  'map to a fight': { ends: /^chase-fight$/, at: 30, seconds: 14, script: (t) => [fly(wave), place(t - 8, 'map'), place(t, null)] },
  'run won to run over': { ends: /^over$/, at: 30, seconds: 20, script: (t) => [fly(), place(t - 12, 'won'), fall(t), summary(t)] },
  'map to the dock, the summary shut at once': { ends: /^$/, at: 30, seconds: 9, script: (t) => [fly(), place(t - 8, 'map'), fall(t), summary(t), dock(t + 0.4)] },
  'the dock to calm': { ends: CALMLY, at: 40, seconds: 16, script: (t) => [fly(), fall(t - 18), summary(t - 15.5), dock(t - 2), ...launch(t)] },
  'the dock to jump': { ends: /^jump$/, at: 40, seconds: 9, script: (t) => [fly(), fall(t - 18), summary(t - 15.5), dock(t - 2), ...launch(t), place(t + 0.1, 'jump')] },
};

/** The two places of a join, by its name: 'calm to run over', 'jump to calm, boosted'. */
export const endsOf = (name) => name.split(',')[0].replace(' flight by itself', ' to calm').split(' to ');
/** What the game says as it comes to each at `t`, out of `from`: a jump out of the dock is a run begun. */
export const COMES = {
  calm: (t) => [dock(t), [t, (audio) => { audio.setScene(quiet); audio.resume(); }]],
  'a fight': (t) => [dock(t), [t, (audio) => audio.setScene(wave)]],
  'a boss': (t) => [dock(t), [t, (audio) => audio.setScene(boss)]],
  map: (t) => [place(t, 'map')],
  jump: (t, from) => (from === 'the dock' ? [...launch(t), place(t + 0.1, 'jump')] : [place(t, 'jump')]),
  'run over': (t) => [fall(t), summary(t + 2.5)],
  'run won': (t) => [place(t, 'won')],
  'the dock': (t) => [fall(t), summary(t), dock(t + 0.4)],
};
/** What is heard once it has come, and the sounds that may still play then: those of `pack:layer`. */
export const IS = {
  calm: { ends: CALMLY, layers: /^[\w-]+-calm:/ },
  'a fight': { ends: /^chase-fight$/, layers: /^chase-fight:/ },
  'a boss': { ends: /^band$/, layers: null },
  map: { ends: /^map, [\w-]+$/, layers: /^jump:map$|^[\w-]+-(calm|fight):/ },
  jump: { ends: /^jump$/, layers: /^jump:run$/ },
  'run over': { ends: /^over$/, layers: /^over:alone$/ },
  'run won': { ends: /^map, [\w-]+$/, layers: /^jump:map$|^[\w-]+-(calm|fight):/ },
  'the dock': { ends: /^$/, layers: null },
};
/** A tab hidden at `t`, and looked at again `away` s later. */
export const hide = (t, away) => [[t, (audio) => audio.setHidden(true)], [t + away, (audio) => audio.setHidden(false)]];
