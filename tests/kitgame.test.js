// The kit ships as the game draws them (yours, whichever you fly): their budgets and sphere, what the plan says
// is fitted, their rounds, far version, wreck colours, blueprint, motion and where their shots are seen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { playerLook } from '../src/gen/playerlook.js';
import { PRIMARIES, SECONDARIES, arm } from '../src/gen/shipkit/arsenal.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DRAW } from '../src/gen/shipkit/ships.js';
import { KIT_DESIGNS } from '../src/gen/shipkit/fit.js';
import { statsFor } from '../src/sim/arsenal.js';
import { createFlightState, FLIGHT_DEFAULTS } from '../src/sim/flight.js';
import { SHIPS, SHIP_IDS, shipStats, startingProgress } from '../src/sim/progress.js';
import { buildShipMesh } from '../src/render/ships.js';
import { buildSlices, get, kitScale, peek, specOf, use, want } from '../src/render/kitbuild.js';
import { flameLength, flameStretch } from '../src/render/flames.js';
import { WIDEST_HALO, flameReach, flamesOf } from '../src/render/kitflames.js';
import { flightWant } from '../src/render/playership.js';
import { blueprintGroup } from '../src/render/preview.js';
import { cutMesh } from '../src/render/wreckage.js';
import { wornPalette } from '../src/gen/palettes.js';

stubCanvas();
const PALETTE = wornPalette(createRng(2), null);
const item = (id, level = 5) => ({ id, level });
const loadout = (primary, secondaries = [], extra = {}) => ({
  primary: item(primary), secondarySlots: secondaries.length, secondaries: secondaries.map((id) => id && item(id)),
  shield: null, moduleSlots: 0, modules: [], ...extra,
});
const plan = (design, kit = null, seed = 3) => planShip(createRng(seed), design, null, kit);
const spec = (design, primary, secondaries, more = {}) => ({
  id: design, primary, shield: null, modules: [], turrets: design === 'ironclad' ? 4 : 0, growth: false, bars: 0,
  secondaries: secondaries.map((id) => id && { id, charges: chargesOf(design, id) }), ...more,
});
const triangles = (built) => built.geometry.attributes.position.count / 3 + built.flames.index.count / 3;
const slotsOf = (design, group) => SHIPS[design].slots[group][1];
const chargesOf = (design, id) => statsFor(id, 5).charges + (SHIPS[design].traits.find((t) => t.charges)?.charges ?? 0);
/** The heaviest loadout `design` can carry, near or far, as [primary, secondaries]: each weapon's triangles in each seat, and the most the seats add up to (a weapon is in one at a time). */
function heaviest(design, fine) {
  const most = slotsOf(design, 'secondary'), size = (primary, list, slot) => {
    const k = createKit({ fine }), made = DRAW[design](k, { turrets: 4 });
    let n = 0;
    arm(k, made, { primary, secondaries: list }, (name, draw) => { if (name !== slot) return; const from = k.size(); draw(); n = k.size() - from; });
    return n;
  };
  const guns = Object.keys(PRIMARIES).map((id) => [size(id, [], 'primary'), id]);
  const table = Array.from({ length: most }, (_, slot) => Object.keys(SECONDARIES).map((id) => [
    size('pulse', Array.from({ length: slot + 1 }, (__, i) => (i === slot ? { id, charges: chargesOf(design, id) } : null)), `secondary-${slot + 1}`), id]));
  const pick = (slot, used) => table[slot]?.reduce((best, [n, id]) => {
    if (used.includes(id)) return best;
    const [rest, ids] = pick(slot + 1, [...used, id]);
    return n + rest > best[0] ? [n + rest, [id, ...ids]] : best;
  }, [-1, []]) ?? [0, []];
  return [guns.reduce((x, y) => (y[0] > x[0] ? y : x))[1], pick(0, [])[1]];
}
/** How far across the ship a drawn gun is from the sim's line, at the middle of its size (the spec's "Shots"). */
const OFF_LINE = { wayfarer: 0.5, ironclad: 0.75, interceptor: 0.75, gunship: 0.45, tendership: 1.65, nightjar: 0.25, mattock: 0.95, shepherd: 0.55, grafter: 0.75, switchblade: 0.05 };

