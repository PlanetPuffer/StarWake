// Named pilots on the page (the war design, §2): a nameplate on warp-in, a marker that follows them, their name when
// they fall and when they down you, the summary's pilot news, a Pilots page of dossiers in the Encounters tab, and
// both sides' rosters on the hangar's War tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kitLine, pilotMarks } from '../src/ui/hud.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { mergeSummary } from '../src/sim/run.js';
import { dossier, pilotTiles, rosterTiles, traitWords } from '../src/ui/pilotsmodel.js';
import { startingProgress } from '../src/sim/progress.js';
import { HABITS, fullName } from '../src/sim/pilots.js';
import { cardSaid, newsSaid } from './messagekit.js';
import { messageFor } from '../src/ui/messages.js';

const progress = { ...startingProgress(3), side: 'compact' };
const theirs = progress.war.campaign.rosters.hegemony, mine = progress.war.campaign.rosters.compact;

test('the nameplate as a pilot warps in, a rival said so; their fall; your downing by name', () => {
  const ev = { type: 'pilotArrive', ship: 'gunship', tier: 'veteran', name: 'Aldrek Ashgrave', callsign: 'ANVIL', rival: false };
  assert.equal(newsSaid({ ...ev, rival: false }), 'ANVIL ARRIVES · VETERAN');
  const hail = messageFor({ ...ev, rival: true, side: 'hegemony' }, { player: { side: 'compact' } }).centre;
  assert.deepEqual([hail.over, hail.head, hail.under], ['RIVAL · VETERAN', 'ANVIL ★', 'GUNSHIP'], 'a rival hails from the centre, their ship in place of the sentence');
  assert.equal(newsSaid({ type: 'pilotDown', callsign: 'ANVIL', name: 'Aldrek Ashgrave', how: 'brokeUp', by: 'you' }), 'ANVIL DOWN · ALDREK ASHGRAVE · BROKE UP');
  assert.equal(newsSaid({ type: 'pilotDown', callsign: 'ANVIL', name: 'Aldrek Ashgrave', how: 'burned', by: 'other' }), 'ANVIL DOWN · ALDREK ASHGRAVE · BURNING');
  assert.equal(cardSaid({ type: 'playerDestroyed', by: 'ANVIL' }), 'SHIP DESTROYED / by Anvil');
  assert.equal(cardSaid({ type: 'playerDestroyed', by: null }), 'SHIP DESTROYED');
});

test("a pilot's kit line names their tier and callsign in an elite's place", () => {
  const ship = { kit: { primary: { id: 'pulse' }, secondaries: [], module: null, shield: null }, pilot: { tier: 'regular', callsign: 'ANVIL' } };
  assert.equal(kitLine(ship), 'REGULAR ANVIL · PULSE BLASTERS');
  assert.equal(kitLine({ ...ship, pilot: undefined }), 'ELITE · PULSE BLASTERS');
});

test('the markers follow the live pilots flying, at most a whole flight, each by callsign, a rival said so', () => {
  const e = (id, alive, pilot) => ({ id, alive, pilot });
  const sim = { enemies: [e(1, true, { callsign: 'ANVIL', rival: true }), e(2, true, null), e(3, false, { callsign: 'KILN', rival: false }), e(4, true, { callsign: 'VISE', rival: false })] };
  assert.deepEqual(pilotMarks(sim).map((m) => [m.ship.id, m.label]), [[1, 'ANVIL ★'], [4, 'VISE']]);
  sim.enemies[3].order = { on: 'WREN' };
  assert.deepEqual(pilotMarks(sim).map((m) => m.label), ['ANVIL ★', 'VISE · ON WREN'], 'one picking on your mate says so');
});

test("the summary says what the war's pilots did, and why the line moved for them", () => {
  const war = {
    name: 'Ostrel Narrows', side: 'compact', from: 0, to: 4, runs: 2, weight: 1, resolved: null,
    reasons: [{ key: 'ourPilots', count: 7, move: 21 }, { key: 'theirPilots', count: 8, move: -24 }],
    pilots: [
      { id: 'a', side: 'hegemony', name: 'Aldrek Ashgrave', callsign: 'ANVIL', what: 'killed' },
      { id: 'b', side: 'hegemony', name: 'Borek Brask', callsign: 'KILN', what: 'downed', out: 2 },
      { id: 'c', side: 'compact', name: 'Lisette Lucerne', callsign: 'LARK', what: 'promoted', tier: 'veteran' },
      { id: 'd', side: 'compact', name: 'Neve Novaline', callsign: 'HALO', what: 'joined', tier: 'rookie' },
    ],
  };
  const rows = (title, w = war) => summaryModel({ ...mergeSummary({}), war: w }).details.find((d) => d.title === title)?.rows;
  assert.deepEqual(rows('The front · Ostrel Narrows').slice(0, 2), [['7 pilots of yours', '+21'], ['8 rival pilots', '−24']]);
  assert.deepEqual(rows('Pilots').map((r) => r.join(' ')), [
    'LARK (Lisette Lucerne) is now a veteran', 'HALO (Neve Novaline) joined your side, a rookie',
    'ANVIL (Aldrek Ashgrave) of the Hegemony was killed', 'KILN (Borek Brask) of the Hegemony was shot down, out 2 runs',
  ]);
  assert.equal(rows('Pilots', { ...war, pilots: [] }), undefined);
});

test("traits in words: each of four steps", () => {
  assert.deepEqual(['accuracy', 'aggression', 'nerve', 'reflexes'].map((t) => traitWords(t, 0.2)), ['Wild aim', 'Cautious', 'Skittish', 'Slow to react']);
  assert.deepEqual(['accuracy', 'aggression', 'nerve', 'reflexes'].map((t) => traitWords(t, 0.95)), ['Deadly aim', 'Relentless', 'Iron nerve', 'Lightning reflexes']);
});

