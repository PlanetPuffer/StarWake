// The game's own sounds as rows to render and measure (tests/tools/soundcheck.mjs bundles this for its page): every sound
// of src/audio/sounds.js in each of its ways, the held ones, the band, and the design page's battle played by the game, as itself and over a raid's band.
// `before`: another checkout's createAudio, to stand beside it.
import { RUSH } from '../../src/audio/ambient.js';
import { KINDS } from '../../src/audio/arrivals.js';
import { SOUNDS } from '../../src/audio/sounds.js';
import { BOSS_SCENES, LAST, MOODS, SCENES, SECTOR } from '../../src/audio/score.js';
import { WEAPON_SOUNDS } from '../../src/audio/weapons.js';
import { PLAYABLE_SIDES, SIM_SIDES } from '../../src/sim/sides.js';
import { SEED, TURNING, battleCues } from '../../docs/mockups/sound/src/items.js';
import { createNow } from '../../docs/mockups/sound/src/now.js';
import { createRender, yardstick } from '../../docs/mockups/sound/src/render.js';

/** The ways each sound is asked for, by its label: its arguments. A sound not here is asked for with none. */
const LEVELS = { 'level 1': [0], 'level 5': [1] };
const WAYS = {
  ...Object.fromEntries(Object.entries(WEAPON_SOUNDS).filter(([, { takes }]) => takes).map(([name]) => [name, LEVELS])),
  stolenShot: { bolt: [false], slug: [true] }, tendrilCreak: { 'taking hold': [0], 'coming off': [0.95] },
  foe: { energy: ['energy'], kinetic: ['kinetic'], explosive: ['explosive'], acid: ['acid'] },
  acidGulp: Object.fromEntries(['single', 'fan', 'string', 'ring', 'curtain'].map((shape) => [shape, [shape]])),
  hit: { shield: ['shield'], hull: ['light'], flesh: ['creature'], 'strong shield': ['shield', 'strong'], 'strong hull': ['light', 'strong'], weak: ['light', 'weak'], sealed: ['light', 'sealed'] },
  hitYou: { shield: [true], hull: [false] },
  explosion: { rock: [0.5], dart: [4], frigate: [12], boss: [66] },
  killed: { one: [false], last: [true] },
  tell: { short: [0.8], boss: [1.6] },
  inbound: { compact: ['compact'], hegemony: ['hegemony'], bloom: ['bloom'], rogue: ['rogue'] },
  snared: { compact: ['compact'], hegemony: ['hegemony'], rogue: ['rogue'] },
  stand: { compact: ['compact'], hegemony: ['hegemony'], bloom: ['bloom'], rogue: ['rogue'] },
  breach: { first: [0], link: [2] },
  arrival: { ...Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, [kind, 'hegemony']])), ...Object.fromEntries(['compact', 'rogue', 'bloom'].flatMap((side) => ['small', 'boss'].map((kind) => [`${kind} ${side}`, [kind, side]]))) },
  departure: { ship: ['ship'], capital: ['capital'] }, jumpOut: { tunnel: ['leave'], dock: ['launch'] },
  boost: { on: [true], off: [false] },
  lockTick: { starting: [0], landing: [1] }, lockWarn: { starting: [0], landing: [1] }, missileWarn: { far: [false], urgent: [true] },
  gasLaid: { bolt: [1.5], arc: [0.95] }, boltStrikes: { bolt: [false], arc: [true] }, ringSpins: { surge: [3] }, ghostRises: { strike: [1.2] }, furnaceSwells: { pulse: [1.6] }, frameBlows: { full: [true], empty: [false] },
  gustTell: { tell: [1.5] }, groundTell: { rock: [1.5], geyser: [2] }, sacTell: { tell: [1.6] }, lungeTell: { tell: [1.1] },
  hail: { compact: ['compact'], hegemony: ['hegemony'] },
  pickup: { hull: ['hull'], credits: ['credits'] },
  levelUp: { 'to 2': [2], 'to 3': [3], 'to 4': [4], 'to 5': [5] },
  rankUp: { compact: ['compact'], hegemony: ['hegemony'], bloom: ['bloom'] },
};
const frames = (seconds, name, ...args) => Array.from({ length: seconds * 60 }, (_, i) => [i / 60, (h, t) => h.call(t, name, ...args)]);
const HELD = { engine: ['setEngine', 0.6, false], boosting: ['setEngine', 1, true], wind: ['setWind', 0.8], comet: ['setWind', RUSH], burner: ['setBurner', 1], flare: ['setFlare', true], charge: ['setCharge', 1], carbine: ['setCarbine', 1], 'carbine level 5': ['setCarbine', 1, 1], snare: ['setSnare', 3], tunnel: ['setTunnel', true] };

