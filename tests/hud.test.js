import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockNotice, steerHint, steerHintTop, steerMarks, noticeClock, runLabel, phaseLabel, bossBar, bossTags, comboText, gateText, targetText, planetText, entryLevel, ENTRY_SWAP, ENTRY_TIME, CEILING_WARN, LOCK_NOTICE, RELOCK_NOTICE, CENTRE_HINT, placeLabel, descentMark, descentShut, twistTag, callsText, lockWarning, kitLine, enemyLock, chargeState, dangerous } from '../src/ui/hud.js';
import { gaugeText } from '../src/ui/deckmodel.js';
import { slotHint, twistNote } from '../src/ui/messages.js';
import { arrivalSaid, turnSaid, newsSaid, readOut } from './messagekit.js';

/** What is read out as a wave starts. */
const wave = (ev) => readOut({ type: 'waveStart', ...ev });
import { createSim } from '../src/sim/world.js';
import { BOSS_FORMS } from '../src/sim/boss.js';
import { SEAL_TIME, createStaying, seal } from '../src/sim/staying.js';
import { STEER_DEAD_ZONE } from '../src/input/input.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { createSecondary } from '../src/sim/weapons.js';
import { scoreText } from '../src/ui/figures.js';

const state = (over = {}) => ({ locked: false, lockPending: false, lockFailed: true, lockWorked: false, steerArmed: true, ...over });

test('the lock notice is one short line: the page cannot lock, or a click will', () => {
  assert.equal(LOCK_NOTICE, 'NO MOUSE LOCK HERE · STEER WITH THE CURSOR OFF-CENTRE');
  assert.equal(RELOCK_NOTICE, 'CLICK TO LOCK THE MOUSE');
  assert.equal(lockNotice(state()), LOCK_NOTICE);
  assert.equal(lockNotice(state({ lockWorked: true })), RELOCK_NOTICE);
  assert.equal(lockNotice(state({ steerArmed: false })), LOCK_NOTICE);
  for (const s of [{ locked: true }, { lockPending: true }, { lockFailed: false }]) assert.equal(lockNotice(state(s)), '');
});

test('the centre hint shows only until the cursor has been to the centre', () => {
  assert.equal(CENTRE_HINT, 'BRING THE CURSOR INTO THE RING TO STEER');
  assert.equal(steerHint(state({ steerArmed: false })), CENTRE_HINT);
  assert.equal(steerHint(state()), '');
  assert.equal(steerHint(state({ steerArmed: false, locked: true })), '');
});

test('the steer hint stands clear below the ring and the warnings, whatever the window', () => {
  for (const [w, h] of [[800, 600], [1920, 1080], [3840, 2160], [5120, 2880], [7680, 4320], [1200, 3000]]) {
    const ring = (STEER_DEAD_ZONE * Math.min(w, h)) / 2, below = steerHintTop(w, h) - h / 2;
    assert.ok(below >= ring + 8, `${w}×${h}: the hint ${below}px under the centre, the ring ${ring}px round it`);
    assert.ok(below >= 84, `${w}×${h}: the hint ${below}px under the centre`);
  }
  assert.equal(steerHintTop(1920, 1080), 540 + 84, 'as before where the ring is small');
  assert.equal(steerHintTop(1920, 1080, 700), 712, 'under the warnings while they reach farther down');
});

test('steering marks: the ring only before steering, then only the dot; nothing while locked or locking', () => {
  assert.deepEqual(steerMarks(state({ steerArmed: false })), { ring: true, dot: true });
  assert.deepEqual(steerMarks(state()), { ring: false, dot: true });
  assert.deepEqual(steerMarks(state({ locked: true })), { ring: false, dot: false });
  assert.deepEqual(steerMarks(state({ lockPending: true, steerArmed: false })), { ring: false, dot: false });
});

test('the notice shows for 4 s, hides, and shows again only when it changes', () => {
  const clock = noticeClock(4);
  assert.equal(clock.step(LOCK_NOTICE, 0), true);
  assert.equal(clock.step(LOCK_NOTICE, 3.9), true);
  assert.equal(clock.step(LOCK_NOTICE, 0.2), false);
  assert.equal(clock.step(LOCK_NOTICE, 10), false);
  assert.equal(clock.step('', 0), false);        // locked: nothing
  assert.equal(clock.step(RELOCK_NOTICE, 0), true); // refused again after Esc: a new line
  assert.equal(clock.step(LOCK_NOTICE, 5), true);   // a change shows again, whatever time passed
  clock.step(LOCK_NOTICE, 10);                       // …and fades
  assert.equal(clock.step('', 0), false);           // the notice clears…
  assert.equal(clock.step(LOCK_NOTICE, 0), true);   // …and the same one, said again, shows afresh
  assert.equal(clock.step(LOCK_NOTICE, 3.9), true);  // for its full time
  assert.equal(clock.step(LOCK_NOTICE, 0.2), false);
});

