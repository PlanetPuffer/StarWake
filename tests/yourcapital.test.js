// Your side's capital in squadron sectors (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §3 and
// "Built: PR 4"): on the route. A share of squadron cards holds it, a defence more often than an attack, never a solo
// card or a planet's, drawn on a stream of its own so no other part of a card moves; the card says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, routeCards } from '../src/sim/run.js';
import { createRng, hashSeed } from '../src/core/rng.js';
import { CAPITAL_FIELD, MAX_FIELD_ROOM, SOLO, SQUADRON_FIELD, drawMix, fieldRoom, waveScale } from '../src/sim/sectormix.js';
import { CAPITALS } from '../src/sim/capitalraid.js';
import { isObjective } from '../src/sim/objectives.js';
import { isBattle } from '../src/sim/battleroute.js';
import { YOUR_CAPITAL_ODDS, capitalOf, yourCapital } from '../src/sim/yourcapital.js';
import { cardLines } from '../src/ui/routemodel.js';
import { squadronNote } from '../src/ui/hud.js';

const DEFENCE = Object.freeze({ kind: 'squadron', role: 'defence', wing: 3 });
const ATTACK = Object.freeze({ kind: 'squadron', role: 'attack', wing: 3 });

/** Every card of `side`'s runs over seeds 1–`seeds` drawn for sector `k`. */
function cardsAt(side, k, seeds = 400) {
  const out = [];
  for (let seed = 1; seed <= seeds; seed++) out.push(...routeCards({ ...createRun(seed, [], 'wayfarer', side), sector: k - 1 }));
  return out;
}

test("your capital comes only to a squadron card, your side's own, never a planet's; one draw whatever the card", () => {
  for (const side of ['compact', 'hegemony']) {
    const sure = { next: () => 0 };
    assert.equal(yourCapital(sure, { side, mix: DEFENCE, planet: false }), CAPITALS[side]);
    assert.equal(yourCapital(sure, { side, mix: { kind: 'solo' }, planet: false }), null, 'a solo sector is yours alone');
    assert.equal(yourCapital(sure, { side, mix: DEFENCE, planet: true }), null, 'no capital over a planet');
  }
  assert.equal(yourCapital({ next: () => 0 }, { side: null, mix: DEFENCE, planet: false }), null, 'an unaligned pilot has no capital');
  for (const args of [{ side: 'compact', mix: DEFENCE, planet: false }, { side: null, mix: { kind: 'solo' }, planet: true }]) {
    const rng = createRng(3), twin = createRng(3);
    yourCapital(rng, args);
    twin.next();
    assert.equal(rng.next(), twin.next(), 'exactly one draw');
  }
  assert.equal(yourCapital({ next: () => YOUR_CAPITAL_ODDS.defence - 1e-9 }, { side: 'compact', mix: DEFENCE, planet: false }), 'meridian');
  assert.equal(yourCapital({ next: () => YOUR_CAPITAL_ODDS.defence }, { side: 'compact', mix: DEFENCE, planet: false }), null);
  assert.ok(YOUR_CAPITAL_ODDS.defence > YOUR_CAPITAL_ODDS.attack && YOUR_CAPITAL_ODDS.defence < 1, 'a defence more often, and not every one');
});

test('on the route: a share of squadron cards carries your capital in its mix, a defence more often than an attack', () => {
  for (const side of ['compact', 'hegemony']) {
    const cards = cardsAt(side, 8, 2000); // about 13% of cards are an attack and 13% a defence, so 400 seeds hold too few to read a share
    const squads = cards.filter((c) => c.mix.kind === 'squadron');
    for (const c of cards) {
      if (c.mix.kind !== 'squadron' || c.planet) assert.equal(capitalOf(c.mix), null);
      else if (capitalOf(c.mix)) assert.equal(c.mix.capital, CAPITALS[side]);
      if (capitalOf(c.mix)) assert.equal(c.capital, null, 'never a raid as well');
    }
    const share = (role) => {
      const of = squads.filter((c) => c.mix.role === role && !c.planet);
      return of.filter((c) => capitalOf(c.mix)).length / of.length;
    };
    assert.ok(Math.abs(share('defence') - YOUR_CAPITAL_ODDS.defence) < 0.08, `defence ${share('defence').toFixed(2)}`);
    assert.ok(Math.abs(share('attack') - YOUR_CAPITAL_ODDS.attack) < 0.08, `attack ${share('attack').toFixed(2)}`);
  }
  assert.equal(cardsAt(null, 8, 100).filter((c) => capitalOf(c.mix)).length, 0, 'never for an unaligned pilot');
});

test("the capital's draw moves nothing else on a card: its mix is the sector mix's draw, with the capital beside it", () => {
  for (let seed = 1; seed <= 60; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 6 };
    const mixes = createRng(hashSeed(run.seed, 'sector mix', 7, run.route.join('.')));
    for (const card of routeCards(run)) {
      const { capital, ...rest } = card.mix, drawn = drawMix(mixes, 'compact', 7, 0);
      // An objective or a battle the card rules turn away (see objectives.js objectiveCard, battleroute.js battleCard
      // and run.js) falls back to solo.
      assert.deepEqual(rest, (isObjective(drawn) || isBattle(drawn)) && card.mix === SOLO ? SOLO : drawn);
      if (capital === undefined) continue;
      assert.equal(capital, 'meridian');
    }
  }
});

test('the card and the arrival line say your capital is there', () => {
  const territory = { kind: 'yours', sides: ['hegemony'] };
  const card = { territory, mix: { ...DEFENCE, capital: 'meridian' }, environment: 'belt', planet: false, boss: 'carrier', twist: null, capital: null };
  const lines = cardLines(card, 8);
  assert.deepEqual(lines.find((l) => l.kind === 'yourcapital'), { kind: 'yourcapital', text: 'YOUR CAPITAL · MERIDIAN CARRIER' });
  assert.equal(cardLines({ ...card, mix: DEFENCE }, 8).find((l) => l.kind === 'yourcapital'), undefined);
  const wing = [1, 2, 3].map(() => ({ alive: true, beacon: false, kit: null }));
  const sim = { mix: { ...ATTACK, capital: 'bastion' }, territory: { kind: 'rival', sides: ['compact'] }, wing };
  assert.equal(squadronNote(sim), 'SQUADRON · ATTACK · INTO COMPACT SPACE · 3 WINGMEN LAUNCH FROM THE BASTION');
});

test("your capital's squadron sector holds CAPITAL_FIELD more enemies at once, by its design, its waves no larger", () => {
  const territory = { kind: 'yours', sides: ['hegemony'] };
  for (const design of ['meridian', 'bastion']) {
    for (const wing of [2, 3, 4]) {
      const plain = { kind: 'squadron', role: 'defence', wing }, yours = { ...plain, capital: design };
      assert.equal(fieldRoom(territory, yours), SQUADRON_FIELD * wing + CAPITAL_FIELD[design]);
      assert.equal(fieldRoom(territory, plain), SQUADRON_FIELD * wing);
      assert.equal(waveScale(yours), waveScale(plain));
    }
    assert.ok(Number.isInteger(CAPITAL_FIELD[design]) && CAPITAL_FIELD[design] >= 0);
    assert.ok(MAX_FIELD_ROOM >= SQUADRON_FIELD * 4 + CAPITAL_FIELD[design], 'the most room any sector adds counts it');
  }
});