test('a plan says what a kit ship carries, and only a kit ship’s does', () => {
  assert.deepEqual([...KIT_DESIGNS].sort(), [...SHIP_IDS].sort(), 'every ship you can fly is one');
  const p = plan('wayfarer', loadout('rail', ['mines', null], { shield: { id: 'bulwark' }, moduleSlots: 2, modules: [{ id: 'drone' }, null] }));
  assert.deepEqual(p.fitted, { primary: 'rail', secondaries: [item('mines'), null], shield: 'bulwark', modules: ['drone', null], turrets: 2 });
  assert.deepEqual(plan('wayfarer').fitted, { primary: 'pulse', secondaries: [], shield: null, modules: [], turrets: 2 });
  assert.equal(planShip(createRng(3), 'freighter').fitted, undefined);
  assert.equal(specOf(p).secondaries[0].charges, statsFor('mines', 5).charges);
});

test('Deep racks’ extra rounds are drawn', () => {
  const ship = { ...shipStats(startingProgress(1)), secondaries: { charges: 1 } };
  const { plan: p } = playerLook(ship, loadout('pulse', ['mines']));
  assert.equal(specOf(p).secondaries[0].charges, statsFor('mines', 5).charges + 1);
});

test('each kit ship is two draws, inside its triangle budgets with the heaviest weapons there are', (t) => {
  for (const design of KIT_DESIGNS) {
    for (const [name, fine, most] of [['near', true, 17500], ['far', false, 9500]]) {
      const n = triangles(get(spec(design, ...heaviest(design, fine)), fine));
      t.diagnostic(`${design} ${name}: ${n} triangles, ${triangles(get(spec(design, 'pulse', []), fine))} with pulse only`);
      assert.ok(n <= most, `${design} ${name}: ${n} triangles, ${most} at most`);
    }
    let meshes = 0;
    buildShipMesh(plan(design, loadout('pulse', ['seeker'])), PALETTE).traverse((o) => { if (o.isMesh) meshes++; });
    assert.equal(meshes, 2, design);
  }
});

const _turn = new THREE.Quaternion();
/** Where the shader (render/kitmoves.js `carry`) takes `p` on part `k`, the parts stood by `u`. */
function carried(u, p, k) {
  for (; k >= 0; k = u.uAt.value[k].w) {
    const at = u.uAt.value[k], slide = u.uSlide.value[k];
    p.sub(at);
    const wide = 1 + slide.w * Math.max(0, p.z);
    p.x *= wide;
    p.y *= wide;
    p.add(slide).applyQuaternion(_turn.copy(u.uTurn.value[k])).add(at);
  }
  return p;
}

/** A state of a ship's motion drawn by `rng`: all over (`ends` false), or each stick and dial at one end. */
function anyState(rng, ends) {
  const way = () => (ends ? rng.pick([-1, 1]) : rng.range(-1, 1)), dial = () => (ends ? rng.pick([0, 1]) : rng.range(0, 1));
  return { ...restState(), pitch: way(), yaw: way(), roll: way(), speed: dial(), boost: dial(), brake: dial(), act: dial(), hurt: dial() };
}

test('a kit ship, weapons, shield, modules and growth and all, stays inside its sphere, however its parts stand', () => {
  const rng = createRng(5);
  for (const design of KIT_DESIGNS) for (let seed = 0; seed < 4; seed++) {
    const extra = { shield: { id: ['standard', 'rapid', 'bulwark', 'nova'][seed] }, moduleSlots: slotsOf(design, 'module'), modules: [{ id: 'drone' }, { id: ['overdrive', 'repair', 'cloak', 'flares'][seed] }, { id: 'flares' }].slice(0, slotsOf(design, 'module')) };
    const p = plan(design, loadout(Object.keys(PRIMARIES)[seed * 2], Object.keys(SECONDARIES).slice(seed * 2, seed * 2 + slotsOf(design, 'secondary')), extra), seed);
    const built = get({ ...specOf(p), growth: true, bars: 6 }, true), at = built.geometry.attributes.position, v = new THREE.Vector3(), part = built.geometry.attributes.part, moves = createMoves(built.parts);
    let reach = 0;
    for (let i = 0; i < at.count; i++) reach = Math.max(reach, v.fromBufferAttribute(at, i).length());
    for (let n = 0; n < 12; n++) {
      moves.set({ ...anyState(rng, n % 3), kick: rng.range(0, 1), time: rng.range(0, 9) });
      for (let i = 0; i < at.count; i++) if (part.getX(i) >= 0) reach = Math.max(reach, carried(moves.uniforms, v.fromBufferAttribute(at, i), part.getX(i)).length());
    }
    assert.ok(reach * kitScale(p) <= p.radius + 1e-9, `${design} ${seed}: reaches ${(reach * kitScale(p)).toFixed(2)} of ${p.radius.toFixed(2)}`);
  }
});

