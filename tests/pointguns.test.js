// The small guns of a capital without its parts (see src/render/pointguns.js) turning to what they shoot, the turrets'
// beacons, and the main batteries' idle swing where there is no rival capital (see batteries.js). View only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Quaternion, Vector3 } from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, createCapitals } from '../src/render/capital.js';
import { createCapitalFight } from '../src/render/capitalfight.js';
import { buildShipMesh } from '../src/render/ships.js';
import { LAMP, lampList } from '../src/render/capitallife.js';
import { IDLE_RANGE, IDLE_TRAVERSE, barrelCode, createBatteries, mountUniforms } from '../src/render/batteries.js';
import { mainGuns } from '../src/sim/mainguns.js';
import { FOLLOW, HOLD, TURN_IN, createPointGuns, pointMounts } from '../src/render/pointguns.js';
import { COVER_REACH } from '../src/sim/yourcapital.js';
import { hullOf, toLocal } from '../src/sim/boss.js';
import { withParts } from './capitalkit.js';
import { yourSquadron } from './benchkit.js';
import { DT, arena, controls } from './simkit.js';

// Enough of a 2D canvas for the view's textures (see storm.test.js).
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { createView } = await import('../src/render/view.js');

const DEG = Math.PI / 180;
const PLANS = [MERIDIAN, BASTION];
const effects = { arrivalStreak: () => 0, arrivalFlash() {} };

/** Your capital of `plan` at rest ahead, in an empty arena. */
function yours(plan = MERIDIAN) {
  const sim = arena();
  const design = plan === MERIDIAN ? 'meridian' : 'bastion';
  const cap = sim.warpCapital(new Vector3(0, 0, -900), new Quaternion(), design, { side: sim.ship.side, arrived: true });
  return { sim, cap };
}

/** An enemy of `cap` at `at` (the ship's frame). */
function foeAt(sim, cap, at) {
  const e = { alive: true, arrival: 0, side: cap.side === 'compact' ? 'hegemony' : 'compact', flight: { position: at.clone().applyQuaternion(cap.flight.quaternion).add(cap.flight.position), velocity: new Vector3() } };
  sim.enemies.push(e);
  return e;
}

/** The way the gun at `g` of mount `m` points, in the ship's frame. */
const way = (m, g) => m.fwd.clone().multiplyScalar(Math.cos(g.yaw) * Math.cos(g.elev)).addScaledVector(m.right, Math.sin(g.yaw) * Math.cos(g.elev)).addScaledVector(m.up, Math.sin(g.elev));

/** A shot as the sim's cover sends it from mount `m` along `dir` (the ship's frame). */
const shotFrom = (cap, m, dir) => ({
  type: 'shot', owner: 'cover', id: cap.id,
  pos: m.pos.clone().addScaledVector(m.up, 4).applyQuaternion(cap.flight.quaternion).add(cap.flight.position),
  dir: dir.clone().applyQuaternion(cap.flight.quaternion),
});

const step = (guns, sim, seconds) => { for (let t = 0; t < seconds - 1e-9; t += DT) guns.step(sim, DT); };

test('your capital\'s small mounts are coded to turn in the hull\'s mesh, in slots after the main batteries\'; a capital with parts has none', () => {
  for (const plan of PLANS) {
    const mains = mainGuns(plan).length, mounts = pointMounts(plan);
    assert.equal(mounts.length, plan.mounts.length - mains);
    const hull = buildCapitalMesh(plan, 'high').children.find((o) => o.name === 'hull');
    const code = hull.geometry.attributes.aGun.array, at = hull.geometry.attributes.position, p = new Vector3();
    mounts.forEach((m, i) => {
      let n = 0;
      for (let v = 0; v < code.length; v++) {
        if (code[v] !== barrelCode(mains + i)) continue;
        n++;
        assert.ok(p.fromBufferAttribute(at, v).distanceTo(m.pivot) < 2 * m.size, `${m.name}: a gun vertex far from its pivot`);
      }
      assert.ok(n > 0, `${m.name} has guns to turn`);
    });
    const armed = buildCapitalMesh(plan, 'high', false).children.find((o) => o.name === 'hull');
    assert.ok(armed.geometry.attributes.aGun.array.reduce((most, code) => Math.max(most, code), 0) <= barrelCode(mains - 1), 'no small guns on one with parts');
    const u = mountUniforms(plan);
    mounts.forEach((m, i) => assert.ok(u.uGunPivot.value[mains + i].distanceTo(m.pivot) < 1e-9));
    assert.ok(u.uGunPose.value.length >= mains + mounts.length);
  }
});

