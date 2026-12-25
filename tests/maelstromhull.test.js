// The Maelstrom's hull (gen/warships/maelstrom.js, maelstromgun.js): what the sim hits, breaks and fires from stands
// where it is drawn, its turrets cover it all round without their barrels passing through it, its open arms leave the
// ball's beams their lanes, and killed it goes down with its ball (render/maelstromview.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARMS, BALL, MAELSTROM, OPEN, SWING, UNIT, maelstromPlan, swung } from '../src/gen/warships/maelstrom.js';
import { END, maelstromDies } from '../src/render/maelstromview.js';
import { createWarship } from '../src/render/warship.js';
import { GUN_UNIT, PITCH, TURRETS } from '../src/gen/warships/maelstromgun.js';
import { WHEN, createRig } from '../src/gen/warships/fittings.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createRng } from '../src/core/rng.js';
import { DIALS, SITES, shapeSteps } from '../src/render/warshipshape.js';
import { createActors } from '../src/render/actors.js';
import { hullGap, pin, shipHit } from '../src/sim/boss.js';
import { gunPoint } from '../src/sim/pivots.js';
import { DT, arena, controls, landed } from './simkit.js';

// Enough of a canvas for the textures the view draws (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const shape = (() => { const it = shapeSteps(MAELSTROM); let r; while (!(r = it.next()).done); return r.value; })();
const plan = maelstromPlan();

/** It as drawn, every moving part where the state `fittings` puts it: the triangles of the pieces `of(fitting name or null, when)` picks, in the world's units. */
const drawing = (() => {
  const k = createKit(), rig = createRig(k, MAELSTROM.fittings.map((f) => f.name)), steps = MAELSTROM.draw(k, rig);
  while (!steps.next().done);
  const g = k.finish({ shade: false }), { position } = g.attributes, part = g.attributes.part.array, tag = g.attributes.round.array, moves = createMoves(k.parts), v = new THREE.Vector3();
  return (of, fittings = {}) => {
    moves.set({ ...restState(), fittings: Object.fromEntries(MAELSTROM.fittings.map((f) => [f.name, { open: 0, yaw: 0, pitch: 0, kick: 0, ...fittings[f.name] }])) });
    const out = [];
    for (let t = 0; t < position.count; t += 3) {
      const act = rig.acts[tag[t]];
      if (!of(act ? MAELSTROM.fittings[act.dial].name : null, act?.when)) continue;
      for (let i = t; i < t + 3; i++) {
        v.fromBufferAttribute(position, i);
        if (part[i] >= 0) moves.carry(v, part[i]);
        out.push(v.x * UNIT, v.y * UNIT, v.z * UNIT);
      }
    }
    return out;
  };
})();
const meshOf = (at) => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

/** One, stood still at the origin of a quiet arena, its parts on it. */
function stood(seed = 5) {
  const sim = arena({}, {}, seed), boss = landed(sim.spawnBoss(new THREE.Vector3(), 'maelstrom'));
  boss.flight.quaternion.identity();
  for (const p of boss.parts) { p.arrival = 0; pin(p); }
  return { sim, boss, turrets: boss.parts.filter((p) => p.role === 'turret') };
}

test('it keeps within what a warship may be fitted with, and breaks in three', () => {
  assert.ok(MAELSTROM.fittings.length <= DIALS && MAELSTROM.fittings.length + MAELSTROM.scars.length <= SITES);
  assert.equal(shape.broken.length, 3);
  assert.equal(plan.breaks.length, 3);
  for (const g of shape.broken) assert.ok(g.attributes.position.count > 0);
});

test('its parts come in the order of its fittings, and each is hit where it is drawn', () => {
  const parts = bossParts(planShip(createRng(1), 'maelstrom'), 5);
  assert.deepEqual(parts.map((p) => p.role), MAELSTROM.fittings.slice(0, 9).map((f) => f.kind));
  const { boss } = stood();
  boss.parts.forEach((p, i) => {
    const name = MAELSTROM.fittings[i].name, at = drawing((n, when) => n === name && when !== WHEN.gone);
    const box = new THREE.Box3().setFromArray(at), middle = box.getCenter(new THREE.Vector3());
    assert.ok(middle.distanceTo(p.flight.position) < (p.role === 'clamp' ? 8 : 6), `${name}: hit at ${p.flight.position.toArray().map(Math.round)}, drawn at ${middle.toArray().map(Math.round)}`);
  });
});