test('every slot has its own triangles and a place for its label', () => {
  for (const design of KIT_DESIGNS) {
    const built = get(specOf(plan(design, loadout('rail', ['seeker', 'mines'], { shield: { id: 'standard' }, moduleSlots: 1, modules: [{ id: 'repair' }] }))), true);
    for (const slot of ['hull', 'primary', 'secondary-1', 'secondary-2', 'shield', 'module-1']) {
      assert.ok(built.ranges[slot].some(([from, to]) => to > from), `${design}: nothing drawn for ${slot}`);
      if (slot !== 'hull') assert.equal(built.anchors[slot].length, 3, `${design}: no anchor for ${slot}`);
    }
  }
});

test('ships alike share one geometry, and each has its own materials', () => {
  const p = plan('wayfarer', loadout('scatter'));
  const [a, b] = [buildShipMesh(p, PALETTE), buildShipMesh(p, PALETTE)];
  const hull = (m) => m.children[0].children[0].children[0];
  assert.equal(hull(a).geometry, hull(b).geometry);
  assert.notEqual(hull(a).material, hull(b).material);
});

test('a ship asked for by and by is built a slice at a time', () => {
  const s = spec('ironclad', 'needlegun', ['flak']);
  want(s, true);
  assert.equal(peek(s, true), null);
  let slices = 0;
  while (!peek(s, true)) { buildSlices(0); assert.ok(++slices < 500); }
  assert.ok(slices > 5, `${slices} slices`);
});

test('a ship that may be small on screen is never built all at once: it takes up each version as it comes, and yours is never far', () => {
  const p = plan('wayfarer', loadout('massdriver', ['lance']));
  const mesh = buildShipMesh(p, PALETTE, { far: true });
  assert.equal(mesh.userData.version, null);
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000);
  camera.position.set(0, 0, 20);
  for (let i = 0; i < 1000 && mesh.userData.version !== 'near'; i++) { buildSlices(0); mesh.userData.lod(camera, 1000); }
  assert.equal(mesh.userData.version, 'near');
  camera.position.z = 400;
  mesh.userData.lod(camera, 1000);
  assert.equal(mesh.userData.version, 'far');
  const own = buildShipMesh(p, PALETTE);
  own.userData.lod(camera, 1000);
  assert.equal(own.userData.version, 'near');
});

test('a wreck keeps the hull’s colours, and leaves out what had gone', () => {
  const p = plan('wayfarer', loadout('pulse', ['seeker'], { moduleSlots: 1, modules: [{ id: 'drone' }] }));
  const cells = [{ seed: new THREE.Vector3(), center: new THREE.Vector3() }];
  const cut = (mesh) => cutMesh(mesh, cells, 1)[0];
  const mesh = buildShipMesh(p, PALETTE), whole = cut(mesh);
  const colours = new Set();
  const c = whole.attributes.color;
  for (let i = 0; i < c.count; i += 3) colours.add(`${c.getX(i) > c.getZ(i)}`);
  assert.equal(colours.size, 2, 'one colour all over');
  mesh.userData.stock(0, 0);
  const spent = cut(mesh).attributes.position.count;
  assert.ok(spent < whole.attributes.position.count, 'the spent rounds are still there');
  mesh.userData.setDocked(false);
  assert.ok(cut(mesh).attributes.position.count < spent, 'the drone that had left is still there');
});

