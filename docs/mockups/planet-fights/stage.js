// The planet fights' stage: the game's own sim, terrain, sky, light, bloom and chase camera on a real surface, with the
// mockup's models stood in it. `window.stage.shot(o)` draws one picture; pictures.mjs lays them out.
import * as THREE from 'three';
import { createSim } from '../../../src/sim/world.js';
import { createRenderer } from '../../../src/render/renderer.js';
import { createView } from '../../../src/render/view.js';
import { wayfarer } from './yours.js';

const canvas = document.querySelector('canvas');
export const gfx = createRenderer(canvas, { quality: 'high' });
gfx.resize();
addEventListener('resize', () => gfx.resize());
const V = (a) => new THREE.Vector3(...a);

let open = null;
/** The surface of `biome` for `seed`, in the run's sector `sector` (its sites and guns) or bare (none), its sky and all. */
export function surface({ biome, seed = 7, sector = null, edit = null }) {
  const key = JSON.stringify([biome, seed, sector, edit?.name ?? null]);
  if (open?.key === key) return open;
  open?.view.dispose();
  const sim = createSim({ seed, environment: 'belt', surface: { biome }, sector: sector ? { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0 } : null });
  sim.invincible = true;
  const view = createView(sim, gfx);
  open = { key, sim, view, terrain: sim.terrain, extra: new THREE.Group(), time: 0 };
  open.yours = wayfarer();
  view.scene.add(open.extra, open.yours);
  view.poseOf(sim.player).traverse((o) => o.layers.set(5)); // today's ship, out of the camera's sight
  edit?.(open);
  return open;
}

/** Your ship stood at `at` ([x, z, height over the ground] or a Vector3), looking at `look`, rolled by `roll`. */
export function flyTo(s, at, look, { roll = 0, speed = 0.8, boost = false } = {}) {
  const f = s.sim.player.flight, p = at.isVector3 ? at : new THREE.Vector3(at[0], s.terrain.surfaceAt(at[0], at[1]) + at[2], at[1]);
  f.position.copy(p);
  const m = new THREE.Matrix4().lookAt(p, look, new THREE.Vector3(0, 1, 0));
  f.quaternion.setFromRotationMatrix(m);
  const aim = f.quaternion.clone();
  f.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
  f.velocity.set(0, 0, -1).applyQuaternion(f.quaternion).multiplyScalar(80 * speed);
  f.throttle = speed;
  f.boosting = boost;
  s.yours.position.copy(p);
  s.yours.quaternion.copy(f.quaternion);
  s.yours.userData.pose(boost ? 5.6 : 2.1, { boost: boost ? 1 : 0 });
  return aim;
}

/** A frame drawn with the camera where the chase put it, or at `camera` ({ eye, aim, fov }). */
export function drawFrame(s, aim, { dt = 0.0001, camera = null, settle = 0 } = {}) {
  s.view.beforeStep();
  const cam = gfx.camera;
  if (camera) {
    s.view.frame(dt, 1, aim);
    cam.position.copy(camera.eye);
    cam.up.set(0, 1, 0);
    cam.fov = camera.fov ?? 70;
    cam.updateProjectionMatrix();
    cam.lookAt(camera.aim);
    for (let i = 0; i <= settle; i++) s.view.redraw();
  } else {
    for (let i = 0; i < settle; i++) s.view.frame(0.05, 1, aim); // the chase camera eases round to it
    s.view.frame(dt, 1, aim);
  }
}
export { THREE, V };