test('each shot of your capital\'s cover turns its own mount to the shot in 0.2 s, or is a bay\'s mouth gun\'s', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = yourSquadron({ seed: 7, side }), cap = sim.home.cap, mains = mainGuns(cap.plan).length;
    const uniforms = mountUniforms(cap.plan), guns = createPointGuns(cap, uniforms, mains), mounts = pointMounts(cap.plan);
    const bays = cap.plan.bays.map((b) => new Vector3(...b.center).addScaledVector(new Vector3(...b.open), Math.abs(new Vector3(...b.half).dot(new Vector3(...b.open)))));
    let turned = 0, bay = 0;
    for (let i = 0; i < 40 / DT; i++) {
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) {
        if (ev.type !== 'shot' || ev.owner !== 'cover' || ev.id !== cap.id) continue;
        const local = toLocal(cap, ev.pos, new Vector3());
        const k = mounts.findIndex((m) => m.pos.clone().addScaledVector(m.up, 4).distanceTo(local) < 3);
        if (k < 0) {
          assert.ok(bays.some((b) => b.distanceTo(local) < 8), `a shot from nowhere at ${local.toArray().map(Math.round)}`);
          bay++;
          continue;
        }
        guns.hear(ev);
        for (let t = 0; t < TURN_IN + DT; t += DT) guns.step(sim, DT);
        const want = ev.dir.clone().applyQuaternion(cap.flight.quaternion.clone().invert());
        assert.ok(way(mounts[k], guns.guns[k]).angleTo(want) < 1 * DEG, `${mounts[k].name} is on its shot`);
        turned++;
      }
      if (turned > 20 && bay > 0) break;
    }
    assert.ok(turned > 5, `${side}: ${turned} turned`);
  }
});

test('it holds a shot 1.5 s, then follows the nearest enemy in its reach and cone, and with none goes back to rest', () => {
  const { sim, cap } = yours(), mounts = pointMounts(MERIDIAN), i = mounts.findIndex((m) => m.up.y > 0.7), m = mounts[i], over = (d, out = 0) => m.pos.clone().addScaledVector(m.up, d).add(new Vector3(0, 0, -out));
  const guns = createPointGuns(cap, mountUniforms(MERIDIAN), mainGuns(MERIDIAN).length), g = guns.guns[i];
  const abeam = m.up.clone().add(new Vector3(0, 0, -1)).normalize();
  guns.hear(shotFrom(cap, m, abeam));
  const near = foeAt(sim, cap, over(60, 80));
  foeAt(sim, cap, over(60, 200));                 // farther
  foeAt(sim, cap, over(-40));                  // under its deck: outside its cone
  foeAt(sim, cap, over(COVER_REACH + 40));     // out of reach
  step(guns, sim, TURN_IN + HOLD - 0.05);
  assert.ok(way(m, g).angleTo(abeam) < 1 * DEG, 'held');
  step(guns, sim, 2);
  const to = near.flight.position.clone().sub(cap.flight.position).sub(m.pivot).normalize();
  assert.ok(way(m, g).angleTo(to) < 2 * DEG, 'on the nearest it can reach');
  sim.enemies.length = 0;
  step(guns, sim, 6);
  assert.ok(Math.abs(g.yaw) < 1e-6 && Math.abs(g.elev) < 1e-6, 'at rest');
});