const row = (id, group, length, cues, more = {}) => ({
  id, name: id, group, ...more,
  build: (h, which) => ({ length, cues: cues.map(([at, fn]) => [at, (t) => fn(h[which], t)]), run: more.music && ((until) => h[which].music(until)) }),
});
/** The band, as conductor.js asks for it: every stage of the sector's own, every boss's and every raid's by its side, a battle's by who is winning, a duel's and an incursion's. */
const boss = (theirs, stage) => ({ scene: BOSS_SCENES[theirs], stage, theirs }), march = (stage, mood) => ({ scene: 'march', stage, mood, mine: 'compact', theirs: 'hegemony' });
const raid = (theirs, stage) => ({ scene: 'raid', stage, theirs }), duel = (stage) => ({ scene: 'duel', stage, mine: 'compact', theirs: 'hegemony' }), incursion = (stage) => ({ scene: 'incursion', stage, theirs: 'bloom' });
const own = (name) => ({ scene: 'sector', stage: SECTOR[name] });
const BANDS = {
  ...Object.fromEntries(Object.keys(SECTOR).map((name) => [name, own(name)])),
  ...Object.fromEntries(Object.keys(BOSS_SCENES).flatMap((side) => [0, 1, 2, LAST].map((stage) => [`boss ${side} ${stage + 1}`, boss(side, stage)]))),
  ...Object.fromEntries([0, 1, 2, LAST].flatMap((stage) => Object.keys(MOODS).map((mood) => [`battle ${stage + 1} ${mood}`, march(stage, mood)]))),
  ...Object.fromEntries(PLAYABLE_SIDES.flatMap((side) => SCENES.raid.stages.map((_, stage) => [`raid ${side} ${stage + 1}`, raid(side, stage)]))),
  ...Object.fromEntries(SCENES.duel.stages.map((_, stage) => [`duel ${stage + 1}`, duel(stage)])),
  ...Object.fromEntries(SCENES.incursion.stages.map((_, stage) => [`incursion ${stage + 1}`, incursion(stage)])),
};
/** Where one part hands to the next, and the endings: seconds in all, then what is asked for when. */
const HANDS = {
  'wave to calm': [12, [0, 'setScene', own('middle')], [5, 'drumFill'], [5, 'setScene', own('calm')]],
  'calm to boss': [12, [0, 'setScene', own('calm')], [5, 'setScene', boss('hegemony', 0)]],
  'boss through its phases': [34, [0, 'setScene', boss('hegemony', 0)], [8, 'setScene', boss('hegemony', 1)], [16, 'setScene', boss('hegemony', 2)], [25.3, 'setScene', boss('hegemony', LAST)]],
  'last stand to won': [16, [0, 'setScene', boss('hegemony', LAST)], [6.4, 'endMusic', true, null], [6.4, 'setScene', own('calm')]],
  'voices to won': [16, [0, 'setScene', boss('bloom', 2)], [6.4, 'endMusic', true, null], [6.4, 'setScene', own('calm')]],
  ...Object.fromEntries(SIM_SIDES.map((side) => [`lost to ${side}`, [14, [0, 'setScene', boss(side, 1)], [6.4, 'endMusic', false, side], [6.4, 'setScene', null]]])),
  'battle turning': [30, [0, 'setScene', march(1, 'losing')], [8, 'setScene', march(1, 'even')], [16, 'setScene', march(2, 'winning')], [23, 'setScene', march(LAST, 'winning')]],
  'battle lost, fought on': [18, [0, 'setScene', march(2, 'losing')], [6.4, 'endMusic', false, 'hegemony'], [6.4, 'setScene', march(LAST, 'losing')]],
  'raid through its sections': [58, [0, 'setScene', raid('compact', 0)], [8, 'setScene', raid('compact', 1)], [16, 'setScene', raid('compact', 2)], [24.4, 'setScene', raid('compact', LAST)]], // and its finisher's climb
  'raid won': [16, [0, 'setScene', raid('hegemony', LAST)], [6.4, 'endMusic', true, null], [6.4, 'setScene', own('gate')]],
  'raid, she got away': [14, [0, 'setScene', raid('compact', LAST)], [6.4, 'setScene', own('gate')]],
  'duel to its last pair, won': [26, [0, 'setScene', own('calm')], [4, 'setScene', duel(0)], [12, 'setScene', duel(1)], [18.4, 'endMusic', true, null], [18.4, 'setScene', own('calm')]],
  'duel lost': [16, [0, 'setScene', duel(1)], [6.4, 'endMusic', false, 'hegemony'], [6.4, 'setScene', own('calm')]],
  'incursion roused, then calm': [26, [0, 'setScene', incursion(0)], [8, 'setScene', incursion(1)], [18, 'drumFill'], [18, 'setScene', own('calm')]],
  'hull nearly gone': [14, [0, 'setScene', boss('hegemony', 2)], [5, 'setHurt', true], [10, 'setHurt', false]],
};
const band = (label, length, cues) => row(`band ${label}`, 'band', length, [[0, (h, t) => h.call(t, 'setMusic', SEED, 'belt')], ...cues.map(([at, ...call]) => [at, (h, t) => h.call(t, ...call)])], { music: true, seconds: length });
const ITEMS = [
  ...Object.entries(SOUNDS).flatMap(([name, { dur }]) => Object.entries(WAYS[name] ?? { '': [] }).map(([way, args]) => row(
    `${name} ${way}`.trim(), 'sounds', (typeof dur === 'function' ? dur(...args) : dur) + 0.4, [[0, (h, t) => h.call(t, name, ...args)]]))),
  ...Object.entries(HELD).map(([id, call]) => row(id, 'held', 3, frames(3, ...call), { held: true })),
  ...Object.entries(BANDS).map(([label, state]) => band(label, 24, [[0, 'setScene', state]])),
  ...Object.entries(HANDS).map(([label, [length, ...cues]]) => band(label, length, cues)),
  row('breach chain', 'sounds', 1.2, [0, 1, 2, 3, 4].map((link) => [0, (h, t) => h.call(t, 'breach', link)])),
  ...Object.entries({ battle: TURNING, 'raid battle': raid('compact', LAST - 1) }).map(([id, scene]) => ({ id, name: id, group: 'battle', music: true, build: (h, which) => ({
    length: 24, run: (until) => h[which].music(until),
    cues: [[0, (t) => { h[which].call(t, 'setMusic', SEED, 'belt'); h[which].call(t, 'setScene', scene); }], ...battleCues({ now: h[which] }, 'now')] }) })),
];

export function install(before) {
  const createHost = (ctx, destination) => {
    let now = null, was = null;
    return { get now() { return (now ??= createNow(ctx, destination)); }, get before() { return (was ??= createNow(ctx, destination, before)); } };
  };
  globalThis.soundPage = { items: ITEMS.map(({ id, name, group, music, held, seconds }) => ({ id, name, group, music, held, seconds })), render: createRender(ITEMS, createHost), yardstick };
}
