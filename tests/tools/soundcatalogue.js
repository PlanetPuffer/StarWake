// Every sound of the game under a plain name, for soundlibrary.mjs: its folder, its file's name, when it is heard and the
// calls on the game's sound (src/audio/audio.js) that make it. Weapons, abilities, modules and environments take the
// names the game shows. tests/soundlibrary.test.js holds that the game has no sound this leaves out.
import { createAudio } from '../../src/audio/audio.js';
import { RUSH } from '../../src/audio/ambient.js';
import { KINDS, TUNNEL } from '../../src/audio/arrivals.js';
import { FOES, HITS } from '../../src/audio/fight.js';
import { BOSS_SCENES, MOODS, SCENES, SECTOR } from '../../src/audio/score.js';
import { TUNES } from '../../src/audio/tunes.js';
import { CALM, createTurns, FIGHTS } from '../../src/audio/turns.js';
import { createRng } from '../../src/core/rng.js';
import { SOUNDS } from '../../src/audio/sounds.js';
import { SOUND_OF } from '../../src/audio/weapons.js';
import { ENVIRONMENT_NAMES, ENVIRONMENTS } from '../../src/gen/scene.js';
import { JUMP } from '../../src/render/jumpbeats.js';
import { ABILITY_IDS, ITEMS, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS } from '../../src/sim/arsenal.js';
import { FLANK } from '../../src/sim/batteries.js';
import { CAPITAL_ARRIVAL } from '../../src/sim/capital.js';
import { BOLT_TELL, GEYSER_TELL, GUST_TELL } from '../../src/sim/hazards.js';
import { RAY } from '../../src/sim/devilfishattacks.js';
import { SWARM } from '../../src/sim/droneswarm.js';
import { BURST } from '../../src/sim/ovarch.js';
import { STOLEN } from '../../src/sim/rack.js';
import { PLAYABLE_SIDES, SIM_SIDES } from '../../src/sim/sides.js';
import { WING_GUN } from '../../src/sim/wing.js';
import { gateSounds } from './gatecatalogue.js';

/** What `createAudio` has that is no sound: turning it on and off, and asking after it. */
const CONTROLS = ['volume', 'resume', 'suspend', 'pause', 'finish', 'setHidden', 'setPage', 'setVolume', 'wakenBy', 'sample', 'playing', 'baking', 'cut', 'carry', 'sayWaiting', 'expect', 'music', 'fightLevel'];
export const MUSIC_SEED = 7;
const FPS = 60, PAUSE = 0.8, BURST_TIME = 2;

/** `names[key]`, or a failure naming the sound that has no plain name. */
const named = (names, key, what) => {
  if (!names[key]) throw new Error(`no plain name for the ${what} '${key}': name it in tests/tools/soundcatalogue.js`);
  return names[key];
};
const lasts = (method, args) => { const { dur } = SOUNDS[method]; return typeof dur === 'function' ? dur(...args) : dur; };

/** `length` seconds of `cues`, each `[seconds, method, ...arguments]`. */
const entry = (folder, name, when, length, cues, more) => ({ folder, name, when, length, cues, ...more });
/** A single sound: once, a pause, then again. */
const twice = (folder, name, when, method, ...args) => {
  const dur = lasts(method, args);
  return entry(folder, name, when, 2 * dur + PAUSE + 0.4, [[0, method, ...args], [dur + PAUSE, method, ...args]]);
};
/** A run of one sound, `n` of them `gap` seconds apart. */
const run = (folder, name, when, n, gap, method, ...args) => entry(folder, name, when, (n - 1) * gap + lasts(method, args) + 0.4,
  Array.from({ length: n }, (_, i) => [i * gap, method, ...args]));
/** `method` asked every frame for `seconds` from `from`, with what `args` makes of how far through it is (0 to 1). */
const frames = (from, seconds, method, args) => Array.from({ length: Math.round(seconds * FPS) }, (_, i) => [from + i / FPS, method, ...args(i / (seconds * FPS))]);

const UPGRADED = ', fully upgraded';
const LEVELS = [[0, '', 'level 1'], [1, UPGRADED, 'level 5']];

/** A primary held down: a burst at its real rate. */
function primary(id) {
  const item = ITEMS[id];
  return LEVELS.map(([x, suffix, level]) => {
    const st = x ? item.l5 : item.l1, name = `${item.name}${suffix}`, when = `You hold the trigger (${level})${id === 'acidsprayer' ? '; also a root burning or a sac regrowing' : ''}`;
    if (id === 'beamcarbine') {
      const held = BURST_TIME;
      return entry('Your guns', name, when, held + 0.6, [...frames(0, held, 'setCarbine', (p) => [Math.min(1, (p * held) / st.warmUp), x]), [held, 'setCarbine', null]]);
    }
    const method = SOUND_OF[id];
    if (id === 'massdriver') { // it winds up while held
      const { spinFloor, spinUp } = item.base, cues = [];
      for (let t = 0; t < spinUp + 1; t += 1 / (st.rate * (spinFloor + (1 - spinFloor) * Math.min(1, t / spinUp)))) cues.push([t, method, x]);
      return entry('Your guns', name, `${when}; it winds up as you hold`, cues.at(-1)[0] + lasts(method, [x]) + 0.4, cues);
    }
    return run('Your guns', name, when, Math.max(3, Math.round(st.rate * BURST_TIME)), 1 / st.rate, method, x);
  });
}

/** The Lance: its charge, then the shot; held on, it overcharges. */
function lance(x, suffix, level) {
  const item = ITEMS.lance, st = x ? item.l5 : item.l1, name = item.name;
  const shot = (over) => {
    const full = st.chargeTime + (over ? st.overchargeTime : 0.2);
    const cues = [...frames(0, st.chargeTime, 'setCharge', (p) => [p, x]),
      ...(over ? [...frames(st.chargeTime, st.overchargeTime, 'setCharge', (p) => [1 + p, x]), [full, 'overcharged']] : frames(st.chargeTime, 0.2, 'setCharge', () => [1, x]))];
    cues.push([full + (over ? 0.3 : 0), 'setCharge', 0], [full + (over ? 0.3 : 0), 'beam', x]);
    return { cues, length: full + (over ? 0.3 : 0) + lasts('beam', [x]) };
  };
  const once = shot(false);
  const both = [...once.cues, ...once.cues.map(([at, ...call]) => [at + once.length + PAUSE, ...call])];
  const out = [entry('Missiles and secondaries', `${name}${suffix}`, `You charge it and let go (${level})`, 2 * once.length + PAUSE + 0.4, both)];
  const over = shot(true);
  out.push(entry('Missiles and secondaries', `${name}, overcharged${suffix}`, `You hold it past charged: two ticks at full, then the shot (${level})`, over.length + 0.4, over.cues));
  return out;
}

/** When else a weapon's sound is heard. */
const ALSO = { flak: '; also point defence, wingmates’ screening shots and an Ironmaw’s shrapnel' };
function secondary(id) {
  if (id === 'lance') return LEVELS.flatMap((l) => lance(...l));
  const item = ITEMS[id], when = id === 'mines' ? 'You drop a mine' : 'You fire it';
  return LEVELS.map(([x, suffix, level]) => twice('Missiles and secondaries', `${item.name}${suffix}`, `${when} (${level})${ALSO[id] ?? ''}`, SOUND_OF[id], x));
}

const MODULES = { cloak: 'cloak', repair: 'repair', overdrive: 'overdrive', drone: 'droneLaunch', flares: 'flares' };
const MODULE_WHEN = { overdrive: 'You switch it on, or use an overcharge cell', repair: 'You switch it on, or use a repair kit', drone: 'Your drone launches (also a Maelstrom flinging an orb or a ship launching)' };
const modules = () => MODULE_IDS.map((id) => twice('Modules and shields', ITEMS[id].name, MODULE_WHEN[id] ?? 'You switch it on', named(MODULES, id, 'module')));

const FOE_NAMES = {
  energy: ['Compact guns (energy)', 'The Compact and other energy guns fire', 7, 0.24],
  kinetic: ['Hegemony and Rogue guns (solid shot)', 'The Hegemony or rogues fire', 7, 0.24],
  explosive: ['Enemy missiles, mines and shells', 'Someone else launches a missile or shell', 3, 0.5],
  acid: ['Bloom guns (acid)', 'The Bloom fires', 7, 0.24],
};
const HIT_NAMES = {
  shield: ['Your shot on a shield', 'Your shot lands on a shield', ['shield']],
  hull: ['Your shot on a hull', 'Your shot lands on a hull', ['light']],
  flesh: ['Your shot on flesh', 'Your shot lands on a creature', ['creature']],
  strong: ['Your shot, strong against it', 'Your weapon suits what it hits (here a shield, a hull, then flesh)', null],
  weak: ['Your shot shrugged off', 'Your weapon is weak against what it hits', ['light', 'weak']],
  sealed: ['Your shot on a sealed hull', 'The hull takes nothing for now', ['light', 'sealed']],
  you: ['You are hit on the shield', 'A shot lands on your shield', null],
  yourHull: ['You are hit on the hull', 'A shot lands on your hull', null],
};
function hits() {
  return Object.keys(HITS).map((key) => {
    const [name, when, args] = named(HIT_NAMES, key, 'hit');
    if (key === 'you' || key === 'yourHull') return run('Hits', name, when, 2, 0.7, 'hitYou', key === 'you');
    if (key === 'strong') return entry('Hits', name, when, 2.4, ['shield', 'light', 'creature'].flatMap((s, i) => [0, 0.24].map((d) => [i * 0.7 + d, 'hit', s, 'strong'])));
    return run('Hits', name, when, 4, 0.24, 'hit', ...args);
  });
}

