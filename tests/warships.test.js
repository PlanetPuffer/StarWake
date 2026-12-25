// The warships that fly as bosses (gen/warships, render/warship.js): what each is fitted with, and that the ship drawn is
// the one its plan names; how its fittings work, are lost and burn; what a frame of it is allowed to be.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARSENAL } from '../src/gen/warships/arsenal.js';
import { get } from '../src/render/kitbuild.js';
import { createWarship } from '../src/render/warship.js';
import { DIALS, SITES, bakeNear } from '../src/render/warshipshape.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { PARTS, createKit } from '../src/gen/shipkit/kit.js';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const count = (kind) => ARSENAL.fittings.filter((f) => f.kind === kind).length;
const { geometry, acts } = get({ warship: ARSENAL }, true), { position } = geometry.attributes;
const point = (v) => new THREE.Vector3().fromBufferAttribute(position, v).multiplyScalar(ARSENAL.unit);
/** The corners of fitting `name`'s pieces that are there `when` (1 while it stands, 2 once gone), in the world's units. */
const corners = (name, when) => {
  const dial = ARSENAL.fittings.findIndex((f) => f.name === name), { act } = geometry.attributes, out = [];
  for (let v = 0; v < position.count; v++) if (act.getX(v) === dial && act.getY(v) === when) out.push(point(v));
  return out;
};

test('the Arsenal is fitted as its spec says: six frames of eight doors, two hatches, two rocket boxes, four twin guns, one reload hatch', () => {
  assert.deepEqual(['frame', 'hatch', 'rockets', 'turret', 'reload'].map(count), [6, 2, 2, 4, 1]);
  const lids = (name) => acts.filter((a) => a && a.how === 1 && ARSENAL.fittings[a.dial].name === name).length;
  assert.deepEqual(ARSENAL.fittings.filter((f) => f.kind === 'frame').map((f) => lids(f.name)), [8, 8, 8, 8, 8, 8]);
  assert.equal(lids('reload'), 4);
  assert.equal(new Set([...ARSENAL.fittings, ...ARSENAL.scars].map((f) => f.name)).size, ARSENAL.fittings.length + ARSENAL.scars.length, 'every place by its own name');
});

test('it is the size its spec says: 260 long, 60 wide, 93 tall with its mast', () => {
  const { act } = geometry.attributes, whole = Array.from({ length: position.count }, (_, v) => v).filter((v) => act.getY(v) !== WHEN.gone).map(point);
  const box = new THREE.Box3().setFromPoints(whole).getSize(new THREE.Vector3());
  for (const [axis, want] of [['z', 260], ['x', 60], ['y', 93]]) assert.ok(Math.abs(box[axis] - want) < want * 0.06, `${axis}: ${box[axis].toFixed(0)}, not ${want}`);
});

test('each fitting is drawn where its plan has it, and what can be lost leaves something behind', () => {
  for (const f of ARSENAL.fittings) {
    if (f.kind === 'break') { // where it will break nothing of it shows till it does
      assert.deepEqual([corners(f.name, 1).length, corners(f.name, 2).length > 0], [0, true], f.name);
      continue;
    }
    const whole = corners(f.name, 1), middle = new THREE.Box3().setFromPoints(whole).getCenter(new THREE.Vector3());
    assert.ok(whole.length > 50, `${f.name} is drawn`);
    assert.ok(middle.distanceTo(new THREE.Vector3(...f.at)) < 14, `${f.name} stands ${middle.distanceTo(new THREE.Vector3(...f.at)).toFixed(0)} from its place`);
    assert.equal(corners(f.name, 2).length > 0, f.wound !== null, `${f.name}: a wreck of it only if it can be lost`);
  }
});

