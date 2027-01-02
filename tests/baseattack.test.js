// When your base is attacked (the home-planet design's §4 and §5; src/sim/baseattack.js and the run's part of it in
// src/sim/run.js): what brings an attack, when, its card, and what comes of one that is skipped, fought or left.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { LANDINGS } from '../src/gen/baseplan.js';
import { ATTACK_FROM, PUSHED, SIZES, attackCard, begunAt, bothDrops, comesNext, drawBroken, drawSize, drops, drawKind, forceAt, guardOf, knownOf, seenSooner, settleAlone, worthTaking } from '../src/sim/baseattack.js';
import { ATTACKS, BETWEEN, DEFENCES, FEAST, QUIET, breakAt, brokenIn, fall, fixAll, keysOf, mergeBase, newBase, onDuty, placeOf, thingAt, tryAct } from '../src/sim/base.js';
import { STAND_HULL, standsOf } from '../src/sim/basestands.js';
import { BATTLE_MIX } from '../src/sim/battleroute.js';
import { lostIfLeft } from '../src/sim/lastfliers.js';
import { BOSS_DRAW, advanceRun, atWarp, attackBeside, createRun, crossLeg, endRun, heldToTell, isOrdinary, leavingLoses, mergeSummary, onBase, restartSector, routeCards, sectorOptions } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { environmentOf } from '../src/gen/scene.js';
import { createSim } from '../src/sim/world.js';
import { baseSim, baseWith } from './basefightkit.js';
import { DT, controls } from './simkit.js';
import { BASES, LENGTHS, PILOTS, pace, skippedAt, withPosts, withYard, worthOf } from './basepacekit.js';

const NAVY = { compact: 'hegemony', hegemony: 'compact', bloom: 'compact', null: 'hegemony' };
const SIDES = ['compact', 'hegemony', 'bloom', null];
const USUAL = { ...BASES.usual, last: 'raid' }; // (attacked before: the first of a save is a raid)

/** The fight over your base in a stood-in sim, as the world has it: it is the ground fight too. */
const fought = (fight) => ({ baseFight: fight, groundFight: fight });
/** `run`'s sector, over: `sim` as the run reads one. */
const over = (extra = {}) => ({
  score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null, battleOver: null, battleStatus: () => null,
  player: { alive: true, dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 }, ...extra,
});
/** A run of `side` in sector `sector` with `base`, a warship boss of `by`'s to end it. */
const at = (sector, { side = 'compact', by = NAVY[side], base = USUAL, seed = 5, ...extra } = {}) => ({
  ...createRun(seed, [], 'wayfarer', side), base, sector, route: Array.from({ length: sector - 1 }, () => 0), boss: 'carrier', territory: { kind: 'rival', sides: [by] }, ...extra,
});
const PLAIN = { boss: null, territory: { kind: 'open', sides: ['rogue'] } };
/** On by the route's first card, or by `pick(cards, attack)`; `plain`: into an open sector with no boss, so nothing new is brought on. */
function on(run, sim = over(), { pick = (cards) => cards[0], plain = true } = {}) {
  const r = atWarp(run, sim), cards = routeCards(r), next = advanceRun(r, sim, pick(cards, attackBeside(r, cards)));
  return plain && !next.fight ? { ...next, ...PLAIN } : next;
}
const defend = (cards, attack) => attack;
/** `run`, somebody owed an attack on its base, with the draw kept that it comes at the next sector. */
const coming = (run) => { assert.ok(run.wrath); return { ...run, due: run.sector + 1 }; };

test('a sector taken from a navy not yours, a warship boss of its, a capital crippled or a battle won brings that navy; nothing else does', () => {
  for (const side of SIDES) for (const by of ['compact', 'hegemony']) if (by !== side) {
    for (const kind of ['rival', 'border', 'yours']) assert.deepEqual(on(at(4, { side, territory: { kind, sides: [by] } })).wrath, { by, at: 6 }, `${side} hurt ${by}`);
    assert.deepEqual(on(at(8, { side, boss: null, capital: { compact: 'meridian', hegemony: 'bastion' }[by] })).wrath, { by, at: 10 });
    assert.deepEqual(on(at(8, { side, mix: BATTLE_MIX, battle: { rival: by } }), over({ battleOver: 'won' })).wrath, { by, at: 10 });
  }
  const none = (run, sim) => assert.equal(on(run, sim).wrath, null);
  for (const boss of Object.keys(BOSS_DRAW)) { const run = at(5, { boss, territory: { kind: 'border', sides: ['hegemony'] } }); if (['devilfish', 'ovarch', 'droneswarm'].includes(boss)) none(run); else assert.ok(on(run).wrath, boss); }
  assert.deepEqual(on(at(5, { boss: null })).wrath, { by: 'hegemony', at: 7 }, 'a sector it held, cleared');
  for (const kind of ['border', 'yours', 'open']) none(at(5, { boss: null, territory: { kind, sides: ['hegemony'] } }));
  none(at(2));                                                     // too early
  none(at(5), over({ cleared: false }));                           // not cleared
  none(at(5, { by: 'rogue' }));
  none(at(8, { side: 'compact', by: 'compact' }));                 // your own navy
  none(at(8, { mix: BATTLE_MIX, battle: { rival: 'hegemony' } }), over({ battleOver: 'lost', cleared: false }));
});

test('a sector the Bloom held, cleared, brings the Bloom, by whatever was in it: its Hive-ark, a boss of its own, a warship or none; a border does not, nor your own space, nor is a Bloom pilot ever attacked by it', () => {
  for (const side of ['compact', 'hegemony', null]) for (const more of [{ boss: null }, { boss: 'devilfish' }, { boss: 'carrier' }, { boss: null, capital: 'hiveark' }]) {
    assert.deepEqual(on(at(4, { side, by: 'bloom', ...more })).wrath, { by: 'bloom', at: 6 }, `${side} ${JSON.stringify(more)}`);
    for (const kind of ['border', 'yours', 'open']) assert.equal(on(at(5, { side, ...more, capital: null, territory: { kind, sides: ['bloom'] } })).wrath, null, kind);
  }
  for (const run of [at(2, { by: 'bloom' }), at(5, { side: 'bloom', by: 'bloom' })]) assert.equal(on(run).wrath, null);
  assert.equal(on(at(5, { by: 'bloom' }), over({ cleared: false })).wrath, null);
  assert.deepEqual(on(at(5, { by: 'bloom', wrath: { by: 'hegemony', at: 6 } })).wrath, { by: 'hegemony', at: 6 }, 'one owed is owed till it has come');
});

