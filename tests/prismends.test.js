// A Prism's end (four bosses design §10): every ship you can start with beats it, nobody wins by sitting it out, and the
// killing blow is drawn as the game draws it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { arena, controls, landed, DT } = await import('./simkit.js');
const { loadFights } = await import('./bosstimekit.js');
const { bossSim } = await import('./bossquarrykit.js');
const { forwardOf } = await import('../src/sim/flight.js');

/** The ships whose guns the scripted pilot can bring to bear, stock (the Shepherd's, Mattock's and Ironclad's it cannot, on a boss of this size). */
const SHIPS = ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'grafter', 'switchblade'];

test('each of them, stock, beats it within 150 s; and the pilot who ignores every part still wins', async () => {
  const { quickest, fight } = await loadFights((path) => import(`../src/${path}`));
  const stock = (ship) => ({ level: 1, side: ship === 'grafter' ? 'bloom' : null, loadout: {}, ship });
  for (const ship of SHIPS) {
    const { time } = quickest('prism', stock(ship), { sector: 8 });
    assert.ok(time <= 150, `${ship}: ${time.toFixed(0)} s`);
  }
  assert.ok(Number.isFinite(fight('prism', stock('wayfarer'), { sector: 8, guards: false }).time), 'never stuck');
});

test('a player parked 900 off who never fires does not win through their squadron: it stands after 150 s', () => {
  for (const seed of [1, 2]) {
    const sim = bossSim({ boss: 'prism', number: 8, wing: 3, mates: 3, seed }), { boss } = sim, me = sim.player;
    const off = me.flight.position.clone().sub(boss.flight.position).setLength(900), from = sim.time;
    while (boss.alive && sim.time - from < 150) {
      me.flight.position.copy(boss.flight.position).add(off).clampLength(0, 0.95 * sim.plan.arena);
      me.flight.velocity.set(0, 0, 0);
      me.dmg.hull = me.dmg.hullMax;
      sim.step(DT, controls(sim));
      sim.drainEvents();
    }
    assert.ok(boss.alive, `seed ${seed}: down after ${(sim.time - from).toFixed(0)} s`);
  }
});

test('its last ship killed by your own shot, with its line in the air: the frames after draw the wreck, and nothing of it fires on', () => {
  const sim = arena({}, {}, 5), root = new THREE.Group(), actors = createActors(sim, root), camera = new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000);
  const boss = landed(sim.spawnBoss(new THREE.Vector3(0, 0, -300), 'prism'));
  const p = sim.player.flight;
  let time = 0;
  const step = (extra) => {
    actors.beforeStep();
    sim.step(DT, controls(sim, extra));
    const events = actors.sync(DT, 1, (time += DT));
    actors.draw(DT, camera, 800);
    return events;
  };
  boss.dmg.hull = 0.55 * boss.dmg.hullMax;
  sim.updateBossPhase();
  for (let i = 0; i < 60 * 2 && !boss.split; i++) step();
  assert.ok(boss.split);
  const { bodies } = boss.split, lancer = bodies.find((b) => b.role === 'lancer');
  /** Your guns on `ship` till it falls. */
  const shoot = (ship) => {
    Object.assign(ship.dmg, { hull: 0.001, shield: 0 });
    if (ship.dmg.staying) ship.dmg.staying.seal = 0;
    for (let i = 0; i < 60 * 6 && ship.alive; i++) {
      const aimDir = ship.flight.position.clone().sub(p.position).normalize();
      step({ aimDir, fire: forwardOf(p.quaternion, new THREE.Vector3()).angleTo(aimDir) < 0.05 });
    }
    assert.equal(ship.alive, false, `${ship.role}: your own shot`);
  };
  for (const ship of bodies) if (ship !== lancer) shoot(ship);
  assert.ok(boss.alive && lancer.alive);
  for (let i = 0; i < 60 * 8 && !sim.lines.some((l) => l.ship === lancer); i++) step();
  assert.ok(sim.lines.length > 0, 'a line in the air');
  shoot(lancer);
  assert.equal(boss.alive, false);
  for (let i = 0; i < 60 * 3; i++) step();
  assert.equal(sim.lines.length, 0);
  for (const s of [boss, ...bodies]) assert.equal(actors.meshOf(s), null, `${s.role}: gone`);
});
