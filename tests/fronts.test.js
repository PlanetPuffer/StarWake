// A battle on the ground met in a run (src/sim/fronts.js; the ground war design, §9): which planet has one, the sector it is, and what it pays and counts for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, Matrix4 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ATMOSPHERE_SHELL } from '../src/gen/scene.js';
import { CLEAR_BONUS, FLAWLESS_BONUS, createSim } from '../src/sim/world.js';
import { BOSSLESS_MAX, SECTOR_CREDITS, advanceRun, createRun, endRun, foldLeg, masteryGained, mergeSummary, restartSector, routeCards, runCredits, sectorOptions } from '../src/sim/run.js';
import { FRONT_FROM, FRONT_GROUNDS, FRONT_ODDS, FRONT_WAVES, FRONT_WIN, frontOn, frontPay, frontRole } from '../src/sim/fronts.js';
import { bossPay } from '../src/sim/bosspay.js';
import { unitPoints } from '../src/sim/warunits.js';
import { worthOf } from '../src/sim/warend.js';
import { MOVES } from '../src/sim/campaign.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { fillTerritory } from '../src/sim/territory.js';
import { summaryModel } from '../src/ui/summarymodel.js';
import { clearSky } from './groundwarkit.js';
import { DT, controls, killPlayer } from './simkit.js';

const NAVIES = ['compact', 'hegemony'], other = { compact: 'hegemony', hegemony: 'compact' };
const fresh = (seed, side) => createRun(seed, [], 'wayfarer', side, {}, 0);
/** Every card dealt to `side` over `seeds` runs of `sectors` sectors, the first of each deal taken: `[card, run]`. */
function* dealt(side, seeds, sectors = 8) {
  for (let seed = 1; seed <= seeds; seed++) {
    let run = fresh(seed, side);
    while (run.sector < sectors) {
      const cards = routeCards(run);
      for (const card of cards) yield [card, run];
      const { planet, boss, mix, territory, sectorSeed, front, battle, capital } = cards[seed % cards.length];
      run = { ...run, planet, boss, mix, territory, sectorSeed, front, battle, capital, route: [...run.route, seed % cards.length], sector: run.sector + 1, lastPlanet: run.planet ? run.sector : run.lastPlanet };
    }
  }
}

test('what a pilot does there goes by whose space it is: the Bloom has no part in it, and a pilot of no side is hired (tests/hiredfronts.test.js)', () => {
  const by = (slot, side = 'compact') => frontRole(fillTerritory(slot, side, 'hegemony'), side);
  assert.deepEqual(['rival1', 'open', 'yours', 'rival2', 'border', 'bloomBorder'].map((s) => by(s)), ['attack', 'push', 'defend', null, null, null]);
  assert.deepEqual(['rival1', 'rival2', 'open', 'border', 'bloomBorder', 'incursion'].map((s) => by(s, null)), ['attack', 'attack', 'push', 'push', null, null]);
  assert.equal(by('rival1', 'bloom'), null);
});

test('about two in three of the rival\'s planets with the ground for one have a battle, one in three in open space, and none in your own till a defence is made', () => {
  const met = { rival: [0, 0], open: [0, 0], yours: [0, 0] };
  for (const side of NAVIES) for (const [card, run] of dealt(side, 700)) {
    const k = run.sector + 1, { front } = card;
    assert.notEqual(front, undefined, 'every card says');
    if (front) {
      assert.ok(k >= FRONT_FROM && card.planet && FRONT_GROUNDS.includes(card.biome));
      assert.deepEqual([card.boss, card.spaceWaves, front.theirs], [null, FRONT_WAVES, other[side]], 'two waves above, no boss');
      assert.ok(!card.battle && !card.capital && !card.mix.duel);
    }
    if (k < FRONT_FROM || !FRONT_GROUNDS.includes(card.biome) || !frontRole(card.territory, side)) { assert.equal(front, null); continue; }
    const at = met[card.territory.kind];
    at[0]++;
    if (front) at[1]++;
  }
  const near = ([n, had], odds) => assert.ok(n > 60 && Math.abs(had / n - odds) < 0.12, `${had} of ${n}, for ${odds}`);
  near(met.rival, FRONT_ODDS.attack);
  near(met.open, FRONT_ODDS.push);
  assert.ok(met.yours[0] > 0 && met.yours[1] === 0);
});

test('a run owed a boss gets it: no battle in place of it', () => {
  let n = 0;
  for (const [card, run] of dealt('compact', 400, 6)) {
    if (!card.front) continue;
    n++;
    const same = routeCards({ ...run, bossless: BOSSLESS_MAX })[card.index];
    assert.equal(same.front, null);
    assert.ok(same.boss);
  }
  assert.ok(n > 20);
});

