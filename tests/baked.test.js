// The baked sounds: the maths of each recipe, and the keeping of them with a pretend worker.
import { yourSounds } from '../src/audio/weapons.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { createAudio } from '../src/audio/audio.js';
import { bringsLoss, deathIn } from '../src/audio/deaths.js';
import { bake } from '../src/audio/baked/bake.js';
import { RATE, filter, loudest, peakOf } from '../src/audio/baked/dsp.js';
import { RECIPES } from '../src/audio/baked/recipes.js';
import { createShelf } from '../src/audio/baked/shelf.js';
import { FINDS, ORDER, USERS, deathOf, deathsDue, madeOf, sectorSounds, soundOf, userOf } from '../src/audio/baked/users.js';
import { FALLS } from '../src/sim/breakup.js';
import { BREAKUP_TIME } from '../src/sim/capitalbreak.js';
import { DYING } from '../src/gen/cruiserplan.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { SOLO } from '../src/sim/sectormix.js';
import { SPLIT } from '../src/audio/baked/recipes.js';
import { createVoices } from '../src/audio/baked/voice.js';
import { createMix } from '../src/audio/mix.js';
import { createHearing } from '../src/audio/hearing.js';
import { createSim } from '../src/sim/world.js';
import { RIVAL_SATS } from '../src/gen/rivalsatplan.js';
import { BOSS_WEIGHT } from '../src/sim/bosspay.js';
import { satSize } from '../src/sim/rivalsat.js';
import { ATTACKS } from '../src/sim/fortattacks.js';
import { KEEP } from '../src/sim/walkerkeep.js';
import { KINDS, mergeVolume } from '../src/audio/volume.js';
import { BAKED_SHEET } from '../src/audio/sheet.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { fakeContext, fakeTimer, heardFrom } from './audiokit.js';
import { baseSim } from './basefightkit.js';
import { battleSector } from './battlekit.js';
import { raidSector } from './capitalkit.js';
import { sea } from './diverkit.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';
import { starwakeSim } from './starwakekit.js';
import { sectorOf } from './storykit.js';
import { walkerGround } from './walkerkit.js';
import { wardenSim } from './wardenkit.js';

for (const name of Object.keys(RECIPES)) test(`${name}: clean, as loud as asked, no two takes alike, the same every time`, () => {
  const { takes, tail } = bake(name), again = bake(name);
  for (const x of [...takes, ...tail]) {
    assert.ok(x.every(Number.isFinite), 'a bad number');
    assert.ok(Math.abs(x[0]) < 0.01 && Math.abs(x.at(-1)) < 0.01, 'starts and ends at nothing');
    assert.ok(peakOf(x) <= 0.98 + 1e-6, `peak ${peakOf(x)}`);
  }
  for (const x of takes) assert.ok(Math.abs(loudest([x], 0.1) + 16) < 0.5, `${loudest([x], 0.1)} LUFS`);
  takes.forEach((x, i) => { assert.deepEqual(x, again.takes[i]); for (const y of takes.slice(i + 1)) assert.notDeepEqual(x, y); });
});

test("a flak ring's ticks are as long as the game gives you, the Keep's and the Storm Fort's", () => {
  for (const [{ warn }, recipe] of [[KEEP.flak, 'findsKeep'], [ATTACKS.flak, 'findsFort']]) {
    assert.equal(FINDS[recipe], warn);
    assert.equal(USERS[userOf('walkerFinds', warn)].recipe, recipe);
    const [x] = bake(recipe).takes, last = x.findLastIndex((v) => Math.abs(v) > 0.05) / 48000;
    assert.ok(last > warn * 0.93 && last <= warn, `its last tick ends at ${last.toFixed(2)} s`);
  }
});

test('every user has a recipe, a sound of the game and a level, and every recipe a user', () => {
  for (const [name, { recipe }] of Object.entries(USERS)) assert.ok(RECIPES[recipe] && SOUNDS[soundOf(name)] && BAKED_SHEET[name], name);
  assert.deepEqual(Object.keys(BAKED_SHEET), Object.keys(USERS));
  assert.deepEqual(Object.keys(RECIPES).filter((name) => !Object.values(USERS).some(({ recipe }) => recipe === name)), []);
  assert.deepEqual(ORDER.filter((name) => !RECIPES[name]), []);
});

/** Workers the test answers for. */
function hands() {
  const workers = [];
  const start = () => { const w = { asked: [], postMessage: (name) => w.asked.push(name), terminate: () => { w.gone = true; } }; workers.push(w); return w; };
  const give = (w, more = {}) => w.onmessage({ data: { name: w.asked.at(-1), rapid: true, takes: [new Float32Array(800), new Float32Array(800)], tail: [new Float32Array(800), new Float32Array(800)], ...more } });
  return { workers, start, give };
}
const buffers = (ears, rate) => ({ ears, rate });

test('the shelf: in order, one each to its workers, what is asked for soon first, and each worker gone when there is no more', () => {
  const { workers, start, give } = hands(), shelf = createShelf({ start, hands: 2 });
  shelf.want(['a', 'b', 'c', 'd'], buffers);
  shelf.want(['d', 'a'], buffers, true);
  assert.deepEqual(workers.map((w) => w.asked), [['a'], ['b']]);
  give(workers[0]);
  assert.ok(shelf.ready('a') && !shelf.ready('b'));
  give(workers[0]); give(workers[1]); give(workers[0]);
  assert.deepEqual(workers.map((w) => [w.asked, w.gone]), [[['a', 'd', 'c'], true], [['b'], true]]);
  assert.equal(shelf.waiting, 0);
});

test('over its limit the shelf lets go of what was longest unheard, never what is baked for everyone, and bakes it again when asked', () => {
  const { workers, start, give } = hands(), shelf = createShelf({ start, hands: 1, limit: 3 * 12800, always: ['a'] });
  shelf.want(['a', 'b', 'c', 'd'], buffers);
  for (let i = 0; i < 3; i++) give(workers[0]);
  shelf.ready('b');
  give(workers[0]);
  assert.deepEqual(['a', 'b', 'c', 'd'].map((name) => Boolean(shelf.ready(name))), [true, true, false, true]);
  shelf.want(['c']);
  assert.deepEqual(workers[1].asked, ['c']);
});

test('a recipe that throws leaves the rest; no worker, a refused one or one that dies leaves the plain sounds, told once', () => {
  const told = [], log = (line) => told.push(line), one = hands(), shelf = createShelf({ start: one.start, hands: 1, log });
  shelf.want(['a', 'b'], buffers);
  one.workers[0].onmessage({ data: { name: 'a', fault: 'Error: x' } });
  one.give(one.workers[0]);
  assert.ok(!shelf.ready('a') && shelf.ready('b') && told.length === 1);
  const refused = createShelf({ start: () => { throw new Error('refused'); }, log });
  refused.want(['a'], buffers); refused.want(['b'], buffers);
  const two = hands(), dies = createShelf({ start: two.start, hands: 2, log });
  dies.want(['a', 'b', 'c'], buffers);
  two.workers[0].onerror({ message: 'blocked' });
  assert.ok(two.workers.every((w) => w.gone) && told.length === 3 && refused.waiting + dies.waiting === 0);
  createShelf({ start: () => null, log: assert.fail }).want(['a'], buffers);
});

/** The game's sound in play, its baked pulse to be handed over by `bring()`; `shots()`: [plain sources, baked sources] since last asked. */
function playing(guns = null) {
  const { Ctx, nodes, clock } = fakeContext(), timer = fakeTimer(), { workers, start, give } = hands();
  const audio = createAudio(Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: timer.every, later: timer.later, shelf: createShelf({ start, hands: 1 }) });
  if (guns) audio.carry(guns);
  audio.resume();
  let seen = nodes.length;
  const shots = () => { const now = nodes.slice(seen).filter((n) => n.began !== undefined); seen = nodes.length; const baked = now.filter((n) => n.playbackRate?.value !== 1 && n.playbackRate).length; return [now.length - baked, baked]; };
  return { audio, shots, clock, bring: () => give(workers[0]), bringAll: () => { for (const w of workers) while (!w.gone) give(w); }, asked: () => workers[0].asked };
}