test('the blueprint draws a kit ship’s hull see-through and what it carries over it', () => {
  const group = blueprintGroup(plan('wayfarer', loadout('rail', ['mines'])), PALETTE);
  const by = {};
  group.traverse((o) => { if (o.userData.blueprint) by[o.userData.blueprint] = o; });
  assert.equal(by.fill.material.depthWrite, false);
  assert.equal(by.edges.material.depthWrite, false);
  const m = by.hardware.material;
  assert.ok(m.transparent && m.opacity === 1 && m.depthWrite && by.hardware.renderOrder > by.edges.renderOrder);
  assert.ok(by.hardware.geometry.attributes.position.count > 0);
});

test('a cloaked kit ship is see-through, its fires out, and comes back', () => {
  const mesh = buildShipMesh(plan('wayfarer'), PALETTE);
  const [hull, flame] = mesh.children[0].children[0].children;
  mesh.userData.setCloak(0.1);
  assert.ok(hull.material.transparent && hull.material.opacity === 0.1 && !flame.visible);
  mesh.userData.setCloak(1);
  assert.ok(!hull.material.transparent && hull.material.opacity === 1 && flame.visible);
});

test('a shot from one of the plan’s guns is seen at the drawn gun, and any other where it is', () => {
  for (const design of KIT_DESIGNS) {
    const p = plan(design), mesh = buildShipMesh(p, PALETTE);
    const one = get(specOf(p), true).muzzles(1).length === 1; // a gun on the middle line, which both barrels' shots leave
    for (const [x, y, z] of p.guns) {
      const seen = mesh.userData.muzzle({ x, y, z }, new THREE.Vector3());
      assert.ok(one ? seen.x === 0 : Math.sign(seen.x) === Math.sign(x), `${design}: ${seen.x} for ${x}`);
      assert.ok(Math.hypot(seen.x - x, seen.y - y) <= OFF_LINE[design] * Math.max(1, kitScale(p)), `${design}: ${Math.hypot(seen.x - x, seen.y - y).toFixed(2)} from the sim’s line`);
    }
    const elsewhere = new THREE.Vector3(0, 3, 1);
    assert.deepEqual(mesh.userData.muzzle(elsewhere, new THREE.Vector3()).toArray(), elsewhere.toArray());
  }
});

test('what a flight asks of the moving parts: each turn by its share of the rate, speed, boost and brake', () => {
  const p = FLIGHT_DEFAULTS, flight = createFlightState(), prev = flight.quaternion.clone(), dt = 1 / 60;
  const at = (change = 0) => flightWant({}, flight, prev, dt, change, p);
  for (const [axis, rate, key, sign] of [[[1, 0, 0], p.pitchRate, 'pitch', 1], [[0, 1, 0], p.yawRate, 'yaw', -1], [[0, 0, 1], p.rollRate, 'roll', -1]]) {
    flight.quaternion.setFromAxisAngle(new THREE.Vector3(...axis), sign * rate * dt * 0.5);
    assert.ok(Math.abs(at()[key] - 0.5) < 0.01, `${key}: ${at()[key]}`);
  }
  flight.quaternion.copy(prev);
  flight.velocity.set(0, 0, -p.boostSpeed);
  assert.deepEqual([at().speed, at().boost], [1, 1]);
  flight.velocity.set(0, 0, -p.minSpeed);
  assert.equal(at().brake, 1, 'held under the cruise it is set to');
  flight.velocity.set(0, 0, -(p.minSpeed + p.maxSpeed) / 2);
  assert.equal(at().brake, 0);
});

test('a far version asked for is built before any near one still waiting', () => {
  const [a, b] = [spec('wayfarer', 'beamcarbine', ['flak']), spec('wayfarer', 'beamcarbine', ['emp'])];
  want(a, true);
  want(b, false);
  while (!peek(b, false)) buildSlices(0);
  assert.equal(peek(a, true), null);
  while (!peek(a, true)) buildSlices(0);
});