test('it is drawn by one number of the card\'s own: nothing else is asked', () => {
  const card = { planet: true, biome: 'desert', territory: fillTerritory('rival1', 'compact') }, at = { k: 3, side: 'compact' };
  const rng = (v) => { let n = 0; return { chance: (p) => { n++; return v < p; }, get drawn() { return n; } }; };
  const low = rng(0.1), high = rng(0.99);
  assert.deepEqual(frontOn(low, card, at), { theirs: 'hegemony', role: 'attack' });
  assert.equal(frontOn(high, card, at), null);
  assert.deepEqual([low.drawn, high.drawn], [1, 1]);
  assert.equal(frontOn(createRng(1), { ...card, biome: 'ocean' }, at), null);
  assert.equal(frontOn(createRng(1), card, { ...at, k: 2 }), null);
});

test('it pays one and a half middle bosses at the most', () => {
  assert.deepEqual([3, 5, 8].map(frontPay), [488, 675, 1200]);
  assert.ok(Math.abs(frontPay(12) - 1900) <= 2);
  assert.ok(frontPay(5) > bossPay('ironmaw', 5));
});

/** A run of `side` in sector 3 or later whose card holds a battle of `role`, gone there; the boss-less sectors before it `bossless`. */
function runTo(role, side = 'compact', bossless = 1) {
  for (let seed = 1; seed < 4000; seed++) {
    const run = { ...fresh(seed, side), sector: 2, bossless }, card = routeCards(run).find((c) => c.front?.role === role && !c.twist && c.mix.kind === 'solo');
    if (card) return advanceRun(run, simOf({ ...run, planet: false }), card);
  }
  throw new Error(`no ${role}`);
}
const shipOf = ({ side }) => shipStats({ ship: 'wayfarer', shipSeed: 0, fleet: {}, mastery: {}, side, standing: {} });
const simOf = (run) => createSim({ ship: shipOf(run), ...sectorOptions(run) });
const build = (run) => { const sim = simOf(run); sim.invincible = true; return sim; };
const has = (type) => (e) => e.type === type;
function fly(sim, seconds, until = () => false, each = () => {}) {
  const all = [];
  for (let i = 0; i < seconds / DT && !until(all); i++) { each(i); sim.step(DT, controls(sim)); all.push(...sim.drainEvents()); }
  return all;
}
const facing = (from, dir) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, from.clone().add(dir), new Vector3(0, 1, 0)));
/** Through the fight above, every foe shot down as it comes, and down into the air; the run on the ground. */
function down(run) {
  const sim = build(run), snipe = (e) => sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 3, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const all = fly(sim, 150, () => sim.phase === 'descend', (i) => { if (i % 15 === 0) for (const e of sim.enemies) if (e.alive) snipe(e); });
  assert.equal(sim.phase, 'descend');
  const p = sim.plan.planets[sim.plan.descent], c = new Vector3(...p.pos), out = c.clone().negate().normalize(), f = sim.player.flight;
  f.position.copy(c).addScaledVector(out, p.radius * (ATMOSPHERE_SHELL + 0.02));
  f.quaternion.copy(facing(f.position, out.clone().negate()));
  all.push(...fly(sim, 3, (evs) => evs.some(has('atmosphere')), () => f.velocity.copy(out).multiplyScalar(-80)));
  assert.ok(all.some(has('atmosphere')));
  return { sim, all, run: foldLeg(run, sim, 'surface') };
}
/** `sim`'s battle a moment under way, high over it, then every place whoever's `side` it is, and nobody of theirs left in the air (won, it waits for them: frontsky.test.js). */
function ends(sim, side) {
  const g = sim.groundFight, { at } = g.field, stay = () => { sim.player.flight.position.set(at.x(0, 0), 900, at.z(0, 0)); sim.player.flight.velocity.set(0, 0, 0); };
  fly(sim, 1, undefined, stay);
  for (const p of g.places) p.side = side;
  clearSky(g);
  const score = sim.score, drops = sim.pickups.length;
  return { all: fly(sim, 0.2, undefined, stay), score, dropped: () => sim.pickups.length - drops };
}

