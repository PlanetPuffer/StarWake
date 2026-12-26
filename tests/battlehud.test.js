// The fleet battle on the HUD (the fleet battles design, §4 and §6, "Built: PR 3"): both hull bars at the top through
// the battle, the bombers on their runs marked, the phase line, and the end said plainly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  JOB_MARKS, BROADSIDE_COUNT, battleBars, closedWord, gateText, jobMarks, broadsideCounter, nextGoal, nextJob, nextLabel, phaseLabel,
  raidSteps,
} from '../src/ui/hud.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { DT, arena, controls } from './simkit.js';
import { breakPart } from './capitalkit.js';
import { closedBy } from '../src/sim/targeting.js';
import { nextPart } from '../src/sim/battlenext.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';
import { turnSaid, newsSaid } from './messagekit.js';
import { createBoard, launchWarning, messageFor } from '../src/ui/messages.js';

test('both hull bars through the battle, yours and the rival\'s, each with its name and state; none without a battle', () => {
  assert.equal(battleBars(arena()), null);
  const sim = battleSector();
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  const { ours, theirs } = capitalsOf(sim);
  assert.deepEqual(battleBars(sim), {
    ours: { name: 'COMPACT MERIDIAN CARRIER', hull: 1, state: '100%', broadside: 1, standing: ours.parts.length, repair: '' },
    theirs: { name: 'HEGEMONY BASTION', hull: 1, state: '100%', broadside: 1, standing: theirs.parts.length, repair: '' },
  });
  theirs.hullBar.hp = theirs.hullBar.max / 2;
  ours.hullBar.hp = 1;
  assert.equal(battleBars(sim).theirs.state, '50%');
  assert.equal(battleBars(sim).theirs.hull, 0.5);
  assert.equal(battleBars(sim).ours.state, '1%', 'never 0% while the bar stands');
  ours.crippled = true;
  assert.equal(battleBars(sim).ours.state, 'CRIPPLED');
  theirs.core = { left: 12.2 };
  assert.equal(battleBars(sim).theirs.state, 'CORE 13s');
  theirs.fall = { over: 'finished' };
  assert.equal(battleBars(sim).theirs.state, 'BREAKING UP');
});

test('the battle opening says who fights whom, how it is won, and, as it opens in your bay, how to launch at once', () => {
  const opens = (rival, side) => turnSaid({ type: 'battleOpen', rival }, { sector: 9, plan: { environment: 'belt' }, ship: { side } });
  assert.equal(opens('hegemony', 'compact'), 'THE FLEETS CLOSE / Compact against Hegemony');
  assert.equal(opens('compact', 'hegemony'), 'THE FLEETS CLOSE / Hegemony against Compact');
  assert.equal(launchWarning({ opening: { phase: 'bay' } }), 'FIRE TO LAUNCH'); // how it is won is the status line's
});

test('the phase line says the battle and how it is won', () => {
  const sim = battleSector();
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  assert.equal(phaseLabel(sim), 'FIRE TO LAUNCH', 'while you wait in your bay');
  launched(sim);
  assert.equal(phaseLabel(sim), 'BREAK ITS DEFENCES');
});

