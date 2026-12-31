// Rogue space on the route (src/sim/roguecard.js, run.js offerRogues; the rogue sector design, §1): when it is dealt and in place of what, that nothing
// else on a route moves for it, and the sector it makes: its three layers, for each side's pilot. `tests/tools/rogueruns.mjs` holds the deals against another checkout's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROGUE_SPACE } from '../src/gen/scene.js';
import { SHORE } from '../src/gen/terrain.js';
import { bossPay } from '../src/sim/bosspay.js';
import { ROGUE_BOSS, ROGUE_FROM, ROGUE_ODDS, ROGUE_WAVES, givesWay, wayPast } from '../src/sim/roguecard.js';
import { ROGUE_PAY, ROGUE_WATCH, WAVE_CAP, watchOdds, advanceRun, attackBeside, bossPool, createRun, curveAfter, deadShipAt, foldLeg, isOrdinary, masteryGained, planWaves, restartSector, routeCards, sectorOptions, snared } from '../src/sim/run.js';
import { createRng } from '../src/core/rng.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { ROGUE_HELD, bloomHeld, fillTerritory, raiderSide, rogueHeld } from '../src/sim/territory.js';
import { ROGUE_BOUNTY } from '../src/sim/sides.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { redraw } from '../src/sim/storyrelics.js';
import { ELITE_POINTS, MAX_ENEMIES, POINTS, createSim } from '../src/sim/world.js';
import { cardLines } from '../src/ui/routemodel.js';
import { THREAT, soak } from './curvekit.js';
import { DT, controls, shoot } from './simkit.js';
import { squadronSim } from './handskit.js';
import { newsSaid } from './messagekit.js';

const PILOTS = ['compact', 'hegemony', 'bloom', null];
const fresh = (seed, side = 'compact', voyage = null) => createRun(seed, [], 'wayfarer', side, {}, side && side !== 'bloom' ? 0 : null, [], [], '', null, null, [], undefined, voyage);
/** `run` on by `card`, nothing flown: what a sim that did nothing hands on. */
const NOTHING = { cleared: true, score: 0, kills: 0, defeated: {}, elites: {}, sideDefeats: {}, bounty: 0, rescue: 0, chips: 0, stowed: {}, ship: { warpRepair: 0 }, plan: { environment: 'belt' }, player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0 } };
const on = (run, card) => advanceRun(run, NOTHING, card);
/** Every deal of `seeds` runs of `side` to sector `sectors`, a card taken by turns, or as `take` says: `[cards, run]`. */
function* deals(side, seeds, { sectors = 12, take = (cards, run, seed) => cards[(seed + run.sector) % cards.length], voyage = null } = {}) {
  for (let seed = 1; seed <= seeds; seed++) for (let run = fresh(seed, side, voyage); run.sector < sectors;) {
    const cards = routeCards(run);
    yield [cards, run];
    run = on(run, take(cards, run, seed));
  }
}
/** `run`'s sector as it stands, its pilot's side with it. */
const flownBy = (run) => createSim({ ...sectorOptions(run), ship: { ...BASE_SHIP, side: run.side } });
const rogueOf = (cards) => cards.find((c) => rogueHeld(c.territory));
/** The first run of `side` whose route has it, `[run, card]`; `down`: over the shore, or its space alone. */
function met(side, down = true, from = 1) {
  for (let seed = from; seed < from + 400; seed++) for (let run = fresh(seed, side); run.sector < 12;) {
    const cards = routeCards(run), card = rogueOf(cards);
    if (card && card.planet === down) return [run, card];
    run = on(run, cards[0]);
  }
  throw new Error('none dealt');
}

