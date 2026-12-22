// The objective sectors' frame (the objective sectors design, "Common rules"): the card, its share of the sector mix,
// what is at stake, won and lost, the deduction, the war's count and the standing. Escort is the first kind; its sim
// is tests/escort.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from '../src/core/rng.js';
import {
  DEDUCTION, OBJECTIVES, OBJECTIVE_FROM, isObjective, objectiveBonus, objectiveCard, objectiveSizing, settleObjective,
} from '../src/sim/objectives.js';
import { MAX_FIELD_ROOM, MIX_FROM, OBJECTIVE_BASE, ORDINARY_REACH, PAIR_BASE, SECTOR_MIX, SOLO, SQUADRON_BASE, SQUADRON_STEP, SPECIAL_KINDS, drawMix, fieldRoom, mixOdds, waveScale, wingOf } from '../src/sim/sectormix.js';
import { bossPay } from '../src/sim/bosspay.js';
import { NO_TALLY, tallySector } from '../src/sim/campaign.js';
import { advanceRun, createRun, endRun, routeCards } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { drawTerritory, fillTerritory } from '../src/sim/territory.js';

const ESCORT = Object.freeze({ kind: 'escort', wing: 0 });
const RIVAL = fillTerritory('rival1', 'compact', 'hegemony');
const OPEN = fillTerritory('open', 'compact', 'hegemony');

test('escort claims its part of the special share by the seam the sector mix left: one entry, its run share, its wing odds and its wing', () => {
  assert.deepEqual(SPECIAL_KINDS[0], ['escort', OBJECTIVES.escort.share, OBJECTIVES.escort.wingOdds, OBJECTIVES.escort.wing]);
  assert.equal(OBJECTIVES.escort.wing, 2, 'at most two wingmen: allies never win it for you');
  assert.equal(OBJECTIVES.escort.share, 0.06);
  assert.ok(SPECIAL_KINDS.reduce((n, [, share]) => n + share, 0) <= SECTOR_MIX.special);
  assert.ok(Math.abs(OBJECTIVES.escort.wingOdds - SECTOR_MIX.squadron / (SECTOR_MIX.solo + SECTOR_MIX.squadron)) < 1e-9, 'a wing as often as a plain sector brings one');
  assert.equal(OBJECTIVE_FROM, MIX_FROM);
});

test("an escort's mix is drawn in the squadron's place's wake, alone or with a wing of two, and always three draws", () => {
  const all = Array.from({ length: 6000 }, (_, seed) => drawMix(createRng(seed), 'compact', 7, 0));
  const escorts = all.filter((m) => m.kind === 'escort');
  assert.ok(Math.abs(escorts.length / all.length - mixOdds(0).special[0][1]) < 0.01, `escort odds ${escorts.length / all.length}`);
  const winged = escorts.filter((m) => m.wing > 0);
  assert.ok(Math.abs(winged.length / escorts.length - OBJECTIVES.escort.wingOdds) < 0.05, `winged ${winged.length / escorts.length}`);
  assert.ok(escorts.every((m) => m.wing === 0 || m.wing === OBJECTIVES.escort.wing), 'solo or a squadron of two, whatever a squadron sector draws');
  for (let seed = 0; seed < 40; seed++) {
    const rng = createRng(seed), ref = createRng(seed);
    drawMix(rng, 'hegemony', 9, 0);
    for (let i = 0; i < 3; i++) ref.next();
    assert.equal(rng.next(), ref.next());
  }
});

