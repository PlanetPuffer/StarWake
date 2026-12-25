// The Prism's hulls (gen/warships/prism.js), the three ships locked in one and each on its own: what the sim hits,
// fires from and breaks stands where it is drawn, and what it does shows on it (render/prismview.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SLOTS } from '../src/gen/shipkit/kit.js';
import { PRISM, PRISM_REACH, PRISM_SHIPS, SHIP_REACH } from '../src/gen/warships/prism.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { BOSS_PHASES, emitterOf, hullOf, pin, shipHit } from '../src/sim/boss.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { planShip } from '../src/gen/shipplan.js';
import { createRng } from '../src/core/rng.js';
import { DIALS, SITES, pieceAt, shapeSteps } from '../src/render/warshipshape.js';
import { lanceLit, posePrism, yokeOpen } from '../src/render/prismview.js';
import { createActors } from '../src/render/actors.js';
import { DT, arena, controls, landed } from './simkit.js';

// Enough of a canvas for the textures the view draws (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const shaped = (design) => { const it = shapeSteps(design); let r; while (!(r = it.next()).done); return r.value; };
/** The four hulls: what is drawn, what is planned, and what is folded away or open on it as it flies. */
const HULLS = [
  { name: 'the locked ship', design: PRISM, plan: planShip(createRng(1), 'prism'), reach: PRISM_REACH, pieces: 3 },
  ...Object.entries(PRISM_SHIPS).map(([role, design]) => ({ name: `the ${design.name}`, role, design, plan: planShip(createRng(1), role), reach: SHIP_REACH[role], pieces: 3, open: { radiators: 1, pods: 1, bridge: 1 } })),
].map((h) => ({ ...h, shape: shaped(h.design) }));
const [LOCKED] = HULLS;

/** The triangles `keep` picks of what is drawn of `hull` as it flies, whole but for what it flies without, in the world's units: a mesh to shoot rays at. */
function drawn({ design, shape, open = {}, gone = [] }, keep = () => true) {
  const { act, way, hinge, position, slot } = shape.geometry.attributes, at = [], p = new THREE.Vector3(), foot = new THREE.Vector3(), axis = new THREE.Vector3();
  for (let v = 0; v < position.count; v += 3) {
    const f = design.fittings[act.getX(v)], when = act.getY(v);
    if (f && when !== WHEN.always && (when === WHEN.gone) !== gone.includes(f.name)) continue;
    if (!keep(SLOTS[slot.getX(v)], f?.name, position.getX(v))) continue;
    for (let i = v; i < v + 3; i++) {
      p.fromBufferAttribute(position, i);
      const u = open[f?.name] ?? 0;
      if (u && act.getZ(i) > 1.5) p.add(axis.fromBufferAttribute(way, i).multiplyScalar(u));
      else if (u && act.getZ(i) > 0.5) p.sub(foot.fromBufferAttribute(hinge, i)).applyAxisAngle(axis.fromBufferAttribute(way, i), way.getW(i) * u).add(foot);
      at.push(...p.multiplyScalar(design.unit).toArray());
    }
  }
  return new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
}
const pointsOf = (mesh) => { const { position } = mesh.geometry.attributes; return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i)); };
/** A ship of `plan` at the middle of the world, unturned, for a shot to meet. */
const still = (plan) => ({ radius: plan.radius, plan, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }, hull: hullOf(plan) });

test('each keeps within what a warship may be fitted with, and breaks in as many pieces as it is drawn in', () => {
  for (const { name, design, shape, plan, pieces } of HULLS) {
    assert.ok(design.fittings.length <= DIALS && design.fittings.length + design.scars.length <= SITES, name);
    assert.equal(shape.broken.length, pieces, name);
    assert.equal(plan.breaks.length, pieces, name);
    for (const [i, g] of shape.broken.entries()) {
      assert.ok(g.attributes.position.count > 0, `${name}, piece ${i}`);
      assert.equal(pieceAt(design, plan.breaks[i].center), i, `${name}: piece ${i} of its fall is the piece drawn there`);
    }
  }
});

test('nothing of any is drawn past its size, folded or unfolded, and what is drawn comes near it', () => {
  for (const hull of HULLS) {
    const far = pointsOf(drawn(hull)).reduce((most, p) => Math.max(most, p.length()), 0);
    assert.ok(far <= hull.reach + 1 && far > hull.reach * 0.9, `${hull.name}: drawn ${far.toFixed(1)}, its size ${hull.reach}`);
    assert.equal(hull.plan.radius, hull.reach);
  }
});

