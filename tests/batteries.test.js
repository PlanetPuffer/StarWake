// The main batteries (see src/render/batteries.js): at rest fore and aft, swung slowly to a rival capital within their
// arcs, drooping in a fallen section, and the broadsides' shells leaving the barrels that fired. View only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Quaternion, Vector3 } from 'three';
import { BASTION, CAPITAL_PLANS, MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, createCapitals } from '../src/render/capital.js';
import { createCapitalFight } from '../src/render/capitalfight.js';
import {
  DROOP, LEAD, RECOIL, SLACK, TRAVERSE, barrelCode, createBatteries, houseCode, mountUniforms, recoil,
} from '../src/render/batteries.js';
import { LANE_TIME, layBroadside } from '../src/sim/broadside.js';
import { hullOf, shipHit } from '../src/sim/boss.js';
import { BROADSIDE_DAMAGE, BROADSIDE_EVERY } from '../src/sim/capitalfight.js';
import { barrelWay, bears, layOn, mainGuns } from '../src/sim/mainguns.js';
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
  assert.ok(fires().length === mains.filter((m) => m.pivot.z > -135).length && fires().every((m) => m.pivot.z > -135), 'none of them fires');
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
  nearest.forEach((off, k) => { // a frame's flight from it: a lane that leaves a raised barrel bends, and is faster at its end
    const s = volley.shells[k], step = (2 * s.to.distanceTo(s.mid) * DT) / s.travel;
    assert.ok(step < 14 && off < step + 1, `a shell drawn to within ${off.toFixed(0)} of its lane's end, a frame's flight being ${step.toFixed(0)}`);
  });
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

/** A Meridian and a Bastion side by side, the one of `design` (the Bastion) rolled so that its rival stands `up` degrees over its deck. */
function under(up, design = 'bastion') {
  const sim = arena();
  const rolled = (one, way) => (one === design ? new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), way * up * DEG) : new Quaternion());
  const a = sim.warpCapital(new Vector3(-450, 0, -900), rolled('meridian', -1), 'meridian', { side: 'compact', hull: 1, arrived: true });
  const b = sim.warpCapital(new Vector3(450, 0, -900), rolled('bastion', 1), 'bastion', { hull: 1, arrived: true });
  return { sim, a, b, own: design === 'bastion' ? b : a };
}

test('the guns of either ship rise after a rival overhead, to 75° and no higher', () => {
  for (const plan of PLANS) for (const up of [40, 60, 88]) {
    const { sim, own } = under(up, plan.design), mains = mainGuns(plan), guns = createBatteries(own, mountUniforms(plan));
    own.guns.reload = 60; // between shots
    lay(guns, sim, 20);
    const top = mains.map((m, i) => i).filter((i) => mains[i].up.y > 0.99 && guns.guns[i].yaw !== 0);
    assert.ok(top.length >= 3, `${plan.name}: ${top.length} on the rival ${up}° up`);
    for (const i of top) {
      assert.ok(guns.guns[i].elev > Math.min(up - 12, 70) * DEG, `${mains[i].name} lies ${(guns.guns[i].elev / DEG).toFixed(0)}° up at ${up}°`);
      assert.ok(guns.guns[i].elev <= 75 * DEG + 1e-9);
    }
  }
});

test("all six of the Meridian's bear on a rival abeam, overhead and under its keel, and no fewer than four on one ahead or astern", () => {
  const along = new Vector3(0, 0, -1), bearing = (way) => mainGuns(MERIDIAN).filter((g) => layOn(g, new Vector3(...way).multiplyScalar(900), along).clear).length;
  for (const way of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]]) assert.equal(bearing(way), 6, `${way}`);
  for (const way of [[0, 0, -1], [0, 0, 1]]) assert.ok(bearing(way) >= 4, `${way}: ${bearing(way)}`);
});

test('the barrels of either ship go from level to all the way up between two broadsides', () => {
  for (const plan of PLANS) {
    const { sim, own } = under(85, plan.design), guns = createBatteries(own, mountUniforms(plan));
    own.guns.reload = 60;
    guns.step(sim, 0);
    for (let t = 0; t < BROADSIDE_EVERY; t += 0.1) guns.step(sim, 0.1);
    assert.ok(guns.guns.some((g) => g.elev > 70 * DEG), plan.name);
  }
});

