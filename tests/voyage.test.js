// The Starwake's story in ordinary runs (docs/superpowers/specs/2026-12-23-starwake-story-design.md, Parts 2, 6 and 7):
// what opens a chapter, which sectors hold a recording, that none is lost and that they come in order, and when one is heard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSim } from '../src/sim/world.js';
import { advanceRun, createRun, endRun, foldLeg, routeCards, runSoFar, sectorOptions } from '../src/sim/run.js';
import { mergeProgress, resetProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import {
  CHAPTERS_OUT, CLEAR_AIR, EACH, HOLD_SURE, PLAY_TIME, RUN_MOST, WAIT_MOST, chapterOpen, launchVoyage, mergeVoyage, nextRecording, recordingHere, voyageFor, voyageRank, storyNotes,
} from '../src/sim/voyage.js';
import { CHAPTERS, RECORDINGS, headOf } from '../src/sim/voyagewords.js';
import { newWar, toggleMate } from '../src/sim/campaign.js';
import { rankPerks } from '../src/sim/ranks.js';
import { squadronFor } from '../src/sim/squadron.js';
import { DT, breakRock, controls, landed } from './simkit.js';

const ALL = CHAPTERS.length;
/** Progress at standing `points` for the Compact, `heard` recordings opened and `done` chapters done. */
const progressAt = (points, voyage = {}) => ({ ...startingProgress(3), side: 'compact', standing: { compact: { points } }, voyage: { heard: 0, done: 0, ...voyage } });
/** A run at `sector`, its story `voyage` over a rank 2 pilot's start. */
const runAt = (sector, voyage = {}, more = {}) => ({ seed: 11, sector, capital: null, battle: null, voyage: { ...launchVoyage({ heard: 0, done: 0, rank: 2 }), ...voyage }, ...more });
/** A sector of ordinary space with `voyage` in it; nothing comes at you. */
function sectorWith(voyage, seed = 9) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 2, boss: 'carrier', hull: null, score: 0, slot: 0, twist: null, ...(voyage && { voyage }) } });
  sim.invincible = true;
  return sim;
}
/** Step `sim` on for `seconds`: when each recording was heard, in seconds from now, as `[t, index]`. */
function heardIn(sim, seconds) {
  const out = [], from = sim.time;
  while (sim.time - from < seconds) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'recording') out.push([sim.time - from, ev.index]);
  }
  return out;
}
const KITE = { pilot: { id: 'p', callsign: 'KITE', habit: 'stubborn', traits: { accuracy: 0.5, aggression: 0.5, nerve: 0.5, reflexes: 0.5 }, background: 'choir' } };
/** A finished sector's sim as advanceRun and endRun read it, its story `voyage`. */
const leaving = (run, voyage) => {
  const sim = createSim({ ship: shipStats(progressAt(30)), ...sectorOptions(run) });
  return Object.assign(sim, { cleared: true, ...(voyage && { voyage }) });
};

test('the story has five chapters of four recordings, as approved; each has two lines and a head', () => {
  assert.equal(ALL, 5);
  assert.equal(RECORDINGS.length, ALL * EACH);
  for (const c of CHAPTERS) assert.equal(c.recordings.length, EACH, c.name);
  for (const r of RECORDINGS) assert.equal(r.text.split('\n').length, 2, r.text);
  assert.equal(headOf(RECORDINGS[2]), 'Year 31 · A girl, six years old');
});

test('a chapter opens at rank 2, 4, 6, 8 and 10, the one before it done; none that is not out', () => {
  for (let n = 1; n <= ALL; n++) {
    assert.equal(chapterOpen(n, { rank: 2 * n, done: n - 1 }, ALL), true, `${n}`);
    assert.equal(chapterOpen(n, { rank: 2 * n - 1, done: n - 1 }, ALL), false, `${n}: a rank short`);
    if (n > 1) assert.equal(chapterOpen(n, { rank: 10, done: n - 2 }, ALL), false, `${n}: the one before not done`);
  }
  assert.equal(chapterOpen(CHAPTERS_OUT + 1, { rank: 10, done: CHAPTERS_OUT }), false, 'the switch');
});