test('the status line names the sector and its environment', () => {
  assert.equal(runLabel({ sector: 3, seed: 12345, plan: { environment: 'wrecks' } }), 'SECTOR 3 · WRECK FIELD');
  assert.equal(runLabel({ sector: 1, seed: 7, plan: { environment: 'belt' } }), 'SECTOR 1 · ASTEROID BELT');
});

test("a sector's place reads as its environment, or on a surface as its biome", () => {
  assert.equal(placeLabel({ plan: { environment: 'wrecks' } }), 'WRECK FIELD');
  assert.equal(placeLabel({ terrain: { plan: { biome: 'rocky' } }, plan: { environment: 'belt' } }), 'ROCKY SURFACE');
});

test('the phase line says where the sector stands', () => {
  const at = (phase, waveIndex = 0) => phaseLabel({ phase, waveIndex, waveTotal: 3 });
  assert.equal(at('arrive'), 'CLEAR 3 WAVES');
  assert.equal(at('wave', 0), 'WAVE 1/3');
  assert.equal(at('wave', 2), 'WAVE 3/3');
  assert.equal(at('breather', 1), 'WAVE 2/3');
  assert.equal(at('boss', 2), 'BOSS');
  assert.equal(at('gate', 2), 'GATE OPEN');
  assert.equal(at('warped', 2), '');
  assert.equal(at('free'), '');
});

test('the score is grouped in thousands, the combo shows from ×2, and the gate shows its distance', () => {
  assert.equal(scoreText(0), '0');
  assert.equal(scoreText(12340), '12,340');
  assert.equal(scoreText(1234567), '1,234,567');
  assert.equal(comboText({ combo: 1 }), '');
  assert.equal(comboText({ combo: 3 }), '×3');
  assert.equal(comboText({ combo: 8 }), '×8');
  assert.equal(gateText(399.6), 'GATE 400');
  assert.equal(gateText(12.2), 'GATE 12');
});

test('an empty slot key says whether the slot is still to buy, just has nothing in it, or is past the ship', () => {
  const loadout = mergeLoadout(null); // one secondary slot open
  assert.equal(slotHint(1, loadout, 'wayfarer'), 'SLOT 2 LOCKED · BUY IT IN THE HANGAR');
  assert.equal(slotHint(2, loadout, 'wayfarer'), 'SLOT 3 LOCKED · BUY IT IN THE HANGAR');
  assert.equal(slotHint(1, { ...loadout, secondarySlots: 2 }, 'wayfarer'), 'SLOT 2 EMPTY · PICK A WEAPON IN LOADOUT');
  // key 4 on a ship that can never open a fourth slot: nothing to buy
  assert.equal(slotHint(3, loadout, 'wayfarer'), 'THE WAYFARER HAS NO SLOT 4');
  assert.equal(slotHint(2, { ...loadout, secondarySlots: 2 }, 'nightjar'), 'THE NIGHTJAR HAS NO SLOT 3');
  assert.equal(slotHint(3, { ...loadout, secondarySlots: 3 }, 'mattock'), 'SLOT 4 LOCKED · BUY IT IN THE HANGAR');
});

test('the boss bar shows while a boss lives: its hull and shield shares, ARMORED while one of its stage\'s guards stands, and the phase marks', () => {
  assert.equal(bossBar({ boss: null }), null);
  const bay = { alive: true, role: 'hangar', mount: { stage: 2 } }, turret = { alive: true, role: 'turret', mount: { stage: 1 } };
  const boss = { alive: true, role: 'carrier', phase: 1, form: BOSS_FORMS.carrier[0], dmg: { hull: 600, hullMax: 1200, shield: 30, shieldMax: 150, staying: createStaying(1200, 0.02, [0.6, 0.3]) }, parts: [turret, bay] };
  assert.deepEqual(bossBar({ boss }), { name: 'CARRIER', hull: 0.5, shield: 0.2, armored: true, hardened: false, sealed: 0, veiled: false, marks: [0.65, 0.3], fuse: null });
  turret.alive = false;
  assert.equal(bossBar({ boss }).armored, false, 'bays still shut do not armour it');
  boss.phase = 2;
  assert.equal(bossBar({ boss }).armored, true, 'open, they do');
  boss.dmg.staying.hard = true;
  assert.equal(bossBar({ boss }).hardened, true);
  const split = { ...boss, role: 'prism', split: { timer: 1, bodies: [{ alive: true, dmg: { staying: null } }] } };
  assert.equal(bossBar({ boss: split }).hardened, false, 'one of its ships that does not harden is not marked');
  seal(boss.dmg.staying);
  assert.equal(bossBar({ boss }).sealed, SEAL_TIME);
  boss.alive = false;
  assert.equal(bossBar({ boss }), null);
});

