// Your perks never reach a wingman (the wing fixes, 2026-12-07; docs/backlog.md, Ships part 3: built but untested).
// A wingman flies its ship's stock numbers and the wing's guns, whatever your ship's perks and traits; your rank's
// perks that are yours (aboard, the route, your dress paint, your marking) never touch it either. Only the rank perks
// made for your squadron reach it, as they are meant to (their own tests: allyelites, squadmates, ranks).
// Each test flies the same scripted moment twice, once in a stock ship and once in a ship carrying every perk's edits,
// exaggerated so that any leak shows, and asks that the wing come out of both alike.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { SHIPS, SHIP_IDS, shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { NO_PERKS, rankPerks } from '../src/sim/ranks.js';
import { DT, controls, landed, run } from './simkit.js';

const KIT = Object.freeze({ primary: 'scatter', secondaries: ['flak'], module: 'repair', shield: 'bulwark', level: 3 });
const SIDE = 'compact';
const stock = () => shipStats({ ...startingProgress(5), side: SIDE });

/** Edit `record` at dotted `path` by `op` ('mul', 'add' or 'set'), as progress.js's perks do. */
function edit(record, [path, op, value]) {
  const keys = path.split('.'), last = keys.pop();
  const at = keys.reduce((o, k) => o?.[k], record);
  if (!at) return; // a trait's numbers this ship has not got (another ship's Shade)
  at[last] = op === 'mul' ? at[last] * value : op === 'add' ? at[last] + value : value;
}

/** A stock ship carrying every ship's every perk (gain and cost), then exaggerated: any of them reaching a wingman shows. */
function perky() {
  const s = structuredClone(stock());
  for (const id of SHIP_IDS) for (const pair of SHIPS[id].perks) for (const p of pair) for (const e of [...p.gain, ...p.cost]) edit(s, e);
  return Object.assign(s, {
    hull: 3, shield: 3, shieldDelay: -2, speed: 1.5, turn: 1.5, boost: 2, damage: 3, fireRate: 2, hitCap: 0.05,
    brace: { cruising: 0.25, boosting: 0.25 }, ram: { taken: 0.1, dealt: 1 }, falloff: { near: 4, far: 4 },
    kinds: Object.fromEntries(Object.keys(s.kinds).map((k) => [k, 3])), shieldEdge: 3, secondWind: 0.95, slipstream: 1,
    modules: { ...s.modules, repair: 3, drone: { damage: 3, rate: 3 } }, secondaries: { ...s.secondaries, damage: 3, blast: 3, lock: 0.2, charges: 3 },
  });
}

/** A quiet belt arena flown in `ship` (rocks moved off), you invincible and held still. */
function arenaIn(ship, extra = {}) {
  const sim = createSim({ seed: 5, environment: 'belt', loadout: mergeLoadout({}), ship, raiders: 'rogue', ...extra });
  sim.invincible = true;
  for (const a of sim.asteroids ?? []) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return sim;
}

const hold = (s, [x, y, z], vel = [0, 0, 0]) => {
  s.flight.position.set(x, y, z);
  s.flight.velocity.set(...vel);
  s.flight.quaternion.set(0, 0, 0, 1);
  return s;
};

/** What a wingman is made of: its toughness, flight numbers, look and kit. */
const madeOf = (w) => ({
  hull: w.dmg.hullMax, shield: w.dmg.shieldMax, regen: w.dmg.regenRate, delay: w.dmg.regenDelay, cap: w.dmg.hitCap ?? null,
  flesh: w.dmg.fleshMax ?? 0, params: w.params, palette: w.palette,
  kit: w.kit && { secondaries: w.kit.secondaries.map((s) => s.stats), module: w.kit.module?.stats ?? null, shield: w.kit.shieldStats, shot: w.kit.primary?.shot ?? null },
});

test('a wingman is built alike whatever perks your ship carries: its hull, shield, flight, look and kit', () => {
  for (const elite of [false, true]) {
    const call = (sim) => landed(elite ? sim.callWing({ kit: KIT }) : sim.callWing({ elite: false })).map(madeOf);
    assert.deepEqual(call(arenaIn(perky())), call(arenaIn(stock())), elite ? 'an elite' : 'a plain wing');
  }
});

