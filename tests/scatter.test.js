// The scatter gun rework (weapons design §2): close pays, a little more reach, and a close kill refills the boost. The
// player's gun only: kits keep the flat gun and its reach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { createPrimary, falloffAt, primaryShot, scatterPattern } from '../src/sim/guns.js';
import { kitShot } from '../src/sim/kits.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { forwardOf } from '../src/sim/flight.js';
import { loadoutRows } from '../src/ui/loadout.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { boltWeight } from '../src/render/effects.js';
import { pilot, ENGAGE, SPREAD_LANDED } from './curvekit.js';
import { arena, controls, run, placeAhead, DT, landed } from './simkit.js';

const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} not ${b}`);
const gun = (level, ship) => primaryShot(createPrimary('scatter', level, { player: true }), TUNING_DEFAULTS, null, ship);
const SHIP = { fireRate: 1, range: 1, damage: 1, reach: { rail: 1, lance: 1 }, rail: { pierce: 0, rate: 1 } };

test("the player's scatter gun reaches 400 and keeps today's damage a pellet at its old reach of 300", () => {
  for (const level of [1, 5]) {
    const s = gun(level, SHIP), st = statsFor('scatter', level);
    close(s.life * s.speed, 400, 'reach');
    close(s.damage, st.damage, 'damage at 300');
    close(falloffAt(s.falloff, 0) * s.damage, st.close, 'up close');
    close(falloffAt(s.falloff, 150), falloffAt(s.falloff, 0), 'flat to 150');
    close(falloffAt(s.falloff, 225), (falloffAt(s.falloff, 0) + 1) / 2, 'a straight line');
    close(falloffAt(s.falloff, 300), 1, 'at 300');
    close(falloffAt(s.falloff, 350), 0.75, 'past 300');
    close(falloffAt(s.falloff, 400), 0.5, 'at 400');
  }
  // about 1.5 times the pulse blasters' damage a second with every pellet landing (80 at level 1, 192 at level 5)
  for (const [level, pulse] of [[1, 80], [5, 192]]) {
    const s = gun(level, SHIP);
    assert.ok(Math.abs((falloffAt(s.falloff, 0) * s.damage * s.pellets) / s.period / pulse - 1.5) < 0.05);
  }
});

test("every distance scales with the ship's range", () => {
  const s = gun(5, { ...SHIP, range: 1.2 });
  close(s.life * s.speed, 480, 'reach');
  close(falloffAt(s.falloff, 180), falloffAt(s.falloff, 0), 'flat to 180');
  close(falloffAt(s.falloff, 360), 1, 'at 360');
  close(falloffAt(s.falloff, 480), 0.5, 'at 480');
  close(s.falloff.full, 360, "the refill's reach");
});

test("a kit's scatter gun is the flat one: reach 300, no falloff, no refill", () => {
  const primary = createPrimary('scatter', 3);
  const s = kitShot(primary, TUNING_DEFAULTS, 100);
  close(s.life * s.speed, 300, 'reach');
  assert.equal(s.falloff, null);
});

/** A still target of `hull` `ahead` units in front of the player, held there through `seconds` of fire. */
function shoot(sim, ahead, { hull = 1000, fire = () => true, seconds = 0.05, settle = 1.2, role = 'dart', ready = () => {} } = {}) {
  const e = sim.spawnEnemy(role, new Vector3(0, 0, -ahead));
  e.dmg.hull = e.dmg.hullMax = hull;
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.radius = 40; // wide enough to take the whole cone at any reach
  ready(e);
  const events = run(sim, settle, (i) => {
    if (e.alive) placeAhead(sim, e, ahead);
    return controls(sim, { fire: i * DT < seconds && fire(i) });
  });
  return { e, events, lost: hull - e.dmg.hull };
}
const scatter = () => {
  const sim = arena({ primary: { id: 'scatter', level: 5 } });
  sim.bodies.length = 0;
  return sim;
};

test('a pellet hits harder up close than at 300, and less past it', () => {
  const per = (ahead) => {
    const sim = scatter(), before = sim.drainEvents(), { lost, events } = shoot(sim, ahead);
    const hits = events.filter((ev) => ev.type === 'hit').length;
    assert.ok(hits > 0, `no hit at ${ahead} (${before.length})`);
    return lost / hits;
  };
  const near = per(60), mid = per(230), far = per(370);
  assert.ok(near > mid * 1.05 && mid > far * 1.2, `${near.toFixed(2)}, ${mid.toFixed(2)}, ${far.toFixed(2)} a pellet`);
});

/** The boost gauge after a kill of one ship `ahead` off, from a near-empty boost. */
function killAt(sim, ahead, how = {}) {
  const f = sim.player.flight;
  f.boost = 5;
  f.refillTimer = 1e9; // only a refill adds to it
  const { e, events } = shoot(sim, ahead, { hull: 1, settle: 1.2, ...how });
  assert.ok(!e.alive, `lived at ${ahead}`);
  return { boost: f.boost, cues: events.filter((ev) => ev.type === 'boostRefill').length };
}

test('a kill by a pellet that has flown less than 300 refills the boost, once, with a cue', () => {
  const sim = scatter();
  const { boost, cues } = killAt(sim, 120);
  assert.equal(boost, Math.min(sim.playerParams.boostMax, 5 + statsFor('scatter', 5).refill * sim.playerParams.boostMax));
  assert.equal(cues, 1);
});

test('a kill past 300, or with another gun, refills nothing', () => {
  assert.deepEqual(killAt(scatter(), 360), { boost: 5, cues: 0 });
  const pulse = arena({ primary: { id: 'pulse', level: 5 } });
  pulse.bodies.length = 0;
  assert.deepEqual(killAt(pulse, 120), { boost: 5, cues: 0 });
});

test('what the game counts as no kill refills nothing: a husk, or a part off a ship that lives', () => {
  // a husk: the Bloom's claimed wreck, shot away, is no kill (see the world's destroy)
  const bloom = arena({ primary: { id: 'scatter', level: 5 } }, {}, 5, { sector: { number: 8, territory: { kind: 'border', sides: ['compact', 'bloom'] } } });
  bloom.bodies.length = 0;
  bloom.wakeWreck(bloom.spawnEnemy('gunboat', new Vector3(600, 0, 0)));
  run(bloom, DT * 2, () => controls(bloom));
  const husk = bloom.enemies.find((e) => e.alive && e.role === 'husk');
  assert.ok(husk, 'no husk');
  const f = bloom.player.flight, kills = bloom.kills;
  f.boost = 5;
  f.refillTimer = 1e9;
  husk.dmg.hull = 1;
  husk.dmg.shield = husk.dmg.flesh = 0;
  husk.radius = 40;
  run(bloom, 1.2, (i) => {
    f.position.copy(husk.flight.position).z += 120; // it stays on its wreck: you are put 120 off it, facing it
    f.velocity.set(0, 0, 0);
    f.quaternion.identity();
    return controls(bloom, { fire: i < 3 });
  });
  assert.deepEqual([husk.alive, bloom.kills - kills, f.boost], [false, 0, 5]);
  // a turret shot off a carrier that lives on
  const sim = scatter();
  sim.bodies.length = 0;
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'carrier'));
  run(sim, DT * 2, () => controls(sim));
  const part = sim.enemies.find((e) => e.mount?.host === boss && e.role === 'turret');
  const g = sim.player.flight;
  g.boost = 5;
  g.refillTimer = 1e9;
  part.dmg.hull = 1;
  part.dmg.shield = part.dmg.flesh = 0;
  run(sim, 1.2, (i) => {
    g.position.copy(part.flight.position).addScaledVector(part.mount.up, 100); // out along its own side, facing it
    g.velocity.set(0, 0, 0);
    g.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), part.mount.up.clone().negate());
    return controls(sim, { fire: i < 3 });
  });
  assert.deepEqual([part.alive, boss.alive, g.boost], [false, true, 5]);
});

test('a pellet a mirror plate turns back loses its falloff', async () => {
  const { createProjectiles } = await import('../src/sim/projectiles.js');
  const { reflectBolt } = await import('../src/sim/reflect.js');
  const pool = createProjectiles(1), s = gun(5, SHIP);
  pool.spawn({ pos: new Vector3(), vel: new Vector3(0, 0, -s.speed), damage: s.damage, owner: 'player', life: s.life, radius: 1, falloff: s.falloff });
  pool.step(DT);
  let bolt;
  pool.forEachActive((b) => { bolt = b; });
  assert.ok(bolt.damage > s.damage);
  reflectBolt(bolt, bolt.pos.clone(), forwardOf(arena().player.flight.quaternion, new Vector3()), { damage: 0.5, life: 1 }, 1);
  const turned = bolt.damage;
  pool.step(DT);
  assert.equal(bolt.damage, turned);
});

test("the dock shows your pellet up close and far off, and the 400 reach", () => {
  const [row] = loadoutRows(mergeLoadout({ primary: { id: 'scatter', level: 5 } }), TUNING_DEFAULTS, BASE_SHIP);
  const by = Object.fromEntries(row.stats);
  assert.equal(by['Pellet damage up close'], '12');
  assert.equal(by['Pellet damage at full reach'], '4.5');
  assert.equal(by.Range, '400');
});

test('a pellet is drawn as heavy as it hits', () => {
  assert.equal(boltWeight({ falloff: null, damage: 3, full: 9 }), 1);
  assert.equal(boltWeight({ falloff: {}, damage: 4.5, full: 9 }), 0.5);
});

test("the model rates your scatter gun where you land it from, and the envelope's at its flat figures", () => {
  const flat = pilot(5, 1, 'hegemony', 'scatter', { flat: true }), yours = pilot(5, 1, 'hegemony', 'scatter');
  const fall = gun(5, SHIP).falloff;
  assert.ok(Math.abs(yours.dps / flat.dps - falloffAt(fall, ENGAGE) * SPREAD_LANDED) < 1e-9, `×${(yours.dps / flat.dps).toFixed(3)}`);
});

test("the refill's cue is on the gauge's fill, which covers the track once full", async () => {
  const { readFileSync } = await import('node:fs');
  const page = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  assert.match(page, /\.g-boost\.gauge-refill \.gauge-fill \{[^}]*animation: boost-refill/);
});

test('your pattern: eight pellets inside the same 5 degrees, two down the middle, whatever its turn', () => {
  const s = gun(5, SHIP), out = [];
  assert.equal(s.pellets, 8);
  for (const turn of [0, 1, 2.4, 5]) {
    s.pattern(s.pellets, s.cone, turn, out);
    const off = out.map((p) => Math.hypot(p.x, p.y) * (180 / Math.PI));
    assert.equal(off.length, 8);
    assert.ok(off.every((d) => d < 5), 'inside the cone');
    assert.equal(off.filter((d) => d <= 0.3).length, 2, 'two in the middle');
  }
});

test("a kit's pattern is the sunflower it was", () => {
  assert.equal(kitShot(createPrimary('scatter', 5), TUNING_DEFAULTS, 10).pattern, scatterPattern);
});

test('dead on a still dart or strafer, some of every shot lands, out to the full reach', () => {
  for (const role of ['dart', 'strafer']) for (const d of [30, 100, 200, 300, 390]) {
    const sim = scatter();
    sim.bodies.length = 0;
    const e = sim.spawnEnemy(role, new Vector3(0, 0, -d));
    e.dmg.hull = e.dmg.hullMax = 1e5;
    e.dmg.shield = e.dmg.shieldMax = 0;
    run(sim, 3, () => (placeAhead(sim, e, d), controls(sim, { fire: true })));
    assert.ok(e.dmg.hull < 1e5, `${role} at ${d}: untouched`);
  }
});