test("a sector's wing is its squadron's or its escort's: the waves' size reads it; an escort's field room is its space's, and one more with a wing", () => {
  assert.equal(wingOf(SOLO), 0);
  assert.equal(wingOf(null), 0);
  assert.equal(wingOf({ kind: 'squadron', role: 'attack', wing: 3 }), 3);
  assert.equal(wingOf({ kind: 'escort', wing: 4 }), 4);
  const scale = (kind) => waveScale({ kind, role: 'attack', wing: 3 });
  assert.ok(Math.abs(scale('escort') - scale('squadron') - (OBJECTIVE_BASE - SQUADRON_BASE)) < 1e-9, "by their own bases: a squadron's wing waits for you, so its waves are smaller");
  assert.ok(Math.abs(waveScale({ kind: 'squadron', role: 'attack', wing: 2 }) - (1 + PAIR_BASE + SQUADRON_STEP * 2)) < 1e-9, 'a pair hunts whole, so its waves shrink less');
  assert.equal(OBJECTIVE_BASE, 0.08, "the objective sectors' own, as the bands were set with it");
  assert.ok(SQUADRON_BASE < PAIR_BASE && PAIR_BASE < OBJECTIVE_BASE, 'the more of a wing hunts, the bigger its waves');
  assert.equal(waveScale(ESCORT), 1);
  const { rival, open } = OBJECTIVES.escort.sizing;
  assert.equal(fieldRoom(RIVAL, ESCORT), rival.field, "an escort's field has its space's room");
  assert.equal(fieldRoom(OPEN, ESCORT), open.field);
  const { wingField } = OBJECTIVES.escort;
  assert.equal(wingField, 1);
  assert.equal(fieldRoom(RIVAL, { kind: 'escort', wing: 2 }), rival.field + wingField, 'its wing takes one place, whatever its count');
  assert.equal(fieldRoom(OPEN, { kind: 'escort', wing: 2 }), open.field + wingField);
  assert.deepEqual(objectiveSizing(ESCORT, RIVAL), rival);
  assert.deepEqual(objectiveSizing({ kind: 'escort', wing: 2 }, RIVAL), { weight: rival.weight, field: rival.field + wingField });
  for (const z of Object.values(OBJECTIVES.escort.sizing)) assert.equal(z.wingWeight, undefined, 'its wing guards the convoy: its attacks as a squadron of two would bring');
  assert.deepEqual(objectiveSizing(ESCORT, OPEN), open);
  assert.equal(objectiveSizing(SOLO, RIVAL), null);
  assert.ok(MAX_FIELD_ROOM >= Math.max(rival.field, open.field) + wingField);
});

test('an escort card: from sector 3, in rival space or open space only, never on a planet, never after an objective sector', () => {
  const ok = (over) => objectiveCard(ESCORT, { k: 5, planet: false, territory: RIVAL, after: SOLO, ...over });
  assert.equal(ok({}), true);
  assert.equal(ok({ territory: OPEN }), true);
  assert.equal(ok({ k: OBJECTIVE_FROM - 1 }), false);
  assert.equal(ok({ planet: true }), false);
  assert.equal(ok({ after: ESCORT }), false, 'never two running');
  assert.equal(ok({ territory: fillTerritory('border', 'compact', 'hegemony') }), false);
  assert.equal(ok({ territory: fillTerritory('rival2', 'compact', 'hegemony', { bloomSpace: true }) }), false, 'not in Bloom space: the Bloom raids no convoys');
  assert.equal(ok({ territory: fillTerritory('yours', 'compact', 'hegemony') }), false);
  assert.equal(objectiveCard(SOLO, { k: 5, planet: false, territory: RIVAL, after: SOLO }), false, 'not an objective at all');
  assert.equal(isObjective(ESCORT), true);
  assert.equal(isObjective(SOLO), false);
  assert.equal(isObjective({ kind: 'squadron', role: 'attack', wing: 2 }), false);
});

/** Every card of a few hundred routes for a Compact pilot, each with the run it was drawn for. */
function cardsOf(n = 600) {
  const out = [];
  for (let seed = 0; seed < n; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0), sector: 4 + (seed % 8), route: [seed % 2, 1] };
    for (const card of routeCards(run)) out.push({ run, card });
  }
  return out;
}