test('it follows no faster than it turns, and never its own side, a ship still arriving, a mounted part or an ace its cover lets be', () => {
  const { sim, cap } = yours(), guns = createPointGuns(cap, mountUniforms(MERIDIAN), 6), mounts = pointMounts(MERIDIAN);
  const i = mounts.findIndex((m) => m.up.y > 0.7), m = mounts[i], at = m.pos.clone().addScaledVector(m.up, 80).addScaledVector(m.right, 60);
  for (const extra of [{ side: cap.side }, { arrival: 1 }, { mount: {} }, { alive: false }, { ace: 'Voss' }]) Object.assign(foeAt(sim, cap, at), extra);
  step(guns, sim, 1);
  assert.equal(guns.guns[i].yaw, 0);
  foeAt(sim, cap, at);
  guns.step(sim, 0.1);
  assert.ok(Math.abs(guns.guns[i].yaw) <= FOLLOW * 0.1 + 1e-9 && guns.guns[i].yaw !== 0);
});

test('with no rival capital the main batteries swing slowly to the nearest enemy within 1,500, never to you, else fore and aft', () => {
  for (const plan of PLANS) {
    const { sim, cap } = yours(plan), uniforms = mountUniforms(plan), guns = createBatteries(cap, uniforms);
    const rest = () => guns.guns.every((g) => Math.abs(g.yaw) < 1e-6 && Math.abs(g.elev) < 1e-6);
    sim.player.flight.position.copy(cap.flight.position).add(new Vector3(300, 0, 0));
    step(guns, sim, 3);
    assert.ok(rest(), 'you alone turn none');
    const far = foeAt(sim, cap, new Vector3(IDLE_RANGE + 50, 0, 0));
    step(guns, sim, 3);
    assert.ok(rest(), 'one out of range turns none');
    far.flight.position.copy(cap.flight.position).add(new Vector3(600, 80, 0));
    guns.step(sim, 1);
    assert.ok(guns.guns.every((g) => Math.abs(g.yaw) <= IDLE_TRAVERSE + 1e-9), 'slowly');
    assert.ok(!rest(), 'they swing');
    step(guns, sim, 20);
    const names = mainGuns(plan);
    const on = guns.guns.filter((g, i) => Math.abs(g.yaw - (names[i].right.x > 0 ? 90 : -90) * DEG) < 40 * DEG);
    assert.ok(on.length >= 3, `${plan.name}: ${on.length} on it`);
    far.alive = false;
    step(guns, sim, 30);
    assert.ok(rest(), 'back fore and aft');
  }
});

test('they never lie on a ship that is hidden', () => {
  const { sim, cap } = yours(), guns = createBatteries(cap, mountUniforms(MERIDIAN));
  foeAt(sim, cap, new Vector3(700, 0, 0)).hidden = true;
  step(guns, sim, 10);
  assert.ok(guns.guns.every((g) => g.yaw === 0 && g.elev === 0));
});

test('the sector\'s capitals turn a small gun to its shot: the view hands them its events', () => {
  const { sim, cap } = yours(), root = new THREE.Group(), view = createCapitals(sim, root, effects);
  view.sync(1, 'high', 0);
  const mounts = pointMounts(MERIDIAN), i = mounts.findIndex((m) => m.up.y > 0.7), pose = view.layOf(cap.id).pose[mainGuns(MERIDIAN).length + i];
  view.handle(shotFrom(cap, mounts[i], new Vector3(1, 0.4, 0).normalize()));
  view.sync(1, 'high', TURN_IN + DT);
  assert.ok(Math.abs(pose.x) > 0.5, `turned ${pose.x}`);
  view.dispose();
});

test('the view tells the broadsides where the camera is', () => {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1, arrived: true });
  const b = sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { hull: 1, arrived: true });
  const gfx = { scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(), renderer: { domElement: { height: 400 } }, quality: 'high', compile() {}, render() {}, bake: () => () => {} };
  const view = createView(sim, gfx);
  view.beforeStep();
  view.frame(1 / 60, 1, new Quaternion());
  sim.player.flight.position.set(-450, 1500, -900); // your camera follows you, far above it
  const fire = () => {
    for (let t = 0; t < 120; t++) view.frame(1 / 60, 1, new Quaternion());
  };
  fire();
  a.guns.reload = 0;
  b.guns.reload = 1e9;
  const shells = () => gfx.scene.getObjectByName('shells');
  const m = new THREE.Matrix4(), size = new Vector3();
  let widest = 0;
  for (let i = 0; i < 600 && widest === 0; i++) {
    sim.step(DT, controls(sim));
    view.frame(DT, 1, new Quaternion());
    for (let k = 0; k < shells().count; k++) {
      shells().getMatrixAt(k, m);
      m.decompose(new Vector3(), new Quaternion(), size);
      widest = Math.max(widest, size.x);
    }
  }
  assert.ok(widest > 4, `${widest.toFixed(1)} wide from 1,500 off`);
  view.dispose();
});