test('the front line is between the navies: however far it is pushed, the Bloom comes as often and as large as with it where it stood', () => {
  let more = 0;
  for (let seed = 0; seed < 600; seed++) for (const k of [5, 9]) {
    const [plain, pushed] = [0, PUSHED].map((line) => comesNext({ seed, k, wrath: { by: 'bloom', at: 5 }, quiet: 0, line })), navy = comesNext({ seed, k, wrath: { by: 'compact', at: 5 }, quiet: 0, line: PUSHED });
    assert.equal(pushed, plain);
    more += navy - pushed;
    const [a, b] = [0, PUSHED].map((line) => attackCard({ seed, k, curve: k, by: 'bloom', line, last: 'raid' }));
    assert.deepEqual(b, a);
  }
  assert.ok(more > 0);
});

test("the Bloom's card: its pods in place of dropships, 6, 12 and 18 wherever it is fought, and the sides the first of them fall on; all else as a navy's", () => {
  const seen = new Set();
  for (let seed = 0; seed < 200; seed++) for (const k of [5, 9]) {
    const [its, navy] = ['bloom', 'compact'].map((by) => attackCard({ seed, k, curve: k, by, last: 'raid' })), { fight } = its;
    assert.equal(fight.drops, { raid: 6, assault: 12, siege: 18 }[fight.size]);
    if (fight.kind === 'space') assert.equal(fight.from, null);
    else assert.ok(fight.from.length === (fight.size === 'raid' ? 3 : 4) && new Set(fight.from).size === fight.from.length && fight.from.every((side) => LANDINGS.some(({ id }) => id === side)));
    seen.add(`${fight.kind} ${fight.size}`);
    assert.deepEqual({ ...its, territory: null, fight: { ...fight, by: null, drops: null, from: null } }, { ...navy, territory: null, fight: { ...navy.fight, by: null, drops: null, from: null } });
  }
  assert.equal(seen.size, 8);
});

test('it waits from two sectors on, never before sector 5, till it comes; one at a time, and two sectors at least between two', () => {
  assert.equal(on(at(3)).wrath.at, ATTACK_FROM);
  const early = atWarp(at(4), over());
  assert.equal(early.attack, null, 'not at the warp of the sector that brought it');
  assert.deepEqual(early.wrath, { by: 'hegemony', at: 6 });
  assert.deepEqual(new Set(Array.from({ length: 30 }, (_, seed) => atWarp(at(4, { seed }), over()).due)), new Set([null, 6]), 'drawn at that warp, for the sector after the next');
  let run = coming(on(at(4)));
  assert.equal(atWarp(run, over()).attack.fight.by, 'hegemony', 'offered as sector 6 is chosen');
  run = on({ ...run, territory: { kind: 'rival', sides: ['hegemony'] } });
  assert.deepEqual([run.sector, run.wrath, run.due, run.base.quiet, run.base.last], [6, null, null, BETWEEN, SIZES[run.base.last] && run.base.last], 'skipped: what is done meanwhile brings no second');
  run = on({ ...run, territory: { kind: 'rival', sides: ['hegemony'] } });
  assert.deepEqual([run.wrath, run.due], [{ by: 'hegemony', at: 8 }, null], 'what you do in the quiet counts');
  // Over many runs that take ground from it in every sector: never two in three, and one owed waits, past the sector it may first come at, till it does.
  let waited = 0;
  for (let seed = 0; seed < 60; seed++) {
    let r = { ...at(3, { seed }) }, last = -9;
    for (let k = 4; k < 16; k++) {
      const owed = r.wrath;
      r = on({ ...r, territory: { kind: 'rival', sides: ['hegemony'] } });
      if (r.held) { assert.ok(k - last > BETWEEN, `seed ${seed}: at ${last} and ${k}`); assert.ok(k >= owed.at && k >= ATTACK_FROM); if (k > owed.at) waited++; last = k; } else if (owed) assert.deepEqual(r.wrath, owed, 'the first stands');
    }
    assert.ok(last > 0);
  }
  assert.ok(waited > 20, `${waited} waited`);
  // …counted over runs: a sector you die in is one, the one the tower fell in is none.
  const died = endRun({ ...at(2), base: { ...USUAL, quiet: 4, fell: 'hegemony' } }, over({ cleared: false }), startingProgress(1)).progress.base;
  assert.deepEqual([died.quiet, died.fell], [3, 'hegemony']);
  assert.equal(endRun({ ...at(2), base: { ...USUAL, quiet: 1, fell: 'hegemony' } }, over(), startingProgress(1)).progress.base.fell, null, 'and with the quiet its mark goes');
});

test('never while nothing you bought stands', () => {
  const offered = (base) => atWarp(coming(on(at(4, { base }))), over()).attack;
  assert.equal(offered(newBase()), null, 'the two guns given are not bought');
  assert.equal(offered(fall({ ...USUAL, quiet: 0 }, 'hegemony')), null);
  assert.ok(offered(baseWith({}, { wall: 1 })));
  assert.ok(on(coming(on(at(4, { base: newBase() })))).wrath, 'and it waits till there is something');
  assert.equal(on(at(4, { base: null })).wrath, null, 'a run with no base of its own');
});