test(`a battle's ships are marked by their jobs, both sides', nearest first, at most ${JOB_MARKS}; only the rival's breakers and raiders have an arrow`, () => {
  const sim = battleSector(), KIND = { BOMBER: 'bomb', BREAKER: 'break', RAIDER: 'raid' };
  const sides = new Set(), words = new Set();
  fly(sim, CAPITAL_ARRIVAL + 0.5);
  const { fleet } = sim.home;
  let most = 0, aegis = fleet.hangar.find((g) => g.job === 'navy');
  assert.ok(aegis, 'your Aegis aboard');
  fly(sim, 330, (ev) => {
    // Your Aegis goes with your first group: when its commander finds room for it (often late, or never) is commander.test.js's.
    if (aegis && ev.type === 'groupAway' && ev.capital === fleet.cap.id) {
      fleet.hangar = fleet.hangar.filter((g) => g !== aegis);
      fleet.leaving.ships.push(...aegis.ships);
      aegis = null;
    }
    const marked = jobMarks(sim);
    most = Math.max(most, marked.length);
    for (const { ship, ours, word, arrow } of marked) {
      if (KIND[word]) assert.ok(ship.task.kind === KIND[word] && [ship.bomber, ship.bomber.cruiser].includes(ship.ai.quarry.mount.host), 'on its run');
      else assert.equal(word, ship.role.toUpperCase());
      assert.equal(ours, ship.side === sim.ship.side);
      assert.equal(arrow, !ours && (word === 'BREAKER' || word === 'RAIDER'), word);
      sides.add(ours);
      words.add(word);
    }
    const d = marked.map((m) => m.ship.flight.position.distanceTo(sim.player.flight.position));
    assert.deepEqual(d, [...d].sort((a, b) => a - b));
    for (const e of sim.enemies) if (e.alive && !e.dock && (e.role === 'tether' || e.role === 'aegis')) words.add(jobMarks({ player: e, enemies: sim.enemies })[0].word); // flown beside
  });
  assert.equal(most, JOB_MARKS);
  assert.deepEqual([...sides].sort(), [false, true], "yours and the rival's");
  for (const word of ['BOMBER', 'BREAKER', 'TETHER', 'AEGIS']) assert.ok(words.has(word), word);
});

test('the end is said plainly: won as the sector clears, with the pay and whether you finished it; lost as your capital goes, with no clear', () => {
  const clear = (ev) => [turnSaid({ type: 'sectorClear', ...ev }), newsSaid({ type: 'sectorClear', ...ev })];
  assert.deepEqual(clear({ battle: 'won', finished: false, role: null, bonus: 1200, boss: 6750, flawless: false }), ['SECTOR CLEAR / +7,950', 'BATTLE WON']);
  assert.deepEqual(clear({ battle: 'won', finished: true, role: null, bonus: 1200, boss: 10125, flawless: true }), ['SECTOR CLEAR / +11,325 · FLAWLESS', 'BATTLE WON · YOU FINISHED IT']);
  assert.deepEqual(clear({ battle: null, role: 'meridian', bonus: 1200, boss: 300, flawless: true }), ['SECTOR CLEAR / +1,500 · FLAWLESS', 'MERIDIAN CARRIER CRIPPLED']);
  assert.equal(turnSaid({ type: 'battleOver', won: false }), 'BATTLE LOST / Your capital is down');
  assert.equal(newsSaid({ type: 'battleOver', won: false }), 'NO CLEAR BONUS');
  assert.equal(messageFor({ type: 'battleOver', won: true }, {}), null, 'won, the clear says it');
});

test('your capital fallen: the phase line points to the warp hole; its marker says WARP HOLE; the crippled clear says half', () => {
  assert.equal(phaseLabel({ phase: 'battle', battleOver: 'lost' }), 'LEAVE BY THE WARP HOLE');
  assert.equal(phaseLabel({ phase: 'battle', battleOver: null }), 'BREAK ITS DEFENCES');
  assert.equal(phaseLabel({ phase: 'battle', battleOver: null, battleStatus: () => ({ theirs: { breaking: true } }) }), 'YOUR GUNS FINISH IT', 'its core exposed, no longer yours to take (what is: battlefinisher.test.js)');
  assert.equal(phaseLabel({ phase: 'gate', gate: { hole: true } }), 'WARP HOLE OPEN');
  assert.equal(phaseLabel({ phase: 'gate', gate: { hole: false } }), 'GATE OPEN');
  assert.equal(gateText(399.6, true), 'WARP HOLE 400');
  assert.equal(gateText(399.6, false), 'GATE 400');
  const half = { type: 'sectorClear', battle: 'lost', crippled: true, role: 'bastion', bonus: 2000, boss: 2250, flawless: false };
  assert.deepEqual([turnSaid(half), newsSaid(half)], ['CAPITAL CRIPPLED / Half clear bonus · +4,250', 'BASTION CRIPPLED']);
  assert.equal(newsSaid({ type: 'gateOpen', hole: true }), 'WARP HOLE OPEN · OR STAY AND FIGHT', 'the lost card is up: news');
  assert.equal(turnSaid({ type: 'gateOpen', hole: false }), 'WARP GATE OPEN');
  // Launched as your capital falls, in the same frame as the loss (the card says that), its news that you are out.
  assert.equal(newsSaid({ type: 'launch', forced: true }), 'YOUR CAPITAL IS DOWN · LAUNCHED');
});

