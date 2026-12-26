// The war map apart from the page (frontmapmodel.js): whose ground each kind of card is on, the text summary, each
// destination's accessible name, the pilots met, the route's keys and the views the two screens draw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { destinationLabel, mapSides, mapSummary, pilotMarks, routeKey, routeMapView, sightingsAfter, warTabView, zoneOf } from '../src/ui/frontmapmodel.js';
import { cardLines } from '../src/ui/routemodel.js';
import { createRun, warReport } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { NO_TALLY } from '../src/sim/campaign.js';

const COMPACT = { near: 'compact', far: 'hegemony', aligned: true };
const SOLO = { kind: 'solo' };
const card = (index, territory, over = {}) => ({ index, sectorSeed: 1, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: null, territory, mix: SOLO, capital: null, ...over });
const defence = (i) => card(i, { kind: 'yours', sides: ['hegemony'] }, { mix: { kind: 'squadron', role: 'defence', wing: 3 } });
const attack = (i) => card(i, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'squadron', role: 'attack', wing: 2 } });
const rival = (i) => card(i, { kind: 'rival', sides: ['hegemony'] });
const raid = (i) => card(i, { kind: 'rival', sides: ['hegemony'] }, { capital: 'meridian', boss: null });
const border = (i) => card(i, { kind: 'border', sides: ['hegemony', 'bloom'] });
const bloom = (i) => card(i, { kind: 'rival', sides: ['bloom'] });
const ark = (i) => card(i, { kind: 'rival', sides: ['bloom'] }, { capital: 'hiveark', boss: null });
const open = (i) => card(i, { kind: 'open', sides: ['rogue'] });
const battle = (i) => card(i, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'battle', wing: 0 }, battle: { rival: 'hegemony' } });

test('the map\'s two sides: yours near and the rival far; unaligned, the campaign\'s first side near', () => {
  const c = { sides: ['compact', 'hegemony'] };
  assert.deepEqual(mapSides(c, 'compact'), COMPACT);
  assert.deepEqual(mapSides(c, 'hegemony'), { near: 'hegemony', far: 'compact', aligned: true });
  assert.deepEqual(mapSides(c, null), { near: 'compact', far: 'hegemony', aligned: false });
});

test("each kind of card has its zone: whose ground it is on, in the pilot's own terms", () => {
  const zones = (view, cards) => cards.map((c) => zoneOf(c, view));
  const navy = { ...COMPACT, side: 'compact' };
  assert.deepEqual(zones(navy, [defence(0), attack(0), rival(0), raid(0), border(0), bloom(0), ark(0), open(0), battle(0)]),
    ['yours', 'attack', 'rival', 'raid', 'border', 'bloom', 'bloom', 'open', 'line'], "the Hive-ark in the Bloom's space, not on the rival's ground");
  assert.equal(zoneOf(card(0, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'escort' } }), navy), 'rival', 'an objective: by who holds it');
  assert.equal(zoneOf(card(0, { kind: 'yours', sides: ['hegemony'] }, { mix: { kind: 'defend' } }), navy), 'yours');
  const near = { kind: 'rival', sides: ['compact'] }, line = { kind: 'border', sides: ['compact', 'hegemony'] }, own = { kind: 'yours', sides: ['compact'] };
  for (const side of ['bloom', null]) {
    const view = { near: 'compact', far: 'hegemony', aligned: false, side };
    assert.deepEqual(zones(view, [card(0, near), rival(0), raid(0), card(0, near, { capital: 'meridian' }), card(0, line)]), ['yours', 'rival', 'raid', 'yours', 'line'], `${side}: the near side's space, a raid in it too, and the two navies' border`);
  }
  assert.equal(zoneOf(card(0, own), { near: 'compact', far: 'hegemony', aligned: false, side: 'bloom' }), 'bloom', "a Bloom pilot's own space");
});

test('the map\'s text summary: the front, the line from your side, the pending shift and the pilots on it', () => {
  const view = { name: 'Ostrel Narrows', near: 'compact', far: 'hegemony', aligned: true, line: 20, pending: 14, run: 4, campaign: 2, marks: [] };
  assert.equal(mapSummary(view), 'Front map of Ostrel Narrows, campaign 2, run 4. Your Compact ground is on the left, the Hegemony\'s on the right. The line stands at +20 of 100; this run has earned +14, which moves it when the run is banked.');
  assert.doesNotMatch(mapSummary({ ...view, assisted: true }), /assisted/i, 'no assisted runs (owner, 2026-12-08): a view saying so reads as any other');
  assert.match(mapSummary({ ...view, pending: 0 }), /The line stands at \+20 of 100; this run has not moved it yet\.$/);
  const marks = [{ kind: 'recovering', callsign: 'LARK', out: 2 }, { kind: 'rival', callsign: 'ANVIL', downed: true }, { kind: 'rival', callsign: 'KILN', downed: false }];
  assert.match(mapSummary({ ...view, marks }), / Rival pilots met: ANVIL \(downed\), KILN\. Recovering: LARK\.$/);
  const unaligned = { ...view, near: 'compact', aligned: false, pending: null };
  assert.match(mapSummary(unaligned), /You fly for neither side at war, so the campaign is paused\. The Compact's ground is on the left, the Hegemony's on the right\. The line stands at \+20 of 100 for the Compact\.$/);
  assert.match(mapSummary({ ...view, run: null, pending: null }), /campaign 2\. Your Compact/, 'the War tab: no run');
  assert.match(mapSummary({ ...view, line: 0, pending: null }), / The line stands at the middle\.$/);
  assert.match(mapSummary({ ...unaligned, line: 0 }), /The line stands at the middle for the Compact\.$/);
});

