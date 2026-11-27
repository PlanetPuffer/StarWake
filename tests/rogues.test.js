// Rogues in the sim (the sides design, §3): every rogue carries a bounty its red rings show (one plain, two an elite,
// three the bounty twist's ace), paid when you or your wing down it and never when another side does; and rogue
// raids jump in mid-sector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { environmentOf } from '../src/gen/scene.js';
import { createRun, planWaves, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { ROGUE_BOUNTY, ROGUE_RINGS } from '../src/sim/sides.js';
import { bountyFor } from '../src/sim/twists.js';
import { PRICES } from '../src/sim/progress.js';
import { warpPrice } from '../src/sim/warpshop.js';
import { DT, controls, landed, run } from './simkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const rings = (ship) => ship.plan.parts.filter((p) => p.material === 'mark' && p.shape === 'ring').length;

function field(raiders = 'rogue', options = {}) {
  const sim = createSim({ seed: 5, environment: 'belt', raiders, ...options });
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  sim.invincible = true;
  return sim;
}

const at = (sim, dz) => sim.player.flight.position.clone().add(new Vector3(0, 0, -dz));

/** Kill `e` with one overwhelming shot of `owner`'s (for `side`, an NPC's) from straight above; the steps' events. */
function killBy(sim, e, owner, side) {
  landed(e);
  e.stun = 100;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, e.radius + 4, 0)), vel: new Vector3(0, -420, 0), damage: 1e6, owner, life: 1, radius: 0.6, side });
  const ev = [];
  for (let i = 0; i < 6 && e.alive; i++) {
    sim.step(DT, controls(sim));
    ev.push(...sim.drainEvents());
  }
  assert.equal(e.alive, false, 'it went down');
  return ev;
}

test('a rogue wears its bounty in rings: one for a plain rogue, two for an elite, three for an ace; other sides none', () => {
  assert.deepEqual(ROGUE_RINGS, { plain: 1, elite: 2, ace: 3, reaver: 3 }); // a Reaver's own (see reaver.test.js)
  const sim = field();
  assert.equal(rings(sim.spawnEnemy('strafer', at(sim, 300))), 1);
  assert.equal(rings(sim.spawnEnemy('strafer', at(sim, 320), undefined, undefined, { rings: ROGUE_RINGS.elite })), 2);
  assert.equal(rings(sim.spawnEnemy('strafer', at(sim, 340), undefined, undefined, { rings: ROGUE_RINGS.ace })), 3);
  assert.equal(rings(field('hegemony').spawnEnemy('strafer', at(sim, 300))), 0);
});

test("a fenced rogue (a boss's add, a caller's pack) fights only you and carries no bounty: no rings, and it pays nothing", () => {
  const sim = field();
  const e = sim.spawnEnemy('strafer', at(sim, 300), undefined, undefined, { fenced: true });
  assert.equal(e.side, 'rogue');
  assert.equal(rings(e), 0);
  const ev = killBy(sim, e, 'player');
  assert.equal(sim.bounty, 0);
  assert.equal(typed(ev, 'bounty').length, 0);
});

test("a rogue's bounty is small against the shop: a sector's twenty rogues pay about one warp-shop consumable", () => {
  const prices = Object.keys(PRICES.consumable).map(warpPrice);
  const sector = 20 * ROGUE_BOUNTY.plain;
  assert.ok(sector >= 0.5 * Math.min(...prices) && sector <= Math.max(...prices), `${sector} for twenty, the shop ${Math.min(...prices)}–${Math.max(...prices)}`);
  assert.ok(ROGUE_BOUNTY.elite > ROGUE_BOUNTY.plain && ROGUE_BOUNTY.elite < bountyFor(1));
});