// Reading the fight (the fleet war design §2).

const snapshot = (sim) => JSON.stringify([
  sim.time, sim.capitals.map((c) => [c.hullBar.hp, c.guns.scale, c.parts.map((p) => [p.alive, p.dmg.hull, p.dmg.shield])]),
  sim.enemies.filter((e) => e.alive).map((e) => [e.id, ...e.flight.position.toArray()]),
]);

/**
 * A whole battle read as the HUD reads it, every step: its NEXT, goal, bars and every message through a board. Says the
 * turning points and the news lines in order, how long each NEXT stayed, and the sim's state every ten seconds.
 */
function readWhole(sim, { read = true, breaks = 0 } = {}) {
  const board = createBoard(), cards = [], lines = [], states = [];
  let next = null, t = 0;
  const seen = new Set(), home = sim.player.flight.position.clone();
  let parked = false, ours = null, theirs = null;
  fly(sim, 10 * 60, (ev) => {
    if (read) board.show(messageFor(ev, sim));
    return ev.type === 'battleOver';
  }, () => {
    if (!ours && sim.capitals.length === 2) ({ ours, theirs } = capitalsOf(sim));
    // Launched and then held by your capital, so no line of your own flying (TURN BACK) is among the battle's.
    if (!sim.opening && !sim.player.landing) {
      if (!parked) home.copy(sim.player.flight.position);
      parked = true;
      sim.player.flight.position.copy(home);
    }
    // With `breaks`, a pilot that brings the marked part down every so many seconds: the busiest feed a fight gives.
    if (breaks && next?.alive && t % Math.round(breaks / DT) === 0) breakPart(sim, next);
    if (t++ % 600 === 0) states.push(snapshot(sim));
    if (read && theirs) {
      next = sim.battleOver ? null : nextPart(theirs, sim.player.flight.position, next);
      const status = sim.battleStatus(), bars = battleBars(sim, status);
      phaseLabel(sim, status, null, next);
      if (next) nextJob(next);
      board.step(DT);
      for (const c of board.turns) if (!seen.has(c.id)) { seen.add(c.id); cards.push(c.head); }
      for (const l of board.news) if (!seen.has(l.id)) { seen.add(l.id); lines.push(l); }
    }
    return controls(sim);
  });
  if (read) { // the step that ended it
    board.step(DT);
    for (const c of board.turns) if (!seen.has(c.id)) { seen.add(c.id); cards.push(c.head); }
  }
  return { cards, lines, states, ours, theirs };
}

test('the goal line says the section\'s step and count, as in a raid, or the engines\'', () => {
  const sim = launched(battleSector());
  const { theirs } = capitalsOf(sim);
  const next = nextPart(theirs, sim.player.flight.position);
  assert.match(phaseLabel(sim, sim.battleStatus(), null, next), /^(FORE WORKS|THE CANYON|AFT WORKS) · (SILENCE THE BATTERIES|CUT THE COOLANT) · 0 OF 2$/);
  assert.deepEqual(raidSteps(nextJob(next)).map((x) => x.state).slice(0, 1), ['now']);
  const engine = theirs.parts.find((p) => p.role === 'engine');
  assert.equal(nextGoal(engine), 'BREAK ITS ENGINES · 0 OF 4');
  assert.equal(nextJob(engine), null);
  theirs.crippled = true;
  assert.equal(phaseLabel(sim, sim.battleStatus(), null, null), 'BASTION CRIPPLED');
});

