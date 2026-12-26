// The ship kit's shapes (gen/shipkit/kit.js): one geometry whatever the colours, faces turned out, mirrored sides and
// moving parts that come free, and the simpler ship it draws for far off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createKit, DEEP, PARTS, pieceOf, SLOTS } from '../src/gen/shipkit/kit.js';

const tris = (g) => g.attributes.position.count / 3;
const corner = (g, v) => new THREE.Vector3().fromBufferAttribute(g.attributes.position, v);
const all = (g, name) => Array.from(g.attributes[name].array);
const built = (draw, o) => { const k = createKit(o); draw(k); return { k, g: k.finish() }; };
/** The share of `g`'s triangles that face away from `mid`: all of them, on a closed convex shape turned right. */
const outward = (g, mid = new THREE.Vector3()) => {
  const t = new THREE.Triangle(), n = new THREE.Vector3(), c = new THREE.Vector3();
  let out = 0;
  for (let v = 0; v < g.attributes.position.count; v += 3) {
    t.set(corner(g, v), corner(g, v + 1), corner(g, v + 2));
    if (t.getNormal(n).dot(t.getMidpoint(c).sub(mid)) > 0) out++;
  }
  return out / tris(g);
};
const SHAPES = {
  hull: (k) => k.hull([[-1, 0.2, 0.2, 0.2], [0, 0.6, 0.4, 0.4], [1, 0.5, 0.3, 0.3]], { section: 'round', smooth: true }),
  plate: (k) => { const h = SHAPES.hull(k); k.plate(h, [-0.5, 0.5], [-1, 1], { paint: 'accent' }); },
  channel: (k) => k.channel([[-1, 0.2, 0.3, 0.4, 0, 0.1, -0.2], [1, 0.3, 0.4, 0.5, 0, 0.3, -0.2]]),
  wing: (k) => k.wing([[0.2, 0, -1, 1, 0.2], [2, 0.1, 0, 1, 0.1]]),
  box: (k) => k.box([1, 0.5, 2], [0, 0, 0]),
  sheet: (k) => k.sheet([[0, -1], [1, 1], [-1, 1]], 0, 0.1),
  fin: (k) => k.fin([[0, 0], [1, 0.4], [1, 0.8], [0, 1]], 0.08, [0.4, 0, 0], 0.3),
  drum: (k) => k.drum([0, 0], [[-1, 0.001, 0.001, 'dark'], [-1, 0.5, 0.5, 'metal'], [1, 0.5, 0.5, 'dark'], [1, 0.001, 0.001, 'dark']]),
  bell: (k) => k.bell([0.5, 0, 1], 0.3),
  rod: (k) => k.rod([0, 0, 0], [0, 1, 1], 0.1),
  other: (k) => k.other(new THREE.BoxGeometry(1, 1, 1), 'metal'),
};

test('every shape puts finite triangles into one geometry, each with its paint', () => {
  for (const [name, draw] of Object.entries(SHAPES)) {
    const { g } = built(draw);
    assert.ok(tris(g) > 0, name);
    for (const key of ['position', 'normal', 'uv', 'slot', 'part', 'round', 'edge', 'lit']) {
      assert.equal(g.attributes[key].count, g.attributes.position.count, `${name} ${key}`);
      assert.ok(all(g, key).every(Number.isFinite), `${name} ${key} is finite`);
    }
    assert.ok(all(g, 'slot').every((s) => s >= 0 && s < SLOTS.length), name);
  }
});

test('a paint that is not on the list is refused', () => {
  assert.throws(() => built((k) => k.box([1, 1, 1], [0, 0, 0], { paint: 'gold' })), /gold/);
});

test('a closed shape faces out, mirrored or not', () => {
  for (const name of ['hull', 'box', 'sheet']) assert.equal(outward(built(SHAPES[name]).g), 1, name);
  const { g } = built((k) => k.box([0.5, 0.5, 0.5], [2, 0, 0]));
  assert.equal(tris(g), 2 * tris(built((k) => k.box([0.5, 0.5, 0.5], [2, 0, 0], { both: false })).g), 'off the middle line it is drawn both sides');
  g.computeBoundingBox();
  assert.ok(Math.abs(g.boundingBox.min.x + g.boundingBox.max.x) < 1e-6);
  const left = built((k) => k.box([0.5, 0.5, 0.5], [-2, 0, 0], { both: false })).g;
  assert.equal(outward(left, new THREE.Vector3(-2, 0, 0)), 1);
  // Each half of a mirrored shape by itself: the mirror image is turned out too.
  const half = (side) => {
    const out = new THREE.BufferGeometry(), a = g.attributes.position.array, keep = [];
    for (let i = 0; i < a.length; i += 9) if (Math.sign(a[i]) === side) keep.push(...a.slice(i, i + 9));
    return out.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3));
  };
  for (const side of [1, -1]) assert.equal(outward(half(side), new THREE.Vector3(2 * side, 0, 0)), 1, `${side}`);
  assert.equal(outward(built(SHAPES.drum).g), 1, 'a drum');
});