test('from sector 5, about one route in four that may have one, once a run, taken or passed, and always beside another way on', () => {
  let could = 0, dealt = 0;
  for (const side of PILOTS) {
    let last = null, had = 0;
    for (const [cards, run] of deals(side, 220)) {
      const k = run.sector + 1, all = cards.filter((c) => rogueHeld(c.territory)), at = `${side} ${run.seed} sector ${k}`;
      if (last !== run.seed) { last = run.seed; had = 0; }
      assert.ok(all.length <= 1, at);
      assert.equal(run.rogueOffered, had > 0, at);
      if (all.length) {
        had += 1;
        assert.ok(k >= ROGUE_FROM && had === 1, at);
        assert.ok(cards.some((c) => c !== all[0] && isOrdinary(c) && !bloomHeld(c.territory)), `${at}: another way on, an ordinary one`);
      }
      if (k < ROGUE_FROM || (had && !all.length)) continue;
      const before = routeCards({ ...run, rogueOffered: true });
      if (!before.some((c) => givesWay(c) && before.some((o) => o !== c && wayPast(o)))) { assert.equal(all.length, 0, at); continue; }
      could += 1;
      dealt += all.length;
    }
  }
  assert.ok(could > 1000 && Math.abs(dealt / could - ROGUE_ODDS) < 0.035, `${dealt} of ${could}`);
});

test('nothing else on a route moves for it: every other card is the same to the last field, and where none is dealt the whole route is', () => {
  let held = 0, without = 0;
  for (const side of PILOTS) for (const [cards, run] of deals(side, 150)) {
    const before = routeCards({ ...run, rogueOffered: true }), card = rogueOf(cards);
    if (!card) { without += 1; assert.deepEqual(cards, before); continue; }
    held += 1;
    cards.forEach((c, i) => { if (c !== card) assert.deepEqual(c, { ...before[i], rogueOffered: true }); });
    const { environment, territory, planet, biome, spaceWaves, boss, twist, rogueOffered, ...same } = card, was = before[card.index];
    assert.deepEqual({ ...was, ...same }, was, 'its seed, its place and the rest are the card\'s it stands for');
    assert.ok(givesWay(was) && isOrdinary(was));
  }
  assert.ok(held > 150 && without > 1000, `${held} ${without}`);
});

test('what it is: rogue ground, over the shore wherever a planet may come, with its own boss, and no twist, trap or dead ship', () => {
  let down = 0, alone = 0;
  for (const side of PILOTS) for (const [cards, run] of deals(side, 150)) {
    const c = rogueOf(cards);
    if (!c) continue;
    assert.equal(c.environment, ROGUE_SPACE);
    assert.equal(raiderSide(c.territory), 'rogue');
    assert.equal(c.boss, ROGUE_BOSS, 'its own boss, always');
    assert.ok(cards.every((o) => o === c || o.boss !== ROGUE_BOSS) && !bossPool(99).includes(ROGUE_BOSS), 'and on no other card');
    assert.deepEqual([c.twist, c.front, c.capital, c.battle], [null, null, null, null]);
    assert.deepEqual([c.biome, c.spaceWaves], c.planet ? [SHORE, ROGUE_WAVES] : [null, null]);
    assert.equal(c.planet, !run.planet, 'never two planets running');
    assert.ok(!snared(run, c) && !deadShipAt(run, c));
    const next = on(run, c);
    assert.deepEqual([next.rogue, next.rogueOffered, next.bossless], [true, true, 0]);
    assert.equal(on(next, routeCards(next)[0]).rogue, false, 'and the sector after it is none');
    if (c.planet) down += 1; else alone += 1;
  }
  assert.ok(down > 50 && alone > 15, `${down} ${alone}`);
});

test('her fall counts as a boss downed', () => {
  const [before, card] = met('compact'), run = on(before, card), sim = { ...NOTHING, cleared: false };
  assert.equal(masteryGained(run, { ...sim, defeated: { [ROGUE_BOSS]: 1 } }) - masteryGained(run, sim), 1);
});

test('no story sector is taken for it, and with only that beside a card none is dealt', () => {
  const voyage = { heard: 4, done: 0, rank: 2 }; // the first beacon's chapter is due
  let story = 0, both = 0;
  for (const [cards, run] of deals('compact', 200, { voyage, take: (cards) => cards.find((c) => c.mix.kind !== 'beacon') })) {
    const before = routeCards({ ...run, rogueOffered: true });
    const at = before.findIndex((c) => c.mix.kind === 'beacon');
    if (at < 0) continue;
    story += 1;
    assert.equal(cards[at].mix.kind, 'beacon');
    if (rogueOf(cards)) { both += 1; assert.ok(cards.length > 2); }
  }
  assert.ok(story > 100 && both > 0, `${story} ${both}`);
});