test('on the route an escort card has no twist, no planet, no capital raid, and holds rival or open space; at most one a draw', () => {
  const cards = cardsOf();
  const escorts = cards.filter(({ card }) => card.mix.kind === 'escort');
  assert.ok(escorts.length > 20, `${escorts.length} escort cards`);
  for (const { card } of escorts) {
    assert.equal(card.twist, null);
    assert.equal(card.planet, false);
    assert.equal(card.capital, null);
    assert.ok(card.territory.kind === 'rival' || card.territory.kind === 'open', card.territory.kind);
  }
  const draws = new Map();
  for (const { run, card } of cards) draws.set(run, (draws.get(run) ?? 0) + (card.mix.kind === 'escort' ? 1 : 0));
  assert.ok([...draws.values()].every((n) => n <= 1), 'at most one escort card a draw, so one can always be avoided');
  // After an escort sector, no card of the next draw is one.
  for (let seed = 0; seed < 300; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'hegemony', {}, 0), sector: 6, route: [0], mix: ESCORT, territory: RIVAL };
    assert.ok(routeCards(run).every((c) => c.mix.kind !== 'escort'), `seed ${seed}`);
  }
});

test('an unaligned pilot meets no escort (no side, no convoy)', () => {
  for (let seed = 0; seed < 300; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', null), sector: 6, route: [0] };
    assert.ok(routeCards(run).every((c) => c.mix.kind !== 'escort'));
  }
});

// Measured over runs of ordinary length, a card picked at random at each warp: escort's share after its card rules.
const fakeSim = { score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 } };

test("escort's measured share of an ordinary run, after its card rules (no planet, no border, no raid, never two running)", (t) => {
  for (const side of ['compact', 'hegemony']) {
    const rng = createRng(hashSeed(11, 'escort share', side));
    let sectors = 0, escorts = 0;
    for (let r = 0; r < 800; r++) {
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, 0);
      const reach = rng.int(...ORDINARY_REACH);
      for (;;) {
        sectors++;
        if (run.mix.kind === 'escort') escorts++;
        if (run.sector >= reach) break;
        run = advanceRun(run, fakeSim, rng.pick(routeCards(run)));
      }
    }
    t.diagnostic(`${side}: escort ${((escorts / sectors) * 100).toFixed(1)}% of an ordinary run's sectors (drawn at ${OBJECTIVES.escort.share * 100}%)`);
    assert.ok(escorts / sectors > 0.02 && escorts / sectors <= OBJECTIVES.escort.share, `${escorts / sectors}`);
  }
});

test("what is at stake: a boss of the middle of the sector's band, in credits", () => {
  for (const s of [3, 5, 8, 12]) {
    const mid = (bossPay('carrier', s) + bossPay('ironmaw', s)) / 2;
    assert.ok(Math.abs(objectiveBonus(s) - mid) <= 1, `sector ${s}: ${objectiveBonus(s)} against ${mid}`);
  }
});

test('the settlement: the saved share of the bonus (in score, as a boss pays), the lost share of the deduction off the kills, never below zero', () => {
  const bonus = objectiveBonus(6);
  assert.deepEqual(settleObjective({ sector: 6, saved: 3, total: 3, kills: 4000 }), { won: true, pay: 10 * bonus, deduction: 0 });
  const two = settleObjective({ sector: 6, saved: 2, total: 3, kills: 4000 });
  assert.equal(two.won, true);
  assert.equal(two.pay, Math.round((10 * bonus * 2) / 3));
  assert.equal(two.deduction, Math.floor((DEDUCTION * 4000) / 3));
  const lost = settleObjective({ sector: 6, saved: 0, total: 3, kills: 4000 });
  assert.deepEqual(lost, { won: false, pay: 0, deduction: DEDUCTION * 4000 });
  assert.equal(DEDUCTION, 0.5);
  for (const kills of [0, 1, 7, 99, 12345]) {
    for (let saved = 0; saved <= 3; saved++) {
      const s = settleObjective({ sector: 9, saved, total: 3, kills });
      assert.ok(s.deduction >= 0 && s.deduction <= kills, `a deduction of ${s.deduction} from ${kills}`);
      assert.ok(kills + s.pay - s.deduction >= 0, 'never less than nothing');
    }
  }
});