test('the next recording is always the next in order, and waits for its chapter', () => {
  assert.equal(nextRecording({ heard: 0, done: 0, rank: 1 }, ALL), null);
  for (let heard = 0; heard < EACH; heard++) assert.equal(nextRecording({ heard, done: 0, rank: 2 }, ALL), heard);
  assert.equal(nextRecording({ heard: 4, done: 0, rank: 10 }, ALL), null, "the first chapter's sector not done");
  assert.equal(nextRecording({ heard: 4, done: 1, rank: 4 }, ALL), 4);
  assert.equal(nextRecording({ heard: 20, done: 5, rank: 10 }, ALL), null, 'all heard');
  assert.equal(nextRecording({ heard: 4, done: 1, rank: 10 }), 4);
  assert.equal(nextRecording({ heard: 8, done: 2, rank: 10 }), 8);
  assert.equal(nextRecording({ heard: 12, done: 3, rank: 10 }), 12);
  assert.equal(nextRecording({ heard: 16, done: 4, rank: 10 }), null, 'as the game is now, four chapters are all there is');
});

test("the story's rank is your highest standing with a side, or your ships' mastery added up where that is more", () => {
  assert.equal(voyageRank({ standing: {}, mastery: {} }), 0);
  assert.equal(voyageRank({ standing: { compact: { points: 12 }, hegemony: { points: 61 } }, mastery: {} }), 3);
  assert.equal(voyageRank({ standing: {}, mastery: { wayfarer: { points: 20 }, gunship: { points: 12 } } }), 2, 'a pilot with no side');
  assert.equal(voyageRank({ standing: { bloom: { points: 400 } }, mastery: { wayfarer: { points: 30 } } }), 10);
});

test('what is saved is mended: an old save starts the story, and none is lost by a reset', () => {
  assert.deepEqual(mergeProgress({ credits: 5 }, 1).voyage, { heard: 0, done: 0 });
  assert.deepEqual(mergeVoyage({ heard: 7, done: 1 }), { heard: 7, done: 1 });
  for (const junk of [null, [], 'x', 5, { heard: -1, done: 2 }, { heard: 1.5 }, { heard: 'a', done: {} }]) assert.deepEqual(mergeVoyage(junk), { heard: 0, done: 0 }, JSON.stringify(junk));
  assert.deepEqual(mergeVoyage({ heard: 99, done: 99 }), { heard: 20, done: 5 });
  assert.deepEqual(mergeVoyage({ heard: 6, done: 3 }), { heard: 6, done: 1 }, 'no chapter done before its recordings are heard');
  assert.deepEqual(resetProgress(progressAt(30, { heard: 6, done: 1 }), 2).voyage, { heard: 6, done: 1 });
});

test('a sector holds one from sector 2, half of them, every one from sector 4 until the first; never in a raid or a battle', () => {
  assert.equal(recordingHere(runAt(1)), null);
  for (const more of [{ capital: 'bastion' }, { battle: { rival: 'hegemony' } }]) assert.equal(recordingHere(runAt(HOLD_SURE, {}, more)), null, JSON.stringify(more));
  let held = 0;
  for (let seed = 0; seed < 400; seed++) {
    if (recordingHere(runAt(2, {}, { seed })) !== null) held++;
    assert.equal(recordingHere(runAt(HOLD_SURE + (seed % 9), {}, { seed })), 0, 'sure to have one by then');
  }
  assert.ok(held > 160 && held < 240, `${held} of 400`);
  assert.equal(recordingHere(runAt(6, { rank: 1 })), null, 'the chapter not open');
  assert.equal(recordingHere({ ...runAt(6), voyage: null }), null);
});