/** Fly `steps` of a moment set up by `setup(sim, wing)` and driven by `each(sim, wing)`; what the wing's hull and shield come to. */
function moment(ship, setup, each, seconds = 1, extra = {}) {
  const sim = arenaIn(ship, extra), wing = landed(sim.callWing({ elite: false }));
  setup(sim, wing);
  run(sim, seconds, () => {
    hold(sim.player, [0, 0, 0]);
    each(sim, wing);
    return controls(sim);
  });
  return wing.map((w) => [Math.round(w.dmg.hull * 1e6) / 1e6, Math.round(w.dmg.shield * 1e6) / 1e6, Math.round(w.dmg.hullMax * 1e6) / 1e6]);
}

test("an enemy's bolts hurt a wingman alike, your brace (Fortress, Momentum), hull cap and second wind never its", () => {
  for (const boosting of [false, true]) {
    const setup = (sim, wing) => {
      sim.player.flight.boosting = boosting;
      hold(wing[1], [0, 0, 5000]);
      wing[0].dmg.hull = 0.3 * wing[0].dmg.hullMax; // under any second wind
      wing[0].dmg.shield = 0;
    };
    const each = (sim, wing) => {
      sim.player.flight.boosting = boosting;
      hold(wing[0], [0, 0, -80]);
      hold(wing[1], [0, 0, 5000]);
      if (Math.round(sim.time / DT) % 10 === 0) {
        sim.projectiles.spawn({ pos: new Vector3(0, 5, -80), vel: new Vector3(0, -420, 0), damage: 4, owner: 'enemy', life: 1, radius: 0.6, damageKind: 'kinetic' });
      }
    };
    const a = moment(perky(), setup, each), b = moment(stock(), setup, each);
    assert.deepEqual(a, b, boosting ? 'boosting' : 'cruising');
    assert.ok(b[0][0] < 0.3 * b[0][2] - 1e-6, 'the bolts landed');
  }
});

test('a wingman crashing into the ground takes the whole crash, your Ram plate never its', () => {
  const setup = (sim, wing) => hold(wing[1], [0, 0, 5000]);
  let first = true;
  const each = (sim, wing) => {
    hold(wing[1], [0, 0, 5000]);
    if (!first) return;
    first = false;
    const g = sim.terrain.surfaceAt(0, -80);
    hold(wing[0], [0, g + wing[0].radius * 0.8 - 0.5, -80], [0, -20, 0]); // into it at 20, under GROUND_CRASH: a hit, not a wreck
  };
  const extra = { surface: { biome: 'ice' } };
  const a = moment(perky(), setup, each, 0.2, extra);
  first = true;
  const b = moment(stock(), setup, each, 0.2, extra);
  assert.deepEqual(a, b);
  assert.ok(b[0][1] < b[1][1], 'it crashed');
});

test("a wingman's guns hit alike near you and far, your Marksman, Knife fighter, lean and edge never theirs", () => {
  // Your falloff is read by the target's distance from you (world.js reachFactor), so the target sits inside NEAR_SHOT,
  // between it and FAR_SHOT, and past FAR_SHOT, the wingman always just short of it, in its guns' reach (WING_GUN). The
  // target is shielded, its shield thin enough to break, so your edge on a shield and the hull behind it both show.
  for (const range of [120, 400, 800]) {
    const dealt = (ship) => {
      const sim = arenaIn(ship), wing = landed(sim.callWing({ elite: false }));
      const dart = hold(sim.spawnEnemy('dart', new Vector3(0, 0, -range)), [0, 0, -range]);
      dart.dmg.hull = dart.dmg.hullMax = 5000;
      dart.dmg.shield = dart.dmg.shieldMax = 20;
      dart.stun = 100;
      run(sim, 2, () => {
        hold(sim.player, [0, 0, 0]);
        hold(wing[0], [0, 0, 100 - range]);
        hold(wing[1], [0, 0, 5000]);
        hold(dart, [0, 0, -range]);
        return controls(sim);
      });
      return [dart.dmg.hull, dart.dmg.shield];
    };
    const a = dealt(perky()), b = dealt(stock());
    assert.deepEqual(a, b, `at ${range}`);
    assert.ok(b[0] < 5000, `at ${range} the wing broke its shield and hit its hull`);
  }
});

test("your rank's own perks never reach a wingman: a Grand Marshal's plain wingman is a Recruit's", () => {
  const ranked = (points) => shipStats({ ...startingProgress(5), side: SIDE, standing: { [SIDE]: { points } } });
  assert.deepEqual(ranked(400).perks, rankPerks(10));
  assert.deepEqual(ranked(0).perks, NO_PERKS);
  const call = (ship) => landed(arenaIn(ship).callWing({ elite: false })).map(madeOf);
  assert.deepEqual(call(ranked(400)), call(ranked(0)), 'no dress paint, no marking, the same toughness and flight');
});
