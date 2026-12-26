// Switching sides in a campaign (the war design, §5): the war goes on and you fly for the other side of the same
// front. The line counts from the other end, your new side's roster and its own pick are your cast, and the pilots who
// flew with you remember you as rivals. Flying for a side not at war (or none) pauses the campaign where it stands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bankWar, castFor, lineFor, newWar } from '../src/sim/campaign.js';
import { hasHistory, mergePilot, mergeRoster, settlePilots } from '../src/sim/pilots.js';
import { squadronFor } from '../src/sim/squadron.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { NO_PERKS } from '../src/sim/ranks.js';
import { createRng } from '../src/core/rng.js';
import { startingProgress } from '../src/sim/progress.js';
import { hangarSections } from '../src/ui/hangar.js';
import { dossier, rosterTiles } from '../src/ui/pilotsmodel.js';
import { mapSummary, warTabView } from '../src/ui/frontmapmodel.js';

const NO_TALLY = Object.freeze({ rivalCleared: 0, borderCleared: 0, frontLost: 0 });
const mateOf = (p) => ({ id: p.id, given: p.given, family: p.family, callsign: p.callsign });
/** A run flown for `side` from `line`, launched with `mates` (pilots), banked at sector 6. */
const runFor = (side, mates = [], seed = 3, line = 0) => ({ side, sector: 6, seed, war: { line, squadron: mates.map(mateOf) } });

/** Settle a Compact run launched with `squadron` (ids) and `met`, from seed `seed`. */
function settle(c, { squadron, met = {}, seed = 1 }) {
  return settlePilots(c.rosters, {
    side: 'compact', rival: 'hegemony', met, squadron, rng: createRng(seed), seed: c.seed, made: c.made, taken: [], perks: NO_PERKS,
  });
}

test("a mate's record counts the runs they launched with you, a sector flown or not; no one else's does", () => {
  const c = newWar(9).campaign;
  const [mate, idle, home] = c.rosters.compact;
  const out = settle(c, { squadron: [mate.id, idle.id], met: { [mate.id]: { downed: null, killedYou: false, kills: 1 } } });
  const by = (id) => [...out.rosters.compact, ...out.rosters.hegemony].find((p) => p.id === id);
  assert.equal(by(mate.id).record.you.wing, 1);
  assert.equal(by(idle.id).record.you.wing, 1, 'launched with you, no squadron sector came');
  assert.ok(by(home.id), 'seed 1 spares them the reckoning');
  assert.equal(by(home.id).record.you.wing, 0, 'one at home did not fly with you');
  for (const p of out.rosters.hegemony) assert.equal(p.record.you.wing, 0, 'a rival never flies on your wing');
  const resting = { ...c, rosters: { ...c.rosters, compact: c.rosters.compact.map((p) => (p.id === mate.id ? { ...p, out: 2 } : p)) } };
  assert.equal(settle(resting, { squadron: [mate.id] }).rosters.compact.find((p) => p.id === mate.id).record.you.wing, 0, 'one recovering did not launch');
});

test('a history with you: they downed you, you downed them, or they flew on your wing', () => {
  const p = newWar(9).campaign.rosters.hegemony[0];
  const withYou = (you) => ({ ...p, record: { ...p.record, you: { kills: 0, downed: 0, wing: 0, ...you } } });
  assert.equal(hasHistory(withYou({})), false);
  assert.equal(hasHistory(withYou({ kills: 1 })), true);
  assert.equal(hasHistory(withYou({ downed: 1 })), true);
  assert.equal(hasHistory(withYou({ wing: 1 })), true);
});

test("a save from before switching: its pilots' records gain the runs on your wing at 0, and junk is repaired", () => {
  const p = newWar(9).campaign.rosters.compact[0];
  const old = { ...structuredClone(p), record: { runs: 4, kills: 2, downed: 1, you: { kills: 1, downed: 0 } } };
  assert.deepEqual(mergePilot(old, 'compact').record, { runs: 4, kills: 2, downed: 1, you: { kills: 1, downed: 0, wing: 0 } });
  assert.equal(mergePilot({ ...old, record: { ...old.record, you: { kills: 1, downed: 0, wing: -3 } } }, 'compact').record.you.wing, 0);
  assert.equal(mergePilot({ ...old, record: { ...old.record, you: { kills: 1, downed: 0, wing: 2.7 } } }, 'compact').record.you.wing, 2);
  const roster = newWar(9).campaign.rosters.compact.map((q) => ({ ...structuredClone(q), record: { runs: 0, kills: 0, downed: 0, you: { kills: 0, downed: 0 } } }));
  const merged = mergeRoster(roster, 'compact', { seed: 1, made: 16, taken: [] }).pilots;
  assert.deepEqual(merged.map((q) => q.id), roster.map((q) => q.id), 'an old roster is kept whole');
  for (const q of merged) assert.equal(q.record.you.wing, 0);
});

