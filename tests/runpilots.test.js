// Named pilots through a run (the war design, §2): the run carries the cast it may meet, each sector's flight is drawn
// from it (the rival flights design, §2), whether the run's forced flight has flown is kept,
// what the sim logs of them is folded across sectors and legs, and the bank settles it with your side's rank perks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceRun, createRun, endRun, foldLeg, restartSector, routeCards, sectorOptions, warReport } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { castFor, lineFor } from '../src/sim/campaign.js';
import { STANDING_RANKS } from '../src/sim/sides.js';
import { foldMet } from '../src/sim/pilots.js';

const fake = (cleared, pilotLog = {}) => ({
  score: 0, kills: 0, cleared, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, combo: 1, comboTimer: 0, flawless: true, loadout: {}, pilotLog,
  player: { dmg: { hull: 100, hullMax: 100, shield: 0 }, flight: { boost: 0 }, secondaries: [], modules: [], ability: null, novaArmed: false, selected: 0, consumables: [], pick: 0, overcharge: 0, perkUses: {} },
});
const progress = { ...startingProgress(3), side: 'compact' };
const cast = castFor(progress.war.campaign, 'compact');
const launch = (seed = 7, p = progress) => createRun(seed, [], 'wayfarer', 'compact', {}, lineFor(p.war.campaign, 'compact'), castFor(p.war.campaign, 'compact'));
const rival = cast[0];

test("a run carries the cast it may meet, and each sector's options seat from it: every rival due until met", () => {
  const run = launch();
  assert.deepEqual(run.war.pilots, cast);
  assert.deepEqual(run.war.met, {});
  const { pilots } = sectorOptions(run).sector;
  assert.deepEqual(pilots.cast, cast);
  assert.deepEqual(pilots.due, cast.filter((p) => p.rival).map((p) => p.id));
  assert.equal(pilots.forced, false);
  assert.equal(sectorOptions(createRun(7, [], 'wayfarer', 'compact', {}, null)).sector.pilots, null, 'no war, no pilots');
});

test('what a sector logged is folded into the run; a pilot downed flies no more this run, and a rival met is no longer due', () => {
  const c = structuredClone(progress.war.campaign);
  c.rosters.hegemony.slice(0, 2).forEach((p) => { p.record.you.kills = 1; }); // two rivals of yours
  const rivalled = { ...progress, war: { ...progress.war, campaign: c } };
  const [downed, met] = castFor(c, 'compact');
  let run = launch(7, rivalled);
  assert.deepEqual(sectorOptions(run).sector.pilots.due, [downed.id, met.id]);
  const log = { [downed.id]: { downed: { how: 'burned', by: 'you' }, killedYou: false, kills: 1 }, [met.id]: { downed: null, killedYou: false, kills: 0 } };
  run = advanceRun(run, fake(true, log), routeCards(run)[0]);
  assert.deepEqual(run.war.met, log);
  const { pilots } = sectorOptions(run).sector;
  assert.ok(!pilots.cast.some((p) => p.id === downed.id), 'one downed flies no more');
  assert.ok(pilots.cast.some((p) => p.id === met.id), 'one met and living still flies');
  assert.deepEqual(pilots.due, [], 'neither is due again');
});

test("the run's forced flight, once flown in a sector or a leg, is not forced again; a sector flown again forgets it", () => {
  const run = launch();
  const forced = { ...fake(true), flight: { pilots: [rival], forced: true } }, chance = { ...fake(true), flight: { pilots: [rival], forced: false } };
  assert.equal(advanceRun(run, chance, routeCards(run)[0]).war.forced, false, 'a flight the chance brought');
  const after = advanceRun(run, forced, routeCards(run)[0]);
  assert.equal(after.war.forced, true);
  assert.equal(sectorOptions(after).sector.pilots.forced, true);
  assert.equal(advanceRun(after, fake(true), routeCards(after)[0]).war.forced, true, 'it stays flown');
  const leg = foldLeg(run, { ...forced, cleared: false }, 'surface');
  assert.equal(leg.war.forced, true);
  assert.equal(restartSector(leg).war.forced, false);
});

test('folding: kills add up, a kill of you or a downing stands once logged', () => {
  const a = { x: { downed: null, killedYou: true, kills: 1 } }, b = { x: { downed: { how: 'brokeUp', by: 'other' }, killedYou: false, kills: 2 }, y: { downed: null, killedYou: false, kills: 0 } };
  assert.deepEqual(foldMet(a, b), { x: { downed: { how: 'brokeUp', by: 'other' }, killedYou: true, kills: 3 }, y: { downed: null, killedYou: false, kills: 0 } });
  assert.deepEqual(foldMet({}, {}), {});
});

test("a planet's legs fold into the run too, and a sector flown again counts once", () => {
  const run = launch();
  const log = { [rival.id]: { downed: null, killedYou: true, kills: 0 } };
  const after = foldLeg(run, fake(false, log), 'surface');
  assert.deepEqual(after.war.met, log);
  assert.deepEqual(restartSector(after).war.met, {});
});

test('the bank settles what the run met: the record of a rival you downed', () => {
  const run = advanceRun(launch(), fake(true, { [rival.id]: { downed: { how: 'burned', by: 'you' }, killedYou: false, kills: 0 } }), routeCards(launch())[0]);
  const after = endRun(run, fake(false), progress).progress.war.campaign;
  const side = rival.side;
  const p = after.rosters[side].find((x) => x.id === rival.id);
  if (p) assert.equal(p.record.you.downed, 1);
  else assert.ok(after.dead.some((d) => d.callsign === rival.callsign), 'neither lived nor died');
  assert.ok(warReport(run, fake(false), progress).pilots.some((n) => n.id === rival.id));
});

test("the bank settles with your side's rank perks: from the rank that brings them, your side's rookies arrive as regulars", () => {
  const ranked = { ...progress, standing: { ...progress.standing, compact: { points: STANDING_RANKS[3] } } };
  let found = 0;
  for (let seed = 0; seed < 400 && found < 3; seed++) {
    const run = launch(seed, ranked);
    const plain = endRun(run, fake(false), progress).summary.war.pilots;
    const perked = endRun(run, fake(false), ranked).progress.war.campaign;
    const joined = plain.filter((n) => n.what === 'joined' && n.side === 'compact');
    if (joined.length === 0) continue;
    found++;
    for (const n of joined) assert.ok(perked.rosters.compact.find((p) => p.id === n.id).xp >= 4, 'a rookie arrived as a rookie');
  }
  assert.ok(found > 0, 'no reckoning lost a pilot');
});