test('at most one a sector and two a run', () => {
  for (let seed = 0; seed < 100; seed++) {
    assert.equal(recordingHere(runAt(5, { heard: 1, opened: 1, openedIn: 5 }, { seed })), null, 'this sector had its one, on another leg');
    assert.equal(recordingHere(runAt(9, { heard: 2, opened: RUN_MOST, openedIn: 5 }, { seed })), null, 'the run had its two');
  }
});

test("the story moves nothing else in a sector: the same rocks, waves, drops and what is broken open", () => {
  const plain = sectorWith(null), told = sectorWith({ holds: 0, waiting: [] });
  assert.equal(plain.voyage, undefined);
  assert.ok(told.voyage.amber.satellite);
  assert.deepEqual(told.asteroids.map((a) => [a.pos.toArray(), a.satellite, a.radius]), plain.asteroids.map((a) => [a.pos.toArray(), a.satellite, a.radius]));
  assert.deepEqual(told.waves, plain.waves);
  const from = (sim) => breakRock(sim, sim.asteroids[told.voyage.amber.index]).filter((ev) => ev.type === 'drop').map((ev) => ev.kind);
  assert.deepEqual(from(told), from(plain), 'it drops what it always did');
  for (let i = 0; i < 600; i++) for (const sim of [plain, told]) sim.step(DT, controls(sim));
  assert.deepEqual(told.enemies.map((e) => e.flight.position.toArray()), plain.enemies.map((e) => e.flight.position.toArray()));
});

test('shot open by you it is heard once the air is clear, and small talk waits for it', () => {
  const sim = sectorWith({ holds: 2, waiting: [] });
  heardIn(sim, CLEAR_AIR + 1); // nobody has spoken for a while
  const small = [];
  sim.radio.holdSmall = (on) => small.push(on);
  const now = breakRock(sim, sim.voyage.amber).filter((ev) => ev.type === 'recording');
  assert.equal(sim.voyage.opened, true);
  assert.deepEqual(now, [{ type: 'recording', index: 2 }], 'at once: the air was clear');
  assert.deepEqual(heardIn(sim, PLAY_TIME - 0.5), []);
  assert.deepEqual(small, [true], 'until it is heard out');
  assert.deepEqual(heardIn(sim, 20), [], 'once');
  assert.deepEqual(sim.voyage.waiting, [], 'heard out');
  assert.deepEqual(small, [true, false]);
});

test('it waits for the comms, and never past its longest', () => {
  const sim = sectorWith({ holds: 0, waiting: [] }), story = sim.voyage;
  breakRock(sim, story.amber);
  const talk = (last) => story.saw({ type: 'callout', talk: { id: 1, last } });
  talk(false);
  assert.deepEqual(heardIn(sim, CLEAR_AIR + 1), [], 'the exchange has a line to come');
  talk(false);
  story.saw({ type: 'callout' });
  assert.deepEqual(heardIn(sim, CLEAR_AIR + 1), [], "another's line in the middle does not end it");
  talk(true);
  const [[at]] = heardIn(sim, 10);
  assert.ok(Math.abs(at - CLEAR_AIR) < 0.1, `${at}`);
  const busy = sectorWith({ holds: 0, waiting: [] });
  breakRock(busy, busy.voyage.amber);
  let t = 0, heard = null;
  for (; t < 40 && heard === null; t += 1) {
    busy.voyage.saw({ type: 'callout' });
    const [first] = heardIn(busy, 1);
    if (first) heard = t + first[0];
  }
  assert.ok(Math.abs(heard - WAIT_MOST) < 0.2, `${heard}`);
});

