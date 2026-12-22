// The sector mix (the objective sectors design, "The sector mix"): how a run's sectors split between solo, squadron
// and the rest, the war deciding around it. Solo or squadron is the sector's own, drawn on its card apart from who
// holds the space.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from '../src/core/rng.js';
import {
  ATTACK_SWING, MIX_FROM, ORDINARY_REACH, SECTOR_MIX, SOLO, SPECIAL_KINDS, SQUADRON_SWING, SQUADRON_WING, drawMix, mixOdds, runShare,
} from '../src/sim/sectormix.js';
import { drawTerritory } from '../src/sim/territory.js';
import { isObjective } from '../src/sim/objectives.js';
import { isBattle } from '../src/sim/battleroute.js';
import { advanceRun, createRun, routeCards } from '../src/sim/run.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { LINE_END } from '../src/sim/campaign.js';

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

test('the shares of a run: solo 51%, squadron 19%, the special kinds 30%', () => {
  assert.deepEqual(SECTOR_MIX, { solo: 0.51, squadron: 0.19, special: 0.3 });
  assert.deepEqual(SPECIAL_KINDS.map(([id]) => id), ['escort', 'defend', 'intercept', 'battle'], 'the objective sectors and fleet battles (see objectives.test.js, battleroute.test.js)');
  assert.equal(MIX_FROM, 3, 'sectors 1 and 2 are solo');
});

test('the odds from MIX_FROM make an ordinary run measure the shares: a run share is its odds over the sectors drawn', () => {
  const [lo, hi] = ORDINARY_REACH;
  const reaches = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const drawn = sum(reaches.map((n) => n - MIX_FROM + 1)), flown = sum(reaches);
  assert.ok(Math.abs(runShare(mixOdds(0).squadron) - SECTOR_MIX.squadron) < 1e-9);
  assert.ok(Math.abs(mixOdds(0).squadron - (SECTOR_MIX.squadron * flown) / drawn) < 1e-9);
  assert.ok(Math.abs(mixOdds(0).held - (SECTOR_MIX.special * flown) / drawn) < 1e-9, 'the share held for the special kinds');
  assert.ok(mixOdds(0).squadron + mixOdds(0).held <= 1);
});

test("the line moves the squadron's share within the owner's bounds, and picks attack pushed forward and defence pushed back", () => {
  const shares = [];
  for (let line = -LINE_END; line <= LINE_END; line += 10) {
    const o = mixOdds(line), squadron = runShare(o.squadron);
    shares.push(squadron);
    assert.ok(squadron >= 0.5 * SECTOR_MIX.squadron && squadron <= 1.5 * SECTOR_MIX.squadron, `squadron ${squadron} at ${line}`);
    // Solo with every special kind claimed: the rest of the odds, and sectors 1 and 2.
    const solo = 1 - runShare(o.squadron) - runShare(o.held);
    assert.ok(solo >= 0.5 * SECTOR_MIX.solo && solo <= 1.5 * SECTOR_MIX.solo, `solo ${solo} at ${line}`);
    assert.ok(o.squadron + o.held <= 1, `the odds fit at ${line}`);
    assert.ok(o.attack > 0 && o.attack < 1, `attack ${o.attack} at ${line}`);
  }
  assert.equal(mixOdds(0).attack, 0.5);
  assert.ok(mixOdds(60).attack > mixOdds(20).attack && mixOdds(20).attack > 0.5);
  assert.ok(mixOdds(-60).attack < mixOdds(-20).attack && mixOdds(-20).attack < 0.5);
  assert.ok(Math.abs(mixOdds(LINE_END).attack - (0.5 + ATTACK_SWING)) < 1e-9);
  assert.ok(Math.abs(mixOdds(LINE_END).squadron - mixOdds(0).squadron * (1 + SQUADRON_SWING)) < 1e-9, 'the war at an end is all-in');
  assert.equal(mixOdds(-LINE_END).squadron, mixOdds(LINE_END).squadron, 'the same either way');
  assert.deepEqual(mixOdds(400), mixOdds(LINE_END), 'past an end, the end');
});

test("the owner's 30%: a squadron's odds from MIX_FROM, averaged over the line's positions", () => {
  const lines = Array.from({ length: 2 * LINE_END + 1 }, (_, i) => i - LINE_END);
  const mean = sum(lines.map((line) => mixOdds(line).squadron)) / lines.length;
  assert.ok(Math.abs(mean - 0.3) < 0.005, `${mean}`);
});

