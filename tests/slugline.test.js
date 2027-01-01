// The light of a railgun's lane (src/render/slugline.js) costs no garbage. What it shows: destroyerdrawn.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { madeBy } from './madekit.js';
import { DT } from './simkit.js';
import { createSlugLines } from '../src/render/slugline.js';

test('drawing a lane or the line that burns after it allocates next to nothing', () => {
  const slugs = createSlugLines(new THREE.Group()), muzzle = new THREE.Vector3(0, 7.5, -55);
  const lane = { phase: 'hold', t: 0.4, from: muzzle.clone(), to: new THREE.Vector3(0, 7.5, -1555), dir: new THREE.Vector3(0, 0, -1) };
  for (const phase of ['follow', 'hold', 'wait', 'burn']) {
    lane.phase = phase;
    const draw = (i) => { slugs.begin(); slugs.add(lane, muzzle); slugs.end(i * DT); };
    const made = madeBy(draw);
    assert.ok(made < 0.5, `${phase}: ${made} made a frame`);
  }
});
