// Rival flights (the rival flights design, §2): how often a sector has one, the forced flight of a rival with a score
// to settle, whom it brings, and where they join the waves, drawn on the sector's own stream.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ELITE_FROM, planWaves } from '../src/sim/run.js';
import { FLIGHT_CHANCE, drawFlight, flightChance } from '../src/sim/seating.js';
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

test('a flight of one joins the first ordinary group of their side from the middle wave out, at its head; nothing else moves', () => {
  let seen = 0;
  for (let seed = 0; seed < 400 && seen < 20; seed++) {
    const waves = plan(seed, 6), got = drawFlight(createRng(seed).fork('flight'), 6, waves, none);
    if (!got?.flight) continue;
    seen++;
    const [p] = got.flight.pilots;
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

test('a rival with a score to settle forces one flight a run, from ELITE_FROM, and leads it', () => {
  const scored = cast[3], pilots = { cast, due: [scored.id], forced: false };
  for (let seed = 0; seed < 60; seed++) {
    assert.deepEqual(draw(seed, ELITE_FROM, pilots).flight, { pilots: [scored], forced: true }, `seed ${seed}`);
    const before = draw(seed, ELITE_FROM - 1, pilots).flight;
    assert.ok(!before || (!before.forced && before.pilots[0] === scored), 'before ELITE_FROM only the chance, a scored rival picked first');
    const after = draw(seed, ELITE_FROM + 2, { ...pilots, forced: true }).flight;
    assert.ok(!after || (!after.forced && after.pilots[0] === scored), 'once flown, the chance alone');
  }
});

test("drawn on the sector's own stream: the same flight for the same seed, however much the sim's other streams have drawn; two draws, flight or none", () => {
  for (let seed = 0; seed < 40; seed++) {
    const before = draw(seed, 9, none);
    for (const label of ['waves', 'elites', 'kits', 'wave sides']) createRng(seed).fork(label).next();
    assert.deepEqual(draw(seed, 9, none), before);
    const rng = createRng(seed).fork('flight'), twice = createRng(seed).fork('flight');
    drawFlight(rng, 9, plan(seed, 9), none);
    twice.next();
    twice.next();
    assert.equal(rng.next(), twice.next());
  }
});
