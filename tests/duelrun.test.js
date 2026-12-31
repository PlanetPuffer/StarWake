// The squadron duel on the route and in the war's books (the squadron duel design, §4 and §4.2): the card, its spacing,
// what a sector flown does to the run, the front and the pilots. What happens in the sector is tests/duelsim.test.js's.
import { DUEL_NERVE } from '../src/sim/duel.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, bankWar, castFor, newWar, tallySector } from '../src/sim/campaign.js';
import { createRun, endRun, advanceRun, isOrdinary, routeCards, sectorOptions } from '../src/sim/run.js';
import { DUEL_RECOVERY, foldMet } from '../src/sim/pilots.js';
import { DUEL } from '../src/sim/duel.js';
import { isSquadron } from '../src/sim/sectormix.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { matesAt } from './handskit.js';

const squadron = matesAt('compact', 'regular', 3);
const launch = (seed, mates = squadron, sector = 6) => ({
  ...createRun(seed, [], 'wayfarer', 'compact', {}, 0, castFor(newWar(8).campaign, 'compact'), mates), sector,
});
const many = (n, f) => Array.from({ length: n }, (_, seed) => f(seed));
const sim = (over = {}) => ({
  score: 0, kills: 0, cleared: false, battleOver: null, duel: null, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, pilotLog: {}, flight: null,
  player: { alive: true, dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 }, ...over,
});

test('about one squadron card in two is a duel, with no boss, twist, capital or planet, from sector 4', () => {
  const cards = many(1500, (seed) => routeCards(launch(seed))).flat().filter((c) => isSquadron(c.mix) && !c.planet);
  const duels = cards.filter((c) => c.mix.duel);
  assert.ok(Math.abs(duels.length / cards.length - DUEL.chance) < 0.05, `${duels.length} of ${cards.length}`);
  for (const c of duels) {
    assert.equal(c.boss, null);
    assert.equal(c.twist, null);
    assert.equal(c.capital, null);
    assert.equal(c.mix.capital, undefined);
    assert.equal(isOrdinary(c), false);
    assert.equal(c.mix.duel.theirs, c.mix.wing + 1);
  }
  assert.ok(many(1500, (seed) => routeCards(launch(seed, squadron, 2))).flat().every((c) => !c.mix.duel), 'none offered for sector 3');
});

test("the duel's draw moves nothing else on any card", () => {
  for (let seed = 0; seed < 400; seed++) {
    const run = { ...launch(seed), rogueOffered: true }, with_ = routeCards(run), without = routeCards({ ...run, lastDuel: run.sector });
    with_.forEach((c, i) => {
      if (!c.mix.duel) assert.deepEqual(c, without[i]);
      else {
        for (const k of ['index', 'sectorSeed', 'environment', 'territory']) assert.deepEqual(c[k], without[i][k]);
        assert.equal(c.mix.role, without[i].mix.role);
        assert.equal(c.mix.wing, without[i].mix.wing);
      }
    });
  }
});

test('never a duel after one of the last two sectors, nor with no named mate fit, this sector counted', () => {
  const duelled = (run, log) => many(1, () => routeCards(run, undefined, log)).flat().some((c) => c.mix.duel);
  const seed = many(200, (s) => s).find((s) => duelled(launch(s)));
  assert.ok(seed !== undefined);
  const run = launch(seed);
  assert.equal(duelled({ ...run, lastDuel: 5 }), false);
  assert.equal(duelled({ ...run, lastDuel: 4 }), true);
  const down = Object.fromEntries(squadron.map((m) => [m.id, { downed: { how: 'burned', by: 'other' }, killedYou: false, kills: 0 }]));
  assert.equal(duelled(run, down), false, 'all of them downed in the sector just flown');
  const card = routeCards(run).find((c) => c.mix.duel);
  const next = advanceRun(run, sim(), card);
  assert.equal(next.lastDuel, run.sector + 1);
  assert.equal(next.bossless ?? 0, run.bossless ?? 0, 'a duel is not a boss-less ordinary sector');
  assert.deepEqual(sectorOptions(next).sector.mix, card.mix);
});