test('a channel\'s floor faces up, into the hollow', () => {
  const { g } = built((k) => k.channel([[-1, 0.3, 0.4, 0.5, 0, 0.4, -0.3], [1, 0.3, 0.4, 0.5, 0, 0.4, -0.3]]));
  const t = new THREE.Triangle(), n = new THREE.Vector3();
  let floor = 0;
  for (let v = 0; v < g.attributes.position.count; v += 3) {
    t.set(corner(g, v), corner(g, v + 1), corner(g, v + 2));
    if (![t.a, t.b, t.c].every((p) => Math.abs(p.y) < 1e-6)) continue;
    floor++;
    assert.ok(t.getNormal(n).y > 0.99);
  }
  assert.ok(floor > 0);
});

test('a plate lies proud of its hull', () => {
  const top = (draw) => { const { g } = built(draw); g.computeBoundingBox(); return g.boundingBox.max.y; };
  const hull = (k) => k.hull([[-1, 0.5, 0.4, 0.4], [1, 0.5, 0.4, 0.4]]);
  assert.ok(Math.abs(top((k) => k.plate(hull(k), [-0.5, 0.5], [-1, 1], { rise: 0.05 })) - top(hull) - 0.05) < 0.005);
});

test('far off the same ship is drawn with fewer triangles', () => {
  for (const name of ['hull', 'box', 'drum', 'bell', 'rod']) assert.ok(tris(built(SHAPES[name], { fine: false }).g) < tris(built(SHAPES[name]).g), name);
  assert.equal(built((k) => { k.detail(() => SHAPES.box(k)); SHAPES.rod(k); }, { fine: false }).g.attributes.position.count, built(SHAPES.rod, { fine: false }).g.attributes.position.count);
});

test('a part drawn on both sides makes a mirrored part of its own, and a part inside another rides on it', () => {
  const { k, g } = built((k) => k.move([1, 0, 0], () => ({}), () => { k.box([0.4, 0.4, 0.4], [1, 0, 0]); k.move([1.2, 0, 0], () => ({}), () => k.box([0.1, 0.1, 0.1], [1.2, 0, 0])); }, { name: 'wing' }));
  assert.deepEqual(k.parts.map((p) => [p.name, p.at[0], p.on, p.mirror]), [['wing', 1, -1, false], ['wing-left', -1, -1, true], [null, 1.2, 0, false], [null, -1.2, 1, true]]);
  assert.deepEqual([...new Set(all(g, 'part'))].sort(), [0, 1, 2, 3]);
});

test('a ship has only so many moving parts', () => {
  assert.throws(() => built((k) => { for (let i = 0; i <= PARTS; i++) k.move([0, i, 0], () => ({}), () => SHAPES.box(k)); }), /too many/);
});

test('far off only what is marked far moves, and a part that can come off still can', () => {
  const { k } = built((k) => {
    k.move([0, 0, 0], () => ({}), () => SHAPES.box(k));
    k.move([0, 1, 0], () => ({}), () => SHAPES.box(k), { far: true });
    k.move([0, 2, 0], () => ({}), () => SHAPES.box(k), { name: 'mast' });
  }, { fine: false });
  assert.deepEqual(k.parts.map((p) => p.at[1]), [1, 2]);
});

test('what is placed is moved and sized, and stands on its head when hung', () => {
  const box = (dir) => { const { g } = built((k) => k.place([0, 5, 1], 2, () => k.box([1, 1, 1], [0, 0.5, 0], { both: false }), dir)); g.computeBoundingBox(); return g.boundingBox; };
  assert.deepEqual([box(1).min.y, box(1).max.y], [5, 7]);
  assert.deepEqual([box(-1).min.y, box(-1).max.y], [3, 5]);
  assert.deepEqual([box(1).min.z, box(1).max.z], [0, 2]);
});

test('a bell says where its fire burns, placed or not', () => {
  assert.deepEqual(built(SHAPES.bell).k.engines.map((e) => Math.sign(e[0])), [1, -1]);
  const [plain] = built((k) => k.bell([0, 0, 1], 0.3)).k.engines;
  const [put] = built((k) => k.place([0, 2, 3], 2, () => k.bell([0, 0, 1], 0.3))).k.engines;
  assert.deepEqual(put.slice(0, 5).map((v) => +v.toFixed(6)), [0, 2, 3 + 2 * plain[2], 2 * plain[3], 2 * plain[4]].map((v) => +v.toFixed(6)));
});