test('what is hit is what is drawn: most shots at it from all round meet it within 9 of its drawing, and few pass through it', () => {
  const { boss } = stood();
  const mesh = meshOf(drawing((n, when) => when !== WHEN.gone)), rng = createRng(4), ray = new THREE.Raycaster();
  let near = 0, all = 0, seenN = 0, through = 0;
  for (let i = 0; i < 400; i++) {
    const from = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).setLength(400), to = new THREE.Vector3(rng.range(-45, 45), rng.range(-40, 45), rng.range(-105, 110)), end = to.clone().sub(from).setLength(900).add(from);
    ray.set(from, to.clone().sub(from).normalize());
    const seen = ray.intersectObject(mesh)[0]?.distance, hits = [boss, ...boss.parts].map((t) => shipHit(t, from, end, 0, 0.9)).filter((t) => t !== null);
    if (seen !== undefined) { seenN++; if (!hits.length) through++; }
    if (seen === undefined || !hits.length) continue;
    all++;
    if (Math.abs(900 * Math.min(...hits) - seen) < 9) near++;
  }
  assert.ok(all > 150 && near / all > 0.65, `${near} of ${all}`);
  assert.ok(through / seenN < 0.1, `${through} of ${seenN} passed through it`);
});

test('its barrels are drawn where its turrets fire from, however they are turned and raised', () => {
  const { boss, turrets } = stood();
  turrets.forEach((t, i) => {
    const name = `turret-${i + 1}`;
    for (const [yaw, pitch] of [[0, 0], [1.3, 0.4], [-2.4, 1.3], [3, -0.08]]) {
      t.pivots[0].yaw = yaw;
      t.pivots[0].pitch = pitch;
      const at = drawing((n, when) => n === name && when !== WHEN.gone, { [name]: { yaw, pitch } });
      for (const g of [0, 1]) {
        const muzzle = gunPoint(t, g, new THREE.Vector3());
        let best = Infinity;
        for (let v = 0; v < at.length; v += 3) best = Math.min(best, muzzle.distanceTo({ x: at[v], y: at[v + 1], z: at[v + 2] }));
        assert.ok(best < 1.5, `${name} gun ${g} at yaw ${yaw} pitch ${pitch}: ${best.toFixed(1)} from any of its drawing`);
      }
    }
  });
  assert.ok(boss.parts.length === 9);
});

/** Each turret's ring, its frame and its barrels' hinge, in the world's units. */
const frames = TURRETS.map((t) => {
  const [R, U, F] = t.frame.map((v) => new THREE.Vector3(...v)), ring = new THREE.Vector3(...t.p).multiplyScalar(UNIT);
  return { name: t.name, R, U, F, ring, hinge: ring.clone().addScaledVector(U, 0.95 * GUN_UNIT) };
});
const bore = ({ R, U, F }, yaw, pitch) => F.clone().negate().applyAxisAngle(R, pitch).applyAxisAngle(U, yaw);

test('its barrels pass through nothing of it, whichever way they turn and however they are raised', () => {
  const ray = new THREE.Raycaster(), clipped = [];
  frames.forEach((f, i) => {
    const mesh = meshOf(drawing((n, when) => n !== `turret-${i + 1}` && when !== WHEN.gone));
    for (let k = 0; k < 24; k++) for (const pitch of [PITCH[0], 0.2, 0.7, PITCH[1]]) {
      const dir = bore(f, (k * Math.PI) / 12, pitch), side = f.R.clone().applyAxisAngle(f.U, (k * Math.PI) / 12);
      for (const s of [-1, 1]) {
        ray.set(f.hinge.clone().addScaledVector(side, s * 0.43 * GUN_UNIT).addScaledVector(dir, 4), dir);
        ray.far = 3.35 * GUN_UNIT - 4;
        if (ray.intersectObject(mesh).length) clipped.push(`${f.name} turned ${k * 15} raised ${Math.round((pitch * 180) / Math.PI)}`);
      }
    }
  });
  assert.deepEqual(clipped, []);
});