test('the front moves by how the duel ends, in place of what its space moves', () => {
  const none = { rivalCleared: 0, borderCleared: 0, frontLost: 0 };
  for (const [result, key] of [['won', 'duelWon'], ['lost', 'duelLost'], ['left', 'duelLeft']]) {
    for (const kind of ['rival', 'yours', 'border']) assert.deepEqual(tallySector(none, { kind }, result === 'won', { kind: 'duel', result }), { ...none, [key]: 1 });
  }
  assert.deepEqual(tallySector(none, { kind: 'yours' }, false, { kind: 'duel', result: 'drawn' }), none, 'a draw moves nothing');
  assert.equal(MOVES.duelWon, 6);
  assert.equal(MOVES.duelLost, -6);
  assert.equal(MOVES.duelLeft, -3);
});

test('a rival shot down in a duel moves no line and misses the next run, as your own would; your history with them keeps it', () => {
  const war = startingProgress(8).war, c = war.campaign;
  const foe = c.rosters.hegemony[0];
  const run = { side: 'compact', sector: 8, seed: 1, war: { line: 0, squadron: [] } };
  const none = { rivalCleared: 0, borderCleared: 0, frontLost: 0 };
  const met = { [foe.id]: { downed: { how: 'burned', by: 'you', duel: true }, killedYou: false, kills: 0 } };
  for (let seed = 0; seed < 40; seed++) {
    const r = bankWar(war, { ...run, seed }, none, met);
    assert.ok(!r.line.reasons.some((x) => x.key === 'rivalDowned'));
    const after = r.war.campaign.rosters.hegemony.find((p) => p.id === foe.id);
    if (after) {
      assert.equal(after.out, DUEL_RECOVERY[0]);
      assert.equal(after.record.you.downed, foe.record.you.downed + 1);
    }
  }
});

test("the duel's experience goes to the winners, and reserves are never on a roster's books", () => {
  const log = { a: { downed: null, killedYou: false, kills: 0, duelXp: 1 }, 'reserve compact 1': { downed: null, killedYou: false, kills: 2, reserve: true } };
  const met = foldMet({ a: { downed: null, killedYou: false, kills: 1, duelXp: 1 } }, log);
  assert.deepEqual(Object.keys(met), ['a']);
  assert.equal(met.a.duelXp, 2);
  const war = startingProgress(8).war, mate = war.campaign.rosters.compact[0];
  const bank = (extra) => bankWar(war, { side: 'compact', sector: 8, seed: 1, war: { line: 0, squadron: [{ id: mate.id, given: mate.given, family: mate.family, callsign: mate.callsign }] } },
    { rivalCleared: 0, borderCleared: 0, frontLost: 0 }, { [mate.id]: { downed: null, killedYou: false, kills: 0, ...extra } }).war.campaign.rosters.compact.find((p) => p.id === mate.id).xp;
  assert.equal(bank({ duelXp: 1 }), bank({}) + 1);
});

test('a run ended in a duel books it: dead or gone, lost or left', () => {
  const run = { ...launch(1), mix: { kind: 'squadron', role: 'attack', wing: 3, duel: { theirs: 4 } }, territory: { kind: 'rival', sides: ['hegemony'] } };
  const war = (duel) => endRun(run, sim({ duel }), { ...startingProgress(8), side: 'compact' }).summary.war.reasons.map((r) => r.key).filter((k) => k.startsWith('duel'));
  assert.deepEqual(war({ over: 'lost' }), ['duelLost']);
  assert.deepEqual(war({ over: null }), ['duelLeft']);
  assert.deepEqual(war({ over: 'drawn' }), []);
});