const SIDE_NAMES = { compact: 'Compact', hegemony: 'Hegemony', rogue: 'Rogues', bloom: 'Bloom' };
const bosses = () => Object.keys(TUNES).flatMap((side) => [
  twice('Warnings', `A boss on its way, ${named(SIDE_NAMES, side, 'side')}`, 'A boss is about to jump in', 'inbound', side),
  twice('Warnings', `A last stand, ${named(SIDE_NAMES, side, 'side')}`, 'A boss makes its last stand, or a capital ship’s core is laid open', 'stand', side),
]);

/** A boss's and a creature's warnings, your locks, and the alarms. */
const warnings = () => [
  entry('Warnings', 'Your lock building', 'You hold a seeker or penetration missile on a target', ITEMS.seeker.l1.lockTime + 0.4, frames(0, ITEMS.seeker.l1.lockTime, 'lockTick', (p) => [p])),
  twice('Warnings', 'Your lock landed', 'Your lock is on: let go to fire', 'lockTone'),
  entry('Warnings', 'An enemy locking on to you', 'An enemy locks or paints you, faster as it nears', 2.4, frames(0, 2, 'lockWarn', (p) => [p])),
  entry('Warnings', 'A missile on you', 'A missile homes on you', 2, frames(0, 1.6, 'missileWarn', () => [false])),
  entry('Warnings', 'A missile about to hit you', 'A missile is in its last second', 1.5, frames(0, 1.1, 'missileWarn', () => [true])),
  twice('Hits', 'You are hit on a plate', 'A shot lands on the armour the Bastion bolted on you', 'plateHit'),
  run('Hits', 'Drops of acid on a plate', 'The same spit on the armour the Bastion bolted on you: four a second at the most', 6, 0.25, 'dropOnPlate'),
  run('Hits', 'Drops of acid on you', 'The rogues’ cruiser spits on you: heard ten times a second at the most', 6, 0.1, 'dropOnYou', true),
  twice('Hits', 'A plate shot off you', 'One of the plates the Bastion bolted on you breaks off', 'plateOff'),
  twice('Warnings', 'Your shield is down', 'Your shield breaks', 'shieldDown'),
  twice('Warnings', 'Your hull is low', 'Your hull falls under a quarter', 'lowHull'),
  twice('Warnings', 'A shell coming in', 'A shell falls toward its marked ring', 'shellWarn'),
  twice('Warnings', 'A seismic charge goes silent', 'The lamps of a Hegemony destroyer’s charge go out: its ring is 0.35 s away', 'silence'),
  twice('Warnings', 'A big attack coming', 'A boss’s attack or a sniper’s aim (as long as the wait), or your own mortar strike’s mark', 'tell', 1.6),
  twice('Warnings', 'An ovarch’s sac about to burst', 'An ovarch’s sac swells, or a nest burns', 'sacTell', BURST.tell),
  twice('Warnings', 'A blade spinning up', 'An Ironmaw’s launcher feeds a blade into its mouth', 'bladeShriek'),
  twice('Warnings', 'A blade thrown', 'A blade leaves an Ironmaw’s launcher', 'bladeClack'),
  twice('Warnings', 'A bow opening', 'An Ironmaw’s bow parts and its intake pulls', 'bowDraw'),
  twice('Warnings', 'A furnace about to spit', 'An Ironmaw’s furnace gathers its spit', 'furnaceRoar', 1),
  twice('Warnings', 'A Prism’s crystals coming', 'The Splinter’s facets flash', 'facets'),
  twice('Warnings', 'A Prism’s thin lance laid', 'The Lancer’s line follows you, then stops', 'glassNote', 1.4, false),
  twice('Warnings', 'A Prism’s thick lance laid', 'The three as one: the line follows you, then stops', 'glassNote', 1.8, true),
  twice('Warnings', 'A Prism’s boosted shot coming', 'The Guard glows white with the Lancer’s shot', 'boostTell', 1.5),
  twice('Warnings', 'A Prism locking together', 'Its three ships fly together', 'lockingUp', 5),
  twice('Warnings', 'A gust coming', 'On a planet with strong winds: air climbing, and the gust as it stops', 'gustTell', GUST_TELL),
  twice('Warnings', 'The ground about to open', 'On a planet: a fire vent near you is about to burst, or rocks near you are about to fall', 'groundTell', GEYSER_TELL),
  twice('Warnings', 'A bolt gathering', 'Over a gas giant: the cloud glows where lightning is about to stand', 'boltTell', BOLT_TELL),
  twice('Warnings', 'A bolt striking', 'Over a gas giant: that lightning', 'boltStrike'),
  twice('Warnings', 'Too deep', 'Deep in a gas giant’s cloud, once a second: climb', 'tooDeep'),
  twice('Warnings', 'You lose a ship of your own side', 'A squadmate or a ship you guard is lost', 'lost'),
  twice('Warnings', 'A boss sealing its hull', 'A boss’s hull seals for a while', 'bossSeal'),
  twice('Warnings', 'The gate opens', 'The gate opens, or an objective is done', 'gateChime'),
];