test('the NEXT mark says what breaking it gives', () => {
  const part = (role, z = 0) => ({ role, mount: { normal: { x: 0, y: 0, z } } });
  assert.deepEqual(nextLabel(part('emitter'), 420.4), { text: 'NEXT 420', sub: 'EMITTER · OPENS THIS SECTION' });
  assert.equal(nextLabel(part('terracegun'), 1).sub, 'BATTERY · OPENS THIS SECTION');
  assert.equal(nextLabel(part('coolant'), 1).sub, 'COOLANT LINE · OPENS THIS SECTION');
  assert.equal(nextLabel(part('firenode'), 1).sub, 'NODE · SILENCES ITS GUNS');
  assert.equal(nextLabel(part('bay'), 1).sub, 'BAY · FEWER SHIPS');
  assert.equal(nextLabel(part('engine', -1), 90, true).text, 'NEXT 90 · AT THE BOW');
  assert.equal(nextLabel(part('engine'), 90).sub, 'ENGINE · WEAKER BROADSIDES');
});

test('a shut part of a battle says why and what opens it, by the one rule; a raid\'s says why', () => {
  const sim = launched(battleSector({ side: 'hegemony', rival: 'compact' }));
  const gun = capitalsOf(sim).theirs.parts.find((p) => p.role === 'pdturret');
  assert.equal(closedBy(sim, gun), 'shield');
  assert.equal(closedWord(closedBy(sim, gun), gun), 'SHIELDED · BREAK ITS EMITTERS');
  assert.equal(closedWord('door', gun), 'DOOR SHUT · BREAK ITS BATTERY');
  assert.equal(closedWord('shield', { mount: { host: {} } }), 'SHIELDED');
});

test('each capital\'s broadside weight, as a number that counts to its new value', () => {
  const broadside = broadsideCounter();
  assert.equal(broadside.step(1, 0.016), false, 'the first reading is no change');
  assert.equal(broadside.text, 'BROADSIDE ×1.00');
  assert.equal(broadside.step(1, 0.016), false);
  assert.equal(broadside.step(1.23, BROADSIDE_COUNT / 2), true);
  assert.match(broadside.text, /^BROADSIDE ×1\.1[12]$/, 'half way there');
  assert.equal(broadside.step(1.23, BROADSIDE_COUNT), false);
  assert.equal(broadside.text, 'BROADSIDE ×1.23');
  broadside.reset();
  assert.equal(broadside.step(0.5, 0.016), false);
  assert.equal(broadside.text, 'BROADSIDE ×0.50');
});

test('a part falling is news, joined: a section opened, its guns silenced, dark, a bay with what it took, an engine', () => {
  const sim = launched(battleSector({ side: 'hegemony', rival: 'compact' }));
  const { ours, theirs } = capitalsOf(sim);
  const said = (cap, role, board = createBoard()) => {
    for (const p of cap.parts.filter((q) => q.role === role && q.mount.section === 2 || q.role === role && q.mount.shields === 2)) {
      if (p.alive) for (const ev of breakPart(sim, p)) board.show(messageFor(ev, sim));
    }
    return board.news.map((l) => l.text);
  };
  assert.deepEqual(said(theirs, 'emitter'), ['AFT SECTION OPEN'], 'once, at the second of the pair');
  assert.deepEqual(said(theirs, 'firenode'), ['AFT GUNS SILENCED']);
  assert.match(said(theirs, 'bay').join(' / '), /^AFT SECTION DARK \/ THEIR BAY IS GONE · [1-9]\d* LOST$/);
  const board = createBoard(), engines = theirs.parts.filter((p) => p.role === 'engine');
  for (const p of engines.slice(0, 1)) for (const ev of breakPart(sim, p)) board.show(messageFor(ev, sim));
  assert.equal(board.news.at(-1).text, 'THEIR ENGINE IS GONE');
  const mine = ours.parts.filter((p) => p.role === 'engine');
  assert.equal(mine.length, 4, 'yours is the Bastion');
  for (const p of mine.slice(0, 2)) {
    p.alive = false; // your own fire cannot break it: as the rival's bombers would
    board.show(messageFor({ type: 'explode', id: p.id, role: p.role }, sim));
  }
  assert.equal(board.news.at(-1).text, 'WE LOST 2 ENGINES');
});

