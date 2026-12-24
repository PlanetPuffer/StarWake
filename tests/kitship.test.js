// How a kit ship is painted, lit and put together (render/kitship.js, render/kitflames.js): two draws a ship, whatever
// it carries. That the shaders compile is tests/kitgpu.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { createKit, SLOTS } from '../src/gen/shipkit/kit.js';
import { arm } from '../src/gen/shipkit/arsenal.js';
import { restState } from '../src/gen/shipkit/motion.js';
import { wornPalette } from '../src/gen/palettes.js';
import { FLAME } from '../src/render/flames.js';
import { stubCanvas, testHull } from './kithull.js';

stubCanvas();
const { buildKitShip, paintsOf, woundsOf } = await import('../src/render/kitship.js');

const LOADOUT = { primary: 'rail', secondaries: [{ id: 'seeker', charges: 3 }, { id: 'emp', charges: 1 }] };
const ship = (o = {}) => { const k = createKit(o), made = testHull(k); arm(k, made, o.loadout ?? LOADOUT); return buildKitShip(k, { palette: wornPalette(createRng(3), 'compact'), radius: 3, flame: made.flame, ...o }); };

test('a ship is two draws, its hull and its flames, whatever it carries', () => {
  for (const loadout of [{ primary: 'pulse', secondaries: [] }, LOADOUT]) {
    const drawn = [];
    ship({ loadout }).object.traverse((o) => { if (o.isMesh || o.isSprite || o.isPoints || o.isLine) drawn.push(o); });
    assert.equal(drawn.length, 2);
    for (const m of drawn) assert.ok(!Array.isArray(m.material) && m.geometry.groups.length === 0 && !m.frustumCulled);
  }
});

test('every paint has a colour, for every side and both versions', () => {
  for (const side of ['compact', 'hegemony', 'bloom', null]) for (const night of [false, true]) {
    const paints = paintsOf(wornPalette(createRng(1), side), { night });
    for (const name of SLOTS) assert.ok(paints[name]?.isColor, `${side} ${name}`);
  }
});

test("the Hegemony's paints are orange on cold graphite, worn, dress and the Nightjar's own", () => {
  const hsl = (color) => color.getHSL({}, THREE.SRGBColorSpace);
  for (let seed = 1; seed <= 12; seed++) for (const dress of [false, true]) for (const night of [false, true]) {
    const p = paintsOf(wornPalette(createRng(seed), 'hegemony', false, dress), { night }), name = `${seed} ${dress ? 'dress' : 'worn'} ${night ? 'night' : ''}`;
    const orange = hsl(p.accent), hull = hsl(p.body);
    assert.ok(orange.h > 20 / 360 && orange.h < 32 / 360, `${name}: neither red nor gold`);
    assert.ok(orange.s > 0.65 && orange.l > 0.5, `${name}: a dark or dull orange is brown`);
    if (night) assert.ok(Math.abs(hsl(p.patch).h - orange.h) < 4 / 360 && hsl(p.patch).s > 0.55, `${name}: its panels a burnt orange`);
    assert.ok(hull.h > 200 / 360 && hull.h < 225 / 360 && hull.s < 0.25, `${name}: a cold grey`);
  }
});

/** The hull's shader as three would hand it to the material, its includes still to be read. */
const compiled = (material) => {
  const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  material.onBeforeCompile(shader);
  return shader;
};

test('the hull\'s shader takes every one of its changes', () => {
  const { hull } = ship(), { vertexShader, fragmentShader, uniforms } = compiled(hull.material);
  for (const gone of ['beginnormal_vertex', 'begin_vertex']) assert.ok(!vertexShader.includes(`#include <${gone}>`), gone);
  for (const gone of ['map_fragment', 'roughnessmap_fragment', 'metalnessmap_fragment', 'emissivemap_fragment', 'aomap_fragment']) assert.ok(!fragmentShader.includes(`#include <${gone}>`), gone);
  assert.ok(vertexShader.includes('carry(movedAt, movedNormal)'));
  for (const u of ['uPaint', 'uAt', 'uStock', 'uHurt', 'uOpen', 'uFill', 'uRim', 'uLamp']) assert.ok(uniforms[u], u);
});

test('the flames follow the game\'s flame length, and the hull\'s fire with them', () => {
  const s = ship(), u = s.flame.material.uniforms, at = (length) => { s.pose(restState(), length); return [u.uLong.value, u.uGlow.value, s.hull.material.userData.u.uFire.value]; };
  const least = at(FLAME.least), top = at(FLAME.top), boost = at(FLAME.boost);
  for (let i = 0; i < 3; i++) assert.ok(least[i] < top[i] && top[i] < boost[i], `${i}`);
  assert.equal(u.uHalo.value, 1);
});

test('the flames ride the same moving parts as the hull', () => {
  const s = ship();
  assert.equal(s.flame.material.uniforms.uTurn.value, s.moves.uniforms.uTurn.value);
  assert.equal(compiled(s.hull.material).uniforms.uTurn.value, s.moves.uniforms.uTurn.value);
});

test('a ship\'s wounds are three broad painted plates seen from behind or above, the same each time', () => {
  const k = createKit();
  testHull(k);
  const g = k.finish(), a = woundsOf(g, createRng(9)), b = woundsOf(g, createRng(9));
  assert.equal(a.length, 3);
  assert.deepEqual(a, b);
});

test('a ship is given its wounds, or picks them, and says where they are', () => {
  const picked = ship().wounds;
  assert.equal(picked.length, 3);
  const given = picked.map((w) => w.clone().multiplyScalar(0.5)), s = ship({ wounds: given });
  assert.equal(s.wounds, given);
  assert.equal(s.hull.material.userData.u.uWound.value, given);
});

test('a ship may bring its own paints, and one with no engine is one draw', () => {
  const paints = paintsOf(wornPalette(createRng(1), 'hegemony'));
  const k = createKit();
  k.box([1, 1, 1], [0, 0, 0]);
  const s = buildKitShip(k, { palette: wornPalette(createRng(3), 'compact'), paints, radius: 3, flame: 1 });
  assert.equal(s.hull.material.userData.u.uPaint.value[0], paints.body);
  assert.equal(s.object.children.length, 1);
  assert.equal(s.flame, null);
  s.pose(restState(), 2.1);
});

test('a far ship is the same two draws with fewer triangles', () => {
  const near = ship(), far = ship({ fine: false });
  const count = (s) => s.hull.geometry.attributes.position.count / 3 + s.flame.geometry.index.count / 3;
  assert.ok(count(far) < count(near) * 0.75);
});