test("a boss's tags: ARMORED, HARDENED, and SEALED in its place with the whole seconds left", () => {
  const tags = (armored, hardened, sealed) => bossTags({ armored, hardened, sealed });
  assert.equal(tags(false, false, 0), '');
  assert.equal(tags(true, false, 0), 'ARMORED');
  assert.equal(tags(false, true, 0), 'HARDENED');
  assert.equal(tags(true, true, 0), 'ARMORED · HARDENED');
  assert.equal(tags(true, true, 5), 'ARMORED · SEALED 5');
  assert.equal(tags(false, false, 0.2), 'SEALED 1');
});

test('on a surface the phase line is the height over the ground below', () => {
  const terrain = { surfaceAt: () => 40 };
  const sim = { phase: 'surface', terrain, player: { alive: true, flight: { position: { x: 0, y: 163.6, z: 0 } } } };
  assert.equal(phaseLabel(sim), 'ALT 124');
  assert.equal(phaseLabel({ ...sim, terrain: { ...sim.terrain, cloud: sim.player.flight.position.y - 60 } }), 'ALT 60', 'over the sea of cloud, from its level');
  assert.equal(phaseLabel({ ...sim, player: { alive: false, flight: sim.player.flight } }), '');
});

test('in a run on a surface the phase line counts the ground targets destroyed, then the height', () => {
  const terrain = { surfaceAt: () => 40 };
  const player = { alive: true, flight: { position: { x: 0, y: 163.6, z: 0 } } };
  assert.equal(phaseLabel({ phase: 'surface', terrain, player, objective: { total: 5, left: 3, done: false } }), 'TARGETS 2/5 · ALT 124');
  assert.equal(phaseLabel({ phase: 'surface', terrain, player, objective: { total: 4, left: 0, done: true } }), 'TARGETS 4/4 · ALT 124');
});

test('ground target markers show their distance; the messages count down and pay out', () => {
  assert.equal(targetText(819.6), '820');
  assert.equal(newsSaid({ type: 'targetDown', left: 3 }), 'TARGET DESTROYED · 3 LEFT');
  assert.equal(newsSaid({ type: 'targetDown', left: 1 }), 'TARGET DESTROYED · 1 LEFT');
  assert.equal(turnSaid({ type: 'objectiveDone', bonus: 1200, deduction: 0 }), 'TARGETS DOWN / +1,200');
  assert.equal(turnSaid({ type: 'objectiveDone', bonus: 2400, deduction: 1200 }), 'TARGETS DOWN / +2,400 · −1,200 escaped'); // a convoy's escapes' share
  const escaped = (kind, first, cost) => newsSaid({ type: 'vehicleEscaped', left: 2, kind, first, cost });
  assert.equal(escaped('trucks', true, 600), 'CONVOY ESCAPED · −600 BONUS');
  assert.equal(escaped('brood', true, 600), 'BROOD ESCAPED · −600 BONUS');
  assert.equal(escaped('train', false, 450), 'ANOTHER ESCAPED · −450 BONUS');
});

test('on a surface the run label names the biome, not the space environment', () => {
  const sim = { sector: 2, seed: 77, plan: { environment: 'belt' }, terrain: { plan: { biome: 'lava' } } };
  assert.equal(runLabel(sim), 'SECTOR 2 · LAVA SURFACE');
  assert.equal(runLabel({ ...sim, terrain: null }), 'SECTOR 2 · ASTEROID BELT');
  assert.ok(!runLabel({ ...sim, sector: null }).includes('SECTOR'), 'a place only looked at is in no sector');
});