test('your own guns are asked for before the rest, chosen before the sound is on or after', () => {
  const loadout = { primary: { id: 'massdriver' }, secondaries: [{ id: 'flak' }, null], abilities: { compact: null, hegemony: { id: 'armoursurge' } } };
  assert.deepEqual(yourSounds(loadout), ['massdriver', 'flak', 'armoursurge']);
  const { audio, asked, bring } = playing(yourSounds(loadout));
  assert.deepEqual(asked(), ['cannon'], 'its two guns are one recipe, and what has none asks for nothing');
  audio.carry(['beam', 'blaster']);
  bring();
  bring();
  assert.deepEqual(asked(), ['cannon', 'lance', 'pulse']);
});

/** What no weapon or hit plays: a message, a warning or a signal, by its arguments, and where it can be heard: 'all', or the name of its place. */
const SIGNALS = [
  ['missileWarn', [], 'all'], ['lockWarn', [0], 'all'], ['lockWarn', [1], 'all'], ['shieldDown', [], 'all'], ['lowHull', [], 'all'], ['lockTone', [], 'all'], ['paint', [], 'all'],
  ['hail', ['compact'], 'all'], ['hail', ['hegemony'], 'all'], ['swarmOrders', [], 'all'], ['siren', [], 'all'],
  ['recording', [], 'voyage'], ['townSiren', [], 'attack'], ['horn', [true], 'front'], ['horn', [false], 'front'],
  ['walkerFinds', [KEEP.flak.warn], 'keep'], ['walkerFinds', [ATTACKS.flak.warn], 'fort'], ['wardenLamps', [0.5], 'warden'],
];
const PLACES = Object.fromEntries(Object.entries({
  voyage: { voyage: {} }, attack: { baseFight: {}, groundFight: {} }, front: { front: {}, groundFight: {} }, keep: { walker: { id: 'keep' } }, fort: { fort: {} },
  warden: { enemies: [{ role: 'dart' }, { role: 'warden' }] },
}).map(([name, of]) => [name, { enemies: [], waves: [], ...of }]));

test('every signal is the baked one from its first time, those of a place once its sector is made', () => {
  for (const [name, args, where] of SIGNALS) {
    const { audio, shots, bringAll } = playing();
    bringAll();
    if (where !== 'all') {
      const made = sectorSounds(PLACES[where]);
      assert.ok(made.includes(userOf(name, ...args)), `${name}: not of ${where}`);
      audio.expect(made);
      bringAll();
    }
    shots();
    audio[name](...args);
    const [plain, baked] = shots();
    assert.ok(plain === 0 && baked >= 2, `${name}(${args}): ${plain} plain, ${baked} baked`);
  }
  assert.deepEqual(sectorSounds({ enemies: [{ role: 'dart' }], waves: [[{ role: 'dart' }]] }), [], 'a sector with none of them asks for nothing');
});

test("a sector's own are asked for before what every sector needs, and once the sound is on if it was not", () => {
  const { Ctx } = fakeContext(), timer = fakeTimer(), asked = [], shelf = { want: (names, _, soon) => (soon ? asked.unshift(...names) : asked.push(...names)), keep() {}, ready: () => undefined };
  const audio = createAudio(Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: timer.every, later: timer.later, shelf });
  audio.carry(['beam']);
  audio.expect(['townSiren']);
  assert.deepEqual(asked, []);
  audio.resume();
  assert.deepEqual(asked, ['lance', 'townSiren', ...ORDER]);
  audio.expect(['horn.ours', 'horn.theirs']);
  assert.deepEqual(asked.slice(0, 2), ['hornOurs', 'hornTheirs']);
});

/** Real sectors, each with what only it can play. */
const inSector = (boss, more = {}) => createSim({ seed: 3, sector: { number: 8, curve: 8, boss, stage: 'space', planet: false, score: 0, hull: null, slot: 0, ...more } });
const overGround = (biome) => createSim({ seed: 3, surface: { biome, walker: 'fort' }, sector: { number: 8, curve: 8, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0 } });
const underSatellite = () => createSim({ seed: 3, surface: { biome: 'rocky' }, sector: { number: 8, curve: 8, boss: null, stage: 'surface', planet: true, score: 0, hull: null, slot: 0, below: { design: RIVAL_SATS.hegemony[satSize(8)].design, state: 'whole' } } });
const SECTORS = {
  'a ground battle with a Keep': [() => warSim({ seed: 3, role: 'attack', sector: 8, walker: 'keep', forces: null }), ['horn.ours', 'horn.theirs', 'walkerFinds.keep', 'walkerShot', 'strikeShot', 'walkerStamps', 'boltStrike']],
  'a Keep that walks': [() => walkerGround({ seed: 2, sector: 8, walker: 'keep' }), ['walkerFinds.keep', 'walkerShot', 'strikeShot', 'walkerStamps']],
  'a sky fortress over a city': [() => overGround('city'), ['walkerFinds.fort', 'walkerShot', 'strikeShot']],
  'a sky fortress over a gas giant': [() => overGround('gas'), ['walkerFinds.fort', 'walkerShot', 'strikeShot', 'boltStrike']],
  'a diving warship': [() => sea(), ['strikeShot']],
  'an attack on your base': [() => baseSim(), ['greatGun', 'destroyerCrack', 'destroyerThump', 'townSiren', 'strikeShot', 'broadside.navy', 'broadside.bloom', 'cageShuts', 'jawsShut', 'walkerStamps']],
  'the same, above it': [() => baseSim({ above: true }), ['greatGun', 'destroyerCrack', 'destroyerThump', 'townSiren', 'strikeShot', 'broadside.navy', 'broadside.bloom', 'cageShuts', 'jawsShut', 'walkerStamps', 'shipDies.steel.lesser']],
  'a fleet battle': [() => battleSector(), ['broadside.navy', 'broadside.bloom', 'destroyerCrack', 'destroyerThump', 'shipDies.steel', 'shipDies.steel.lesser']],
  'a Storm Fort': [() => inSector('stormfort'), ['pulseGoes', 'zapped', 'boltStrike', 'shipDies.scrap']],
  'a Devilfish': [() => inSector('devilfish'), ['cageShuts', 'rayLance', 'shipDies.living']],
  'an Ironmaw': [() => inSector('ironmaw'), ['cageShuts', 'shipDies.scrap']],
  'a Prism': [() => inSector('prism'), ['rayLance', 'shipDies.scrap']],
  'a prison barge': [() => inSector('barge'), ['cageShuts', 'rayLance', 'shipDies.scrap']],
  'a drone swarm': [() => inSector('droneswarm'), ['shockBursts', 'broadside.navy', 'broadside.bloom', 'cageShuts', 'rayLance', 'shipDies.scrap']],
  'two warships nose to nose': [() => sectorOf({ chapter: 3, side: 'compact', number: 6, seed: 7 }), ['broadside.navy', 'broadside.bloom', 'destroyerCrack', 'destroyerThump']],
  'the ground under their satellite': [() => underSatellite(), ['broadside.navy', 'broadside.bloom', 'wardenLamps']],
  'the last duel': [() => starwakeSim(), ['broadside.navy', 'broadside.bloom', 'destroyerCrack', 'destroyerThump', 'gateFire.deep']],
  'a warden': [() => wardenSim().sim, ['wardenLamps']],
  'an Organ': [() => inSector('organ'), ['soundLeaves.great', 'shipDies.scrap']],
  'another boss': [() => inSector('dreadnought'), ['shipDies.scrap']],
  'a capital raid': [() => raidSector(), ['broadside.navy', 'broadside.bloom', 'destroyerCrack', 'destroyerThump', 'shipDies.steel']],
  'an incursion led by the Hive-ark': [() => raidSector(3, 8, 'bloom'), ['broadside.navy', 'broadside.bloom', 'destroyerCrack', 'destroyerThump', 'shipDies.living']],
};
/** Every line of the game that plays what only some sectors bake, by its file and, in main.js, by its event; and the sectors it is played in: where a line is not here yet, say in which it can be. */
const PLAYED = {
  'main.js dies': ['a Storm Fort', 'a Devilfish', 'a prison barge', 'a capital raid', 'a fleet battle', 'the same, above it'],
  'main.js strike': ['strikers in a wave'], 'main.js throwBack': ['shutters in a wave'], 'main.js wardenLamps': ['a warden'], 'main.js recording': ['a voyage'],
  'main.js broadside': ['a fleet battle', 'two warships nose to nose', "a navy's cruiser"], 'main.js cruiserAbove': ['an attack on your base', 'the same, above it'],
  'main.js satBelow': ['the ground under their satellite'], 'main.js prismLance': ['a Prism'], 'main.js boost': ['a Prism'], 'main.js bladeThrow': ['an Ironmaw'],
  'main.js placeTaken': ['a ground battle with a Keep'], 'main.js warArc': ['a ground battle with a Keep'], 'main.js yourSat': ['an attack on your base', 'the same, above it'],
  'main.js bolt': ['a sky fortress over a gas giant'], 'main.js townSirens': ['an attack on your base', 'the same, above it'],
  'main.js destroyerSlug': ['a fleet battle', 'an attack on your base', 'the same, above it'], 'main.js destroyerRing': ['a fleet battle', 'an attack on your base', 'the same, above it'],
  'audio/organear.js': ['an Organ'], 'audio/gateear.js': ['the last duel'],
  'audio/roadear.js': ['the last duel'], 'audio/fortear.js': ['a sky fortress over a city', 'a sky fortress over a gas giant'], 'audio/bargeear.js': ['a prison barge'], 'audio/stormear.js': ['a Storm Fort'],
  'audio/swarmear.js': ['a drone swarm'], 'audio/diggerear.js': ['an attack on your base', 'the same, above it'], 'audio/walkerear.js': ['a Keep that walks', 'a ground battle with a Keep'],
  'audio/sheathear.js': ["the rogues' cruiser"], 'audio/diverear.js': ['a diving warship'],
};
test('whatever a fight can play is baked with its sector: its first shot is the heavy one', () => {
  const quiet = { enemies: [], waves: [] }, made = {
    ...Object.fromEntries(Object.entries(SECTORS).map(([name, [make]]) => [name, make])), 'a voyage': () => ({ ...quiet, voyage: {} }),
    "a navy's cruiser": () => ({ ...quiet, cruiserDue: 'crescent' }), "the rogues' cruiser": () => ({ ...quiet, rogueCruiserDue: 'edge' }),
    'strikers in a wave': () => ({ ...quiet, waves: [[{ role: 'striker' }]] }), 'shutters in a wave': () => ({ ...quiet, waves: [[{ role: 'shutter' }]] }),
  };
  const always = new Set([...ORDER, ...Object.entries(USERS).slice(0, Object.keys(USERS).indexOf('hit.shield')).map(([, { recipe }]) => recipe)]); // everyone's, and your guns'
  const near = Object.keys(USERS).filter((user) => !always.has(USERS[user].recipe)), line = new RegExp(`\\baudio\\.(${[...new Set(near.map(soundOf))].join('|')})\\b`, 'g');
  const root = new URL('../src/', import.meta.url), seen = {}, wrong = [];
  for (const file of ['main.js', ...readdirSync(new URL('audio/', root)).filter((f) => f.endsWith('ear.js')).map((f) => `audio/${f}`)]) {
    let event = '';
    for (const text of readFileSync(new URL(file, root), 'utf8').split('\n')) {
      event = text.match(/^ +case '(\w+)'/)?.[1] ?? text.match(/^(?:const|function) (\w+)/)?.[1] ?? event;
      for (const [, name] of text.matchAll(line)) (seen[file === 'main.js' ? `${file} ${event}` : file] ??= new Set()).add(name);
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), Object.keys(PLAYED).sort());
  const loads = Object.fromEntries([...new Set(Object.values(PLAYED).flat())].map((name) => [name, new Set(sectorSounds(made[name]()).map((user) => USERS[user].recipe))]));
  for (const [where, names] of Object.entries(seen)) for (const sector of PLAYED[where]) for (const name of names) {
    const wants = near.filter((user) => soundOf(user) === name).map((user) => USERS[user].recipe), has = (recipe) => loads[sector].has(recipe);
    if (!(name === 'walkerFinds' || name === 'shipDies' ? wants.some(has) : wants.every(has))) wrong.push(`${sector}: ${name} (${where})`); // (that one is of the Keep or of the fort; a great ship dies as what its side's are of)
  }
  assert.deepEqual(wrong, []);
});
test('the game says itself what of a place a sector has, whoever made it', () => {
  for (const [name, [make, sounds]] of Object.entries(SECTORS)) assert.deepEqual(sectorSounds(make()).sort(), [...sounds].sort(), name);
  const quiet = { enemies: [], waves: [] };
  for (const [due, sounds] of [[{ rogueCruiserDue: 'raid' }, ['rogueGreat', 'rogueGreatFires', 'strikeShot', 'cageShuts', 'zapped', 'boltStrike']], [{ cruiserDue: 'crescent' }, ['broadside.navy', 'broadside.bloom']], [{ waves: [[{ role: 'dart' }], [{ role: 'shutter' }]] }, ['strikeShot']]])
    assert.deepEqual(sectorSounds({ ...quiet, ...due }).sort(), [...sounds].sort());
});