test('redrawn with the gate key, a route that held it has offered it: no card of the run does again', () => {
  let redrawn = 0;
  for (let seed = 1; seed <= 150; seed++) for (let run = fresh(seed, 'compact', { heard: 4, done: 1, rank: 2, relic: 'gatekey' }), had = false; run.sector < 12;) {
    let cards = routeCards(run);
    assert.ok(!had || !rogueOf(cards), `${seed}`);
    if (rogueOf(cards) && !had) {
      had = true;
      redrawn += 1;
      run = redraw(run, cards);
      cards = routeCards(run);
      assert.equal(rogueOf(cards), undefined);
    }
    run = on(run, cards[0]);
  }
  assert.ok(redrawn > 60, `${redrawn}`);
});

test('begun again it is still rogue space, and with other ground given it is not', () => {
  const [before, card] = met('compact'), run = on(before, card), again = restartSector(run, {});
  assert.deepEqual([again.rogue, again.territory.kind, sectorOptions(again).environment], [true, 'rogue', ROGUE_SPACE]);
  assert.equal(restartSector(run, { territory: { kind: 'open', sides: ['rogue'] } }).rogue, false);
});

test('a run that begins at sector 4 or later has come by none, and an attack on the base taken beside one counts it as offered', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const run = fresh(seed);
    assert.equal(rogueOf(routeCards({ ...run, sector: 6, skipped: 7 })), undefined);
  }
  const [run] = met('compact'), cards = routeCards(run), attack = { fight: {}, battleOffered: false };
  assert.equal(attackBeside({ ...run, attack }, cards).rogueOffered, true);
  assert.equal('rogueOffered' in attackBeside({ ...run, attack }, cards.map(({ rogueOffered, ...c }) => c)), false);
});

test('its three layers, for each side\'s pilot: the wrecks with two waves, the shore with its yards, and the boss over it all', () => {
  for (const side of PILOTS) {
    const [before, card] = met(side), space = on(before, card), sim = flownBy(space), at = `${side}`;
    assert.deepEqual([sim.plan.environment, sim.waves.length, sim.stage, sim.raiders, Boolean(sim.gangs)], [ROGUE_SPACE, ROGUE_WAVES, 'space', 'rogue', true], at);
    assert.ok(sim.waves.flat().every((g) => (g.side ?? 'rogue') === 'rogue'), at);
    assert.equal(sim.plan.planets[sim.plan.descent].type, SHORE);
    const down = foldLeg(space, sim, 'surface'), ground = flownBy(down);
    assert.deepEqual([ground.terrain.plan.biome, ground.yards !== null, ground.front, ground.raiders], [SHORE, true, null, 'rogue'], at);
    const up = foldLeg(down, ground, 'orbit'), over = flownBy(up);
    assert.deepEqual([over.plan.environment, over.phase, over.plan.seed], [ROGUE_SPACE, 'boss', sim.plan.seed], at);
    for (const s of [sim, ground, over]) for (let i = 0; i < 30; i++) s.step(DT, controls(s));
    assert.deepEqual(over.plan.litter.ships.map((s) => s.pieces.length), sim.plan.litter.ships.map((s) => s.pieces.length), 'the space it left');
  }
});