test('on a surface leg the phase line says to climb once the targets are down, and warns near the ceiling while they stand', () => {
  const terrain = { surfaceAt: () => 40, ceiling: 600 };
  const at = (y) => ({ alive: true, flight: { position: { x: 0, y, z: 0 } } });
  const standing = { total: 5, left: 3, done: false }, done = { total: 4, left: 0, done: true };
  const leg = (player, objective) => phaseLabel({ phase: 'surface', stage: 'surface', terrain, player, objective });
  assert.equal(leg(at(163.6), done), 'CLIMB TO ORBIT · ALT 124');
  assert.equal(leg(at(600 - CEILING_WARN - 1), standing), 'TARGETS 2/5 · ALT 409');
  assert.equal(leg(at(600 - CEILING_WARN + 1), standing), 'OBJECTIVE UNFINISHED · CLIMB TO LEAVE ANYWAY');
  assert.equal(leg(at(590), done), 'CLIMB TO ORBIT · ALT 550');
  const sandbox = { phase: 'surface', stage: null, terrain, player: at(590), objective: standing };
  assert.equal(phaseLabel(sandbox), 'TARGETS 2/5 · ALT 550', 'a sandbox surface cannot be left by its ceiling');
});

// The boss odds design, §5 (PR 2): a boss-less planet sector's surface ends it; there is no orbit to climb to.
test('on a boss-less surface the phase line never says to climb: the ceiling warning says it turns you back, and the gate reads GATE OPEN', () => {
  const terrain = { surfaceAt: () => 40, ceiling: 600 };
  const at = (y) => ({ alive: true, flight: { position: { x: 0, y, z: 0 } } });
  const standing = { total: 5, left: 3, done: false }, done = { total: 4, left: 0, done: true };
  const leg = (player, objective, phase = 'surface') => phaseLabel({ phase, stage: 'surface', endsOnSurface: true, terrain, player, objective });
  assert.equal(leg(at(163.6), standing), 'TARGETS 2/5 · ALT 124');
  assert.equal(leg(at(600 - CEILING_WARN + 1), standing), 'CEILING · IT TURNS YOU BACK');
  assert.equal(leg(at(163.6), done), 'TARGETS 4/4 · ALT 124', 'cleared, a step before its gate');
  assert.equal(leg(at(163.6), done, 'gate'), 'GATE OPEN');
});

test('the descent planet marker shows the distance to its atmosphere', () => {
  assert.equal(planetText(212.4), 'PLANET 212');
  assert.equal(planetText(0), 'PLANET 0');
});

test('the atmosphere wash covers the screen when the leg swaps, then clears by the end of the transition', () => {
  assert.equal(entryLevel(0), 0);
  assert.equal(entryLevel(ENTRY_SWAP), 1);
  assert.equal(entryLevel(ENTRY_SWAP - 0.08), 1, 'a frame early still hides the swap');
  assert.equal(entryLevel(ENTRY_SWAP + 0.08), 1, 'a frame late still hides the swap');
  assert.equal(entryLevel(ENTRY_TIME), 0);
  assert.equal(entryLevel(ENTRY_TIME + 3), 0);
  let last = -1;
  for (let t = 0; t <= ENTRY_SWAP; t += 0.05) { assert.ok(entryLevel(t) >= last); last = entryLevel(t); }
  for (let t = ENTRY_SWAP; t <= ENTRY_TIME; t += 0.05) { assert.ok(entryLevel(t) <= last); last = entryLevel(t); }
});

// ---- A planet sector's descent, from arrival ----

/** A planet sector's space leg (or, with `stage` null, a sector of space) as the sim builds it, at `phase`. */
const planetLeg = (phase, { stage = 'space', alive = true, spaceWaves = 1, boss = 'dreadnought' } = {}) => {
  const sim = createSim({ seed: 11, sector: { number: 3, boss, hull: null, score: 0, slot: 0, planet: stage !== null, stage, spaceWaves } });
  return { ...sim, phase, player: { ...sim.player, alive } };
};

test('a planet sector says on arrival how to descend: its waves first, or straight down', () => {
  const said = (sim) => { const a = arrivalSaid(sim); return [a.turn, a.goal]; };
  const planet = `PLANET SECTOR / SECTOR 3 · ${placeLabel(planetLeg('arrive'))}`;
  assert.deepEqual(said(planetLeg('arrive')), [planet, 'CLEAR THE WAVE, THEN DESCEND']);
  assert.deepEqual(said(planetLeg('arrive', { spaceWaves: 2 })), [planet, 'CLEAR 2 WAVES, THEN DESCEND']);
  assert.deepEqual(said(planetLeg('descend', { spaceWaves: 0 })), [planet, 'DESCEND']);
  assert.equal(phaseLabel(planetLeg('arrive', { spaceWaves: 2 })), 'CLEAR 2 WAVES, THEN DESCEND', 'the goal stands on the status line in place of ARRIVING');
  const ground = (boss) => ({ ...planetLeg('surface', { boss }), stage: 'surface', terrain: { plan: { biome: 'jungle' } } });
  for (const boss of [null, 'dreadnought']) assert.equal(arrivalSaid(ground(boss)).turn, 'SECTOR 3 / JUNGLE SURFACE', 'no boss: the route card said');
  const space = planetLeg('arrive', { stage: null });
  assert.equal(arrivalSaid(space).turn, `SECTOR 3 / ${placeLabel(space)}`);
});

