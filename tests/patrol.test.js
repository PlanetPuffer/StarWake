// Allies, part 3: the Allied patrol, a route twist. Two wingmen fly the whole sector with you, down to a planet's
// surface and back with the hull they had, and the patrol takes a cut of the sector's credits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TWISTS, TWIST_IDS, twistReward } from '../src/sim/twists.js';
import { advanceRun, createRun, endRun, foldLeg, mergeSummary, routeCards, runCredits, sectorOptions } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { MAX_WING } from '../src/sim/wing.js';
import { arrivalText, rosterRows, twistNote, twistTag } from '../src/ui/hud.js';
import { cardLines } from '../src/ui/routemodel.js';
import { summaryRows } from '../src/ui/screens.js';
import { DT, controls, landed, run } from './simkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);

// ---- The twist and its cut ----

test('the Allied patrol is a sixth twist, and its reward is a cut of 30%', () => {
  assert.deepEqual(TWIST_IDS, ['ion', 'elite', 'bounty', 'salvage', 'ambush', 'patrol']);
  assert.deepEqual(TWISTS.patrol, { name: 'ALLIED PATROL', reward: -30 });
});

test("the patrol's cut is 30% of a cleared sector's credits, rounded toward zero", () => {
  assert.equal(twistReward('patrol', 600), -180);
  assert.equal(twistReward('patrol', 205), -61, '−61.5 rounds toward zero, not down to −62');
  assert.equal(twistReward('patrol', 3), 0, 'a cut under a credit takes nothing: a plain 0, not −0');
  assert.equal(twistReward('elite', 180), 63, 'a reward still rounds as it did');
});

/** A stand-in for a finished sector's sim: only the fields the run reads. */
const left = (over = {}) => ({
  score: 3050, kills: 5, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, stowed: {}, plan: { environment: 'belt' }, wing: [], beacon: null, ship: BASE_SHIP,
  player: {
    dmg: { hull: 30, hullMax: 100, shield: 0 }, flight: { boost: 1 }, secondaries: [], selected: 0, modules: [], novaArmed: false,
    consumables: [], pick: 0, overcharge: 0,
  },
  ...over,
});

test('a cleared patrol sector pays 30% less; one not cleared costs nothing', () => {
  const patrol = { ...createRun(4), sector: 3, twist: 'patrol', sectorScore: 2000, score: 2000, twistCredits: 50 };
  const card = routeCards(patrol)[0];
  // The sector earned 1050 ÷ 10 + 100 = 205 credits: the patrol takes 61 of them.
  assert.equal(advanceRun(patrol, left(), card).twistCredits, 50 - 61);
  assert.equal(advanceRun(patrol, left({ cleared: false }), card).twistCredits, 50);
  const plain = { ...patrol, twist: null };
  assert.equal(runCredits(patrol, left()), runCredits(plain, left()) - 61, "the warp shop's wallet counts the cut");
  const summary = endRun(patrol, left(), startingProgress(1)).summary;
  assert.equal(summary.fromTwists, 50 - 61);
  assert.equal(summary.credits, endRun(plain, left(), startingProgress(1)).summary.credits - 61);
});

test("the patrol's card reads its cut as a line of its own kind (not a gain's), and the HUD tags it with its minus", () => {
  const card = { index: 0, sectorSeed: 1, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: 'patrol' };
  assert.deepEqual(cardLines(card, 3).slice(-2), [{ kind: 'twist', text: 'ALLIED PATROL' }, { kind: 'cut', text: 'REWARD · −30% CREDITS' }]);
  assert.deepEqual(cardLines({ ...card, twist: 'ion' }, 3).at(-1), { kind: 'reward', text: 'REWARD · +40% CREDITS' });
  assert.equal(twistTag({ twist: 'patrol', enemies: [] }), 'ALLIED PATROL · −30%');
  assert.equal(twistTag({ twist: 'ion', enemies: [] }), 'ION STORM · +40%');
  assert.equal(twistNote('patrol'), 'ALLIED PATROL · TWO WINGMEN FLY WITH YOU');
});

test('the run summary shows a cut from twists as a minus', () => {
  const rows = summaryRows({
    score: 4340, best: 9000, newBest: false, sector: 3, sectorsCleared: 2, kills: 14, credits: 593,
    fromScore: 434, fromSectors: 200, fromChips: 20, fromTwists: -61, spent: 0, assisted: false,
  });
  assert.deepEqual(rows.at(-1), ['From twists', '−61']);
});

test('a saved summary keeps a cut from twists when it is read back', () => {
  const patrol = { ...createRun(4), sector: 3, twist: 'patrol', sectorScore: 2000, score: 2000 };
  const summary = endRun(patrol, left(), startingProgress(1)).summary;
  assert.equal(summary.fromTwists, -61);
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(summary))), summary);
});