test('the world under it pulls nobody down and shuts nobody out: a ship left alone keeps its way, and the waves come and end in the way down', () => {
  for (const side of PILOTS) {
    const [before, card] = met(side), sim = flownBy(on(before, card)), f = sim.player.flight, way = f.velocity.clone().normalize();
    for (let i = 0; i < 2 / DT; i++) sim.step(DT, controls(sim));
    assert.ok(f.position.clone().addScaledVector(way, -f.position.dot(way)).length() < 1, `off its line at ${f.position.toArray().map(Math.round)}`);
    sim.invincible = true;
    let most = 0;
    for (let i = 0; i < 90 / DT && sim.phase !== 'descend'; i++) {
      sim.step(DT, controls(sim));
      const foes = sim.enemies.filter((e) => e.alive && e.wave !== null);
      most = Math.max(most, foes.length);
      if (i % 120 === 0) for (const e of foes) sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: e.flight.velocity.clone(), damage: 1e5, owner: 'player', life: 1, radius: 5 });
      sim.drainEvents();
    }
    assert.ok(most >= 3, `${most} came`);
    assert.equal(sim.phase, 'descend');
  }
});

test('just after a planet it is the space alone, with an ordinary sector\'s waves and its boss, and nobody calls for help in it', () => {
  for (let from = 1, n = 0; n < 12; n++) {
    const [before, card] = met(n % 2 ? 'compact' : null, false, from), run = on(before, card), sim = flownBy(run);
    from = before.seed + 1;
    assert.deepEqual([sim.plan.environment, sim.stage, sim.waves.length, sim.finale], [ROGUE_SPACE, null, 4, false]);
    assert.ok(!sim.distress && !sim.space);
  }
});

test('its card says what it is in few words: harder, who leaves you alone, the bounties, the way down and the boss', () => {
  const [run, card] = met('compact'), lines = cardLines(card, run.sector + 1);
  assert.deepEqual(lines.map((l) => l.kind), ['rogue', 'environment', 'environment', 'reward', 'planet', 'boss']);
  assert.match(lines[0].text, /^ROGUE SPACE .*HARDER/);
  assert.equal(lines[4].text, 'PLANET · SHORE · 2 WAVES, THEN DOWN');
  assert.ok(lines[5].text.includes(String(bossPay(card.boss, run.sector + 1)).slice(-3)));
  assert.ok(!bloomHeld(card.territory));
});

test('the comms say whose ground it is as you come in, once, and what feeds the guns as you come over the shore', () => {
  const [before, card] = met('compact'), run = on(before, card), said = (sim, seconds) => {
    const out = [];
    for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim)); out.push(...sim.drainEvents().filter((e) => e.type === 'callout' && e.what === 'space').map((e) => e.text)); }
    return out;
  };
  const sim = flownBy(run), first = said(sim, 5);
  assert.equal([...first, ...said(sim, 12)].filter((t) => /rogue ground/.test(t)).length, 1);
  assert.equal(first.filter((t) => /rogue ground|gunboat/.test(t)).length, 1, 'one line as it begins: whose ground, or the watch');
  const ground = flownBy(foldLeg(run, sim, 'surface'));
  assert.equal(said(ground, 5).filter((t) => /reactor/.test(t)).length, 1);
  const over = flownBy(foldLeg(foldLeg(run, sim, 'surface'), ground, 'orbit'));
  assert.equal(said(over, 5).filter((t) => /rogue ground/.test(t)).length, 0);
});

/** The waves of sector `number` as planned from `seed`, `spaceWaves` before a way down (null: all): rogue space's, or an ordinary sector's in a navy's space. */
const plannedAt = (number, seed, spaceWaves, rogue) => planWaves(createRng(seed).fork('waves'), number, rogue ? ROGUE_SPACE : 'belt', {
  spaceWaves, territory: rogue ? ROGUE_HELD : fillTerritory('rival1', 'compact', 'hegemony'), sideRng: createRng(seed).fork('wave sides'), eliteRng: createRng(seed).fork('elites'), you: 'compact',
});
const watched = (waves) => waves.flat().some((g) => g.watch);