/** What comes out of hyperspace, by the side it flies for: iron, glass, scrap or flesh as it lands. */
const ARRIVING = {
  small: ['Ships coming and going', 'Small ships arriving', 'A group of a wave comes'],
  pack: ['Ships coming and going', 'Small ships jumping in', 'Raiders, or a mission’s attackers, jump in'],
  ally: ['Ships coming and going', 'An ally arriving', 'A squadmate, a called wing or a freighter you guard jumps in'],
  elite: ['Ships coming and going', 'An elite arriving', 'An elite, an ace or a rival jumps in'],
  boss: ['Ships coming and going', 'A boss arriving', 'A boss jumps in: everything else drops away for it'],
  capital: ['Capital ships', 'A capital ship arriving', 'It jumps in, yours or theirs: everything else drops away for it'],
};
const arrivals = () => Object.keys(KINDS).flatMap((kind) => {
  const [folder, name, when] = named(ARRIVING, kind, 'arrival');
  if (KINDS[kind].friend) return [twice(folder, name, when, 'arrival', kind, 'compact')];
  return SIM_SIDES.filter((side) => kind !== 'capital' || side !== 'rogue').map((side) => twice(folder, `${name}, ${named(SIDE_NAMES, side, 'side')}`, when, 'arrival', kind, side));
});
/** Your own jump: in, the tunnel, and out into the next sector, whole and part by part. */
function yourJump() {
  const chosen = 4, there = chosen + JUMP.leave, sector = 'Ships coming and going';
  const tunnel = (from, to, level) => frames(from, to - from, 'setTunnel', () => [level]), hush = (at) => [at, 'setTunnel', 0];
  return [
    entry(sector, 'Your jump, from the gate to the next sector', 'You fly through the gate, pick a sector and drop out into it', there + 3,
      [[0, 'setEngine', 1, true], [0, 'jumpIn'], [JUMP.enter, 'setEngine', 0, false, 0], ...tunnel(0, JUMP.enter, 1), ...tunnel(JUMP.enter, chosen, TUNNEL.under), ...tunnel(chosen, there, 1), hush(there), [chosen, 'jumpOut'], [there, 'dropOut'], [there, 'setEngine', 0.5, false]]),
    twice(sector, 'Your jump, pulled in', 'You fly through the gate and the tunnel closes round you', 'jumpIn'),
    entry(sector, 'Your jump, in the tunnel', 'While you pick the next sector', 5, [...tunnel(0, JUMP.enter, 1), ...tunnel(JUMP.enter, 4.6, TUNNEL.under), hush(4.6)]),
    twice(sector, 'Your jump, leaving the tunnel', 'You have picked a sector', 'jumpOut'),
    twice(sector, 'Your jump, dropping out', 'You come out into the next sector', 'dropOut'),
    twice(sector, 'Your engines light', 'You launch: your ship stands on the strip of your own base', 'engineStart'),
    twice(sector, 'Off the strip', 'Your ship leaves the end of the strip', 'liftOff'),
    twice(sector, 'Into the clouds', 'You climb into the clouds over your base', 'intoCloud'),
  ];
}
/** The band's stages, as conductor.js asks for them: `[label, when]` by scene. */
const STAGES = {
  sector: [['quiet', 'On arrival, between waves and between a mission’s attacks'], ['the first waves', 'In the first third of the waves, or of a mission’s attacks'], ['a wave', 'In the waves after, and in a mission’s middle attacks'], ['the last wave', 'In the last wave, or a mission’s last attack: low drums come in'], ['gate open', 'Once the gate is open']],
  boss: [['its first phase', 'From its arrival'], ['its second phase', 'Its second phase: the drums step up'], ['its third phase', 'Its third phase'], ['its last stand', 'It makes its last stand: it comes in on the next beat, a heartbeat under it']],
  raid: [['the first section', 'From the moment she is there: a held note, running strings and her side’s tune'], ['the second section', 'One of her sections has fallen: the drums join'], ['the third section', 'Two of her sections have fallen: the brass and voices join'], ['the finisher', 'She is crippled and you fly the finishing run: it drops to a heartbeat and strings, and climbs until she breaks up or gets away']],
  duel: [['two sides', 'From the moment you form up: your side’s tune asks and theirs answers'], ['the last pair', 'One side is down to its last two pilots']],
  incursion: [['quiet', 'In the first half of the waves in the Bloom’s own space'], ['roused', 'In the second half of them: drums that never quite land']],
  battle: [['the approach', 'The two fleets close'], ['the clash', 'From a minute in: the lines have met'], ['the turning point', 'A capital ship is at half its hull'], ['the kill', 'A capital ship has no hull left: the finishing run']],
};
const MOOD_NAMES = { winning: 'you are winning', even: 'even', losing: 'you are losing' };
/** Every boss's music and every battle's: `[name, when, state]`. */
const bossMusic = () => SIM_SIDES.flatMap((side) => SCENES[named(BOSS_SCENES, side, 'boss music')].stages.map((_, stage) => {
  const [label, when] = named(STAGES.boss, stage, 'stage of a boss');
  return [`Boss, ${named(SIDE_NAMES, side, 'side')}, ${label}`, `A boss of this side. ${when}`, { scene: BOSS_SCENES[side], stage, theirs: side }];
}));
const battleMusic = () => SCENES.march.stages.flatMap((_, stage) => Object.keys(MOODS).map((mood) => {
  const [label, when] = named(STAGES.battle, stage, 'stage of a battle');
  return [`Fleet battle, ${label}, ${named(MOOD_NAMES, mood, 'mood')}`, `${when}. The winning side’s tune leads`, { scene: 'march', stage, mood, mine: 'compact', theirs: 'hegemony' }];
}));
/** A raid's on each side, a duel's and an incursion's. */
const raidMusic = () => PLAYABLE_SIDES.flatMap((side) => SCENES.raid.stages.map((_, stage) => {
  const [label, when] = named(STAGES.raid, stage, 'stage of a raid');
  return [`Capital raid, ${named(SIDE_NAMES, side, 'side')}, ${label}`, `You raid a capital ship of this side. ${when}`, { scene: 'raid', stage, theirs: side }];
}));
const duelMusic = () => SCENES.duel.stages.map((_, stage) => {
  const [label, when] = named(STAGES.duel, stage, 'stage of a duel');
  return [`Squadron duel, ${label}`, `${when} (here a Compact pilot’s, against the Hegemony)`, { scene: 'duel', stage, mine: 'compact', theirs: 'hegemony' }];
});
const incursionMusic = () => SCENES.incursion.stages.map((_, stage) => {
  const [label, when] = named(STAGES.incursion, stage, 'stage of an incursion');
  return [`Bloom incursion, ${label}`, when, { scene: 'incursion', stage, theirs: 'bloom' }];
});
/** The recorded pieces of calm flight and the styles of a fight by name, and the seed that plays each first: of the page for a calm piece, of the run for a style. */
const CALM_NAMES = { 'bloom-calm': 'the Bloom', 'synth-calm': 'synthesizers', 'piano-calm': 'the piano', 'title-calm': 'the title’s tune' };
const FIGHT_NAMES = { 'orchestra-fight': 'the orchestra', 'chase-fight': 'the chase', 'synth-fight': 'synthesizers' };
const first = (pieces, seed, label) => createTurns(pieces, createRng(seed).fork(label))();
const seedOf = (pieces, label, wanted) => { for (let seed = 1; ; seed++) if (first(pieces, seed, label) === wanted) return seed; };
const recorded = (name, when, calm, cues = [], length = 40, fight = null) => entry('Music', name, when, length, [[0, 'setMusic', fight ? seedOf(FIGHTS, 'music:fights', fight) : MUSIC_SEED, 'belt'], [0, 'setScene', { scene: 'sector', stage: SECTOR.calm }], ...cues], { music: true, recorded: seedOf(CALM, 'music', calm), fade: 1.5 });
const piece = (name, when, length, state, cues = [], from = 'belt') => entry('Music', name, when, length, [[0, 'setMusic', MUSIC_SEED, from], [0, 'setScene', state], ...cues], { music: true, fade: 1.5 });
const music = () => [
  ...CALM.map((calm) => recorded(`Calm flight, ${named(CALM_NAMES, calm.name, 'calm piece')}`, 'No enemy near: one of the four recorded pieces, another after every fight and after some two minutes of one calm (its first 40 seconds)', calm)),
  recorded('Calm flight, near something great', 'The same calm piece opens up near a planet, the dead ship or a giant ship (here from the 15th second to the 30th)', CALM[0], [[15, 'setNear', true], [30, 'setNear', false]]),
  ...FIGHTS.map((fight) => recorded(`An ordinary fight, ${named(FIGHT_NAMES, fight.name, 'style of a fight')}`, 'One of the three styles, another each fight, from calm to calm, one layer a bar: enemies come (8 s), it grows (11, 17, 23 and 30 s), your hull is nearly gone (42 s) and mended (50 s), the last enemy falls (58 s)', CALM[0], [
    [8, 'setScene', { scene: 'sector', stage: SECTOR.middle }], ...[[11, 1], [17, 2], [23, 3], [30, 4]].map(([at, level]) => [at, 'setHeat', level]), [42, 'setHurt', true], [50, 'setHurt', false], [58, 'endMusic', true, null], [58, 'setScene', { scene: 'sector', stage: SECTOR.gate }]], 80, fight)),
  ...ENVIRONMENTS.flatMap((env) => SCENES.sector.stages.map((_, stage) => {
    const [label, when] = named(STAGES.sector, stage, 'stage of a sector');
    return piece(`${named(ENVIRONMENT_NAMES, env, 'environment')}, ${label}`, `${when}, in this kind of sector, when the music folder is missing (each sector varies the tune)`, 21, { scene: 'sector', stage }, [], env);
  })),
  ...[...bossMusic(), ...raidMusic(), ...battleMusic(), ...duelMusic(), ...incursionMusic()].map(([name, when, state]) => piece(name, when, 21, state)),
  recorded('The title', 'Your first click or key: harp, far violins and a horn, once each time you open the game', CALM[0], [[0, 'setScene', null], [0, 'setPlace', 'title']], 46),
  recorded('The hangar', 'Between runs, and docked at your base: piano and cellos over a slow pulse (here after the title’s piece, which plays out first, some 50 seconds)', CALM[0], [[0, 'setScene', null], [0, 'setPlace', 'hangar']], 90),
  recorded('Taking off', 'The chase round your base, and its way into calm flight (here from the 5th second to the 20th)', CALM[0], [[5, 'setPlace', 'launch'], [20, 'setPlace', null]], 35),
  recorded('The star map and hyperspace', 'You jump: it gathers, runs for as long as you read the map, and lets you out into calm flight (here from the 6th second to the 15th)', CALM[0], [[6, 'setPlace', 'jump'], [15, 'setPlace', null]], 30),
  recorded('The run is over', 'You are lost: a high note at the blow, then the piano alone, under the summary and till you leave it (here from the 5th second)', CALM[0], [[5, 'setScene', null], [5, 'setPlace', 'over']], 40),
  recorded('The run is won', 'The story’s last page: the theme played once, and the star map’s music after it (here from the 5th second)', CALM[0], [[5, 'setPlace', 'won']], 45),
  ...PLAYABLE_SIDES.map((side) => piece(`A fight lost to the ${named(SIDE_NAMES, side, 'side')}`, 'A battle or a duel is lost: the winner’s tune alone over one low note', 13, { scene: BOSS_SCENES[side], stage: 0, theirs: side }, [[5, 'endMusic', false, side], [5, 'setScene', null]])),
  piece('An objective lost', 'What you were sent to guard or do is lost: one low note, no tune', 13, { scene: 'sector', stage: SECTOR.middle }, [[5, 'endMusic', false, null], [5, 'setScene', null]]),
  piece('Won', 'A boss, a battle, a duel, a last wave or a mission is won, or a raided capital ship breaks up: the drums stop and three chords bring it home', 15, { scene: 'iron', stage: 2, theirs: 'hegemony' }, [[5, 'endMusic', true, null], [5, 'setScene', { scene: 'sector', stage: SECTOR.calm }]]),
  piece('A wave cleared', 'The last of a wave falls: the drums fill to the bar line, and the quiet follows', 9, { scene: 'sector', stage: SECTOR.middle }, [[4, 'drumFill'], [4, 'setScene', { scene: 'sector', stage: SECTOR.calm }]]),
  piece('Your hull nearly gone', 'Your hull is at a quarter or less in a fight: the music goes under water and your heart beats', 12, { scene: 'sector', stage: SECTOR.middle }, [[4, 'setHurt', true]]),
];

