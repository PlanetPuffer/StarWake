// From the fight to its music (conductor.js): on real sims where they can be had in a step or two, and on the few fields it
// reads where a fight would take minutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createConductor } from '../src/audio/conductor.js';
import { DUEL, INCURSION, LAST, SECTOR, ordinary } from '../src/audio/score.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { BREAKUP_TIME } from '../src/sim/capitalbreak.js';
import { sectionOf } from '../src/sim/capitalraid.js';
import { JUMP_PER_ENGINE, JUMP_TIME } from '../src/sim/finisher.js';
import { ROOT } from '../src/sim/hiveark.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { PLAYABLE_SIDES } from '../src/sim/sides.js';
import { createSide, lose } from '../src/sim/squad.js';
import { bloomHeld, fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { battleSector, capitalsOf, launched } from './battlekit.js';
import { breakPart, fell, raidSector } from './capitalkit.js';
import { duelSim } from './duelkit.js';
import { DT, arena, controls } from './simkit.js';

/** A conductor and what it tells the game's sound: `look(sim, ...events)` is one frame of it and all it said in it, `at(sim)` one more and the scene it last asked for. */
function follow() {
  let said = [], scene = null;
  const audio = Object.fromEntries(['setScene', 'setHurt', 'setNear', 'setHeat', 'drumFill', 'endMusic'].map((name) => [name, (...a) => { said.push([name, ...a]); if (name === 'setScene') [scene] = a; }]));
  const conduct = createConductor(audio), look = (sim, ...events) => { said = []; conduct(events, sim); return said; };
  return { look, at: (sim) => { look(sim); return scene; } };
}
const only = (said, name) => said.filter(([what]) => what === name);
const sector = (more) => ({
  phase: 'wave', waveIndex: 0, waveTotal: 4, boss: null, battleOver: null, cleared: false, time: 0, enemies: [], lockingPlayer: [], ordnance: { homingOn: () => [] }, capitals: [], hurtYou: { by: -1 }, mission: null, territory: null, terrain: null, plan: { planets: [] }, deadShip: null,
  ship: { side: 'compact' }, player: { alive: true, dmg: { shield: 0, shieldMax: 0, hull: 100, hullMax: 100 }, flight: { position: new Vector3() } }, ...more });
const cap = (side, hp) => ({ side, battle: true, hullBar: { hp, max: 100 } });
const war = (ours, theirs, more) => sector({ phase: 'battle', capitals: [cap('compact', ours), cap('hegemony', theirs)], ...more });
const calm = { scene: 'sector', stage: SECTOR.calm };

test("a sector's own band follows its waves, and is calm between them", () => {
  const { at } = follow(), stage = (more) => at(sector(more)).stage;
  assert.deepEqual([0, 1, 2, 3].map((waveIndex) => stage({ waveIndex })), [SECTOR.first, SECTOR.first, SECTOR.middle, SECTOR.last]);
  assert.equal(stage({ waveTotal: 1 }), SECTOR.last);
  for (const phase of ['arrive', 'breather', 'boss', 'surface', 'warped', 'free']) assert.equal(stage({ phase }), SECTOR.calm, phase);
  assert.equal(stage({ phase: 'gate' }), SECTOR.gate);
});

test('an attack on your own base is no ordinary fight, in space or on its ground: the band has it, and its heat is not asked for', () => {
  const baseFight = { over: null }, there = [{ id: 3, alive: true, side: 'rogue', attacker: true }];
  for (const more of [{}, { phase: 'defend', waveIndex: 1, enemies: there }]) {
    const own = follow(), { look } = follow();
    assert.ok(ordinary(own.at(sector(more))));
    const said = look(sector({ ...more, baseFight })), [[, state]] = only(said, 'setScene');
    assert.ok(!ordinary(state) && state.stage === SECTOR.first, JSON.stringify(state));
  }
  assert.equal(follow().at(sector({ phase: 'breather', baseFight })).stage, SECTOR.calm);
});

test('something great near in calm flight is told once, and a flight along its edge does not flicker', () => {
  const at = (x) => ({ flight: { position: new Vector3(x, 0, 0) }, radius: 200, alive: true });
  const great = { planet: (x) => ({ plan: { planets: [{ pos: [x, 0, 0], radius: 200 }] } }), 'dead ship': (x) => ({ deadShip: at(x) }), capital: (x) => ({ capitals: [at(x)] }) };
  for (const [what, of] of Object.entries(great)) {
    const { look } = follow(), told = (more) => only(look(sector({ phase: 'breather', ...more })), 'setNear').map(([, on]) => on);
    assert.deepEqual(told(of(1000)), [], what);
    assert.deepEqual(told(of(890)), [true], what);
    for (let i = 0; i < 40; i++) assert.deepEqual(told(of(900 + 60 * Math.sin(i))), [], what);
    assert.deepEqual(told(of(1150)), [false], what);
    for (let i = 0; i < 40; i++) assert.deepEqual(told(of(1000 + 60 * Math.sin(i))), [], what);
    assert.deepEqual([of(890), { ...of(890), phase: 'wave' }, { ...of(890), phase: 'gate' }, { ...of(890), terrain: {} }].map((more) => told(more)[0]), [true, false, true, false], `${what}: calm flight's only`);
  }
  assert.deepEqual(only(follow().look(sector({ phase: 'breather', capitals: [{ ...at(300), alive: false }] })), 'setNear'), []);
});

test("an objective's attacks are its waves, and it is calm while none of them is there", () => {
  const there = [{ id: 3, alive: true, side: 'rogue', attacker: true }], { at } = follow();
  for (const phase of ['escort', 'defend', 'intercept']) {
    const stage = (waveIndex, enemies) => at(sector({ phase, waveIndex, enemies })).stage; // waveIndex: how many have come
    assert.deepEqual([1, 2, 3, 4].map((n) => stage(n, there)), [SECTOR.first, SECTOR.first, SECTOR.middle, SECTOR.last], phase);
    assert.deepEqual([stage(0, []), stage(2, []), stage(2, [{ ...there[0], attacker: undefined }]), stage(2, [{ ...there[0], alive: false }])], Array(4).fill(SECTOR.calm), phase);
  }
});

test('a courier still running is the fight, though none of its escort is left; gone, it is calm', () => {
  const { at } = follow(), stage = (courier, waveIndex = 1) => at(sector({ phase: 'intercept', waveIndex, courier })).stage;
  assert.deepEqual([stage({ alive: true }), stage({ alive: true }, 0), stage({ alive: true }, 4)], [SECTOR.first, SECTOR.first, SECTOR.last]);
  assert.deepEqual([stage({ alive: false }), stage(null)], [SECTOR.calm, SECTOR.calm]);
});

test('a real objective: calm till its first attack, then the band of a wave, and its ending', () => {
  for (const kind of ['escort', 'defend', 'intercept']) {
    const run = { ...createRun(7, [], 'wayfarer', 'compact'), sector: 6, planet: false, twist: null, territory: fillTerritory(kind === 'defend' ? 'yours' : 'rival1', 'compact', 'hegemony'), mix: { kind, wing: 0 } };
    const sim = createSim(sectorOptions(run)), { look } = follow(), said = [];
    sim.invincible = true;
    const steps = (done, s = 90) => { for (let i = 0; i < s / DT && !done(); i++) { sim.step(DT, controls(sim)); said.push(...look(sim, ...sim.drainEvents())); } assert.ok(done(), kind); };
    steps(() => sim.phase === kind && sim.enemies.some((e) => e.attacker));
    assert.deepEqual(said.map(([, state]) => state.stage), [SECTOR.calm, SECTOR.first], kind);
    said.length = 0;
    for (let i = 0; i < 40 && !sim.cleared; i++) { sim.skipWave(); steps(() => true); steps(() => sim.time > i, 1); }
    assert.deepEqual(only(said, 'endMusic'), [['endMusic', true, null]], kind);
  }
});

/** Real sims, stepped with nobody at the stick, `look` told every frame's events: all that was said until `done()`, for at most `seconds`. */
function until(sim, look, done, seconds) {
  const said = [];
  for (let i = 0; i < seconds / DT && !done(); i++) { sim.step(DT, controls(sim)); said.push(...look(sim, ...sim.drainEvents())); }
  assert.ok(done(), 'it never came');
  return said;
}
const raid = (stage, theirs) => ({ scene: 'raid', stage, theirs });

test("a raid takes its capital's side's tune and a player for each section fallen, the third with the finisher", () => {
  for (const holder of PLAYABLE_SIDES) {
    const sim = raidSector(3, 8, holder), { look, at } = follow();
    assert.deepEqual(until(sim, look, () => sim.phase === 'raid', 10).at(-1), ['setScene', raid(0, holder)]);
    const { cap } = sim.raidStatus();
    until(sim, look, () => sim.time > 8, 8); // arrived
    for (const [s, stage] of [[0, 1], [1, 2]]) {
      fell(sim, cap, s);
      if (holder === 'bloom') for (const p of cap.parts.filter((q) => q.alive && q.role === ROOT && sectionOf(q) === s)) breakPart(sim, p); // its sacs grow back till their roots are cut
      assert.ok(cap.fallen.has(s) && !sim.finisher, `${holder} ${s}`);
      assert.deepEqual(at(sim), raid(stage, holder));
    }
    sim.skipWave();
    assert.deepEqual(until(sim, look, () => sim.finisher, 2), [['setScene', raid(LAST, holder)]], 'paid as she is crippled, and no ending yet');
  }
});

test('a capital finished: the band holds till she has broken up, and then it is won', () => {
  const sim = raidSector(), { look } = follow();
  until(sim, look, () => sim.phase === 'raid', 10);
  sim.skipWave();
  until(sim, look, () => sim.finisher, 2);
  sim.skipWave();
  until(sim, look, () => sim.finisher.over === 'finished', 1);
  assert.deepEqual(until(sim, look, () => sim.phase === 'gate', BREAKUP_TIME + 1), [['endMusic', true, null], ['setScene', { scene: 'sector', stage: SECTOR.gate }]]);
});

test('a capital that jumps away gives no chords: the band is let go for the gate', () => {
  const sim = raidSector(), { look } = follow();
  until(sim, look, () => sim.phase === 'raid', 10);
  sim.skipWave();
  assert.deepEqual(until(sim, look, () => sim.phase === 'gate', JUMP_TIME.meridian + 6 * JUMP_PER_ENGINE), [['setScene', raid(LAST, 'compact')], ['setScene', { scene: 'sector', stage: SECTOR.gate }]]);
  assert.equal(sim.finisher.over, 'jumped');
});

test('you fall in a raid: her tune', () => {
  const sim = raidSector(3, 8, 'bloom'), { look } = follow();
  until(sim, look, () => sim.phase === 'raid', 10);
  sim.player.alive = false;
  assert.deepEqual(look(sim), [['endMusic', false, 'bloom'], ['setScene', null]]);
});

const duel = (stage) => ({ scene: 'duel', stage, mine: 'compact', theirs: 'hegemony' });
test('a duel plays from the seconds to form up, and turns with a side down to its last pair', () => {
  const sim = duelSim({ wing: 4 }), { look, at } = follow();
  for (let i = 0; i < 20 && sim.phase !== 'formup'; i++) { sim.skipWave(); until(sim, look, () => true, 1); for (let k = 0; k < 60; k++) { sim.step(DT, controls(sim)); look(sim, ...sim.drainEvents()); } }
  assert.deepEqual(at(sim), duel(DUEL.sides));
  until(sim, look, () => sim.phase === 'duel', 30);
  assert.deepEqual(at(sim), duel(DUEL.sides));
  const { theirs, foes } = sim.duel;
  for (const p of foes.slice(0, theirs.size - 3)) lose(theirs, p.id);
  assert.equal(at(sim).stage, DUEL.sides, 'three left');
  lose(theirs, foes.at(-1).id);
  assert.deepEqual(at(sim), duel(DUEL.pair));
  sim.skipWave(); // won
  const said = until(sim, look, () => sim.phase === 'gate', 20);
  assert.deepEqual(said, [['endMusic', true, null], ['setScene', calm], ['setScene', { scene: 'sector', stage: SECTOR.gate }]], 'once, as it is decided, and its pay adds none');
});

test("a side of two has no last pair till one of them is out, and yours counts as theirs does", () => {
  const { at } = follow(), ours = createSide([1, 2]), theirs = createSide([5, 6, 7, 8]), stage = () => at(sector({ phase: 'duel', duel: { over: null, ours, theirs, foes: [{ side: 'hegemony' }] } })).stage;
  assert.equal(stage(), DUEL.sides);
  lose(ours, 1);
  assert.equal(stage(), DUEL.pair);
});

test('a duel ends as it was decided: won, lost to their tune, and nothing where it was drawn or you left', () => {
  for (const [over, ending] of [['won', [['endMusic', true, null]]], ['lost', [['endMusic', false, 'hegemony']]], ['drawn', []], ['left', []]]) {
    const sim = sector({ phase: 'duel', duel: { over: null, ours: createSide([1, 2, 3]), theirs: createSide([5, 6, 7]), foes: [{ side: 'hegemony' }] } }), { look } = follow();
    look(sim);
    sim.duel.over = over;
    assert.deepEqual(look(sim), [...ending, ['setScene', calm]], over);
  }
});

test("in the Bloom's own space a wave is its incursion's, roused from half way; between them it is calm", () => {
  const territory = fillTerritory('rival2', 'compact', 'hegemony'), { at, look } = follow(), stages = (waveTotal) => Array.from({ length: waveTotal }, (_, waveIndex) => at(sector({ territory, waveIndex, waveTotal })).stage);
  assert.ok(bloomHeld(territory));
  assert.deepEqual(at(sector({ territory })), { scene: 'incursion', stage: INCURSION.quiet, theirs: 'bloom' });
  const { quiet, roused } = INCURSION;
  assert.deepEqual([1, 2, 3, 4].map(stages), [[roused], [quiet, roused], [quiet, quiet, roused], [quiet, quiet, roused, roused]]);
  assert.deepEqual(at(sector({ territory, phase: 'breather' })), calm);
  assert.equal(at(sector({ territory: fillTerritory('bloomBorder', null, 'hegemony') })).scene, 'sector', 'a border with it is not');
  const sim = sector({ territory, waveIndex: 3 });
  look(sim);
  assert.deepEqual(look(sim), [], 'no ending while it is fought');
  Object.assign(sim, { cleared: true, phase: 'gate' });
  assert.deepEqual(look(sim)[0], ['endMusic', true, null]);
});

test("every boss there is brings its side's music, a stage a phase, and its last stand the last", () => {
  const scene = { compact: 'machine', hegemony: 'iron', rogue: 'iron', bloom: 'voices' };
  for (const role of Object.keys(BOSS_PHASES)) {
    const sim = arena(), boss = sim.spawnBoss(undefined, role), { look, at } = follow(), stage = (n) => ({ scene: scene[boss.side], stage: n, theirs: boss.side });
    assert.deepEqual(at(sim), stage(0), role);
    boss.phase = 2;
    assert.deepEqual(at(sim), stage(1), role);
    boss.phase = 3;
    assert.deepEqual(look(sim), [['setScene', stage(2)]], role);
    assert.deepEqual(look(sim, { type: 'lastStand', id: boss.id }), [['setScene', stage(LAST)]], role);
    assert.deepEqual(look(sim), [], 'and says it once');
  }
});

test('a boss dead is a fight won, and the calm after it; the sector it clears adds no second ending', () => {
  const sim = sector({ phase: 'boss', boss: { id: 5, alive: true, side: 'bloom', phase: 3 } }), { look } = follow();
  look(sim);
  sim.boss = null;
  assert.deepEqual(look(sim), [['endMusic', true, null], ['setScene', calm]]);
  Object.assign(sim, { cleared: true, phase: 'gate' });
  assert.deepEqual(look(sim), [['setScene', { scene: 'sector', stage: SECTOR.gate }]]);
});

test('you fall: the tune of the boss, or of whoever hurt you last, and then nothing', () => {
  const { look } = follow(), fall = (sim) => { look(sim); sim.player.alive = false; return look(sim); };
  assert.deepEqual(fall(sector({ boss: { id: 5, alive: true, side: 'bloom', phase: 1 } })), [['endMusic', false, 'bloom'], ['setScene', null]]);
  assert.deepEqual(fall(sector({ enemies: [{ id: 9, side: 'rogue' }], hurtYou: { by: 9 } })), [['endMusic', false, 'rogue'], ['setScene', null]]);
  assert.deepEqual(fall(sector()), [['endMusic', false, null], ['setScene', null]], 'into a rock');
  assert.deepEqual(fall(sector({ phase: 'surface', enemies: [{ id: 9, side: 'bloom' }], hurtYou: { by: 9 } })), [['endMusic', false, 'bloom'], ['setScene', null]], "on a planet's ground, calm as its music is");
  assert.deepEqual(fall(sector({ phase: 'gate' })), [['setScene', null]], 'no fight, no ending');
});

test('a rammer that blows itself up on you is gone by then, and its side still wins', () => {
  const sim = arena(), { look } = follow(), p = sim.player;
  const rammer = sim.spawnEnemy('rammer', p.flight.position.clone());
  sim.phase = 'wave';
  rammer.arrival = 0;
  look(sim);
  sim.invincible = false;
  Object.assign(p.dmg, { shield: 0, hull: 1 });
  sim.step(DT, controls(sim));
  assert.ok(!p.alive && !sim.enemies.includes(rammer));
  assert.deepEqual(look(sim), [['endMusic', false, rammer.side], ['setScene', null]]);
});

test("the last wave cleared, or an objective, ends the band's fight", () => {
  const clear = (more) => { const sim = sector(more), { look } = follow(); look(sim); Object.assign(sim, { cleared: true, phase: 'gate' }); return only(look(sim), 'endMusic'); };
  assert.deepEqual(clear({ waveIndex: 3 }), [['endMusic', true, null]]);
  assert.deepEqual(clear({ phase: 'escort', mission: { won: true } }), [['endMusic', true, null]]);
  assert.deepEqual(clear({ phase: 'escort', mission: { won: false } }), [['endMusic', false, null]]);
  assert.deepEqual(clear({ phase: 'surface' }), [['endMusic', true, null]]);
});

test('a battle goes through its four acts and never back', () => {
  const sim = war(100, 100), { at, look } = follow(), [ours, theirs] = sim.capitals.map((c) => c.hullBar), act = () => at(sim).stage;
  assert.deepEqual(at(sim), { scene: 'march', stage: 0, mood: 'even', mine: 'compact', theirs: 'hegemony' });
  sim.time = 60;
  assert.equal(act(), 1);
  theirs.hp = 50;
  assert.equal(act(), 2);
  theirs.hp = 60; // its crews patch it
  assert.equal(act(), 2);
  ours.hp = 40;
  theirs.hp = 0;
  assert.equal(act(), LAST);
  sim.battleOver = 'won';
  assert.deepEqual(look(sim), [['endMusic', true, null], ['setScene', calm]]);
});

test('who is winning turns at 20 points and back at 10, without a flicker between', () => {
  const sim = war(100, 100), { at } = follow(), [ours, theirs] = sim.capitals.map((c) => c.hullBar);
  const mood = ([a, b]) => { ours.hp = a; theirs.hp = b; return at(sim).mood; };
  assert.deepEqual([[90, 75], [90, 69], [85, 70], [80, 69], [79, 70], [79, 61], [69, 90], [75, 90], [81, 90], [90, 60], [60, 90]].map(mood),
    ['even', 'winning', 'winning', 'winning', 'even', 'even', 'losing', 'losing', 'even', 'winning', 'losing']);
});

test("a battle lost ends on the rival's tune, and the fight that goes on is theirs", () => {
  const sim = war(10, 25, { time: 200 }), { look } = follow();
  look(sim);
  sim.capitals[0].hullBar.hp = 0;
  sim.battleOver = 'lost';
  assert.deepEqual(look(sim), [['endMusic', false, 'hegemony'], ['setScene', { scene: 'march', stage: LAST, mood: 'losing', mine: 'compact', theirs: 'hegemony' }]]);
  sim.capitals.shift(); // your capital breaks up
  assert.deepEqual(look(sim), []);
});

test('a real battle is a march from the moment it opens, and its last twelve bring a fill', () => {
  const sim = battleSector(), { at, look } = follow();
  sim.step(DT, controls(sim));
  assert.deepEqual(at(sim), { scene: 'march', stage: 0, mood: 'even', mine: 'compact', theirs: 'hegemony' });
  launched(sim);
  capitalsOf(sim).ours.hullBar.hp *= 0.45;
  assert.deepEqual([at(sim).stage, at(sim).mood], [2, 'losing']);
  assert.deepEqual(look(sim, { type: 'reservesOut' }), [['drumFill']]);
});

test('a wave cleared is a fill, and the calm', () => {
  const sim = sector(), { look } = follow();
  look(sim);
  sim.phase = 'breather';
  assert.deepEqual(look(sim, { type: 'waveClear' }), [['drumFill'], ['setScene', calm]]);
});

test('your hull at a quarter is heard in a fight, and not between them', () => {
  const sim = sector(), { look } = follow(), hull = (left) => { sim.player.dmg.hull = left; return only(look(sim), 'setHurt'); };
  assert.deepEqual(hull(26), []);
  assert.deepEqual(hull(25), [['setHurt', true]]);
  assert.deepEqual(hull(20), []);
  assert.deepEqual(hull(35), [], 'it flickers at the edge');
  assert.deepEqual(hull(36), [['setHurt', false]]);
  assert.deepEqual(hull(30), []);
  assert.deepEqual(hull(20), [['setHurt', true]]);
  sim.phase = 'breather';
  assert.deepEqual(hull(20), [['setHurt', false]]);
  for (const phase of ['wave', 'gate', 'surface']) { sim.phase = phase; assert.deepEqual(hull(20), [['setHurt', phase !== 'gate']], phase); }
  assert.deepEqual(hull(50), [['setHurt', false]]);
  Object.assign(sim.player.dmg, { flesh: 30, fleshMax: 50 });
  assert.deepEqual(hull(20), [], "a Bloom pilot's flesh is hull");
});

test('a new sector starts from nothing: no act, mood or stand of the last', () => {
  const { at, look } = follow();
  look(war(20, 90, { time: 300 }), { type: 'lastStand', id: 5 });
  assert.deepEqual([at(war(100, 100)).stage, at(war(100, 100)).mood], [0, 'even']);
  assert.equal(at(sector({ boss: { id: 5, alive: true, side: 'hegemony', phase: 1 } })).stage, 0);
});

test('nothing is said while nothing changes', () => {
  const { look } = follow(), sim = war(100, 100);
  look(sim);
  for (let i = 0; i < 5; i++) assert.deepEqual(look(sim), []);
});
