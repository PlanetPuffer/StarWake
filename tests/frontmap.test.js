// The front map (the war design, §4) apart from the page: where the line is drawn, where each destination sits for
// each kind of card and line, the shift pending, the text summary, each destination's accessible name, the named
// pilots' marks and the route's keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLANK, GAP, HOME, MAP_H, MAP_W, destinationLabel, destinationTag, lineX, mapSides, mapSummary, pendingLine, pilotMarks,
  placeCards, routeKey, routeMapView, sightingsAfter, spotOf, summaryMaps, warTabView, zoneOf,
} from '../src/ui/frontmapmodel.js';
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
const open = (i) => card(i, { kind: 'open', sides: ['rogue'] });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

test('the line is drawn across the map from your home edge (−100) to the rival\'s (+100), between the home grounds', () => {
  assert.equal(lineX(-100), HOME);
  assert.equal(lineX(0), MAP_W / 2);
  assert.equal(lineX(100), MAP_W - HOME);
  assert.equal(lineX(500), MAP_W - HOME, 'clamped');
  assert.ok(lineX(20) > lineX(10));
});

test('the map\'s two sides: yours near and the rival far; unaligned, the campaign\'s first side near', () => {
  const c = { sides: ['compact', 'hegemony'] };
  assert.deepEqual(mapSides(c, 'compact'), COMPACT);
  assert.deepEqual(mapSides(c, 'hegemony'), { near: 'hegemony', far: 'compact', aligned: true });
  assert.deepEqual(mapSides(c, null), { near: 'compact', far: 'hegemony', aligned: false });
});

test('each kind of card has its zone; a kind of territory or mix the map has not seen falls back sensibly', () => {
  assert.equal(zoneOf(defence(0), COMPACT), 'behind');
  assert.equal(zoneOf(attack(0), COMPACT), 'attack');
  assert.equal(zoneOf(rival(0), COMPACT), 'rival');
  assert.equal(zoneOf(raid(0), COMPACT), 'raid');
  assert.equal(zoneOf(border(0), COMPACT), 'border');
  assert.equal(zoneOf(bloom(0), COMPACT), 'bloom');
  assert.equal(zoneOf(open(0), COMPACT), 'open');
  assert.equal(zoneOf(card(0, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'escort' } }), COMPACT), 'rival', 'an unknown mix: placed by who holds it');
  assert.equal(zoneOf(card(0, { kind: 'yours', sides: ['hegemony'] }, { mix: { kind: 'escort' } }), COMPACT), 'behind');
  assert.equal(zoneOf(card(0, { kind: 'nebulous', sides: ['x'] }), COMPACT), 'open', 'an unknown territory: the open flank');
  assert.equal(zoneOf(card(0, null), COMPACT), 'open');
  const unaligned = { near: 'compact', far: 'hegemony', aligned: false };
  assert.equal(zoneOf(card(0, { kind: 'rival', sides: ['compact'] }), unaligned), 'behind', 'the near side\'s space, unaligned');
  assert.equal(zoneOf(card(0, { kind: 'rival', sides: ['hegemony'] }), unaligned), 'rival');
});

test('unaligned: a raid in the near side\'s space sits on its home ground, a border of the two sides on the line in the middle band', () => {
  const unaligned = { near: 'compact', far: 'hegemony', aligned: false, line: 0 };
  const [r] = placeCards([card(0, { kind: 'rival', sides: ['compact'] }, { capital: 'meridian', boss: null })], unaligned);
  assert.ok(r.x < HOME, JSON.stringify(r));
  assert.match(destinationLabel(card(0, { kind: 'rival', sides: ['compact'] }, { capital: 'meridian', boss: null }), 9, 'raid', 0, unaligned), /deep in the Compact's ground$/);
  const [b] = placeCards([card(0, { kind: 'border', sides: ['compact', 'hegemony'] })], unaligned);
  assert.ok(b.y > FLANK && b.y < MAP_H - FLANK, 'not on the Bloom\'s flank: no Bloom there');
  assert.equal(b.x, lineX(0));
});

test('a mix the map has not seen is placed as a solo sector of its holder would be', () => {
  const view = { ...COMPACT, line: 30 };
  const escort = card(0, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'escort' } });
  assert.deepEqual(placeCards([escort], view), placeCards([rival(0)], view));
});

