// The navies' destroyers as drawn (src/gen/shipkit/destroyers.js, src/render/destroyerview.js; docs/superpowers/specs/2026-12-31-destroyers-design.md §7).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DESTROYERS, MUZZLES } from '../src/gen/shipkit/destroyers.js';
import { get, peek } from '../src/render/kitbuild.js';
import { HOW, WHEN } from '../src/gen/warships/fittings.js';
import { NEAR, createDestroyers } from '../src/render/destroyerview.js';
import { createRacks, letsOut, stepRacks } from '../src/sim/deckdrones.js';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const SIDES = ['hegemony', 'compact'], V = THREE.Vector3, FAR = new V(0, 0, NEAR + 1), CLOSE = new V(0, 0, NEAR - 1);
const HELD = { hegemony: ['gun', 'plate-r1', 'plate-l3', 'engine-r', 'engine-l'], compact: ['dish', 'rack-r', 'rack-l', 'engine-r', 'engine-l'] }; // some of what can be shot off
const drawn = (warship) => get({ warship }, true);
const triangles = ({ geometry }) => (geometry.index?.count ?? geometry.attributes.position.count) / 3;
const stand = (side) => {
  const root = new THREE.Group(), all = createDestroyers(root, new V(0, 0, -1));
  return { root, all, ship: all.add(side, { position: new V(), quaternion: new THREE.Quaternion() }) };
};

// (First in the file: nothing has built their shapes yet.)
test('a destroyer prepared is built a slice at a time, and standing it then builds nothing more', () => {
  for (const side of SIDES) {
    const specs = [DESTROYERS[side], DESTROYERS[side].far].map((warship) => ({ warship }));
    assert.ok(specs.every((spec) => !peek(spec, true)), 'not yet built');
    const all = createDestroyers(new THREE.Group(), new V(0, 0, -1));
    let slices = 0;
    for (const _ of all.prepare(side)) slices++;
    assert.ok(slices > 1, `${slices} slices`);
    const [near, far] = specs.map((spec) => peek(spec, true)?.geometry);
    assert.ok(near && far, 'both are built');
    const ship = all.add(side, { position: new V(), quaternion: new THREE.Quaternion() });
    assert.equal(ship.hull.geometry, near);
    ship.near(false);
    assert.equal(ship.hull.geometry, far);
    all.dispose();
  }
});

for (const side of SIDES) {
  test(`the ${side}'s: at most 14,000 triangles whole and 6,000 from afar, which moves by the same fittings`, () => {
    const near = drawn(DESTROYERS[side]), far = drawn(DESTROYERS[side].far);
    assert.ok(triangles(near) <= 14000, `${triangles(near)} whole`);
    assert.ok(triangles(far) <= 6000, `${triangles(far)} from afar`);
    assert.deepEqual(far.parts.map((p) => p.name), near.parts.map((p) => p.name));
    const dials = (shape) => [...new Set(shape.acts.slice(1).map((a) => a.dial))].sort();
    assert.deepEqual(dials(far), dials(near));
    assert.equal(dials(near).length, DESTROYERS[side].fittings.length, 'a fitting nothing is drawn of');
  });

  test(`the ${side}'s is drawn whole near by and cheap farther off`, () => {
    const { all, ship } = stand(side), whole = ship.hull.geometry;
    all.update(0.1, 0, 'high', FAR);
    assert.notEqual(ship.hull.geometry, whole);
    all.update(0.1, 0, 'high', CLOSE);
    assert.equal(ship.hull.geometry, whole);
    all.dispose();
  });

  test(`what is shot off the ${side}'s burns, and mended it is there again`, () => {
    const { all, ship } = stand(side);
    ship.pose();
    const shown = () => JSON.stringify(ship.hull.material.userData.u, (k, v) => (v?.isTexture ? null : k === 'uWound' ? v.value.map((w) => w.w) : v)), whole = shown();
    for (const name of HELD[side]) {
      ship.hurt(name);
      assert.notEqual(shown(), whole, `${name} is seen to go`);
      assert.ok(ship.fittings[name].gone && ship.fires.length > 0, name);
      ship.mend(name);
      assert.ok(!ship.fittings[name].gone && ship.fires.length === 0, name);
      assert.equal(shown(), whole, `${name} stands as it did`);
    }
    all.dispose();
  });

  test(`every part shot off the ${side}'s is thrown as itself, from where it stood`, () => {
    const { fittings, unit } = DESTROYERS[side];
    for (const { name, at, size } of fittings.filter((f) => f.wound && f.kind !== 'break')) {
      const { all, ship } = stand(side);
      ship.pose();
      const piece = ship.throwOff(name), [mesh] = piece.object.children, { geometry, material } = mesh;
      assert.ok(ship.fittings[name].gone, name);
      assert.ok(triangles(mesh) >= 12, `${name}: ${triangles(mesh)} triangles thrown`);
      // It is drawn: no moving part it is on has come off it.
      const { part } = geometry.attributes, { uAt } = material.userData.u;
      for (const v of geometry.index.array) for (let k = part.getX(v); k >= 0; k = uAt.value[k].w) assert.ok(uAt.value[k].w > -1.5, `${name}: the piece thrown is hidden`);
      const box = geometry.boundingBox, reach = Math.max(...size), stood = box.clone().applyMatrix4(new THREE.Matrix4().makeScale(unit, unit, unit)), long = Math.max(...box.getSize(new V()).toArray()) * unit;
      assert.ok(stood.distanceToPoint(new V(...at)) <= reach, `${name}: thrown from ${stood.distanceToPoint(new V(...at)).toFixed(0)} off it, its half ${reach.toFixed(0)}`);
      assert.ok(long >= reach && long <= 3 * reach, `${name}: ${long.toFixed(0)} long, its half ${reach.toFixed(0)}`);
      piece.dispose();
      all.dispose();
    }
  });
}