test('its turrets cover it all round: every way out is in a turret\'s reach with its line clear, and straight out to a side two', () => {
  const { boss, turrets } = stood();
  const clear = (dir) => turrets.filter((t, i) => {
    const f = frames[i], to = dir.clone().multiplyScalar(600).sub(f.hinge).normalize();
    if (to.dot(f.U) < t.mount.cone) return false;
    const from = f.hinge.clone().addScaledVector(to, 3.35 * GUN_UNIT);
    return shipHit(boss, from, from.clone().addScaledVector(to, 250), 0.5, 1) === null;
  }).length;
  const N = 3000, golden = Math.PI * (3 - Math.sqrt(5));
  let none = 0, two = 0;
  for (let i = 0; i < N; i++) {
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), n = clear(new THREE.Vector3(r * Math.cos(golden * i), y, r * Math.sin(golden * i)));
    if (n === 0) none++;
    if (n >= 2) two++;
  }
  assert.ok(none / N < 0.01, `${((100 * none) / N).toFixed(1)}% of the sky has no gun on it`);
  assert.ok(two / N > 0.6, `two guns on ${((100 * two) / N).toFixed(1)}%`);
  for (const s of [1, -1]) assert.ok(clear(new THREE.Vector3(s, 0, 0)) >= 2, `side ${s}`);
});

test('every shot it fires leaves from a turret of its that stands', () => {
  const { sim, boss, turrets } = stood();
  sim.player.flight.position.set(300, 40, -100);
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e6;
  turrets[0].alive = false;
  const shots = new Set();
  for (let i = 0; i < Math.round(12 / DT); i++) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    sim.projectiles.forEachActive((s) => { if (s.owner === 'enemy') shots.add(s.source); });
  }
  const own = new Set(turrets.slice(1).map((t) => t.id));
  assert.ok(shots.size > 0, 'it fired');
  for (const id of shots) assert.ok(own.has(id), `a shot from ${id}`);
  assert.ok(boss.alive);
});

/** Points over the triangles `at` (flat coordinates), near enough together that none of one is far from a point. */
function surface(at, gap = 2) {
  const out = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < at.length; t += 9) {
    a.fromArray(at, t);
    b.fromArray(at, t + 3);
    c.fromArray(at, t + 6);
    const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / gap));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) out.push(new THREE.Vector3().addScaledVector(a, i / n).addScaledVector(b, j / n).addScaledVector(c, 1 - (i + j) / n));
  }
  return out;
}

test('its arms open leave the beams their lanes: nothing of it comes within a beam of the ball\'s way, out to 70° off its bow', () => {
  // §4: beams from the ball, half-width 3.5, within 60° of the bow; the arms swung out 46°, a broken one hanging at 66°.
  const ball = new THREE.Vector3(0, 0, BALL.z * UNIT), bow = new THREE.Vector3(0, 0, -1);
  for (const open of [OPEN / SWING, 1]) {
    const arms = { 'arm-1': { open }, 'arm-2': { open }, 'arm-3': { open } };
    // (Arms and clamps are turned by the same amount; the hull is whatever stands still.)
    const swung = Object.fromEntries([1, 2, 3].flatMap((n) => [[`arm-${n}`, { open }], [`clamp-${n}`, { open }]]));
    const at = drawing((n) => n === null || n.startsWith('arm') || n.startsWith('clamp'), { ...arms, ...swung });
    let worst = Infinity, where = null;
    for (const p of surface(at)) {
      const way = p.clone().sub(ball), d = way.length(), off = (way.angleTo(bow) - Math.asin(Math.min(1, 3.5 / d))) * (180 / Math.PI);
      if (off < worst) [worst, where] = [off, p];
    }
    assert.ok(worst > 70, `swung ${Math.round((open * SWING * 180) / Math.PI)}°: clear only to ${worst.toFixed(1)}°, by ${where.toArray().map(Math.round)}`);
  }
  assert.equal(ARMS.length, 3);
});

test('as it dies and breaks, what is solid, what burns and what is drawn all go with its splayed arms', () => {
  const open = { open: 1 }, splayed = Object.fromEntries([1, 2, 3].flatMap((n) => [[`arm-${n}`, open], [`clamp-${n}`, open]]));
  const arms = surface(drawing((n, when) => n?.startsWith('arm') && when !== WHEN.gone, splayed), 6);
  const [bow] = plan.breaks;
  for (const [x, y, z, r] of bow.spheres.slice(1)) {
    const near = Math.min(...arms.map((p) => p.distanceTo({ x, y, z })));
    assert.ok(near < r, `a solid at ${[x, y, z].map(Math.round)} with no arm within ${near.toFixed(0)}`);
  }
  const sphere = shape.broken[0].boundingSphere, middle = sphere.center.clone().multiplyScalar(UNIT);
  for (const p of arms) assert.ok(p.distanceTo(middle) <= sphere.radius * UNIT, `an arm tip ${p.distanceTo(middle).toFixed(0)} out of its piece's sphere`);
  // A broken clamp's fire rides its arm.
  const ship = createWarship(MAELSTROM);
  ship.hurt('clamp-2');
  const wound = MAELSTROM.fittings.find((f) => f.name === 'clamp-2').wound.at;
  maelstromDies(ship, END.splayed, { falls() {} });
  const moved = new THREE.Vector3(...swung(1, wound.map((v) => v / UNIT))).multiplyScalar(UNIT);
  assert.ok(ship.fires.some((f) => moved.distanceTo(new THREE.Vector3(...f.at)) < 1), `fires at ${ship.fires.map((f) => f.at.map(Math.round)).join(' ')}`);
  assert.ok(moved.distanceTo(new THREE.Vector3(...wound)) > 30);
  ship.dispose();
});

