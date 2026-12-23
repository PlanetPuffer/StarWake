// The burners' flames and the ground they burn (see src/render/burners.js, src/render/grounddetail.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { TONGUES, burnerRoar, createBurnerFlames, tongueGeometry } from '../src/render/burners.js';
import { groundDetail } from '../src/render/grounddetail.js';
import { createTerrain, planSurface } from '../src/gen/terrain.js';
import { groundSim } from './groundkit.js';
import { DT, controls } from './simkit.js';

function withBurner() {
  const sim = groundSim({ seed: 1, sector: 4 });
  for (let t = 0; t < 60 && !sim.landing.fires.length; t += DT) sim.step(DT, controls(sim));
  return { sim, burner: sim.enemies.find((e) => e.role === 'burner') };
}

test('each nozzle of a standing burner throws its tongues, in one draw; none once it is down', () => {
  const { sim, burner } = withBurner();
  const root = new THREE.Group(), flames = createBurnerFlames(sim, root, 1);
  assert.equal(root.children.length, 1);
  flames.update(1);
  assert.equal(root.children[0].count, burner.plan.sears.length * TONGUES);
  assert.ok(burnerRoar(sim, burner.flight.position) > 0.99);
  assert.equal(burnerRoar(sim, burner.flight.position.clone().setY(9999)), 0);
  burner.alive = false;
  flames.update(2);
  assert.equal(root.children[0].visible, false);
  assert.equal(burnerRoar(sim, burner.flight.position), 0);
  flames.dispose();
});

test('a tongue fades to nothing at its tip, since it is added to what is behind it', () => {
  const { position, color } = tongueGeometry().attributes;
  for (let i = 0; i < position.count; i++) if (position.getZ(i) > 0.99) assert.ok(color.getX(i) < 1e-3);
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
