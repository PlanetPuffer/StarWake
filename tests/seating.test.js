// Meeting rivals (the war design, §2): from the sector elites start, a lone elite of a pilot's role in a wave of their
// side may be that pilot, on their own stream; a pilot marked as your rival takes the place of a group of equal weight
// in their side's sectors once a run when no roll brought them. Either way a wave is no tougher to fight through than it
// was: a pilot tougher than what they replace pays for it in plain ships of their side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { ELITE_FROM, planWaves } from '../src/sim/run.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { MAX_NAMED, PILOT_ODDS, seatPilots } from '../src/sim/seating.js';
import { PILOT_HULL } from '../src/sim/pilots.js';
import { ACE_HULL, ELITE_HULL } from '../src/sim/world.js';
import { castFor, newWar } from '../src/sim/campaign.js';

const RIVAL = Object.freeze({ kind: 'rival', sides: ['hegemony'] });
const fresh = newWar(4).campaign;
const cast = castFor(fresh, 'compact');
/** The same war's cast grown to veterans, every one. */
const veterans = castFor({ ...fresh, rosters: { ...fresh.rosters, hegemony: fresh.rosters.hegemony.map((p) => ({ ...p, xp: p.xp + 12 })) } }, 'compact');
const plan = (seed, s, territory = RIVAL) => planWaves(createRng(seed).fork('waves'), s, 'belt', {
  eliteRng: createRng(seed).fork('elites'), kitRng: createRng(seed).fork('kits'), territory, sideRng: createRng(seed).fork('sides'),
});
const seat = (seed, s, pilots = { cast, due: [] }, territory = RIVAL) => seatPilots(createRng(seed).fork('pilots'), plan(seed, s, territory), s, pilots);
/** A dart's hull and shield: the smallest a wave pays in. */
const DART = ROLE_STATS.dart.hull + ROLE_STATS.dart.shield;
const named = (waves) => waves.flat().filter((g) => g.pilot);
/**
 * What a wave takes to fight through: each ship's hull and shield times its toughness (an elite's, a pilot's tier's;
 * `asElite`, a rookie counted as the elite they took the place of, which is all a wave pays for).
 */
const soak = (wave, asElite = false) => wave.reduce((n, g) => {
  const tier = g.pilot ? PILOT_HULL[g.pilot.tier] : null;
  const w = ROLE_STATS[g.role].hull + ROLE_STATS[g.role].shield, lead = tier === null ? (g.lead ? ELITE_HULL : null) : asElite ? Math.max(tier, ELITE_HULL) : tier;
  return n + (lead === null ? g.count * w * (g.elite ? ELITE_HULL : 1) : w * lead + (g.count - 1) * w);
}, 0);

test('the tiers in toughness: a rookie below an elite, a regular an elite, a veteran an ace', () => {
  assert.ok(PILOT_HULL.rookie > 1 && PILOT_HULL.rookie < ELITE_HULL);
  assert.equal(PILOT_HULL.regular, ELITE_HULL);
  assert.equal(PILOT_HULL.veteran, ACE_HULL);
});

test("a named pilot takes a lone elite's place, their role's and side's, with their kit; a wave weighs no more for it", () => {
  let seated = 0, paid = 0;
  for (const c of [cast, veterans]) {
    for (let seed = 0; seed < 200; seed++) {
      const before = plan(seed, 7), after = seat(seed, 7, { cast: c, due: [] });
      for (const g of named(after)) {
        seated++;
        assert.ok(g.lead, 'only a lone elite');
        assert.equal(g.role, g.pilot.role);
        assert.equal(g.side, g.pilot.side);
        assert.deepEqual(g.kit, g.pilot.kit);
      }
      after.forEach((w, i) => {
        assert.ok(soak(w) <= soak(before[i]) + 1e-9, `seed ${seed} wave ${i}: ${soak(before[i])} → ${soak(w)}`);
        assert.ok(soak(w, true) >= soak(before[i]) - DART, 'it paid more than a dart over');
        if (soak(w) !== soak(before[i]) || w.length !== before[i].length) paid++;
        const strip = (gs) => gs.map(({ pilot, kit, ...g }) => g);
        if (!w.some((g) => g.pilot && PILOT_HULL[g.pilot.tier] > ELITE_HULL)) assert.deepEqual(strip(w), strip(before[i]), 'a wave changed for a pilot no tougher than an elite');
      });
      assert.ok(named(after).length <= MAX_NAMED);
      assert.equal(new Set(named(after).map((g) => g.pilot.id)).size, named(after).length, 'each pilot once a sector');
    }
  }
  assert.ok(seated > 0);
  assert.ok(paid > 0, 'no veteran paid for a seat');
  assert.ok(PILOT_ODDS > 0 && PILOT_ODDS < 1);
});

test('none before the elites start, in open space, or for a cast of another side', () => {
  for (let seed = 0; seed < 60; seed++) {
    assert.equal(named(seat(seed, ELITE_FROM - 1, { cast, due: cast.map((p) => p.id) })).length, 0);
    assert.equal(named(seat(seed, 8, { cast, due: [] }, { kind: 'open', sides: ['rogue'] })).length, 0);
    assert.equal(named(seat(seed, 8, { cast, due: [] }, { kind: 'rival', sides: ['compact'] })).length, 0);
  }
});

test("a rival not yet met this run comes once their side's sector holds room, in place of plain ships of equal weight", () => {
  for (const c of [cast, veterans]) {
    const rival = c.find((p) => p.role === 'strafer' || p.role === 'dart') ?? c[0];
    let came = 0;
    for (let seed = 0; seed < 50; seed++) {
      const before = plan(seed, 5), after = seat(seed, 5, { cast: [rival], due: [rival.id] });
      const g = named(after).find((x) => x.pilot.id === rival.id);
      if (!g) continue;
      came++;
      after.forEach((w, i) => assert.ok(soak(w) <= soak(before[i]) + 1e-9 && soak(w, true) >= soak(before[i]) - DART, `seed ${seed} wave ${i}: ${soak(before[i])} → ${soak(w)}`));
      assert.ok(g.count === 1 || g.role === 'dart', 'a group of their own, or leading a pack a roll gave them');
      assert.ok(g.lead);
    }
    assert.ok(came >= 45, `${rival.tier}: came in ${came} of 50 sectors`);
  }
});

test('drawn from its own stream: the same seat for the same seed', () => {
  assert.deepEqual(seat(9, 8), seat(9, 8));
});