test("the 20 s are counted from your opening it, and from the last one's end", () => {
  const late = sectorWith({ holds: 0, waiting: [] });
  heardIn(late, WAIT_MOST + 5);
  late.voyage.saw({ type: 'callout' });
  breakRock(late, late.voyage.amber);
  assert.equal(late.voyage.waiting.length, 1);
  const [[at]] = heardIn(late, 10);
  assert.ok(Math.abs(at - CLEAR_AIR) < 0.1, `${at}: opened late in the sector, it still waits for the air`);
  const two = sectorWith({ holds: null, waiting: [0, 1] });
  const said = [];
  for (let t = 0; t < 60; t++) {
    if (t >= CLEAR_AIR) two.voyage.saw({ type: 'callout' }); // talk without end once the first has begun
    said.push(...heardIn(two, 1).map(([s, i]) => [Math.round(t + s), i]));
  }
  assert.deepEqual(said, [[CLEAR_AIR, 0], [CLEAR_AIR + PLAY_TIME + WAIT_MOST, 1]]);
});

test("the pilots' own lines hold it: a mate goes down as you open it, and is heard first", () => {
  let c = newWar(8).campaign;
  c = { ...c, squadron: { ...c.squadron, compact: [] } };
  for (const p of c.rosters.compact.slice(0, 2)) c = toggleMate(c, 'compact', p.id, 4);
  const mates = squadronFor(c, 'compact', rankPerks(9));
  const run = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], mates), ...runAt(5), territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'attack', wing: 2 }, planet: false, twist: null };
  const sim = createSim({ ...sectorOptions(run), ship: shipStats(progressAt(30)) });
  sim.invincible = true;
  landed(sim.wing);
  const step = () => {
    for (const e of sim.enemies) e.alive = false;
    sim.step(DT, controls(sim));
    return [...sim.drainEvents()];
  };
  for (let i = 0; i < 600; i++) step();
  const [mate] = sim.wing, above = mate.flight.position.clone();
  above.y += mate.radius + 3;
  mate.dmg.shield = 0;
  sim.projectiles.spawn({ pos: above, vel: above.clone().set(0, -420, 0), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6 });
  let spoke = null, played = null;
  const hear = (events) => { for (const ev of events) { if (ev.type === 'callout') spoke = sim.time; if (ev.type === 'recording') played = sim.time; } };
  for (let i = 0; i < 60 && spoke === null; i++) hear(step());
  assert.notEqual(spoke, null, 'the other says it');
  hear(breakRock(sim, sim.voyage.amber));
  assert.deepEqual([sim.voyage.opened, played], [true, null]);
  for (let i = 0; i < 30 / DT && played === null; i++) hear(step());
  assert.ok(played - spoke >= CLEAR_AIR - DT, `${played - spoke}`);
});

test("one an enemy or a planet breaks holds nothing: it comes again; any other satellite is a satellite", () => {
  const sim = sectorWith({ holds: 0, waiting: [] }), { amber } = sim.voyage;
  const other = sim.asteroids.find((a) => a.satellite && a !== amber);
  breakRock(sim, other);
  const from = amber.pos.clone();
  from.y += amber.radius + 5;
  sim.projectiles.spawn({ pos: from, vel: from.clone().set(0, -420, 0), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6 });
  sim.step(DT, controls(sim));
  assert.equal(amber.alive, false);
  assert.equal(sim.voyage.opened, false);
  assert.deepEqual(heardIn(sim, 25), []);
});

test('one the sector ended on is heard first in the next, and small talk waits from the start', () => {
  const sim = sectorWith({ holds: 1, waiting: [0] });
  const asked = () => Array.from({ length: 200 }, (_, i) => sim.radio.say({ what: 'kill', from: [KITE] }, 1000 + i * 100)).filter(Boolean).length;
  assert.equal(asked(), 0);
  sim.radio.holdSmall(false);
  assert.ok(asked() > 5, 'it would have been said');
  breakRock(sim, sim.voyage.amber);
  assert.deepEqual(heardIn(sim, 40).map(([, i]) => i), [0, 1]);
});