test('where each sits says what it is: behind your line, across it, at the rival\'s home, at a flank; wherever the line stands', () => {
  for (const line of [-99, -60, -20, 0, 20, 60, 99]) {
    const L = lineX(line), view = { ...COMPACT, line };
    const [d, a, r] = placeCards([defence(0), attack(1), rival(2)], view);
    assert.ok(d.x < L, `a defence behind the line at ${line}`);
    assert.ok(a.x > L && r.x > L, `an attack and rival space across it at ${line}`);
    assert.ok(a.x <= r.x, 'an attack at the line, rival space no nearer it');
    for (const p of [d, a, r]) assert.ok(p.y > FLANK && p.y < MAP_H - FLANK, 'in the middle band');
    const [x] = placeCards([raid(0)], view);
    assert.ok(x.x >= MAP_W - HOME, `a raid on the rival's home ground at ${line}`);
    const [b, m, o] = placeCards([border(0), bloom(1), open(2)], view);
    assert.ok(b.y > MAP_H - FLANK && m.y > MAP_H - FLANK, 'borders and Bloom space on the Bloom\'s flank, at the foot');
    assert.ok(b.x > L, 'a border is the rival\'s and the Bloom\'s: across the line');
    assert.ok(o.y < FLANK, 'open space on the top flank');
    for (const p of [d, a, r, x, b, m, o]) assert.ok(p.x >= 0 && p.x <= MAP_W && p.y >= 0 && p.y <= MAP_H, 'on the map');
  }
});

test('destinations never sit on top of each other: four of one kind are kept apart, on their own side of the line', () => {
  for (const line of [-99, 0, 99]) {
    for (const make of [defence, attack, rival, raid, border, bloom, open]) {
      const points = placeCards([0, 1, 2, 3].map(make), { ...COMPACT, line });
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(dist(points[i], points[j]) >= GAP - 1e-9, `${make.name} at ${line}: ${JSON.stringify(points)}`);
      const zone = points[0].zone;
      assert.ok(points.every((p) => p.zone === zone));
      if (zone === 'behind') assert.ok(points.every((p) => p.x < lineX(line)));
      if (['attack', 'rival', 'raid'].includes(zone)) assert.ok(points.every((p) => p.x > lineX(line)));
    }
    const mixed = placeCards([defence(0), attack(1), raid(2), open(3)], { ...COMPACT, line });
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(dist(mixed[i], mixed[j]) >= GAP - 1e-9);
  }
});

test('placement comes from the cards and the line alone, in card order, the same each time', () => {
  const cards = [defence(0), rival(1), open(2)];
  const view = { ...COMPACT, line: 20 };
  assert.deepEqual(placeCards(cards, view), placeCards(cards.map((c) => ({ ...c })), { ...view }));
  assert.deepEqual(placeCards(cards, view).map((p) => p.index), [0, 1, 2]);
  assert.notDeepEqual(placeCards(cards, view)[0], placeCards(cards, { ...view, line: -40 })[0], 'the line moves the defence');
  assert.deepEqual(spotOf(cards[1], view), { zone: 'rival', x: placeCards([cards[1]], view)[0].x, y: placeCards([cards[1]], view)[0].y });
});

test('the shift pending is drawn where the line would stand if banked now; none when it holds', () => {
  assert.equal(pendingLine(20, 14), 34);
  assert.equal(pendingLine(90, 30), 100, 'never past an end');
  assert.equal(pendingLine(20, 0), null);
  assert.equal(pendingLine(20, null), null);
});