test('switching sides: the line counts from the other end, the new side\'s pick flies, and your old squadron are rivals who come for you', () => {
  let war = newWar(9);
  const c0 = war.campaign;
  const mates = c0.squadron.compact.map((id) => c0.rosters.compact.find((p) => p.id === id));
  for (let n = 0; n < 2; n++) war = bankWar(war, runFor('compact', mates, 10 + n), { ...NO_TALLY, rivalCleared: 2 }, {}).war;
  const c = war.campaign;
  assert.ok(c.line > 0, 'the Compact pushed');
  // Switch: the same campaign, read from the Hegemony's end.
  assert.equal(lineFor(c, 'hegemony'), -c.line);
  assert.equal(c0.squadron.hegemony.length, 2);
  assert.deepEqual(squadronFor(c, 'hegemony', NO_PERKS).map((m) => m.id), c0.squadron.hegemony, "the Hegemony's own pick, as it opened (none of them met, so none recovering)");
  const flewWithYou = c.rosters.compact.filter((p) => p.record.you.wing > 0).map((p) => p.id);
  assert.ok(flewWithYou.length > 0);
  const cast = castFor(c, 'hegemony');
  for (const p of cast) assert.equal(p.rival, flewWithYou.includes(p.id), `${p.callsign} is a rival of yours only if they flew with you`);
  assert.deepEqual(castFor(c, 'compact').filter((p) => p.rival), [], 'the Hegemony\'s pilots have no history with you yet');
  const run = createRun(4, [], 'wayfarer', 'hegemony', {}, lineFor(c, 'hegemony'), cast, squadronFor(c, 'hegemony', NO_PERKS));
  assert.deepEqual([...sectorOptions(run).sector.pilots.due].sort(), cast.filter((p) => p.rival).map((p) => p.id).sort(), 'each comes for you once a run, as a rival does');
  assert.ok(sectorOptions(run).sector.pilots.due.length > 0);
  // The run flown for the Hegemony pushes the stored line down, and your old side's pick is kept for your return.
  const after = bankWar(war, runFor('hegemony', [], 30, lineFor(c, 'hegemony')), { ...NO_TALLY, rivalCleared: 3 }, {}).war.campaign;
  assert.ok(after.line < c.line);
  assert.equal(after.runs, c.runs + 1);
  assert.ok(c.squadron.compact.length > 0);
  assert.deepEqual(after.squadron.compact, c.squadron.compact, 'the Compact pick waits for you');
});

test('flying on your wing alone does not make a pilot one of the notable dead: fighting you does', () => {
  const c = newWar(9).campaign;
  const p = c.rosters.compact.find((q) => q.xp < 12);
  const flown = { ...c, rosters: { ...c.rosters, compact: c.rosters.compact.map((q) => (q.id === p.id ? { ...q, record: { ...q.record, you: { kills: 0, downed: 0, wing: 3 } } } : q)) } };
  let seen = false;
  for (let seed = 1; seed < 200 && !seen; seed++) {
    const out = settlePilots(flown.rosters, {
      side: 'hegemony', rival: 'compact', met: { [p.id]: { downed: { how: 'brokeUp', by: 'other' }, killedYou: false, kills: 0 } }, squadron: [],
      rng: createRng(seed), seed: c.seed, made: c.made, taken: [], perks: NO_PERKS,
    });
    const dead = out.dead.find((d) => d.callsign === p.callsign);
    if (dead) {
      assert.equal(dead.notable, false);
      seen = true;
    }
  }
  assert.ok(seen);
});

test('a side not at war pauses the campaign where it stands: nothing settles, and the next run for one of its sides takes it up there', () => {
  const war = newWar(9);
  const resting = war.campaign.rosters.compact[3];
  const w = { ...war, campaign: { ...war.campaign, line: 30, runs: 4, rosters: { ...war.campaign.rosters, compact: war.campaign.rosters.compact.map((p) => (p.id === resting.id ? { ...p, out: 2 } : p)) } } };
  for (const side of ['bloom', null]) {
    const r = bankWar(w, runFor(side), { ...NO_TALLY, rivalCleared: 5 }, {});
    assert.equal(r.war, w, `${side}: the war is untouched`);
    assert.equal(r.line, null);
  }
  const back = bankWar(w, runFor('compact', [], 3, 30), NO_TALLY, {}).war.campaign;
  assert.equal(back.runs, 5);
  assert.equal(back.rosters.compact.find((p) => p.id === resting.id).out, 1, 'recovery counts on from where it paused');
});

