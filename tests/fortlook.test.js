// The sky fortress's drawing (src/gen/forts/) against its plan (src/gen/fortplan.js): both navies' the same machine, what the fight will need where it says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { mouthAt } from '../src/gen/diverplan.js';
import { FORT, pieceOf } from '../src/gen/fortplan.js';
import { FORTS } from '../src/gen/forts/index.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { UNIT } from '../src/gen/walkers/shared.js';
import { get } from '../src/render/kitbuild.js';
import { makeSolid, solidGap } from '../src/sim/solids.js';
import { checkModel, report } from '../scripts/studio/check.js';

const shapeOf = (design) => get({ warship: design }, true);
const trisOf = (design) => shapeOf(design).geometry.attributes.position.count / 3;

for (const [side, design] of Object.entries(FORTS)) {
  test(`${side}: drawn with no mistake, through all its dials`, () => {
    const found = checkModel({ name: side, warship: design });
    assert.equal(found.findings.length, 0, report(found));
  });

  test(`${side}: within what the spec gives it, and lighter far off, with the same parts and fittings`, () => {
    const near = trisOf(design), far = trisOf(design.far), [a, b] = [shapeOf(design), shapeOf(design.far)];
    assert.ok(near <= 18600, `${near} triangles`);
    assert.ok(far < near * 0.65, `far off ${far} of ${near}`);
    assert.deepEqual([a.parts.length, a.acts.length], [b.parts.length, b.acts.length]);
    assert.equal(new Set(a.acts.slice(1).map((o) => o.dial)).size, design.fittings.length, 'a fitting nothing is drawn of');
  });

  test(`${side}: every gun's mouth is where the plan has it, and the lens the beam leaves`, () => {
    const { geometry: { attributes: { position, part, act } }, parts } = shapeOf(design), moves = createMoves(parts), p = new Vector3(), at = new Vector3(), way = new Vector3();
    const nearest = () => {
      let near = Infinity;
      for (let v = 0; v < position.count; v++) if (act.getX(v) < 0 || act.getY(v) !== WHEN.gone) near = Math.min(near, moves.carry(p.fromBufferAttribute(position, v), part.getX(v)).multiplyScalar(UNIT).distanceTo(at));
      return near;
    };
    for (const [yaw, pitch] of [[0, 0], [0.6, 0.5], [-1.2, 0.9]]) {
      moves.set({ ...restState(), ...design.rest, fittings: Object.fromEntries(design.fittings.map((f) => [f.name, { open: 0, yaw: (f.yaw ?? 0) + yaw, pitch, kick: 0 }])) });
      for (const g of [...FORT.turrets, FORT.flak]) for (let m = 0; m < g.mouths.length; m++) {
        mouthAt(g, { yaw: g.rest + yaw, pitch }, m, at, way);
        assert.ok(nearest() < 3, `${g.name ?? 'flak'}: its mouth ${m} is ${nearest().toFixed(1)} from anything drawn, turned ${yaw}, ${pitch}`);
      }
    }
    at.fromArray(FORT.beam.at);
    assert.ok(nearest() < 5, `the lens: ${nearest().toFixed(1)}`);
  });

  test(`${side}: it fills the solids ships and shots stop on, and little of it stands out of them`, () => {
    const { geometry: g } = shapeOf(design), { position, part } = g.attributes, solids = FORT.solids.map(makeSolid), p = new Vector3();
    let out = 0, all = 0;
    for (let v = 0; v < position.count; v += 3) {
      if (part.getX(v) >= 0) continue;
      p.fromBufferAttribute(position, v).multiplyScalar(UNIT);
      if (p.y > 76) continue; // its masts stop nothing
      all++;
      if (Math.min(...solids.map((s) => solidGap(s, p))) > 5) out++;
    }
    assert.ok(out / all < 0.08, `${out} of ${all} points stand out of what stops a shot`);
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    for (const [what, is, was] of [['long', max.z - min.z, FORT.long], ['wide', max.x - min.x, FORT.wide], ['high', max.y, FORT.top], ['deep', -min.y, FORT.keel]]) assert.ok(Math.abs(is * UNIT - was) < 6, `${(is * UNIT).toFixed(0)} ${what}, the plan says ${was}`);
  });

  test(`${side}: it breaks into its pieces, none empty, each fan whole in its own`, () => {
    const { broken } = shapeOf(design);
    assert.equal(broken.length, FORT.pieces);
    for (const [i, piece] of broken.entries()) assert.ok(piece.index.count > 300, `piece ${i} has ${piece.index.count / 3} triangles`);
    FORT.fans.forEach(({ at: [x, y, z], r, side: out }, i) => { for (let a = 0; a <= Math.PI; a += 0.1) assert.equal(pieceOf([x + out * Math.sin(a) * (r + 18), y, z - Math.cos(a) * (r + 18)]), 3 + i, 'a rib of its duct stays behind'); });
  });
}