test('its card is whole, and going is the next sector: a step on the curve, the war unmoved, nothing of the route counting it', () => {
  const met = new Set();
  for (const side of SIDES) for (let seed = 0; seed < 12; seed++) {
    const run = { ...coming(on(at(6, { side, seed }))), bossless: 1, lastPlanet: 5, lastBattle: 0, planet: false }, cards = routeCards(run);
    const attack = attackBeside(atWarp(run, over()), cards), { by, size, kind, first, drops: n, from, posts } = attack.fight, leg = kind === 'space' ? 'space' : 'surface';
    met.add(kind);
    assert.deepEqual({ ...attack, sectorSeed: 0, fight: 0 }, {
      index: 'base', sectorSeed: 0, environment: 'belt', planet: true, biome: null, boss: null, twist: null, capital: null, battle: null, spaceWaves: null, leg,
      battleOffered: cards[0].battleOffered, ...(cards[0].rogueOffered && { rogueOffered: true }), mix: { kind: 'base' }, territory: { kind: 'open', sides: [NAVY[side]] }, fight: 0,
    });
    assert.equal(environmentOf(attack.sectorSeed), 'belt');
    assert.deepEqual([by, first, n], [NAVY[side], kind === 'both' ? 'ground' : null, kind === 'both' ? bothDrops(8, size) : drops(8, size)]);
    if (kind === 'space') assert.deepEqual([from, posts], [null, null], 'no landing ground, no outpost in it');
    else assert.ok(new Set(from).size === (size === 'raid' ? 2 : 3) && from.every((id) => ['east', 'north', 'west'].includes(id)));
    assert.deepEqual(attackBeside(atWarp(run, over()), cards), attack, 'the same whenever it is asked');

    const next = on(run, over(), { pick: defend });
    assert.deepEqual([next.sector, next.curveLag, next.leg, next.planet, next.fight, next.route.at(-1)], [8, 0, leg, true, attack.fight, 'base']);
    assert.deepEqual([next.bossless, next.lastPlanet, next.snared, next.deadShip, next.lastDuel], [1, 5, false, false, 0]);
    assert.equal(isOrdinary(next), false);
    assert.deepEqual([next.wrath, next.due, next.base.quiet, next.base.last], [null, null, BETWEEN, size]);
    const after = on({ ...next, lastPlanet: 0 }, over(fought({ settle: () => ({ by, fell: false, broken: 0, base: next.base }) })), { plain: false });
    assert.equal(after.lastPlanet, 0, 'no planet of the route');
    assert.equal(after.fight, null);
    assert.equal(after.leg === 'surface', false);
    for (const k of ['rivalCleared', 'borderCleared', 'frontLost']) assert.equal(after.war[k], next.war[k]);
    assert.ok(routeCards({ ...next, fight: null }).some((c) => c.planet), 'its planet is not the route\'s: one is due, and may come');
  }
  assert.deepEqual([...met].sort(), ['both', 'ground', 'space'], 'each was asked');
});

test('the sector is made of your base as the run has it, the attacker\'s ships over it', () => {
  const next = on(coming(on(at(6))), over(), { pick: defend }), { surface, sector } = sectorOptions(next);
  assert.deepEqual(surface, { biome: 'base' });
  assert.deepEqual(sector.fight, { ...next.fight, base: next.base });
  const sim = createSim(sectorOptions(next));
  assert.equal(sim.baseFight.by, 'hegemony');
  assert.equal(sim.baseFight.dropsLeft(), next.fight.drops);
  assert.equal(sectorOptions(on(at(6))).sector.fight, undefined);
  assert.equal(restartSector(next).leg, 'surface');
});

test('an attack in space is flown on the sector\'s space leg, begins whole again when it is flown again, and left half way it settles what it broke', () => {
  const next = Array.from({ length: 60 }, (_, seed) => on(coming(on(at(6, { seed }))), over(), { pick: defend })).find((run) => run.fight?.kind === 'space');
  const { surface, sector } = sectorOptions(next), sim = createSim(sectorOptions(next)), fight = sim.baseFight;
  assert.deepEqual([next.leg, surface, sector.fight], ['space', null, { ...next.fight, base: next.base }]);
  assert.ok(fight.inSpace && !sim.terrain);
  assert.equal(fight.dropsLeft(), next.fight.drops);
  sim.invincible = true;
  for (let t = 0; t < 75; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(fight.broken.length > 0 && fight.over === null, `${fight.broken.length} ${fight.over}`);
  const again = restartSector(next), fresh = createSim(sectorOptions(again)).baseFight;
  assert.deepEqual([again.leg, fresh.broken.length, fresh.dropsLeft()], ['space', 0, next.fight.drops]);
  const end = endRun(next, sim, startingProgress(1)), kept_ = (b) => JSON.stringify([b.spots, b.walls, b.lots, b.ships]);
  assert.ok(fight.settle().broken >= fight.broken.length);
  assert.notEqual(kept_(end.progress.base), kept_(next.base), 'what is broken is kept');
});

/** The run on its way into an attack in both places, begun at `first`, with a base of outposts and everything a usual one has. */
function intoBoth(first) {
  const next = Array.from({ length: 60 }, (_, seed) => on(coming(on(at(6, { seed }))), over(), { pick: (_, card) => (card.fight.kind === 'both' ? begunAt(card, first) : card) })).find((run) => run.fight?.kind === 'both');
  return { ...next, base: { ...next.base, spots: { ...BASES.full.spots }, lots: BASES.full.lots, walls: BASES.full.walls } };
}
const FIRSTS = [['ground', 'surface'], ['space', 'space']], simOfRun = (run) => { const sim = createSim(sectorOptions(run)); sim.invincible = true; return sim; };
const waited = (sim, s) => { for (let t = 0; t < s && sim.baseFight.over === null; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); } return sim; };
const stands = (b) => [b.spots, b.walls, b.lots, b.ships, b.tower, b.fell];

test('an attack in both places begins where you chose, on the ground if you chose nothing, and begins there again', () => {
  for (const [first, leg] of FIRSTS) {
    const run = intoBoth(first), sim = simOfRun(run), again = restartSector(run);
    assert.deepEqual([run.leg, onBase(run), Boolean(sim.baseFight.inSpace), sim.baseFight.handBack().base], [leg, first === 'ground', first === 'space', run.base]);
    const there = crossLeg(run, waited(sim, 5), first === 'space' ? 'surface' : 'space');
    assert.deepEqual([onBase(there), Boolean(simOfRun(there).baseFight.inSpace)], [first === 'space', first === 'ground']);
    assert.deepEqual([again.leg, again.both, restartSector(there).leg, restartSector(there).both], [leg, null, leg, null]);
  }
  assert.equal(intoBoth().leg, 'surface');
});

