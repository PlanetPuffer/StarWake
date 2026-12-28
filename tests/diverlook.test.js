import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { DIVER, mouthAt } from '../src/gen/diverplan.js';
import { DIVERS } from '../src/gen/divers/index.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { UNIT } from '../src/gen/walkers/shared.js';
import { get } from '../src/render/kitbuild.js';
import { makeSolid, solidGap } from '../src/sim/solids.js';
import { checkModel, report } from '../scripts/studio/check.js';

const shapeOf = (design) => get({ warship: design }, true);
const trisOf = (design) => shapeOf(design).geometry.attributes.position.count / 3;

for (const [side, design] of Object.entries(DIVERS)) {
  test(`${side}: drawn with no mistake, through all its dials`, () => {
    const found = checkModel({ name: side, warship: design });
    assert.equal(found.findings.length, 0, report(found));
  });

  test(`${side}: no heavier than a boss, and lighter far off, with the same parts and fittings`, () => {
    const near = trisOf(design), far = trisOf(design.far), [a, b] = [shapeOf(design), shapeOf(design.far)];
    assert.ok(near < 16000, `${near} triangles`);
    assert.ok(far < near * 0.85, `far off ${far} of ${near}`);
    assert.deepEqual([a.parts.length, a.acts.length], [b.parts.length, b.acts.length]);
    assert.equal(new Set(a.acts.slice(1).map((o) => o.dial)).size, design.fittings.length, 'a fitting nothing is drawn of');
  });

  test(`${side}: every gun's mouth and every mast is where the plan has it`, () => {
    const { geometry: { attributes: { position, part, act } }, parts } = shapeOf(design), moves = createMoves(parts), p = new Vector3(), at = new Vector3(), way = new Vector3();
    const guns = [...DIVER.houses, ...DIVER.small];
    /** How far from `at` the nearest thing drawn is, on the hull or on what moves. */
    const nearest = () => {
      let near = Infinity;
      for (let v = 0; v < position.count; v++) if (act.getX(v) < 0 || act.getY(v) !== WHEN.gone) near = Math.min(near, moves.carry(p.fromBufferAttribute(position, v), part.getX(v)).multiplyScalar(UNIT).distanceTo(at));
      return near;
    };
    for (const [yaw, pitch] of [[0, 0], [0.6, 0.5], [-1.2, 0.9]]) {
      moves.set({ ...restState(), ...design.rest, fittings: Object.fromEntries(design.fittings.map((f) => [f.name, { open: 0, yaw: (f.yaw ?? 0) + yaw, pitch, kick: 0 }])) });
      for (const g of guns) for (let m = 0; m < g.mouths.length; m++) {
        mouthAt(g, { yaw: g.rest + yaw, pitch }, m, at, way);
        assert.ok(nearest() < 2.5, `a mouth at ${g.at} is ${nearest().toFixed(1)} from anything drawn, turned ${yaw}, ${pitch}`);
      }
    }
    for (const top of DIVER.masts) { at.fromArray(top); assert.ok(nearest() < 5, `mast ${top}: ${nearest().toFixed(1)}`); }
  });

  test(`${side}: it fills the solids ships and shots stop on, and little of it stands out of them`, () => {
    const { geometry: { attributes: { position, part } } } = shapeOf(design), solids = DIVER.solids.map(makeSolid), p = new Vector3();
    let out = 0, all = 0;
    for (let v = 0; v < position.count; v += 3) {
      if (part.getX(v) >= 0) continue;
      p.fromBufferAttribute(position, v).multiplyScalar(UNIT);
      if (p.y > 41) continue; // its masts stop nothing
      all++;
      if (Math.min(...solids.map((s) => solidGap(s, p))) > 5) out++;
    }
    assert.ok(out / all < 0.08, `${out} of ${all} points stand out of what stops a shot`);
    const box = shapeOf(design).geometry;
    box.computeBoundingBox();
    const { min, max } = box.boundingBox;
    assert.ok(Math.abs((max.z - min.z) * UNIT - DIVER.long) < 4, `${(max.z - min.z) * UNIT} long`);
    assert.ok(min.y * UNIT > -DIVER.keel - 3, `its keel ${min.y * UNIT}`);
  });
}