// ---- On the route ----

test('patrols come from sector 2, about one twisted card in six, planet cards too; a card is still twisted about one time in two', () => {
  let cards = 0, twisted = 0, patrols = 0, planets = 0;
  for (let seed = 1; seed <= 400; seed++) {
    for (let sector = 1; sector <= 6; sector++) {
      for (const c of routeCards({ ...createRun(seed), sector, lastPlanet: 0 })) {
        cards++;
        if (c.twist) twisted++;
        if (c.twist !== 'patrol') continue;
        patrols++;
        if (c.planet) planets++;
      }
    }
  }
  assert.ok(twisted / cards > 0.46 && twisted / cards < 0.54, `${twisted} of ${cards} twisted`);
  assert.ok(patrols / twisted > 0.14 && patrols / twisted < 0.19, `${patrols} patrols of ${twisted} twisted`);
  assert.ok(planets > 0, 'a planet card can carry a patrol');
  assert.equal(createRun(9).twist, null, 'sector 1 has no twist');
});

// Each seed's cards for sectors 2–7, one letter per card's twist (- for none), drawn before the patrol was added.
const BEFORE = [
  'b- bi --- e-- i-s --',
  '-- -i i- ae- i- --',
  's- -bb -- -s- --- --',
  'bs bs -- -ia e- eb',
  '-b aa s-i -b -s- i-s',
  's- b- -bi -i ie --',
  '-s -e -- as -- eb',
  '-- s- sa i- -s- as',
  's- is -b b-- --- b-',
  'ea -ss -s -e i- --a',
  'b- i- a-b -a a-- i-',
  'sb b-a -e- -s- ies i-',
];
const LETTER = { ion: 'i', elite: 'e', bounty: 'b', salvage: 's', ambush: 'a' };

test("today's twists are unchanged for a seed: a card keeps the twist it drew, or a patrol takes it", () => {
  let kept = 0, taken = 0;
  BEFORE.forEach((row, i) => row.split(' ').forEach((before, sector) => {
    const now = routeCards({ ...createRun(i + 1), sector: sector + 1, lastPlanet: 0 });
    assert.equal(now.length, before.length);
    now.forEach((c, j) => {
      if (c.twist === 'patrol') {
        assert.notEqual(before[j], '-', `seed ${i + 1}: a patrol took a card that had no twist`);
        taken++;
      } else {
        assert.equal(c.twist ? LETTER[c.twist] : '-', before[j], `seed ${i + 1}, sector ${sector + 2}, card ${j}`);
        kept++;
      }
    });
  }));
  assert.ok(taken > 0 && kept > taken, `${taken} taken, ${kept} kept`);
});

// ---- The arrival ----

/** Sector `number` of a run, with `twist`: its first leg (a planet sector's space leg with `planet`), invincible. */
function sector(twist, { number = 3, planet = false, seed = 7 } = {}) {
  const run0 = { ...createRun(seed), sector: number, planet, twist };
  const sim = createSim(sectorOptions(run0));
  sim.invincible = true;
  return { run0, sim };
}

test('a patrol sector arrives with two wingmen beside you, staying the sector; a sector without one has none', () => {
  const { sim } = sector('patrol');
  assert.equal(sim.wing.length, 2);
  for (const w of sim.wing) {
    assert.equal(w.beacon, false, 'not a beacon wing: no timer runs on it');
    assert.ok(w.flight.position.distanceTo(sim.player.flight.position) < 120);
  }
  assert.equal(sim.beacon, null);
  const ev = sim.drainEvents();
  assert.equal(typed(ev, 'warpIn').length, 2, 'they jump in from hyperspace');
  assert.deepEqual(rosterRows(sim).map((r) => r.left), [null, null], 'the roster shows no seconds for them');
  assert.equal(arrivalText(sim).split('\n')[1], 'ALLIED PATROL · TWO WINGMEN FLY WITH YOU');
  run(sim, 60, () => controls(sim));
  assert.equal(sim.wing.length, 2, 'still with you a minute in');
  for (const twist of [null, ...TWIST_IDS.filter((t) => t !== 'patrol')]) assert.equal(sector(twist).sim.wing.length, 0, `${twist}`);
});

test("a patrol arrives from the wing's own stream: the sim's other draws go on as without it", () => {
  const patrol = sector('patrol').sim, plain = sector(null).sim;
  assert.equal(patrol.rng.next(), plain.rng.next());
});