test("the sentence says which ground is on which hand as it is drawn: the Compact's always on the left", () => {
  const view = { name: 'Ostrel Narrows', near: 'hegemony', far: 'compact', aligned: true, line: 20, pending: null, run: 4, campaign: 2, marks: [] };
  assert.match(mapSummary(view), /Your Hegemony ground is on the right, the Compact's on the left\./);
});

test("a destination's accessible name begins with its key and the words its button shows, then the whole of its card and where it sits", () => {
  const view = { ...COMPACT, side: 'compact' };
  const d = defence(0);
  assert.equal(destinationLabel(d, 5, 0, view), `1 Defence, Carrier: ${cardLines(d, 5).map((l) => l.text).join(' · ')} · behind your line`);
  assert.match(destinationLabel(rival(1), 5, 1, view), /^2 Boss, Carrier: HEGEMONY SPACE · SOLO · .* · across the line$/);
  assert.match(destinationLabel(attack(1), 5, 1, view), /^2 Attack, Carrier: .* · just across the line$/);
  assert.match(destinationLabel(raid(1), 9, 1, view), /^2 Raid, Meridian Carrier: .*CAPITAL SHIP · .* · deep in the Hegemony's ground$/);
  assert.match(destinationLabel(ark(1), 9, 1, view), /^2 Incursion, Hive-ark: BLOOM INCURSION · DANGEROUS · .*CAPITAL SHIP · HIVE-ARK · at the Bloom's flank$/);
  assert.match(destinationLabel(open(2), 5, 2, view), /at the open flank$/);
  assert.match(destinationLabel(border(2), 9, 2, view), /at the Bloom's flank, across the line$/);
  assert.match(destinationLabel(battle(0), 8, 0, view), /^1 Fleet battle, Bastion: FLEET BATTLE · AGAINST HEGEMONY · .* · on the line, where the fleets meet$/);
  const hive = { near: 'compact', far: 'hegemony', aligned: false, side: 'bloom' };
  assert.match(destinationLabel(card(0, { kind: 'rival', sides: ['compact'] }, { capital: 'meridian', boss: null }), 9, 0, hive), /deep in the Compact's ground$/);
  assert.match(destinationLabel(card(0, { kind: 'rival', sides: ['compact'] }), 9, 0, hive), /behind the line, on the Compact's side$/);
  assert.match(destinationLabel(card(0, { kind: 'border', sides: ['compact', 'hegemony'] }), 9, 0, hive), /on the line$/);
  assert.match(destinationLabel(card(0, { kind: 'yours', sides: ['compact'] }, { mix: { kind: 'squadron', role: 'defence', wing: 0 } }), 9, 0, hive), /in your own ground$/);
});

test('the route\'s keys: 1 to 5 on the digit row and the numpad, each the card at that place', () => {
  assert.deepEqual(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Numpad1', 'Numpad5'].map(routeKey), [0, 1, 2, 3, 4, 0, 4]);
  assert.deepEqual(['Digit6', 'Digit0', 'KeyA', 'Space'].map(routeKey), [-1, -1, -1, -1]);
});

test('a rival pilot is known by the sector you last met them in, kept across warps', () => {
  let seen = sightingsAfter({}, {}, { a: {} }, 1);
  assert.deepEqual(seen, { a: 1 });
  seen = sightingsAfter(seen, { a: {} }, { b: {} }, 2);
  assert.deepEqual(seen, { a: 1, b: 2 }, 'met before: kept where they were');
  seen = sightingsAfter(seen, { a: {}, b: {}, c: {} }, { a: {} }, 3);
  assert.deepEqual(seen, { a: 3, b: 2, c: 3 }, 'met again here, or met in a leg of this sector: here');
});

test("the pilots a map tells of: your side's recovering, the rivals you met with the sector you met them in, downed ones said so", () => {
  const p = (id, callsign, out = 0) => ({ id, callsign, out });
  const campaign = { sides: ['compact', 'hegemony'], rosters: { compact: [p('c1', 'LARK', 2), p('c2', 'KITE'), p('c3', 'HALO', 1)], hegemony: [p('h1', 'ANVIL'), p('h2', 'KILN')] } };
  const marks = pilotMarks({ campaign, near: 'compact', aligned: true, cast: [{ id: 'h9', callsign: 'VISE' }], sightings: { h1: 4, h9: 2, gone: 1 }, met: { h1: { downed: { how: 'burned', by: 'you' } } } });
  assert.deepEqual(marks, [{ kind: 'recovering', id: 'c1', callsign: 'LARK' }, { kind: 'recovering', id: 'c3', callsign: 'HALO' }, { kind: 'rival', id: 'h1', callsign: 'ANVIL', downed: true, sector: 4 }, { kind: 'rival', id: 'h9', callsign: 'VISE', downed: false, sector: 2 }]);
  assert.deepEqual(pilotMarks({ campaign, near: 'compact', aligned: false }), [], 'unaligned: none of yours');
});

test('the warp screen\'s view folds what the run met as the bank does: a downing logged in an earlier sector stands', () => {
  const progress = atWar(0);
  const hegemony = progress.war.campaign.rosters.hegemony[0];
  const run = { ...createRun(1, [], 'wayfarer', 'compact', {}, 0), sector: 5, war: { line: 0, ...NO_TALLY, pilots: [{ id: hegemony.id, callsign: hegemony.callsign, rival: false }], met: { [hegemony.id]: { downed: { how: 'burned', by: 'you' }, killedYou: false, kills: 0 } } } };
  const s = { ...sim(true), pilotLog: { [hegemony.id]: { downed: null, killedYou: false, kills: 1 } } };
  const v = routeMapView(progress, run, s, { [hegemony.id]: 4 }, []);
  assert.equal(v.marks.find((m) => m.id === hegemony.id).downed, true);
});

// The views main.js and the dock hand the map.
const atWar = (line, side = 'compact') => {
  const p = { ...startingProgress(3), side };
  return { ...p, war: { ...p.war, campaign: { ...p.war.campaign, line, runs: 3, front: { name: 'Ostrel Narrows', environments: ['nebula', 'wrecks'] } } } };
};
const sim = (cleared) => ({ cleared, score: 0, sectorScore: 0, bounty: 0, rescue: 0, chips: 0, ship: BASE_SHIP, pilotLog: {} });

test('the warp screen\'s view: the line as the run launched with it, the shift pending, the front\'s caption', () => {
  const progress = atWar(-20, 'hegemony');
  const run = { ...createRun(1, [], 'wayfarer', 'hegemony', {}, 20), sector: 5, territory: { kind: 'rival', sides: ['compact'] }, war: { line: 20, ...NO_TALLY, rivalCleared: 1, pilots: [], met: {} } };
  const v = routeMapView(progress, run, sim(true), {}, [[0.7, 0.3]]);
  const banked = warReport(run, sim(true), progress);
  assert.equal(v.line, 20);
  assert.equal(v.pending, banked.to - banked.from);
  assert.deepEqual([v.near, v.far, v.aligned, v.side, v.name, v.run], ['hegemony', 'compact', true, 'hegemony', 'Ostrel Narrows', 4]);
  assert.deepEqual([v.seed, v.runSeed, v.way, v.leaving], [progress.war.campaign.seed, 1, [[0.7, 0.3]], run]);
  assert.match(v.caption, /^WAR · OSTREL NARROWS · LINE \+20 OF 100 · RUN 4 · /);
  const none = routeMapView({ ...progress, side: null }, { ...run, side: null, war: { ...run.war, line: null } }, sim(true), {}, []);
  assert.deepEqual([none.aligned, none.near, none.line, none.pending], [false, 'compact', -20, null], 'unaligned: the campaign\'s line from its first side');
  assert.equal(none.caption, 'FRONT · OSTREL NARROWS · NOT AT WAR · PAUSED');
});

test('the War tab\'s view: the line now from your side, where it stood before the last run, the progress and history', () => {
  const progress = atWar(-20, 'hegemony');
  const fresh = warTabView(progress);
  assert.deepEqual([fresh.line, fresh.from, fresh.near], [20, null, 'hegemony'], 'no path yet: no move to show');
  const moved = { ...progress, war: { ...progress.war, campaign: { ...progress.war.campaign, path: [-5, -20] } } };
  assert.equal(warTabView(moved).from, 5, 'from your side\'s view');
  assert.equal(warTabView({ ...moved, war: { ...moved.war, campaign: { ...moved.war.campaign, runs: 1, path: [-20] } } }).from, 0, 'one run: from the middle');
  assert.equal(fresh.standing, 'Campaign 1 · 3 runs · line +20 of 100');
  assert.equal(fresh.blurb, 'Nebula and wreck field · the Compact against the Hegemony');
  assert.deepEqual(fresh.history, []);
  const done = { ...progress, war: { ...progress.war, history: [{ name: 'Varga Shoals', side: 'compact', won: true, runs: 8, dead: [] }] } };
  assert.deepEqual(warTabView(done).history, ['Varga Shoals, won for the Compact in 8 runs']);
  assert.equal(warTabView({ ...progress, side: null }).standing, 'Campaign 1 · 3 runs · line −20 of 100 for the Compact · paused');
  assert.deepEqual(fresh.beaten, []);
  const beaten = [{ name: 'Aldrek Ashgrave', callsign: 'ANVIL', side: 'hegemony', title: 'the Closer', front: 'Varga Shoals', at: 12 }];
  assert.deepEqual(warTabView({ ...progress, war: { ...progress.war, beaten } }).beaten, ['ANVIL, the Closer, at Varga Shoals']);
});