test('apart, each of the three stands at first just where it was in the locked ship (but for the lines each is cut along to break)', () => {
  const places = LOCKED.plan.apart, tree = (hull) => new Set(pointsOf(drawn({ ...hull, open: {} }, (slot, f) => !f)).map((p) => p.toArray().map((v) => Math.round(v)).join()));
  const whole = tree(LOCKED);
  HULLS.slice(1).forEach((hull) => {
    const at = new THREE.Vector3(...places[hull.role].at), own = pointsOf(drawn({ ...hull, open: {} }, (slot, f) => !f));
    const met = own.filter((p) => { const [x, y, z] = p.clone().add(at).toArray().map(Math.round); for (const dx of [0, 1, -1]) for (const dy of [0, 1, -1]) for (const dz of [0, 1, -1]) if (whole.has([x + dx, y + dy, z + dz].join())) return true; return false; }).length;
    assert.ok(met / own.length > 0.95, `${hull.name}: ${((100 * met) / own.length).toFixed(0)}% of it`);
  });
});

test('what each fires leaves a lamp that is drawn there, and clears its own hull all across its front', () => {
  for (const hull of HULLS) {
    const mouth = new THREE.Vector3(...hull.plan.emitter), lamps = pointsOf(drawn(hull, (slot) => slot === 'lamp'));
    const near = lamps.reduce((least, p) => Math.min(least, p.distanceTo(mouth)), Infinity);
    assert.ok(near < 8, `${hull.name}: its nearest lamp ${near.toFixed(1)} off`);
    const ray = new THREE.Raycaster(), mesh = drawn(hull), from = mouth.clone().add(new THREE.Vector3(0, 0, -3));
    for (let a = -55; a <= 55; a += 11) for (let roll = 0; roll < 180; roll += 30) {
      const way = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), (a * Math.PI) / 180).applyAxisAngle(new THREE.Vector3(0, 0, -1), (roll * Math.PI) / 180);
      ray.set(from, way);
      assert.equal(ray.intersectObject(mesh).length, 0, `${hull.name}: ${a}° across, ${roll}° round, it burns itself`);
    }
  }
});

test('its mirrors: a face on each side of its bow, and nothing over its middle, its back or its stern', () => {
  const boss = landed(arena().spawnBoss(new THREE.Vector3(), 'prism'));
  assert.deepEqual(boss.parts.map((p) => p.role), ['reflector', 'reflector']);
  assert.deepEqual(PRISM.fittings.slice(0, 2).map((f) => f.kind), ['mirror', 'mirror'], 'its first fittings, as they are its first parts');
  boss.flight.position.set(0, 0, 0);
  boss.flight.quaternion.identity();
  boss.parts.forEach(pin);
  const first = (from, to) => { // what a shot along that line meets first
    const hits = [boss, ...boss.parts].map((t) => [t.role, shipHit(t, from, to, 0, 0.6)]).filter(([, t]) => t !== null).sort((a, b) => a[1] - b[1]);
    return hits[0]?.[0] ?? null;
  };
  const V = (...a) => new THREE.Vector3(...a);
  for (const s of [1, -1]) assert.equal(first(V(s * 260, 0, -260), V(s * 20, 0, -20)), 'reflector', 'full on its cheek');
  for (const [what, from, to] of [
    ['its lance, from ahead', V(0, 0, -600), V(0, 0, 0)], ['its lance, from the side', V(400, 0, -140), V(-400, 0, -140)], ['its back', V(0, 400, -20), V(0, -400, -20)],
    ['its keel', V(0, -400, -20), V(0, 400, -20)], ['its flank', V(400, 0, 20), V(-400, 0, 20)], ['its stern', V(0, 10, 500), V(0, 10, -500)], ['its stern quarter', V(300, 60, 300), V(0, 15, 60)],
  ]) assert.equal(first(from, to), 'prism', what);
});

test('each mirror is hit where its polished plates are drawn, on both sides', () => {
  const boss = landed(arena().spawnBoss(new THREE.Vector3(), 'prism'));
  boss.flight.position.set(0, 0, 0);
  boss.flight.quaternion.identity();
  boss.parts.forEach(pin);
  const ray = new THREE.Raycaster(), rng = createRng(8);
  boss.parts.forEach((mirror, i) => {
    const s = i === 0 ? 1 : -1, plates = drawn(LOCKED, (slot, f) => f === `mirror-${i + 1}`), at = pointsOf(drawn(LOCKED, (slot, f) => slot === 'glass' && f === `mirror-${i + 1}`)), n = mirror.mount.up;
    assert.ok(at.length > 0 && at.every((p) => p.x * s > 0), 'drawn on its own side');
    plates.material.side = THREE.FrontSide; // seen from out in front of it, or not at all
    let met = 0, off = 0, past = 0;
    for (let k = 0; k < 300; k++) {
      const p = at[rng.int(0, at.length - 1)].clone().lerp(at[rng.int(0, at.length - 1)], rng.range(0, 1)), from = p.clone().addScaledVector(n, 200).add(new THREE.Vector3(rng.range(-60, 60), rng.range(-60, 60), rng.range(-60, 60)));
      const way = p.clone().sub(from).normalize(), end = from.clone().addScaledVector(way, 400), t = shipHit(mirror, from, end, 0, 0);
      ray.set(from, way);
      const seen = ray.intersectObject(plates)[0]?.distance;
      if (seen === undefined) { if (t !== null) past++; continue; }
      if (t === null) off++; else if (Math.abs(400 * t - seen) < 2) met++;
    }
    const total = 300 - past;
    assert.ok(met / total > 0.93, `mirror ${i + 1}: ${met} of ${total} met within 2 of the steel (${off} went through it)`);
    assert.ok(past < 15, `mirror ${i + 1}: ${past} stopped where none is drawn`);
  });
});

