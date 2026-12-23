// How the Hive-ark is drawn (see render/hiveark.js and render/hivewreck.js): what you see stays what you hit, its parts
// stay the size the sim has them, and its membrane is lost in a nebula's gas as its body is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HIVE, MAW } from '../src/gen/hiveplan.js';
import { planHivePart } from '../src/gen/hiveparts.js';
import { spitterDesign, finishPlan } from '../src/gen/shipplan.js';
import { createRng } from '../src/core/rng.js';
import { fleshPieces, lipsPieces } from '../src/render/hiveark.js';
import { bridgePieces, deckPieces, oldHullPieces } from '../src/render/hivewreck.js';
import { shieldMaterial } from '../src/render/shield.js';

const solid = (name) => HIVE.solids.filter((s) => s.part === name);
const each = (geometry, fn) => {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) fn(p.getX(i), p.getY(i), p.getZ(i));
};

test('its folded flesh stays within a few units of the cylinders it collides as, at both qualities', () => {
  for (const sides of [64, 24]) for (const spec of solid('flesh')) {
    const [cx, cy, mid] = spec.center;
    for (const g of fleshPieces(spec, sides, HIVE.colors)) each(g, (x, y, z) => {
      const d = Math.hypot(x - cx, y - cy), inner = spec.half - Math.abs(z - mid) > 40;
      if (d < 1e-6) return; // an end's middle
      assert.ok(d <= spec.radius * 1.03 + 0.01, `${d.toFixed(1)} out of ${spec.radius}`);
      if (inner) assert.ok(d >= spec.radius * 0.939, `${d.toFixed(1)} in from ${spec.radius}`);
    });
  }
});

test('the wreck on its back stands on the box it collides as, torn inward, never far out of it', () => {
  const [hull] = solid('oldhull'), proud = 6;
  const pieces = [...oldHullPieces(hull, HIVE.colors), ...deckPieces(hull, HIVE.colors)];
  for (const g of pieces) each(g, (...at) => at.forEach((v, i) => {
    assert.ok(Math.abs(v - hull.center[i]) <= hull.half[i] + proud, `axis ${i}: ${v.toFixed(1)}`);
  }));
});

test('its lips are uneven and stay within a few units of the ring they collide as, the way in left open', () => {
  const [lips] = solid('lips');
  const radii = [];
  for (const g of lipsPieces(lips, 64, HIVE.colors)) each(g, (x, y, z) => {
    const r = Math.hypot(x - lips.center[0], y - lips.center[1]);
    radii.push(r);
    assert.ok(r >= MAW.half[0] + 6 && r <= lips.outer + 2.01, `radius ${r.toFixed(1)}`);
    assert.ok(Math.abs(z - lips.center[2]) <= lips.half + 6, `z ${z.toFixed(1)}`);
  });
  assert.ok(new Set(radii.map((r) => Math.round(r))).size > 25, 'not a clean disc');
});

test('a broken section\'s lips are drawn round their solid, wherever that stands', () => {
  const [lips] = solid('lips');
  for (const center of [[0, 0, 0], [12, 7, -40]]) for (const g of lipsPieces({ ...lips, center }, 64, HIVE.colors)) each(g, (x, y, z) => {
    assert.ok(Math.hypot(x - center[0], y - center[1]) <= lips.outer + 2.01);
    assert.ok(Math.abs(z - center[2]) <= lips.half + 6);
  });
});

test('its listing bridge fills the box it collides as: neither face far inside it or out of it', () => {
  const [bridge] = solid('bridge');
  const [cx, cy, cz] = bridge.center, [hx, hy, hz] = bridge.half;
  const boxes = bridgePieces(bridge, HIVE.colors).pieces.filter((g) => g.type === 'BoxGeometry').map((g) => (g.computeBoundingBox(), g.boundingBox));
  for (const g of bridgePieces(bridge, HIVE.colors).pieces.filter((p) => p.type === 'BoxGeometry')) each(g, (x, y, z) => {
    assert.ok(Math.abs(x - cx) <= hx + 4 && y <= cy + hy + 4 && Math.abs(z - cz) <= hz + 4, `${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`);
  });
  for (let y = cy - hy + 3; y < cy + hy - 4; y += 6) {
    const here = boxes.filter((b) => b.min.y <= y && b.max.y >= y);
    assert.ok(Math.max(...here.map((b) => b.max.x)) >= cx + hx - 5, `starboard face at ${y}`);
    assert.ok(Math.min(...here.map((b) => b.min.x)) <= cx - hx + 5, `port face at ${y}`);
  }
});

test('its parts are drawn within their size, and its spitters keep the muzzle and mount of the bare one', () => {
  for (const role of ['bay', 'engine', 'emitter', 'firenode', 'pdturret']) {
    const plan = planHivePart(createRng(7), role);
    for (const p of plan.parts) {
      const points = p.path ? p.path.map((v) => ({ at: v.map((x, i) => x + p.pos[i]), size: p.girth })) : [{ at: p.pos, size: Math.max(...p.size) }];
      for (const { at, size } of points) assert.ok(Math.hypot(...at) + size / 2 <= plan.radius * 1.0001, `${role} ${p.kind}`);
    }
  }
  for (let seed = 0; seed < 20; seed++) {
    const rng = createRng(seed), bare = finishPlan(rng, 'pdturret', spitterDesign(rng)), grown = planHivePart(createRng(seed), 'pdturret');
    assert.equal(grown.radius, bare.radius);
    assert.deepEqual(grown.guns, bare.guns);
    assert.deepEqual(grown.pivots, bare.pivots);
  }
});

test('its membrane takes the scene\'s fog, so a nebula never shows it clearer than the ship inside it', () => {
  const material = shieldMaterial();
  assert.equal(material.fog, true);
  // Only an exponential fog declares a density: a surface's linear fog must still compile it.
  assert.match(material.fragmentShader, /#ifdef FOG_EXP2\s+if \( uSkin/);
  assert.match(material.fragmentShader, /uSkin > 0\.5 \) gl_FragColor\.rgb \*= exp\( -fogDensity/);
});
