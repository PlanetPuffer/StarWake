// The seismic charge drawn (src/render/seismicring.js) costs no garbage: by itself, so that no other test settles how node runs it. What it shows: seismicring.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { DT } from './simkit.js';
import { SEISMIC } from '../src/sim/seismic.js';
import { createSeismicRings } from '../src/render/seismicring.js';

test('drawing a drum, its silence or its ring allocates next to nothing', () => {
  setFlagsFromString('--expose-gc');
  const gc = runInNewContext('gc'), rings = createSeismicRings(new THREE.Group());
  const charge = { phase: 'roll', t: 0, r: 0, at: new THREE.Vector3(0, 0, -150), up: new THREE.Vector3(0.1, 1, 0.2).normalize() };
  for (const phase of ['roll', 'hush', 'ring']) {
    charge.phase = phase;
    const draw = (i) => {
      const part = (i % 200) / 200;
      charge.t = phase === 'roll' ? SEISMIC.fuse * part : SEISMIC.hush * part;
      charge.r = phase === 'ring' ? SEISMIC.reach * part : 0;
      rings.begin(); rings.add(charge, i * DT); rings.end();
    };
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
