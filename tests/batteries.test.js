// The main batteries (see src/render/batteries.js): at rest fore and aft, swung slowly to a rival capital within their
// arcs, drooping in a fallen section, and the broadsides' shells leaving the barrels that fired. View only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Quaternion, Vector3 } from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, createCapitals } from '../src/render/capital.js';
import { createCapitalFight } from '../src/render/capitalfight.js';
import {
  DROOP, LEAD, RECOIL, SLACK, TRAVERSE, barrelCode, createBatteries, houseCode, mountUniforms, recoil,
} from '../src/render/batteries.js';
import { LANE_TIME, layBroadside } from '../src/sim/broadside.js';
import { bears, mainGuns } from '../src/sim/mainguns.js';
import { DT, arena, controls, run } from './simkit.js';

const DEG = Math.PI / 180;
const PLANS = [MERIDIAN, BASTION];

/** Effects that only note what they are asked for. */
function stubEffects() {
  const calls = {};
  return new Proxy({ calls, room: () => true }, {
    get(target, key) {
      if (key in target) return target[key];
      return (...args) => { (calls[key] ??= []).push(args.map((a) => a?.clone?.() ?? a)); return 0; };
    },
  });
}

/** Two armed capitals broadside to broadside, a Meridian and a Bastion, the Bastion to the Meridian's starboard. */
function battle() {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1, arrived: true });
  const b = sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { hull: 1, arrived: true });
  return { sim, a, b };
}

/** Step `guns` of a ship `seconds` on at the sim's step. */
const lay = (guns, sim, seconds) => { for (let t = 0; t < seconds; t += 0.1) guns.step(sim, 0.1); };

test('each main battery can fire abeam on a side, its barrels swinging there from rest without fouling the ship', () => {
  for (const plan of PLANS) {
    const guns = mainGuns(plan);
    assert.equal(guns.length, plan.mounts.filter((m) => m.kind === 'main').length);
    for (const g of guns) {
      assert.ok(g.min <= 0 && g.max >= 0, `${g.name} rests fore and aft`);
      assert.ok([90, -90].some((yaw) => bears(g, yaw * DEG)), `${g.name} bears abeam (${g.min / DEG} to ${g.max / DEG})`);
    }
  }
  const by = Object.fromEntries(mainGuns(BASTION).map((g) => [g.name, g]));
  assert.ok(bears(by['main-shoulder-starboard'], 90 * DEG) && !bears(by['main-shoulder-starboard'], -90 * DEG), 'the citadel is in its way to port');
});

test('the hull mesh says which battery and piece each of its vertices is, and is drawn at rest as built', () => {
  for (const plan of PLANS) {
    const mesh = buildCapitalMesh(plan, 'high'), hull = mesh.children.find((o) => o.name === 'hull');
    const code = hull.geometry.attributes.aGun.array, at = hull.geometry.attributes.position, p = new Vector3();
    const found = new Set(code);
    mainGuns(plan).forEach((g, i) => {
      assert.ok(found.has(houseCode(i)) && found.has(barrelCode(i)), `${g.name}: its gunhouse and barrels`);
      for (let v = 0; v < code.length; v++) {
        if (code[v] !== barrelCode(i)) continue;
        assert.ok(p.fromBufferAttribute(at, v).distanceTo(g.pivot) < g.length + 16, `${g.name}: a barrel vertex far from its pivot`);
      }
    });
    for (const pose of mesh.userData.uniforms.uGunPose.value) assert.equal(pose.length(), 0);
  }
});

test('with no rival capital they lie fore and aft', () => {
  const sim = arena();
  const cap = sim.warpCapital(new Vector3(0, 0, -900), new Quaternion(), 'meridian', { side: 'compact', arrived: true });
  const uniforms = mountUniforms(MERIDIAN), guns = createBatteries(cap, uniforms);
  lay(guns, sim, 20);
  for (const pose of uniforms.uGunPose.value) assert.equal(pose.length(), 0);
});