test('the map\'s text summary: the front, the line from your side, the pending shift and the pilots on it', () => {
  const view = { name: 'Ostrel Narrows', near: 'compact', far: 'hegemony', aligned: true, line: 20, pending: 14, run: 4, campaign: 2, marks: [] };
  assert.equal(mapSummary(view), 'Front map of Ostrel Narrows, campaign 2, run 4. Your Compact ground is on the left, the Hegemony\'s on the right. The line stands at +20 of 100; this run has earned +14, which moves it when the run is banked.');
  assert.doesNotMatch(mapSummary({ ...view, assisted: true }), /assisted/i, 'no assisted runs (owner, 2026-12-08): a view saying so reads as any other');
  assert.match(mapSummary({ ...view, pending: 0 }), /The line stands at \+20 of 100; this run has not moved it yet\.$/);
  const marks = [{ kind: 'recovering', callsign: 'LARK', out: 2 }, { kind: 'rival', callsign: 'ANVIL', downed: true }, { kind: 'rival', callsign: 'KILN', downed: false }];
  assert.match(mapSummary({ ...view, marks }), / Rival pilots met: ANVIL \(downed\), KILN\. Recovering: LARK\.$/);
  const unaligned = { ...view, near: 'compact', aligned: false, pending: null };
  assert.match(mapSummary(unaligned), /You fly for neither side at war, so the campaign is paused\. The line stands at \+20 of 100 for the Compact\.$/);
  assert.match(mapSummary({ ...view, run: null, pending: null }), /campaign 2\. Your Compact/, 'the War tab: no run');
  assert.match(mapSummary({ ...view, line: 0, pending: null }), / The line stands at the middle\.$/);
  assert.match(mapSummary({ ...unaligned, line: 0 }), /The line stands at the middle for the Compact\.$/);
});

test('a destination\'s accessible name is its key, its tag as shown, the whole of its card and where it sits; its tag says what it is', () => {
  const view = { ...COMPACT, line: 0 };
  const d = defence(0);
  const label = destinationLabel(d, 5, 'behind', 0, view);
  assert.equal(label, `1 DEFENCE · BOSS: ${cardLines(d, 5).map((l) => l.text).join(' · ')} · behind your line`);
  assert.match(destinationLabel(rival(1), 5, 'rival', 1, view), /^2 HEGEMONY · BOSS: HEGEMONY SPACE · SOLO · .* · across the line$/);
  assert.match(destinationLabel(raid(1), 9, 'raid', 1, view), /^2 RAID: .*CAPITAL SHIP · .* · deep in the Hegemony's ground$/, 'what a voice-control user sees, said');
  assert.match(destinationLabel(open(2), 5, 'open', 2, view), /at the open flank$/);
  assert.match(destinationLabel(border(2), 9, 'border', 2, view), /at the Bloom's flank, across the line$/);
  assert.deepEqual([defence(0), attack(0), rival(0), raid(0), border(0), bloom(0), open(0)].map((c) => destinationTag(c, zoneOf(c, view), view)),
    ['DEFENCE · BOSS', 'ATTACK · BOSS', 'HEGEMONY · BOSS', 'RAID', 'BORDER · BOSS', 'BLOOM · BOSS', 'OPEN · BOSS']);
  assert.equal(destinationTag(card(0, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'escort' } }), 'rival', view), 'HEGEMONY · ESCORT', 'a kind it has not seen still says itself');
});

// The boss odds design, §5: a boss sector is marked on the map, so the choice reads without opening its card.
test('a boss card is marked on the map, a boss-less one not: BOSS in its tag and its name; never a raid, a battle or an objective', () => {
  const view = { ...COMPACT, line: 0 };
  assert.equal(destinationTag(rival(0), 'rival', view), 'HEGEMONY · BOSS');
  assert.equal(destinationTag(card(0, { kind: 'rival', sides: ['hegemony'] }, { boss: null }), 'rival', view), 'HEGEMONY');
  assert.match(destinationLabel(card(0, { kind: 'rival', sides: ['hegemony'] }, { boss: null }), 5, 'rival', 0, view), /^1 HEGEMONY: .*NO BOSS · ELITE-LED FINAL WAVE/);
  assert.equal(destinationTag(card(0, { kind: 'rival', sides: ['hegemony'] }, { capital: 'meridian' }), 'raid', view), 'RAID', 'a raid drew a boss that never comes');
  assert.equal(destinationTag(card(0, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'escort', wing: 0 } }), 'rival', view), 'HEGEMONY · ESCORT');
});