test('left in the middle, by closing the page, ending the run or shot down, before you crossed and after, above and below: under half its hull the tower falls, at half or more it stands and what is left breaks by its force in both places', () => {
  for (const [first] of FIRSTS) for (const crossed of [false, true]) for (const [how, share] of [['left', 0.8], ['shot down', 0.8], ['left', 0.4], ['shot down', 0.4]]) {
    let run = intoBoth(first), sim = waited(simOfRun(run), 60);
    if (crossed) {
      run = crossLeg(run, sim, onBase(run) ? 'space' : 'surface');
      sim = waited(simOfRun(run), 3);
    }
    if (sim.baseFight.stands) sim.baseFight.stands.tower.dmg.hull = sim.baseFight.stands.tower.dmg.hullMax * share;
    else { run = { ...run, both: { ...sim.baseFight.handBack(), tower: share } }; sim = simOfRun(run); }
    if (how === 'shot down') sim.player.alive = false;
    const name = `${first} ${crossed ? 'crossed' : ''} ${how} ${share}`, broke = new Set(sim.baseFight.handBack().broken).size, falls = share < 0.5;
    assert.equal(sim.baseFight.over, null, name);
    assert.equal(leavingLoses(run, sim), falls, name);
    const progress = { ...startingProgress(1), base: run.base }, { progress: after, summary } = endRun(run, sim, progress);
    assert.deepEqual([summary.base.by, summary.base.fell], [run.fight.by, falls], name);
    if (falls) assert.ok(after.base.fell === run.fight.by && Object.values(after.base.spots).every((t) => t.broken), name);
    else {
      const units = sim.baseFight.handBack();
      assert.ok(summary.base.broken > broke, `${name}: ${summary.base.broken} of ${broke}: all that is left counts, the cruiser with it`);
      assert.ok(units.drops.length > 0 && !after.base.fell, name);
    }
    assert.deepEqual(stands(mergeBase(JSON.parse(JSON.stringify(after.base))).base), stands(after.base), `${name}: saved and read back`);
    assert.equal(endRun({ ...run, over: true }, sim, progress), null, 'once');
  }
});

test('closed as you cross, the clouds before you, it settles once, and as it stood', () => {
  const run = intoBoth('ground'), sim = waited(simOfRun(run), 60), before = sim.baseFight.settle(), there = crossLeg(run, sim, 'space'), progress = { ...startingProgress(1), base: run.base };
  assert.deepEqual(sim.baseFight.settle(), before, 'asked again, the same');
  assert.deepEqual(stands(endRun(run, sim, progress).progress.base), stands(before.base));
  assert.deepEqual(stands(endRun(there, simOfRun(there), progress).progress.base), stands(before.base), 'and the same from the other side of them');
});

test('a run ended with an attack in both places offered has skipped it, as any: the whole of its force, the cruiser with it', () => {
  const run = coming(on(at(6, { seed: Array.from({ length: 60 }, (_, seed) => seed).find((seed) => atWarp(coming(on(at(6, { seed }))), over()).attack.fight.kind === 'both') }))), { fight } = atWarp(run, over()).attack, progress = { ...startingProgress(1), base: run.base };
  assert.deepEqual([fight.kind, fight.force], ['both', forceAt(8, fight.size)]);
  const alone = settleAlone(atWarp(run, over()).base, fight), { summary } = endRun(atWarp(run, over()), over(), progress);
  assert.deepEqual(summary.base, { by: fight.by, fell: false, broken: alone.broken });
});

test('no draw of any other card moves: a run whose attacks are all skipped flies the same cards as one with no base', () => {
  let skipped = 0;
  for (const side of SIDES) for (let seed = 0; seed < 12; seed++) {
    let run = { ...createRun(seed, [], 'wayfarer', side), base: USUAL }, bare = createRun(seed, [], 'wayfarer', side);
    for (let k = 0; k < 13; k++) {
      const sim = over({ battleOver: run.battle ? 'won' : null }), r = atWarp(run, sim), cards = routeCards(r);
      assert.deepEqual(cards, routeCards(bare));
      if (r.attack) skipped++;
      const card = cards[(seed + k) % cards.length];
      run = advanceRun(r, sim, card);
      bare = advanceRun(bare, sim, card);
      const { base, wrath, due, held, yardMended, ...rest } = run;
      assert.deepEqual({ ...rest, base: null, wrath: null, due: null, held: null, yardMended: null }, bare);
    }
  }
  assert.ok(skipped > 40, `${skipped} skipped`);
});

test('half of all assaults and sieges from sector 7 are fought in both places, six in twenty on the ground and four in space; a raid never; and one that is not is where it was before there were any', () => {
  const N = 6000, was = (seed) => (createRng(seed).fork('kind').range(0, 20) < 15 ? 'ground' : 'space'); // (as main drew it until 29 December 2026)
  for (const size of ['assault', 'siege']) {
    const kinds = {};
    for (let i = 0; i < N; i++) {
      const kind = drawKind(createRng(i), 7, size);
      kinds[kind] = (kinds[kind] ?? 0) + 1;
      if (kind !== 'both') assert.equal(kind, was(i));
    }
    for (const [kind, of20] of [['both', 10], ['ground', 6], ['space', 4]]) assert.ok(Math.abs(kinds[kind] / N - of20 / 20) < 0.02, `${size} ${kind} ${kinds[kind]}`);
  }
  for (let i = 0; i < 400; i++) assert.deepEqual([drawKind(createRng(i), 6, 'assault'), drawKind(createRng(i), 12, 'raid')], [was(i), was(i)]);
});