test("for the war an escort won counts as a rival sector cleared, wherever it was; lost, as nothing", () => {
  const won = { kind: 'escort', won: true }, lost = { kind: 'escort', won: false };
  assert.deepEqual(tallySector(NO_TALLY, RIVAL, true, won), { ...NO_TALLY, rivalCleared: 1 });
  assert.deepEqual(tallySector(NO_TALLY, OPEN, true, won), { ...NO_TALLY, rivalCleared: 1 });
  assert.deepEqual(tallySector(NO_TALLY, RIVAL, true, lost), NO_TALLY, 'a rival sector cleared with its convoy lost moves nothing');
  assert.deepEqual(tallySector(NO_TALLY, RIVAL, false, won), NO_TALLY, 'not cleared: as any sector not cleared');
  assert.deepEqual(tallySector(NO_TALLY, RIVAL, true, null), { ...NO_TALLY, rivalCleared: 1 }, 'no objective: as before');
});

/** A sector sim as the run reads it, `cleared` or not, its objective `mission` (null: none). */
const ended = (cleared, mission) => ({ ...fakeSim, cleared, mission });
const escortRun = (extra = {}) => ({ ...createRun(3, [], 'wayfarer', 'compact', {}, 0), sector: 6, mix: ESCORT, territory: RIVAL, ...extra });

test('a won escort earns a point of standing more and the war its rival sector; lost or not cleared, neither', () => {
  const progress = { ...startingProgress(1), side: 'compact' };
  const standing = (sim, run = escortRun()) => endRun(run, sim, progress).progress.standing.compact?.points ?? 0;
  const won = { kind: 'escort', won: true, done: true }, lost = { kind: 'escort', won: false, done: true };
  assert.equal(standing(ended(true, won)) - standing(ended(true, lost)), 1);
  assert.equal(standing(ended(false, won)), standing(ended(false, lost)));
  assert.equal(standing(ended(true, null), { ...escortRun(), objectivesWon: 2 }) - standing(ended(true, null)), 2, 'the escorts won before count too');
  const card = routeCards(escortRun())[0];
  const next = advanceRun(escortRun(), ended(true, won), card);
  assert.equal(next.objectivesWon, 1);
  const tally = ({ line, rivalCleared, borderCleared, frontLost }) => ({ line, rivalCleared, borderCleared, frontLost });
  assert.deepEqual(tally(next.war), { line: 0, ...NO_TALLY, rivalCleared: 1 });
  assert.deepEqual(tally(advanceRun(escortRun(), ended(true, lost), card).war), { line: 0, ...NO_TALLY });
  assert.equal(createRun(1).objectivesWon, 0);
});

// ---- Defend (the objective sectors design, "Defend"; its sim is tests/defend.test.js) ----

const DEFEND = Object.freeze({ kind: 'defend', wing: OBJECTIVES.defend.wing });
const YOURS = fillTerritory('yours', 'compact', 'hegemony');

test('defend claims its part of the special share after escort: one entry, its run share, a wing always, of its capped count', () => {
  assert.deepEqual(SPECIAL_KINDS.map(([id]) => id).slice(0, 2), ['escort', 'defend'], 'escort first, so no escort draw moves');
  assert.deepEqual(SPECIAL_KINDS[1], ['defend', OBJECTIVES.defend.share, OBJECTIVES.defend.wingOdds, OBJECTIVES.defend.wing]);
  assert.equal(OBJECTIVES.defend.share, 0.06);
  assert.equal(OBJECTIVES.defend.wingOdds, 1, 'a front-line sector, with its wingmen: a wing always');
  assert.ok(OBJECTIVES.defend.wing >= 1 && OBJECTIVES.defend.wing <= 4);
  assert.ok(SPECIAL_KINDS.reduce((n, [, share]) => n + share, 0) <= SECTOR_MIX.special);
  const all = Array.from({ length: 8000 }, (_, seed) => drawMix(createRng(seed), 'hegemony', 8, 0));
  const defends = all.filter((m) => m.kind === 'defend');
  assert.ok(Math.abs(defends.length / all.length - mixOdds(0).special[1][1]) < 0.01, `defend odds ${defends.length / all.length}`);
  assert.ok(defends.every((m) => m.wing === OBJECTIVES.defend.wing), 'always its wing');
});