test('its right and left are alike: every place, the way it faces and how it burns', () => {
  const near = (a, b, m) => Math.hypot(m * a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.1, all = [...ARSENAL.fittings, ...ARSENAL.scars];
  const mirrored = (f) => all.some((g) => (!f.at || (near(f.at, g.at ?? [1e3, 0, 0], -1) && near(f.normal, g.normal, -1))) && !f.wound === !g.wound
    && (!f.wound || (near(f.wound.at, g.wound.at, -1) && near(f.wound.out, g.wound.out, -1) && f.wound.r === g.wound.r && f.wound.long === g.wound.long && f.wound.smoke === g.wound.smoke)));
  for (const f of all) assert.ok(mirrored(f), f.name);
});

/** How many points spread over the triangles of `geometry`, with `wounds` burning (null: not), show less of the nearest than they should: each triangle shows only the first four it names. Those that are `dark(v)` already burn no more. */
function unburnt(geometry, wounds, unit, dark = () => false) {
  const { position, near, near2, part } = geometry.attributes, [a, b, c, p] = Array.from({ length: 4 }, () => new THREE.Vector3());
  const past = (w) => p.distanceTo(w.at) - w.r, spots = wounds.map((w) => w && { at: new THREE.Vector3(...w.at), r: w.r });
  let wrong = 0;
  for (let v = 0; v < position.count; v += 3) {
    if (part.getX(v) >= 0 || dark(v)) continue; // a gun is not where it was drawn, and goes whole
    [a, b, c].forEach((q, i) => q.fromBufferAttribute(position, v + i).multiplyScalar(unit));
    const shown = [near, near2].flatMap((a) => [0, 1, 2, 3].map((k) => a.array[4 * v + k])).map((i) => spots[i]).filter(Boolean).slice(0, 4);
    for (const [x, y] of [[0.02, 0.02], [0.96, 0.02], [0.02, 0.96], [0.34, 0.33], [0.5, 0.48], [0.02, 0.5], [0.5, 0.02]]) {
      p.copy(a).multiplyScalar(1 - x - y).addScaledVector(b, x).addScaledVector(c, y);
      const nearest = Math.min(...spots.filter(Boolean).map(past));
      if (nearest < 12 && Math.min(1e3, ...shown.map(past)) > nearest + 2) wrong++;
    }
  }
  return wrong;
}

test('every point of its hull burns with the wound nearest it, all of them open or some', () => {
  const wounds = [...ARSENAL.fittings, ...ARSENAL.scars].map((f) => f.wound);
  const { act } = geometry.attributes, broken = (v) => ARSENAL.fittings[act.getX(v)]?.kind === 'break';
  for (const open of [() => true, (i) => i % 2, (i) => i % 3, (i) => i > 6]) assert.equal(unburnt(geometry, wounds.map((w, i) => (open(i) ? w : null)), ARSENAL.unit, broken), 0);
});

test('so does one long deck with more wounds along it than a triangle can show', () => {
  const k = createKit();
  k.sheet([[-5, -13], [5, -13], [5, 13], [-5, 13]], 0, 0.6);
  const deck = k.finish(), before = deck.attributes.position.count, wounds = Array.from({ length: 14 }, (_, i) => ({ at: [i % 2 ? 40 : -40, 4, -117 + 18 * i], r: 14 }));
  bakeNear(deck, wounds, 10);
  assert.equal(unburnt(deck, wounds, 10), 0);
  for (const n of [2, 3]) assert.equal(unburnt(deck, wounds.map((w, i) => (i % n ? w : null)), 10), 0, 'nor with only some of them open');
  assert.ok(deck.attributes.position.count > before, 'it was cut up for it');
  for (const a of Object.values(deck.attributes)) assert.equal(a.count, deck.attributes.position.count);
  const area = (g) => { let sum = 0; const t = new THREE.Triangle(); for (let v = 0; v < g.attributes.position.count; v += 3) { t.setFromAttributeAndIndices(g.attributes.position, v, v + 1, v + 2); sum += t.getArea(); } return sum; };
  const plain = createKit(); plain.sheet([[-5, -13], [5, -13], [5, 13], [-5, 13]], 0, 0.6);
  assert.ok(Math.abs(area(deck) - area(plain.finish())) < 0.01, 'and is the same deck');
});

test('there is room in the shader for all it is fitted with', () => {
  assert.ok(ARSENAL.fittings.length <= DIALS && ARSENAL.fittings.length + ARSENAL.scars.length <= SITES);
  assert.ok(get({ warship: ARSENAL }, true).parts.length <= PARTS);
});

test('a warship is two draws, under 38,000 triangles, and ships alike share one shape', () => {
  const [a, b] = [createWarship(ARSENAL), createWarship(ARSENAL)];
  const meshes = []; a.object.traverse((o) => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 2);
  assert.ok(position.count / 3 < 38000, `${position.count / 3} triangles`);
  assert.equal(a.hull.geometry, b.hull.geometry);
  assert.notEqual(a.hull.material, b.hull.material);
  a.dispose(); b.dispose();
});

test('its bounds hold it however its doors, missiles and guns stand', () => {
  const ship = createWarship(ARSENAL), { act, way, hinge, part } = geometry.attributes, { center, radius } = geometry.boundingSphere, p = new THREE.Vector3(), h = new THREE.Vector3(), w = new THREE.Vector3();
  let far = 0;
  for (const yaw of [0, 1.6, 3.1, -1.6]) for (const pitch of [-1.4, 0, 1.4]) {
    for (const f of Object.values(ship.fittings)) Object.assign(f, { yaw, pitch, kick: 1 });
    ship.pose();
    const { uAt, uTurn, uSlide } = ship.hull.material.userData.u;
    for (let v = 0; v < position.count; v++) {
      p.fromBufferAttribute(position, v);
      const how = act.getZ(v);
      if (how === 1) { h.fromBufferAttribute(hinge, v); p.sub(h).applyAxisAngle(w.fromBufferAttribute(way, v), way.getW(v)).add(h); }
      if (how > 1) p.add(w.fromBufferAttribute(way, v));
      for (let k = part.getX(v); k >= 0; k = uAt.value[k].w) p.sub(uAt.value[k]).add(uSlide.value[k]).applyQuaternion(uTurn.value[k]).add(uAt.value[k]);
      far = Math.max(far, p.distanceTo(center));
    }
  }
  assert.ok(far <= radius + 1e-4, `${far} from its middle, bounds ${radius}`);
  assert.ok(radius < far * 1.1, 'and no wider than they need be');
  ship.dispose();
});

test('a fitting\'s state is what the shader reads', () => {
  const ship = createWarship(ARSENAL), i = ARSENAL.fittings.findIndex((f) => f.name === 'frame-2'), dial = ship.hull.material.userData.u.uDial.value[i];
  assert.deepEqual(dial.toArray(), [0, 0, 0, 0], 'shut, cold, full and there');
  Object.assign(ship.fittings['frame-2'], { open: 0.5, heat: 1.2, spent: 0.25 });
  ship.pose();
  assert.deepEqual(dial.toArray().map((v) => +v.toFixed(6)), [0.5, 1.2, 0.25, 0]);
  ship.dispose();
});

test('what is lost stays lost: its wreck and its wound for good, and its fire', () => {
  const ship = createWarship(ARSENAL), { uWound, uDial } = ship.hull.material.userData.u, i = ARSENAL.fittings.findIndex((f) => f.name === 'frame-1');
  const burning = () => uWound.value.filter((w) => w.w > 0).length;
  assert.equal(burning(), 0);
  ship.hurt('frame-1');
  assert.equal(ship.fittings['frame-1'].gone, true);
  assert.deepEqual([uDial.value[i].w, burning(), ship.fires.length], [1, 1, 1]);
  assert.deepEqual(uWound.value[i].toArray(), [...ARSENAL.fittings[i].wound.at, ARSENAL.fittings[i].wound.r]);
  Object.assign(ship.fittings['frame-1'], { open: 0, heat: 0 });
  ship.pose(); ship.update(1);
  ship.hurt('frame-1');
  assert.deepEqual([uDial.value[i].w, burning(), ship.fires.length], [1, 1, 1], 'once, and it stays');
  ship.hurt('bow');
  assert.deepEqual([burning(), ship.fires.length], [2, 2], 'and the hull\'s own scars');
  ship.dispose();
});

test('what cannot be lost cannot be hurt, nor what it does not have', () => {
  const ship = createWarship(ARSENAL);
  assert.throws(() => ship.hurt('reload'), /reload/);
  assert.throws(() => ship.hurt('frame-7'), /frame-7/);
  ship.dispose();
});

test('its fire is where it is, burning aft of it, in the world', () => {
  const ship = createWarship(ARSENAL);
  ship.object.position.set(100, 20, -50);
  ship.object.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // forward is -x
  ship.hurt('frame-1');
  ship.update(0.5);
  const [{ mesh, wind, tongues, trails, age }] = ship.fires, at = tongues[0].at.clone().multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(mesh.position);
  const want = new THREE.Vector3(...ARSENAL.fittings[0].wound.at).applyQuaternion(ship.object.quaternion).add(ship.object.position);
  assert.ok(at.distanceTo(want) < 6, `${at.distanceTo(want)} off`);
  assert.ok(wind.x > 0.8 && Math.abs(wind.length() - 1) < 1e-6, 'its smoke streams out behind it');
  assert.ok(trails.length === 1 && age === 0.5);
  ship.dispose();
});

test('it may be painted for whoever flies it, over the same shape', () => {
  const ship = createWarship(ARSENAL, { paints: { accent: 0x2f6db5 } }), { uPaint } = ship.hull.material.userData.u;
  assert.equal(uPaint.value[1].getHex(), 0x2f6db5);
  assert.equal(uPaint.value[0].getHex(), ARSENAL.look.paints.body);
  ship.dispose();
});