/** The Swarm's, as they come in its fight (audio/swarmear.js): the held ones in their pieces. */
function swarm() {
  const hum = (at, seconds, share, from = 1, to = from) => [at, 'swarmHum', { seconds, share, from, to }], hums = (at, n, share) => Array.from({ length: n }, (_, i) => hum(at + i, 1, share));
  const place = (side, near = 0.7) => ({ near, side, level: 1, theirs: true }), round = (i, n) => place(Math.sin((i / n) * 2 * Math.PI)); // one of `n` places round you
  const { ship: { cannon }, cage, spear, drill, wall, guns, run: dive, stage } = SWARM, shut = cage.hold - 0.8, [shots] = stage.shots, [missiles] = stage.missiles; // (as it fights with all three command drones)
  return [
    entry('The Swarm', 'The drones, all of them', 'They are near you: one hum for all of them, louder the nearer', 6.4, hums(0, 6, 1)),
    entry('The Swarm', 'The drones, few left', 'The same hum with one in five left: its weight is gone', 6.4, hums(0, 6, 0.2)),
    entry('The Swarm', 'Changing shape', 'A command drone gives the order: three radio ticks, and the hum bends up and settles as they lock in', 6.6, [...hums(0, 2, 1), [2, 'swarmOrders'], hum(2, 1.21, 1, 1, 1.5), hum(3.21, 0.99, 1, 1.5, 1), ...hums(4.2, 2, 1)]),
    entry('The Swarm', 'The wall lighting, and firing', 'The guns of the wall in front of you light, then all fire at once', 2 * wall.every, [0, wall.every].flatMap((at) => [[at, 'wallLights', wall.tell], [at + wall.tell, 'wallCracks']])),
    entry('The Swarm', 'The ring’s guns', 'Drones ring you: a tap as each gun lights, from where it is, and its bolt half a second after', 2 * guns.sweep + 1, Array.from({ length: 2 * shots }, (_, i) => [[i * guns.sweep / shots, 'droneTap', round(i, shots)], [i * guns.sweep / shots + guns.tell, 'droneShot', round(i, shots)]]).flat()),
    entry('The Swarm', 'A stream diving on you', 'One of its streams straightens at you, then lets its missiles go', 3, [[0, 'streamDives'], ...Array.from({ length: missiles }, (_, i) => [dive.lead + i * 0.45, 'rackDrops'])]),
    entry('The Swarm', 'The spear', 'The hum falls away, half a second of nothing, and it charges', spear.tell + 5, [...hums(0, 2, 1), [2, 'spearDraws', spear.tell], ...Array.from({ length: 5 }, (_, i) => [2 + spear.tell + i * 0.5, 'spearRoars', i === 0])]),
    entry('The Swarm', 'The cage closing, and shut', 'They close round you from every side; in the last two seconds every gun is lit', cage.hold + 1, [...Array.from({ length: Math.floor((cage.hold - 0.3) / 0.5) }, (_, i) => i * 0.5).flatMap((t) => [-1, 1].map((side) => [t, 'cageCloses', Math.min(1, t / shut), t > cage.hold - cage.all, place(side * (1 - 0.6 * Math.min(1, t / shut)), 0.9)])), [cage.hold - 0.3, 'cageShuts']]),
    entry('The Swarm', 'The drill', 'It winds up and comes after you; from the fourth second it is going through a rock', drill.tell + 5, [[0.2, 'drillWinds', drill.tell], ...Array.from({ length: 9 }, (_, i) => [0.2 + drill.tell + i * 0.5, 'drillTurns', i > 5])]),
    entry('The Swarm', 'The drone cannon', 'Its warship draws some of its drones together into a gun, it lights, and throws four of them; two burst near you', cannon.forms + cannon.swings + cannon.gathers + 4.5, [[0.2, 'cannonDraws', cannon.forms], [0.2 + cannon.forms + cannon.swings, 'wallLights', cannon.gathers], ...[0, 1, 2, 3].map((i) => [0.2 + cannon.forms + cannon.swings + cannon.gathers + i * cannon.gap, 'cannonThrows']), ...[0, 1].flatMap((i) => [[4.9 + 0.8 * i, 'clampsBlink'], [5.45 + 0.8 * i, 'shockBursts']])]),
    twice('The Swarm', 'Some mean to clamp on', 'A few of them blink, before they come for your hull', 'clampsBlink'),
    twice('The Swarm', 'One takes hold', 'A drone clamps on to your hull', 'clampTakes'),
    twice('The Swarm', 'Shaken off', 'You boost or roll, and they let go', 'clampsOff'),
    twice('The Swarm', 'Called back to defend', 'You hurt a command drone to half its hull, and the rest rush back to cover it', 'swarmRallies'),
    run('The Swarm', 'A drone hit', 'You hit a drone', 6, 0.2, 'droneSnap'),
    entry('The Swarm', 'A hole torn', 'One blow of yours takes three drones or more', 2.6, [0, 1.2].flatMap((at) => [[at, 'droneSnap'], [at, 'droneRip']])),
    twice('The Swarm', 'Loose drones lighting up to ram', 'A command drone has fallen, and a burst of its drones lights up to ram you', 'burstLights'),
    entry('The Swarm', 'Loose drones diving, and striking', 'A burst lights up and goes by you; the next one strikes', 5.4, [[0, 'burstLights'], [1.5, 'burstDives', false], [2.8, 'burstLights'], [4.3, 'burstDives', true]]),
    entry('The Swarm', 'Its end', 'You destroy the last command drone: the hum winds down and stops', 5.4, [...hums(0, 2, 0.4), [2, 'swarmStops', true]]),
    twice('The Swarm', 'A command drone falling', 'One of the three goes down, and its drones’ lights go out: the hum sags', 'swarmStops', false),
    twice('The Swarm', 'The launch ship arriving', 'The ship that brings the drones jumps in', 'launchShipIn'),
    entry('The Swarm', 'The launch ship’s racks emptying', 'It throws its drones out, rack after rack down its side', 3.8, [0, 1, 2].map((i) => [i * 1.18, 'rackEmpties', 0.91, place(0.6 * (i - 1))])),
    twice('The Swarm', 'The launch ship leaving', 'Empty, it jumps away', 'launchShipOut'),
  ];
}

/** The held sounds of flight. */
const flying = () => [
  entry('Flying', 'Your engine', 'All the time you fly', 4, frames(0, 4, 'setEngine', () => [0.6, false]), { fade: 0.4 }),
  entry('Flying', 'Your engine at full boost', 'While you boost', 4, frames(0, 4, 'setEngine', () => [1, true]), { fade: 0.4 }),
  twice('Flying', 'Boost kicking in', 'You start boosting', 'boost', true),
  twice('Flying', 'Boost cutting out', 'You stop boosting', 'boost', false),
  entry('Flying', 'The Starwake’s chord', 'All the time you fly the Starwake: one low chord under its engine that opens as you speed up, widest in a boost. For the owner to hear', 9, [...frames(0, 4, 'setChord', (p) => [p, false]), ...frames(4, 3, 'setChord', () => [1, true]), ...frames(7, 2, 'setChord', () => [null, false])]),
  entry('Flying', 'Wind', 'Flying fast in a planet’s air', 4.5, [...frames(0, 3.2, 'setWind', () => [0.8]), ...frames(3.2, 1.2, 'setWind', () => [0])]),
  entry('Flying', 'A comet’s trail', 'Flying in or near a comet’s trail: a low cold rush, louder as you near it. For the owner to hear', 6.5, [...frames(0, 2.5, 'setWind', (p) => [RUSH * p]), ...frames(2.5, 1.5, 'setWind', () => [RUSH]), ...frames(4, 2, 'setWind', (p) => [RUSH * (1 - p)])]),
  twice('Flying', 'A dead ship groaning', 'You come close to the hull of a dead ship: twice at most', 'hullGroan'),
  entry('Flying', 'A burner’s fire near you', 'On your own ground as a Bloom pilot', 4.5, [...frames(0, 3.2, 'setBurner', () => [1]), ...frames(3.2, 1.2, 'setBurner', () => [0])]),
  entry('Flying', 'The guns of a battle on the ground', 'Far off, then over the line, then away', 8, [...frames(0, 3, 'setGuns', () => [1, 0]), ...frames(3, 3.5, 'setGuns', () => [1, 1]), ...frames(6.5, 1.5, 'setGuns', () => [0, 0])]),
  entry('Flying', 'A solar flare round you', 'While you are in a star corona’s flare, burning', 4.5, [...frames(0, 3.2, 'setFlare', () => [true]), ...frames(3.2, 1.2, 'setFlare', () => [false])]),
  twice('Flying', 'A close call', 'You pass just off a hull without touching it, or a missile misses you', 'closeCall', { near: 1, side: 1, level: 1 }),
  twice('Flying', 'Into or out of a planet’s air', 'You cross a planet’s atmosphere (also an Ironmaw’s engines)', 'heatRoar'),
];

/** Every attack of a Devilfish: its warning, and what it does. */
function devilfish() {
  const { ripple, drill, horns, lance, whip, cross, breach, noose, shears, wrap } = RAY;
  const one = (name, when, seconds, cues) => entry('The Devilfish', name, when, seconds, cues), each = (from, n, gap, sound) => Array.from({ length: n }, (_, i) => [from + i * gap, sound]);
  return [
    one('Ripple', 'A wing’s guns light one by one and stay dark at one, then fire in that order', 2.4, [[0, 'rayLights', ripple.tell, 3], ...each(ripple.tell, 6, ripple.step, 'rayGun')]),
    one('Drill', 'It rolls in at you, both wings firing', 4.2, [[0, 'rayRolls', drill.tell], ...each(drill.tell, 10, 0.24, 'rayGun')]),
    one('Horns', 'Its horns swing wide, and shut on you', 2.4, [[0, 'rayOpens', horns.tell], [horns.tell + horns.shuts, 'raySnaps']]),
    one('Held', 'Its horns have hold of you', 2, [[0, 'raySnaps'], [0, 'rayHolds']]),
    one('Lance', 'You sit behind its tail: a line follows you, stops, and it fires down it', 3, [[0, 'rayEye', lance.tell, lance.tell - lance.fix], [lance.tell, 'rayLance']]),
    one('Whip', 'Its tail is drawn back, and lashes a ribbon of fire', 3.6, [[0, 'rayCoils', whip.tell], ...each(whip.tell, 12, 0.15, 'rayLash')]),
    one('Cross', 'Both wings swing forward, and fire three walls with holes in them', 4.2, [[0, 'rayWings', cross.tell], ...each(cross.tell, cross.walls, cross.apart, 'rayWalls')]),
    one('Breach', 'It dives under you, and comes up through where you were', 4.4, [[0, 'rayDives', breach.tell, breach.rises]]),
    one('Noose', 'It draws a ring of fire round you, and the ring shuts', 6, [[0, 'rayBurns', noose.tell], [2, 'rayTightens', noose.tight], [2 + noose.tight, 'rayTight']]),
    one('Shears', 'A beam from each horn, closing on you', 3.6, [[0, 'rayWhets', shears.tell], [shears.tell, 'rayShears', shears.does]]),
    one('Its great move', 'It rolls on its side with everything lit, comes at you, and shuts all of itself on where you were', 6, [[0, 'rayCalls', wrap.tell], [wrap.tell + 1, 'rayShuts']]),
  ];
}