test('they keep to the one they have until another is clearly nearer', () => {
  const { sim, cap } = yours(), guns = createBatteries(cap, mountUniforms(MERIDIAN));
  const a = foeAt(sim, cap, new Vector3(600, 0, 0));
  step(guns, sim, 20);
  const yaws = guns.guns.map((g) => g.yaw);
  foeAt(sim, cap, new Vector3(-560, 0, 0));
  step(guns, sim, 5);
  assert.deepEqual(guns.guns.map((g) => g.yaw), yaws);
  a.flight.position.copy(cap.flight.position).add(new Vector3(1000, 0, 0));
  step(guns, sim, 5);
  assert.notDeepEqual(guns.guns.map((g) => g.yaw), yaws);
});

test('a turret\'s beacon stands over each mount, out with its turret', () => {
  for (const plan of PLANS) {
    const beacons = lampList(plan, hullOf(plan), [], 'low').filter((l) => l.kind === LAMP.beacon);
    assert.equal(beacons.length, pointMounts(plan).length);
  }
  const { sim, cap } = withParts(), root = new THREE.Group(), view = createCapitals(sim, root, effects);
  view.sync(1, 'high', 0);
  const lamps = root.getObjectByName('lamps').geometry.attributes;
  const lit = () => [...lamps.aKind.array].filter((k, i) => k === LAMP.beacon && lamps.aSize.getX(i) > 0).length;
  const all = lit();
  assert.equal(all, pointMounts(cap.plan).length);
  cap.parts.find((p) => p.role === 'pdturret').alive = false;
  view.sync(1, 'high', 1);
  assert.equal(lit(), all - 1);
  view.dispose();
});

test('on a ship with its parts each beacon stands clear over its turret', () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap } = withParts(5, design), root = new THREE.Group(), view = createCapitals(sim, root, effects);
    view.sync(1, 'high', 0);
    const lamps = root.getObjectByName('lamps').geometry.attributes;
    const at = [...lamps.aKind.array.keys()].filter((v) => lamps.aKind.getX(v) === LAMP.beacon);
    const inShip = cap.flight.quaternion.clone().invert(), ray = new THREE.Raycaster();
    pointMounts(cap.plan).forEach((m, i) => {
      const part = cap.parts.find((p) => p.mount.offset.distanceToSquared(m.pos) < 1);
      const turret = buildShipMesh(part.plan, part.palette);
      turret.position.copy(part.flight.position).sub(cap.flight.position).applyQuaternion(inShip); // where it is drawn
      turret.quaternion.copy(inShip).multiply(part.flight.quaternion);
      turret.updateMatrixWorld(true);
      const lamp = new Vector3().fromBufferAttribute(lamps.position, at[i]);
      ray.set(lamp.clone().addScaledVector(m.up, 60), m.up.clone().negate()); // down onto it from well above
      const [top] = ray.intersectObject(turret, true);
      assert.ok(top.distance > 60, `${m.name}: its beacon is ${(60 - top.distance).toFixed(1)} inside it`);
      assert.ok(top.distance < 66, `${m.name}: its beacon floats ${(top.distance - 60).toFixed(1)} over it`);
    });
    view.dispose();
  }
});

test('the guns and beacons add no draw, and the lamps stay in their budget', () => {
  for (const plan of PLANS) for (const [quality, most] of [['high', 340], ['low', 160]]) {
    const group = buildCapitalMesh(plan, quality);
    let draws = 0;
    group.traverse((o) => { if (o.isMesh || o.isPoints) draws++; });
    assert.ok(draws <= 7, `${plan.name} at ${quality}: ${draws} draws`);
    assert.ok(group.getObjectByName('lamps').geometry.attributes.position.count <= most);
  }
});

