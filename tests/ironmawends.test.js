// An Ironmaw's end, both ways (four bosses design §10): every ship you can start with beats it, and the killing blow is
// drawn as the game draws it.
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
const { forwardOf } = await import('../src/sim/flight.js');

/** The ships a stock run of which the scripted pilot can bring its guns to bear with (the Shepherd's and Ironclad's it cannot, on any boss of this size). */
const SHIPS = ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'grafter', 'switchblade'];

test('each of them, stock, beats it within 150 s; and the pilot who ignores every part still wins', async () => {
  const { quickest, fight } = await loadFights((path) => import(`../src/${path}`));
  const stock = (ship) => ({ level: 1, side: ship === 'grafter' ? 'bloom' : null, loadout: {}, ship });
  for (const ship of SHIPS) {
    const { time } = quickest('ironmaw', stock(ship), { sector: 8 });
    assert.ok(time <= 150, `${ship}: ${time.toFixed(0)} s`);
  }
  const straight = fight('ironmaw', stock('wayfarer'), { sector: 8, guards: false });
  assert.ok(Number.isFinite(straight.time), 'never stuck');
});

test('killed by your own shot with blades in the air, the frames after draw: the wreck, no blades left to hurt', () => {
  const sim = arena({}, {}, 5), root = new THREE.Group(), actors = createActors(sim, root), camera = new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000);
  const boss = landed(sim.spawnBoss(new THREE.Vector3(0, 0, -300), 'ironmaw'));
  const p = sim.player.flight;
  let time = 0;
  const step = (extra) => {
    actors.beforeStep();
    sim.step(DT, controls(sim, extra));
    const events = actors.sync(DT, 1, (time += DT));
    actors.draw(DT, camera, 800);
    return events;
  };
  for (let i = 0; i < 60 * 8 && !boss.parts.some((x) => x.ai?.mode === 'burst'); i++) step(); // till a launcher is throwing
  assert.ok(actors.meshOf(boss), 'drawn');
  boss.dmg.hull = 0.001;
  boss.dmg.shield = 0;
  for (const part of boss.parts) part.dmg.shield = 0;
  let died = false;
  for (let i = 0; i < 60 * 4 && !died; i++) {
    const aimDir = boss.flight.position.clone().sub(p.position).normalize();
    died = step({ aimDir, fire: forwardOf(p.quaternion, new THREE.Vector3()).angleTo(aimDir) < 0.05 }).some((e) => e.type === 'explode' && e.id === boss.id);
  }
  assert.ok(died, 'your own shot');
  for (let i = 0; i < 60 * 3; i++) step();
  assert.equal(boss.alive, false);
  assert.equal(actors.meshOf(boss), null, 'its ship gone');
  let blades = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'blade') blades++; });
  assert.equal(blades, 0);
});
