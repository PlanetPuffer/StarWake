import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ROGUE_WORLD, ROGUE_SPACE, planSector, shellOf } from '../src/gen/scene.js';
import { createRogueSky, rogueSkyGlsl } from '../src/render/roguesky.js';

const GLSL = rogueSkyGlsl(), FAR = ROGUE_WORLD.under / (1 - ROGUE_WORLD.wide), DOWN = new THREE.Vector3(...ROGUE_WORLD.way);
/** The sky's own sums, the lines of its shader that are of plain numbers, run here. */
const { wideFrom, reach } = new Function('const { sqrt, max, min, pow } = Math;' + `const WORLD_WIDE = ${GLSL.match(/WORLD_WIDE = ([\d.]+)/)[1]};
${['wideFrom', 'reach'].map((name) => GLSL.match(new RegExp(`float ${name}\\(.*`))[0].replace(/^float/, 'function').replace(/\bfloat /g, '')).join('\n')}
return { wideFrom, reach };`)();
const degrees = (wide) => THREE.MathUtils.radToDeg(Math.asin(wide));
/** As `rogueSky` does it: the point of the ground met from `eye` along `d`, from the sector's middle, in the world's distances. */
function met(eye, d) {
  const from = eye.clone().divideScalar(FAR), o = DOWN.clone().sub(from), far = o.length();
  return from.addScaledVector(d, reach(d.dot(o) / far, far));
}
const aslant = (turn) => DOWN.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0).cross(DOWN).normalize(), turn);

test('from the middle each ray reads the paint along itself: the picture is the approved one', () => {
  for (const turn of [0, 0.3, 0.8, 1.1]) assert.ok(met(new THREE.Vector3(), aslant(turn)).normalize().distanceTo(aslant(turn)) < 1e-9);
  assert.ok(Math.abs(degrees(wideFrom(1)) - 67.7) < 0.05);
});

test('the world grows as you come down to it, to 75° a side at its air, and draws in as you climb', () => {
  const wide = (down) => degrees(wideFrom((FAR - down) / FAR));
  assert.ok(wide(-1600) < wide(0) && wide(0) < wide(700) && wide(700) < wide(1350));
  assert.ok(Math.abs(wide(1350) - 74.95) < 0.1, `${wide(1350)}`);
});

test('what a ray meets is on the ground of the body you go down to, and its land spreads as you near it', () => {
  const plan = planSector(11, ROGUE_SPACE, { descent: true }), body = plan.planets[plan.descent], middle = new THREE.Vector3(...body.pos);
  for (const eye of [new THREE.Vector3(), new THREE.Vector3(900, 500, -700), DOWN.clone().multiplyScalar(1350)]) for (const turn of [0, 0.4, 0.9]) {
    assert.ok(Math.abs(met(eye, aslant(turn)).multiplyScalar(FAR).distanceTo(middle) - body.radius) < 1, 'on its ground');
  }
  const down = DOWN.clone().multiplyScalar(FAR - shellOf(body)), before = met(new THREE.Vector3(), aslant(0.1)).angleTo(DOWN), after = met(down, aslant(0.1)).angleTo(DOWN);
  assert.ok(Math.abs(before / after - 2400 / 1050) < 0.1, `2.3 times as large at its air: ${before / after}`);
});

test('the edge, its light and the gleam are of where the eye is, not in the paint; what reads the sky has them all', (t) => {
  let paint;
  const sky = createRogueSky(new THREE.Vector3(0.77, 0.5, 0.39)), { material } = sky.object, stars = sky.object.children[0].material;
  t.mock.method(THREE.CubeCamera.prototype, 'update', (renderer, scene) => { paint = scene.material.fragmentShader; });
  sky.bake({});
  assert.doesNotMatch(paint, /reflect|exp\(-edge|3\.5\)/);
  for (const shader of [material.fragmentShader, stars.vertexShader]) assert.match(shader, /rogueSky\(cameraPosition, /); // three's own, set each frame: nothing to keep or to make
  for (const m of [material, stars]) assert.ok(m.uniforms.uSky && m.uniforms.uSunWay);
  assert.ok(material.uniforms.uNoise, 'its finer ground');
});