test('a bell drawn inside `place` off the middle line keeps both its fires on its own part, open by the same share', () => {
  const at = (u) => built((k) => k.place([3, 0, 0], u, () => k.bell([0.5, 0, 1], 0.3))).k;
  const k = at(1);
  assert.equal(k.parts.length, 1, 'one bell, one part');
  assert.deepEqual(k.engines.map((e) => [e[0], e[5]]), [[3.5, 0], [2.5, 0]]);
  // Its petals open by a share of the mouth: the same share whatever size it was put down at.
  const share = (kit, u) => { const { flare } = kit.parts[0].pose({ pitch: 0, yaw: 0, boost: 1, brake: 0 }); return flare * 0.3 * 1.1 * u; };
  assert.ok(Math.abs(share(at(2), 2) - share(k, 1)) < 1e-9);
});

test('parts ride only so deep, as far as the shader follows them', () => {
  const nest = (k, n) => k.move([0, n, 0], () => ({}), () => (n > 1 ? nest(k, n - 1) : k.box([1, 1, 1], [0, 0, 0])));
  assert.doesNotThrow(() => built((k) => nest(k, DEEP)));
  assert.throws(() => built((k) => nest(k, DEEP + 1)), /too deep/);
});

test('a rack\'s rounds are numbered by slot, and nothing else is', () => {
  const { g } = built((k) => { SHAPES.box(k); k.load(2, 3, () => SHAPES.rod(k)); SHAPES.box(k); });
  assert.deepEqual([...new Set(all(g, 'round'))].sort((a, b) => a - b), [0, 2 * 16 + 3 + 1]);
});

test('pieces may carry a number of their own, one inside another\'s too', () => {
  const { g } = built((k) => { k.tag(7, () => { SHAPES.box(k); k.tag(300, () => SHAPES.rod(k)); SHAPES.box(k); }); SHAPES.box(k); });
  assert.deepEqual(all(g, 'round').filter((v, i, a) => v !== a[i - 1]), [7, 300, 7, 0]);
});

test('a still bell burns like any other and is no moving part', () => {
  const { k } = built((k) => k.bell([0.5, 0, 1], 0.3, 0.3, { still: true })), moving = built((k) => k.bell([0.5, 0, 1], 0.3)).k;
  assert.equal(k.parts.length, 0);
  assert.deepEqual(k.engines, moving.engines.map((e) => [...e.slice(0, 5), -1]));
});

test('a piece to throw is the part and what rides on it, about its hinge', () => {
  const { k, g } = built((k) => {
    k.box([1, 1, 1], [0, 0, 0]);
    k.move([0, 4, 0], () => ({}), () => { k.box([1, 1, 1], [0, 4, 0]); k.move([0, 5, 0], () => ({}), () => k.box([1, 1, 1], [0, 5, 0])); }, { name: 'mast' });
  });
  const piece = pieceOf(g, k.parts, 0);
  assert.equal(tris(piece), tris(g) * 2 / 3);
  assert.ok(all(piece, 'part').every((p) => p === -1));
  piece.computeBoundingBox();
  assert.deepEqual([piece.boundingBox.min.y, piece.boundingBox.max.y], [-0.5, 1.5]);
});

test('a drawing in measures of its own: scaled and lowered, its sides each other’s mirror image still, its panels as large as any other’s', () => {
  const draw = (k) => {
    k.box([2, 1, 4], [3, 6, 0], { cut: 0 });
    k.move([4, 5, 0], (s) => ({ turn: [0, s.act, 0] }), () => k.box([1, 1, 1], [4, 5, 1], { cut: 0 }), { name: 'arm' });
    k.move([0, 8, 0], () => ({}), () => k.turned(([x, y, z]) => [x + 1, y, z], () => k.box([1, 1, 1], [0.5, 8, 0], { cut: 0, both: true }))); // moved aside, what it draws on both sides is one piece again
  };
  const plain = createKit(), big = createKit();
  plain.measured(1, 0, () => draw(plain));
  big.measured(4, 5, () => draw(big));
  assert.deepEqual(big.parts.map((p) => p.name), ['arm', 'arm-left', null]);
  assert.deepEqual(big.parts[1].at, [-1, 0, 0]);
  const [a, b] = [plain, big].map((k) => k.finish({ shade: false }).attributes);
  for (let i = 0; i < a.position.count; i++) {
    assert.ok(Math.hypot(a.position.getX(i) / 4 - b.position.getX(i), (a.position.getY(i) - 5) / 4 - b.position.getY(i), a.position.getZ(i) / 4 - b.position.getZ(i)) < 1e-5);
    assert.ok(Math.abs(a.uv.getX(i) / 4 - b.uv.getX(i)) < 1e-5);
  }
  big.box([1, 1, 1], [0, 0, 0], { cut: 0 }); // and what is drawn after it is in the kit's own
  assert.equal(Math.max(...big.finish({ shade: false }).attributes.position.array.slice(-9).map(Math.abs)), 0.5);
});