test('drawn in the sim, shut over its ball; killed by your own shot, its arms splay, the ball goes with it and it falls into three', () => {
  const sim = arena({}, {}, 5), group = new THREE.Group(), actors = createActors(sim, group);
  const boss = landed(sim.spawnBoss(new THREE.Vector3(0, 0, -400), 'maelstrom'));
  const frames = (n) => { for (let i = 0; i < n; i++) { actors.beforeStep(); sim.step(DT, controls(sim)); actors.sync(DT, 1, sim.time); } };
  const named = (n) => { const all = []; group.traverse((o) => { if (o.name === n) all.push(o); }); return all; };
  const shoot = (target, out) => { // your own round, down onto it from `out` above
    sim.projectiles.spawn({ pos: target.flight.position.clone().add(out), vel: out.clone().setLength(-800), damage: 1e7, owner: 'player', life: 1, radius: 0.6, pierce: 1 });
    frames(12);
  };
  frames(3);
  assert.equal(named('maelstrom').length, 2, 'its group and its hull');
  assert.equal(named('maelstrom ball').length, 1);
  const clamp = boss.parts.find((p) => p.role === 'clamp');
  for (const p of sim.debris.pieces) p.alive = false; // no orb in the way
  shoot(clamp, clamp.mount.up.clone().applyQuaternion(boss.flight.quaternion).multiplyScalar(60));
  assert.equal(clamp.alive, false, 'a clamp shot off');
  for (const p of boss.parts) p.alive = false;
  boss.dmg.hull = 1;
  boss.dmg.shield = 0;
  shoot(boss, new THREE.Vector3(0, 90, 0).applyQuaternion(boss.flight.quaternion));
  assert.equal(boss.alive, false);
  frames(Math.ceil(1.2 / DT));
  const [ball] = named('maelstrom ball');
  assert.ok(ball && ball.position.z < BALL.z - 0.5, 'the ball torn loose, still drawn');
  frames(Math.ceil(2 / DT));
  assert.equal(named('maelstrom ball').length, 0, 'gone with it');
  assert.equal(named('maelstrom piece').length, 3, 'the three it breaks into');
  actors.dispose();
});

test('killed with its arms open and its beams in the air, your own shot: nothing of them is left, and its arms splay from where they were', () => {
  const sim = arena({}, {}, 5), group = new THREE.Group(), actors = createActors(sim, group);
  const boss = landed(sim.spawnBoss(new THREE.Vector3(0, 0, -450), 'maelstrom'));
  const frames = (n) => { for (let i = 0; i < n; i++) { actors.beforeStep(); sim.step(DT, controls(sim)); actors.sync(DT, 1, sim.time); } };
  const named = (n) => { const all = []; group.traverse((o) => { if (o.name === n) all.push(o); }); return all; };
  let beams = null;
  for (let i = 0; i < Math.round(30 / DT) && !sim.lines.some((l) => l.phase === 'burn'); i++) frames(1);
  [beams] = named('dark beams');
  assert.ok(boss.ai.mode === 'volley' && beams.count >= 3, `${beams.count} beams drawn`);
  for (const p of boss.parts) p.alive = false;
  for (const p of sim.debris.pieces) p.alive = false;
  boss.dmg.hull = 1;
  boss.dmg.shield = 0;
  const out = new THREE.Vector3(0, 90, 0).applyQuaternion(boss.flight.quaternion);
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(out), vel: out.clone().setLength(-800), damage: 1e7, owner: 'player', life: 1, radius: 0.6, pierce: 1 });
  frames(12);
  assert.equal(boss.alive, false);
  assert.equal(sim.lines.length, 0, 'its beams gone with it');
  assert.equal(beams.count, 0, 'and none drawn');
  frames(Math.ceil(3.2 / DT));
  assert.equal(named('maelstrom piece').length, 3);
  actors.dispose();
});