/** The great deaths heard in `sim` over `seconds`, or till it is `over`, everything hostile there shot down as often as it comes, or as `each` has it: what `deathIn` (audio/deaths.js) makes of its events. */
function deathsHeard(sim, seconds, each = () => sim.killAllEnemies(), over = () => false) {
  const heard = [];
  for (let i = 0; i < seconds / DT && !over(); i++) {
    if (i % 30 === 0) each(i * DT);
    for (const ev of sim.drainEvents()) { const death = deathIn(ev, sim); if (death) heard.push({ ...death, role: ev.role ?? ev.design, at: i * DT }); }
    sim.step(DT, controls(sim));
  }
  return heard;
}
test("every boss dies one great ship's death, baked with its sector, as what she is of, whoever she flies for", () => {
  const of = [];
  for (const boss of Object.keys(BOSS_WEIGHT).filter((role) => role !== 'greatgate')) for (const territory of [null, { kind: 'rival', sides: ['hegemony'] }]) {
    const sim = inSector(boss, { territory });
    sim.spawnBoss(new Vector3(0, 0, -500), boss);
    sim.drainEvents();
    const heard = deathsHeard(sim, 4);
    assert.deepEqual(heard.map((d) => d.role), [boss], 'one');
    assert.equal(heard[0].split, ['ironmaw', 'droneswarm'].includes(boss) ? 0 : FALLS, `${boss}: as she is seen to go`);
    assert.deepEqual(sectorSounds(sim).filter((name) => soundOf(name) === 'shipDies'), [`shipDies.${deathOf(heard[0].side, heard[0].lesser)}`], boss);
    of.push(madeOf(heard[0].side));
  }
  assert.deepEqual([...new Set(of)].sort(), ['living', 'scrap', 'steel']);
  const dies = (sim) => sectorSounds(sim).filter((name) => soundOf(name) === 'shipDies');
  for (const sim of [raidSector(), raidSector(3, 8, 'bloom'), battleSector()]) {
    const asked = dies(sim);
    for (let i = 0; i < 30 && !sim.capitals.length; i++) sim.step(DT, controls(sim));
    assert.ok(sim.capitals.length > 0);
    for (const { side, design } of sim.capitals) assert.ok(asked.includes(`shipDies.${madeOf(side)}`), `${design} of ${side}`);
  }
});

/** An ordinary sector with no boss in `of`'s space (the rogues' is open space), as a run has it, with destroyers in its waves or none. */
function ordinary(of, { destroyers = false } = {}) {
  const side = of === 'compact' ? 'hegemony' : 'compact', territory = { kind: of === 'rogue' ? 'open' : 'rival', sides: [of] };
  const { sector, ...rest } = sectorOptions({ ...createRun(4, [], 'wayfarer', side), sector: 8, boss: null, planet: false, twist: null, capital: null, battle: null, territory, mix: SOLO });
  const sim = createSim({ ...rest, sector: { ...sector, destroyers }, ship: shipStats({ ...startingProgress(0), side }) });
  sim.invincible = true;
  return sim;
}
const behind = (c) => new Vector3(0, 0, 1).applyQuaternion(c.flight.quaternion);
/** One shot of yours into `ship`, `out` from it. */
const shot = (sim, ship, out, damage = 1e6) => sim.projectiles.spawn({ pos: ship.flight.position.clone().add(out), vel: out.clone().setLength(400).negate().add(ship.flight.velocity), damage, owner: 'player', life: 1, radius: 0.6 });
/** A shot of yours that goes towards ending cruiser `c`: at a part it cannot do without, else at its hull. */
function strike(sim, c) {
  const part = c.vital?.find((p) => p.alive);
  if (part) shot(sim, part, part.mount.up.clone().setLength(part.radius + 6));
  else shot(sim, c, behind(c).multiplyScalar(130));
}
const LESSER = { split: DYING, lesser: true };