test("an attack's card says about how long it takes, by its place on the curve as its dropships are and by where it is fought: on the ground an assault longer from 8 on, where it brings six; in both places two fewer come, beside a cruiser", () => {
  const told = { ground: {}, space: {}, both: {} };
  for (const curve of [7, 8]) for (let seed = 0; seed < 80; seed++) {
    const { size, kind, minutes, drops: n } = attackCard({ seed, k: 8, curve, by: 'compact', last: 'raid' }).fight;
    told[kind][`${size} ${curve}`] = [minutes, n];
  }
  assert.deepEqual(told.space, { 'raid 7': [2, 2], 'assault 7': [4, 4], 'siege 7': [6, 9], 'raid 8': [2, 3], 'assault 8': [4, 6], 'siege 8': [6, 9] }, 'as many dropships as on the ground');
  assert.deepEqual(told.ground, { 'raid 7': [2, 2], 'assault 7': [3, 4], 'siege 7': [8, 9], 'raid 8': [2, 3], 'assault 8': [5, 6], 'siege 8': [8, 9] });
  assert.deepEqual(told.both, { 'assault 7': [6, 3], 'siege 7': [7, 7], 'assault 8': [6, 4], 'siege 8': [7, 7] });
});

test('what the radar station knows', () => {
  const fight = { by: 'compact', size: 'assault', minutes: 5, kind: 'ground', first: null, drops: 5, from: ['east', 'north', 'west'] }, radar = (level, broken = false) => ({ ...newBase(), lots: level ? { l1: { id: 'radar', level, broken } } : {} });
  assert.deepEqual(knownOf(radar(0), fight), { by: 'compact', size: 'assault', minutes: 5 });
  assert.deepEqual(knownOf(radar(1), fight), { by: 'compact', size: 'assault', minutes: 5, drops: 5 });
  assert.deepEqual(knownOf(radar(2), fight), { by: 'compact', size: 'assault', minutes: 5, drops: 5, from: fight.from });
  assert.deepEqual(knownOf(radar(3, true), fight), { by: 'compact', size: 'assault', minutes: 5 }, 'broken, nothing');
  assert.deepEqual([knownOf(radar(0), { ...fight, kind: 'both' }).both, knownOf(radar(0), { ...fight, kind: 'space' }).both], [true, undefined]);
  const wrath = { wrath: { by: 'compact', at: 7 }, due: 8 };
  assert.deepEqual([6, 7, 8].map((k) => seenSooner(radar(3), wrath, k)), [null, 'compact', null], 'the warp before the one it is offered at');
  assert.deepEqual([seenSooner(radar(2), wrath, 7), seenSooner(radar(3), { wrath: wrath.wrath, due: null }, 7), seenSooner(radar(3, true), wrath, 7)], [null, null, null]);
});

// ---------- skipped ----------

test('skipped, the base fights by itself: the same result every time, some of it broken, the tower never down, and the run is told', () => {
  let broke = 0;
  for (let seed = 0; seed < 60; seed++) {
    const run = coming(on(at(4 + (seed % 8), { seed, side: SIDES[seed % 4] }))), a = on(run), b = on(run, over(), { pick: (cards) => cards.at(-1) });
    assert.deepEqual([a.base, a.held], [b.base, b.held], 'whichever way you went');
    const gone = keysOf(a.base).filter((k) => thingAt(a.base, k).broken);
    assert.deepEqual(a.held, { by: run.wrath.by, fell: false, broken: gone.length });
    assert.ok(gone.every((k) => thingAt(a.base, k).broken === true), 'none marked as fallen');
    assert.equal(a.base.fell, null);
    assert.ok(gone.length <= Math.ceil(keysOf(USUAL).length / 2));
    assert.deepEqual(mergeBase(a.base), { base: a.base, paidBack: 0 }, 'saved and read back as it is');
    assert.equal(on(a).held, null, 'told in one sector');
    broke += gone.length;
  }
  assert.ok(broke / 60 > 1.5 && broke / 60 < 7, `${broke / 60} broken`);
});

test('the run ended with an attack offered has skipped it; one still on its way is over with the run', () => {
  const progress = { ...startingProgress(1), base: { ...USUAL, starts: 2 } }, run = coming(on(at(5)));
  const skipped = on(run), quit = endRun(atWarp(run, over()), over(), progress);
  assert.deepEqual(quit.progress.base, { ...skipped.base, starts: 2 }, 'what breaks is what breaks either way');
  assert.deepEqual(quit.summary.base, skipped.held);
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(quit.summary))).base, skipped.held);
  const before = endRun(run, over(), progress);
  assert.deepEqual([before.progress.base, 'base' in before.summary], [{ ...USUAL, starts: 2 }, false], 'the gate not reached');
  assert.deepEqual(endRun(skipped, over(), progress).summary.base, skipped.held, 'the run ended in the next sector says it too');
});

test('what a fight over it broke is kept, and its fall', () => {
  const progress = { ...startingProgress(1), base: USUAL }, run = on(coming(on(at(5))), over(), { pick: defend }), { by } = run.fight;
  const hurt = breakAt(breakAt(run.base, 'i2'), 'wall1');
  const left = (settled, sim = {}) => over({ cleared: false, ...fought({ over: null, towerShare: () => 1, settle: () => ({ by, ...settled }), ...sim }) });
  const won = left({ fell: false, broken: 3, base: hurt }, { over: 'won' });
  won.cleared = true;
  const next = on(run, won), kept = { ...hurt, yard: { cleared: 1, next: null }, feast: FEAST }; // the sector you hold it in is one cleared, for its yard
  assert.deepEqual([next.base, next.held], [{ ...kept, quiet: BETWEEN - 1, feast: FEAST - 1 }, null], 'told as it was won, so not again, and the town feasts for three sectors more');
  assert.deepEqual(atWarp(run, won).base, kept, 'and shown at the warp already');
  assert.deepEqual(endRun(run, won, progress).progress.base, { ...kept, quiet: BETWEEN - 1, feast: FEAST - 1 });
  assert.equal(atWarp(run, left({ fell: false, broken: 3, base: hurt })).base.feast, 0, 'none for a fight you left');

  const down = endRun(run, left({ fell: true, broken: 3, base: fall(hurt, by) }), progress);
  assert.deepEqual([down.progress.base.quiet, down.progress.base.fell, down.summary.base], [QUIET, by, { by, fell: true, broken: 3 }], 'six whole sectors more');
  assert.equal(thingAt(down.progress.base, 'i1').broken, 'fell');
  assert.equal(thingAt(down.progress.base, 'i2').broken, true);
});