test('they swing to the rival no faster than they turn; those that cannot bear stay at rest', () => {
  const { sim, a, b } = battle();
  const ours = createBatteries(a, mountUniforms(MERIDIAN)), theirs = createBatteries(b, mountUniforms(BASTION));
  ours.step(sim, 1);
  for (const g of ours.guns) assert.ok(Math.abs(g.yaw) <= TRAVERSE + 1e-9 && Math.abs(g.yaw) > 0);
  lay(ours, sim, 20);
  lay(theirs, sim, 20);
  const names = mainGuns(MERIDIAN);
  ours.guns.forEach((g, i) => assert.ok(Math.abs(g.yaw - (names[i].right.x > 0 ? 90 : -90) * DEG) < 25 * DEG, `${names[i].name} is on the rival`));
  const shoulder = mainGuns(BASTION).findIndex((g) => g.name === 'main-shoulder-starboard'); // the foe is to the Bastion's port
  assert.equal(theirs.guns[shoulder].yaw, 0);
  const fires = layBroadside(b, a).shells.map((s) => s.gun), zs = fires.map((i) => mainGuns(BASTION)[i].pivot.z);
  assert.ok(!fires.includes(shoulder));
  assert.deepEqual(zs, [...zs].sort((x, y) => x - y), 'they fire bow to stern');
});

test('one jumping into a fight has its batteries swinging already, short of the rival', () => {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1 });
  sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { hull: 1 });
  const guns = createBatteries(a, mountUniforms(MERIDIAN));
  guns.step(sim, 0);
  for (const g of guns.guns) assert.ok(Math.abs(Math.abs(g.yaw) - (90 * DEG - LEAD)) < 25 * DEG && Math.abs(g.yaw) > 30 * DEG);
});

test('a battery in a fallen section droops and never fires; a beaten rival has the others laid on it till it is finished, then sends them home', () => {
  const { sim, a, b } = battle();
  const uniforms = mountUniforms(MERIDIAN), guns = createBatteries(a, uniforms);
  lay(guns, sim, 20);
  a.fallen.add(0);
  lay(guns, sim, 3);
  const mains = mainGuns(MERIDIAN);
  mains.forEach((m, i) => {
    if (m.pivot.z > -135) return;
    assert.ok(Math.abs(guns.guns[i].elev - DROOP) < 1e-9, `${m.name} droops`);
    assert.deepEqual(uniforms.uGunPose.value[i].toArray().slice(2), [SLACK, 1], `${m.name} slack and dark`);
  });
  const fires = () => layBroadside(a, b).shells.map((s) => mains[s.gun]);
  assert.ok(fires().length === 3 && fires().every((m) => m.pivot.z > -135), 'none of them fires');
  b.hullBar.hp = 0; // its core exposed: the last shells are theirs (see finisher.js)
  lay(guns, sim, 20);
  mains.forEach((m, i) => { if (m.pivot.z > -135) assert.ok(Math.abs(guns.guns[i].yaw) > 60 * DEG); });
  b.finishedBy = 'capital';
  lay(guns, sim, 20);
  mains.forEach((m, i) => { if (m.pivot.z > -135) assert.equal(guns.guns[i].yaw, 0); });
});

test('barrels run back fast and come home slowly', () => {
  assert.equal(recoil(0), 0);
  assert.equal(recoil(0.07), RECOIL);
  assert.ok(recoil(0.6) > 0 && recoil(0.6) < RECOIL);
  assert.equal(recoil(2), 0);
});

/** A Meridian and a Bastion to its starboard, both drawn, the Meridian about to lay a broadside, the Bastion's guns silent; `frame()` steps and draws. */
function drawn() {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1, arrived: true });
  const b = sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { side: 'hegemony', hull: 1, arrived: true });
  const root = new THREE.Group(), effects = stubEffects();
  const capitals = createCapitals(sim, root, effects), fight = createCapitalFight(sim, root, effects, capitals);
  a.guns.reload = b.guns.reload = 60;
  const frame = () => {
    const events = run(sim, DT, () => controls(sim));
    capitals.sync(1, 'low', sim.time);
    for (const ev of events) fight.handle(ev);
    fight.sync(DT, 'low');
    return events;
  };
  return { sim, a, b, root, effects, capitals, fight, frame, shells: root.children.find((o) => o.name === 'shells') };
}