test('a rack shot off takes its lamps with it', () => {
  const { all, ship } = stand('compact');
  ship.hurt('rack-r');
  assert.ok(ship.fittings['cells-r'].gone && !ship.fittings['cells-l'].gone);
  ship.mend('rack-r');
  assert.ok(!ship.fittings['cells-r'].gone);
  all.dispose();
});

test('each shot has its own way out: a hatch for each of eight missiles, a cell for each of six drones', () => {
  assert.equal(new Set(MUZZLES.compact.hatches.map(String)).size, 8);
  assert.equal(new Set(MUZZLES.compact.drones.map(String)).size, 6);
  const { boundingBox: box } = (() => { const { geometry } = drawn(DESTROYERS.hegemony); geometry.computeBoundingBox(); return geometry; })();
  assert.ok(MUZZLES.hegemony.gun[2] / DESTROYERS.hegemony.unit < box.min.z + 1 && MUZZLES.hegemony.charge[2] > 0, 'the gun fires at the bow, the charge drops astern');
});

test("the Compact's with six drones is within the same limits, whole and from afar", () => {
  for (const [fine, design, most] of [[true, DESTROYERS.compact, 14000], [false, DESTROYERS.compact.far, 6000]]) {
    const sum = triangles(drawn(design)) + 6 * triangles(get({ swarm: 'deck' }, fine));
    assert.ok(sum <= most, `${sum}`);
  }
});

test('the navies wear their own colours', () => {
  assert.equal(DESTROYERS.hegemony.look.paints.accent, 0xf07818);
  assert.equal(DESTROYERS.compact.look.paints.accent, 0x2d7fd6);
});