test('leaving a fight over your base loses the tower only while it is under half', () => {
  const run = on(coming(on(at(5))), over(), { pick: defend }), sim = (share, { ended = null, told = false } = {}) => ({ ...over({ cleared: false }), ...fought({ over: ended, lostIfLeft: lostIfLeft(ended, told, share) }) });
  assert.deepEqual([leavingLoses(run, sim(0.49)), leavingLoses(run, sim(0.5)), leavingLoses(run, sim(0.3, { ended: 'won' })), leavingLoses(run, sim(0.3, { told: true }))], [true, false, false, false]);
});

test('held, it pays as any sector does with 2 of standing and 1 more', () => {
  const run = on(coming(on(at(5))), over(), { pick: defend }), sim = (ended) => over({ cleared: ended === 'won', ...fought({ over: ended, towerShare: () => 1, settle: () => ({ by: 'hegemony', fell: false, broken: 0, base: run.base }) }) });
  const progress = startingProgress(1), won = endRun(run, sim('won'), progress).summary, left = endRun(run, sim(null), progress).summary;
  assert.equal(won.standing.gained - left.standing.gained, 3);
  assert.equal(won.mastery[0].gained - left.mastery[0].gained, 2);
  assert.equal(won.fromSectors - left.fromSectors, 100);
  assert.equal(endRun(advanceRun(run, sim('won'), routeCards(run)[0]), over({ cleared: false }), progress).summary.standing.gained, won.standing.gained, 'and keeps it');
});

test('no order of being attacked, skipping, falling, fixing, salvaging and reloading gains a credit', () => {
  for (let seed = 0; seed < 150; seed++) {
    const rng = createRng(seed), start = 60000;
    let base = newBase(), wallet = start;
    const act = (a) => {
      const r = tryAct(base, a, wallet);
      if (r.ok) [base, wallet] = [r.base, wallet - r.cost];
      return r.ok;
    };
    for (const l of ['l1', 'l2', 'l3', 'l4']) act({ do: 'buy', at: l, id: ['homes', 'power', 'workshop', 'radar'][Number(l[1]) - 1] });
    for (let i = 1; i <= 8; i++) act({ do: 'buy', at: `wall${i}` });
    for (const [spot, id] of [['i1', 'generator'], ['i2', 'repairrig'], ['w1', 'beamtower'], ['o1', 'mortar']]) act({ do: 'buy', at: spot, id });
    act({ do: 'buy', at: 'port' });
    const worth = wallet;
    for (let i = 0; i < 25; i++) {
      const keys = keysOf(base);
      const what = rng.pick(['attack', 'attack', 'fall', 'fix', 'fixAll', 'salvage', 'improve', 'reload']);
      if (what === 'attack') base = settleAlone(base, { by: 'compact', force: 2 * rng.int(4, 8), seed: seed * 100 + i }).base;
      else if (what === 'fall') base = fall(base, 'compact');
      else if (what === 'reload') {
        const back = mergeBase(JSON.parse(JSON.stringify(base)));
        assert.deepEqual(back, { base, paidBack: 0 });
      } else if (keys.length) act({ do: what, at: rng.pick(keys) });
    }
    for (const k of keysOf(base).reverse()) if (thingAt(base, k).broken) act({ do: 'salvage', at: k });
    assert.ok(wallet <= start && wallet - worth <= (start - worth) / 2, `seed ${seed}: ${worth} to ${wallet}`);
  }
});

test('skipping breaks what the design\'s table says of each size, and fixing a raid or an assault costs no more on average than defending would have paid, with any base', () => {
  for (const [name, base] of Object.entries(BASES)) for (const s of [5, 8, 12, 14]) for (const size of ATTACKS) {
    if (size === 'siege' && s < 8) continue;
    const r = skippedAt(base, s, size, 400);
    assert.ok(r.fixing <= r.pay || size === 'siege', `${name}, sector ${s}, ${size}: ${Math.round(r.fixing)} against ${r.pay}`);
    assert.ok(Math.abs(r.broken - Math.min(r.rule, Math.ceil(r.stands / 2))) < 0.35, `${name}, sector ${s}, ${size}: ${r.broken} broken, ${r.rule} by the rule`);
  }
  for (const [name, s, want] of [['usual', 8, [1.0, 3.4, 6.7]], ['usual', 12, [1.7, 5.5, 10.6]], ['full', 8, [0.3, 1.1, 2.3]], ['full', 12, [0.5, 1.9, 4.0]]]) ATTACKS.forEach((size, i) => assert.ok(Math.abs(skippedAt(BASES[name], s, size, 1).rule - want[i]) < 0.15, `${name} ${s} ${size}: ${skippedAt(BASES[name], s, size, 1).rule}`));
});

test('with outposts, one or four, fixing a raid or an assault skipped still costs no more on average than defending would have paid, and going is still the better', () => {
  for (const n of [1, 4]) for (const name of ['usual', 'full']) for (const s of [8, 12]) for (const size of ['raid', 'assault']) {
    const r = skippedAt(withPosts(BASES[name], n), s, size, 600);
    assert.ok(r.fixing <= r.pay, `${n} at ${name}, sector ${s}, ${size}: ${Math.round(r.fixing)} against ${r.pay}`);
  }
  const worth = (go) => { const cells = PILOTS.map((side) => worthOf({ side, base: withPosts(USUAL, 4), length: LENGTHS.ordinary, runs: 40, go })), sum = (k) => cells.reduce((n, c) => n + c[k], 0); return (sum('pay') - sum('fixing')) / sum('attacks'); };
  assert.ok(worth(true) > worth(false) + 300);
});