test('the run carries it: heard, opened here, and what is waiting; the bank keeps it even as you die', () => {
  const progress = progressAt(30);
  let run = { ...createRun(5, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(progress)), sector: 4 };
  assert.deepEqual(sectorOptions(run).sector.voyage, { holds: 0, waiting: [] });
  const opened = leaving(run, { opened: true, waiting: [0] });
  assert.deepEqual(foldLeg(run, opened, 'space').voyage, { heard: 1, done: 0, rank: 2, opened: 1, openedIn: 4, waiting: [0] });
  assert.equal(runSoFar(run, opened).voyage.heard, 1, 'the log in the dock mid-run');
  const died = Object.assign(leaving(run, { opened: true, waiting: [0] }), { cleared: false });
  assert.deepEqual(endRun(run, died, progress).progress.voyage, { heard: 1, done: 0 });
  assert.deepEqual(endRun(run, leaving(run), progress).progress.voyage, { heard: 0, done: 0 });
  run = advanceRun(run, opened, routeCards(run)[0]);
  assert.deepEqual([run.voyage.heard, run.voyage.openedIn, run.voyage.waiting], [1, 4, [0]]);
  assert.deepEqual(sectorOptions({ ...run, capital: null, battle: null }).sector.voyage.waiting, [0]);
});

test('played on for run after run, every recording out is heard once, in order, and then nothing holds one', () => {
  let progress = progressAt(400);
  const order = [];
  for (let r = 0; r < 12; r++) {
    let run = createRun(100 + r, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(progress));
    let inRun = 0;
    for (let s = 1; s <= 7; s++) {
      const holds = recordingHere(run);
      if (holds !== null) { order.push(holds); inRun++; }
      const sim = leaving(run, { opened: holds !== null, waiting: [] });
      if (s === 7) progress = endRun(run, sim, progress).progress;
      else run = advanceRun(run, sim, routeCards(run)[0]);
    }
    assert.ok(inRun <= RUN_MOST);
    progress = { ...progress, voyage: { ...progress.voyage, done: Math.floor(progress.voyage.heard / EACH) } }; // each chapter's sector won as it is due
  }
  assert.deepEqual(order, Array.from({ length: CHAPTERS_OUT * EACH }, (_, i) => i));
  assert.deepEqual(progress.voyage, { heard: CHAPTERS_OUT * EACH, done: CHAPTERS_OUT });
});

test('a pilot with no story to hear has nothing of it in the sector', () => {
  assert.equal('voyage' in sectorOptions(createRun(5)).sector, false);
  const heardAll = { ...createRun(5, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(progressAt(400, { heard: CHAPTERS_OUT * EACH }))), sector: 6 };
  assert.equal('voyage' in sectorOptions(heardAll).sector, false);
});

test('the first chapter done, every sector is told the road is lit, and from the next one on the run it is done in', () => {
  const run = (done) => createRun(5, [], 'wayfarer', 'compact', {}, null, [], [], '', null, null, [], undefined, voyageFor(progressAt(400, { heard: EACH, done })));
  assert.equal('lit' in sectorOptions(createRun(5)).sector, false);
  assert.equal('lit' in sectorOptions(run(0)).sector, false);
  assert.equal(sectorOptions(run(1)).sector.lit, true);
  assert.equal(sectorOptions({ ...run(0), voyage: { ...run(0).voyage, done: 1 } }).sector.lit, true);
});

test('Encounters says what the road left behind as you learn it, and nothing before', () => {
  const said = (id, heard, done) => storyNotes(id, { heard, done }).length;
  assert.deepEqual([said('derelict', 0, 0), said('derelict', 1, 0), said('derelict', EACH, 1)], [0, 1, 2]);
  assert.deepEqual([said('maelstrom', EACH, 0), said('maelstrom', EACH, 1), said('dart', EACH, 1)], [0, 1, 0]);
  assert.deepEqual([said('leech', 2 * EACH, 1), said('leech', 2 * EACH, 2)], [0, 1]);
  assert.deepEqual(storyNotes('derelict', undefined), [], 'a save from before the story');
});