test('its wave reads WAVE 1/1 · THEN DESCEND', () => {
  assert.equal(phaseLabel({ ...planetLeg('wave'), waveIndex: 0 }), 'WAVE 1/1 · THEN DESCEND');
  assert.equal(phaseLabel({ ...planetLeg('breather'), waveIndex: 0 }), 'WAVE 1/1 · THEN DESCEND');
  assert.equal(phaseLabel({ ...planetLeg('wave', { stage: null }), waveIndex: 0 }), `WAVE 1/${planetLeg('wave', { stage: null }).waveTotal}`);
});

test('the descent planet is marked from arrival, shut until the waves are down (open from the start straight down)', () => {
  assert.equal(descentShut(1), 'OPENS AFTER THE WAVE');
  assert.equal(descentShut(2), 'OPENS AFTER THE WAVES');
  assert.equal(descentShut(3), 'OPENS AFTER THE WAVES');
  assert.deepEqual(descentMark(planetLeg('descend', { spaceWaves: 0 })), { open: true });
  for (const phase of ['arrive', 'wave', 'breather']) assert.deepEqual(descentMark(planetLeg(phase)), { open: false }, phase);
  assert.deepEqual(descentMark(planetLeg('descend')), { open: true });
  assert.equal(descentMark(planetLeg('wave', { stage: null })), null, 'a sector of space has no descent');
  assert.equal(descentMark({ ...planetLeg('wave'), baseFight: {} }), null, 'nor the space over your base');
  assert.equal(descentMark(planetLeg('boss', { stage: 'orbit' })), null, 'the orbit leg has none');
  assert.equal(descentMark(planetLeg('descend', { alive: false })), null, 'nor a dead pilot');
});

// ---- Twists ----

test('a twist is tagged under the phase line while its sector lasts', () => {
  const tag = (twist, enemies = [], aceDue = false) => twistTag({ twist, enemies, aceDue });
  assert.equal(tag(null), '');
  assert.equal(tag('ion'), 'ION STORM · +40%');
  assert.equal(tag('elite'), 'ELITE WAVE · +35%');
  assert.equal(tag('ambush'), 'AMBUSH · +25%');
  assert.equal(tag('salvage'), 'SALVAGE FIELD');
  assert.equal(tag('bounty', [], true), 'BOUNTY', 'before the ace comes');
  assert.equal(tag('bounty', [{ ace: 'VEX', alive: true }]), 'BOUNTY · VEX');
  assert.equal(tag('bounty', [{ ace: 'VEX', alive: false }]), '', 'down, but not by you: no bounty is due');
  assert.equal(tag('bounty'), '', 'a leg the ace was never due in (the orbit, after the space leg)');
  assert.equal(twistTag({ twist: 'bounty', enemies: [], bounty: 316, acePaid: 300 }), 'BOUNTY PAID · +300 CREDITS', 'shot down: what it paid stays up, whatever message follows the kill');
  assert.equal(twistTag({ twist: 'bounty', enemies: [], bounty: 16, acePaid: 0, aceDue: true }), 'BOUNTY', "a rogue's bounty is not the ace's");
});

test('a twist says what it does on arrival; an ambush says it with its wave', () => {
  assert.equal(twistNote('ion'), 'ION STORM · SHIELDS RECHARGE AT HALF RATE');
  assert.equal(twistNote('elite'), 'ELITE WAVE AHEAD · +35% CREDITS IF CLEARED');
  assert.equal(twistNote('bounty'), 'BOUNTY · AN ACE IS HUNTING YOU');
  assert.equal(twistNote('salvage'), 'SALVAGE FIELD · MORE DROPS, AND SALVAGE DRIFTING IN');
  assert.equal(twistNote('ambush'), '');
  assert.equal(twistNote(null), '');
});

test('the elite wave reads ELITE WAVE on the phase line', () => {
  const at = (waveIndex, extra = {}) => phaseLabel({ phase: 'wave', waveIndex, waveTotal: 3, twist: 'elite', ...extra });
  assert.equal(at(1), 'WAVE 2/3');
  assert.equal(at(2), 'ELITE WAVE 3/3');
  assert.equal(at(0, { waveTotal: 1, stage: 'space' }), 'ELITE WAVE 1/1 · THEN DESCEND');
});

