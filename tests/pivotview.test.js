// The gun mounts as drawn (src/render/ships.js, src/render/actors.js): each pivot's barrels drawn where the sim fires
// them from (src/sim/pivots.js), kicked back along their barrel as each shot leaves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planBuilt } from './shipkit.js';
import { pickPalette } from '../src/gen/palettes.js';
import { barrel, createPivots, gunPoint } from '../src/sim/pivots.js';
import { PIVOT_ROLES, fixedMount } from './pivotkit.js';

// Enough of a 2D canvas for the engine glow texture (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { buildShipMesh, shipGeometries } = await import('../src/render/ships.js');
const { recoil, RECOIL_IN, RECOIL_OUT } = await import('../src/render/actors.js');

const KIT = ['gunboat', 'frigate', 'ironmaw', 'flak', 'battery', 'beamtower', 'mortar', 'pointdef', 'popup', 'flakbattery', 'rocketcarrier', 'smokegun']; // raiderlooks.test.js, bosslooks.test.js, groundkit.test.js
const ROLES = PIVOT_ROLES.filter((role) => !KIT.includes(role));

/** A ship of `role` at rest at the origin, its mounts turned at random within their limits; and its mesh. */
function posed(role, seed) {
  const rng = createRng(seed), plan = planBuilt(rng, role);
  const ship = { plan, flight: { position: new Vector3(), quaternion: new Quaternion() }, pivots: createPivots(plan) };
  const mesh = buildShipMesh(plan, { ...pickPalette(createRng(seed), 'raider', role), finish: 'flesh' }); // flesh: no canvas textures
  plan.pivots.forEach((v, k) => {
    const [y0, y1] = v.yaw ?? [-Math.PI, Math.PI];
    ship.pivots[k].yaw = rng.range(y0, y1);
    ship.pivots[k].pitch = rng.range(...v.pitch);
  });
  return { plan, ship, mesh };
}

/** Where gun `g` (planned at rest) is drawn in `mesh`'s frame, carried by its pivot `k`'s barrels. */
function drawnGun(mesh, plan, k, g) {
  mesh.updateMatrixWorld(true);
  const barrels = mesh.getObjectByName(`slide${k}`).children[0];
  return barrels.localToWorld(new Vector3(...plan.guns[g]));
}

test("each mount's drawn barrels lie where the sim fires from, at any turn", () => {
  for (const role of ROLES) for (let seed = 0; seed < 8; seed++) {
    const { plan, ship, mesh } = posed(role, seed);
    plan.pivots.forEach((v, k) => {
      mesh.userData.setPivot(k, ship.pivots[k].yaw, ship.pivots[k].pitch, 0);
      for (const g of v.guns) {
        const drawn = drawnGun(mesh, plan, k, g), sim = gunPoint(ship, g, new Vector3());
        assert.ok(drawn.distanceTo(sim) < 1e-6, `${role} seed ${seed} gun ${g}: drawn ${drawn.toArray()} fired from ${sim.toArray()}`);
      }
    });
  }
});

test('the parts on each mount are drawn under it, the turning body apart from the elevating barrels', () => {
  for (const role of ROLES) {
    const plan = planBuilt(createRng(2), role), keys = Object.keys(shipGeometries(plan));
    plan.pivots.forEach((v, k) => {
      if (!fixedMount(v)) assert.ok(keys.some((key) => key.endsWith(`@pivot${k}`)), `${role}: pivot ${k}'s body in ${keys}`);
      assert.ok(keys.some((key) => key.endsWith(`@elev${k}`)), `${role}: pivot ${k}'s barrels in ${keys}`);
    });
    assert.ok(!keys.some((key) => key.includes('@cannon')), 'no cannon groups left');
  }
});

test('a kick slides the barrels back along their barrel (a hatch, out along it), their body staying put', () => {
  for (const role of ROLES) {
    const { plan, ship, mesh } = posed(role, 3);
    plan.pivots.forEach((v, k) => {
      if (!v.kick) return; // a tower's head has none
      const { yaw, pitch } = ship.pivots[k], g = v.guns[0];
      mesh.userData.setPivot(k, yaw, pitch, 0);
      const body = mesh.getObjectByName(`pivot${k}`).children.find((c) => c.isMesh);
      mesh.updateMatrixWorld(true);
      const rest = drawnGun(mesh, plan, k, g), bodyAt = body?.localToWorld(new Vector3(1, 2, 3)); // a fixed launcher has no body
      mesh.userData.setPivot(k, yaw, pitch, v.kick);
      const kicked = drawnGun(mesh, plan, k, g), moved = kicked.clone().sub(rest);
      assert.ok(Math.abs(moved.length() - Math.abs(v.kick)) < 1e-9, `${role}: kicked ${moved.length()} of ${v.kick}`);
      const back = barrel(ship, k, new Vector3()).multiplyScalar(-Math.sign(v.kick));
      assert.ok(moved.normalize().angleTo(back) < 1e-6, `${role}: straight ${v.kick > 0 ? 'back' : 'out'} along the barrel`);
      if (body) assert.ok(body.localToWorld(new Vector3(1, 2, 3)).distanceTo(bodyAt) < 1e-12, `${role}: its body stays put`);
    });
  }
});

test('recoil rises over RECOIL_IN and is gone after RECOIL_OUT', () => {
  assert.equal(RECOIL_IN, 0.04);
  assert.equal(RECOIL_OUT, 0.25);
  assert.equal(recoil(Infinity), 0, 'never fired');
  assert.equal(recoil(-0.01), 0);
  assert.equal(recoil(0), 0);
  assert.ok(Math.abs(recoil(0.02) - 0.5) < 1e-12);
  assert.ok(Math.abs(recoil(0.04) - 1) < 1e-12);
  assert.ok(Math.abs(recoil(0.165) - 0.5) < 1e-12);
  assert.equal(recoil(0.29), 0);
  assert.equal(recoil(0.3), 0);
});