test('a mix is always three draws, whatever the side, the sector or the line, so one card never shifts the next', () => {
  for (const side of [null, 'compact', 'hegemony']) {
    for (const sector of [1, MIX_FROM, 9]) {
      for (const line of [-LINE_END, 0, 40]) {
        for (let seed = 0; seed < 60; seed++) {
          const rng = createRng(seed), ref = createRng(seed);
          drawMix(rng, side, sector, line);
          for (let i = 0; i < 3; i++) ref.next();
          assert.equal(rng.next(), ref.next(), `${side} sector ${sector} line ${line} seed ${seed}`);
        }
      }
    }
  }
});

const mixes = (side, sector, line = 0, n = 4000) => Array.from({ length: n }, (_, seed) => drawMix(createRng(seed), side, sector, line));

test('sectors 1 and 2 are solo, and an unaligned pilot gets solo sectors only', () => {
  for (const side of ['compact', 'hegemony']) for (const sector of [1, 2]) assert.ok(mixes(side, sector).every((m) => m === SOLO), `${side} sector ${sector}`);
  for (const sector of [1, 5, 12]) for (const line of [-LINE_END, 0, LINE_END]) assert.ok(mixes(null, sector, line).every((m) => m === SOLO));
});

test('a squadron is an attack or a defence, with a wing of two to four; the rest escort, defend, intercept, battle or solo, solo taking the share unclaimed', () => {
  const all = mixes('compact', 6);
  const squadrons = all.filter((m) => m.kind === 'squadron');
  assert.deepEqual([...new Set(all.map((m) => m.kind))].sort(), ['battle', 'defend', 'escort', 'intercept', 'solo', 'squadron']);
  assert.ok(Math.abs(squadrons.length / all.length - mixOdds(0).squadron) < 0.03, `squadron ${squadrons.length / all.length}`);
  assert.deepEqual([...new Set(squadrons.map((m) => m.role))].sort(), ['attack', 'defence']);
  assert.deepEqual([...new Set(squadrons.map((m) => m.wing))].sort(), [2, 3, 4]);
  for (const m of squadrons) assert.ok(m.wing >= SQUADRON_WING[0] && m.wing <= SQUADRON_WING[1]);
  const attacks = (line) => mixes('hegemony', 6, line).filter((m) => m.role === 'attack').length / mixes('hegemony', 6, line).filter((m) => m.kind === 'squadron').length;
  assert.ok(Math.abs(attacks(80) - mixOdds(80).attack) < 0.04 && Math.abs(attacks(-80) - mixOdds(-80).attack) < 0.04);
});

test('a defence (and a defend) is fought in your space against your rival; an attack in the rival\'s space; a solo sector never in yours', () => {
  for (const [side, rival] of [['compact', 'hegemony'], ['hegemony', 'compact']]) {
    for (let seed = 0; seed < 600; seed++) {
      const mix = drawMix(createRng(seed).fork('mix'), side, 8, 0);
      const t = drawTerritory(createRng(seed), side, 8, mix);
      if (mix.role === 'defence' || mix.kind === 'defend') assert.deepEqual(t, { kind: 'yours', sides: [rival] });
      else if (mix.role === 'attack') assert.deepEqual(t, { kind: 'rival', sides: [rival] });
      else assert.notEqual(t.kind, 'yours');
    }
  }
});

test("each card's mix is drawn on its own stream, from the run seed, the sector and the route", () => {
  for (let seed = 0; seed < 20; seed++) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact', {}, 30), sector: 5, route: [0, 1, 0, 1] };
    const stream = createRng(hashSeed(seed, 'sector mix', 6, '0.1.0.1'));
    for (const card of routeCards(run)) {
      const drawn = drawMix(stream, 'compact', 6, 30), { capital, ...mix } = card.mix; // your capital beside it, on a stream of its own (see yourcapital.test.js)
      // An objective or a battle the card rules turn away (see objectives.js objectiveCard, battleroute.js battleCard
      // and run.js) falls back to solo.
      const turnedAway = (isObjective(drawn) || isBattle(drawn)) && card.mix === SOLO;
      assert.deepEqual(mix, turnedAway ? SOLO : drawn, `seed ${seed} card ${card.index}`);
    }
  }
  assert.equal(createRun(4, [], 'wayfarer', 'compact', {}, 0).mix, SOLO, 'sector 1 is solo');
});