test('the bars say who is left on each side and how near each is to breaking', async () => {
  const { duelBars, phaseLabel } = await import('../src/ui/hud.js');
  const mate = (id) => ({ id, callsign: id.toUpperCase() });
  const ship = (id, more) => ({ id, alive: true, ...more });
  const side = (ids, over = {}) => ({ rules: DUEL_NERVE, size: ids.length, nerve: ids.length, broken: false, leaving: new Map(), out: new Set(), fallen: new Map(), ...over });
  const s = {
    phase: 'duel', phaseTimer: 0, enemies: [], wing: [ship(1, { mate: mate('a') }), ship(2, { mate: mate('b'), leaving: true })],
    duel: {
      over: null, mates: ['a', 'b', 'c'].map(mate), foes: ['x', 'y', 'z'].map(mate),
      ours: side(['a', 'b', 'c'], { nerve: 1 }), theirs: side([7, 8, 9]),
      squad: { ships: [ship(7), ship(8, { alive: false }), ship(9)] },
    },
  };
  const bars = duelBars(s);
  assert.deepEqual(bars.ours.pilots.map((p) => [p.name, p.state]), [['A', 'in'], ['B', 'leaving'], ['C', 'gone']]);
  assert.deepEqual(bars.theirs.pilots.map((p) => p.state), ['in', 'gone', 'in']);
  assert.equal(bars.ours.state, '1 LEFT · NEAR BREAKING');
  assert.equal(bars.ours.hull, 1 / 3);
  assert.equal(bars.ours.mark, 0, 'where it breaks: with nobody left');
  s.duel.ours.fallen.set('a', { left: 3, hull: 0.2 });
  assert.equal(duelBars(s).ours.pilots[0].state, 'back');
  assert.equal(duelBars(s).ours.state, '1 LEFT · NEAR BREAKING', 'one fallen back is still in it');
  s.duel.ours.fallen.clear();
  assert.equal(bars.theirs.state, '2 LEFT');
  assert.equal(phaseLabel(s), 'BREAK THEIR SQUADRON · 2 LEFT');
  s.duel.ours.nerve = 1;
  assert.equal(duelBars(s).ours.state, '1 LEFT · NEAR BREAKING', 'one more of yours shot down breaks it');
  s.duel.ours.nerve = 1.25;
  assert.equal(duelBars(s).ours.state, '1 LEFT · NEAR BREAKING', 'their last still in');
  s.duel.ours.fallen.set('a', { left: 0, hull: 0.2 });
  s.wing[1].leaving = false;
  assert.equal(duelBars(s).ours.state, '2 LEFT');
  s.wing[1].leaving = true;
  s.duel.ours = side(['a', 'b'], { nerve: 1 }); // a side of two down to one ship is not broken
  assert.equal(duelBars(s).ours.state, '1 LEFT · NEAR BREAKING');
  s.duel.ours.broken = true;
  assert.equal(duelBars(s).ours.state, 'BROKEN');
  assert.equal(phaseLabel({ ...s, phase: 'formup', phaseTimer: 17.2 }), 'FORM UP · THEIR SQUADRON IN 0:18');
  assert.equal(duelBars({ ...s, duel: { ...s.duel, ours: null, theirs: null } }), null, 'none until they arrive');
  assert.equal(duelBars({ duel: null }), null);
});

test('the way out is marked BREAK OFF, the winner never reads as broken, and no reinforcements are promised', async () => {
  const { callsText, duelBars, gateText, phaseLabel } = await import('../src/ui/hud.js');
  assert.equal(gateText(1499.6, true, true), 'BREAK OFF 1500');
  assert.equal(phaseLabel({ phase: 'gate', gate: { hole: true, breakOff: true } }), 'LEAVE BY THE BREAK OFF HOLE');
  const side = (broken) => ({ rules: DUEL_NERVE, size: 2, nerve: broken ? 0 : 2, broken, leaving: new Map(), out: new Set(), fallen: new Map() });
  const s = { wing: [], duel: { over: 'lost', mates: [], foes: [], ours: side(true), theirs: side(true), squad: { ships: [] } } };
  assert.equal(duelBars(s).ours.state, 'BROKEN');
  assert.equal(duelBars(s).theirs.state, 'HELD');
  s.duel.over = 'won';
  s.duel.ours = side(false);
  assert.equal(duelBars(s).ours.state, '0 LEFT');
  assert.equal(duelBars(s).theirs.state, 'BROKEN');
  assert.equal(callsText({ calls: 'relay', phase: 'formup', duel: s.duel }), '');
  assert.equal(callsText({ calls: 'relay', phase: 'wave', duel: s.duel }), 'RELAY ACTIVE · REINFORCEMENTS'); // the half wave's are real
});