// ---- On the page ----

/** Progress flying for `side` at `line` (the Compact's view), its Compact pilots `wing` runs on your wing by index. */
function atWar(side, line, wing = {}) {
  const p = startingProgress(3);
  const c = p.war.campaign;
  const compact = c.rosters.compact.map((q, i) => (wing[i] ? { ...q, record: { ...q.record, you: { ...q.record.you, wing: wing[i] } } } : q));
  return { ...p, side, war: { ...p.war, campaign: { ...c, line, runs: 3, rosters: { ...c.rosters, compact } } } };
}

test("the side card says what a switch does to the war: its end of the line, and who of yours would fly against you", () => {
  const p = atWar('compact', 20, { 0: 2, 2: 1 });
  const [mine, other] = hangarSections(p)[0].cards;
  const [a, , b] = p.war.campaign.rosters.compact;
  assert.equal(mine.war, null, 'your own side\'s card says nothing of it');
  assert.equal(other.war, `Switching keeps the war: you fight it from the Hegemony's end, where the line stands at −20 of 100. ${a.callsign} and ${b.callsign} know you: they will come for you.`);
  assert.equal(hangarSections(atWar('compact', 0))[0].cards[1].war, "Switching keeps the war: you fight it from the Hegemony's end, where the line stands at the middle.");
  const three = hangarSections(atWar('compact', 0, { 0: 1, 1: 1, 2: 1 }))[0].cards[1].war;
  assert.match(three, /middle\. [A-Z]+, [A-Z]+ and [A-Z]+ know you: they will come for you\.$/);
  const fought = atWar('compact', 0);
  fought.war.campaign.rosters.compact[4].record.you.downed = 1; // shot down when you flew for the Hegemony
  assert.match(hangarSections(fought)[0].cards[1].war, new RegExp(`middle\\. ${fought.war.campaign.rosters.compact[4].callsign} knows you: they will come for you\\.$`), 'a history of any kind, as castFor counts it');
  assert.equal(hangarSections(atWar('hegemony', 20))[0].cards[0].war, "Switching keeps the war: you fight it from the Compact's end, where the line stands at +20 of 100.");
});

test("the Bloom's card says the war waits while you fly for it; flying for the Bloom, a navy's card says where you would take it up", () => {
  const navy = atWar('compact', 20);
  assert.equal(hangarSections(navy)[0].cards[2].war, 'The Bloom fights in no navy\'s war: while you fly for it the campaign waits, its line at +20 of 100 for the Compact.');
  const bloom = { ...navy, side: 'bloom' };
  const [compact, hegemony, own] = hangarSections(bloom)[0].cards;
  assert.equal(own.war, null, 'your own side\'s card says nothing of it');
  assert.equal(compact.war, "Flying for the Compact takes the war up from its end, where the line stands at +20 of 100.");
  assert.equal(hegemony.war, "Flying for the Hegemony takes the war up from its end, where the line stands at −20 of 100.");
});

test('after a switch, your old squadron are starred rivals on the War tab, and their dossiers remember flying with you', () => {
  const p = atWar('hegemony', 20, { 0: 3 });
  const mate = p.war.campaign.rosters.compact[0];
  const rivals = rosterTiles(p)[1];
  assert.equal(rivals.side, 'compact');
  assert.deepEqual([rivals.tiles[0].rival, rivals.tiles[0].note], [true, '★']);
  assert.match(rivals.tiles[0].spoken, /, a rival of yours$/);
  const lines = Object.fromEntries(dossier(p, `pilot:${mate.id}`).lines);
  assert.equal(lines['With you'], 'Flew 3 runs with you');
  const both = atWar('hegemony', 20, { 0: 1 });
  both.war.campaign.rosters.compact[0].record.you.downed = 2;
  assert.equal(Object.fromEntries(dossier(both, `pilot:${mate.id}`).lines)['With you'], 'Flew 1 run with you · you shot them down 2 times');
});

test('flying for no side at war, the War tab and the map say the campaign is paused', () => {
  const p = atWar(null, -20);
  assert.equal(warTabView(p).standing, 'Campaign 1 · 3 runs · line −20 of 100 for the Compact · paused');
  assert.match(mapSummary({ ...warTabView(p), marks: [] }), /You fly for neither side at war, so the campaign is paused\. The Compact's ground is on the left, the Hegemony's on the right\. The line stands at −20 of 100 for the Compact\./);
});
