// The game's own sounds as rows to render and measure (tests/tools/soundcheck.mjs bundles this for its page): every sound
// of src/audio/sounds.js in each of its ways, the held ones, the band, and the design page's battle played by the game.
// `before`: another checkout's createAudio, to stand beside it.
import { KINDS } from '../../src/audio/arrivals.js';
import { SOUNDS } from '../../src/audio/sounds.js';
import { WEAPON_SOUNDS } from '../../src/audio/weapons.js';
import { SEED, battleCues } from '../../docs/mockups/sound/src/items.js';
import { createNow } from '../../docs/mockups/sound/src/now.js';
import { createRender, yardstick } from '../../docs/mockups/sound/src/render.js';

/** The ways each sound is asked for, by its label: its arguments. A sound not here is asked for with none. */
const LEVELS = { 'level 1': [0], 'level 5': [1] };
const WAYS = {
  ...Object.fromEntries(Object.entries(WEAPON_SOUNDS).filter(([, { takes }]) => takes).map(([name]) => [name, LEVELS])),
  foe: { energy: ['energy'], kinetic: ['kinetic'], explosive: ['explosive'], acid: ['acid'] },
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
  sacTell: { tell: [1.6] }, lungeTell: { tell: [1.1] },
  hail: { compact: ['compact'], hegemony: ['hegemony'] },
  pickup: { hull: ['hull'], credits: ['credits'] },
  levelUp: { 'to 2': [2], 'to 3': [3], 'to 4': [4], 'to 5': [5] },
  rankUp: { compact: ['compact'], hegemony: ['hegemony'], bloom: ['bloom'] },
};
const frames = (seconds, name, ...args) => Array.from({ length: seconds * 60 }, (_, i) => [i / 60, (h, t) => h.call(t, name, ...args)]);
const HELD = { engine: ['setEngine', 0.6, false], boosting: ['setEngine', 1, true], wind: ['setWind', 0.8], burner: ['setBurner', 1], charge: ['setCharge', 1], carbine: ['setCarbine', 1], 'carbine level 5': ['setCarbine', 1, 1], snare: ['setSnare', 3], tunnel: ['setTunnel', true] };

const row = (id, group, length, cues, more = {}) => ({
  id, name: id, group, ...more,
  build: (h, which) => ({ length, cues: cues.map(([at, fn]) => [at, (t) => fn(h[which], t)]), run: more.music && ((until) => h[which].music(until)) }),
});
const ITEMS = [
  ...Object.entries(SOUNDS).flatMap(([name, { dur }]) => Object.entries(WAYS[name] ?? { '': [] }).map(([way, args]) => row(
    `${name} ${way}`.trim(), 'sounds', (typeof dur === 'function' ? dur(...args) : dur) + 0.4, [[0, (h, t) => h.call(t, name, ...args)]]))),
  ...Object.entries(HELD).map(([id, call]) => row(id, 'held', 3, frames(3, ...call), { held: true })),
  ...['calm', 'fight', 'lift'].map((intensity) => row(`band ${intensity}`, 'band', 24, [[0, (h, t) => { h.call(t, 'setMusic', SEED, 'belt'); h.call(t, 'setIntensity', intensity); }]], { music: true })),
  row('breach chain', 'sounds', 1.2, [0, 1, 2, 3, 4].map((link) => [0, (h, t) => h.call(t, 'breach', link)])),
  { id: 'battle', name: 'battle', group: 'battle', music: true, build: (h, which) => ({
    length: 24, run: (until) => h[which].music(until),
    cues: [[0, (t) => { h[which].call(t, 'setMusic', SEED, 'belt'); h[which].call(t, 'setIntensity', 'fight'); }], ...battleCues({ now: h[which] }, 'now')] }) },
];

export function install(before) {
  const createHost = (ctx, destination) => {
    let now = null, was = null;
    return { get now() { return (now ??= createNow(ctx, destination)); }, get before() { return (was ??= createNow(ctx, destination, before)); } };
  };
  globalThis.soundPage = { items: ITEMS.map(({ id, name, group, music, held }) => ({ id, name, group, music, held })), render: createRender(ITEMS, createHost), yardstick };
}