test("a cruiser that leads a sector's last wave, a navy's or the Bloom's, dies once, with the sound her sector had baked from its start", () => {
  for (const [of, design, kind] of [['hegemony', 'bombard', 'steel'], ['compact', 'vigil', 'steel'], ['bloom', 'crescent', 'living']]) {
    const sim = ordinary(of), due = [`shipDies.${kind}.lesser`];
    assert.deepEqual([sim.cruiserDue, deathsDue(sim)], [design, due]);
    const heard = deathsHeard(sim, 240, () => { if (sim.waveCruiser?.alive) strike(sim, sim.waveCruiser); else sim.skipWave(); }, () => sim.waveCruiser?.apart);
    assert.ok(sim.waveCruiser?.apart, design);
    assert.deepEqual(heard.map(({ role, split, lesser, side }) => ({ role, split, lesser, as: `shipDies.${deathOf(side, lesser)}` })), [{ role: design, ...LESSER, as: due[0] }]);
  }
});

test("the rogues' cruiser dies once where she is shot down, and not at all where she gets away", () => {
  for (const away of [false, true]) {
    const sim = ordinary('rogue');
    assert.ok(sim.rogueCruiserDue);
    assert.deepEqual(deathsDue(sim), ['shipDies.scrap.lesser']);
    const ship = () => sim.cruisers.find((c) => c.design === 'sheath');
    const heard = deathsHeard(sim, 240, () => {
      const c = ship();
      if (!c?.alive) return void sim.skipWave();
      if (away) c.dmg.hull = Math.min(c.dmg.hull, 0.14 * c.dmg.hullMax); // she runs at this
      if (!away || !c.fly.leaving) shot(sim, c, behind(c).multiplyScalar(130), away ? 1 : 1e6);
      if (c.fly.leaving) sim.player.flight.position.copy(c.flight.position).addScaledVector(behind(c), 3000);
    }, () => (away ? sim.rogueCruiserEnd && !ship() : ship()?.apart));
    assert.ok(away ? sim.rogueCruiserEnd?.fled && !ship() : ship()?.apart);
    assert.deepEqual(heard.map(({ role, split, lesser, side }) => ({ role, split, lesser, side })), away ? [] : [{ role: 'sheath', ...LESSER, side: 'rogue' }]);
  }
});

test('each destroyer of an ordinary wave dies once, and her sector had the sound baked from its start', () => {
  for (const of of ['hegemony', 'compact']) {
    const sim = ordinary(of, { destroyers: true }), they = sim.waves.flat().filter((g) => isDestroyer(g.role));
    assert.ok(they.length > 0 && deathsDue(sim).includes('shipDies.steel.lesser'));
    const last = Math.max(...sim.waves.flatMap((groups, w) => (groups.some((g) => isDestroyer(g.role)) ? [w] : [])));
    const heard = deathsHeard(sim, 240, undefined, () => sim.waveIndex > last || sim.waveCruiser).filter((d) => isDestroyer(d.role));
    assert.equal(heard.length, they.reduce((n, g) => n + g.count, 0));
    for (const { split, lesser, side } of heard) assert.deepEqual([split, lesser, side], [FALLS, true, of]);
  }
});

test('the last duel has no death to hear: the Starwake is not killed', () => {
  const sim = starwakeSim();
  assert.deepEqual(deathsDue(sim), []);
  assert.deepEqual(deathsHeard(sim, 40, (t) => { if (t > 5) sim.skipWave(); }), []);
  assert.ok(sim.mission.won && sim.mission.beaten > 30, 'it is beaten, and its ending over');
});

test("a cruiser's and a destroyer's death is baked with its sector, or as it comes, and is the great ships' own a size smaller", () => {
  const lesser = (sim) => deathsDue(sim).filter((name) => name.endsWith('.lesser'));
  const told = (sim) => { for (let t = 0; t < 20; t += DT) { if (sim.drainEvents().some(bringsLoss)) return true; sim.step(DT, controls(sim)); } return false; }; // the game hears of her, and makes her death ready
  const due = (more) => lesser(createSim({ seed: 3, sector: { number: 8, curve: 8, boss: null, stage: 'space', planet: false, score: 0, hull: null, slot: 0, ...more } }));
  assert.deepEqual(due({}), [], 'none in a sector with none');
  for (const [design, kind] of [['vigil', 'steel'], ['bombard', 'steel'], ['crescent', 'living']]) {
    const sim = inSector(null);
    sim.drainEvents();
    if (design === 'crescent') sim.callCrescent(new Vector3(0, 0, -1)); else sim.callCruiser(design, new Vector3(0, 0, -1));
    assert.ok(told(sim), design);
    assert.deepEqual(lesser(sim), [`shipDies.${kind}.lesser`], `${design}, once it is here`);
  }
  const rogue = inSector(null);
  rogue.callRogueCruiser(8);
  assert.ok(told(rogue));
  assert.deepEqual(lesser(rogue), ['shipDies.scrap.lesser']);
  const stray = inSector(null);
  stray.spawnGroup('destroyerhegemony', new Vector3(0, 0, -900), 1, undefined, undefined, { side: 'hegemony' });
  assert.ok(told(stray));
  assert.deepEqual(lesser(stray), ['shipDies.steel.lesser']);
  const great = (sim) => deathsDue(sim).filter((name) => !name.endsWith('.lesser')), met = inSector(null);
  met.drainEvents();
  met.spawnBoss(new Vector3(0, 0, -500), 'ovarch');
  assert.ok(told(met), 'a boss come unlooked for');
  assert.deepEqual(great(met), ['shipDies.living']);
  const raided = inSector(null);
  raided.drainEvents();
  raided.warpCapital(new Vector3(0, 0, -900), new Quaternion(), 'meridian', { side: 'rogue', parts: true });
  assert.ok(told(raided), 'and a capital');
  assert.deepEqual(great(raided), ['shipDies.scrap']);
  const passing = inSector(null);
  passing.warpCapital(new Vector3(0, 0, -900), new Quaternion());
  assert.deepEqual(great(passing), [], 'one with no finisher is never lost');
  assert.match(readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), /if \(bringsLoss\(ev\)\) audio\.also\(deathsDue\(sim\)\);/);
  assert.deepEqual(lesser(battleSector()), ['shipDies.steel.lesser'], 'both navies of a fleet battle, once');
  assert.ok(sectorSounds(battleSector()).includes('shipDies.steel.lesser'));
  for (const kind of ['steel', 'living', 'scrap']) {
    const great = USERS[`shipDies.${kind}`], small = USERS[`shipDies.${kind}.lesser`];
    assert.equal(small.recipe, great.recipe, 'nothing more to bake');
    assert.ok(small.rate > 1.15 && BAKED_SHEET[`shipDies.${kind}.lesser`] < 0.8 * BAKED_SHEET[`shipDies.${kind}`], `${kind}: shorter, higher and quieter`);
  }
});

test('what comes unforeseen is added to what its sector keeps, and nothing of it goes', () => {
  const { Ctx } = fakeContext(), timer = fakeTimer(), kept = [], shelf = { want() {}, keep: (names) => kept.push(names), ready: () => undefined };
  const audio = createAudio(Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: timer.every, later: timer.later, shelf });
  audio.resume();
  audio.expect(['townSiren']);
  audio.also(['shipDies.scrap.lesser']);
  audio.also(['shipDies.scrap.lesser']);
  assert.deepEqual(kept.at(-1), ['townSiren', 'wreckScrap']);
});

test('over its limit the shelf keeps what this sector still waits for, unheard as it is', () => {
  const { workers, start, give } = hands(), shelf = createShelf({ start, hands: 1, always: [], limit: 1 });
  shelf.keep(['death']);
  shelf.want(['death', 'x', 'y'], buffers);
  give(workers[0]); give(workers[0]); give(workers[0]);
  assert.deepEqual(['death', 'x', 'y'].map((name) => Boolean(shelf.ready(name))), [true, false, true]);
  shelf.keep([]);
  assert.ok(!shelf.ready('death'), 'till the sector is left');
});