test('an ace is called as it arrives, by name and hull', () => {
  assert.equal(newsSaid({ type: 'aceArrive', name: 'VEX', role: 'gunboat' }), 'ACE VEX · GUNBOAT');
});

test('a wave says an ambush or an elite wave as it starts; a bounty says what the ace paid', () => {
  assert.equal(wave({ index: 1, total: 3 }), 'WAVE 2/3');
  assert.equal(wave({ index: 0, total: 3, ambush: true }), 'AMBUSH · WAVE 1/3');
  assert.equal(newsSaid({ type: 'waveStart', index: 0, total: 3, ambush: true }), 'AMBUSH'); // the goal line does not say it
  assert.equal(wave({ index: 2, total: 3, elite: true }), 'ELITE WAVE 3/3');
  assert.equal(newsSaid({ type: 'bounty', name: 'VEX', credits: 300 }), 'BOUNTY · VEX DOWN · +300 CREDITS');
});

// The boss odds design, §5: a boss-less sector ends on a final wave led by an elite, and says so.
test("a boss-less sector's final wave says itself as it starts and on the phase line; its arrival leaves NO BOSS to the route card", () => {
  const sim = createSim({ seed: 11, sector: { number: 3, boss: null, hull: null, score: 0, slot: 0 } });
  assert.equal(arrivalSaid(sim).turn, `SECTOR 3 / ${placeLabel(sim)}`);
  assert.equal(wave({ index: 2, total: 3, finale: true }), 'FINAL WAVE 3/3');
  assert.equal(wave({ index: 2, total: 3, finale: true, elite: true }), 'ELITE FINAL WAVE 3/3');
  const at = (waveIndex, extra = {}) => phaseLabel({ phase: 'wave', waveIndex, waveTotal: 3, finale: true, ...extra });
  assert.equal(at(1), 'WAVE 2/3');
  assert.equal(at(2), 'FINAL WAVE 3/3');
  assert.equal(at(2, { phase: 'breather' }), 'FINAL WAVE 3/3');
  assert.equal(at(2, { twist: 'elite' }), 'ELITE FINAL WAVE 3/3');
  assert.equal(phaseLabel({ phase: 'wave', waveIndex: 2, waveTotal: 3 }), 'WAVE 3/3', 'a boss sector has no final wave');
  // What the middle of the screen once said, for as long as it holds.
  assert.equal(phaseLabel({ phase: 'wave', player: { outside: true, alive: true } }), 'TURN BACK');
  assert.equal(phaseLabel({ phase: 'boss', boss: { split: { timer: 1 } } }), 'DESTROY ITS SHIPS');
  assert.equal(phaseLabel({ phase: 'duel', duel: { over: 'lost' }, gate: {} }), 'WE BREAK OFF · LEAVE BY THE HOLE');
  const clear = (ev) => {
    const event = { type: 'sectorClear', battle: null, role: null, bonus: 1200, boss: 0, ...ev };
    return [turnSaid(event), newsSaid(event)];
  };
  assert.deepEqual(clear({ flawless: true }), ['SECTOR CLEAR / +1,200 · FLAWLESS', 'FINAL WAVE DOWN']);
  // A boss-less planet sector's surface (the boss odds design, §4): its ground targets, the surface bonus in the sum.
  assert.deepEqual(clear({ surface: 2400, flawless: false }), ['SECTOR CLEAR / +3,600', 'GROUND TARGETS DOWN']);
  assert.deepEqual(clear({ surface: 0, flawless: true }), ['SECTOR CLEAR / +1,200 · FLAWLESS', 'SURFACE CLEAR']);
  assert.deepEqual(clear({ surface: 1800, surfaceCost: 600, flawless: false }), ['SECTOR CLEAR / +3,000', 'GROUND TARGETS DOWN · −600']);
});

test("a twisted sector's arrival says what its twist does as news", () => {
  const sim = createSim({ seed: 11, sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: 'ion' } });
  assert.deepEqual(arrivalSaid(sim).news, ['ION STORM · SHIELDS RECHARGE AT HALF RATE']);
  const ambush = createSim({ seed: 11, sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist: 'ambush' } });
  assert.deepEqual(arrivalSaid(ambush).news, [], 'an ambush says itself with its wave');
});