test('a sector with one has two waves above the planet, then the battle on the ground, by its role and with their walker', () => {
  const run = runTo('attack'), { sim: above, all, run: under } = down(run);
  assert.deepEqual([run.boss, run.spaceWaves, above.waveTotal], [null, 2, 2]);
  assert.equal(all.filter(has('waveClear')).length, 2);
  const sim = build(under);
  assert.deepEqual([sim.groundFight.role, sim.groundFight.yours, sim.groundFight.theirs], ['attack', 'compact', 'hegemony']);
  assert.equal(sim.objective, null);
  assert.equal(sectorOptions(under).sector.front.walker, true);
  assert.equal(sim.score, above.score, 'the score goes on');
});

test('won: half of its pay beside the clear, a supply drop, mastery and standing as a boss\'s sector, and the line moves as a sector of theirs does', () => {
  const run = runTo('attack'), under = { ...run, leg: 'surface' }, sim = build(under), { all, score, dropped } = ends(sim, 'compact');
  assert.equal(sim.groundFight.over, 'won');
  const clear = all.find(has('sectorClear')), n = sim.sector;
  assert.equal(clear.boss, Math.round(10 * frontPay(n) * FRONT_WIN));
  assert.equal(sim.score - score, clear.boss + CLEAR_BONUS * n + FLAWLESS_BONUS * n);
  assert.ok(sim.cleared && sim.gate && !sim.gate.hole && sim.phase === 'gate');
  assert.equal(all.filter(has('supply')).length + dropped(), 1, 'a supply drop');
  assert.equal(masteryGained(under, sim), 2);
  const next = advanceRun(under, sim, routeCards(under)[0]);
  assert.deepEqual(next.fronts, { won: 1, lost: 0 });
  assert.equal(next.war.groundWon, 1);
  assert.equal(MOVES.groundWon, MOVES.rivalCleared);
  assert.equal(next.war.rivalCleared ?? 0, 0, 'not counted twice');
});

test('a push won in open space moves the line half as far', () => {
  const run = { ...runTo('push'), leg: 'surface' }, sim = build(run);
  assert.equal(run.territory.kind, 'open');
  ends(sim, 'compact');
  assert.equal(advanceRun(run, sim, routeCards(run)[0]).war.groundPushed, 1);
  assert.equal(MOVES.groundPushed * 2, MOVES.groundWon);
});

test('lost: the gate opens and the run goes on, with no half for winning, no clear, no drop, no mastery, and the line where it was', () => {
  const run = { ...runTo('attack'), leg: 'surface' }, sim = build(run), { all, score, dropped } = ends(sim, 'hegemony');
  assert.equal(sim.groundFight.over, 'lost');
  assert.deepEqual([sim.score - score, sim.cleared, sim.phase, all.some(has('sectorClear')), all.filter(has('supply')).length + dropped()], [0, false, 'gate', false, 0]);
  assert.equal(all.filter(has('gateOpen')).length, 1);
  assert.equal(masteryGained(run, sim), 0);
  const next = advanceRun(run, sim, routeCards(run)[0]);
  assert.deepEqual([next.fronts, next.sectorsCleared, next.sector], [{ won: 0, lost: 1 }, 0, 4]);
  for (const move of Object.keys(MOVES)) assert.equal(next.war[move] ?? 0, run.war[move] ?? 0, move);
});

test('the row of sectors without a boss is as it was, whichever way it went', () => {
  for (const bossless of [0, 1]) assert.equal(runTo('attack', 'compact', bossless).bossless, bossless);
});

test('the other half is shared over what you and your wing break: all of theirs is all of it, what your army breaks pays nothing, and none of it pays points', () => {
  const run = { ...runTo('attack'), leg: 'surface' }, sim = build(run), g = sim.groundFight, half = 10 * frontPay(sim.sector) * (1 - FRONT_WIN);
  fly(sim, 0.5);
  const up = g.armies[1].driven.list.filter((v) => v.ship.alive), theirs = up.map((v) => v.ship), score = sim.score, one = half / g.reckoning.force;
  const hit = (e, owner) => { sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 3, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner, life: 1, radius: 0.6 }); fly(sim, 0.1); };
  const before = g.reckoning.broken.you;
  hit(theirs[0], 'player');
  const broke = g.reckoning.broken.you - before;
  assert.equal(broke, up[0].counts, 'it was broken by you: all that it counts for');
  assert.ok(Math.abs(sim.score - score - broke * one) <= 2, `${sim.score - score} for ${broke} at ${one}`);
  assert.equal(g.worth(), 0, 'once only');
  const now = sim.score, army = g.reckoning.broken.army;
  theirs[1].dmg.hull = 1;
  sim.groundFight.fell(theirs[1], 'enemy');
  assert.equal(g.reckoning.broken.army, army + up[1].counts);
  assert.equal(g.worth(), 0);
  assert.equal(sim.score, now);
});