/** The hull (no wreckage) as a mesh, as it stands when fitting `fired` has opened and what it fires has left: posed as the shader poses it (render/warship.js), all else at rest. */
const firing = (side, fired) => {
  const { geometry } = drawn(DESTROYERS[side]), { position, act, way, hinge } = geometry.attributes, index = geometry.index?.array, kept = [];
  const open = DESTROYERS[side].fittings.findIndex((f) => f.name === fired), p = new V(), at = new V(), along = new V();
  for (let i = 0; i < (index?.length ?? position.count); i += 3) {
    const corners = [0, 1, 2].map((c) => (index ? index[i + c] : i + c)), first = corners[0], mine = act.getX(first) === open;
    if (act.getY(first) === WHEN.gone || (mine && act.getZ(first) === HOW.round)) continue;
    for (const v of corners) {
      p.fromBufferAttribute(position, v);
      if (mine && act.getZ(v) === HOW.slide) p.add(along.fromBufferAttribute(way, v));
      if (mine && act.getZ(v) === HOW.turn) p.sub(at.fromBufferAttribute(hinge, v)).applyAxisAngle(along.fromBufferAttribute(way, v), way.getW(v)).add(at);
      kept.push(...p);
    }
  }
  const hull = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
  return new THREE.Mesh(hull, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
};

test('every muzzle and hatch has a clear way out, jaws and lids open: nothing of the hull or what opened stands before it', () => {
  const { hegemony: h, compact: c } = MUZZLES, AHEAD = [0, 0, -1], UP = [0, 1, 0], CHUTE = [0, -0.42, 1]; // the charges fall aft, down the chute's slope
  // Each: where it leaves, which way, whose, how far back inside that the way is already looked down, and how far off its axis (the girth of what comes).
  const ways = [
    ['hegemony', h.gun, AHEAD, 'gun', 4, 0], ['hegemony', h.missile, AHEAD, 'missile', 0, 0], ['hegemony', h.charge, CHUTE, 'charge', 0, 0],
    ...c.hatches.map((p, i) => ['compact', p, UP, `hatch-${Math.floor(i / 2) + 1}`, 3, 1]), ['compact', c.great, UP, 'great', 8, 2], ['compact', c.dish, AHEAD, 'dish', 0, 0],
    ...c.drones.map((p, i) => ['compact', p, [i < 3 ? 1 : -1, 0, 0], `rack-${i < 3 ? 'r' : 'l'}`, 0, 0]),
  ];
  assert.ok(new THREE.Raycaster(new V(), new V(...UP)).intersectObject(firing('compact', 'great')).length > 0, 'from inside the hull the way is not clear');
  for (const [side, from, way, fired, back, girth] of ways) {
    const along = new V(...way).normalize(), hull = firing(side, fired), shut = firing(side, null);
    let barred = false;
    for (const [x, z] of girth ? [[0, 0], [girth, 0], [-girth, 0], [0, girth], [0, -girth]] : [[0, 0]]) {
      const start = new V(...from).add(new V(x, 0, z)).addScaledVector(along, -back).divideScalar(DESTROYERS[side].unit); // the drawing's units, as the hull's are
      const ray = new THREE.Raycaster(start, along), hit = ray.intersectObject(hull);
      assert.equal(hit.length, 0, `${side} ${fired} at ${from.map(Math.round)}: hull ${hit[0]?.distance.toFixed(2)} ahead`);
      barred ||= ray.intersectObject(shut).length > 0;
    }
    if (/^(hatch|great)/.test(fired)) assert.ok(barred, `${fired}: shut, it is in the way`);
  }
});

test("the Compact's drones clear their cells' walls by 0.15, hung and all the way out, and leave just as they hung", () => {
  const { unit } = DESTROYERS.compact, hull = firing('compact', 'rack-r').geometry.attributes.position.array, near = [];
  for (let i = 0; i < hull.length; i += 9) if ([0, 3, 6].every((k) => hull[i + k] > 4.6)) near.push(...hull.slice(i, i + 9).map((v) => v * unit));
  const racked = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(near, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const flight = () => ({ position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() }), racks = createRacks();
  const ship = { id: 1, side: 'compact', flight: flight(), pieces: { list: [{ name: 'rack-r', off: false }] }, plates: [], attacks: { racks } };
  const all = createDestroyers(new THREE.Group(), new V(0, 0, -1)), hung = [0, 1, 2].map(() => new THREE.Matrix4()), pose = new THREE.Matrix4(), one = new V(1, 1, 1);
  all.stand(ship);
  all.update(1 / 60, 0, 'high', CLOSE);
  hung.forEach((m, i) => all.drones.meshes[0].getMatrixAt(i, m));
  const points = new Map();
  for (const fine of [true, false]) { // whole, and as it is drawn from afar
    const { position } = get({ swarm: 'deck' }, fine).geometry.attributes;
    for (let i = 0; i < position.count; i++) { const q = new V().fromBufferAttribute(position, i); points.set(q.toArray().map((v) => v.toFixed(3)).join(), q); }
  }
  const ray = new THREE.Raycaster(), from = new V(), p = new V(), way = new V(), axis = new V(), up = new V(0, 1, 0), side = new V();
  let least = Infinity, looked = 0;
  /** The least room round the drone whose drawing stands by `m`, of what of it is inside its cell. */
  const room = (m, i) => {
    const middle = from.setFromMatrixPosition(hung[i]).clone();
    side.crossVectors(axis.set(0, 0, -1).transformDirection(hung[i]), up);
    for (const q of points.values()) {
      const deep = p.copy(q).applyMatrix4(m).sub(middle).dot(axis);
      if (deep < -0.5 || deep > 3) continue; // behind the cell's back plate, or out
      looked++;
      const at = p.clone().add(middle);
      from.copy(middle).addScaledVector(axis, deep);
      ray.set(from, way.copy(at).sub(from).normalize());
      ray.far = at.distanceTo(from);
      assert.equal(ray.intersectObject(racked).length, 0, `drone ${i}: a wall ${ray.far.toFixed(2)} out is inside it`);
      ray.far = Infinity;
      for (let a = 0; a < 12; a++) {
        ray.set(at, way.copy(up).multiplyScalar(Math.cos(a * Math.PI / 6)).addScaledVector(side, Math.sin(a * Math.PI / 6)));
        least = Math.min(least, ray.intersectObject(racked)[0]?.distance ?? Infinity);
      }
    }
  };
  hung.forEach(room);
  const out = [], io = { draw: () => 0.5, close: () => true, glows() {}, leaves() {}, nearest: () => null, drone: (of, at, q) => (out.push({ alive: true, flight: { ...flight(), position: at.clone(), quaternion: q.clone() } }), out.at(-1)) };
  letsOut.starts(ship, null, io);
  while (!letsOut.step(ship, null, 1 / 60, io));
  const scale = hung[0].getMaxScaleOnAxis(), stood = (e) => pose.compose(e.flight.position, e.flight.quaternion, one).scale(from.setScalar(scale));
  out.forEach((e, i) => stood(e).elements.forEach((v, k) => assert.ok(Math.abs(v - hung[i].elements[k]) < 1e-4, `drone ${i} jumps as it leaves`)));
  for (let t = 0; t < 60; t++) { stepRacks(ship, 1 / 60, io); if (t % 3 === 0) out.forEach((e, i) => room(stood(e), i)); }
  assert.ok(looked > 500, `${looked} points looked at`);
  assert.ok(least >= 0.15, `${least.toFixed(3)} from the wall`);
  all.dispose();
});
