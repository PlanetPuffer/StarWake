// The dead warships of a wreck field as they are drawn: inside the balls they are hit by, and nearly filling them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Triangle, Vector3 } from 'three';
import { hulkSide } from '../src/gen/hulks.js';
import { planSector } from '../src/gen/scene.js';
import { SLOTS } from '../src/gen/shipkit/kit.js';
import { createWrecks, hulkGeometry, standHulk } from '../src/render/wrecks.js';

const hulksOf = (seed) => planSector(seed, 'wrecks').wrecks;
const spheresOf = (wreck) => wreck.pieces.flatMap((q) => q.centers.map((c) => ({ pos: new Vector3(...c), radius: q.radius })));
/** The triangles of `wreck` drawn as `how` says, in the world. */
function drawn(wreck, how) {
  const mesh = standHulk(new Mesh(hulkGeometry(wreck, how)), wreck), pos = mesh.geometry.attributes.position;
  mesh.updateMatrixWorld();
  const at = (i) => new Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
  return Array.from({ length: pos.count / 3 }, (_, t) => new Triangle(at(t * 3), at(t * 3 + 1), at(t * 3 + 2)));
}
const LOOKS = [['whole', {}], ['stripped', { stripped: true }], ['from afar', { fine: false }], ['stripped, from afar', { stripped: true, fine: false }]];
/** One of each navy's and one in two, of the first fields. */
const SAMPLE = (() => { const all = [1, 2, 3].flatMap(hulksOf); return [all.find((w) => hulkSide(w.seed) === 'compact'), all.find((w) => hulkSide(w.seed) === 'hegemony'), all.find((w) => w.pieces.length > 1)]; })();

test('every part of a hulk is drawn inside its collision spheres, however it is drawn', () => {
  for (const wreck of SAMPLE) for (const [name, how] of LOOKS) {
    const spheres = spheresOf(wreck), mid = new Vector3();
    for (const t of drawn(wreck, how)) for (const p of [t.a, t.b, t.c, t.getMidpoint(mid), t.a.clone().lerp(t.b, 0.5), t.b.clone().lerp(t.c, 0.5), t.c.clone().lerp(t.a, 0.5)]) {
      assert.ok(spheres.some((s) => p.distanceTo(s.pos) <= s.radius + 1e-6), `${name}, seed ${wreck.seed}: drawn outside its spheres at ${p.toArray().map(Math.round)}`);
    }
  }
});

test('a hulk nearly fills its spheres, wounds and all: nothing it is hit by is far from what is drawn', () => {
  const FAR = 0.27, p = new Vector3(), near = new Vector3(), box = new Box3(); // radii
  for (const wreck of SAMPLE) for (const [name, how] of LOOKS) {
    const spheres = spheresOf(wreck), tris = drawn(wreck, how).map((t) => [t, box.setFromPoints([t.a, t.b, t.c]).clone()]);
    for (const q of spheres) for (let k = 0; k < 60; k++) {
      const h = 1 - (2 * (k + 0.5)) / 60, ring = Math.sqrt(1 - h * h), a = k * 2.399963;
      p.set(Math.cos(a) * ring, h, Math.sin(a) * ring).multiplyScalar(q.radius).add(q.pos);
      if (spheres.some((o) => o !== q && p.distanceTo(o.pos) < o.radius - 1e-6)) continue;
      const gap = Math.min(...tris.filter(([, b]) => b.distanceToPoint(p) < FAR * q.radius).map(([t]) => t.closestPointToPoint(p, near).distanceTo(p)));
      assert.ok(gap <= FAR * q.radius, `${name}, seed ${wreck.seed}: met ${(gap / q.radius).toFixed(2)} radii out from what is drawn`);
    }
  }
});