test('leaving in the middle of one banks what the run earned: it is no battle won or lost, and nothing is lost by it', () => {
  const run = { ...runTo('attack'), leg: 'surface', score: 5000 }, sim = build(run);
  fly(sim, 2);
  assert.equal(sim.score, 5000);
  const { summary, run: over } = endRun(run, sim, startingProgress(1));
  assert.ok(over.over);
  assert.deepEqual([summary.fromScore, summary.sectorsCleared, summary.fronts], [500, 0, undefined]);
  assert.equal(runCredits(run, sim), summary.credits);
});

test('shot down in one the run is over as anywhere, and a battle lost is told in its books and read back from a save', () => {
  const run = { ...runTo('attack'), leg: 'surface' }, sim = build(run);
  ends(sim, 'hegemony');
  sim.invincible = false;
  killPlayer(sim);
  assert.equal(sim.player.alive, false);
  const { summary } = endRun(run, sim, startingProgress(1)), saved = mergeSummary(JSON.parse(JSON.stringify(summary)));
  assert.deepEqual(saved.fronts, { won: 0, lost: 1 });
  const rows = summaryModel(saved).details.find((s) => s.title === 'The run').rows;
  assert.deepEqual(rows.find(([label]) => label.startsWith('Ground')), ['Ground battles', '0 won, 1 lost']);
  assert.equal(mergeSummary({ ...summary, fronts: 'x' }).fronts, undefined);
});

test('leaving or shot down in the fight above one is no battle won or lost: the line, the count and the pay are where they were', () => {
  const run = { ...runTo('attack'), score: 5000 };
  for (const dies of [false, true]) {
    const sim = simOf(run);
    fly(sim, 2);
    if (dies) { killPlayer(sim); fly(sim, 4); }
    assert.equal(sim.groundFight, null);
    const { summary } = endRun(run, sim, startingProgress(1));
    assert.deepEqual([summary.fromScore, summary.sectorsCleared, summary.fronts, summary.fromSectors], [500, 0, undefined, 0]);
    assert.equal(masteryGained(run, sim), masteryGained(run, simOf(run)));
  }
});

test('shot down in the middle of one, the battle goes on without you: no pay comes and no gate opens while you are down', () => {
  const run = { ...runTo('attack'), leg: 'surface', score: 5000 }, sim = build(run);
  fly(sim, 2);
  sim.invincible = false;
  killPlayer(sim);
  const all = fly(sim, 6);
  assert.deepEqual([sim.groundFight.over, sim.score, sim.gate, all.some(has('sectorClear'))], [null, 5000, null, false]);
  assert.equal(endRun(run, sim, startingProgress(1)).summary.fronts, undefined);
  for (const p of sim.groundFight.places) p.side = 'compact'; // (your army takes the last of them without you)
  fly(sim, 3);
  assert.equal(sim.groundFight.over, null);
});

test('from sector 8 their command crawler and its guard are paid by their share like all else of theirs, as the guide says', () => {
  const run = { ...runTo('attack'), leg: 'surface', sector: 8 }, sim = createSim({ ship: shipOf(run), ...sectorOptions(run), sector: { ...sectorOptions(run).sector, number: 8, curve: 8 } }), g = sim.groundFight;
  const crawler = g.crawlers[1];
  for (const { ship } of [crawler.v, ...crawler.guard]) {
    const before = g.reckoning.broken.you;
    g.fell(ship, 'player');
    assert.ok(ship.byShare && g.reckoning.broken.you > before, ship.plan.design);
  }
  assert.equal(unitPoints('commandcrawler', 8), Math.round((10 * frontPay(8) * (1 - FRONT_WIN) * worthOf('crawler')) / g.reckoning.force));
});

test('the sector begun again is the same battle, and its fight above is flown again', () => {
  const run = runTo('attack'), { run: under } = down(run), again = restartSector(under, {});
  assert.deepEqual([again.leg, again.front, again.spaceWaves, again.score], ['space', run.front, 2, run.score]);
  assert.equal(simOf(again).waveTotal, 2);
});

test('SECTOR_CREDITS come only with a battle won', () => {
  const run = { ...runTo('attack'), leg: 'surface' };
  for (const [side, paid] of [['compact', SECTOR_CREDITS], ['hegemony', 0]]) {
    const sim = build(run);
    ends(sim, side);
    assert.equal(endRun(run, sim, startingProgress(1)).summary.fromSectors, paid);
  }
});