test("the objective sectors' tags read on the map: an escort, a defend and an intercept, each where its space sits, naming its kind", () => {
  const view = { ...COMPACT, line: 0 };
  const objective = (territory, kind) => card(0, territory, { mix: { kind, wing: 2 }, boss: null });
  const cards = [
    [objective({ kind: 'rival', sides: ['hegemony'] }, 'escort'), 'rival', 'HEGEMONY · ESCORT'],
    [objective({ kind: 'yours', sides: ['hegemony'] }, 'defend'), 'behind', 'YOUR SPACE · DEFEND'],
    [objective({ kind: 'rival', sides: ['hegemony'] }, 'intercept'), 'rival', 'HEGEMONY · INTERCEPT'],
    [objective({ kind: 'border', sides: ['hegemony', 'bloom'] }, 'intercept'), 'border', 'BORDER · INTERCEPT'],
    [objective({ kind: 'open', sides: ['rogue'] }, 'intercept'), 'open', 'OPEN · INTERCEPT'],
  ];
  for (const [c, zone, tag] of cards) {
    assert.equal(zoneOf(c, view), zone, tag);
    assert.equal(destinationTag(c, zone, view), tag);
    assert.ok(destinationLabel(c, 6, zone, 0, view).startsWith(`1 ${tag}: `), tag);
  }
});

test('a fleet battle sits on the line itself, where the fleets meet, tagged FLEET BATTLE, kept clear of the others; wherever the line stands', () => {
  const battle = (i) => card(i, { kind: 'rival', sides: ['hegemony'] }, { mix: { kind: 'battle', wing: 0 }, battle: { rival: 'hegemony' } });
  for (const line of [-99, -40, 0, 40, 99]) {
    const view = { ...COMPACT, line };
    const [b] = placeCards([battle(0)], view);
    assert.equal(b.zone, 'battle');
    assert.equal(b.x, lineX(line), `on the line at ${line}`);
    assert.ok(b.y > FLANK && b.y < MAP_H - FLANK, 'in the middle band');
    const points = placeCards([battle(0), attack(1), defence(2), rival(3)], view);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) assert.ok(dist(points[i], points[j]) >= GAP - 1e-9, `${line}: ${JSON.stringify(points)}`);
  }
  const view = { ...COMPACT, line: 0 };
  assert.equal(destinationTag(battle(0), 'battle', view), 'FLEET BATTLE');
  assert.match(destinationLabel(battle(0), 8, 'battle', 0, view), /^1 FLEET BATTLE: FLEET BATTLE · AGAINST HEGEMONY · .* · on the line, where the fleets meet$/);
});

test('the route\'s keys: 1 to 4 on the digit row and the numpad, each the card at that place', () => {
  assert.deepEqual(['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Numpad1', 'Numpad4'].map(routeKey), [0, 1, 2, 3, 0, 3]);
  assert.deepEqual(['Digit5', 'Digit0', 'KeyA', 'Space'].map(routeKey), [-1, -1, -1, -1]);
});

test('a rival pilot is marked where you last met them: the sector they were logged in, kept across warps', () => {
  const here = { x: 70, y: 30 }, later = { x: 20, y: 30 };
  let seen = sightingsAfter({}, {}, { a: {} }, here);
  assert.deepEqual(seen, { a: here });
  seen = sightingsAfter(seen, { a: {} }, { b: {} }, later);
  assert.deepEqual(seen, { a: here, b: later }, 'met before: kept where they were');
  seen = sightingsAfter(seen, { a: {}, b: {}, c: {} }, { a: {} }, { x: 5, y: 5 });
  assert.deepEqual(seen, { a: { x: 5, y: 5 }, b: later, c: { x: 5, y: 5 } }, 'met again here, or met in a leg of this sector: here');
});

test('the pilots\' marks: your side\'s recovering pilots at home, the rivals you met where you met them, downed ones said so', () => {
  const p = (id, callsign, out = 0) => ({ id, callsign, out });
  const campaign = { sides: ['compact', 'hegemony'], rosters: { compact: [p('c1', 'LARK', 2), p('c2', 'KITE'), p('c3', 'HALO', 1)], hegemony: [p('h1', 'ANVIL'), p('h2', 'KILN')] } };
  const cast = [{ id: 'h1', callsign: 'ANVIL', rival: true }, { id: 'h2', callsign: 'KILN', rival: false }];
  const marks = pilotMarks({ campaign, near: 'compact', aligned: true, cast, sightings: { h1: { x: 70, y: 30 } }, met: { h1: { downed: { how: 'burned', by: 'you' } } } });
  assert.deepEqual(marks.map((m) => [m.kind, m.callsign]), [['recovering', 'LARK'], ['recovering', 'HALO'], ['rival', 'ANVIL']]);
  for (const m of marks.filter((x) => x.kind === 'recovering')) assert.ok(m.x < HOME && m.y > FLANK && m.y < MAP_H - FLANK, 'at home');
  const anvil = marks.at(-1);
  assert.equal(anvil.downed, true);
  assert.equal(anvil.rival, true);
  assert.ok(Math.abs(anvil.x - 70) < GAP && Math.abs(anvil.y - 30) < GAP, 'by where they were met');
  assert.deepEqual(pilotMarks({ campaign, near: 'compact', aligned: false, cast: [], sightings: {}, met: {} }), [], 'unaligned: none of yours');
});