test('some of its sectors have a watch: plain gunboats that open one wave, never the one a raid comes in; else a wave has one at most, a raid\'s aside', () => {
  let n = 0;
  for (let seed = 1; seed <= 400; seed++) for (const spaceWaves of [ROGUE_WAVES, null]) {
    const waves = plannedAt(8, seed, spaceWaves, true);
    if (watched(waves)) {
      n++;
      const [groups, ...more] = waves.filter((w) => w.some((g) => g.watch)), guns = groups.filter((g) => g.watch);
      assert.equal(more.length, 0);
      assert.equal(waves.indexOf(groups), waves.length / 2 - 1);
      assert.deepEqual(groups.slice(0, guns.length), guns, 'it opens the wave');
      assert.equal(guns.length, ROGUE_WATCH.guns);
      assert.ok(guns.every((g) => g.role === 'gunboat' && g.count === 1 && !g.elite && !g.lead && !g.kit), 'plain gunboats');
    }
    for (const w of waves) assert.ok(w.filter((g) => g.role === 'gunboat' && !g.watch).reduce((sum, g) => sum + g.count, 0) <= WAVE_CAP.gunboat);
  }
  assert.ok(Math.abs(n / 800 - watchOdds(8)) < 0.06, `${n} of 800`);
  assert.ok(watchOdds(ROGUE_FROM) === ROGUE_WATCH.odds && watchOdds(9) > watchOdds(6) && watchOdds(30) === ROGUE_WATCH.most);
  assert.ok(ROGUE_WATCH.guns < MAX_ENEMIES, 'room for all of them');
  for (let seed = 1; seed <= 100; seed++) assert.ok(!watched(plannedAt(8, seed, null, false)), 'nowhere else');
});

test('a watch comes out of the wrecks with nobody stirring a crew, all of it up at once within seconds, and the comms say so once', () => {
  for (let from = 1, n = 0, tries = 0; n < 2; tries++) {
    assert.ok(tries < 40, 'none met');
    const [before, card] = met('compact', true, from), sim = flownBy(on(before, card)), said = [];
    from = before.seed + 1;
    if (!watched(sim.waves)) continue;
    n++;
    sim.invincible = true;
    let first = null, up = 0;
    for (let t = 0; t < 14; t += DT) {
      sim.step(DT, controls(sim));
      said.push(...sim.drainEvents().filter((e) => e.type === 'callout' && /gunboat/.test(e.text ?? '')));
      const near = sim.enemies.filter((e) => e.alive && e.role === 'gunboat'), guns = near.length;
      if (guns > up) assert.ok(near.every((a) => near.every((b) => a === b || a.flight.position.distanceTo(b.flight.position) > a.radius + b.radius)), 'none put into another');
      if (guns) first ??= t;
      up = Math.max(up, guns);
      if (up >= ROGUE_WATCH.guns) { assert.ok(t - first < 8, `${(t - first).toFixed(1)} s`); break; }
    }
    assert.equal(up, ROGUE_WATCH.guns);
    assert.equal(said.length, 1);
    assert.ok(sim.gangs && sim.enemies.every((e) => !e.gang), 'the crews are at their work');
  }
});

