// The prison barge's scrap storm as it is drawn (render/bargestorm.js) against the one that hurts (sim/bargestorm.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { createBargeStorm } from '../src/render/bargestorm.js';
import { UNIT } from '../src/gen/warships/bargelayout.js';
import { STORM } from '../src/sim/bargestorm.js';

test('scrap is drawn over her wherever it hurts there, and none through the hull she still has', () => {
  const group = new Group(), view = createBargeStorm(group);
  const flight = { position: new Vector3(), quaternion: new Quaternion() };
  const barge = { flight, ai: { storm: { mode: 'turns', turn: 0, way: 1, t: 9 }, block: { side: 1 } } };
  const m = new Matrix4(), p = new Vector3(), s = new Vector3(), q = new Quaternion();
  let over = 0, through = 0;
  for (let turn = 0; turn < 2 * Math.PI; turn += 0.2) {
    barge.ai.storm.turn = turn;
    view.sync(barge, 0, 0, (b) => b.flight, new Vector3(0, 5000, 0));
    for (const mesh of group.children) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      m.decompose(p, q, s);
      if (s.x < 1e-3) continue;
      const off = Math.hypot(p.x, p.y - STORM.over);
      if (off < STORM.inner + 30 && p.y > STORM.over + 150) over++;
      if (p.x < 0 && p.x > -35.7 * UNIT && Math.abs(p.y) < 8.6 * UNIT && p.z > -38.6 * UNIT && p.z < 45.7 * UNIT) through++; // the block on her left stands
    }
  }
  view.dispose();
  assert.ok(over > 50, `${over} pieces at the storm's inner edge over her`);
  assert.equal(through, 0);
});