test('a beaten ship\'s guns keep the pose they broke up in: its sections are drawn with their barrels still swung', () => {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1, arrived: true });
  sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { hull: 1, arrived: true });
  const root = new THREE.Group(), capitals = createCapitals(sim, root, effects), fight = createCapitalFight(sim, root, { room: () => false, explosion() {} }, capitals);
  for (let t = 0; t <= 20; t += 0.25) capitals.sync(1, 'low', t);
  const spec = MERIDIAN.solids.find((s) => s.part === 'barrels' && s.mount === 'main-fore');
  const middle = new Vector3(...spec.center);
  a.alive = false;
  capitals.sync(1, 'low', 21);
  sim.capitalWrecks.push({ id: 900, life: 40, flight: { position: new Vector3(), quaternion: new Quaternion() } });
  fight.handle({ type: 'capitalBreak', id: a.id, sections: [{ id: 900, colors: MERIDIAN.colors, solids: [{ ...spec, center: [0, 0, 0] }], mid: spec.center, position: middle, quaternion: new Quaternion() }] });
  const mesh = root.getObjectByName('section');
  const box = new THREE.Box3(), { index, attributes: { position } } = mesh.geometry; // its barrels alone: all of its piece of the hull is drawn with them
  for (const [from, to] of mesh.userData.gunCorners) for (let i = from; i < to; i++) box.expandByPoint(new Vector3().fromBufferAttribute(position, index ? index.getX(i) : i));
  const size = box.getSize(new Vector3());
  assert.ok(size.x > 2 * size.z, `swung abeam as it lay: ${size.x.toFixed(0)} across, ${size.z.toFixed(0)} along`);
});

/** A broadside under way between two capitals, drawn with the eye `off` from the muzzles: the shells' sizes, the effects asked. */
function volleyFrom(off) {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1, arrived: true });
  const b = sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { hull: 1, arrived: true });
  const asked = { pop: [], flame: [], smoke: [], billow: [] };
  const effects = { room: () => true, pop: (p, s) => asked.pop.push(s), flame: (p, c, s) => asked.flame.push(s), smoke: (p, s) => asked.smoke.push(s), explosion() {}, damageSmoke: (p, s) => asked.billow.push(s) };
  const root = new THREE.Group(), capitals = createCapitals(sim, root, effects), fight = createCapitalFight(sim, root, effects, capitals);
  for (let t = 0; t <= 20; t += 0.25) capitals.sync(1, 'low', t); // its guns on the rival
  const from = a.flight.position.clone(), to = b.flight.position.clone(), eye = from.clone().add(new Vector3(0, off, 0));
  const shell = { gun: 0, from, mid: from.clone().lerp(to, 0.5), to, at: 2, travel: 4, state: 'away' };
  a.volley = { foe: b, shells: [shell], t: 2, step: 0, fired: true };
  fight.sync(0, 'high', eye);
  fight.handle({ type: 'shellAway', id: a.id, shell, volley: a.volley });
  a.volley.t = 3;
  fight.sync(1, 'high', eye);
  const shells = root.getObjectByName('shells'), m = new THREE.Matrix4(), size = new Vector3();
  shells.getMatrixAt(0, m);
  m.decompose(new Vector3(), new Quaternion(), size);
  return { size, asked, shells };
}

test('a broadside reads from a kilometre off: its shells and muzzle smoke are drawn larger the farther the eye is', () => {
  const near = volleyFrom(100), far = volleyFrom(1200);
  assert.ok(far.size.x >= 2 * near.size.x, `${far.size.x.toFixed(1)} wide far off, ${near.size.x.toFixed(1)} near`);
  assert.ok(far.size.x <= 4 * near.size.x, 'and no more than a few times');
  for (const kind of ['pop', 'flame', 'smoke']) assert.ok(far.asked[kind][0] > 1.4 * near.asked[kind][0], `its ${kind} too`);
  assert.ok(far.asked.billow.length > 0 && near.asked.billow.length === 0, 'with a billow lingering off the muzzles, far off only');
  assert.ok(near.shells.geometry.attributes.color, 'a head and a tail, coloured by vertex');
});