test('the comms turn three times in a whole battle, each once, the last what to do about the core that is exposed, and then only how it ended; the news keeps to about six a minute', (t) => {
  for (const [side, rival, breaks] of [['compact', 'hegemony', 0], ['hegemony', 'compact', 0], ['compact', 'hegemony', 6], ['hegemony', 'compact', 6]]) {
    const sim = battleSector({ side, rival });
    const { cards, lines, ours, theirs } = readWhole(sim, { breaks });
    const minutes = sim.time / 60, told = ['THE FLEETS CLOSE', 'RESERVES OUT', ours.hullBar.hp <= 0 ? 'CORE EXPOSED' : theirs.design === 'bastion' ? 'FORGE OPEN' : 'SHELLS OVERLOAD'];
    assert.ok(ours.hullBar.hp <= 0 || theirs.hullBar.hp <= 0, 'fought to the end');
    assert.deepEqual(cards.filter((c) => !['SECTOR CLEAR', 'BATTLE LOST', 'WARP GATE OPEN'].includes(c)), told);
    t.diagnostic(`${side}: ${cards.join(', ')}; ${lines.length} news lines in ${minutes.toFixed(1)} min`);
    assert.ok(lines.length / minutes <= 6, `${(lines.length / minutes).toFixed(1)} a minute`);
  }
});

test('reading the fight changes nothing: the same seed, the same battle, step for step', () => {
  const run = (read) => readWhole(battleSector({ seed: 5 }), { read }).states;
  const plain = run(false), looked = run(true);
  assert.ok(plain.length > 30);
  assert.deepEqual(looked, plain);
});

test('each side\'s last twelve are said once, as the first of them leave and not before: the first side\'s a turning point, the other\'s news, both saying whose; neither is lost to a pilot who has just died', () => {
  const sim = launched(battleSector()), { ours, theirs } = capitalsOf(sim), said = () => sim.drainEvents().filter((ev) => ev.type === 'reservesOut');
  assert.equal(said().length, 0);
  theirs.hullBar.hp = theirs.hullBar.max * 0.5; // past the turning point, and the Compact behind: both spend theirs
  ours.hullBar.hp = ours.hullBar.max * 0.4;
  const told = [];
  for (let i = 0; i < 90 / DT; i++) {
    sim.step(DT, controls(sim));
    told.push(...said());
  }
  assert.deepEqual(told.map((ev) => ev.id).sort(), [theirs.id, ours.id].sort());
  const [first, second] = [theirs, ours].map((cap) => messageFor(told.find((ev) => ev.id === cap.id), sim)), board = createBoard();
  assert.equal(`${first.turn.head} / ${first.turn.under}`, 'RESERVES OUT / Theirs · their reserve is launching');
  board.show(first);
  board.step(0.1);
  board.show(second);
  board.step(0.1);
  assert.deepEqual(board.turns.map((t) => t.under), [first.turn.under], 'one turning point a battle');
  assert.deepEqual(board.news.map((l) => l.text), ['OUR RESERVE IS OUT']);
  const busy = createBoard();
  busy.show(messageFor({ type: 'playerDestroyed', by: null }, sim));
  busy.show(first);
  assert.deepEqual(busy.turns.map((t) => t.head), ['RESERVES OUT'], 'not lost');
});