test('the size: a raid first of all, by the sector and the line then, no siege before sector 8 nor after a siege', () => {
  assert.deepEqual(Object.keys(SIZES), ATTACKS);
  const N = 4000, share = (k, how) => { const n = { raid: 0, assault: 0, siege: 0 }; for (let i = 0; i < N; i++) n[drawSize(createRng(i), k, how)]++; for (const size of ATTACKS) n[size] *= 100 / N; return n; };
  assert.deepEqual(share(12, {}), { raid: 100, assault: 0, siege: 0 });
  for (const [k, how, want] of [
    [5, {}, [40, 60, 0]], [7, {}, [40, 60, 0]], [8, {}, [35, 40, 25]], [11, {}, [20, 40, 40]], [14, {}, [20, 40, 40]],
    [7, { line: PUSHED }, [35, 65, 0]], [8, { line: PUSHED }, [20, 40, 40]], [8, { line: PUSHED - 1 }, [35, 40, 25]], [12, { line: 90 }, [20, 40, 40]], [12, { last: 'siege' }, [20, 80, 0]],
  ]) { const got = share(k, { last: 'raid', ...how }); ATTACKS.forEach((size, i) => assert.ok(Math.abs(got[size] - want[i]) < 3, `${k} ${JSON.stringify(how)}: ${JSON.stringify(got)}`)); }
});

test('the chance that one owed comes: 45, 65 and 90 in 100 from sectors 5, 8 and 11, 65 and 90 with the line pushed, and none in the quiet', () => {
  const N = 4000, wrath = { by: 'compact', at: 5 }, chance = (k, line = 0, more = {}) => { let n = 0; for (let seed = 0; seed < N; seed++) n += comesNext({ seed, k, wrath, quiet: 0, line, ...more }) ? 100 / N : 0; return n; };
  for (const [k, line, want] of [[5, 0, 45], [7, 0, 45], [8, 0, 65], [10, 0, 65], [11, 0, 90], [5, PUSHED, 65], [8, PUSHED, 90], [12, PUSHED, 90]]) assert.ok(Math.abs(chance(k, line) - want) < 3, `${k}, ${line}: ${chance(k, line)}`);
  assert.deepEqual([chance(8, 0, { quiet: 1 }), chance(8, 0, { wrath: null }), chance(8, 0, { wrath: { by: 'compact', at: 9 } })], [0, 0, 0]);
});

test('how often it comes: 0.8 a run for those that end at sector 4 to 10, and 2 at 8 to 14, more with the line pushed, never more than one sector in three; and all skipped and paid for takes under 15 in 100 of what is earned', () => {
  const sum = (length, base, more) => PILOTS.map((side) => pace({ side, base, length, runs: 60, ...more })).reduce((a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]])));
  for (const [length, line, from, to] of [[LENGTHS.ordinary, 0, 0.65, 0.95], [LENGTHS.long, 0, 1.75, 2.25], [LENGTHS.ordinary, PUSHED, 0.8, 1.2], [LENGTHS.long, PUSHED, 1.9, 2.5]]) {
    const t = sum(length, BASES.usual, { line }), each = t.attacks / (60 * PILOTS.length);
    assert.ok(each > from && each < to, `runs of ${length}, line ${line}: ${each.toFixed(2)} a run`);
    assert.ok(t.sectors / t.attacks >= 3);
  }
  for (const [name, length] of [['usual', LENGTHS.newer], ['usual', LENGTHS.long], ['full', LENGTHS.ordinary]]) for (const line of [0, PUSHED]) {
    const t = sum(length, BASES[name], { fix: true, line });
    assert.ok(t.fixing < 0.15 * t.earned, `${name}, ${length}, line ${line}: ${t.fixing} of ${t.earned}`);
  }
});

test('tower armour that a fall broke gives nothing till it is fixed', () => {
  const hull = (tower) => standsOf({ ...newBase(), tower })[0].hull;
  assert.equal(hull({ level: 3 }), STAND_HULL.tower[2]);
  assert.equal(hull({ level: 3, broken: 'fell' }), STAND_HULL.tower[0]);
});

test('a save saying something else than a side brought the tower down is read as nobody', () => {
  const read = (fell) => mergeBase({ quiet: 3, fell }).base.fell;
  assert.equal(read('hegemony'), 'hegemony');
  for (const odd of ['xyz', 'toString', 7]) assert.equal(read(odd), null, String(odd));
});

test('how a skipped attack ended is not told in a jump trap, but once out of it', () => {
  const held = { by: 'hegemony', fell: false, broken: 2 };
  assert.equal(heldToTell({ held }, { snare: {} }), null);
  assert.equal(heldToTell({ held }, { snare: null }), held);
});

test('what the take-off calls broken is what the build map lists: the armour, not a tower that never had any', () => {
  assert.equal(brokenIn(fall(newBase(), 'hegemony')), keysOf(newBase()).length);
  const armoured = { ...newBase(), tower: { level: 2 } };
  assert.equal(brokenIn(fall(armoured, 'hegemony')), keysOf(armoured).length);
});

test('a sector cleared is one for the Garage’s bay too, once', () => {
  const base = { ...newBase(), lots: { l10: { id: 'garage', level: 1 } }, vehicles: [{ id: 'tank', make: 'compact', level: 1, hull: 0.5 }] }, run = { ...at(1, { base }), ...PLAIN };
  assert.equal(atWarp(atWarp(run, over()), over()).base.lots.l10.cleared, 1);
  const next = atWarp(on(run), over()).base;
  assert.deepEqual([next.vehicles, next.lots.l10], [[{ id: 'tank', make: 'compact', level: 1 }], { id: 'garage', level: 1 }]);
});

