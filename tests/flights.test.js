// Rival flights (the rival flights design, §2): how often a sector has one, the forced flight of a rival with a score
// to settle, whom it brings, and where they join the waves, drawn on the sector's own stream.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ELITE_FROM, planWaves } from '../src/sim/run.js';
import { FLIGHT_CHANCE, drawFlight, flightChance, flightSize } from '../src/sim/seating.js';
import { MAX_FLIGHT } from '../src/sim/sectormix.js';
import { leaderOf } from '../src/sim/squad.js';
import { castFor, newWar } from '../src/sim/campaign.js';

const RIVAL = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const cast = castFor(newWar(4).campaign, 'compact');
const plan = (seed, s, territory = RIVAL) => planWaves(createRng(seed).fork('waves'), s, 'belt', {
  eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'), territory, sideRng: createRng(seed).fork('wave sides'),
});
const draw = (seed, s, pilots, territory = RIVAL) => drawFlight(createRng(seed).fork('flight'), s, plan(seed, s, territory), pilots);
const none = { cast, due: [], forced: false };

test('the chance table: 1 in 15 in sector 1, two points more a sector, 30% from sector 13', () => {
  const want = { 1: 0.067, 2: 0.087, 3: 0.107, 4: 0.127, 6: 0.167, 8: 0.207, 10: 0.247, 12: 0.287, 13: 0.3, 20: 0.3 };
  for (const [s, p] of Object.entries(want)) assert.ok(Math.abs(flightChance(Number(s)) - p) < 0.0005, `sector ${s}: ${flightChance(Number(s))}`);
  assert.equal(FLIGHT_CHANCE.max, 0.3);
});

test('rarity: over many seeds a sector has a flight at its chance, and a run of twelve sectors meets about two', (t) => {
  const SEEDS = 3000;
  let total = 0;
  for (const s of [1, 4, 8, 13]) {
    let n = 0;
    for (let seed = 0; seed < SEEDS; seed++) if (draw(seed, s, none)?.flight) n++;
    const share = n / SEEDS, p = flightChance(s), sd = Math.sqrt((p * (1 - p)) / SEEDS);
    t.diagnostic(`sector ${s}: ${(100 * share).toFixed(1)}% (chance ${(100 * p).toFixed(1)}%)`);
    assert.ok(Math.abs(share - p) < 4 * sd, `sector ${s}: ${share}`);
  }
  for (let s = 1; s <= 12; s++) total += flightChance(s);
  t.diagnostic(`a twelve-sector run: ${total.toFixed(2)} flights on the mean`);
  assert.ok(total >= 1.8 && total <= 2.4);
});

test('a flight joins the first ordinary group of their side from the middle wave out, at its head; nothing else moves', () => {
  let seen = 0;
  for (let seed = 0; seed < 400 && seen < 20; seed++) {
    const waves = plan(seed, 3), got = drawFlight(createRng(seed).fork('flight'), 3, waves, none);
    if (!got?.flight) continue;
    seen++;
    const [p] = got.flight.pilots;
    assert.equal(got.flight.pilots.length, 1);
    assert.ok(cast.includes(p));
    const at = got.waves.findIndex((w) => w.some((g) => g.flight));
    const mid = Math.floor(waves.length / 2);
    const ok = (g) => g.side === 'hegemony' && !g.elite && !g.ace && !g.raid && !g.host;
    for (let w = 0; w < waves.length; w++) if (Math.abs(w - mid) < Math.abs(at - mid)) assert.ok(!waves[w].some(ok), 'a nearer wave had room');
    const g = got.waves[at].find((x) => x.flight);
    assert.equal(got.waves[at].find(ok), g, 'the first ordinary group of that wave');
    assert.deepEqual(g.flight, [p]);
    assert.deepEqual(got.waves.map((w) => w.map(({ flight, ...x }) => x)), waves, 'every group keeps every ship');
    assert.ok(waves.flat().every((x) => !x.flight), 'the plan passed is unchanged');
  }
  assert.ok(seen >= 10);
});

test('no flight where their side flies no ordinary group, and none with nobody flying', () => {
  for (let seed = 0; seed < 50; seed++) {
    assert.equal(draw(seed, 6, none, { kind: 'rival', sides: ['compact'] }), null, 'the other side holds it');
    assert.equal(draw(seed, 6, { cast: [], due: [], forced: false }), null);
  }
});