test('what the rival sends at your capital, or at you, is news as it leaves; its other groups, and all of yours, are not', () => {
  const sim = launched(battleSector()), { ours, theirs } = capitalsOf(sim);
  const text = (cap, job, hunts = false) => messageFor({ type: 'groupAway', capital: cap.id, job, count: 3, last: false, hunts }, sim)?.news.text ?? null;
  assert.deepEqual(['bombing', 'breakers', 'raiders', 'swarm', 'interceptors', 'guards'].map((job) => text(theirs, job)),
    ['ENEMY BOMBERS AWAY', 'BREAKERS INBOUND', 'RAIDERS AT OUR BAYS', null, null, null]);
  assert.equal(text(theirs, 'interceptors', true), 'INTERCEPTORS AFTER YOU');
  for (const job of ['bombing', 'breakers', 'raiders']) assert.equal(text(ours, job), null);
});

test('the warp hole after a lost battle is read aloud', () => {
  const sim = battleSector();
  assert.equal(messageFor({ type: 'gateOpen', hole: true }, sim).news.ends, true);
});

/** The HUD on a page of its own, drawing `sim`; `one` its first element of a class, `has` whether any of a class has another. */
async function drawn(sim) {
  const { installDom } = await import('./domkit.js');
  installDom();
  document.body.toggleAttribute = () => {};
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  const { createHud } = await import('../src/ui/hud.js');
  const { PerspectiveCamera } = await import('three');
  const root = document.createElement('div'), hud = createHud(root);
  const camera = new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6);
  camera.updateMatrixWorld(true);
  const view = { poseOf: (x) => ({ position: x.flight.position, quaternion: x.flight.quaternion }) };
  const input = { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true };
  return {
    hud,
    draw: () => hud.update(sim, view, camera, 60, 1 / 60, input, { lock: null, incoming: [] }),
    one: (selector) => root.querySelector(selector),
    has: (selector, cls) => root.querySelectorAll(selector).some((e) => e.classList.contains(cls)),
  };
}

test('a part gone blinks its bar and broadside, and a new sector does not blink them again', async () => {
  const sim = launched(battleSector()), { hud, draw, has } = await drawn(sim);
  draw();
  const theirs = capitalsOf(sim).theirs;
  breakPart(sim, theirs.parts.find((p) => p.role === 'engine'));
  fly(sim, 0.2);
  draw();
  assert.ok(has('.battle-side', 'hit'), 'the bar blinks');
  assert.ok(has('.battle-broadside', 'changed'), 'the broadside blinks');
  hud.clear();
  assert.ok(!has('.battle-side', 'hit') && !has('.battle-broadside', 'changed'), 'nothing left to replay');
});

test('a repair under way takes its broadside line\'s place, and the line comes back without a blink', async () => {
  const sim = launched(battleSector()), { draw, one, has } = await drawn(sim), status = sim.battleStatus;
  let repair = null;
  sim.battleStatus = () => { const s = status(); return { ...s, ours: { ...s.ours, repair } }; };
  draw();
  assert.match(one('.battle-broadside').textContent, /^BROADSIDE/);
  one('.battle-broadside').classList.add('changed'); // it blinked a while ago
  repair = { kind: 'hull', left: 12 };
  draw();
  assert.deepEqual([one('.battle-broadside').textContent, one('.battle-repair').textContent], ['', 'REPAIR · HULL 12 S']);
  repair = null;
  draw();
  assert.match(one('.battle-broadside').textContent, /^BROADSIDE/);
  assert.equal(one('.battle-repair').textContent, '');
  assert.ok(!has('.battle-broadside', 'changed'), 'nothing changed: no blink');
});

test('the combo shows from ×2 while its window runs, and LOW FLIGHT only while it counts', async () => {
  const sim = launched(battleSector()), { draw, one } = await drawn(sim), shown = (q) => !one(q).hidden;
  Object.assign(sim, { combo: 1, comboTimer: 2 });
  draw();
  assert.deepEqual([shown('.combo'), shown('.low-flight')], [false, false]);
  Object.assign(sim, { combo: 3, comboTimer: 2, low: { on: true } });
  draw();
  assert.deepEqual([shown('.combo'), shown('.low-flight')], [true, true]);
  Object.assign(sim, { comboTimer: 0, low: { on: false } });
  draw();
  assert.deepEqual([shown('.combo'), shown('.low-flight')], [false, false]);
});