test('a ray square to its keel meets a hulk well out, in its wounds too (no invisible walls)', () => {
  const ray = new Raycaster(); // (the balls' own surface is 0.92 to 1 radii out)
  for (const wreck of SAMPLE) for (const [name, how] of LOOKS) {
    const mesh = standHulk(new Mesh(hulkGeometry(wreck, how), new MeshBasicMaterial({ side: DoubleSide })), wreck), outs = [];
    mesh.updateMatrixWorld();
    for (const { axis, centers, radius } of wreck.pieces) {
      const keel = new Vector3(...axis), side = new Vector3().crossVectors(keel, Math.abs(keel.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
      for (const c of centers) for (let k = 0; k < 16; k++) {
        const dir = side.clone().applyAxisAngle(keel, (k / 16) * Math.PI * 2);
        ray.set(new Vector3(...c).addScaledVector(dir, 2 * radius), dir.clone().negate());
        const [hit] = ray.intersectObject(mesh);
        outs.push(hit ? (2 * radius - hit.distance) / radius : 0);
      }
    }
    outs.sort((a, b) => a - b);
    assert.ok(outs[0] >= 0.7, `${name}: only ${outs[0].toFixed(2)} radii out at its deepest`);
    assert.ok(outs[outs.length >> 1] >= 0.8, `${name}: ${outs[outs.length >> 1].toFixed(2)} at the middling place`);
  }
});

test('a hulk a Reaver stripped has lost its armour, and its bare hull shows', () => {
  for (const wreck of SAMPLE) {
    /** The share of `g`'s faces, by their size, in `names`' paints. */
    const share = ({ attributes: { slot, position } }, names) => {
      const t = new Triangle();
      let of = 0, all = 0;
      for (let i = 0; i < slot.count; i += 3) { const area = t.setFromAttributeAndIndices(position, i, i + 1, i + 2).getArea(); all += area; if (names.includes(SLOTS[slot.getX(i)])) of += area; }
      return of / all;
    };
    const whole = hulkGeometry(wreck), bare = hulkGeometry(wreck, { stripped: true });
    const [was, is] = [share(whole, ['keen']), share(bare, ['keen'])];
    assert.ok(is > 0.03 && is > 3 * was, `bright frames where its plates were cut off: ${is.toFixed(3)} of it, whole ${was.toFixed(3)}`);
  }
});

test('from afar a hulk is a plain drawing of the same ship, near it is whole, and its field makes one of each', () => {
  const wrecks = hulksOf(1), view = createWrecks(wrecks), camera = new PerspectiveCamera(), [w] = wrecks, [near, far] = view.object.children;
  assert.equal(view.object.children.length, 2 * wrecks.length);
  assert.ok(far.geometry.attributes.position.count < 0.4 * near.geometry.attributes.position.count);
  camera.position.fromArray(w.pieces[0].centers[0]);
  camera.position.y += 3 * w.pieces[0].radius;
  view.update(camera);
  assert.deepEqual([near.visible, far.visible], [true, false]);
  camera.position.y += 20 * w.pieces[0].radius;
  view.update(camera);
  assert.deepEqual([near.visible, far.visible], [false, true]);
  view.dispose();
});

test('the view redraws a derelict bare once its record is stripped, a little of it each frame', () => {
  const wrecks = hulksOf(1), records = wrecks.map(() => ({ stripped: false }));
  const view = createWrecks(wrecks, records), camera = new PerspectiveCamera();
  const before = view.object.children.map((m) => m.geometry);
  view.update(camera);
  assert.deepEqual(view.object.children.map((m) => m.geometry), before, 'whole: as it was');
  records[0].stripped = true;
  view.update(camera);
  let frames = 1;
  for (; view.object.children[0].geometry === before[0] && frames < 90; frames++) view.update(camera);
  assert.ok(frames > 30, `spread thin, so no frame of a fight waits for it: ${frames}`);
  const bare = hulkGeometry(wrecks[0], { stripped: true });
  assert.equal(view.object.children[0].geometry.attributes.position.count, bare.attributes.position.count, 'stripped: redrawn within a second and a half');
  assert.notEqual(view.object.children[1].geometry, before[1], 'and from afar');
  assert.equal(view.object.children[2].geometry, before[2], 'the rest as they were');
  view.dispose();
});

test('hulk geometry is deterministic', () => {
  const [wreck] = hulksOf(1);
  assert.deepEqual(Array.from(hulkGeometry(wreck).attributes.position.array), Array.from(hulkGeometry(wreck).attributes.position.array));
});
