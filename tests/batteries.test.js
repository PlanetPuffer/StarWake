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
  DROOP, LEAD, RECOIL, SLACK, TRAVERSE, barrelCode, bears, createBatteries, houseCode, mainGuns, mountUniforms, recoil,
} from '../src/render/batteries.js';
import { VOLLEY_STAGGER } from '../src/sim/capitalfight.js';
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
    const code = hull.geometry.attributes.aMain.array, at = hull.geometry.attributes.position, p = new Vector3();
    const found = new Set(code);
    mainGuns(plan).forEach((g, i) => {
      assert.ok(found.has(houseCode(i)) && found.has(barrelCode(i)), `${g.name}: its gunhouse and barrels`);
      for (let v = 0; v < code.length; v++) {
        if (code[v] !== barrelCode(i)) continue;
        assert.ok(p.fromBufferAttribute(at, v).distanceTo(g.pivot) < g.length + 16, `${g.name}: a barrel vertex far from its pivot`);
      }
    });
    for (const pose of mesh.userData.uniforms.uMainPose.value) assert.equal(pose.length(), 0);
  }
});

test('with no rival capital they lie fore and aft', () => {
  const sim = arena();
  const cap = sim.warpCapital(new Vector3(0, 0, -900), new Quaternion(), 'meridian', { side: 'compact', arrived: true });
  const uniforms = mountUniforms(MERIDIAN), guns = createBatteries(cap, uniforms);
  lay(guns, sim, 20);
  for (const pose of uniforms.uMainPose.value) assert.equal(pose.length(), 0);
  assert.equal(guns.bearing().length, 0);
});

test('they swing to the rival no faster than they turn; those that cannot bear stay at rest', () => {
  const { sim, a, b } = battle();
  const ours = createBatteries(a, mountUniforms(MERIDIAN)), theirs = createBatteries(b, mountUniforms(BASTION));
  ours.step(sim, 1);
  for (const g of ours.guns) assert.ok(Math.abs(g.yaw) <= TRAVERSE + 1e-9 && Math.abs(g.yaw) > 0);
  lay(ours, sim, 20);
  lay(theirs, sim, 20);
  assert.equal(ours.bearing().length, 6);
  const names = mainGuns(MERIDIAN);
  ours.guns.forEach((g, i) => assert.ok(Math.abs(g.yaw - (names[i].right.x > 0 ? 90 : -90) * DEG) < 25 * DEG, `${names[i].name} is on the rival`));
  const shoulder = mainGuns(BASTION).findIndex((g) => g.name === 'main-shoulder-starboard'); // the foe is to the Bastion's port
  assert.equal(theirs.guns[shoulder].yaw, 0);
  assert.ok(!theirs.bearing().includes(shoulder));
  const zs = theirs.bearing().map((i) => mainGuns(BASTION)[i].pivot.z);
  assert.deepEqual(zs, [...zs].sort((x, y) => x - y), 'bow to stern');
});

test('one jumping into a fight has its batteries swinging already, short of the rival', () => {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1 });
  sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { hull: 1 });
  const guns = createBatteries(a, mountUniforms(MERIDIAN));
  guns.step(sim, 0);
  for (const g of guns.guns) assert.ok(Math.abs(Math.abs(g.yaw) - (90 * DEG - LEAD)) < 25 * DEG && Math.abs(g.yaw) > 30 * DEG);
});

test('a battery in a fallen section droops and never fires; a beaten rival sends the others home', () => {
  const { sim, a, b } = battle();
  const uniforms = mountUniforms(MERIDIAN), guns = createBatteries(a, uniforms);
  lay(guns, sim, 20);
  a.fallen.add(0);
  lay(guns, sim, 3);
  const mains = mainGuns(MERIDIAN);
  mains.forEach((m, i) => {
    if (m.pivot.z > -135) return;
    assert.ok(Math.abs(guns.guns[i].elev - DROOP) < 1e-9, `${m.name} droops`);
    assert.ok(!guns.bearing().includes(i), `${m.name} never fires`);
    assert.deepEqual(uniforms.uMainPose.value[i].toArray().slice(2), [SLACK, 1], `${m.name} slack and dark`);
  });
  assert.equal(guns.bearing().length, 3);
  b.hullBar.hp = 0;
  lay(guns, sim, 20);
  mains.forEach((m, i) => { if (m.pivot.z > -135) assert.equal(guns.guns[i].yaw, 0); });
});

test('barrels run back fast and come home slowly', () => {
  assert.equal(recoil(0), 0);
  assert.equal(recoil(0.07), RECOIL);
  assert.ok(recoil(0.6) > 0 && recoil(0.6) < RECOIL);
  assert.equal(recoil(2), 0);
});

test('a broadside leaves the barrels that bear, in turn, landing when and where the sim lands it', () => {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-450, 0, -900), new Quaternion(), 'meridian', { side: 'compact', hull: 1, arrived: true });
  sim.warpCapital(new Vector3(450, 0, -900), new Quaternion(), 'bastion', { side: 'compact', hull: 1, arrived: true }); // no foe yet
  const root = new THREE.Group(), effects = stubEffects();
  const capitals = createCapitals(sim, root, effects), fight = createCapitalFight(sim, root, effects, capitals);
  sim.capitals[1].side = 'hegemony';
  const frame = () => {
    const events = run(sim, DT, () => controls(sim));
    capitals.sync(1, 'low', sim.time);
    for (const ev of events) if (ev.type !== 'broadside') fight.handle(ev);
    fight.sync(DT, 'low');
    return events;
  };
  a.guns.reload = 9;
  sim.capitals[1].guns.reload = 60;
  for (let t = 0; t < 9 - DT; t += DT) frame();
  let ev = null;
  for (let k = 0; k < 120 && !ev; k++) ev = frame().find((e) => e.type === 'broadside' && e.id === a.id) ?? null;
  assert.ok(ev, 'it fires');
  const bearing = capitals.batteriesOf(a.id).guns.bearing().length;
  assert.equal(bearing, 6);
  effects.calls.pop = [];
  const sims = JSON.stringify(ev.shots);
  fight.handle(ev);
  const shells = root.children.find((o) => o.name === 'shells');
  let most = 0, t = 0;
  const landed = [];
  for (; t < 4; t += DT) {
    frame();
    most = Math.max(most, shells.count);
    landed.push(shells.count);
  }
  assert.ok(most > ev.shots.length, `every bearing battery's shell (${most} at once)`);
  assert.equal(effects.calls.pop.length, bearing, 'a flash for each battery');
  const mesh = capitals.batteriesOf(a.id).mesh;
  effects.calls.pop.forEach(([at], k) => {
    assert.ok(ev.shots.every((s) => at.distanceTo(s.from) > 5), 'not from the flank');
    const local = at.clone().sub(mesh.position).applyQuaternion(mesh.quaternion.clone().invert());
    const near = mainGuns(MERIDIAN).map((g) => Math.abs(local.distanceTo(g.pivot) - g.length));
    assert.ok(Math.min(...near) < 8, `flash ${k} at a muzzle`);
  });
  const last = Math.max(...ev.shots.map((s) => s.delay + s.travel)) + bearing * VOLLEY_STAGGER;
  assert.equal(shells.count, 0, `all landed by ${last.toFixed(1)} s`);
  assert.equal(JSON.stringify(ev.shots), sims, "the sim's shots are its own still");
});