test('a broadside leaves the barrels that bear, in turn, and each shell is drawn down its lane to its end', () => {
  const { a, effects, capitals, frame, shells } = drawn();
  for (let t = 0; t < 12; t += DT) frame(); // its batteries swung on
  a.guns.reload = LANE_TIME;
  frame();
  const volley = a.volley, mains = mainGuns(MERIDIAN);
  assert.ok(volley.shells.length >= 5);
  effects.calls.pop = [];
  const m = new THREE.Matrix4(), p = new Vector3(), nearest = volley.shells.map(() => Infinity), spare = new Vector3();
  let most = 0;
  while (a.volley === volley) {
    const fired = frame().filter((e) => e.type === 'shellAway');
    for (const { shell } of fired) {
      const [at] = effects.calls.pop.at(-1), { guns, mesh } = capitals.batteriesOf(a.id);
      assert.ok(at.distanceTo(guns.muzzle(shell.gun, spare).applyQuaternion(mesh.quaternion).add(mesh.position)) < RECOIL + 1, `a flash at ${mains[shell.gun].name}'s muzzle`);
      assert.ok(at.distanceTo(shell.from) < 10, 'where its lane starts');
    }
    most = Math.max(most, shells.count);
    for (let i = 0; i < shells.count; i++) {
      shells.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      volley.shells.forEach((s, k) => { nearest[k] = Math.min(nearest[k], p.distanceTo(s.to)); });
    }
  }
  assert.equal(effects.calls.pop.length, volley.shells.length, 'a flash for each');
  assert.ok(most > 1 && most <= volley.shells.length);
  for (const off of nearest) assert.ok(off < 11, `a shell drawn to within ${off.toFixed(0)} of its lane's end`);
  assert.equal(shells.count, 0, 'all landed');
});

test('a battery yet to swing on flashes at its lane\'s end, and its barrels do not run back', () => {
  const { a, effects, capitals, frame } = drawn();
  a.guns.reload = LANE_TIME;
  effects.calls.pop = [];
  let away = [];
  while (!away.length) away = frame().filter((e) => e.type === 'shellAway');
  const { guns } = capitals.batteriesOf(a.id), [{ shell }] = away;
  assert.ok(Math.abs(guns.guns[shell.gun].yaw) < 45 * DEG, 'still on its way round');
  assert.ok(effects.calls.pop[0][0].distanceTo(shell.from) < 1e-6);
  frame();
  assert.equal(guns.guns[shell.gun].back, 0);
});

test('barrels never jump: fired again, dying or repaired, they move from where they are', () => {
  const { sim, a } = battle();
  const uniforms = mountUniforms(MERIDIAN), guns = createBatteries(a, uniforms);
  lay(guns, sim, 20);
  let last = 0;
  const frames = (n) => {
    for (let k = 0; k < n; k++) {
      guns.step(sim, DT);
      const back = uniforms.uGunPose.value[0].z;
      assert.ok(Math.abs(back - last) < 2.5, `${last.toFixed(1)} to ${back.toFixed(1)}`);
      last = back;
    }
  };
  for (let n = 0; n < 4; n++) { guns.fire(0); frames(9); }
  a.fallen.add(0);
  frames(120);
  assert.equal(uniforms.uGunPose.value[0].z, SLACK);
  a.fallen.clear();
  frames(120);
  assert.equal(uniforms.uGunPose.value[0].z, 0);
});

test('every main battery rests level on its deck, and the shader that poses it is told which way', () => {
  for (const plan of PLANS) {
    const guns = mainGuns(plan), { uGunFwd } = mountUniforms(plan);
    guns.forEach((g, i) => {
      assert.ok(Math.abs(g.fwd.dot(g.up)) < 1e-9 && Math.abs(g.fwd.length() - 1) < 1e-9, g.name);
      assert.deepEqual(uGunFwd.value[i].toArray(), g.fwd.toArray(), g.name);
    });
  }
});
