// The story's last sector offered again (src/sim/storycard.js, voyage.js endLeft): for a side whose ending you have not had, once
// chapter 5 is done. The first time is voyageend.test.js's, and lastsector.test.js flies it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { mergeVoyage, bankVoyage, chapterDue, endLeft, voyageAfter } from '../src/sim/voyage.js';
import { GIVEN_SHIP, armedLoadout, mergeLoadouts, shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { ENDING_MIX, offerStory } from '../src/sim/storycard.js';
import { END, WORDS, WORDS_AGAIN, createEnding, stepEnding } from '../src/sim/starwakeending.js';
import { boards, endPay } from '../src/sim/voyageend.js';
import { createSim } from '../src/sim/world.js';
import { bossBar } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';

const WON = Object.freeze({ heard: 20, done: 5, ship: true, ends: ['compact'], rank: 10, opened: 0, openedIn: 0, waiting: [] });
const runOf = (side, over = {}) => ({ ...createRun(5, [], 'wayfarer', side, {}, 0, [], []), ...over });
const PLAIN = [1, 2, 3].map((index) => ({ index, sectorSeed: 100 + index, environment: 'wrecks', boss: 'carrier', mix: { kind: 'solo', wing: 0 } }));
const dealt = (side, k, voyage = WON, over = {}) => offerStory(PLAIN, { run: runOf(side), k, voyage, ...over }).filter((c) => c.mix.story);

test('it comes on every fourth draw from sector 6, for a side whose ending you have not had', () => {
  assert.deepEqual([4, 5, 6, 7, 8, 9, 10, 12, 14, 18].map((k) => dealt('hegemony', k).length), [0, 0, 1, 0, 0, 0, 1, 0, 1, 1]);
  for (const side of ['hegemony', 'bloom', null]) assert.equal(dealt(side, 6).length, 1, `${side}`);
  assert.equal(dealt('compact', 6).length, 0, 'had');
  assert.deepEqual(dealt('hegemony', 6, WON, { mates: 2 })[0].mix, { ...ENDING_MIX, wing: 2, again: true });
});

test('by the first one\'s rules else: never the only card, not while a boss is owed, and nothing with all four had', () => {
  assert.equal(offerStory(PLAIN.slice(0, 1), { run: runOf('bloom'), k: 6, voyage: WON })[0].mix.kind, 'solo');
  assert.equal(dealt('bloom', 6, WON, { owed: true }).length, 0);
  const all = { ...WON, ends: ['compact', 'hegemony', 'bloom', 'none'] };
  for (const side of ['compact', 'hegemony', 'bloom', null]) for (let k = 4; k < 20; k++) assert.equal(dealt(side, k, all).length, 0);
  assert.equal(endLeft({ heard: 20, done: 4 }, 'bloom'), false, 'the first time is the chapter\'s own');
});

test('no other card of a draw shifts, and a draw without it is the same to the bit', () => {
  let offered = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'hegemony', {}, 0, [], []), sector: 5 + (seed % 8), route: [seed % 2, 1], rogueOffered: true };
    const without = routeCards(run, undefined, {}, null, { ...WON, ends: ['hegemony'] });
    routeCards(run, undefined, {}, null, WON).forEach((c, i) => {
      if (!c.mix.story) return assert.deepEqual(c, without[i]);
      offered++;
      return assert.deepEqual([c.sectorSeed, c.index], [without[i].sectorSeed, without[i].index]);
    });
  }
  assert.ok(offered >= 8, `${offered}`);
});

test('won again, your side\'s ending is kept beside the others and nothing else changes; lost, it comes again', () => {
  const sim = (won) => ({ mix: { ...ENDING_MIX, again: true }, mission: { kind: 'starwake', won } });
  const got = voyageAfter({ voyage: WON, sector: 6, side: 'bloom' }, sim(true));
  assert.deepEqual(got, { ...WON, ends: ['compact', 'bloom'] });
  assert.deepEqual(bankVoyage({ heard: 20, done: 5, ship: true, seen: true, ends: ['compact'] }, got), { heard: 20, done: 5, ship: true, seen: true, ends: ['compact', 'bloom'] });
  assert.deepEqual(voyageAfter({ voyage: WON, sector: 6, side: 'bloom' }, sim(null)), WON);
  assert.ok(endLeft(voyageAfter({ voyage: WON, sector: 6, side: 'bloom' }, sim(null)), 'bloom'));
});

test('an old save with every chapter done, but no ship and no ending kept: any side\'s is offered, told as the first time, and winning gives the ship', () => {
  const old = { ...mergeVoyage({ heard: 20, done: 5 }), rank: 10 };
  assert.equal(chapterDue(old), null);
  assert.deepEqual(dealt('compact', 6, old).map((c) => c.mix), [ENDING_MIX], 'nothing names the ship before it is won');
  const got = voyageAfter({ voyage: old, sector: 6, side: 'compact' }, { mix: ENDING_MIX, mission: { kind: 'starwake', won: true } });
  assert.deepEqual([got.ship, got.ends], [true, ['compact']]);
});