test('the blasts a great ship splits in are silent only while her death is heard', () => {
  const { Ctx } = fakeContext(), timer = fakeTimer(), shelf = { want() {}, keep() {}, ready: () => undefined };
  const audio = createAudio(Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: timer.every, later: timer.later, shelf });
  audio.shipDies(5, 'steel', { level: 1, near: 1, side: 0, of: 'death' });
  assert.ok(!audio.sounding('death'), 'lost before there was sound');
  audio.resume();
  assert.ok(!audio.sounding('death'));
  audio.shipDies(5, 'steel', { level: 1, near: 1, side: 0, of: 'death' });
  assert.ok(audio.sounding('death'));
  assert.ok(!audio.sounding('another'));
  audio.cut('death', 0);
  assert.ok(!audio.sounding('death'), 'cut, the blasts after are heard');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /ev\.splits && audio\.sounding\('death'\)/);
  for (const boss of ['dreadnought', 'ovarch', 'ironmaw', 'droneswarm', 'destroyerhegemony']) { // so told only once she is lost, as her death reaches its split
    const sim = inSector(isDestroyer(boss) ? null : boss), at = [];
    let lost = Infinity;
    if (isDestroyer(boss)) sim.spawnGroup(boss, new Vector3(0, 0, -900), 1, undefined, undefined, { side: 'hegemony' }); else sim.spawnBoss(new Vector3(0, 0, -500), boss);
    sim.drainEvents();
    for (let t = 0; t < 5; t += DT) {
      if (Math.round(t / DT) % 30 === 0) sim.killAllEnemies();
      for (const ev of sim.drainEvents()) {
        const death = deathIn(ev, sim);
        if (death) lost = t + death.split;
        if (ev.splits) at.push(t - lost);
      }
      sim.step(DT, controls(sim));
    }
    assert.ok(at.length > 0 && at.every((off) => off > -0.1 && off < 3), `${boss}: ${at}`);
  }
});

test('while both places of an attack on your base stand, what either can play is kept', () => {
  const below = { enemies: [{ role: 'warden' }], waves: [], baseFight: {} }, above = { enemies: [], waves: [], baseFight: {}, rogueCruiserDue: 'raid' }, both = sectorSounds(above, below);
  for (const user of [...sectorSounds(above), ...sectorSounds(below)]) assert.ok(both.includes(user), user);
  assert.equal(new Set(both).size, both.length);
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), calls = [...main.matchAll(/audio\.expect\((.*)\);/g)].map((m) => m[1]);
  assert.deepEqual(calls, ['sectorSounds(...[sim, other?.sim].filter(Boolean))', 'sectorSounds(...[next, beside].filter(Boolean))'], 'the one shown with the one kept; the one made with the one you are in');
});

test("a sector's samples, with every gun of yours beside them, stay well under what the shelf may hold", () => {
  const size = (names) => names.reduce((n, name) => { const { takes, tail } = bake(name); return n + [...takes, ...tail].reduce((m, x) => m + x.byteLength, 0); }, 0) / 1e6;
  const recipes = (sounds) => sounds.map((name) => USERS[name].recipe), yours = Object.keys(USERS).slice(0, Object.keys(USERS).indexOf('hit.shield'));
  const all = size([...new Set([...ORDER, ...recipes(yours)])]);
  for (const [name, [, sounds]] of Object.entries(SECTORS)) {
    const own = size([...new Set(recipes(sounds))]);
    if (process.env.PRINT) console.log(`${name.padEnd(33)}${own.toFixed(1)} MB of its own, ${(all + own).toFixed(1)} in all`);
    assert.ok(all + own < 40, `${name}: ${all + own} MB`);
  }
});

test('nothing of a sector stays after it: not what was kept, nor waiting, nor still being made', () => {
  const { workers, start, give } = hands(), shelf = createShelf({ start, hands: 1, always: ['a'] });
  shelf.want(['a', 'b', 'c', 'd', 'e'], buffers);
  give(workers[0]); give(workers[0]); // a and b here, c being made
  shelf.keep(['e']);
  give(workers[0]); give(workers[0]);
  assert.deepEqual(['a', 'b', 'c', 'd', 'e'].map((name) => Boolean(shelf.ready(name))), [true, false, false, false, true]);
  assert.deepEqual([workers[0].asked, shelf.waiting], [['a', 'b', 'c', 'e'], 0]);
  shelf.want(['b']);
  assert.deepEqual(workers[1].asked, ['b'], 'made again when it is next heard');
});

test('a new sector keeps your guns and its own, and only those', () => {
  const { Ctx } = fakeContext(), timer = fakeTimer(), kept = [], shelf = { want() {}, keep: (names) => kept.push(names), ready: () => undefined };
  const audio = createAudio(Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: timer.every, later: timer.later, shelf });
  audio.resume();
  audio.carry(['beam']);
  audio.expect(['townSiren']);
  audio.expect([]);
  assert.deepEqual(kept, [['lance', 'townSiren'], ['lance']]);
});

test('the first shot is the plain one; the baked takes over at a pause, never in a burst, and never beside it', () => {
  const { audio, shots, clock, bring } = playing(['blaster']);
  audio.blaster(0);
  const [plain, none] = shots();
  assert.ok(plain > 0 && none === 0);
  bring();
  clock().currentTime = 0.1;
  audio.blaster(0);
  assert.deepEqual(shots(), [plain, 0]);
  clock().currentTime = 0.5;
  audio.blaster(0);
  assert.deepEqual(shots(), [0, 2], 'its take and its tail, and nothing of the plain one');
  clock().currentTime = 0.6;
  audio.blaster(1);
  assert.deepEqual(shots(), [0, 2]);
});

/** Which sounds of the game play recipe `of`, by [name, its arguments]; and those of the same names that keep the plain one. */
const WIRED = {
  shield: [['hit', 'shield', null], ['hit', 'shield', 'strong'], ['hitYou', true], ['dropOnYou', true]],
  hullLight: [['hit', 'light', null], ['hit', 'armoured', null], ['plateHit'], ['dropOnPlate'], ['ricochet']],
  hullHeavy: [['hit', 'light', 'strong'], ['dropOnYou', false], ['plateOff'], ['breach', 0], ['broadsideHit']],
  youHull: [['hitYou', false]],
  passing: [['closeCall'], ['rogueSlugPasses']],
  missileHit: [['explosion', 0.8, { what: 'missile' }], ['rocket']],
  smallBlast: [['explosion', 0.2], ['explosion', 4], ['explosion', 20]],
  bigBlast: [['explosion', 21], ['explosion', 60], ['section'], ['frameBlows', true]],
  boom: [['explosion', 4, { what: 'great' }]],
  foeBolt: [['foe', 'energy'], ['rayGun'], ['gateGun']],
  foeSlug: [['foe', 'kinetic'], ['droneShot'], ['diverGuns'], ['walkerGuns'], ['walkerWheel'], ['dartFlies']],
  shipGun: [['walkerShot'], ['broadside', 'compact']],
  bloomGun: [['broadside', 'bloom']],
  greatShot: [['rogueGreatFires'], ['destroyerCrack'], ['soundLeaves', true]],
  foeCannon: [['walkerCone'], ['walkerFlak'], ['diverShot'], ['rogueShellFires', 0], ['strikeShot'], ['shutterThrows']],
  launch: [['rogueRocketsAway', 3], ['walkerRocket'], ['walkerSends'], ['bulwarkMissile'], ['greatRocket'], ['diverSends']],
  zap: [['boltStrikes', true], ['zapped'], ['ballCrackle'], ['chainRuns'], ['rogueShock']],
  lightning: [['boltStrikes', false], ['rogueBoltStrikes'], ['arcStrikes'], ['thunderClaps'], ['boltStrike'], ['surgeGoes'], ['bubbleBursts'], ['greatStrike']],
  jaws: [['raySnaps'], ['cageShuts'], ['clampTakes'], ['wallCracks'], ['bladeClack'], ['droneSnap']],
  berth: [['jawsShut']],
  foeLance: [['rayLance'], ['rayTight'], ['glassShot', true], ['glassShot', false], ['cannonThrows']],
  quake: [['walkerStamps'], ['walkerStep'], ['walkerKnee'], ['podLands'], ['diggerLands']],
};
const PLAIN = [['foe', 'explosive'], ['foe', 'acid'], ['hit', 'creature', null], ['hit', 'light', 'weak'], ['hit', 'shield', 'sealed'], ['breach', 1], ['frameBlows', false]];

