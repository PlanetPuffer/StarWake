// From the fight to its music (conductor.js): on real sims where they can be had in a step or two, and on the few fields it
// reads where a fight would take minutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createConductor } from '../src/audio/conductor.js';
import { LAST, SECTOR } from '../src/audio/score.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { battleSector, capitalsOf, launched } from './battlekit.js';
import { DT, arena, controls } from './simkit.js';

/** A conductor and what it tells the game's sound: `look(sim, ...events)` is one frame of it and all it said in it, `at(sim)` one more and the scene it last asked for. */
function follow() {
  let said = [], scene = null;
  const audio = Object.fromEntries(['setScene', 'setHurt', 'drumFill', 'endMusic'].map((name) => [name, (...a) => { said.push([name, ...a]); if (name === 'setScene') [scene] = a; }]));
  const conduct = createConductor(audio), look = (sim, ...events) => { said = []; conduct(events, sim); return said; };
  return { look, at: (sim) => { look(sim); return scene; } };
}
const only = (said, name) => said.filter(([what]) => what === name);
const sector = (more) => ({
  phase: 'wave', waveIndex: 0, waveTotal: 4, boss: null, battleOver: null, cleared: false, time: 0, enemies: [], capitals: [], hurtYou: { by: -1 }, mission: null,
  ship: { side: 'compact' }, player: { alive: true, dmg: { hull: 100, hullMax: 100 } }, ...more });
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

test('a raid, a mission and a duel keep the band of a wave', () => {
  const { at } = follow();
  for (const phase of ['raid', 'escort', 'defend', 'intercept', 'formup', 'duel']) assert.deepEqual(at(sector({ phase })), { scene: 'sector', stage: SECTOR.middle }, phase);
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

test("the last wave cleared, or an objective, ends the band's fight; a raid and a duel wait for their own", () => {
  const clear = (more, then) => { const sim = sector(more), { look } = follow(); look(sim); Object.assign(sim, { cleared: true, phase: 'gate' }, then); return only(look(sim), 'endMusic'); };
  assert.deepEqual(clear({ waveIndex: 3 }), [['endMusic', true, null]]);
  assert.deepEqual(clear({ phase: 'escort', mission: { won: true } }), [['endMusic', true, null]]);
  assert.deepEqual(clear({ phase: 'escort', mission: { won: false } }), [['endMusic', false, null]]);
  assert.deepEqual(clear({ phase: 'surface' }), [['endMusic', true, null]]);
  assert.deepEqual(clear({ phase: 'raid' }, { phase: 'raid' }), []);
  assert.deepEqual(clear({ phase: 'duel' }), []);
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
  assert.deepEqual(look(sim), [['endMusic', true, 'hegemony'], ['setScene', calm]]);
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