test('it pays the clear of its boss and no chapter\'s bonus', () => {
  for (const s of [6, 10]) assert.ok(endPay(s, true) > 0 && endPay(s, true) < endPay(s));
});

test('flying the Starwake already there is no other to go aboard; in another ship you go aboard yours, with your own picks', () => {
  const progress = { ...startingProgress(3), side: 'bloom', voyage: { heard: 20, done: 5, ship: true, ends: ['compact'] } };
  const inIt = runOf('bloom', { ship: GIVEN_SHIP, given: true });
  assert.equal(boards(inIt, {}, progress), null);
  const items = { ...progress.items, scatter: 4 }, mine = mergeLoadouts({ [GIVEN_SHIP]: { primary: { id: 'scatter' } } }, null, { ...progress, items })[GIVEN_SHIP];
  const got = boards(runOf('bloom', { loadouts: { [GIVEN_SHIP]: mine } }), { player: { consumables: [] } }, { ...progress, items });
  assert.deepEqual([got.run.ship, got.run.given, got.loadout.primary], [GIVEN_SHIP, true, { id: 'scatter', level: 4 }]);
});

test('what is said there knows you have been', () => {
  const said = (again) => { const e = createEnding(true, again), out = [], at = new Vector3(); for (let t = 0; t < END.aboard; t += 0.1) stepEnding(e, t, at, new Vector3(0, 0, -1), new Vector3(1, 0, 0), (text) => out.push(text)); return out; };
  assert.deepEqual(said(false), WORDS.map((w) => w.text));
  assert.deepEqual(said(true), WORDS_AGAIN.map((w) => w.text));
  assert.deepEqual(WORDS_AGAIN.map((w) => w.at), WORDS.map((w) => w.at));
  assert.equal(said(true).at(-1), 'There you are.');
});

test('flown in the Starwake: it is named, it stops, you stay in your own as it is, the road opens and the sector is paid as a boss\'s', () => {
  const progress = { ...startingProgress(3), side: 'compact', standing: { compact: { points: 1e6 } }, ship: GIVEN_SHIP, voyage: { heard: 20, done: 5, ship: true, ends: ['hegemony'] } };
  const before = { ...createRun(9, [], GIVEN_SHIP, 'compact', {}, 0, [], [], '', null, null, [], undefined, { ...progress.voyage, rank: 10 }), sector: 5 };
  const armed = (run) => createSim({ ...sectorOptions(run), ship: shipStats(progress, run.ship), loadout: armedLoadout(progress, null, run.ship) });
  const card = routeCards(before).find((c) => c.mix.story);
  const run = advanceRun(before, armed(before), card), sim = armed(run), p = sim.player, at = {}, to = new Vector3(), said = [];
  sim.invincible = true;
  sim.wearGate(5, true);
  const shot = (foe) => sim.projectiles.spawn({ pos: foe.flight.position.clone(), vel: p.flight.velocity.clone(), damage: 1e6, owner: 'player', life: 0.1, radius: 2 });
  const yours = sim.ship, gun = p.primary;
  let named = null, clear = null, hurt = null;
  while (sim.phase !== 'warped' && sim.time < 400) {
    const { boss: b, starwake } = sim;
    if (b && starwake.waits) {
      b.dmg.hull = 0;
      b.dmg.staying.heat = 0;
      shot(b.parts.find((x) => x.alive) ?? b);
    } else if (!starwake.waits && !sim.mission.done) {
      named ??= bossBar(sim)?.name ?? null;
      starwake.foe.dmg.hull = Math.min(starwake.foe.dmg.hull, 1);
      starwake.foe.dmg.staying.heat = 0;
      shot(starwake.foe);
    }
    if (at.starwakeStops && !at.starwakeAboard) hurt = p.dmg.hull = 0.3 * p.dmg.hullMax;
    const { gate } = starwake.ending;
    sim.step(DT, controls(sim, gate ? { aimDir: to.copy(gate.pos).sub(p.flight.position).normalize().clone(), throttle: 1 } : {}));
    for (const ev of sim.drainEvents()) {
      at[ev.type] ??= sim.time;
      if (ev.type === 'callout' && at.starwakeStops) said.push(ev.text);
      if (ev.type === 'sectorClear') clear = ev;
      if (ev.type === 'starwakeAboard') {
        assert.equal(boards(run, sim, progress), null);
        assert.ok(p.dmg.hull < hurt + 0.05 * p.dmg.hullMax, `not made whole: ${hurt} then ${p.dmg.hull}`);
        assert.ok(sim.ship === yours && p.primary === gun && yours.perks.routeExtra > 0, 'nor changed for one with nothing earned');
      }
    }
  }
  assert.equal(sim.phase, 'warped', JSON.stringify(at));
  assert.equal(named, 'STARWAKE');
  for (const w of WORDS_AGAIN) assert.ok(said.includes(w.text), w.text);
  assert.equal(clear.boss, endPay(6, true));
  assert.match(JSON.stringify(messageFor(clear, sim)), /THE WAY IS OPEN/);
  assert.deepEqual(endRun(run, sim, progress).progress.voyage.ends, ['compact', 'hegemony']);
});