/** What sound `name` plays with its recipes `ready` or not: the recipes of its takes (a tail has none), and whether any of it is the plain one. */
function heardOf([name, ...args], ready) {
  const { Ctx, nodes, clock } = fakeContext(), timer = fakeTimer(), asked = [];
  const shelf = { want: (names) => asked.push(...names), ready: (of) => (ready ? { takes: [0, 1].map(() => ({ of, duration: 0.3 })), tail: { of: 'tail', duration: 1 }, rapid: false } : null) };
  const audio = createAudio(Ctx, { volume: { music: 0, effects: 1, off: false }, every: timer.every, later: timer.later, shelf });
  audio.resume();
  clock().currentTime = 1;
  const from = nodes.length;
  audio[name](...args);
  const began = nodes.slice(from).filter((n) => n.began !== undefined), baked = began.filter((n) => n.buffer?.of);
  return { recipes: [...new Set(baked.map((n) => n.buffer.of))].filter((of) => of !== 'tail'), plain: began.some((n) => !baked.includes(n)), asked };
}
for (const [of, sounds] of Object.entries(WIRED)) test(`${of}: what plays it does once it is baked, and the plain sound before, asking for it`, () => {
  for (const sound of sounds) {
    const before = heardOf(sound, false), after = heardOf(sound, true);
    assert.ok(before.plain && before.recipes.length === 0 && before.asked.includes(of), `${sound} before`);
    assert.deepEqual([after.recipes, after.plain], [[of], false], `${sound} after`);
  }
});
const BESIDE = [['rogueGreat', 2.8], ['gateFire', 1.2, 0], ['gateFire', 1, 1], ['gateClaps', 1], ['gateRush', 1, 0.7]];
test("what tells a great gun's time, and what of the Gate lasts as long as its attack, plays beside the baked blow", () => {
  for (const sound of BESIDE) { const { recipes, plain } = heardOf(sound, true); assert.ok(recipes.length === 1 && plain, `${sound}`); }
  assert.ok(USERS.rogueGreat.exact && USERS.rogueGreat.rate === 1, 'its breath is held as the gun goes, every time');
});
test('a hit on living flesh, a weak or a sealed one, and an arc of a breach and an empty frame stay plain', () => {
  for (const sound of PLAIN) assert.deepEqual([heardOf(sound, true).recipes, heardOf(sound, true).plain], [[], true], `${sound}`);
});

/** The game in play with every baked sound there, each a take and a tail of 20 s: `baked()` those of it played so far, as `{ at, skip, level }` on the sound's own clock. */
function atWar(music) {
  const fake = fakeContext(), timer = fakeTimer(), long = { duration: 20 };
  const audio = createAudio(fake.Ctx, { volume: mergeVolume({ music, effects: 1, off: false }), every: timer.every, later: timer.later, shelf: { want() {}, keep() {}, ready: () => ({ takes: [long, { ...long }, { ...long }], tail: { duration: 21 }, rapid: false }) } });
  audio.setMusic(3, 'belt');
  audio.resume();
  const baked = () => fake.nodes.filter((n) => n.began !== undefined && n.buffer?.duration === 20).map((n) => ({ at: n.began, skip: n.offset ?? 0, rate: n.playbackRate.value, take: n.buffer }));
  /** The game stands still by `stop` for 3 s, for as long of which its sound runs as it does in a browser, and goes on. */
  const still = async (stop = audio.pause, go = audio.resume) => {
    stop();
    await heardFrom();
    for (let i = 0; i < 30; i++) { if (fake.clock().state === 'running') fake.clock().currentTime += 0.1; if (i === 2) timer.pass(); await heardFrom(); }
    go();
    await heardFrom();
  };
  return { ...fake, audio, baked, still };
}
const DEATH = [5, 'steel', { level: 1, near: 1, side: 0, of: 'death' }];
/** When the blast of the death played as `{ at, skip, rate }` is heard. */
const blastOf = ({ at, skip, rate }) => at + (SPLIT - skip) / rate;

test('a death the game stands still in goes on from where it was, its blast still as she splits, whatever stopped it and with music or none', async () => {
  for (const music of [1, 0]) for (const how of ['pause', 'page', 'hidden', 'tuning']) {
    const { audio, baked, still, clock } = atWar(music), says = `${how}, music ${music}`;
    const [stop, go] = { pause: [audio.pause, audio.resume], page: [() => audio.setPage(true), () => audio.setPage(false)], hidden: [() => audio.setHidden(true), () => audio.setHidden(false)], tuning: [audio.suspend, audio.resume] }[how];
    await heardFrom();
    audio.shipDies(...DEATH);
    const began = clock().currentTime;
    assert.ok(Math.abs(blastOf(baked()[0]) - began - 5) < 1e-6, says);
    clock().currentTime += 1;
    await still(() => { stop(); assert.ok(audio.sounding('death'), `${says}: it is not over`); assert.equal(baked().length, 1); }, go);
    assert.equal(baked().length, 2, says);
    const [first, second] = baked(), now = clock().currentTime;
    assert.ok(Math.abs(blastOf(second) - now - 4) < 1e-6, `${says}: ${blastOf(second) - now}`);
    assert.ok(second.take === first.take && second.rate === first.rate, 'the same one');
    assert.ok(audio.sounding('death'));
    clock().currentTime += 1;
    await still(stop, go); // and a second time
    assert.ok(Math.abs(blastOf(baked()[2]) - clock().currentTime - 3) < 1e-6, says);
    clock().currentTime += 30;
    assert.ok(!audio.sounding('death'));
    await still(stop, go);
    assert.equal(baked().length, 3, `${says}: one that is over stays so`);
  }
});

test('a death held is forgotten with its cut, or the end of its run', async () => {
  for (const ends of [(audio) => audio.cut('death', 0.5), (audio) => audio.finish()]) {
    const { audio, baked, still, clock } = atWar(1);
    audio.shipDies(...DEATH);
    clock().currentTime += 1;
    await still(() => { audio.pause(); ends(audio); assert.ok(!audio.sounding('death') || baked().length === 1); });
    assert.equal(baked().length, 1);
    assert.ok(!audio.sounding('death'));
  }
});

test("a death's own bed gives way as she splits after a pause too, and for no longer than what is left", async () => {
  const { audio, still, clock, nodes } = atWar(1), dips = () => nodes.filter((n) => n.kind === 'gain').flatMap((n) => n.gain.events).filter(({ kind, v, at }) => kind === 'target' && v < 1 && v > 0 && at > clock().currentTime).map(({ at }) => at - clock().currentTime);
  audio.shipDies(...DEATH);
  const first = dips();
  clock().currentTime += 1;
  await still();
  assert.ok(first.length > 0 && first.some((at) => Math.abs(at - 5) < 1e-6));
  assert.ok(dips().some((at) => Math.abs(at - 4) < 1e-6), `${dips()}`);
});

test('a plain death is not taken up again after a pause: the blasts she splits in are heard', async () => {
  const { Ctx, clock } = fakeContext(), timer = fakeTimer();
  const audio = createAudio(Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), every: timer.every, later: timer.later, shelf: { want() {}, keep() {}, ready: () => undefined } });
  audio.setMusic(3, 'belt');
  audio.resume();
  audio.shipDies(...DEATH);
  clock().currentTime += 1;
  assert.ok(audio.sounding('death'));
  audio.pause();
  audio.resume();
  assert.ok(!audio.sounding('death'));
});

test("a great gun's charge goes on after a pause too, its ticks and its lock with it", async () => {
  const { audio, baked, still, clock, starts } = atWar(1), LONG = 3, own = { level: 1, near: 1, side: 0, of: 'gun' };
  audio.rogueGreat(LONG, own);
  const all = starts.map(({ t }) => t - clock().currentTime);
  clock().currentTime += 1;
  let n;
  await still(undefined, () => { n = starts.length; audio.resume(); });
  assert.equal(baked().length, 2);
  assert.ok(Math.abs(baked()[1].skip - baked()[1].rate) < 1e-6);
  const left = starts.slice(n).map(({ t }) => t - clock().currentTime);
  assert.ok(left.length > 3 && left.length < all.length && Math.min(...left) >= 0, 'none of those before it again');
  for (const at of left.filter((t) => t > 0)) assert.ok(all.some((was) => Math.abs(was - 1 - at) < 1e-6), `${at}`);
  audio.cut('gun');
  await still();
  assert.equal(baked().length, 2, 'stopped');
});

test("the charge held is the one asked for, whatever is heard after it from the hearing's one place", async () => {
  const { audio, baked, still, clock } = atWar(1), heard = createHearing({ position: new Vector3(), quaternion: new Quaternion() });
  audio.rogueGreat(3, heard(new Vector3(0, 0, -10), { of: 'gun' }));
  heard(new Vector3(0, 0, -900)); // a shot, nobody's
  clock().currentTime += 1;
  await still();
  assert.equal(baked().length, 2, 'it goes on');
  await still(() => { audio.pause(); audio.cut('gun'); });
  assert.equal(baked().length, 2, 'and is still cut by its own name');
});

