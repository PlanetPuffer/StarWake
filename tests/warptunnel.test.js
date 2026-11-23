import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AdditiveBlending, BackSide } from 'three';
import { createWarpTunnel } from '../src/render/warptunnel.js';

test("the warp tunnel is hidden until the warp, additive light round the camera's line of sight, and flows with time", () => {
  const tunnel = createWarpTunnel();
  assert.equal(tunnel.object.visible, false);
  const m = tunnel.object.material;
  assert.equal(m.blending, AdditiveBlending);
  assert.equal(m.transparent, true);
  assert.equal(m.depthWrite, false);
  assert.equal(m.fog, false);
  assert.equal(m.side, BackSide);
  tunnel.object.geometry.computeBoundingBox();
  const box = tunnel.object.geometry.boundingBox;
  assert.ok(box.max.z - box.min.z > 400, 'it runs far down the line of sight');
  assert.ok(tunnel.object.position.z + box.min.z < -400 && tunnel.object.position.z + box.max.z > 0, 'from behind the camera to far ahead (−Z)');
  tunnel.update(2);
  assert.equal(m.uniforms.uTime.value, 2);
  tunnel.dispose();
});
