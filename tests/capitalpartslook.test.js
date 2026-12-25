// How a capital ship's parts look (its turrets, batteries, bays, engines and emitters): a paint of their own that stands
// apart from the hull they sit on, the rim light the bosses wear, and lights on their guns, in their side's
// colours and nothing like a required target's beacon.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { BASTION, CAPITAL_PLANS, MERIDIAN } from '../src/gen/capitalplan.js';
import { ALLY_COLOR, RIMMED_FINISHES, TYPE_COLORS } from '../src/gen/palettes.js';
import { planShip } from '../src/gen/shipplan.js';
import { withParts } from './capitalkit.js';

// Enough of a 2D canvas for the paint's textures (see pivotview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { BEACON_COLOR, buildShipMesh, CALLER_BEACON, RIM_STRENGTH } = await import('../src/render/ships.js');
const { createTurrets, turretPose } = await import('../src/render/turrets.js');
const { get, specOf } = await import('../src/render/kitbuild.js');
const { SLOTS } = await import('../src/gen/shipkit/kit.js');

/** How far apart two colours look: the distance between them in sRGB, each channel 0 to 1. */
const apart = (a, b) => {
  const [x, y] = [a, b].map((c) => new THREE.Color(c).getRGB({}, THREE.SRGBColorSpace));
  return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b);
};

for (const plan of Object.values(CAPITAL_PLANS)) {
  test(`the ${plan.name}'s parts wear a paint of their own, apart from its hull and its trim`, () => {
    const { cap } = withParts(5, plan.design);
    assert.ok(cap.parts.length > 20);
    for (const p of cap.parts) {
      assert.equal(p.palette, cap.palette, p.role);
      for (const k of ['body', 'accent', 'dark', 'glow', 'rim']) assert.equal(p.palette[k], plan.partColors[k], `${p.role} ${k}`);
    }
    const { body, rim, glow } = plan.partColors;
    for (const c of [plan.colors.hull, plan.colors.trim, plan.colors.panel]) assert.ok(apart(body, c) > 0.35, `body against ${c.toString(16)}: ${apart(body, c)}`);
    // The Bastion's amber is a ram's (TYPE_COLORS.amber) on purpose: it is the Hegemony's lamplight, on guns bolted to a hull.
    for (const c of [rim, glow]) {
      assert.ok(apart(c, plan.colors.window) > 0.35, 'its lights against the windows');
      for (const [name, other] of [['a required target', BEACON_COLOR], ['a radar', CALLER_BEACON], ['an ally', ALLY_COLOR], ...Object.entries(TYPE_COLORS).filter(([k]) => !(k === 'amber' && plan === BASTION)).map(([k, t]) => [k, t.hex])]) {
        assert.ok(apart(c, other) > 0.12, `${c.toString(16)} is near ${name}'s: ${apart(c, other)}`);
      }
    }
  });
}

test('the two sides\' parts are told apart: the Compact\'s cool, the Hegemony\'s warm', () => {
  const [cool, warm] = [MERIDIAN, BASTION].map((p) => new THREE.Color(p.partColors.rim));
  assert.ok(cool.b > cool.r && warm.r > warm.b);
});

test('every painted part of a capital\'s wears the rim the bosses wear, its turrets\' instances too', () => {
  for (const { design, partColors } of Object.values(CAPITAL_PLANS)) {
    const { cap } = withParts(5, design), want = new THREE.Color(partColors.rim).multiplyScalar(RIM_STRENGTH).toArray();
    assert.ok(RIMMED_FINISHES.includes(cap.palette.finish), 'no swatch holds its program');
    const rimOf = (m) => m.userData.u?.uRim ?? m.userData.rim; // a kit ship's is among its dials (kitship.js)
    const painted = (m) => ['body', 'accent'].includes(m.name) || rimOf(m);
    for (const role of new Set(cap.parts.map((p) => p.role))) {
      const p = cap.parts.find((x) => x.role === role), materials = [];
      buildShipMesh(p.plan, p.palette).traverse((o) => { if (o.isMesh && painted(o.material)) materials.push(o.material); });
      assert.ok(materials.length > 0, role);
      for (const m of materials) assert.deepEqual(rimOf(m).value.toArray(), want, role);
    }
    const view = createTurrets(), t = cap.parts.find((p) => p.role === 'pdturret'), mesh = turretPose();
    view.update([{ ship: t, mesh }]);
    const rims = view.object.children.map((m) => rimOf(m.material)).filter(Boolean);
    assert.ok(rims.length > 0);
    for (const r of rims) assert.deepEqual(r.value.toArray(), want);
    view.dispose();
  }
});

test('a capital\'s guns glow as they are drawn, near and far: a light at every muzzle, turning with the barrels, and one on the house', () => {
  for (const role of ['pdturret', 'terracegun']) for (const side of ['compact', 'hegemony']) for (let seed = 1; seed <= 12; seed++) for (const fine of [true, false]) {
    const plan = planShip(createRng(seed), role), built = get(specOf(plan, side), fine), { position, slot, part } = built.geometry.attributes;
    const lamps = [];
    for (let v = 0; v < position.count; v++) {
      if (SLOTS[slot.getX(v)] !== 'lamp') continue;
      const k = part.getX(v);
      lamps.push({ at: new THREE.Vector3().fromBufferAttribute(position, v), elevates: k >= 0 && built.parts[k].on >= 0 });
    }
    const what = `${side} ${role} ${seed} ${fine ? 'near' : 'far'}`;
    for (const g of plan.guns) assert.ok(lamps.some((l) => l.elevates && l.at.distanceTo(new THREE.Vector3(...g)) < 0.15 * plan.radius), `${what}: a muzzle unlit`);
    assert.ok(lamps.some((l) => !l.elevates), `${what}: no light on its house`);
  }
});