test("a defend card is your space against one rival, as a squadron's defence is: its card rules, sizing and field", () => {
  for (let seed = 0; seed < 200; seed++) {
    const t = drawTerritory(createRng(seed), 'compact', 6, DEFEND);
    assert.equal(t.kind, 'yours');
    assert.deepEqual(t.sides, ['hegemony']);
  }
  const ok = (over) => objectiveCard(DEFEND, { k: 5, planet: false, territory: YOURS, after: SOLO, ...over });
  assert.equal(ok({}), true);
  assert.equal(ok({ territory: RIVAL }), false);
  assert.equal(ok({ territory: OPEN }), false);
  assert.equal(ok({ k: OBJECTIVE_FROM - 1 }), false);
  assert.equal(ok({ planet: true }), false);
  assert.equal(ok({ after: ESCORT }), false, 'never two running');
  assert.equal(ok({ after: DEFEND }), false);
  assert.equal(objectiveCard(ESCORT, { k: 5, planet: false, territory: RIVAL, after: DEFEND }), false);
  const { yours } = OBJECTIVES.defend.sizing;
  assert.deepEqual(objectiveSizing(DEFEND, YOURS), { weight: yours.weight, field: yours.field + OBJECTIVES.defend.wingField }, 'its wing always comes');
  assert.equal(yours.wingWeight, undefined, 'its wing guards the station: its attacks as a squadron of two would bring');
  assert.equal(fieldRoom(YOURS, DEFEND), yours.field + OBJECTIVES.defend.wingField);
  assert.equal(waveScale(DEFEND), 1 + OBJECTIVE_BASE + SQUADRON_STEP * DEFEND.wing, 'its waves sized by its wing');
  assert.ok(MAX_FIELD_ROOM >= yours.field + OBJECTIVES.defend.wingField);
});

test('on the route a defend card is your space, with no twist, planet or raid; at most one objective a draw, never two running', () => {
  const cards = [];
  for (let seed = 0; seed < 900; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', seed % 2 ? 'compact' : 'hegemony', {}, 0), sector: 4 + (seed % 8), route: [seed % 2, 1] };
    const drawn = routeCards(run);
    assert.ok(drawn.filter((c) => isObjective(c.mix)).length <= 1, `seed ${seed}: at most one objective a draw`);
    for (const card of drawn) cards.push(card);
  }
  const defends = cards.filter((c) => c.mix.kind === 'defend');
  assert.ok(defends.length > 20, `${defends.length} defend cards`);
  for (const card of defends) {
    assert.equal(card.twist, null);
    assert.equal(card.planet, false);
    assert.equal(card.capital, null);
    assert.equal(card.territory.kind, 'yours');
    assert.equal(card.mix.capital, undefined, 'no capital of yours: a station holds this line');
  }
  for (let seed = 0; seed < 300; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0), sector: 6, route: [0], mix: DEFEND, territory: YOURS };
    assert.ok(routeCards(run).every((c) => !isObjective(c.mix)), `seed ${seed}: never after a defend`);
  }
  // A defend the card rules turn away falls back to the solo sector the map drew there, never a solo in your space
  // (your space holds only a squadron's defence or a defend).
  assert.ok(cards.filter((c) => c.mix.kind === 'solo').every((c) => c.territory.kind !== 'yours'), 'no solo sector in your space');
  for (let seed = 0; seed < 300; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', null), sector: 6, route: [0] };
    assert.ok(routeCards(run).every((c) => c.mix.kind !== 'defend'), 'never for an unaligned pilot');
  }
});