test('a ship that is drawn keeps its geometry however many others are built, and frees it only once let go', () => {
  const held = get(spec('wayfarer', 'rail', ['sporepod']), false);
  let freed = false;
  held.geometry.addEventListener('dispose', () => { freed = true; });
  use(held);
  const others = () => { for (let bars = 1; bars <= 30; bars++) get(spec('wayfarer', 'pulse', [], { bars, growth: bars > 15 }), false); };
  others();
  for (let n = 0; n < 30; n++) get(spec('wayfarer', 'scatter', [Object.keys(SECONDARIES)[n % 9], Object.keys(SECONDARIES)[Math.floor(n / 9)]]), false);
  assert.ok(!freed, 'freed while drawn');
  use(held, -1);
  others();
  for (let n = 0; n < 30; n++) get(spec('wayfarer', 'needlegun', [Object.keys(SECONDARIES)[n % 9], Object.keys(SECONDARIES)[Math.floor(n / 9)]]), false);
  assert.ok(freed, 'kept for ever');
});

test('a kit ship’s glow is no brighter for gaining speed, and stands wider far off', () => {
  const mesh = buildShipMesh(plan('wayfarer'), PALETTE, { far: true });
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.1, 5000);
  camera.position.set(0, 0, 20);
  for (let i = 0; i < 1000 && mesh.userData.version !== 'near'; i++) { buildSlices(0); mesh.userData.lod(camera, 1000); }
  const flame = () => mesh.children[0].children[0].children.filter((o) => o.visible && o.material.uniforms?.uHalo)[0] ?? mesh.getObjectByProperty('name', 'flames');
  const glow = (length, steady) => { mesh.userData.setEngines(length, steady); return flame().material.uniforms.uGlow.value; };
  assert.equal(glow(1.6, 1.2), glow(1.2, 1.2), 'gaining');
  assert.ok(glow(1.6, 1.6) > glow(1.2, 1.2));
  const halo = () => { mesh.userData.lod(camera, 1000); return flame().material.uniforms.uHalo.value; };
  assert.equal(halo(), 1);
  camera.position.z = 900;
  assert.ok(halo() > 1.5, `${halo()} far off`);
});

test('a kit ship’s heat, strobes and rim show', () => {
  const mesh = buildShipMesh(plan('ironclad'), PALETTE, { elite: true, strobe: '#ff0000' });
  const [hull] = mesh.children[0].children[0].children;
  mesh.userData.setHeat(1);
  mesh.userData.setEngines(1); // stood, as each frame stands it
  assert.equal(hull.material.userData.u.uHeat.value, 1);
  const strobes = [];
  mesh.traverse((o) => { if (o.name === 'strobe') strobes.push(o); });
  mesh.userData.setElite(0);
  assert.deepEqual(strobes.map((s) => s.visible), [true, false]);
});

test('nine kit ships are at most 20 draws, and the primary’s label stands on the gun', () => {
  let meshes = 0;
  for (let i = 0; i < 9; i++) {
    const mesh = buildShipMesh(plan(KIT_DESIGNS[i % KIT_DESIGNS.length], null, i), PALETTE);
    mesh.traverse((o) => { if ((o.isMesh || o.isSprite) && o.visible && o.parent.visible) meshes++; });
  }
  assert.ok(meshes <= 20, `${meshes} draws`);
  for (const design of KIT_DESIGNS) for (const primary of Object.keys(PRIMARIES)) {
    const built = get(specOf(plan(design, loadout(primary))), true), at = built.geometry.attributes.position;
    const a = new THREE.Vector3(...built.anchors.primary).divideScalar(kitScale(plan(design))), v = new THREE.Vector3();
    let near = Infinity;
    for (const [from, to] of built.ranges.primary) for (let i = from * 3; i < to * 3; i++) near = Math.min(near, v.fromBufferAttribute(at, i).distanceTo(a));
    assert.ok(near < 0.5, `${design} ${primary}: ${near.toFixed(2)} from its label`);
  }
});