test('the calls line shows only while a radar dish or a relay stands', () => {
  assert.equal(callsText({ calls: 'radar' }), 'RADAR ACTIVE');
  assert.equal(callsText({ calls: 'relay' }), 'RELAY ACTIVE · REINFORCEMENTS');
  assert.equal(callsText({ calls: null }), '');
});

test('the lock warning: LOCK while an enemy locks or paints the player, nothing otherwise', () => {
  assert.equal(lockWarning({ lockingPlayer: [] }), '');
  assert.equal(lockWarning({ lockingPlayer: [{ id: 4 }] }), 'LOCK');
  assert.equal(lockWarning({ lockingPlayer: [{ id: 4 }, { id: 5 }] }), 'LOCK');
});

test("the kit line names a kitted target's rank and kit; a plain ship has none", () => {
  const sec = (id) => ({ id });
  const mod = (id, throws = 0) => ({ id, throws });
  assert.equal(kitLine({ elite: true, kit: { primary: { id: 'scatter' }, secondaries: [sec('seeker')], module: mod('repair'), shield: null } }), 'ELITE · SCATTER GUN · SEEKER MISSILE · REPAIR');
  assert.equal(kitLine({ elite: true, kit: { primary: null, secondaries: [sec('lance')], module: mod('flares', 2), shield: null } }), 'ELITE · LANCE · FLARES ●●');
  assert.equal(kitLine({ elite: true, kit: { primary: null, secondaries: [sec('lance')], module: mod('flares', 0), shield: null } }), 'ELITE · LANCE · FLARES', 'no throws left: no pips');
  assert.equal(
    kitLine({ ace: 'VEX', kit: { primary: { id: 'rail' }, secondaries: [sec('swarm')], module: mod('overdrive'), shield: 'nova' } }),
    'ACE · RAIL DRIVER · SWARM POD · OVERDRIVE · NOVA SHIELD',
  );
  assert.equal(kitLine({ kit: null }), '');
  assert.equal(kitLine(null), '');
});

test('the enemy lock: the first live ship locking the player, and how far the furthest lock or paint has come', () => {
  const lock = (phase, lockT = 0) => ({ use: 'lock', phase, lockT, stats: { lockTime: 2 }, painted: [], paintT: 0 });
  const paint = (painted, paintT) => ({ use: 'paint', phase: 'painting', lockT: 0, stats: { paintInterval: 0.5 }, painted, paintT });
  const ship = (id, ...secondaries) => ({ id, alive: true, kit: { secondaries } });
  assert.equal(enemyLock({ lockingPlayer: [] }), null);
  const a = ship(1, lock('locking', 0.5)), b = ship(2, lock('idle'), paint([{}], 0.1));
  const got = enemyLock({ lockingPlayer: [a, b] });
  assert.equal(got.ship, a);
  assert.ok(Math.abs(got.progress - 0.8) < 1e-9, `the paint, 0.4 s of 0.5 in: ${got.progress}`);
  assert.equal(enemyLock({ lockingPlayer: [ship(3, lock('locked', 2))] }).progress, 1);
  assert.equal(enemyLock({ lockingPlayer: [ship(4, paint([], 0))] }).progress, 0, 'nothing painted yet');
  const dead = { ...ship(5, lock('locking', 1)), alive: false };
  assert.equal(enemyLock({ lockingPlayer: [dead] }), null);
  assert.equal(enemyLock({ lockingPlayer: [dead, a] }).ship, a);
});

test("a gauge's number rounds a part left up, so a sliver of hull still shows, but never a hair over a whole one", () => {
  assert.equal(gaugeText(0.2), '1');
  assert.equal(gaugeText(99.4), '100');
  assert.equal(gaugeText(1.1 * 100), '110', "the Tender's shield, 110.00000000000001 in floating point");
  assert.equal(gaugeText(0), '0');
});

test("the lance's readout: the charge ring to its charge time, then the overcharge band, flashing once full", () => {
  const s = createSecondary('lance', 1); // 1.2 s, then 1.5 s more
  assert.equal(chargeState(s), null, 'idle: no readout');
  assert.equal(chargeState(createSecondary('seeker', 1)), null, 'not a lance');
  s.phase = 'charging';
  s.chargeT = 0.6;
  assert.deepEqual(chargeState(s), { charge: 0.5, over: 0, charged: false, full: false });
  s.chargeT = 1.2;
  assert.deepEqual(chargeState(s), { charge: 1, over: 0, charged: true, full: false });
  s.chargeT = 1.2 + 0.75;
  assert.deepEqual(chargeState(s), { charge: 1, over: 0.5, charged: true, full: false });
  s.chargeT = 2.7;
  assert.deepEqual(chargeState(s), { charge: 1, over: 1, charged: true, full: true });
  const kit = createSecondary('lance', 1, 0, { ...s.stats, overchargeTime: 0 });
  kit.phase = 'charging';
  kit.chargeT = 1.2;
  assert.deepEqual(chargeState(kit), { charge: 1, over: 0, charged: true, full: false }, 'no band to fill without an overcharge');
});