test("a great ship's death is heard from as far into it as makes it split as she does", () => {
  const { Ctx } = fakeContext(), ctx = new Ctx(), starts = [], source = ctx.createBufferSource.bind(ctx);
  ctx.createBufferSource = () => Object.assign(source(), { start(at, skip = 0) { starts.push([at, skip]); } });
  const voices = createVoices(ctx, { tail: () => null }, { want() {}, ready: () => ({ takes: [{ duration: 9 }], tail: { duration: 1 }, rapid: false }) }, () => 0.5);
  for (const split of [2.5, 5, 6]) {
    const voice = voices.of('shipDies.steel', Infinity), rate = voices.rate(voice, split);
    voices.play(voice, 1, rate, split, ctx.destination, 'blasts', 1);
    const [at, skip] = starts.at(-1);
    assert.ok(Math.abs(at + (SPLIT - skip) / rate - (1 + split)) < 1e-6, `${split}: from ${skip} at ${at}`);
  }
});

test('what is many shots or a long burst is as many takes, and as long, as the plain one', () => {
  const { Ctx, nodes } = fakeContext(), ctx = new Ctx(), takes = [0, 1, 2].map(() => ({ duration: 0.2 })), shelf = { want() {}, ready: () => ({ takes, tail: { duration: 1 }, rapid: false }) };
  const voices = createVoices(ctx, { tail: () => null }, shelf, () => 0.5);
  // The EMP and the arc burst are one take each: their recipes are one event (a pull and its wave; three strikes in one take).
  for (const [name, x, count] of [['swarm', 0, 6], ['swarm', 1, 12], ['emp', 0, 1], ['emp', 1, 1], ['arcburst', undefined, 1], ['blaster', 1, 1], ['broadsideHit', undefined, 3]]) {
    const voice = voices.of(name, Infinity), rate = voices.rate(voice, x), from = nodes.length, { dur } = SOUNDS[name];
    voices.play(voice, 1, rate, x, ctx.destination, 'yours', 1);
    const played = nodes.slice(from).filter((n) => n.playbackRate);
    assert.equal(played.length, count, name);
    assert.ok(played.every((n, i) => i === 0 || n.buffer !== played[i - 1].buffer), `${name}: the same twice running`);
    if (voice.run?.hold) assert.ok(Math.abs(voices.long(voice, rate, x) - (typeof dur === 'function' ? dur(x) : dur)) < 0.1, `${name}: ${voices.long(voice, rate, x)} s`);
  }
});

test('hits on the hull after a run of them on the shield are the new ones at once', () => {
  const { Ctx, nodes, clock } = fakeContext(), timer = fakeTimer();
  const shelf = { want() {}, ready: (of) => ({ takes: [0, 1].map(() => ({ of, duration: 0.3 })), tail: { of: 'tail', duration: 1 }, rapid: false }) };
  const audio = createAudio(Ctx, { volume: { music: 0, effects: 1, off: false }, every: timer.every, later: timer.later, shelf });
  audio.resume();
  for (const t of [1, 1.2, 1.4]) { clock().currentTime = t; audio.hit('shield', null); }
  clock().currentTime = 1.6;
  const from = nodes.length;
  audio.hit('light', null);
  assert.ok(nodes.slice(from).some((n) => n.buffer?.of === 'hullLight'));
});

test('a recipe not baked for everyone is asked for the first time a sound wants it, once, before those waiting', () => {
  const { workers, start } = hands(), shelf = createShelf({ start, hands: 1 }), voices = createVoices(null, null, shelf);
  shelf.want(['pulse', 'scatter'], buffers);
  assert.equal(voices.of('mortar', Infinity), null);
  assert.equal(voices.of('mortar', Infinity), null);
  while (!workers[0].gone) workers[0].onmessage({ data: { name: workers[0].asked.at(-1), takes: [], tail: [] } });
  assert.deepEqual(workers[0].asked, ['pulse', 'mortar', 'scatter']);
});

test('tails: eight at most, one a burst for a rapid gun, half as loud under a warning, and none takes a place on its bus', () => {
  const { Ctx } = fakeContext(), ctx = new Ctx(), mix = createMix(ctx, ctx.destination), gone = (g) => g.gain.events.some(({ kind, v }) => kind === 'target' && v === 0);
  const first = mix.tail('yours', 0, 2, { gun: 'pulse' }), next = mix.tail('yours', 0.1, 2, { gun: 'pulse' });
  assert.ok(gone(first) && !gone(next));
  const more = Array.from({ length: 8 }, () => mix.tail('guns', 0.2, 2, { near: 0.5 }));
  assert.ok(gone(next) && !more.some(gone));
  for (const g of [first, next]) assert.ok(Math.abs(g.gain.events.find(({ v }) => v === 0).over * 3 - 0.05) < 1e-9, 'cut, not drawn back');
  assert.equal(mix.playing(0.2), 0);
  mix.duck('warn', 0.2, 1);
  assert.equal(more[0].gain.events.at(-1).v, more[0].gain.value / 2);
  assert.equal(mix.tail('guns', 0.3, 2, { near: 1 }).gain.value, 0.5);
  assert.equal(mix.tail('guns', 1.5, 2, { near: 1 }).gain.value, 1);
});

test('nothing is baked that will not be heard: with effects off, or for a gun out of hearing', () => {
  const heard = (effects) => {
    const { Ctx } = fakeContext(), timer = fakeTimer(), asked = [], shelf = { want: (names) => asked.push(...names), ready: () => undefined };
    const audio = createAudio(Ctx, { volume: mergeVolume({ music: 1, effects, off: false }), every: timer.every, later: timer.later, shelf });
    audio.carry(['beam']);
    audio.resume();
    return { audio, asked };
  };
  const off = heard(0);
  off.audio.blaster(0);
  off.audio.massdriver(0);
  assert.deepEqual(off.asked, []);
  off.audio.setVolume(mergeVolume({ music: 1, effects: 1, off: false }));
  assert.ok(off.asked.includes('lance') && off.asked.includes('pulse'), 'turned up, yours and the rest are asked for');
  const { audio, asked } = heard(1), before = asked.length;
  audio.massdriver(0, { near: 0.01, side: 0, level: 1, theirs: true });
  assert.equal(asked.length, before);
});

test('a group at 0 silences the tails of its sounds, and with every group that has baked sounds at 0 nothing is baked', () => {
  for (const name of Object.keys(USERS)) assert.equal(Object.values(KINDS).filter((k) => k.buses.includes(SOUNDS[soundOf(name)].bus)).length, 1, name);
  const { Ctx } = fakeContext(), ctx = new Ctx(), mix = createMix(ctx, ctx.destination);
  const into = (g) => g.to[0].gain.events.at(-1).v; // the volume of the bus a tail leads into
  const tail = mix.tail('guns', 0, 2, { near: 1 });
  mix.hear({ yours: 1, guns: 0 }, 'play');
  assert.equal(into(tail), 0, 'the tail already ringing');
  assert.equal(mix.tail('guns', 0.1, 2, { near: 1 }), null);
  assert.ok(mix.tail('yours', 0.1, 2, { near: 1 }));

  const asked = [], shelf = { want: (names) => asked.push(...names), ready: () => undefined }, timer = fakeTimer();
  const volume = { ...mergeVolume(null, false), yours: 0, guns: 0, hits: 0, ships: 0, warn: 0 };
  const audio = createAudio(Ctx, { volume, every: timer.every, later: timer.later, shelf });
  audio.resume();
  audio.blaster(0);
  assert.deepEqual(asked, []);
  audio.setVolume({ ...volume, hits: 1 });
  assert.ok(asked.includes('pulse'));
});

test("allies' shots do not keep your own gun on the plain sound", () => {
  const { audio, shots, clock, bring } = playing(['blaster']);
  audio.blaster(0);
  for (let i = 1; i < 20; i++) { // they fire without a pause from before it is baked
    clock().currentTime = i / 10;
    audio.blaster(0, { near: 0.5, side: 0, level: 1, theirs: true });
    if (i === 5) bring();
  }
  shots();
  clock().currentTime = 2;
  audio.blaster(0);
  assert.ok(shots()[1] > 0);
});