test('a beacon in a patrol sector adds its own wing, up to four, and its warp-out leaves the patrol', () => {
  const { sim } = sector('patrol');
  sim.player.consumables = [{ id: 'beacon', count: 1 }];
  sim.player.pick = 0;
  const patrol = sim.wing.map((w) => w.id);
  const ev = run(sim, DT, () => controls(sim, { useConsumable: true }));
  assert.equal(typed(ev, 'consumableRefused').length, 0, 'the patrol does not hold the beacon back');
  const added = sim.wing.filter((w) => w.beacon);
  assert.equal(added.length, added[0].kit ? 1 : 2, 'its two wingmen, or one elite in their place (see planWing)');
  assert.equal(sim.wing.length, patrol.length + added.length);
  assert.ok(sim.wing.length <= MAX_WING);
  assert.equal(new Set(sim.wing.map((w) => w.callsign)).size, sim.wing.length);
  const out = run(sim, 41, () => controls(sim));
  assert.equal(typed(out, 'wingOut').length, added.length);
  assert.deepEqual(sim.wing.map((w) => w.id), patrol);
  assert.equal(sim.beacon, null);
});

test('a patrol wingman shot down is gone for the sector', () => {
  const { sim } = sector('patrol');
  landed(sim.wing);
  sim.wing[0].dmg.hull = 1;
  sim.wing[0].dmg.shield = 0;
  const [lost, kept] = sim.wing;
  sim.projectiles.spawn({ pos: lost.flight.position.clone().setY(lost.flight.position.y + lost.radius + 3), vel: { x: 0, y: -420, z: 0 }, damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, 0.2, () => controls(sim));
  assert.equal(typed(ev, 'wingDown').length, 1);
  assert.deepEqual(sim.wing, [kept]);
  run(sim, 20, () => controls(sim));
  assert.deepEqual(sim.wing, [kept]);
});

// ---- Across legs ----

test('in a planet sector the patrol comes down with you and climbs out with you, with the hull it had', () => {
  const { run0, sim: space } = sector('patrol', { planet: true });
  run(space, 2, () => controls(space));
  space.wing[0].dmg.hull = 33;
  space.wing[1].dmg.shield = 7;
  const pilots = (sim) => sim.wing.map((w) => [w.callsign, w.shipId, w.look, w.temper.spot, w.beacon]);
  const down = foldLeg(run0, space, 'surface');
  const surface = createSim(sectorOptions(down));
  surface.invincible = true;
  assert.deepEqual(pilots(surface), pilots(space), 'the same pilots, and no new patrol on the surface');
  assert.equal(surface.wing[0].dmg.hull, 33);
  assert.equal(surface.wing[1].dmg.shield, 7);
  assert.equal(surface.twist, null, 'the twist itself stays in the space legs');
  // On the surface they fly with you and clear the ground.
  let gap = Infinity;
  run(surface, 8, () => {
    for (const w of surface.wing) gap = Math.min(gap, w.flight.position.y - surface.terrain.surfaceAt(w.flight.position.x, w.flight.position.z));
    return controls(surface);
  });
  assert.ok(gap > 0, `a wingman went ${gap.toFixed(1)} into the ground`);
  assert.equal(surface.wing.length, 2);
  surface.wing[0].dmg.hull = 21;
  const orbit = createSim(sectorOptions(foldLeg(down, surface, 'orbit')));
  assert.deepEqual(pilots(orbit), pilots(space), 'the same pilots, and no new patrol in orbit');
  assert.equal(orbit.wing[0].dmg.hull, 21);
});

test('a patrol arrives only in the first leg: an orbit leg built with no carry brings none', () => {
  const run0 = { ...createRun(7), sector: 3, planet: true, twist: 'patrol', leg: 'orbit' };
  assert.equal(createSim(sectorOptions(run0)).wing.length, 0);
});

test('a patrol wingman lost in space stays lost on the surface and in orbit', () => {
  const { run0, sim: space } = sector('patrol', { planet: true });
  const kept = space.wing[1].callsign;
  space.wing[0].alive = false;
  const down = foldLeg(run0, space, 'surface');
  const surface = createSim(sectorOptions(down));
  assert.deepEqual(surface.wing.map((w) => w.callsign), [kept]);
  surface.wing[0].alive = false;
  const orbit = createSim(sectorOptions(foldLeg(down, surface, 'orbit')));
  assert.equal(orbit.wing.length, 0);
});

test('a warp ends the patrol; the next sector brings its own only if it is a patrol too', () => {
  const { run0, sim } = sector('patrol');
  const [card] = routeCards(run0);
  const next = createSim(sectorOptions(advanceRun(run0, sim, { ...card, twist: null })));
  assert.equal(next.wing.length, 0);
  const again = createSim(sectorOptions(advanceRun(run0, sim, { ...card, twist: 'patrol' })));
  assert.equal(again.wing.length, 2);
});
