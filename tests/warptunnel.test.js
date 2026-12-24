import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Mesh, OneFactor, OneMinusSrcAlphaFactor, PerspectiveCamera } from 'three';
import { createWarpTunnel, overTunnel } from '../src/render/warptunnel.js';
import { createStarStreaks } from '../src/render/starstreaks.js';

const IN = { cover: 1, tunnel: 1, run: 2, mouth: 0 };

test("the warp tunnel is hidden until the warp, light round the camera's line of sight over what is behind it", () => {
  const { object, draw } = createWarpTunnel(), [walls, mouth] = object.children;
  assert.equal(object.visible, false);
  draw(IN);
  assert.equal(object.visible, true);
  assert.equal(walls.material.uniforms.uTravel.value, 2);
  for (const { material: m } of [walls, mouth]) {
    assert.deepEqual([m.blendSrc, m.blendDst], [OneFactor, OneMinusSrcAlphaFactor], 'its light is added to what its cover lets through');
    assert.deepEqual([m.transparent, m.depthWrite, m.fog], [true, false, false]);
  }
  const box = new Box3().setFromObject(walls);
  assert.ok(box.min.z < -400 && box.max.z > 0, 'from behind the camera to far ahead (−Z)');
  assert.ok(walls.renderOrder > 10 && mouth.renderOrder > walls.renderOrder);
  draw({ ...IN, cover: 0 });
  assert.equal(object.visible, false);
});

test('its far end is shut by the dark, and comes to the camera as light', () => {
  const { object, draw } = createWarpTunnel(), mouth = object.children[1], { uOpen } = mouth.material.uniforms;
  draw(IN);
  const far = mouth.position.z;
  assert.ok(far < -500 && uOpen.value === 0);
  let last = far;
  for (const near of [0.2, 0.5, 0.8, 1]) {
    draw({ ...IN, mouth: near });
    assert.ok(mouth.position.z > last, 'it goes away again');
    last = mouth.position.z;
  }
  assert.ok(last > -5 && last < 0 && uOpen.value === 1, 'it does not fill the view');
});

test('the streaking stars keep off the line of sight, where the ship is, and Low draws half of them', () => {
  const { object, draw } = createStarStreaks(), camera = new PerspectiveCamera(70, 2), look = { stars: 1, stretch: 0.5, travel: 10 };
  const star = object.geometry.attributes.star;
  for (let i = 0; i < star.count; i++) assert.ok(Math.hypot(star.getX(i), star.getY(i)) > 6, `star ${i} is on the ship`);
  assert.equal(object.visible, false);
  draw(look, camera, 'high');
  assert.ok(object.visible);
  assert.equal(object.geometry.instanceCount, star.count);
  assert.equal(object.material.uniforms.uAspect.value, 2);
  draw(look, camera, 'low');
  assert.equal(object.geometry.instanceCount, star.count / 2);
  draw({ ...look, stars: 0 }, camera, 'low');
  assert.equal(object.visible, false);
});

test('it shuts out all of the sector, however near the camera, and only the ship is drawn before it', () => {
  const { object } = createWarpTunnel(), ship = new Group(), hull = new Mesh(), calls = [];
  ship.add(hull);
  overTunnel(ship);
  const renderer = { getContext: () => ({ depthRange: (...range) => calls.push(range) }) };
  hull.onBeforeRender(renderer);
  hull.onAfterRender(renderer);
  const [[, shipFar], back] = calls;
  assert.deepEqual(back, [0, 1], 'all that is drawn after the ship is as near as it');
  for (const part of object.children) {
    const z = /gl_Position\.z = (-?[\d.]+) \* gl_Position\.w/.exec(part.material.vertexShader);
    const depth = (Number(z?.[1]) + 1) / 2;
    assert.ok(depth > shipFar && depth < 0.02, `at depth ${depth}`); // 0.02 is a hundredth of a unit past the near plane
    assert.ok(hull.renderOrder > part.renderOrder, 'its flames are under the tunnel');
  }
});
