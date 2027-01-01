// The light of a railgun's lane (src/render/slugline.js) costs no garbage: by itself, so that no other test settles how node runs it. What it shows: destroyerdrawn.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { DT } from './simkit.js';
import { createSlugLines } from '../src/render/slugline.js';

test('drawing a lane or the line that burns after it allocates next to nothing', () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc'), slugs = createSlugLines(new THREE.Group()), muzzle = new THREE.Vector3(0, 7.5, -55);
  const lane = { phase: 'hold', t: 0.4, from: muzzle.clone(), to: new THREE.Vector3(0, 7.5, -1555), dir: new THREE.Vector3(0, 0, -1) };
  for (const phase of ['follow', 'hold', 'wait', 'burn']) {
    lane.phase = phase;
    const draw = (i) => { slugs.begin(); slugs.add(lane, muzzle); slugs.end(i * DT); };
    for (let i = 0; i < 20000; i++) draw(i);
    let each = Infinity;
    for (let k = 0; k < 12 && each >= 300; k++) {
      gc();
      const was = process.memoryUsage().heapUsed;
      for (let i = 0; i < 1000; i++) draw(i);
      each = Math.min(each, (process.memoryUsage().heapUsed - was) / 1000);
    }
    assert.ok(each < 300, `${phase}: ${Math.round(each)} bytes a frame`);
  }
});