test('an edge arrow points at the middle of a Swarm behind you, though its command drones are dark', async () => {
  const { installDom } = await import('./domkit.js');
  const { arena } = await import('./simkit.js');
  const { PerspectiveCamera, Vector3 } = await import('three');
  installDom();
  document.body.toggleAttribute = () => {};
  Object.assign(globalThis.window, { innerWidth: 1280, innerHeight: 720 });
  const { createHud } = await import('../src/ui/hud.js');
  const root = document.createElement('div'), hud = createHud(root), sim = arena();
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  const pointing = () => {
    hud.update(sim, view, new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6), 60, 1 / 60, { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [] });
    return root.querySelectorAll('.arrow').filter((e) => e.getAttribute('class').split(' ').includes('arrow-boss') && e.style.display !== 'none').length;
  };
  assert.equal(pointing(), 0);
  sim.swarmWay = 'surprise';
  sim.spawnBoss(new Vector3(0, 0, 450), 'droneswarm');
  sim.boss.arrival = 0;
  assert.ok(sim.boss.split.bodies.every((b) => b.hidden));
  assert.equal(pointing(), 1);
});

test('the hull\'s word reads ACID while a boss\'s acid is on you', async () => {
  const { installDom } = await import('./domkit.js');
  const { arena } = await import('./simkit.js');
  const { PerspectiveCamera } = await import('three');
  installDom();
  document.body.toggleAttribute = () => {};
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  const { createHud } = await import('../src/ui/hud.js');
  const root = document.createElement('div'), hud = createHud(root), sim = arena();
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  const draw = () => hud.update(sim, view, new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6), 60, 1 / 60, { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [] });
  const word = () => root.querySelectorAll('.vital-label').map((e) => e.textContent).slice(0, 2);
  draw();
  assert.deepEqual(word(), ['SHIELD', 'HULL']);
  sim.player.acid = 1;
  draw();
  assert.deepEqual(word(), ['SHIELD', 'ACID']);
  sim.player.acid = 0;
  draw();
  assert.deepEqual(word(), ['SHIELD', 'HULL']);
});

test('the shield\'s word reads GLOW, its bar marked, while a Devilfish\'s glow is on you', async () => {
  const { installDom } = await import('./domkit.js');
  const { arena } = await import('./simkit.js');
  const { PerspectiveCamera } = await import('three');
  installDom();
  document.body.toggleAttribute = () => {};
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  const { createHud } = await import('../src/ui/hud.js');
  const root = document.createElement('div'), hud = createHud(root), sim = arena();
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  const draw = () => hud.update(sim, view, new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6), 60, 1 / 60, { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true }, { lock: null, incoming: [] });
  const word = () => root.querySelectorAll('.vital-label').map((e) => e.textContent).slice(0, 2);
  const marked = () => root.querySelectorAll('.vital')[0].classList.contains('clung');
  draw();
  assert.ok(!marked());
  assert.deepEqual(word(), ['SHIELD', 'HULL']);
  sim.player.dmg.clung = 1;
  draw();
  assert.deepEqual(word(), ['GLOW', 'HULL']);
  assert.ok(marked());
  sim.player.dmg.clung = 0;
  draw();
  assert.deepEqual(word(), ['SHIELD', 'HULL']);
});

test("the Devilfish's edge arrow warns from an attack's sign till it is done, if it is yours", () => {
  const you = {}, mate = { wing: true }, boss = (act) => ({ alive: true, role: 'devilfish', ai: { act } });
  for (const [act, warns] of [[null, false], [{ what: 'ripple', mode: 'set', who: you }, false], [{ what: 'ripple', mode: 'tell', who: you }, true], [{ what: 'drill', mode: 'do', who: you }, true], [{ what: 'drill', mode: 'tell', who: mate }, false]]) assert.equal(dangerous(boss(act)), warns, `${act?.what} ${act?.mode}`);
  for (const still of ['over', 'noose', 'caught']) for (const who of [you, mate]) assert.equal(dangerous({ alive: true, role: 'devilfish', ai: { act: null, [still]: { who } } }), who === you, `${still}: it goes on after`);
});
