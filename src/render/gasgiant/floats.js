// What floats over the gas giant besides its works (gen/gasfloats.js), as you see it: every one of a kind in one draw, in the works' own
// material, hung where the sim has it; the flames of the flare towers; and the smoke of what has been shot down, from its fall
// until the cloud has closed over it.
import * as THREE from 'three';
import { FALL, FLOAT_KINDS, TOWER, fallAt, floatAt } from '../../gen/gasfloats.js';
import { UNIT, turnOf } from '../../gen/gasworks.js';
import { FLOATS } from '../../gen/shipkit/gasfloats.js';
import { flameAt, gasMaterial, puffAt, puffs, shapeOf } from './vapour.js';
import { worksMaterial } from './material.js';

const PLUME = 5;    // seconds the cloud smokes where one went in
const FALLING = 3;  // this many are seen to smoke at once; there are seldom two
const SCALE = new THREE.Vector3(UNIT, UNIT, UNIT);

/** Fire and black smoke round what falls, streaming up off it; and the billow it throws up as it goes in. */
const burning = () => puffs((add) => {
  for (let i = 0; i < 12; i++) puffAt(add, [((i * 7) % 5) * 0.4 - 0.8, 1.2 + ((i * 3) % 4) * 0.4, ((i * 5) % 7) * 0.35 - 1], i / 12, 0.75, 0.55);
  for (const x of [-0.5, 0.6]) flameAt(add, [x, 1.4, 0], 7, 0.9);
});
const billow = () => puffs((add) => { for (let i = 0; i < 9; i++) { const a = i * 2.4; puffAt(add, [Math.sin(a) * 1.6, 0.5, Math.cos(a) * 1.6], i / 9, 1.9, 0.3); } });

/** The floats `all` (the world's sim.afloat, each with its `f` of planFloats and `fell`) over the cloud's `level`, in `material` and `gas` (vapour.js): `{ object, update(time), dispose() }`. */
export function createFloats(all, level, material, gas) {
  const object = new THREE.Group(), pose = {}, at = new THREE.Vector3(), turn = new THREE.Quaternion(), m = new THREE.Matrix4();
  const kinds = Object.keys(FLOAT_KINDS).map((kind) => {
    const list = all.filter((o) => o.f.kind === kind);
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(shapeOf(kind, FLOATS[kind]), material, list.length);
    mesh.name = `floats: ${kind}`;
    mesh.frustumCulled = false; // they lie all round you
    object.add(mesh);
    return { list, mesh };
  }).filter(Boolean);
  const fires = all.filter((o) => o.f.kind === 'flaretower').map((o) => {
    const g = new THREE.Mesh(puffs((add) => flameAt(add, TOWER.flame, 11, 1.25)), gas);
    g.scale.setScalar(UNIT);
    object.add(g);
    return { o, g };
  });
  const smoke = burning(), wave = billow();
  const falls = Array.from({ length: FALLING }, () => {
    const it = { fire: new THREE.Mesh(smoke, gas), puff: new THREE.Mesh(wave, gas) };
    for (const g of [it.fire, it.puff]) { g.scale.setScalar(UNIT); g.visible = false; g.renderOrder = -1; object.add(g); }
    return it;
  });
  return {
    object,
    update(time) {
      for (const { list, mesh } of kinds) {
        for (let i = 0; i < list.length; i++) {
          const { f, fell } = list[i], gone = fell !== null && time - fell > list[i].sinks;
          if (fell === null) floatAt(f, time, pose); else fallAt(f, fell, time, pose);
          turnOf(pose, turn);
          mesh.setMatrixAt(i, gone ? m.makeScale(0, 0, 0) : m.compose(at.set(pose.x, level + pose.y, pose.z), turn, SCALE));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      for (const { o, g } of fires) {
        floatAt(o.f, time, pose);
        g.position.set(pose.x, level + pose.y, pose.z);
        g.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ');
      }
      for (const it of falls) it.fire.visible = it.puff.visible = false;
      let n = 0;
      for (let i = all.length - 1; i >= 0 && n < FALLING; i--) {
        const { f, fell } = all[i];
        if (fell === null || time - fell > all[i].sinks + PLUME) continue;
        const { fire, puff } = falls[n++], into = all[i].sinks - (FALL.under / FALL.most);
        fallAt(f, fell, time, pose);
        fire.visible = time - fell < into;
        fire.position.set(pose.x, level + pose.y, pose.z);
        puff.visible = time - fell > into - 0.2;
        puff.position.set(pose.x, level, pose.z);
        puff.scale.setScalar(UNIT * (1 - Math.max(0, (time - fell - into) / (PLUME + 2)) ** 2));
      }
    },
    dispose() {
      for (const { mesh } of kinds) mesh.dispose();
      for (const { g } of fires) g.geometry.dispose();
      smoke.dispose();
      wave.dispose();
    },
  };
}

/** The floats `all` by themselves over a cloud at `level`, in their own material (the encounters show's): see createFloats. */
export function floatsAlone(all, level) {
  const gas = gasMaterial(new THREE.Color(0.9, 0.84, 0.74), new THREE.Color(0.42, 0.33, 0.26));
  gas.uniforms.uDown.value.set(0, 1);
  const view = createFloats(all, level, worksMaterial().material, gas);
  return { ...view, update(time) { gas.uniforms.uTime.value = time; view.update(time); } };
}