test("defend's measured share of an ordinary run, after its card rules", (t) => {
  for (const side of ['compact', 'hegemony']) {
    const rng = createRng(hashSeed(11, 'defend share', side));
    let sectors = 0, defends = 0;
    for (let r = 0; r < 800; r++) {
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, 0);
      const reach = rng.int(...ORDINARY_REACH);
      for (;;) {
        sectors++;
        if (run.mix.kind === 'defend') defends++;
        if (run.sector >= reach) break;
        run = advanceRun(run, fakeSim, rng.pick(routeCards(run)));
      }
    }
    t.diagnostic(`${side}: defend ${((defends / sectors) * 100).toFixed(1)}% of an ordinary run's sectors (drawn at ${OBJECTIVES.defend.share * 100}%)`);
    assert.ok(defends / sectors > 0.02 && defends / sectors <= OBJECTIVES.defend.share, `${defends / sectors}`);
  }
});

test('for the war a defend won counts as a front line held (which moves nothing), lost as a front line lost', () => {
  const won = { kind: 'defend', won: true }, lost = { kind: 'defend', won: false };
  assert.deepEqual(tallySector(NO_TALLY, YOURS, true, won), NO_TALLY);
  assert.deepEqual(tallySector(NO_TALLY, YOURS, true, lost), { ...NO_TALLY, frontLost: 1 });
  assert.deepEqual(tallySector(NO_TALLY, YOURS, false, null), { ...NO_TALLY, frontLost: 1 }, 'left or died there: a front line lost, as any defence');
  assert.deepEqual(tallySector(NO_TALLY, YOURS, true, null), NO_TALLY, "a squadron's defence held: nothing, as before");
});

test('a won defend earns a point of standing more; lost, none, and the war its front line lost', () => {
  const progress = { ...startingProgress(1), side: 'compact' };
  const run = { ...createRun(3, [], 'wayfarer', 'compact', {}, 0), sector: 6, mix: DEFEND, territory: YOURS };
  const standing = (sim) => endRun(run, sim, progress).progress.standing.compact?.points ?? 0;
  const won = { kind: 'defend', won: true, done: true }, lost = { kind: 'defend', won: false, done: true };
  assert.equal(standing(ended(true, won)) - standing(ended(true, lost)), 1);
  const card = routeCards(run)[0];
  assert.equal(advanceRun(run, ended(true, won), card).objectivesWon, 1);
  assert.equal(advanceRun(run, ended(true, lost), card).war.frontLost, 1);
  assert.equal(advanceRun(run, ended(true, won), card).war.frontLost, 0);
});

// ---- Intercept (the objective sectors design, "Intercept"; its sim is tests/intercept.test.js) ----

const INTERCEPT = Object.freeze({ kind: 'intercept', wing: 0 });
const BORDER = fillTerritory('border', 'compact', 'hegemony');

test('intercept claims its part of the special share after defend: one entry, its run share, a wing as an escort brings one, of two', () => {
  assert.deepEqual(SPECIAL_KINDS.map(([id]) => id).slice(0, 3), ['escort', 'defend', 'intercept'], 'after defend, so no escort or defend draw moves (fleet battles after it, see battleroute.test.js)');
  assert.deepEqual(SPECIAL_KINDS[2], ['intercept', OBJECTIVES.intercept.share, OBJECTIVES.intercept.wingOdds, OBJECTIVES.intercept.wing]);
  assert.equal(OBJECTIVES.intercept.share, 0.06);
  assert.equal(OBJECTIVES.intercept.wing, 2, 'solo or a squadron of at most two: allies never win it for you');
  assert.equal(OBJECTIVES.intercept.wingOdds, OBJECTIVES.escort.wingOdds, 'a wing as often as a plain sector brings one');
  assert.ok(SPECIAL_KINDS.reduce((n, [, share]) => n + share, 0) <= SECTOR_MIX.special);
  const all = Array.from({ length: 8000 }, (_, seed) => drawMix(createRng(seed), 'compact', 8, 0));
  const intercepts = all.filter((m) => m.kind === 'intercept');
  assert.ok(Math.abs(intercepts.length / all.length - mixOdds(0).special[2][1]) < 0.01, `intercept odds ${intercepts.length / all.length}`);
  assert.ok(intercepts.every((m) => m.wing === 0 || m.wing === OBJECTIVES.intercept.wing));
});