test('a kill of its waves pays ROGUE_PAY of its points and of its bounty', () => {
  const [before, card] = met('compact'), sim = flownBy(on(before, card));
  for (let t = 0; t < 10 && !sim.enemies.some((e) => e.wave === 0); t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  const e = sim.enemies.find((s) => s.wave === 0), was = sim.bounty;
  sim.combo = 1;
  const score = sim.score;
  shoot(sim, e.flight.position.clone().add(new Vector3(0, 12, 0)), e.flight.position, { damage: 1e6 });
  assert.equal(sim.score - score, Math.round(POINTS[e.role] * ROGUE_PAY * (e.kit ? ELITE_POINTS : 1)));
  assert.equal(sim.bounty - was, Math.round((ROGUE_BOUNTY[e.role] ?? (e.elite ? ROGUE_BOUNTY.elite : ROGUE_BOUNTY.plain)) * ROGUE_PAY));
});

/** A sector of rogue space, the squadron's own left out. */
const theirs = (number, seed) => squadronSim({ side: 'compact', number, seed, sky: ROGUE_SPACE, wing: 0 });
/** A shot that kills, from just over `ship`: what it added to the score and to the bounties. */
function down(sim, ship) {
  const at = ship.flight.position;
  sim.combo = 1;
  const { score, bounty } = sim;
  shoot(sim, at.clone().add(new Vector3(0, ship.radius + 12, 0)), at, { damage: 1e6 });
  assert.ok(!ship.alive, `${ship.role} still up`);
  return [sim.score - score, sim.bounty - bounty];
}

test('the crews\' ships and the hauler, of no wave, pay their points and bounty in full', () => {
  for (const kind of ['cutters', 'hauler']) {
    const sim = theirs(6, 3); // (each in its own, so that no run of kills is on)
    sim.invincible = true;
    const [ship] = sim.gangs.crews.find((g) => g.kind === kind).ships;
    assert.ok(!Number.isInteger(ship.wave) && !ship.kit);
    assert.deepEqual(down(sim, ship), [POINTS[ship.role], ROGUE_BOUNTY[ship.role] ?? ROGUE_BOUNTY.plain], kind);
  }
});

test('the news of a Reaver there says the bounty it pays there, and it pays that', () => {
  let sim = null;
  for (let seed = 1; !sim; seed++) {
    assert.ok(seed < 100, 'no Reaver planned');
    const s = theirs(9, seed);
    if (s.waves.flat().some((g) => g.role === 'reaver')) sim = s;
  }
  sim.invincible = true;
  let news = null;
  for (let t = 0; t < 240 && !news; t += DT) {
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    for (const e of sim.enemies) if (e.alive && Number.isInteger(e.wave) && e.role !== 'reaver') events.push(...shoot(sim, e.flight.position.clone().add(new Vector3(0, 12, 0)), e.flight.position, { damage: 1e6 }));
    news = events.find((e) => e.type === 'reaverArrive');
  }
  const reaver = sim.enemies.find((e) => e.role === 'reaver'), pays = Math.round(ROGUE_BOUNTY.reaver * ROGUE_PAY);
  assert.ok(newsSaid(news).endsWith(`BOUNTY ${pays}`), newsSaid(news));
  assert.equal(down(sim, reaver)[1], pays);
});

// No band flies this card (the curve's sectors are a navy's or the Bloom's, never rogue ground), so its measure is `tools/roguepay.mjs`, hundreds of flights. This
// holds what that was tuned to loosely, from the plans alone: a wave's **heat**, what it takes to shoot each of its ships down, one after another,
// times the threat of those up meanwhile; and what its kills would pay.
test('beside an ordinary sector its waves are harder, by far with a watch, and its kills pay less', () => {
  const kind = ITEMS.pulse.damageKind, mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const heat = (waves) => waves.reduce((sum, groups) => {
    const up = groups.flatMap((g) => Array.from({ length: g.count }, () => ({ soak: soak(g.role, 1, kind, 'compact'), threat: THREAT[g.role] ?? 0 })));
    return sum + up.reduce((n, { soak: takes }, k) => n + takes * up.slice(k, k + MAX_ENEMIES).reduce((t, e) => t + e.threat, 0), 0);
  }, 0);
  const pays = (waves) => waves.flat().reduce((n, g) => n + g.count * POINTS[g.role], 0);
  for (const [number, spaceWaves] of [[5, 2], [8, 2], [12, 2], [6, null], [10, null]]) {
    const seeds = Array.from({ length: 200 }, (_, i) => i + 1), theirs = seeds.map((seed) => plannedAt(number, seed, spaceWaves, true)), other = seeds.map((seed) => plannedAt(number, seed, spaceWaves, false));
    const usual = mean(other.map(heat)), bare = mean(theirs.filter((w) => !watched(w)).map(heat)) / usual, full = mean(theirs.filter(watched).map(heat)) / usual, paid = (ROGUE_PAY * mean(theirs.map(pays))) / mean(other.map(pays));
    const at = `sector ${number}: ${bare.toFixed(2)} times as hot without a watch, ${full.toFixed(2)} with one, paid ${paid.toFixed(2)}`;
    assert.ok(bare > 1 && bare < 2 && full > 2.4 && full < 9, at);
    assert.ok(paid > 0.4 && paid < 0.8, at);
  }
});