test('a rogue you or your wing down pays its bounty, an elite more; one another side downs pays nothing', () => {
  for (const [owner, side, pays] of [['player', undefined, true], ['wing', undefined, true], ['enemy', 'hegemony', false]]) {
    const sim = field();
    const e = sim.spawnEnemy('strafer', at(sim, 300));
    const ev = killBy(sim, e, owner, side);
    assert.equal(sim.bounty, pays ? ROGUE_BOUNTY.plain : 0, owner);
    assert.equal(typed(ev, 'bounty').length, pays ? 1 : 0);
  }
  const sim = field();
  const elite = sim.spawnEnemy('strafer', at(sim, 300), undefined, undefined, { rings: ROGUE_RINGS.elite });
  sim.makeElite(elite);
  killBy(sim, elite, 'player');
  assert.equal(sim.bounty, ROGUE_BOUNTY.elite);
  const other = field('hegemony');
  killBy(other, other.spawnEnemy('strafer', at(other, 300)), 'player');
  assert.equal(other.bounty, 0, 'a Hegemony raider carries no bounty');
});

/** A run's sector `number` held by `territory` with `twist`, its first leg, invincible. */
function sector(territory, { number = 5, twist = null, seed = 3 } = {}) {
  const sim = createSim(sectorOptions({ ...createRun(seed), sector: number, twist, territory }));
  sim.invincible = true;
  return sim;
}
const RIVAL = { kind: 'rival', sides: ['hegemony'], wing: 0 };

test("the bounty twist's ace is a rogue in three rings, and still pays bountyFor; the tag counts the ace's pay alone", async () => {
  const { twistTag } = await import('../src/ui/hud.js');
  const sim = sector(RIVAL, { twist: 'bounty' });
  let ace = null;
  for (let i = 0; i < 400 * 60 && !ace; i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    ace = sim.enemies.find((e) => e.ace && e.alive) ?? null;
    if (!ace && sim.phase === 'wave') sim.killAllEnemies(); // hurry on to the ace's wave
  }
  assert.ok(ace, 'the ace came');
  assert.equal(ace.side, 'rogue');
  assert.equal(rings(ace), 3);
  const before = sim.bounty;
  killBy(sim, ace, 'player');
  assert.equal(sim.bounty - before, bountyFor(5));
  assert.equal(sim.acePaid, bountyFor(5));
  assert.equal(twistTag(sim), `BOUNTY PAID · +${bountyFor(5)} CREDITS`);
});

test('a group flies for the side its wave plans it on; a raid jumps in from hyperspace, its rogues, and says so', () => {
  let seed = 0, waves;
  const find = (s) => planWaves(createRng(s).fork('waves'), 5, environmentOf(s), {
    eliteRng: createRng(s).fork('elites'), kitRng: createRng(s).fork('kits'), territory: RIVAL, sideRng: createRng(s).fork('wave sides'), raidRng: createRng(s).fork('rogue raid'),
  });
  do waves = find(++seed); while (!waves.flat().some((g) => g.raid));
  const sim = createSim(sectorOptions({ ...createRun(seed), sector: 5, twist: null, territory: RIVAL, sectorSeed: seed }));
  sim.invincible = true;
  assert.deepEqual(sim.waves, waves, 'the world plans its waves as planWaves does, on the same streams');
  const seen = new Map();
  const ev = run(sim, 400, () => {
    for (const e of sim.enemies) if (!seen.has(e.id)) seen.set(e.id, e);
    if (sim.phase === 'wave') sim.killAllEnemies(); // hurry the waves along, once each ship is seen
    return controls(sim);
  });
  const raid = [...seen.values()].filter((e) => e.raid);
  assert.ok(raid.length > 0, 'the raid came');
  for (const e of raid) assert.equal(e.side, 'rogue');
  assert.equal(typed(ev, 'rogueRaid').length, 1, 'one message for the raid');
  const warped = new Set(typed(ev, 'warpIn').map((w) => w.id));
  for (const e of raid) assert.ok(warped.has(e.id), 'it jumps in');
  for (const e of seen.values()) if (!e.raid && e.wave !== null) assert.ok(['hegemony', 'bloom'].includes(e.side), `${e.role} ${e.side}`);
});