test('an intercept card: from sector 3, in rival space, a border or open space (a playable rival holding it), never on a planet, never after an objective', () => {
  const ok = (over) => objectiveCard(INTERCEPT, { k: 5, planet: false, territory: RIVAL, after: SOLO, ...over });
  assert.equal(ok({}), true);
  assert.equal(ok({ territory: OPEN }), true);
  assert.equal(ok({ territory: BORDER }), true, 'borders too');
  assert.equal(ok({ territory: fillTerritory('rival2', 'compact', 'hegemony', { bloomSpace: true }) }), false, 'not in Bloom space: the Bloom runs no couriers');
  assert.equal(ok({ territory: YOURS }), false, 'never your own space');
  assert.equal(ok({ k: OBJECTIVE_FROM - 1 }), false);
  assert.equal(ok({ planet: true }), false);
  for (const after of [ESCORT, DEFEND, INTERCEPT]) assert.equal(ok({ after }), false, `never after a ${after.kind}`);
  assert.equal(objectiveCard(ESCORT, { k: 5, planet: false, territory: RIVAL, after: INTERCEPT }), false);
  assert.equal(OBJECTIVES.intercept.slot, undefined, 'placed where the map draws, as a solo sector is');
});

test("an intercept's sizing is its space's, both sides alike; a wing flying with you widens the field and trims the attacks, by its space", () => {
  const { sizing, wingField } = OBJECTIVES.intercept;
  assert.deepEqual(Object.keys(sizing).sort(), ['border', 'open', 'rival']);
  const WING = { kind: 'intercept', wing: 2 };
  for (const [t, z] of [[RIVAL, sizing.rival], [OPEN, sizing.open], [BORDER, sizing.border]]) {
    assert.deepEqual(objectiveSizing(INTERCEPT, t), { weight: z.weight, field: z.field });
    assert.deepEqual(objectiveSizing(WING, t), { weight: z.weight * (z.wingWeight ?? 1), field: z.field + wingField });
    assert.equal(fieldRoom(t, INTERCEPT), z.field);
    assert.equal(fieldRoom(t, WING), z.field + wingField);
    assert.ok(MAX_FIELD_ROOM >= z.field + wingField);
  }
  for (const z of [sizing.rival, sizing.open]) assert.ok(z.wingWeight > 0 && z.wingWeight < 1, 'a wing beside you takes some of the fire off you');
  assert.equal(sizing.border.wingWeight, undefined, "a border's Bloom groups take the wing's fire as much as yours: its attacks as a squadron of two would bring");
  assert.ok(sizing.rival.field < 0 && sizing.open.field < 0, 'no charge draws fire and no creatures fight in it: a smaller field');
  assert.equal(wingField, 4);
  assert.equal(waveScale({ kind: 'intercept', wing: 2 }), 1 + OBJECTIVE_BASE + SQUADRON_STEP * 2);
  assert.equal(waveScale(INTERCEPT), 1);
});