test('a rival\'s mark stays on the map wherever they were met: near the rival\'s edge its label turns to the left, at the top it stacks down', () => {
  const p = (id, callsign) => ({ id, callsign, out: 0 });
  const campaign = { sides: ['compact', 'hegemony'], rosters: { compact: [], hegemony: [p('a', 'ANVIL'), p('b', 'KILN'), p('c', 'VISE')] } };
  for (const at of [{ x: 98, y: 30 }, { x: 96, y: 30 }, { x: 50, y: 6 }, { x: 2, y: 54 }]) {
    const marks = pilotMarks({ campaign, near: 'compact', aligned: true, sightings: { a: at, b: at, c: at } });
    for (const m of marks) {
      assert.ok(m.x >= 1 && m.x <= MAP_W - 1 && m.y >= 2 && m.y <= MAP_H - 1, `${JSON.stringify(at)}: ${JSON.stringify(m)}`);
      if (m.x > MAP_W - 20) assert.equal(m.flip, true, 'its label to the left, on the map');
    }
    for (let i = 0; i < marks.length; i++) for (let j = i + 1; j < marks.length; j++) assert.notEqual(marks[i].y, marks[j].y, 'stacked apart');
  }
});

test('the warp screen\'s view folds what the run met as the bank does: a downing logged in an earlier sector stands', () => {
  const progress = atWar(0);
  const hegemony = progress.war.campaign.rosters.hegemony[0];
  const run = { ...createRun(1, [], 'wayfarer', 'compact', {}, 0), sector: 5, war: { line: 0, ...NO_TALLY, pilots: [{ id: hegemony.id, callsign: hegemony.callsign, rival: false }], met: { [hegemony.id]: { downed: { how: 'burned', by: 'you' }, killedYou: false, kills: 0 } } } };
  const s = { ...sim(true), pilotLog: { [hegemony.id]: { downed: null, killedYou: false, kills: 1 } } };
  const v = routeMapView(progress, run, s, { [hegemony.id]: { x: 70, y: 30 } });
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
  const v = routeMapView(progress, run, sim(true), {});
  const banked = warReport(run, sim(true), progress);
  assert.equal(v.line, 20);
  assert.equal(v.pending, banked.to - banked.from);
  assert.deepEqual([v.near, v.far, v.aligned, v.name, v.run], ['hegemony', 'compact', true, 'Ostrel Narrows', 4]);
  assert.match(v.caption, /^WAR · OSTREL NARROWS · LINE \+20 OF 100 · RUN 4 · /);
  const none = routeMapView({ ...progress, side: null }, { ...run, side: null, war: { ...run.war, line: null } }, sim(true), {});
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
});

test('the summary\'s maps: the line moving from where it stood to where it stands; a war\'s end and the next front', () => {
  const line = { name: 'Ostrel Narrows', side: 'hegemony', from: 10, to: 18, runs: 4, weight: 1, reasons: [], resolved: null };
  const [m] = summaryMaps(line);
  assert.deepEqual([m.name, m.near, m.far, m.from, m.line, m.ending], ['Ostrel Narrows', 'hegemony', 'compact', 10, 18, null]);
  const won = summaryMaps({ ...line, to: 100, resolved: { won: true, runs: 4, path: [10, 100], next: 'Varga Shoals' } });
  assert.equal(won.length, 2);
  assert.deepEqual([won[0].line, won[0].ending], [100, 'WAR WON']);
  assert.deepEqual([won[1].name, won[1].line, won[1].from, won[1].ending], ['Varga Shoals', 0, null, 'NEXT FRONT']);
  assert.equal(summaryMaps({ ...line, to: -100, resolved: { won: false, runs: 9, path: [], next: 'X' } })[0].ending, 'WAR LOST');
  assert.deepEqual(summaryMaps(null), []);
});