/** Every sound of the game, one entry a file. */
export function catalogue() {
  return [
    ...PRIMARY_IDS.flatMap(primary),
    run('Your guns', 'Arc caster, leaping on', 'Your arc leaps to the next ship', 4, 0.17, 'arcLeap'),
    twice('Your guns', 'Ricochet gun, a slug glancing off', 'A slug bounces on to another ship', 'ricochet'),
    run('Your guns', 'Ironclad turrets', 'An Ironclad’s turrets fire', 4, 1 / (2 * FLANK.rate), 'turretShot'),
    run('Your guns', 'Two guns, the Compact’s half', 'The blue gun beside you fires', 4, 1, 'twinShot', 0),
    run('Your guns', 'Two guns, the Hegemony’s half', 'The amber gun beside you fires', 4, 1, 'twinShot', 1),
    twice('Your guns', 'Two guns, their blast', 'Both have hit the same enemy', 'twinBlast'),
    run('Your guns', 'Grafter, a stolen Repeater', 'A gun your Grafter has stolen fires', 4, STOLEN.repeater.every, 'stolenShot', false),
    run('Your guns', 'Grafter, a stolen Cannon', 'A cannon your Grafter has stolen fires', 5, STOLEN.cannon.every, 'stolenShot', true),
    twice('Your guns', 'Grafter’s tendril, taking hold', 'Your Grafter takes hold of a gun', 'tendril'),
    entry('Your guns', 'Grafter’s tendril, pulling', 'It pulls at a bigger ship’s gun', 2, Array.from({ length: 11 }, (_, i) => [i * 0.13, 'tendrilCreak', i / 11])),
    twice('Your guns', 'Grafter, a stolen gun takes root', 'The gun it tore off grows on it', 'gunGrown'),
    twice('Your guns', 'Grafter, a gun eaten', 'It has no place left for the gun and eats it', 'gunEaten'),
    run('Your guns', 'Squadmates’ and drones’ guns', 'Your wingmates, your fleet or a drone fire: quieter than yours', WING_GUN.rate * BURST_TIME, 1 / WING_GUN.rate, 'blaster', 0, { level: 0.4, theirs: true }),
    ...SECONDARY_IDS.flatMap(secondary),
    twice('Missiles and secondaries', `${ITEMS.swarm.name}, a target marked`, 'Your swarm pod paints an enemy', 'paint'),
    twice('Missiles and secondaries', 'Mine dropper, a mine waking', 'A mine arms or goes after someone', 'mineArm'),
    ...ABILITY_IDS.map((id) => twice('Abilities', ITEMS[id].name, 'You use it', id)),
    twice('Abilities', 'Starfall', "The Starwake's own ability begins: its shots start to hang", 'starfall'),
    twice('Abilities', 'Starfall, let go', 'Its shots all fall at once', 'starfallGo'),
    ...modules(),
    twice('Modules and shields', 'Switchblade, wings folding', 'Its wings snap back: a boost, or flat out', 'wingsFold'),
    entry('Modules and shields', 'Switchblade, wings opening', 'Its wings swing open, on the brake or under easy throttle, and lock', 2.4, [0, 1.2].flatMap((at) => [[at, 'wingsOpen'], [at + 0.45, 'wingsLock']])),
    twice('Modules and shields', 'Cloak dropping', 'Your cloak ends', 'uncloak'),
    twice('Modules and shields', `${ITEMS.nova.name} breaking`, 'Your nova shield breaks', 'nova'),
    twice('Modules and shields', `${ITEMS.refractor.name} turning a shot back`, 'A bolt is turned back', 'refract'),
    ...hits(),
    entry('Hits', 'A breach leaping from ship to ship', 'A penetration missile’s breach leaps on: a higher ping for each ship', 3, [0, 1.5].flatMap((at) => [0, 1, 2, 3, 4].map((link) => [at, 'breach', link]))),
    twice('Hits', 'A breach', 'A penetration missile breaches its target (also an ovarch’s acid, and the Bloom claiming a wreck)', 'breach', 0),
    twice('Blasts and kills', 'A small burst', 'A rock, a mine or a shell goes off', 'explosion', 0.6),
    twice('Blasts and kills', 'A fighter blowing up', 'A small ship dies', 'explosion', 4),
    twice('Blasts and kills', 'A big ship blowing up', 'A larger ship dies', 'explosion', 12),
    twice('Blasts and kills', 'A boss blowing up', 'A boss dies', 'explosion', 66),
    ...[[false, 'Your kill', 'You destroy a ship: two knocks under its blast'], [true, 'Your kill, the last of a wave', 'Your kill clears the wave']].map(
      ([last, name, when]) => entry('Blasts and kills', name, when, 4.4, [0, 2].flatMap((at) => [[at, 'explosion', 4], [at, 'killed', last]]))),
    twice('Blasts and kills', 'An ovarch’s sac bursting', 'A sac bursts or is laid open', 'sacBurst'),
    ...[['single', 'one glob'], ['fan', 'five in a row'], ['string', 'six in a string'], ['ring', 'a ring of eight'], ['curtain', 'a curtain']].map(
      ([name, shape]) => twice('Enemy fire', `An ovarch spitting ${shape}`, 'An ovarch spits acid', 'acidGulp', name)),
    twice('Enemy fire', 'An ovarch’s jets', 'An ovarch hisses three jets of acid', 'acidJets'),
    twice('Enemy fire', 'A Prism’s crystals', 'The Splinter throws a volley', 'crystals'),
    twice('Enemy fire', 'A Prism’s thin lance', 'The Lancer fires', 'glassShot', false),
    twice('Enemy fire', 'A Prism’s thick lance', 'The three fire as one, or the Guard sends a shot on', 'glassShot', true),
    twice('Enemy fire', 'A Prism’s boosted shot broken', 'You hit the Guard hard enough as it glows', 'boostBroken'),
    twice('Enemy fire', 'A Maelstrom’s arms swinging', 'Its arms swing open or shut', 'armsGear'),
    twice('Warnings', 'A Maelstrom drawing its orbs in', 'Beams are coming', 'orbsDrawn', 1.5),
    twice('Warnings', 'A Maelstrom’s beam lines', 'Its beams’ lines are laid, a crackle for each wild one', 'beamLines', 3),
    twice('Enemy fire', 'A Maelstrom’s beams', 'Its beams fire', 'beamsHum'),
    twice('Blasts and kills', 'A spore cloud breaking open', 'A spore pod bursts', 'spores'),
    ...Object.keys(FOES).map((kind) => { const [name, when, n, gap] = named(FOE_NAMES, kind, 'enemy gun'); return run('Enemy fire', name, when, n, gap, 'foe', kind); }),
    ...warnings(),
    ...bosses(),
    twice('Warnings', 'An Arsenal opening a frame', 'A frame of its launch doors begins to swing up', 'doorsOpen'),
    twice('Warnings', 'An Arsenal’s torpedo', 'A torpedo leaves its deck', 'torpedoRun'),
    twice('Warnings', 'A destroyer’s rail gun winding up', 'Its great gun whines before it fires', 'destroyerWhine', 2.6),
    twice('Enemy fire', 'A destroyer’s rail gun firing', 'The slug leaves the gun', 'destroyerCrack'),
    twice('Warnings', 'A destroyer’s charge leaving', 'The charge drops from its chute, its fuse running', 'destroyerDrop', 1.5),
    twice('Blasts and kills', 'A destroyer’s ring going out', 'The charge bursts into a ring', 'destroyerThump'),
    twice('Enemy fire', 'A destroyer’s big missile opening', 'It opens into six', 'destroyerPops'),
    twice('Warnings', 'A destroyer’s hatches opening', 'Its hatches lift in pairs before the salvo', 'destroyerKnocks', 1.2),
    twice('Enemy fire', 'A destroyer’s missile jumping', 'A missile of its salvo jumps ahead', 'destroyerTick'),
    twice('Warnings', 'A destroyer’s great hatch opening', 'Before the penetrating missile', 'destroyerNote', 1.6),
    twice('Warnings', 'A destroyer’s dish turning your missile', 'Its dish comes to life', 'destroyerHum', 1.2),
    twice('Warnings', 'Your radar jammed', 'A destroyer jams it, said again as long as it lasts', 'destroyerStatic'),
    twice('Warnings', 'An Arsenal’s doors jamming', 'Nearly broken, its doors jam open', 'doorsJam'),
    twice('Blasts and kills', 'A full frame blowing', 'You blow a frame with missiles still in it', 'frameBlows', true),
    twice('Blasts and kills', 'An empty frame blowing', 'You blow a frame that has fired', 'frameBlows', false),
    twice('Blasts and kills', 'An Arsenal’s back breaking', 'An Arsenal is destroyed', 'arsenalEnds'),
    twice('Warnings', 'A Storm Fort laying gas', 'Its gas follows you, and lightning follows the gas', 'gasLaid', 1.5),
    twice('Enemy fire', 'A Storm Fort’s bolt striking', 'Lightning runs down the gas', 'boltStrikes', false),
    entry('Warnings', 'A Storm Fort’s chain lightning', 'Its gas feels its way from you to whoever is near, then lightning runs all of it', 3.7, [[0, 'gasFeels', 2.55], [2.55, 'chainRuns']]),
    twice('Enemy fire', 'A Storm Fort’s arc striking', 'An arc crosses the lane inside its ring', 'boltStrikes', true),
    twice('Warnings', 'A Storm Fort’s spear gun glinting', 'A spear gun is on you and about to fire', 'gunGlints'),
    twice('Enemy fire', 'A Storm Fort’s dart leaving', 'A spear gun fires its dart, the wire running out after it', 'dartFlies'),
    twice('Hits', 'A Storm Fort’s dart going in', 'A dart is in you, and its wire takes the strain', 'dartIn'),
    run('Hits', 'A Storm Fort’s wire shocking', 'Each shock of a dart in you, and crossing a live wall', 6, 0.5, 'zapped'),
    twice('Hits', 'A Storm Fort’s wire snapping', 'You pull a wire past its reach, or shoot its gun away', 'wireSnaps'),
    twice('Enemy fire', 'A Storm Fort’s balls of lightning', 'A coil lets two balls of lightning go', 'ballsOut'),
    entry('Warnings', 'A ball of lightning nearing', 'A ball of lightning comes at you: it spits more often as it nears', 4.4, Array.from({ length: 12 }, (_, i) => [4 * (1 - (1 - i / 12) ** 1.7), 'ballCrackle'])),
    twice('Enemy fire', 'A Storm Fort’s rods leaving', 'Four rods leave their cradles to stand a wall across your way', 'rodsOut'),
    twice('Warnings', 'A Storm Fort’s wall going live', 'Current runs out along the wall', 'wallLive'),
    run('Warnings', 'A live wall near you', 'You are near a wall while it is live', 4, 1, 'wallBuzz'),
    twice('Blasts and kills', 'A Storm Fort’s rod breaking', 'You shoot a rod out of a wall, and all beyond it goes dead', 'rodBreaks'),
    entry('Warnings', 'A Storm Fort’s ring spinning up, and its surge', 'Its ring runs up and flings a surge off its rim', 5.6, [[0, 'ringSpins', 3], [3, 'surgeGoes']]),
    entry('Warnings', 'A Storm Fort’s furnace swelling, and its pulse', 'You stay long under its bubble: its furnace swells and throws you out', 3.2, [[0, 'furnaceSwells', 1.6], [1.6, 'pulseGoes']]),
    entry('Warnings', 'A Storm Fort’s Thunderhead', 'Its last stage: it lets go all its gas, lightning strikes in the cloud, and it is spent, and comes up again', 13, [[0, 'gasVents'], [3, 'gasLaid', 1.2], [4.2, 'thunderClaps'], [5.5, 'thunderClaps'], [6.5, 'stormGathers', 2.7], [9.2, 'greatStrike'], [9.8, 'fortSpent'], [11.4, 'fortWakes', 1.2]]),
    twice('Blasts and kills', 'A Storm Fort’s coil lost', 'You destroy one of its great coils', 'coilFalls'),
    twice('Blasts and kills', 'A Storm Fort’s bubble bursting', 'The last of its great coils is gone', 'bubbleBursts'),
    twice('Warnings', 'The Crescent coming', 'The Bloom’s cruiser jumps in', 'crescentCalls'),
    entry('Warnings', 'The Crescent’s thorns', 'A horn lights from its root to its tip, holds, and throws its thorns at you', 2.4, [[0, 'thornsLit'], [1.25, 'thornsThrown']]),
    entry('Warnings', 'A rogue cruiser’s lamps', 'Their light follows you, lies still and burns', 3.2, [[0, 'rogueLamps', 2.25], [2.25, 'rogueLampsBurn', 0.55]]),
    entry('Warnings', 'A rogue cruiser’s lightning', 'Its nose’s thread feels its way to you, then lightning runs down it', 3.8, [[0, 'rogueBolt', 2.7], [2.7, 'rogueBoltStrikes']]),
    entry('Warnings', 'A rogue cruiser’s thorns', 'A stolen gun lays a row of thorns and throws it', 2.4, [[0, 'rogueThorns', 1.25], [1.25, 'rogueThrown']]),
    entry('Warnings', 'A rogue cruiser’s acid gun', 'Its stolen gun fills and spits', 2.8, [[0, 'rogueSpit', 0.6], [0.6, 'rogueSpits', 1.8]]),
    entry('Warnings', 'A rogue cruiser’s great shot', 'A stolen great gun lays itself, fires, and its slug goes by you', 4.8, [[0, 'rogueGreat', 2.8], [2.8, 'rogueGreatFires'], [3.3, 'rogueSlugPasses']]),
    entry('Warnings', 'A rogue cruiser’s volley', 'Four lanes laid, then a shell down each, its right gun and its left by turns', 2.6, [[0, 'rogueVolley', 1.5], [1.5, 'rogueShellFires', 0], [1.67, 'rogueShellFires', 1], [1.84, 'rogueShellFires', 2], [2.01, 'rogueShellFires', 3]]),
    entry('Warnings', 'A rogue cruiser’s great rockets', 'Both muzzles light, two rockets leave and come at you', 2.8, [[0, 'rogueRockets', 0.7], [0.7, 'rogueRocketsAway', 2], [1.5, 'rogueRocketBurns'], [1.72, 'rogueRocketBurns'], [1.94, 'rogueRocketBurns'], [2.16, 'rogueRocketBurns']]),
    entry('Warnings', 'A rogue cruiser’s charge', 'It shuts, comes at you, and its two beams burn', 6.6, [[0, 'rogueCharge', 2.35], [1.45, 'rogueEngines', 4.9], [2.35, 'rogueBeamBurns', 4, 0], [2.35, 'rogueBeamBurns', 4, 1]]),
    twice('Hits', 'A rogue cruiser’s shock', 'Its lightning is in your hull, biting', 'rogueShock'),
    twice('Enemy fire', 'A rogue cruiser’s lamp burning a missile', 'One of its lamps burns your missile', 'rogueBurn'),
    entry('Warnings', 'The Crescent’s beam', 'It swings its bow on you, winds up, and fires one beam from where it stands; then it lies spent', 10, [[0, 'crescentTurns'], [3, 'crescentWinds'], [4.8, 'crescentFires'], [7.4, 'crescentSpent']]),
    entry('Warnings', 'The Crescent’s own brood', 'With no wreck to haul, three skimmers come out of its stern', 3.6, [[0, 'broodStirs'], [1.6, 'broodOut'], [2.15, 'broodOut'], [2.7, 'broodOut']]),
    entry('Warnings', 'The Bloom’s bulwark throws its flares', 'A missile comes at it: its lids lift and six flares go up', 1.7, [[0, 'bulwarkFlares']]),
    entry('Warnings', 'The Bloom’s bulwark sends its missiles', 'At your base: four small ones go up one after another, then land', 4.6, [[0, 'bulwarkMissile'], [0.5, 'bulwarkMissile'], [1, 'bulwarkMissile'], [1.5, 'bulwarkMissile'], [3, 'bulwarkHit'], [3.5, 'bulwarkHit'], [4, 'bulwarkHit']]),
    entry('Ships coming and going', 'The Bloom’s bulwark walking', 'Near by: its great walls come down two at a time', 3.4, [[0, 'wallTreads'], [0.85, 'wallTreads'], [1.7, 'wallTreads'], [2.55, 'wallTreads']]),
    entry('Ships coming and going', 'The Bloom’s digger rolling', 'Near by: its blades come down one after another, no two alike', 4.2, [1, 0.35, 0.7, 0.2, 0.55, 1].map((w, i) => [0.66 * i, 'diggerRolls', w])),
    entry('Ships coming and going', 'The Bloom’s digger cutting itself down', 'It tips blades first and saws into the ground', 2.4, Array.from({ length: 6 }, (_, i) => [0.32 * i, 'diggerTears'])),
    entry('Warnings', 'The Bloom’s digger under the ground', 'On its way to your wall, under the ground', 3.4, Array.from({ length: 5 }, (_, i) => [0.6 * i, 'diggerGrinds'])),
    twice('Warnings', 'The Bloom’s digger breaking out', 'It comes up through the ground inside your wall', 'diggerBreaks'),
    entry('Warnings', 'The Bloom’s digger drilling', 'It saws into a building or a gun, higher the longer it is at it', 8.6, Array.from({ length: 16 }, (_, i) => [0.5 * i, 'diggerDrills', i / 16])),
    entry('Ships coming and going', 'The Bloom’s digger thrown out', 'A blast near its place throws it out of the ground, and it lands', 1.9, [[0, 'diggerThrown'], [1, 'diggerLands']]),
    entry('Warnings', 'The Bloom’s sky guard lighting its gun', 'The light gathers in its bore: it fires as this ends', 3, [[0, 'guardLights'], [1.6, 'guardLights']]),
    entry('Warnings', 'The Bloom’s sky guard at a ship', 'Four small shells, one after another', 1.2, [0, 1, 2, 3].map((i) => [0.12 * i, 'guardFlak'])),
    twice('Warnings', 'The Bloom’s sky guard at the ground', 'One heavy slug at the base', 'guardSlug'),
    twice('Blasts and kills', 'The Bloom’s digger broken', 'Its five blades come apart and fall', 'diggerDies'),
    twice('Enemy fire', 'The Crescent throwing a line', 'A winch throws its line at a wreck', 'lineThrown'),
    twice('Enemy fire', 'A line taking hold', 'The line has a wreck, and a cage closes round it', 'lineHeld'),
    twice('Hits', 'A line lost', 'You shoot a winch off, and its line parts', 'lineLost'),
    twice('Warnings', 'The Crescent’s cradle shutting', 'A wreck goes in, and its lids lift one after another toward the stern', 'cradleShut'),
    twice('Warnings', 'The Crescent’s gate opening', 'What it woke comes out of its stern', 'raiderOut'),
    twice('Enemy fire', 'A woken raider clear of the gate', 'Its engines catch, and it comes for you', 'raiderClear'),
    entry('World', 'Communion, the sky opening', 'The black sky opens its eyes: your own noise is drawn away', 1, [[0, 'communionOpens']]),
    entry('World', 'Communion, one breath', 'Under all of it, in for three seconds and out for three', 1, [[0, 'communionBreath']]),
    entry('World', 'Communion, a name', 'Three voices say one name, slowed, none quite together', 1, [[0, 'communionName', 1, 3]]),
    entry('World', 'Communion, a voice that is not there', 'The hint in the rounds before it', 1, [[0, 'communionHint']]),
    entry('World', 'Communion, your guns from behind a wall', 'Till the first tear your own noise is dull; then it is plain again', 4, [[0, 'setMuffled', true], ...[1.6, 1.8, 2, 2.2].map((t) => [t, 'blaster', 0]), [2.8, 'setMuffled', false], ...[3.2, 3.4, 3.6].map((t) => [t, 'blaster', 0])]),
    entry('World', 'Communion, the sky tearing', 'You hit the one that is real, and a strip of the sky comes away', lasts('communionTears', []) + 0.4, [[0, 'communionTears']]),
    entry('World', 'Communion, the light', 'The third hit: a silence, then every eye at once, one chord', lasts('communionLight', []) + 0.4, [[0, 'communionLight']]),
    twice('Warnings', 'An Organ’s horns filling', 'Its great horns shudder: sound leaves them in a second', 'hornsSwell', 'horns'),
    twice('Warnings', 'An Organ’s horns and satellites filling', 'Its horns and its docked satellites shudder together', 'hornsSwell', 'chord'),
    twice('Warnings', 'An Organ’s satellites filling', 'You are too near its great horns: its satellites shudder alone', 'hornsSwell', 'satellites'),
    twice('Enemy fire', 'An Organ’s great sound leaving', 'The blast leaves its great horns', 'soundLeaves', true),
    twice('Enemy fire', 'An Organ’s satellites’ sound leaving', 'Its satellites sound alone', 'soundLeaves', false),
    twice('Enemy fire', 'An Organ’s side jets', 'Its jets catch it as its own blast shoves it back', 'jetsCatch'),
    entry('Warnings', 'An Organ’s satellite seeking', 'A loose satellite starts to shudder: it is finding where you will be', 1, [[0, 'satelliteSeeks', 0.5]]),
    entry('Warnings', 'An Organ’s satellite with its aim', 'It has its spot: move now, it sings in half a second', 1, [[0, 'satelliteAims', 0.5]]),
    twice('World', 'An Organ’s keel opening', 'The doors under it grind back: guards are coming, and it is open to your shots', 'keelOpens'),
    twice('World', 'An Organ’s guards riding out', 'Five of them go down their rails at once', 'railsRun'),
    twice('World', 'An Organ’s guard ringing', 'Its own sound has gone over a guard, which fires twice as fast for a while', 'guardRings'),
    twice('Warnings', 'An Anvil’s shell due', 'An Organ’s heavy guard is about to throw a shell', 'shellDue'),
    entry('Warnings', 'Your violet self closing in', 'It comes up your own way behind you: its engine’s beat nears and quickens', 4, Array.from({ length: 12 }, (_, i) => [[0, 0.6, 1.15, 1.66, 2.12, 2.53, 2.9, 3.22, 3.5, 3.73, 3.92, 4.1][i], 'violetNears', Math.min(7, Math.floor(i * 0.7))])),
    entry('Warnings', 'An Organ’s sound nearing', 'A front of sound comes at you: its hum climbs as it nears', 1.9, Array.from({ length: 8 }, (_, i) => [i * 0.2, 'soundNears', Math.floor(i * 0.75)])),
    twice('Hits', 'Your hull ringing', 'An Organ’s sound goes through your ship', 'hullRings', 1),
    ...devilfish(),
    ...gateSounds(entry),
    twice('Warnings', 'A Ghost fading', 'Its masts latch up, its veil runs down it and its engines go out', 'ghostFades'),
    run('Warnings', 'A Ghost in the dark', 'It hums where it is, while it cannot be seen', 4, 1.2, 'ghostHum'),
    twice('Warnings', 'A Ghost kicking in the dark', 'It fires its cold engines for a moment and leaves a wisp', 'ghostCough'),
    entry('Warnings', 'A Ghost about to strike, and its wall of shells', 'It comes out of the dark at you', 2.4, [[0, 'ghostRises', 1.2], [1.2, 'ghostWall']]),
    entry('Warnings', 'A Ghost gathering to jump, and its jump', 'You hold it under fire, and a light opens where it will come out', 1.6, [[0, 'ghostGathers', 0.7], [0.7, 'phaseblink']]),
    run('Warnings', 'A Ghost on your tail', 'It is behind you, close', 5, 0.6, 'ghostBehind'),
    twice('Warnings', 'A Ghost’s nose guns warming', 'It is behind you and about to fire', 'ghostWarms'),
    twice('Warnings', 'A Ghost overshooting you', 'You shook it off, and it goes by you', 'ghostPasses'),
    twice('Blasts and kills', 'A false ghost tears', 'Any shot hits one of the two that come out of the dark beside a Ghost', 'ghostTears'),
    twice('Blasts and kills', 'A Ghost forced out of the dark', 'You hit it hard enough while it cannot be seen', 'ghostForced'),
    twice('Blasts and kills', 'A Ghost’s end', 'You shoot it down', 'ghostEnds'),
    twice('Warnings', 'An airfield scrambling', 'You come within 400 of one, or hit it, on a planet', 'airfieldScramble'),
    twice('World', 'A fighter down an airfield’s strip', 'One of its reserve takes off', 'airfieldRun'),
    twice('Warnings', 'Your town’s sirens', 'An attack on your base begins', 'townSiren'),
    twice('World', 'A rocket over your town', 'It feasts for an attack you won: over it, in View city and on a visit', 'rocket'),
    twice('World', 'A vehicle of your Garage waking', 'The alarm at your base, with a Garage', 'motorWakes'),
    run('World', 'A vehicle of your Garage driving', 'On its way to its post, or home', 4, 2.2, 'motorRolls'),
    twice('World', 'Your Garage’s lift', 'One drives off it, or is brought up on it for repair', 'garageLift'),
    twice('World', 'Your gate opening or shutting for them', 'Before the first drives out, and behind the last', 'garageGate'),
    run('World', 'The diving warship hunting you', 'It is under the sea, on an ocean planet, and after you', 3, 2.7, 'diverPings'),
    twice('Warnings', 'The diving warship turning on you', 'You hit it, or came near it', 'diverWakes'),
    twice('World', 'The diving warship going down', 'The sea closes over it', 'diverDives'),
    entry('Warnings', 'The diving warship coming up', 'The sea boils where it will rise', 5.8, [[0, 'diverBoils', 2.5], [2.5, 'diverRises']]),
    twice('Blasts and kills', 'The diving warship’s lids opening', 'Its vents are bare, and it can be hurt', 'diverOpens'),
    entry('Warnings', 'The diving warship’s missiles', 'Its doors open, and they come up after you', 2.9, [[0, 'diverDoors', 1.2], [1.2, 'diverSends'], [1.38, 'diverSends'], [1.56, 'diverSends']]),
    entry('Warnings', 'The diving warship’s spouts', 'The sea swells under you, then goes up', 3.5, [[0, 'diverSwells', 1.4], [1.4, 'diverSpouts']]),
    entry('Warnings', 'The diving warship’s heavy shells', 'Its gun houses come round on you, and fire', 4, [[0, 'diverLays', 1.5], ...[0, 0.2, 0.4, 0.6].map((at) => [1.5 + at, 'diverShot'])]),
    entry('Warnings', 'The diving warship’s small guns', 'You are near it', 1.6, [[0, 'diverTurns'], ...[0, 0.12, 0.24, 0.36, 0.48].map((at) => [0.5 + at, 'diverGuns'])]),
    entry('Warnings', 'The diving warship’s steam', 'Its lids shut on its vents, and steam bursts out round them', 3.7, [[0, 'diverShuts', 1.6], [1.6, 'diverSteams']]),
    twice('Blasts and kills', 'One of the diving warship’s gun houses', 'You shoot it out', 'diverHouse'),
    entry('Blasts and kills', 'The diving warship sinking', 'You destroy its core', 7.6, [[0, 'diverSinks']]),
    twice('Warnings', 'A warden coming up', 'You come within 500 of one, or shoot it, on a planet', 'wardenRises'),
    entry('Warnings', 'A striker’s line and its shot', 'A Bloom striker shows you the line it will fire along, then fires', 2.2, [[0, 'strikeLine', 1.5], [1.5, 'strikeShot']]),
    entry('Warnings', 'A gunner’s lamps', 'Before a Bloom gunner opens fire on you', 1.2, [[0, 'gunnerLamps', 0.7]]),
    entry('Warnings', 'A shutter filling, opening and throwing back', 'A Bloom shutter is fuller by a step, a note higher each time; full, it comes at you, then opens and throws', 7, [[0, 'shutterFills', 0.25], [0.7, 'shutterFills', 0.5], [1.4, 'shutterFills', 0.75], [2.1, 'shutterFills', 1], [2.8, 'shutterRuns'], [4, 'shutterRuns'], [5.2, 'shutterOpens', 0.7], [5.9, 'shutterThrows']]),
    entry('Warnings', 'A warden’s lamps', 'Half a second before each of its bursts', 2.2, [[0, 'wardenLamps', 0.5], [1.4, 'wardenLamps', 0.5]]),
    entry('Warnings', 'A pod of the Bloom’s falling on your base', 'It comes in reach', 5.2, [[0, 'podFalls', 5]]),
    twice('Blasts and kills', 'A pod striking the ground', 'It lands outside your wall, and drills itself in', 'podLands'),
    twice('Warnings', 'A pod opening', 'Its soldiers are about to climb out', 'podOpens'),
    twice('Warnings', 'A pod leaving the great ship', 'In space over your base, its seat has lit and it is pushed off', 'podLetsGo'),
    entry('World', 'Soldiers of the Bloom near you', 'A few on the ground at your base, then a crowd', 8.4, [[0, 'packHum', 0.2], [4, 'packHum', 1]]),
    twice('World', 'A soldier out of a pod', 'One after another, as it stands open', 'podOut'),
    entry('Warnings', 'Great rockets on their rails', 'Their rails rise in a ground battle; then both go', 8.4, [[0, 'railsRise', 4], [4, 'greatRocket'], [5.6, 'greatRocket']]),
    entry('Warnings', 'An arc gun', 'Its horns fill in a ground battle, and it strikes', 2.5, [[0, 'arcFills', 1.5], [1.5, 'arcStrikes']]),
    entry('Warnings', 'A wave of theirs in the ground war', 'Engines in the haze as its breath begins', 9.6, [[0, 'waveEngines']]),
    entry('Warnings', 'A place of the ground war falling', 'The horn: yours, then theirs', 4.6, [[0, 'horn', true], [2.3, 'horn', false]]),
    entry('Warnings', 'An arc gun losing its mark', 'Whoever it filled for got away', 1.9, [[0, 'arcFills', 1.5], [1.2, 'arcDies']]),
    run('World', 'A great walker walking', 'Its feet come down near you, on a planet', 5, 1.1, 'walkerStep'),
    twice('Warnings', 'A great walker turning on you', 'You hit it, or came near it', 'walkerWakes'),
    entry('Warnings', 'A siege gun’s great shell', 'Its gun follows you, stops, and fires down its line', 5.4, [[0, 'walkerLays', 2.6], [1.9, 'walkerStops'], [2.6, 'walkerShot']]),
    entry('Warnings', 'A siege gun’s cone', 'Close before it: its shutters open, and it fires wide', 2.4, [[0, 'walkerShutters', 1.1], [1.1, 'walkerCone']]),
    twice('Blasts and kills', 'Two of a great walker’s turrets', 'They fire together at you', 'walkerGuns'),
    twice('Warnings', 'The Keep turning on you', 'You hit it, or came near it', 'walkerTolls'),
    entry('Warnings', 'The Keep’s flak', 'A ring closes where you are going, and shells burst in it', 3, [[0, 'walkerFinds', 1.3], [1.3, 'walkerFlak']]),
    entry('Warnings', 'The Keep’s missiles', 'Its crown opens, and three to five come round after you', 3.6, [[0, 'walkerCrown', 1.5], [1.5, 'walkerSends'], [1.64, 'walkerSends'], [1.78, 'walkerSends']]),
    entry('Warnings', 'The Keep’s wheel', 'All its guns level together, then swing round firing', 5.6, [[0, 'walkerWinds', 1.7], ...Array.from({ length: 30 }, (_, i) => [1.7 + i * 0.1, 'walkerWheel'])]),
    twice('Warnings', 'The gantry turning on you', 'You hit it, or came near it', 'walkerRails'),
    entry('Warnings', 'The gantry’s beam', 'A line stands to one side of you and stops, then the beam sweeps across', 5, [[0, 'walkerCharges', 2.5], [0.6, 'walkerStops'], [2.5, 'walkerSweeps']]),
    entry('Warnings', 'The gantry’s curtain', 'You are under its belly: its mouths light, and fire pours from them', 4, [[0, 'walkerBelly', 1.4], [1.4, 'walkerPours']]),
    entry('Warnings', 'The gantry’s rockets', 'You are before it: its rack opens, and ten come at once', 3.2, [[0, 'walkerRacks', 1.5], ...Array.from({ length: 10 }, (_, i) => [1.5 + i * 0.05, 'walkerRocket'])]),
    twice('Blasts and kills', 'One of the Keep’s guns, or the gantry’s', 'You shoot it out', 'walkerGunOut'),
    entry('Warnings', 'A great walker stamping', 'You are low near its feet: it draws one up and stamps', 3.4, [[0, 'walkerLifts', 1.3], [1.3, 'walkerStamps']]),
    twice('Warnings', 'A great walker’s hatches', 'You are over its back: two missiles are coming', 'walkerHatches'),
    entry('Warnings', 'A great walker’s core letting its fire out', 'You are near its open core', 3, [[0, 'walkerSwells', 1.3], [1.3, 'walkerVents']]),
    twice('Blasts and kills', 'A great walker’s knee', 'You shoot one out', 'walkerKnee'),
    twice('Blasts and kills', 'A great walker’s core opening', 'Three of its knees are gone', 'walkerOpens'),
    twice('Blasts and kills', 'A great walker falling', 'You destroy its core', 'walkerFalls', 2.8),
    ...swarm(),
    twice('Capital ships', 'A broadside', 'A capital ship fires its broadside', 'broadside'),
    twice('Capital ships', 'Broadside shells landing', 'Its shells strike a hull', 'broadsideHit'),
    twice('Capital ships', 'A section breaking off', 'A capital ship loses a section or its core is exposed', 'section'),
    twice('Capital ships', 'A capital ship breaking up', 'A capital ship is destroyed', 'capitalBreaks'),
    entry('Capital ships', 'Your base’s tower falling', 'Cairn is lost: it cracks, then comes down burst by burst', 4, [[0, 'section'], [0, 'lost'], ...Array.from({ length: 14 }, (_, i) => [0.2 + i * 0.22, 'explosion', 2 + (i % 3)])]),
    twice('Capital ships', 'A bay opening to scramble', 'A raided capital ship sends out fighters', 'siren'),
    twice('Capital ships', 'The Hive-ark arriving', 'The Hive-ark groans as it comes', 'groan', CAPITAL_ARRIVAL),
    ...arrivals(),
    twice('Ships coming and going', 'A dropship coming down', 'A dropship glides in to land its troops', 'dropship'),
    twice('Warnings', 'A stalker about to leap', 'It crouches before your wall and its jets light', 'jetsTell', 3.2),
    twice('Ships coming and going', 'A stalker leaping your wall', 'Its jets kick it over', 'jetLeap'),
    twice('Ships coming and going', 'A dropship\'s shield failing', 'It is shot through, or let go as the hold opens', 'shieldTears'),
    twice('Ships coming and going', 'A ship jumping away', 'One of your wing, a freighter you guarded, a rescued pilot, a courier or a beaten fleet’s ship leaves', 'departure', 'ship'),
    twice('Capital ships', 'A capital ship jumping away', 'It leaves for hyperspace', 'departure', 'capital'),
    ...yourJump(),
    twice('Ships coming and going', 'The Snare tearing you out of your jump', 'A jump trap pulls you out of the tunnel', 'snareTear'),
    ...['compact', 'hegemony', 'rogue'].map((side) => twice('Warnings', `Caught by the Snare, ${named(SIDE_NAMES, side, 'side')}`, 'You drop out in front of a jump trap that side built: its lines bite, then its klaxon', 'snared', side)),
    entry('Warnings', 'The Snare’s lines on you', 'The Snare holds you: a note drops out with each line you cut', 5.5,
      [3, 2, 1, 0].flatMap((whole, i) => frames(i * 1.2, 1.2, 'setSnare', () => [whole]))),
    ...flying(),
    twice('Pickups and the bay', 'Picking up a drop', 'You collect a drop or a supply, use a shield cell, beacon, decoy or scanner', 'pickup', 'hull'),
    twice('Pickups and the bay', 'Picking up credits', 'You collect a credit chip', 'pickup', 'credits'),
    twice('Pickups and the bay', 'Cannot afford it, or cannot use it', 'You are short of credits, or it is not to be had now: in the Shop, between sectors, in the bay or in flight', 'refused'),
    twice('Pickups and the bay', 'Sending ships out', 'You order ships or a rescue shuttle from the bay, or one of your wing docks at your capital or leaves it again', 'order'),
    twice('Pickups and the bay', 'Repairs in the bay', 'Your hull is mended, you pay for faster crews, your capital’s repair is ordered or done, or you fix its parts in the hangar', 'mend'),
    twice('Pickups and the bay', 'Rearming in the bay', 'You rearm your ship', 'arm'),
    twice('The dock', 'Buying something', 'You buy a weapon, a slot, a consumable or a seed, in the Shop or between sectors', 'buy'),
    twice('The dock', 'Fitting something', 'You change your loadout, your ship, a perk or who flies with you', 'fit'),
    ...[2, 3, 4, 5].map((level) => twice('The dock', `Upgraded to level ${level}`, `You buy level ${level} for your ship, a weapon or a squadmate${level > 2 ? `; also mastery rank ${level - 2} with a ship, as a run ends` : ''}${level > 3 ? `; also improvement ${level - 3} of a part of your capital` : ''}`, 'levelUp', level)),
    twice('The dock', 'A new ship', 'You buy a ship, or change ship in the bay', 'shipBought'),
    ...PLAYABLE_SIDES.map((side) => twice('The dock', `A new rank, ${named(SIDE_NAMES, side, 'side')}`, 'You reach a new rank with your side, as a run ends', 'rankUp', side)),
    twice('Your base', 'The satellite sees them', 'An attack in space begins and your satellite calls your ships', 'satAlert'),
    twice('Your base', 'Jaws closing on a ship', 'A hurt ship is taken into a berth of your satellite', 'jawsShut'),
    twice('Your base', 'The satellite’s great gun', 'Your level IV satellite fires on what you hit', 'greatGun'),
    twice('Your base', 'The satellite breaking', 'Your satellite is broken', 'satFalls'),
    twice('Radio', 'A hail from the Compact', 'A Compact rival hails you', 'hail', 'compact'),
    twice('Radio', 'A hail from the Hegemony', 'A Hegemony rival hails you', 'hail', 'hegemony'),
    twice('Radio', 'A recording', 'A recording from a satellite you shot open begins', 'recording'),
    ...music(),
  ];
}

/** The sounds of the game's sound `audio` that none of `entries` plays. */
export function unnamed(entries, audio = createAudio(null)) {
  const played = new Set(entries.flatMap((e) => e.cues.map(([, method]) => method)));
  return Object.keys(audio).filter((name) => !played.has(name) && !CONTROLS.includes(name));
}
