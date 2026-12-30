// Boss odds (docs/superpowers/specs/2026-12-07-boss-odds-design.md, PR 1): a boss in about half of ordinary sectors,
// drawn per card on its own stream, never three boss-less in a row, sector 1 always one; a boss-less sector ends on a
// bigger final wave led by an elite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_ODDS, BOSSLESS_MAX, ELITE_SHARE, FINALE_PAY, FINALE_SCALE, WAVE_WEIGHT, advanceRun, bossPool, bossSector, createRun, isOrdinary, planWaves,
  routeCards, sectorOptions, waveCount, waveSize,
} from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { createRng, hashSeed } from '../src/core/rng.js';
import { environmentOf } from '../src/gen/scene.js';
import { BASE_SHIP, shipStats, startingProgress } from '../src/sim/progress.js';
import { SOLO, waveScale } from '../src/sim/sectormix.js';
import { isObjective } from '../src/sim/objectives.js';
import { KITS } from '../src/sim/kits.js';

/** A stand-in for a finished sector's sim: only the fields the run reads. */
const leaving = (run) => ({
  score: 1200, kills: 5, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {},
  plan: { environment: environmentOf(run.sectorSeed) }, scan: 0, wing: [], beacon: null, ship: BASE_SHIP,
  player: { dmg: { hull: 30, hullMax: 100 }, secondaries: [{ slot: 0 }], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/** Every draw of a few runs (each card picked in turn), from sector 2 to `last`, each `{ run, cards }` (unaligned and for each navy). */
function draws(last = 12, seeds = 30) {
  const out = [];
  for (const side of [null, 'compact', 'hegemony']) {
    for (let seed = 1; seed <= seeds; seed++) {
      let run = { ...createRun(seed, [], 'wayfarer', side, {}, side ? 0 : null), rogueOffered: true }; // rogue space has a boss whatever was drawn (roguecard.test.js)
      for (let k = 2; k <= last; k++) {
        const cards = routeCards(run);
        out.push({ run, cards });
        run = advanceRun(run, leaving(run), cards[(seed + k) % cards.length]);
      }
    }
  }
  return out;
}
const ALL = draws();
/** Whether card `index` of `run`'s next draw has its boss by the odds alone: its own stream's first draw. */
const drawn = (run, index) => createRng(hashSeed(run.seed, 'boss odds', run.sector + 1, run.route.join('.'), index)).chance(BOSS_ODDS);

test('the odds are the owner\'s one number, a half for now, and at most two boss-less sectors run in a row', () => {
  assert.equal(BOSS_ODDS, 0.5);
  assert.equal(BOSSLESS_MAX, 2);
});

test('sector 1 always has its boss, and a run opens with no boss-less sectors behind it', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const run = createRun(seed);
    assert.ok(bossPool(1).includes(run.boss));
    assert.equal(run.bossless, 0);
    assert.ok(bossSector(run));
  }
});

test("each card draws its boss on its own stream: boss-less exactly when that draw says so, a due streak overruling it", () => {
  let checked = 0;
  for (const { run, cards } of ALL) {
    const due = run.bossless >= BOSSLESS_MAX;
    for (const c of cards) {
      if (c.front) { assert.equal(c.boss, null); continue; } // a battle on the ground has none (tests/fronts.test.js)
      const kept = drawn(run, c.index) || (isOrdinary(c) && due); // a planet card's too (PR 2 lifted PR 1's overrule)
      assert.equal(c.boss !== null, kept, `seed ${run.seed} sector ${run.sector + 1} card ${c.index}`);
      if (c.boss !== null) assert.ok(bossPool(run.sector + 1).includes(c.boss) && c.boss !== run.boss, `${c.boss} after ${run.boss}`);
      checked++;
    }
  }
  assert.ok(checked > 1000);
});

test('the boss draw shifts nothing else on any card: the same cards with every boss kept differ only where a boss was drawn away', () => {
  for (const { run, cards } of ALL) {
    const kept = routeCards({ ...run, bossless: BOSSLESS_MAX }); // the streak due: no ordinary card loses its boss
    assert.equal(kept.length, cards.length);
    cards.forEach((c, i) => {
      const { boss, spaceWaves, front, ...rest } = c, { boss: was, spaceWaves: wasWaves, front: none, ...same } = kept[i];
      assert.equal(none, null, 'no battle on the ground where a boss is owed');
      assert.deepEqual(rest, same, `seed ${run.seed} sector ${run.sector + 1} card ${i}`);
      // A planet card's flow follows its boss only for an ion storm (with no boss it never goes straight down: PR 2).
      if (!front && (boss === was || c.twist !== 'ion')) assert.equal(spaceWaves, wasWaves, `seed ${run.seed} sector ${run.sector + 1} card ${i}: its flow`);
      if (boss !== null) assert.equal(boss, was);
      if (isOrdinary(c)) assert.ok(was !== null, 'every ordinary card has its boss when the streak is due');
    });
  }
});

test('about half of ordinary cards have a boss, planet cards among them (PR 2)', () => {
  let ordinary = 0, bossy = 0, planets = 0;
  for (const { run, cards } of ALL) {
    if (run.bossless >= BOSSLESS_MAX) continue;
    for (const c of cards.filter(isOrdinary)) {
      ordinary++;
      if (c.boss) bossy++;
      if (c.planet) planets++;
    }
  }
  assert.ok(planets > 20, `${planets} planet cards`);
  assert.ok(bossy / ordinary > 0.44 && bossy / ordinary < 0.56, `${bossy} of ${ordinary}`);
});

test('bossSector: an ordinary sector (solo or a squadron\'s) with a boss; never a capital raid, a fleet battle or an objective', () => {
  const card = { boss: 'carrier', mix: SOLO, capital: null, battle: null };
  assert.ok(bossSector(card));
  assert.ok(!bossSector({ ...card, boss: null }));
  assert.ok(!bossSector({ ...card, capital: 'meridian' }));
  assert.ok(!bossSector({ ...card, battle: { rival: 'compact' } }));
  assert.ok(!bossSector({ ...card, mix: { kind: 'escort', wing: 0 } }));
  assert.ok(bossSector({ ...card, mix: { kind: 'squadron', role: 'attack', wing: 3 } }));
});

test('the run counts its boss-less ordinary sectors in a row: a boss, a capital raid or a fleet battle starts it over, an objective leaves it', () => {
  const run = { ...createRun(5), bossless: 1 };
  const card = { ...routeCards(run)[0], planet: false, boss: 'carrier', mix: SOLO, capital: null, battle: null, twist: null };
  const after = (c) => advanceRun(run, leaving(run), c).bossless;
  assert.equal(after(card), 0, 'a boss sector');
  assert.equal(after({ ...card, boss: null }), 2, 'a boss-less ordinary sector');
  assert.equal(after({ ...card, boss: null, mix: { kind: 'squadron', role: 'attack', wing: 3 } }), 2, "a boss-less squadron's");
  assert.equal(after({ ...card, boss: null, capital: 'meridian' }), 0, 'a capital raid ends on a capital');
  assert.equal(after({ ...card, boss: null, battle: { rival: 'compact' } }), 0, 'a fleet battle ends on one');
  assert.equal(after({ ...card, boss: null, mix: { kind: 'intercept', wing: 0 } }), 1, 'an objective leaves it');
  assert.equal(advanceRun({ ...run, bossless: undefined }, leaving(run), { ...card, boss: null }).bossless, 1, 'a run without the count reads 0');
});

test('never three boss-less ordinary sectors in a row, choosing a boss-less card whenever one is offered', () => {
  let longest = 0, streaks = 0;
  for (let seed = 1; seed <= 60; seed++) {
    let run = createRun(seed), row = 0;
    for (let k = 2; k <= 14; k++) {
      const cards = routeCards(run);
      const pick = cards.find((c) => isOrdinary(c) && !c.boss) ?? cards.find(isOrdinary) ?? cards[0];
      run = advanceRun(run, leaving(run), pick);
      row = isOrdinary(pick) ? (pick.boss ? 0 : row + 1) : isObjective(pick.mix) || pick.front ? row : 0; // (a battle on the ground leaves the row, fronts.test.js)
      assert.equal(run.bossless, row);
      if (row === BOSSLESS_MAX) streaks++;
      longest = Math.max(longest, row);
    }
  }
  assert.equal(longest, BOSSLESS_MAX);
  assert.ok(streaks > 10, `${streaks} streaks reached`);
});

// §2: the final wave.
const lastOf = (waves) => waves[waves.length - 1];
const weightOf = (groups) => groups.reduce((n, g) => n + g.count * (WAVE_WEIGHT[g.role] ?? 1), 0);
const plan = (seed, s, env, options = {}) => planWaves(createRng(seed).fork('waves'), s, env, {
  eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'), ...options,
});

test("FINALE_SCALE is the owner's 1.25 (the design's amendment), within the spec's 1.3 and its floor of 1.15", () => {
  assert.equal(FINALE_SCALE, 1.25);
});

test('a finale is the same sector but its last wave: FINALE_SCALE times its size, after the squadron\'s weight', () => {
  for (const s of [1, 3, 6, 9, 12, 15]) {
    for (const mix of [null, { kind: 'squadron', role: 'attack', wing: 3 }]) {
      for (let seed = 0; seed < 20; seed++) {
        const base = plan(seed, s, null, { mix }), finale = plan(seed, s, null, { mix, finale: true });
        assert.equal(finale.length, base.length);
        assert.deepEqual(finale.slice(0, -1), base.slice(0, -1), 'the earlier waves untouched');
        const want = Math.round(FINALE_SCALE * waveScale(mix) * waveSize(s, waveCount(s) - 1));
        assert.equal(weightOf(lastOf(finale)), want, `sector ${s} seed ${seed}`);
      }
    }
  }
});

test('a finale is led by an elite from sector 1, kitted, one only where the odds brought none', () => {
  for (const s of [1, 2, 3, 6, 12]) {
    for (let seed = 0; seed < 30; seed++) {
      const base = plan(seed, s, 'belt'), finale = plan(seed, s, 'belt', { finale: true });
      const leads = lastOf(finale).filter((g) => g.lead), had = lastOf(base).filter((g) => g.lead).length;
      assert.ok(leads.length >= 1, `sector ${s} seed ${seed}: no lead`);
      assert.equal(leads.length, Math.max(1, had), `sector ${s} seed ${seed}: one added only where none came`);
      for (const g of leads) assert.ok(Object.hasOwn(KITS, g.role) && g.kit, 'a kit role, carrying its kit');
      // The lead the finale was given is marked as the finale's (it pays as a plain ship: run.js FINALE_PAY); one the
      // odds brought is not, and nothing else is.
      assert.deepEqual(finale.flat().filter((g) => g.finale), had === 0 ? leads : [], `sector ${s} seed ${seed}: the finale's own lead marked`);
    }
  }
});

test("a boss-less sector's final wave pays a normal wave's worth: FINALE_PAY of its ships' points, one over FINALE_SCALE", () => {
  assert.equal(FINALE_PAY, 1 / FINALE_SCALE);
});

test('with the elite twist the finale is the elite wave: ELITE_SHARE of its size, every group elite, no lead', () => {
  for (const s of [2, 6, 12]) {
    for (let seed = 0; seed < 20; seed++) {
      const last = lastOf(plan(seed, s, null, { twist: 'elite', finale: true }));
      assert.equal(weightOf(last), Math.round(ELITE_SHARE * Math.round(FINALE_SCALE * waveSize(s, waveCount(s) - 1))));
      assert.ok(last.every((g) => g.elite && !g.lead));
    }
  }
});

test("Bloom space's finale: its last wave scaled as its sizes swing, the rest as they were", () => {
  const territory = { kind: 'rival', sides: ['bloom'] };
  for (let seed = 0; seed < 20; seed++) {
    const base = plan(seed, 9, null, { territory, sideRng: createRng(seed).fork('wave sides') });
    const finale = plan(seed, 9, null, { territory, sideRng: createRng(seed).fork('wave sides'), finale: true });
    assert.deepEqual(finale.slice(0, -1), base.slice(0, -1));
    const own = (groups) => weightOf(groups.filter((g) => g.role !== 'rider'));
    assert.ok(Math.abs(own(lastOf(finale)) - FINALE_SCALE * own(lastOf(base))) <= 1, `seed ${seed}: ${own(lastOf(finale))} against ${own(lastOf(base))}`);
  }
});

// From the card to the world: a card's boss reaches the sim through advanceRun and sectorOptions, and only an ordinary
// sector that is not a planet's ends on a finale (world.js createSim): a raid's, a battle's or an objective's
// `boss: null` plans no finale, and a planet's ends on its surface (PR 2: see planetflow.test.js).
test('a boss-less card flown ends on a finale only when it is an ordinary sector, not a planet\'s (that ends on its surface); a boss card never does', () => {
  const ship = shipStats({ ...startingProgress(1), side: 'compact' });
  const kinds = { finale: 0, boss: 0, raid: 0, battle: 0, objective: 0, planet: 0 };
  const kindOf = (c) => (c.capital ? 'raid' : c.battle ? 'battle' : isObjective(c.mix) ? 'objective' : c.planet ? 'planet' : c.boss ? 'boss' : 'finale');
  for (const { run, cards } of ALL) {
    for (const drawnCard of cards) {
      const kind = kindOf(drawnCard);
      const card = drawnCard;
      if (kinds[kind] >= 2 || (kind !== 'boss' && card.boss)) continue; // a couple of each; the kinds but a boss sector boss-less
      kinds[kind]++;
      const next = advanceRun(run, leaving(run), card);
      const sim = createSim({ ...sectorOptions(next), ship });
      assert.equal(sim.finale, kind === 'finale', `${kind}, sector ${next.sector}`);
      assert.equal(sim.endsOnSurface, kind === 'planet', `${kind}, sector ${next.sector}`);
    }
  }
  for (const [kind, n] of Object.entries(kinds)) assert.equal(n, 2, `two ${kind} cards met`);
});