test("a side's Pilots page: the rival's roster as tiles, a dossier for each; none for your own side, nor when you fly for no side", () => {
  const page = pilotTiles(progress, 'hegemony');
  assert.equal(page.note, null);
  assert.deepEqual(page.tiles, rosterTiles(progress).find((r) => r.side === 'hegemony').tiles, "the War tab's tiles: its rival star and OUT notes too");
  assert.equal(page.tiles.length, theirs.length);
  assert.deepEqual(page.tiles.map((t) => t.label), theirs.map((p) => p.callsign));
  assert.ok(page.tiles.every((t) => t.id.startsWith('pilot:')));
  const own = pilotTiles(progress, 'compact');
  assert.deepEqual([own.tiles, own.note], [[], "Your own side's pilots are on the War tab."]);
  for (const side of ['compact', 'hegemony']) {
    const none = pilotTiles({ ...progress, side: null }, side);
    assert.deepEqual([none.tiles, none.note], [[], 'Fly for a side at war to meet its rival\'s pilots.'], side);
  }
  const p = theirs[0], d = dossier(progress, `pilot:${p.id}`);
  assert.equal(d.name, `${p.callsign} · ${fullName(p)}`);
  const lines = Object.fromEntries(d.lines);
  assert.match(lines.Flies, /^(Rookie|Regular|Veteran) · (Wayfarer|Interceptor|Gunship|Tendership|Nightjar|Mattock)/); // their player ship (the rival flights design, §4)
  assert.ok(lines.Kit.length > 0);
  assert.equal(lines.Habit, HABITS[p.habit].words);
  assert.match(lines.Record, /^\d+ runs? · \d+ kills? · shot down \d+ times?$/);
  assert.equal(lines['With you'], 'No history with you yet');
  assert.equal(dossier(progress, 'pilot:nobody'), null);
});

test("the War tab's rosters: both sides', yours first, a tile a pilot with its dossier; recovering and rivals marked", () => {
  const [ours, rivals] = rosterTiles(progress);
  assert.deepEqual([ours.side, ours.title, rivals.side, rivals.title], ['compact', 'Your pilots · Meridian Compact', 'hegemony', 'Rival pilots · Corvane Hegemony']);
  assert.deepEqual(ours.tiles.map((t) => t.label), mine.map((p) => p.callsign));
  assert.deepEqual(rivals.tiles.map((t) => t.id), theirs.map((p) => `pilot:${p.id}`));
  assert.match(ours.tiles[0].spoken, new RegExp(`^${mine[0].callsign}, ${fullName(mine[0])}, (Rookie|Regular|Veteran) `));
  for (const t of [...ours.tiles, ...rivals.tiles]) assert.notEqual(dossier(progress, t.id), null, 'each has a dossier');
  const out = { ...progress, war: { ...progress.war, campaign: { ...progress.war.campaign, rosters: { ...progress.war.campaign.rosters, compact: mine.map((x, i) => (i === 0 ? { ...x, out: 2 } : x)) } } } };
  const tile = rosterTiles(out)[0].tiles[0];
  assert.equal(tile.note, 'OUT 2');
  assert.match(tile.spoken, /, recovering, 2 runs$/);
  const known = { ...progress, war: { ...progress.war, campaign: { ...progress.war.campaign, rosters: { ...progress.war.campaign.rosters, hegemony: theirs.map((x, i) => (i === 0 ? { ...x, record: { ...x.record, you: { kills: 1, downed: 0, wing: 0 } } } : x)) } } } };
  assert.equal(rosterTiles(known)[1].tiles[0].rival, true);
  assert.equal(rosterTiles(known)[1].tiles[0].note, '★');
  const unaligned = rosterTiles({ ...progress, side: null });
  assert.deepEqual(unaligned.map((s) => s.title), ['Meridian Compact', 'Corvane Hegemony'], 'unaligned: neither is yours');
});

test("a Bloom pilot fights both navies, so both Pilots pages show their rosters", () => {
  const bloom = { ...progress, side: 'bloom' };
  for (const side of ['compact', 'hegemony']) {
    const page = pilotTiles(bloom, side);
    assert.equal(page.note, null, side);
    assert.deepEqual(page.tiles, rosterTiles(bloom).find((r) => r.side === side).tiles, side);
    assert.equal(page.tiles.length, progress.war.campaign.rosters[side].length, side);
  }
});

test("a dossier: what a pilot remembers, once they remember anything; where a pilot of yours is from", () => {
  const at = (p) => dossier(progress, `pilot:${p.id}`).lines;
  const [mate] = mine, [rival] = theirs;
  assert.ok(!at(mate).some(([k]) => k === 'Remembers'), 'nothing yet');
  assert.match(Object.fromEntries(at(mate)).From, /^(Raised|From|Writes) /);
  assert.ok(!at(rival).some(([k]) => k === 'From'), "a rival's past is not yours to read");
  const war = { ...progress.war, flown: 1, campaign: { ...progress.war.campaign, rosters: { ...progress.war.campaign.rosters, hegemony: [{ ...rival, deeds: [{ what: 'fell', who: 'you', at: 1, front: progress.war.campaign.front.name, sector: 8 }] }, ...theirs.slice(1)] } } };
  const remembers = Object.fromEntries(dossier({ ...progress, war }, `pilot:${rival.id}`).lines).Remembers;
  assert.deepEqual(remembers, [`Shot down by you at the ${war.campaign.front.name}, sector 8, last time out`]);
});