test('the yard counts sectors cleared, over runs, once each, and a visit counts none', () => {
  const base = breakAt(breakAt({ ...newBase(), lots: { l1: { id: 'builders', level: 1 }, l2: { id: 'radar', level: 1 } } }, 's1'), 'l2'); // 75 and 200 to fix, three sectors each
  const progress = { ...startingProgress(1), base }, broken = (b) => keysOf(b).filter((k) => thingAt(b, k).broken);
  let run = { ...at(1, { base }), ...PLAIN };
  assert.equal(atWarp(run, over()).base.yard.cleared, 1);
  assert.equal(atWarp(atWarp(run, over()), over()).base.yard.cleared, 1, 'asked again, or back from a visit, it counts once');
  run = on(run);
  assert.equal(run.base.yard.cleared, 1);
  const died = endRun(run, over({ cleared: false }), progress).progress.base;
  assert.equal(died.yard.cleared, 1, 'a sector you die in is none');
  assert.equal(endRun(atWarp(run, over()), over(), progress).progress.base.yard.cleared, 2, 'ended at the gate, it counts once');
  const quit = endRun(run, over(), progress).progress.base;
  assert.deepEqual([quit.yard.cleared, broken(quit)], [2, ['s1', 'l2']], 'cleared and ended before the gate, it counts');
  const next = on({ ...at(1, { base: quit }), ...PLAIN }); // another run
  assert.deepEqual([next.base.yard.cleared, broken(next.base), next.yardMended], [0, ['l2'], { at: 's1', thing: 'flak' }]);
  assert.equal(on(next).yardMended, null, 'told in one sector');
});

test('with a yard or without, going and winning leaves you better off than skipping', () => {
  for (const yard of [0, 1, 3]) {
    const worth = (go) => { const cells = PILOTS.map((side) => worthOf({ side, base: withYard(USUAL, yard), length: LENGTHS.ordinary, runs: 40, go })), sum = (k) => cells.reduce((n, c) => n + c[k], 0); return { each: (sum('pay') - sum('fixing')) / sum('attacks'), mended: sum('yard') }; };
    const skipped = worth(false), went = worth(true);
    assert.ok(went.each > skipped.each + 300, `yard ${yard}: ${Math.round(went.each)} going, ${Math.round(skipped.each)} skipping`);
    assert.equal(skipped.mended > 0, yard > 0);
  }
});

test('the defending ships guard it: the first eight on duty, those who would fly first, by level; they break three times as readily, and never more than half of what does', () => {
  const ship = (level, broken) => ({ ship: 'wayfarer', level, ...(broken && { broken: true }) }), hangar = { id: 'hangar', level: 3 }, at = (ships) => guardOf({ ...newBase(), lots: { l4: hangar }, ships }) - guardOf(newBase());
  assert.deepEqual([at([ship(1)]), at([ship(2), ship(3)]), at([ship(3, true)])], [1.5, 1.5 * 1.25 + 1.5 * 1.5, 0]);
  assert.equal(at([...Array(8).fill(ship(1)), ...Array(8).fill(ship(3))]), 8 * 1.5, 'no more than fly at once, the first of the line');
  const base = { ...baseWith({}), lots: { l1: { id: 'homes', level: 2 }, l2: { id: 'power', level: 1 }, l3: { id: 'radar', level: 1 }, l4: hangar }, ships: Array.from({ length: 16 }, (_, i) => ship(i < 8 ? 3 : 1)) };
  let ships = 0, all = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const keys = drawBroken(base, 4, createRng(seed)), hit = keys.filter((k) => placeOf(k) === 'ship');
    assert.ok(hit.length <= 2 && hit.every((k) => Number(k.slice(4)) < 8), keys.join());
    ships += hit.length;
    all += keys.length;
  }
  assert.ok(ships > 0.35 * all, `${ships} of ${all}`);
});

test('an attack never reaches the store nor the reserve, and what comes goes by neither; but owning them brings one', () => {
  const stored = Array.from({ length: 12 }, (_, i) => ({ id: Object.keys(DEFENCES)[i], level: 3 }));
  const four = { ...USUAL, ships: Array.from({ length: 4 }, (_, i) => ({ ship: 'wayfarer', level: 1, look: i })) }; // …which the Hangar has places for
  const rich = { ...four, ships: [...four.ships, ...Array.from({ length: 5 }, (_, i) => ({ ship: 'ironclad', level: 3, look: 4 + i }))], store: stored }, duty = onDuty(rich);
  assert.equal(duty.length, 4);
  assert.equal(guardOf(rich), guardOf(four));
  for (let seed = 1; seed <= 400; seed++) {
    const { base } = settleAlone(rich, { by: 'compact', force: 16, seed });
    assert.deepEqual(base.store, stored);
    assert.ok(base.ships.every((s, i) => !s.broken || duty.includes(`ship${i}`)), `seed ${seed}`);
  }
  for (let seed = 0; seed < 20; seed++) {
    const [a, b] = [rich, four].map((base) => atWarp(coming(on(at(4 + (seed % 8), { seed, base: { ...base, last: 'raid' } }))), over()).attack);
    assert.ok(a);
    assert.deepEqual(a, b, 'card for card');
  }
  assert.ok(worthTaking({ ...newBase(), spots: {}, store: [{ id: 'flak', level: 1 }] }), 'an empty base with a store is still attacked');
});

test('on a base with everything built, taking the guns down before a skipped attack costs more to mend than leaving them', () => {
  const cost = (base) => { let all = 0; for (let seed = 1; seed <= 400; seed++) all += fixAll(settleAlone(base, { by: 'compact', force: forceAt(12), seed }).base).cost; return all / 400; };
  const away = { ...BASES.full, spots: {}, store: Object.values(BASES.full.spots) };
  assert.ok(cost(away) > 1.5 * cost(BASES.full), `${cost(away)} and ${cost(BASES.full)}`);
});

test('a fight left with those on duty shot down breaks none in reserve, who never flew: neither as the tower falls nor by what is left of the attack', () => {
  const base = { ...baseWith({}), lots: { l1: { id: 'hangar', level: 1 } }, ships: Array.from({ length: 10 }, (_, look) => ({ ship: 'wayfarer', level: 1, look })) };
  for (const share of [0.2, 0.9]) for (let seed = 1; seed <= 12; seed++) {
    const sim = baseSim({ seed, sector: 12, base }), { dmg } = sim.baseFight.stands.tower;
    sim.baseFight.broken.push('ship0', 'ship1', 'ship2', ...(share < 0.5 ? ['ship3'] : []));
    dmg.hull = dmg.hullMax * share;
    const end = sim.baseFight.settle();
    assert.equal(end.fell, share < 0.5);
    assert.ok(end.base.ships.slice(4).every((s) => !s.broken), `seed ${seed}, tower at ${share}: ${end.base.ships.map((s) => s.broken ?? '-')}`);
  }
});
