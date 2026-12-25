// The Carrier's flight deck (src/sim/carrierfight.js): the fighters standing on it are its first stage's strikes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STRIKE } from '../src/sim/carrierfight.js';
import { createActors } from '../src/render/actors.js';
import { arena, controls, DT } from './simkit.js';

// Enough of a canvas for the textures the view draws (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

/** A carrier 700 off, here, and a player who sits still and cannot be hurt. */
function deckArena(seed = 5) {
  const sim = arena({}, {}, seed), boss = sim.spawnBoss(new THREE.Vector3(0, 0, -700));
  const events = [];
  const run = (seconds, each) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      sim.player.dmg.hull = sim.player.dmg.hullMax;
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { throttle: -1 }));
      events.push(...sim.drainEvents());
      each?.();
    }
  };
  const on = (mode) => sim.enemies.filter((e) => e.alive && e.onStrip && (!mode || e.onStrip.mode === mode));
  return { sim, boss, events, run, on };
}
const flying = (sim, boss) => sim.enemies.filter((e) => e.alive && e.carrier === boss.id);
const shootDown = (sim, craft) => {
  const down = new THREE.Vector3(0, 1, 0).applyQuaternion(sim.boss.flight.quaternion);
  sim.projectiles.spawn({ pos: craft.flight.position.clone().addScaledVector(down, 40), vel: down.multiplyScalar(-600).add(sim.boss.flight.velocity), damage: 200, owner: 'player', life: 0.5, radius: 0.6 });
};

test('it arrives with its fighters standing on its deck, which neither fire nor fill the field', () => {
  const { sim, boss, events, run, on } = deckArena();
  assert.equal(on().length, boss.plan.strip.spots.length);
  run(3);
  assert.equal(on('parked').length, 8);
  assert.equal(boss.fighters, 0);
  assert.equal(events.filter((e) => e.type === 'shot' && on().some((c) => c.id === e.id)).length, 0);
  assert.ok(sim.spawnEnemy('dart', new THREE.Vector3(200, 0, 0)), 'room in the field');
});

test('a strike is two of them off the catapults, their places left empty, and never more than six fly', () => {
  const { sim, boss, events, run, on } = deckArena();
  const stood = new Set(on().map((e) => e.id));
  let most = 0, lit = 0;
  run(STRIKE.first + 0.5);
  assert.equal(on('roll').length, 2);
  run(8, () => { lit = Math.max(lit, boss.deck.tell); });
  assert.equal(flying(sim, boss).length, 2);
  assert.ok(flying(sim, boss).every((e) => stood.has(e.id)), 'the ones that stood there');
  assert.equal(on().length, 6);
  assert.ok(lit > 0.9, 'the lamps ran');
  run(60, () => { most = Math.max(most, flying(sim, boss).length); });
  assert.equal(most, STRIKE.most);
  assert.equal(events.filter((e) => e.type === 'scramble').length, STRIKE.most);
});

test('one shot where it stands pays, and is one fewer to take off', () => {
  const { sim, run, on } = deckArena();
  run(1);
  const craft = on('parked')[0], score = sim.score;
  shootDown(sim, craft);
  run(0.3);
  assert.equal(craft.alive, false);
  assert.ok(sim.score > score);
  assert.equal(on().length, 7);
});

test('a stage that outlasts them brings more up the lifts, never out of thin air', () => {
  const { sim, boss, run, on } = deckArena();
  run(1);
  for (const c of on()) c.alive = false;
  const seen = new Set(sim.enemies.map((e) => e.id));
  let rose = 0;
  run(14, () => {
    for (const e of sim.enemies) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      if (e.role === 'dart') { assert.equal(e.onStrip?.mode, 'rise'); rose++; }
    }
  });
  assert.equal(rose, 2);
  assert.equal(flying(sim, boss).length, 2);
});

test('its lifts shot at as they rise bring up a pair a strike at most, and each lift pays once', () => {
  const { sim, run, on } = deckArena();
  run(1);
  for (const c of on()) c.alive = false;
  const rose = new Set(), before = sim.score, scores = [];
  let tick = 0;
  run(40, () => {
    for (const c of on()) {
      rose.add(c.id);
      if (tick % 12 === 0 && c.onStrip.mode !== 'rise') shootDown(sim, c); // as soon as it has risen
    }
    if (++tick % Math.round(1 / DT) === 0) scores.push(sim.score);
  });
  assert.ok(rose.size >= 4 && rose.size <= 2 * Math.ceil(40 / STRIKE.every), `${rose.size} rose`);
  assert.ok(sim.score > before);
  assert.equal(sim.score, scores[12], 'nothing paid once each lift has');
});

test('with the fore deck gone, what stands aft stays and no longer launches', () => {
  const { sim, boss, run, on } = deckArena();
  run(1);
  for (const p of boss.parts) p.alive = false; // no bays to launch from either
  boss.phase = 2;
  run(12);
  assert.equal(on('parked').length, 8);
});

test('they burn with the ship, and pay nothing for it', () => {
  const { sim, boss, run, on } = deckArena();
  run(1);
  boss.dmg.shield = 0;
  boss.dmg.hull = 1;
  for (const p of boss.parts) p.alive = false;
  boss.phase = 3;
  const kills = sim.kills, down = new THREE.Vector3(0, -1, 0);
  sim.projectiles.spawn({ pos: boss.flight.position.clone().addScaledVector(down, 150), vel: down.multiplyScalar(-900), damage: 1e9, owner: 'player', life: 0.5, radius: 0.6 });
  run(0.4);
  assert.equal(boss.alive, false);
  assert.equal(on().length, 0);
  assert.equal(sim.kills, kills + 1, 'only the ship');
});

test('drawn in the sim with a strike on its catapults, it is killed by your own shot and the frames after draw', () => {
  const sim = arena({}, {}, 5), actors = createActors(sim, new THREE.Group()), boss = sim.spawnBoss(new THREE.Vector3(0, 0, -700));
  const frames = (seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) { sim.player.dmg.hull = sim.player.dmg.hullMax; actors.beforeStep(); sim.step(DT, controls(sim, { throttle: -1 })); actors.sync(DT, 1, sim.time); } };
  frames(STRIKE.first + 1);
  assert.ok(sim.enemies.some((e) => e.onStrip?.mode === 'roll'));
  boss.phase = 3;
  for (const p of boss.parts) p.alive = false;
  boss.dmg.shield = 0;
  boss.dmg.hull = 1;
  const from = boss.flight.position.clone().add(new THREE.Vector3(0, -150, 0));
  sim.projectiles.spawn({ pos: from, vel: new THREE.Vector3(0, 900, 0), damage: 1e9, owner: 'player', life: 0.5, radius: 0.6 });
  frames(4);
  assert.equal(boss.alive, false);
  assert.ok(sim.enemies.every((e) => !e.onStrip), 'nothing left standing on a deck');
  actors.dispose();
});

test('its fighters are one size, on the deck and out of a bay, and big enough to be seen on it', () => {
  const sim = arena({}, {}, 5), boss = sim.spawnBoss(new THREE.Vector3(0, 0, -700));
  const own = sim.enemies.filter((e) => e.role === 'dart');
  assert.equal(own.length, 8);
  assert.ok(own.every((e) => e.radius === boss.plan.strip.craft && e.radius > 4));
});