test("on the route an intercept card has no twist, planet or raid, and holds a rival's space, a border or open space; never for an unaligned pilot", () => {
  const cards = [];
  for (let seed = 0; seed < 1200; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', seed % 2 ? 'compact' : 'hegemony', {}, 0), sector: 4 + (seed % 9), route: [seed % 2, 1] };
    const drawn = routeCards(run);
    assert.ok(drawn.filter((c) => isObjective(c.mix)).length <= 1, `seed ${seed}: at most one objective a draw`);
    cards.push(...drawn);
  }
  const intercepts = cards.filter((c) => c.mix.kind === 'intercept');
  assert.ok(intercepts.length > 20, `${intercepts.length} intercept cards`);
  for (const card of intercepts) {
    assert.equal(card.twist, null);
    assert.equal(card.planet, false);
    assert.equal(card.capital, null);
    assert.ok(OBJECTIVES.intercept.found(card.territory), JSON.stringify(card.territory));
  }
  assert.ok(intercepts.some((c) => c.territory.kind === 'border'), 'some in a border');
  for (let seed = 0; seed < 300; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 0), sector: 6, route: [0], mix: INTERCEPT, territory: RIVAL };
    assert.ok(routeCards(run).every((c) => !isObjective(c.mix)), `seed ${seed}: never after an intercept`);
    assert.ok(routeCards({ ...createRun(seed, [], 'wayfarer', null), sector: 6, route: [0] }).every((c) => c.mix.kind !== 'intercept'));
  }
});

test("intercept's measured share of an ordinary run, after its card rules", (t) => {
  for (const side of ['compact', 'hegemony']) {
    const rng = createRng(hashSeed(11, 'intercept share', side));
    let sectors = 0, intercepts = 0;
    for (let r = 0; r < 800; r++) {
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, 0);
      const reach = rng.int(...ORDINARY_REACH);
      for (;;) {
        sectors++;
        if (run.mix.kind === 'intercept') intercepts++;
        if (run.sector >= reach) break;
        run = advanceRun(run, fakeSim, rng.pick(routeCards(run)));
      }
    }
    t.diagnostic(`${side}: intercept ${((intercepts / sectors) * 100).toFixed(1)}% of an ordinary run's sectors (drawn at ${OBJECTIVES.intercept.share * 100}%)`);
    assert.ok(intercepts / sectors > 0.02 && intercepts / sectors <= OBJECTIVES.intercept.share, `${intercepts / sectors}`);
  }
});

test('for the war an intercept won counts as a rival sector cleared, wherever it was; lost, as nothing', () => {
  const won = { kind: 'intercept', won: true }, lost = { kind: 'intercept', won: false };
  for (const t of [RIVAL, OPEN, BORDER]) {
    assert.deepEqual(tallySector(NO_TALLY, t, true, won), { ...NO_TALLY, rivalCleared: 1 }, t.kind);
    assert.deepEqual(tallySector(NO_TALLY, t, true, lost), NO_TALLY, `${t.kind}: lost moves nothing`);
  }
});

test('a won intercept earns a point of standing more and the war its rival sector; lost, neither; all or nothing', () => {
  const progress = { ...startingProgress(1), side: 'compact' };
  const run = { ...createRun(3, [], 'wayfarer', 'compact', {}, 0), sector: 6, mix: INTERCEPT, territory: RIVAL };
  const standing = (sim) => endRun(run, sim, progress).progress.standing.compact?.points ?? 0;
  const won = { kind: 'intercept', won: true, done: true }, lost = { kind: 'intercept', won: false, done: true };
  assert.equal(standing(ended(true, won)) - standing(ended(true, lost)), 1);
  const card = routeCards(run)[0];
  assert.equal(advanceRun(run, ended(true, won), card).objectivesWon, 1);
  assert.equal(advanceRun(run, ended(true, won), card).war.rivalCleared, 1);
  assert.equal(advanceRun(run, ended(true, lost), card).war.rivalCleared, 0);
  assert.deepEqual(settleObjective({ sector: 6, saved: 1, total: 1, kills: 900 }), { won: true, pay: 10 * objectiveBonus(6), deduction: 0 });
  assert.deepEqual(settleObjective({ sector: 6, saved: 0, total: 1, kills: 900 }), { won: false, pay: 0, deduction: 450 });
});