test('the size table: one in sectors 1 to 3, up to two from 4, three from 7, four from 10, five from 15', (t) => {
  const want = { 1: [100], 3: [100], 4: [70, 30], 6: [70, 30], 7: [40, 40, 20], 9: [40, 40, 20], 10: [25, 35, 25, 15], 14: [25, 35, 25, 15], 15: [15, 25, 25, 20, 15], 30: [15, 25, 25, 20, 15] };
  for (const [s, odds] of Object.entries(want)) {
    const counts = Array(odds.length).fill(0);
    for (let i = 0; i < 10000; i++) counts[flightSize(Number(s), (i + 0.5) / 10000) - 1]++;
    assert.deepEqual(counts.map((n) => n / 100), odds, `sector ${s}`);
  }
  assert.equal(flightSize(20, 0.999999), 5);
  const seen = Array(5).fill(0);
  for (let seed = 0; seed < 3000; seed++) {
    const f = draw(seed, 15, none)?.flight;
    if (f) seen[f.pilots.length - 1]++;
  }
  t.diagnostic(`sector 15 flights drawn, by size: ${seen.join(', ')}`);
  assert.ok(seen.every((n) => n > 0));
});

test('a flight is of different pilots, its leader first, and no larger than the cast', () => {
  let most = 0;
  for (let seed = 0; seed < 600; seed++) {
    const f = draw(seed, 15, none)?.flight;
    if (!f) continue;
    most = Math.max(most, f.pilots.length);
    assert.equal(new Set(f.pilots).size, f.pilots.length);
    assert.equal(f.pilots[0], leaderOf(f.pilots));
    assert.ok((draw(seed, 15, { ...none, cast: cast.slice(0, 2) })?.flight?.pilots.length ?? 0) <= 2);
  }
  assert.equal(most, 5);
});

test('a rival with a score to settle forces one flight a run, from ELITE_FROM, and leads it', () => {
  const scored = { ...cast[3], rival: true }, mine = cast.map((p) => (p.id === scored.id ? scored : p)), pilots = { cast: mine, due: [scored.id], forced: false };
  for (let seed = 0; seed < 60; seed++) {
    const got = draw(seed, ELITE_FROM, pilots).flight;
    assert.equal(got.forced, true, `seed ${seed}`);
    assert.equal(got.pilots[0], scored);
    const before = draw(seed, ELITE_FROM - 1, pilots).flight;
    assert.ok(!before || (!before.forced && before.pilots[0] === scored), 'before ELITE_FROM only the chance, a scored rival picked first');
    const after = draw(seed, ELITE_FROM + 2, { ...pilots, forced: true }).flight;
    assert.ok(!after || (!after.forced && after.pilots[0] === scored), 'once flown, the chance alone');
  }
});

test('the others with a score join the forced flight first, up to its drawn size', () => {
  const mine = cast.map((p, i) => (i < 3 ? { ...p, rival: true } : p)), due = mine.slice(0, 3).map((p) => p.id);
  let sizes = new Set();
  for (let seed = 0; seed < 300; seed++) {
    const f = draw(seed, 15, { cast: mine, due, forced: false }).flight;
    sizes.add(f.pilots.length);
    const with_ = f.pilots.filter((p) => due.includes(p.id)).length;
    assert.equal(with_, Math.min(3, f.pilots.length), `seed ${seed}`);
  }
  assert.equal(sizes.size, 5);
});

test("drawn on the sector's own stream: the same flight for the same seed, however much the sim's other streams have drawn; the same draws, flight or none", () => {
  for (let seed = 0; seed < 40; seed++) {
    const before = draw(seed, 9, none);
    for (const label of ['waves', 'elites', 'kits', 'wave sides']) createRng(seed).fork(label).next();
    assert.deepEqual(draw(seed, 9, none), before);
    const rng = createRng(seed).fork('flight'), same = createRng(seed).fork('flight');
    drawFlight(rng, 9, plan(seed, 9), none);
    for (let i = 0; i < 2 + MAX_FLIGHT; i++) same.next();
    assert.equal(rng.next(), same.next());
  }
});

test('a forced flight is led by one with a score to settle still unmet, not one already met', () => {
  const veteran = { ...cast[0], id: 'met', tier: 'veteran', rival: true }, due = { ...cast[1], id: 'due', tier: 'regular', rival: true };
  let seen = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const drawn = draw(seed, 4, { cast: [veteran, due], due: ['due'], forced: false });
    if (drawn.flight.pilots.length === 2) seen++;
    assert.equal(drawn.flight.pilots[0].id, 'due');
  }
  assert.ok(seen > 0);
});