// The model: runs of ordinary length (reaching sector 4 to 10, evenly), a card picked at random at each warp over the
// real routeCards, each sector counted by its mix. Escort, defend and intercept take their parts of the special share
// (less what their card rules leave to solo: see objectives.test.js); solo has the rest of it.
const sim = { score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 } };

function measure(side, line, runs = 800) {
  const rng = createRng(hashSeed(7, 'mix model', line));
  const count = { solo: 0, attack: 0, defence: 0, escort: 0, defend: 0, intercept: 0, battle: 0 };
  let sectors = 0, drawn = 0; // drawn: those from MIX_FROM, which a card's mix decides
  for (let r = 0; r < runs; r++) {
    let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, line);
    const reach = rng.int(...ORDINARY_REACH);
    for (;;) {
      count[run.mix.kind === 'squadron' ? run.mix.role : run.mix.kind]++;
      sectors++;
      if (run.sector >= MIX_FROM) drawn++;
      if (run.sector >= reach) break;
      run = advanceRun(run, sim, rng.pick(routeCards(run)));
    }
  }
  return {
    solo: count.solo / sectors, squadron: (count.attack + count.defence) / sectors, attack: count.attack / sectors, defence: count.defence / sectors,
    escort: count.escort / sectors, defend: count.defend / sectors, intercept: count.intercept / sectors, battle: count.battle / sectors,
    squadronDrawn: (count.attack + count.defence) / drawn,
  };
}

test('measured over runs of ordinary length: about 19% squadron at the middle (a quarter to a third from sector 3), the rest solo, escort, defend, intercept and fleet battles, the war shifting it at either end', (t) => {
  for (const side of ['compact', 'hegemony']) {
    const at = Object.fromEntries([-(LINE_END - 1), 0, LINE_END - 1].map((line) => [line, measure(side, line)]));
    for (const [line, m] of Object.entries(at)) {
      t.diagnostic(`${side}, line ${line}: solo ${(m.solo * 100).toFixed(1)}%, squadron ${(m.squadron * 100).toFixed(1)}% (attack ${(m.attack * 100).toFixed(1)}%, defence ${(m.defence * 100).toFixed(1)}%), escort ${(m.escort * 100).toFixed(1)}%, defend ${(m.defend * 100).toFixed(1)}%, intercept ${(m.intercept * 100).toFixed(1)}%, battle ${(m.battle * 100).toFixed(1)}%; squadron from sector ${MIX_FROM} ${(m.squadronDrawn * 100).toFixed(1)}%`);
      assert.ok(Math.abs(m.squadronDrawn - mixOdds(Number(line)).squadron) < 0.02, `squadron from sector ${MIX_FROM} ${m.squadronDrawn} at ${line}`);
    }
    const mid = at[0];
    assert.ok(Math.abs(mid.squadron - SECTOR_MIX.squadron) < 0.02, `squadron ${mid.squadron}`);
    const rest = mid.solo + mid.escort + mid.defend + mid.intercept + mid.battle;
    assert.ok(Math.abs(rest - (SECTOR_MIX.solo + SECTOR_MIX.special)) < 0.02, `solo ${mid.solo}, escort ${mid.escort}, defend ${mid.defend}, intercept ${mid.intercept} and battle ${mid.battle}`);
    assert.ok(mid.battle > 0.005, `battle ${mid.battle}`);
    assert.ok(mid.escort > 0.02, `escort ${mid.escort}`);
    assert.ok(mid.defend > 0.02, `defend ${mid.defend}`);
    assert.ok(mid.intercept > 0.02, `intercept ${mid.intercept}`);
    assert.ok(Math.abs(mid.attack - mid.defence) < 0.02, 'as many attacks as defences at the middle');
    for (const end of [-(LINE_END - 1), LINE_END - 1]) {
      const m = at[end];
      assert.ok(m.squadron > mid.squadron && m.squadron <= 1.5 * SECTOR_MIX.squadron, `squadron ${m.squadron} at ${end}`);
    }
    assert.ok(at[LINE_END - 1].attack > 3 * at[LINE_END - 1].defence, 'pushed forward, attacks');
    assert.ok(at[-(LINE_END - 1)].defence > 3 * at[-(LINE_END - 1)].attack, 'pushed back, defences');
  }
  const unaligned = measure(null, null, 200);
  assert.equal(unaligned.solo, 1, 'unaligned, all solo');
});
