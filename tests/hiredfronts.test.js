// A pilot of no side hired for a battle on the ground (the ground war design, §11): who pays in each kind of space, that the card,
// the map's mark and the battle say the same, that both navies' sides are fought to the end, and what it leaves on the save.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FRONT_FROM, FRONT_GROUNDS, FRONT_ODDS, FRONT_WAVES, frontOn } from '../src/sim/fronts.js';
import { bloomIn, fillTerritory } from '../src/sim/territory.js';
import { createRng } from '../src/core/rng.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { startingProgress } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS as tuning } from '../src/sim/tuning.js';
import { cardLines } from '../src/ui/routemodel.js';
import { symbolOf } from '../src/ui/mapsymbols.js';
import { flyFront } from './warpilots.js';
import { clearSky, warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const NAVIES = ['compact', 'hegemony'];
const other = (navy) => NAVIES.find((id) => id !== navy);
const SHORT = { compact: 'COMPACT', hegemony: 'HEGEMONY' };

/** Every card a pilot of no side is offered over `seeds` runs of 12 sectors. */
function offered(seeds) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) {
    let run = createRun(seed);
    for (let n = 0; n < 12; n++) {
      const cards = routeCards(run), k = run.sector + 1;
      out.push(...cards.map((card) => ({ run, k, card })));
      const i = seed % cards.length, { planet, boss, mix, territory, sectorSeed, front, battle, capital } = cards[i];
      run = { ...run, planet, boss, mix, territory, sectorSeed, front, battle, capital, route: [...run.route, i], sector: k, lastPlanet: planet ? k : run.lastPlanet };
    }
  }
  return out;
}

test('in a navy’s space the other navy hires you to attack it; on their border and in open space, either does, both pushing', () => {
  const seen = { rival: new Set(), border: new Set(), open: new Set() };
  for (const { k, card, run } of offered(400)) {
    const { front, territory } = card;
    if (!front) continue;
    assert.ok(k >= FRONT_FROM && FRONT_GROUNDS.includes(card.biome) && !bloomIn(territory), 'where a navy pilot could have one');
    assert.deepEqual([card.boss, card.spaceWaves, front.theirs], [null, FRONT_WAVES, other(front.hired)]);
    assert.equal(front.role, territory.kind === 'rival' ? 'attack' : 'push');
    if (territory.kind === 'rival') assert.equal(front.hired, other(territory.sides[0]));
    seen[territory.kind].add(front.hired);
    assert.deepEqual(routeCards(run).find((c) => c.sectorSeed === card.sectorSeed).front, front, 'and the same again from the same seed');
  }
  for (const [kind, hirers] of Object.entries(seen)) assert.deepEqual([...hirers].sort(), NAVIES, `${kind}: both navies hire`);
});

test('the odds are their own, the same in every space, so that one planet in three has a battle as for a navy pilot; and none where the Bloom is', () => {
  const rng = () => createRng(7).fork('x'), at = { k: 5, side: null };
  const card = (slot) => ({ planet: true, biome: 'desert', territory: fillTerritory(slot, null, 'compact') });
  for (const slot of ['bloomBorder', 'incursion']) assert.equal(frontOn(rng(), card(slot), at), null);
  const share = (side, territory) => { let n = 0; const draws = createRng(3); for (let i = 0; i < 2000; i++) if (frontOn(draws, { planet: true, biome: 'desert', territory }, { k: 5, side })) n++; return n / 2000; };
  for (const slot of ['rival1', 'rival2', 'border', 'open']) assert.ok(Math.abs(share(null, card(slot).territory) - FRONT_ODDS.hired) < 0.03, slot);
  const planets = offered(300).filter(({ card: c }) => c.planet), met = planets.filter(({ card: c }) => c.front).length / planets.length;
  assert.ok(met > 0.28 && met < 0.38, `${met.toFixed(3)} of their planets`);
});

