// The shield of a dropship over your base as it is drawn (src/render/landershield.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createLanderShields } from '../src/render/landershield.js';
import { SHELL_RADIUS } from '../src/render/shieldshell.js';
import { DROPSHIPS } from '../src/gen/shipkit/dropships.js';

const EYE = new THREE.Vector3(0, 0, 900);
function scene(side = 'hegemony') {
  const root = new THREE.Group(), shields = createLanderShields(root), mesh = new THREE.Object3D();
  mesh.position.set(100, 50, -20);
  mesh.rotation.y = 1;
  const ship = { id: 7, alive: true, dmg: { shield: 100, shieldMax: 100 }, lander: { size: 1, side, shielded: true } }, entries = new Map([[7, { ship, mesh }]]);
  const shown = () => root.children.filter((c) => c.visible), ripples = () => shown()[0].material.uniforms.uRipple.value.filter((r) => r.w >= 0).length;
  return { root, shields, ship, mesh, entries, shown, ripples };
}

test('one shell round the whole of each dropship that has its shield, made before any comes; none once it is gone', () => {
  for (const side of ['hegemony', 'compact']) {
    const { root, shields, ship, mesh, entries, shown } = scene(side);
    const made = root.children.length;
    assert.equal(shown().length, 0);
    shields.sync(entries, 10, EYE);
    assert.equal(shown().length, 1);
    assert.equal(root.children.length, made);
    const [shell] = shown();
    shell.updateMatrixWorld();
    mesh.updateMatrixWorld();
    for (const [x, y, z, a, b, c] of DROPSHIPS[side].solids.hull) for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
      const p = shell.worldToLocal(mesh.localToWorld(new THREE.Vector3(x + i * a, y + j * b, z + k * c)));
      assert.ok(p.length() < 1.1 * SHELL_RADIUS, `${side}: a corner ${(p.length() / SHELL_RADIUS).toFixed(2)} of the way out`);
    }
    ship.alive = false;
    shields.sync(entries, 11, EYE);
    assert.equal(shown().length, 0);
  }
});

test('it ripples on the shell where it is hit, thins as it wears, and tears away as it fails', () => {
  const { shields, ship, entries, shown, ripples } = scene();
  shields.sync(entries, 10, EYE);
  const on = shields.struck(ship, new THREE.Vector3(100, 60, -20), 13);
  assert.ok(on.y > 65, 'on the shell, not on the hull');
  shields.struck(ship, new THREE.Vector3(100, 60, -20), 13.01);
  shields.sync(entries, 13.1, EYE);
  assert.equal(ripples(), 1);
  const { uniforms: u } = shown()[0].material;
  assert.deepEqual([u.uThin.value, u.uPatch.value.w, u.uBurst.value], [0, 0, 0]);
  ship.dmg.shield = 20;
  shields.sync(entries, 13.2, EYE);
  assert.ok(u.uThin.value > 0.7 && u.uPatch.value.w > 0);
  Object.assign(ship.dmg, { shield: 0, shieldMax: 0 });
  ship.lander.shielded = false;
  shields.sync(entries, 14, EYE);
  shields.sync(entries, 14.5, EYE);
  assert.ok(u.uBurst.value > 0 && u.uBurst.value < 1 && Number.isFinite(u.uThin.value));
  shields.sync(entries, 16, EYE);
  assert.equal(shown().length, 0);
});

test('seen from inside it, its far side is drawn', () => {
  const { shields, entries, mesh, shown } = scene();
  shields.sync(entries, 10, mesh.position);
  assert.equal(shown()[0].material.uniforms.uInside.value, 1);
  shields.sync(entries, 10, EYE);
  assert.equal(shown()[0].material.uniforms.uInside.value, 0);
});