// The owner picked these three by ear: a changed number here is a changed sound, which only the owner asks for.
test('the arc gun, the arc burst and the EMP sound as they were picked', () => {
  const print = (x) => createHash('sha1').update(Buffer.from(Int16Array.from(x, (v) => Math.round(v * 8000)).buffer)).digest('hex').slice(0, 12);
  assert.deepEqual(Object.fromEntries(['arc', 'arcburst', 'emp'].map((name) => [name, bake(name).takes.map(print)])), PICKED);
});
const PICKED = {
  arc: ['1c1e72b9f7c7', 'e12289a32206', '7ae71880275f', '16cb76245b36', 'c0d2aa20ffe4', '9b92152dd471'],
  arcburst: ['2463ba52c4e2', '091d88500d77', '843f79c5ef3f'],
  emp: ['fbb8a4fb3ee4', '9713a06ab3c6'],
};

// The owner heard these nine in the samples and said yes: the same, to the sample, takes and then the two sides of the tail.
// (hullLight and youHull since given up to half a dB more above 200 Hz, for a laptop.)
// (greatShot too, from docs/mockups/soundweight; greatCharge is that one's maths over the 2.8 s the gun takes, its breath out of the way of its ticks, letting go at each, and stepping back from its lock.)
// The others from foeCannon on they have not heard: the prints hold what was measured.
test("the hits, the blasts and others' guns sound as the samples the owner approved", () => {
  const print = (x) => createHash('sha1').update(Buffer.from(Int16Array.from(x, (v) => Math.round(v * 8000)).buffer)).digest('hex').slice(0, 12);
  assert.deepEqual(Object.fromEntries(Object.keys(HITS).map((name) => { const { takes, tail } = bake(name); return [name, [...takes, ...tail].map(print)]; })), HITS);
});
const HITS = {
  shield: ['e909863a780f', '060a2e653037', '5552351cd629', '1bb09976e5bf', 'd8be023d2500', '9054119fc178'],
  hullLight: ['9baacb48f275', 'e279339a34f4', '41247973d23e', 'dfeccf063df9', 'e476b14f0bf5', 'f44b6bf5d8f3', '667a5dac2c2b'],
  hullHeavy: ['53fc7192dbcd', '52b0497a34da', '0b7a3102ccab', '4de7e1bebeca', '87b5ac9fb868', 'e948a5e1ef81'],
  youHull: ['1cfd1f1538eb', '417c10eb53a3', '896528261448', '6e137f1709ad', '65f3102edf78', '5b3249852c69'],
  passing: ['469b011bd2aa', 'c76960678b66', '2aef4d107319', 'a3d901853231', '7e9dcd1dff06'],
  missileHit: ['92cb93b75e20', '304cc5cc9c54', 'f0521e03db01', '9d2b5c32c1ab', '77e8676c3a2c', 'd9afa3fa8fbc'],
  smallBlast: ['ada8e071d902', '7bde11f1edcb', '18c4d516112a', '3f6b935925f6', '5c66c85d35b7', '73710e3a8484'],
  bigBlast: ['07b51c8225b3', '1ec477571fd5', '6a1f7165f25b', '622a79fcd7d4', 'a1b839b4f080'],
  boom: ['79f2569070a5', 'a85decc9bbf9', 'b841c08b3872', 'c6507d44b570'],
  foeBolt: ['03ef4e371b11', 'b56fd7108312', '13df1096e169', 'c845410fdcd7', 'e1ac4e0bacbb', '58a245cff427'],
  foeSlug: ['9b6ce24ffe98', 'be460a79676a', '3f39d822b7b5', '26412a88196b', '1414322a1761', '7449ee6d48b9'],
  foeCannon: ['12dea16a5155', 'f170949de4a2', '778f9b169120', '15028120ca23', '82eef4c19b7e', '4b7f2ecb9c88'],
  zap: ['37ea6d196763', '93df976f0a12', '30c2026da075', '6d31716b86c9', 'a179dda967e3', '3911911e5061'],
  lightning: ['002d0974abcd', 'b16b551fbb91', 'bf47eca9cf99', '1e4607119601', '79303221f4b5'],
  jaws: ['5c363893ab38', '82fd7a5684b2', '25fca240113b', '858aa621c886', 'b9f6d70c00df'],
  berth: ['fa9c4095aeb6', '1ea18603cc56', 'b35baed29112', '364db5ca8848', 'aaeb28c8ae7a'],
  foeLance: ['e5b56d478578', '5e6ba290e514', '79e9c57796cf', '4a0150d05190', '72cf2f722222'],
  greatCharge: ['42f5928e23d8', 'b4329cc8f26f', 'dde8368e90bf', '920b5635f692', 'd36778a714db'],
  greatShot: ['45c9589c940b', '95534029c46a', '0c632f20e158', '5161f1a9142d', '3aff025527ba'],
  shipGun: ['622c5d8d11bf', 'e170c8f620dc', '9d808c2313fe', '753f76f4ed3b', 'e12d7bb03960'],
  bloomGun: ['84f1e9c51de0', '124555ec09b4', 'fd32f58880ec', '89494c1ebcd2', '48b307e509ee'],
  gateBlow: ['89178a450efe', '46f06ed11fea', '4f843d7447b4', '12e2bee7135d'],
  wreckSteel: ['de76cae3236c', 'b97d1a68d4c7', 'c0396adf37ee'],
  wreckLiving: ['a29540235ddf', '00313232a080', 'bd3991b9867e'],
  wreckScrap: ['344353592543', '3fec8726800e', '494a93e0c1b8'],
  satGun: ['49fb3c83e838', '15573c5a1a46', '74e4d84a8a30', 'f24c2b362709'],
  wave: ['1736afa4cbeb', 'fb3253fcfb18', '7b39e12603a5', 'edb8f2630662'],
  quake: ['b126897a8558', '48f7fafedc9b', '3c7ed72a3c3e', '620796fdf9c7', '748603dc3311'],
};

test("a berth's motor runs for half a second and then its jaws meet, at the same instants and as loud beside them as in the plain sound", () => {
  const MEET = [0.48, 0.56], UNDER = 8.8; // s, and dB from the jaws to the motor in the dry take: through the game's mix, its room's answer with it, 8.1, which is the plain one's
  const { recipe, rate, run } = USERS.jawsShut, under = [];
  assert.ok(rate === 1 && !run, 'as it is baked');
  for (const x of bake(recipe).takes) {
    const part = (a, b) => x.slice(a * 48000, b * 48000), top = peakOf(x);
    const blow = x.findIndex((v) => Math.abs(v) > top / 2) / 48000;
    assert.ok(blow >= MEET[0] && blow < MEET[0] + 0.012, `they meet at ${blow.toFixed(3)} s`);
    assert.ok(loudest([part(MEET[1], MEET[1] + 0.02)], 0.02) > loudest([part(MEET[1] - 0.02, MEET[1])], 0.02) + 1, 'and the second pair a moment later');
    under.push(loudest([x], 0.4) - loudest([part(0, 0.47)], 0.4));
    for (let at = 0.05; at < 0.45; at += 0.05) assert.ok(loudest([part(at, at + 0.05)], 0.05) > loudest([x], 0.4) - 24, `nothing at ${at.toFixed(2)} s`);
  }
  assert.ok(under.every((by) => Math.abs(by - UNDER) < 1.5), `its motor lies ${under.map((by) => by.toFixed(1))} dB under them`);
});

test("a gun asked for with no level of weapon plays as at level 1: the settings page's example", () => {
  const voices = createVoices({}, {}, {}, () => 0.5);
  assert.equal(voices.rate({ rate: 1.1, sink: 0.08 }), 1.1);
});

test("a cruiser's charge leaves its marks their place, and steps back at its lock: gone before the shot", () => {
  const x = bake('greatCharge').takes[0], dB = (y, a, b) => 10 * Math.log10(y.slice(a * RATE, b * RATE).reduce((n, v) => n + v * v, 1e-12) / (b - a));
  const marks = filter(filter(x, 'band', 640, 4), 'band', 640, 4), under = filter(filter(x, 'band', 250, 4), 'band', 250, 4);
  assert.ok(dB(under, 1.2, 1.9) - dB(marks, 1.2, 1.9) > 12, 'its ticks are played in a place of their own');
  assert.ok(dB(x, 1.7, 1.9) - dB(x, 2.1, 2.3) > 10, 'it steps back from the lock on');
  assert.ok(dB(x, 1.7, 1.9) - dB(x, 2.6, 2.8) > 50, 'and the ring stands alone before the shot');
});