test('what is hit is what is drawn: most shots at each from all round meet it within 7 of its drawing, and few pass through it', () => {
  for (const hull of HULLS) {
    const ships = [still(hull.plan)], mesh = drawn(hull), rng = createRng(4), ray = new THREE.Raycaster();
    if (hull === LOCKED) {
      const boss = landed(arena().spawnBoss(new THREE.Vector3(), 'prism'));
      boss.flight.position.set(0, 0, 0);
      boss.flight.quaternion.identity();
      boss.parts.forEach(pin);
      ships.push(...boss.parts);
    }
    const box = new THREE.Box3().setFromObject(mesh);
    let near = 0, all = 0, seenAll = 0, through = 0;
    for (let i = 0; i < 300; i++) {
      const from = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).setLength(400), to = new THREE.Vector3(...['x', 'y', 'z'].map((k) => 0.6 * rng.range(box.min[k], box.max[k]))), end = to.clone().sub(from).setLength(900).add(from);
      ray.set(from, to.clone().sub(from).normalize());
      const seen = ray.intersectObject(mesh)[0]?.distance, hits = ships.map((t) => shipHit(t, from, end, 0, 0.9)).filter((t) => t !== null);
      if (seen !== undefined) { seenAll++; if (hits.length === 0) through++; }
      if (seen === undefined || hits.length === 0) continue;
      all++;
      if (Math.abs(900 * Math.min(...hits) - seen) < 7) near++;
    }
    assert.ok(all > 100 && near / all > 0.7, `${hull.name}: ${near} of ${all}`);
    assert.ok(through / seenAll < 0.05, `${hull.name}: ${through} of ${seenAll} passed through it`);
  }
});

test('its lamps light with its lance, its yoke lets go as they part, and the Lancer unfolds, then folds to lock', () => {
  const lit = (aims) => lanceLit({ role: 'prism', ai: { aims } });
  assert.ok(lit(0) < lit(1.2) && lit(1.2) < lit(0.6) && lit(0.4) === 1, 'filling as its line follows and holds');
  assert.equal(yokeOpen(0), 0);
  assert.equal(yokeOpen(1), 1);
  assert.equal(yokeOpen(9), 0);
  const fitted = (d) => Object.fromEntries(d.fittings.map((f) => [f.name, { open: 0, heat: 0 }]));
  const boss = { role: 'prism', ai: { aims: 0.4, facets: 0 }, split: null }, lancer = { alive: true, role: 'lancer', ai: { aims: 0, facets: 0 }, mount: { host: boss } }, guard = { alive: true, role: 'guard', ai: { boost: null, facets: 0 }, mount: { host: boss } };
  const whole = fitted(PRISM), long = fitted(PRISM_SHIPS.lancer), wide = fitted(PRISM_SHIPS.guard);
  const run = (from, to) => { for (let t = from; t <= to; t += 0.05) { posePrism(long, [], lancer, t); posePrism(wide, [], guard, t); } };
  posePrism(whole, [], boss, 0);
  assert.equal(whole.lance.heat, 1);
  assert.equal(whole['mirror-1'].heat, 1, 'the light on its mirrors');
  for (const n of ['radiators', 'pods', 'bridge', 'yoke-1']) assert.equal(whole[n].open, 0, `${n} folded`);
  boss.split = { fusing: false, bodies: [lancer, guard] };
  run(1, 2);
  assert.ok(wide['yoke-1'].open > 0.9, 'the yoke swings off');
  assert.ok(long.radiators.open > long.bridge.open, 'its radiators first');
  assert.ok(wide['mirror-1'].heat < 0.4, 'its mirrors at rest');
  guard.ai.boost = { stage: 'glow', t: 1.4 };
  posePrism(wide, [], guard, 2.02);
  assert.ok(wide['mirror-1'].heat > 0.9, 'and glowing with the shot it is about to send on');
  guard.ai.boost = null;
  run(2.05, 7);
  assert.equal(wide['yoke-2'].open, 0, 'and shuts');
  for (const n of ['radiators', 'pods', 'bridge']) assert.equal(long[n].open, 1, n);
  boss.split.fusing = true;
  run(7.05, 10);
  assert.equal(wide['yoke-1'].open, 1, 'open to take the Lancer in');
  for (const n of ['radiators', 'pods', 'bridge']) assert.equal(long[n].open, 0, n);
});