test('the card says who pays, and the card, the map’s mark and the battle are of that navy', () => {
  const done = new Set();
  for (const { run, k, card } of offered(200)) {
    const { front } = card, key = front && `${front.hired} ${card.territory.kind}`;
    if (!front || done.has(key) || card.twist) continue;
    done.add(key);
    const line = cardLines(card, k, false).find((l) => l.kind === 'front').text;
    assert.match(line, new RegExp(`^FRONT LINE: (ATTACK|BOTH ATTACK) · THE ${SHORT[front.hired]} PAYS UP TO `));
    const posts = (of, side) => symbolOf(of, side).pieces.filter((p) => 'post' in p);
    assert.deepEqual(posts(card, null), posts({ ...card, front: { theirs: front.theirs, role: front.role } }, front.hired), 'the posts under it as a pilot of that navy is shown them');
    const options = sectorOptions({ ...run, ...card, sector: k, route: [...run.route, card.index], leg: 'surface' });
    assert.equal(options.sector.front.hired, front.hired);
    const sim = createSim({ tuning, ...options }), g = sim.groundFight;
    assert.deepEqual([g.yours, g.theirs, sim.player.side], [front.hired, front.theirs, front.hired]);
    assert.equal(sim.ship.side, null, 'your ship is as it is');
  }
  assert.equal(done.size, 6, [...done].join());
});

test('hired, your army’s guns, vehicles and fliers are on your side, and theirs are not', () => {
  for (const hired of NAVIES) {
    const sim = warSim({ sector: 8, hired }), g = sim.groundFight;
    for (let i = 0; i < 40 / DT; i++) sim.step(DT, controls(sim));
    const of = sim.enemies.filter((e) => e.alive && g.sideOf(e.id));
    assert.ok(of.some((e) => e.side === hired) && of.some((e) => e.side !== hired), 'both armies are there');
    for (const e of of) assert.equal(e.friendly, e.side === hired, `${e.role} of the ${e.side}`);
  }
});

test('…and you win it or lose it as a navy pilot does: both navies, an attack and a push', () => {
  for (const [seed, role] of [[1, 'attack'], [2, 'attack'], [1, 'push'], [2, 'push']]) {
    const r = flyFront({ role, seed, sector: 5, hands: 'good', hired: true });
    assert.ok(r.won && !r.stuck, `${role} ${seed}: ${JSON.stringify({ won: r.won, died: r.died, stuck: r.stuck })}`);
    assert.ok(r.army > 0 && r.paid > 0);
  }
});

test('the sector settles: the ground battles and the sector count, and no side, standing or line of the war comes of it', () => {
  const progress = startingProgress(1), found = offered(40).find(({ card }) => card.front && card.mix.kind === 'solo' && !card.twist);
  const run = { ...found.run, ...found.card, sector: found.k, route: [...found.run.route, found.card.index], leg: 'surface' };
  assert.equal(run.war.line, null);
  for (const [won, hold] of [[true, run.front.hired], [false, run.front.theirs]]) {
    const sim = createSim({ tuning, ...sectorOptions(run) });
    const fly = () => { for (let i = 0; i < 20; i++) { sim.player.flight.position.y = 900; sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); } };
    fly();
    for (const p of sim.groundFight.places) p.side = hold;
    clearSky(sim.groundFight); // (won, it is over only once nobody of theirs flies)
    fly();
    assert.equal(sim.groundFight.over, won ? 'won' : 'lost');
    const { summary, progress: after } = endRun(run, sim, progress);
    assert.deepEqual(summary.fronts, won ? { won: 1, lost: 0 } : { won: 0, lost: 1 });
    assert.deepEqual([after.standing, after.side, summary.standing], [progress.standing, null, null]);
    assert.equal(after.war.campaign?.line, progress.war.campaign?.line);
    if (won) assert.deepEqual([advanceRun(run, sim, routeCards(run)[0]).fronts, sim.cleared], [{ won: 1, lost: 0 }, true]);
  }
});

test('your army’s dropships are as strong as a navy pilot’s own', () => {
  for (const hired of NAVIES) {
    const first = (how) => {
      const sim = warSim({ sector: 8, forces: null, ...how }), g = sim.groundFight, seen = new Map();
      for (let i = 0; i < 200 / DT && !seen.has('dropship'); i++) {
        sim.step(DT, controls(sim));
        for (const e of sim.enemies) if (g.sideOf(e.id) === hired && !e.grounded && !seen.has(e.role)) seen.set(e.role, [e.ai.power, e.dmg.hullMax]);
      }
      return seen;
    };
    const navy = first({ side: hired }), mine = first({ hired });
    assert.ok(navy.has('dropship'), 'one came');
    assert.deepEqual(mine.get('dropship'), navy.get('dropship'));
  }
});

test('their great walker is marked as theirs, whoever’s the space is', () => {
  for (const hired of NAVIES) {
    const sim = warSim({ sector: 8, walker: true, hired });
    assert.equal(sim.walker.core.side, other(hired));
  }
});
