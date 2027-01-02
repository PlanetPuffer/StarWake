// The burners' flames and the ground they burn (see src/render/burners.js, src/render/grounddetail.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { JET, burnerRoar, burnerYaw, createBurnerFlames } from '../src/render/burners.js';
import { groundDetail } from '../src/render/grounddetail.js';
import { createRng } from '../src/core/rng.js';
import { GROUND } from '../src/gen/shipkit/ground.js';
import { planShip } from '../src/gen/shipplan.js';
import { createTerrain, planSurface } from '../src/gen/terrain.js';
import { groundSim } from './groundkit.js';
import { DT, controls } from './simkit.js';

function withBurner() {
  const sim = groundSim({ seed: 1, sector: 4 });
  for (let t = 0; t < 60 && !sim.landing.fires.length; t += DT) sim.step(DT, controls(sim));
  return { sim, burner: sim.enemies.find((e) => e.role === 'burner') };
}

test('a standing burner throws a jet from each mouth of its head, in one draw; none once it is down', () => {
  const { sim, burner } = withBurner();
  const root = new THREE.Group(), flames = createBurnerFlames(sim, root, 1);
  assert.equal(root.children.length, 1);
  flames.update(1);
  assert.equal(root.children[0].count, GROUND[burner.plan.design].flame.mouths.length);
  assert.ok(burnerRoar(sim, burner.flight.position) > 0.99);
  assert.equal(burnerRoar(sim, burner.flight.position.clone().setY(9999)), 0);
  burner.alive = false;
  flames.update(2);
  assert.equal(root.children[0].visible, false);
  assert.equal(burnerRoar(sim, burner.flight.position), 0);
  flames.dispose();
});

/** A burner of `side`'s alone on level ground with what else stands there. */
const alone = (side, ...others) => {
  const plan = planShip(createRng(3), 'burner', null, null, 1, side);
  const burner = { id: 1, role: 'burner', alive: true, plan, flight: { position: new THREE.Vector3(0, plan.foot, 0), quaternion: new THREE.Quaternion() } };
  return { burner, sim: { enemies: [burner, ...others] } };
};
const nestAt = (x, z) => ({ nest: true, alive: true, plan: { radius: 5 }, flight: { position: new THREE.Vector3(x, 0, z) } });

test('its head turns smoothly to the nearest living nest, then to the next, and its fire goes that way, down to the ground', () => {
  for (const side of ['hegemony', 'compact']) {
    const near = nestAt(60, 10), next = nestAt(-90, 40), { burner, sim } = alone(side, next, near), root = new THREE.Group();
    const shown = createBurnerFlames(sim, root, 1), m = new THREE.Matrix4();
    let time = 0;
    const turnTo = (nest) => {
      for (let i = 0; i < 60 * 9; i++) {
        const was = burnerYaw(burner);
        shown.update(time += 1 / 60);
        assert.ok(Math.abs(burnerYaw(burner) - was) < 0.02, `${side}: its head jumps`);
      }
      const ahead = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), burnerYaw(burner)), to = nest.flight.position.clone().setY(0).normalize();
      assert.ok(ahead.dot(to) > 0.995, `${side}: its head is off its nest`);
      root.children[0].getMatrixAt(0, m);
      const mouth = new THREE.Vector3().applyMatrix4(m), tip = new THREE.Vector3(0, 0, 1).applyMatrix4(m);
      assert.ok(mouth.y > 0.5 && tip.y < 0, `${side}: from ${mouth.y} to ${tip.y}`);
      assert.ok(tip.sub(mouth).setY(0).normalize().dot(to) > 0.995, `${side}: its fire is not as its head`);
    };
    turnTo(near);
    near.alive = false;
    turnTo(next);
    next.alive = false;
    const at = burnerYaw(burner);
    for (let i = 0; i < 120; i++) shown.update(time += 1 / 60);
    assert.notEqual(burnerYaw(burner), at, `${side}: it stands still with no nest left`);
    shown.dispose();
  }
});

test('a jet is as wide as its mouth where it leaves, a few times that at its end, and lies as the ground under it does', () => {
  for (const side of ['hegemony', 'compact']) {
    const { burner, sim } = alone(side), root = new THREE.Group(), m = new THREE.Matrix4(), size = new THREE.Vector3();
    const slope = (x, z) => -3 - 0.1 * z + 0.002 * z * z;
    sim.terrain = { surfaceAt: slope };
    const flames = createBurnerFlames(sim, root, 1), jets = root.children[0];
    flames.update(1);
    jets.getMatrixAt(0, m);
    size.setFromMatrixScale(m);
    const { flame, reach } = GROUND[burner.plan.design];
    assert.ok(Math.abs(size.x * 2 - flame.wide * burner.plan.radius / reach) < 1e-6, side);
    const end = 1 + JET.spread * size.z / size.x; // how many times its mouth it is wide at its end
    assert.ok(end > 2 && end < 5.5, `${side}: ${end} times its mouth`);
    const [near, by, bend] = jets.geometry.attributes.aFloor.array, mouth = new THREE.Vector3().setFromMatrixPosition(m), at = new THREE.Vector3();
    for (const s of [0, 0.25, 0.5, 0.8, 1]) {
      at.set(0, 0, s).applyMatrix4(m);
      assert.ok(Math.abs(mouth.y + near + (by + bend * s) * s - slope(at.x, at.z)) < 1e-3, `${side}: at ${s}`);
    }
    flames.dispose();
  }
});

test('the fire moves on with the time, and stands still with it', () => {
  const { sim } = alone('compact'), root = new THREE.Group(), flames = createBurnerFlames(sim, root, 1), { uBeat, uTime } = root.children[0].material.uniforms;
  flames.update(100);
  const was = uBeat.value.clone();
  flames.update(100);
  assert.ok(uBeat.value.equals(was));
  flames.update(100 + JET.lasts / JET.puffs);
  assert.ok(Math.abs(uBeat.value.x + uBeat.value.y - was.x - was.y - 1) < 1e-6); // a puff more
  assert.ok(uTime.value > 100);
  flames.dispose();
});

test('only ground that can burn has the fires in its shader, on a program of its own', () => {
  const terrain = createTerrain(planSurface(5, 'alien'));
  const fires = [{ x: 10, z: -20, r: 60, heat: 1 }];
  const plain = groundDetail(new THREE.MeshLambertMaterial(), terrain), burnt = groundDetail(new THREE.MeshLambertMaterial(), terrain, null, fires);
  assert.notEqual(plain.material.customProgramCacheKey(), burnt.material.customProgramCacheKey());
  const compile = ({ material }) => {
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    material.onBeforeCompile(shader);
    return shader;
  };
  assert.ok(!compile(plain).fragmentShader.includes('uScorch'));
  const shader = compile(burnt);
  assert.ok(shader.fragmentShader.includes('= scorched('));
  burnt.burn();
  assert.deepEqual(shader.uniforms.uScorch.value[0].toArray(), [10, -20, 60, 1]);
  assert.equal(shader.uniforms.uScorch.value[1].z, 0);
});

test('the flame carrier\'s nozzles point the way its fire goes, and it is under 6,000 triangles', async () => {
  const { createKit } = await import('../src/gen/shipkit/kit.js');
  const { BURNERS } = await import('../src/gen/shipkit/burners.js');
  const { flame, draw } = BURNERS['compact burner'], k = createKit({ fine: true }); draw(k);
  assert.ok(k.finish().attributes.position.count / 3 < 6000);
  const [, y, z] = flame.mouths[0];
  assert.ok(Math.abs(Math.atan2(6.35 - y, -2.5 - z) - flame.dips) < 1e-6);
});