test('drawn in the sim: it comes apart into its three, and each, killed by your own shot, falls into its pieces, the last taking the Prism with it', () => {
  const sim = arena({}, {}, 5), group = new THREE.Group(), actors = createActors(sim, group);
  const boss = landed(sim.spawnBoss(new THREE.Vector3(0, 0, -500), 'prism'));
  const frames = (n) => { for (let i = 0; i < n; i++) { actors.beforeStep(); sim.step(DT, controls(sim)); actors.sync(DT, 1, sim.time); } };
  const named = (n) => { let c = 0; group.traverse((o) => { if (o.name === n) c++; }); return c; };
  const shoot = (target) => { // your own round, from over it down onto its middle
    const out = new THREE.Vector3(0, 90, 0).applyQuaternion(target.flight.quaternion);
    sim.projectiles.spawn({ pos: target.flight.position.clone().add(out), vel: out.clone().setLength(-800).add(target.flight.velocity), damage: 1e7, owner: 'player', life: 1, radius: 0.6, pierce: 1 });
    frames(12);
  };
  frames(3);
  assert.equal(named('prism'), 2, 'its group and its hull');
  const [mirror] = boss.parts, out = mirror.mount.up.clone().multiplyScalar(60);
  sim.projectiles.spawn({ pos: mirror.flight.position.clone().add(out), vel: out.clone().setLength(-800), damage: 1e7, owner: 'player', life: 1, radius: 0.6, pierce: 1 });
  frames(12);
  assert.equal(mirror.alive, false);
  boss.dmg.hull = 0.59 * boss.dmg.hullMax;
  sim.updateBossPhase();
  frames(4);
  assert.ok(boss.split, 'apart');
  assert.equal(named('prism'), 1, 'its hull is put by, to be drawn again if they lock');
  assert.equal(named('prism piece'), 1, 'the mirror broken before they parted');
  assert.ok(boss.parts.filter((p) => p.role === 'reflector').every((p) => p.alive && p.dmg.hull === p.dmg.hullMax), 'both mended, on the Guard');
  for (const id of ['lancer', 'guard', 'splinter']) assert.equal(named(id), 2, id);
  frames(Math.ceil(4 / DT)); // clear of each other
  for (const s of boss.split.bodies) {
    const id = s.role;
    shoot(s);
    assert.equal(s.alive, false, id);
    frames(Math.ceil(3 / DT));
    assert.equal(named(`${id} piece`), 3, `the ${id}'s pieces`);
  }
  assert.equal(boss.alive, false, 'and the Prism is down with the last');
  assert.equal(named('prism'), 0, 'and the hull put by for it with it');
  frames(30);
  actors.dispose();
});

test('locked again, it is the same hull, as hurt as it was, the mirror broken off the Guard still gone', () => {
  const sim = arena({}, {}, 5), group = new THREE.Group(), actors = createActors(sim, group);
  const boss = landed(sim.spawnBoss(new THREE.Vector3(0, 0, -500), 'prism'));
  const frame = () => { actors.beforeStep(); sim.step(DT, controls(sim)); actors.sync(DT, 1, sim.time); };
  const hullOf = () => { let h = null; group.traverse((o) => { if (o.name === 'prism' && o.children.some((c) => c.isMesh)) h = o; }); return h; };
  frame();
  const was = hullOf();
  boss.dmg.hull = 0.59 * boss.dmg.hullMax;
  sim.updateBossPhase();
  frame();
  assert.equal(was.visible, false);
  const [mirror, other] = boss.parts;
  sim.ordnance.spawn({ kind: 'flak', pos: mirror.flight.position.clone(), vel: new THREE.Vector3(0, 0, -1), damage: 1e3, blast: 0.5, fuse: 0, life: 0.001, owner: 'player' });
  for (let i = 0; i < 60 / DT && boss.split; i++) frame();
  assert.equal(boss.split, null, 'locked');
  frame();
  assert.equal(hullOf(), was);
  assert.equal(was.visible, true);
  assert.deepEqual([mirror.alive, other.alive], [false, true]);
  assert.ok(ROLE_STATS.prism.shatter.fuse && BOSS_PHASES.prism.length === 3);
  assert.ok(emitterOf(boss, new THREE.Vector3()).distanceTo(boss.flight.position) > 190);
  actors.dispose();
});