/** Where the flames' shader (render/kitflames.js) puts every corner of `flames`, in the ship's units, its parts stood by `u` and its fire `long`: each flame's, and round each glow the ball its square is in however it is seen, on a ship drawn at `scale`. */
function flamePoints(flames, u, long, scale) {
  const { position, centre, size, part } = flames.attributes, out = [], carry = (p, k) => carried(u, p, k);
  for (let i = 0; i < position.count; i++) {
    const [w, h, kind] = size.array.slice(3 * i), at = new THREE.Vector3().fromBufferAttribute(centre, i), v = new THREE.Vector3().fromBufferAttribute(position, i);
    if (kind > 1.5) {
      const most = Math.max(w, h);
      out.push(carry(at, part.getX(i)).length() + Math.hypot(v.x * (w * 0.55 + 0.45 * most) * 1.85 * WIDEST_HALO, v.y * (h * 0.55 + 0.45 * most) * 1.85 * WIDEST_HALO, most * 0.8) / scale);
      continue;
    }
    const r = (kind ? 0.6 : 0.9) * (1 + 0.16 * Math.sin(Math.PI * Math.min(1, v.z * 2.6))) * Math.max(0, 1 - v.z) ** 0.75;
    out.push(carry(at.add(new THREE.Vector3(v.x * w * r, v.y * h * r, v.z * long * (kind ? 0.55 : 1))), part.getX(i)).length());
  }
  return out;
}

/** How far `flames` are ever drawn from the middle of a ship of radius `least` to `most`, drawn at the middle of them, its engines `flame` wide on moving `parts`: over 120 ways it can stand, at the longest flame a speed gives. */
function flamesReach(rng, flames, parts, flame, [least, most]) {
  const moves = createMoves(parts), longest = flameLength(100, 50, { minSpeed: 10, maxSpeed: 50, boostSpeed: 100, accel: 50 });
  let furthest = 0;
  for (let i = 0; i < 120; i++) {
    moves.set(anyState(rng, i % 3));
    for (const radius of [least, most]) furthest = Math.max(furthest, ...flamePoints(flames, moves.uniforms, flame * longest * flameStretch(radius), radius / ((least + most) / 2)));
  }
  return furthest;
}

test('a ship’s flames and glow stay inside their sphere, the longest and the widest, however it flies, and it is no looser than it must be', () => {
  const rng = createRng(8);
  for (const design of KIT_DESIGNS) for (const fine of [true, false]) {
    const built = get(spec(design, 'pulse', []), fine), { center, radius } = built.flames.boundingSphere;
    const furthest = flamesReach(rng, built.flames, built.parts, built.flame, ROLE_RADIUS[design]);
    assert.deepEqual(center.toArray(), [0, 0, 0]);
    assert.ok(furthest <= radius + 1e-6, `${design}: ${furthest} past ${radius}`);
    assert.ok(radius < furthest * 1.25, `${design}: ${radius} for ${furthest}`);
  }
});

test('the reach of flames holds whatever decides it: the glow, a bell that opens, one that slides, one part on another', () => {
  // On every ship so far the flame's tip is the furthest, so these engines are made up.
  const rng = createRng(9), sizes = [2, 3], part = (at, on, pose) => ({ at, on, pose });
  for (const [what, engines, parts, flame] of [
    ['its glow', [[1, 0, 1, 1, 0.5, -1]], [], 0.05],
    ['its width, on a bell that opens', [[0, 0, 0.2, 0.5, 0.5, 0]], [part([0, 0, 0], -1, (s) => ({ flare: 20 * s.boost }))], 0.5],
    ['a bell that slides', [[0, 0, 1, 0.1, 0.1, 0]], [part([0, 0, 1], -1, (s) => ({ slide: [0, 0, 5 * s.act] }))], 0.3],
    ['a bell on an arm', [[2, 0, 0, 0.1, 0.1, 1]], [part([0, 0, 0], -1, (s) => ({ turn: [0, -1.5 * s.act, 0] })), part([2, 0, 0], 0, (s) => ({ turn: [0, 1.5 * s.yaw, 0] }))], 0.3],
  ]) {
    const reach = flameReach(engines, parts, { flame, radius: sizes[1], scale: 0.8 }), furthest = flamesReach(rng, flamesOf(engines), parts, flame, sizes);
    assert.ok(furthest <= reach + 1e-6, `${what}: ${furthest} past ${reach}`);
    assert.ok(reach < furthest * 1.25, `${what}: ${reach} for ${furthest}`);
  }
});