test('raised, no barrel of either ship\'s meets its ship anywhere in its arc, and its line of fire is read at its own lift', () => {
  const frame = { position: new Vector3(), quaternion: new Quaternion() }, way = new Vector3(), side = new Vector3(), from = new Vector3(), to = new Vector3();
  for (const plan of PLANS) for (const g of mainGuns(plan)) {
    const ship = { flight: frame, hull: hullOf({ solids: plan.solids.filter((s) => s.part !== 'barrels' && s.mount !== g.name) }) };
    const meets = (yaw, elev, out, end, pad) => [0, -g.aside, g.aside].some((aside) => {
      barrelWay(g, yaw, elev, way);
      barrelWay(g, yaw + Math.PI / 2, 0, side);
      from.copy(g.pivot).addScaledVector(side, aside).addScaledVector(way, out);
      return shipHit(ship, from, to.copy(from).addScaledVector(way, end - out), pad, 1) !== null;
    });
    for (let yaw = Math.ceil(g.min / DEG / 10) * 10; yaw * DEG <= g.max; yaw += 10) {
      for (const elev of g.lifts) {
        assert.ok(!meets(yaw * DEG, elev, 20, g.length + 3, 3), `${g.name} fouls the ship ${yaw}° round, ${(elev / DEG).toFixed(0)}° up`);
        assert.equal(bears(g, yaw * DEG, elev), !meets(yaw * DEG, elev, g.length, 500, 0), `${g.name} ${yaw}° round, ${(elev / DEG).toFixed(0)}° up`);
      }
    }
    assert.ok(Math.abs(g.lifts.at(-1) - 75 * DEG) < 1e-9);
  }
  const shoulder = mainGuns(BASTION).find((g) => g.name === 'main-shoulder-port');
  assert.ok(!bears(shoulder, 90 * DEG) && bears(shoulder, 90 * DEG, 60 * DEG), 'raised, it fires over the castle');
});

for (const plan of PLANS) test(`a broadside of the ${plan.name}'s at a rival overhead leaves the raised barrels as they are drawn, along lanes that rise with them`, () => {
  const { sim, a, b, own } = under(60, plan.design), root = new THREE.Group(), effects = stubEffects();
  const capitals = createCapitals(sim, root, effects), fight = createCapitalFight(sim, root, effects, capitals), mains = mainGuns(plan);
  a.guns.reload = b.guns.reload = 60;
  const frame = () => {
    const events = run(sim, DT, () => controls(sim));
    capitals.sync(1, 'low', sim.time);
    for (const ev of events) fight.handle(ev);
    fight.sync(DT, 'low');
    return events;
  };
  for (let t = 0; t < 12; t += DT) frame();
  own.guns.reload = LANE_TIME;
  frame();
  const { shells } = own.volley, up = new Vector3(0, 1, 0).applyQuaternion(own.flight.quaternion), way = new Vector3();
  const raised = shells.filter((s) => s.gun >= 0 && mains[s.gun].up.y > 0.99 && way.copy(s.mid).sub(s.from).normalize().dot(up) > Math.sin(40 * DEG));
  assert.ok(raised.length >= 3, `${raised.length} of ${shells.length} lanes rise past 40°`);
  assert.equal(shells.length, new Set(shells.map((s) => s.gun)).size, 'a shell a gun');
  if (plan === BASTION) assert.ok(!shells.some((s) => mains[s.gun]?.up.y < 0), 'its keel guns, their deck between them and it, leave it to the others');
  let away = 0;
  const at = new Vector3();
  while (own.volley) for (const { shell, type } of frame()) {
    if (type !== 'shellAway') continue;
    const { guns, mesh } = capitals.batteriesOf(own.id);
    assert.ok(guns.muzzle(shell.gun, at).applyQuaternion(mesh.quaternion).add(mesh.position).distanceTo(shell.from) < 10, `${mains[shell.gun].name}: ${at.distanceTo(shell.from).toFixed(1)} from its lane`);
    away++;
  }
  assert.equal(away, shells.length);
  assert.ok(Math.abs(shells.reduce((sum, x) => sum + x.damage, 0) - BROADSIDE_DAMAGE) < 1e-6, 'the same damage as level');
  assert.ok(own.guns.reload <= BROADSIDE_EVERY && own.guns.reload > BROADSIDE_EVERY - 4, `and the same time to the next: ${own.guns.reload.toFixed(1)} s left`);
});

test("every value a capital's shaders ask for is given to them: one left out reads as nothing, and its barrels never rise", () => {
  for (const plan of Object.values(CAPITAL_PLANS)) for (const quality of ['low', 'high']) {
    let looked = 0;
    buildCapitalMesh(plan, quality).traverse((o) => {
      for (const material of [o.material ?? []].flat()) {
        const lib = { MeshStandardMaterial: 'standard', MeshBasicMaterial: 'basic', MeshLambertMaterial: 'lambert' }[material.type];
        if (!lib || !Object.hasOwn(material, 'onBeforeCompile')) continue;
        const { uniforms, vertexShader, fragmentShader } = THREE.ShaderLib[lib];
        const shader = { uniforms: { ...uniforms }, vertexShader, fragmentShader };
        material.onBeforeCompile(shader);
        const asked = [...`${shader.vertexShader}\n${shader.fragmentShader}`.matchAll(/^\s*uniform ([^;]+);/gm)]
          .flatMap(([, u]) => u.replace(/\[[^\]]*\]/g, '').split(/[\s,]+/)).filter((n) => /^u[A-Z]/.test(n));
        assert.deepEqual(asked.filter((n) => shader.uniforms[n]?.value === undefined), [], `${plan.design} ${quality} ${o.name}`);
        if (asked.includes('uGunPose')) looked++;
      }
    });
    assert.ok(looked, `${plan.design} ${quality}: its hull is among them`);
  }
});
