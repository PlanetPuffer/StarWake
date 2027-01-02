// Rough pictures of richer places (twenty: one file each), for the owner to choose by. Off in play: only
// `npm run shot -- richer` asks for one, through `starwake.draft(name)`; it covers the sector on screen with the draft.
import * as THREE from 'three';
import { makeNoise } from '../roguenoise.js';
import { createBelt } from './belt.js';
import { createBlackhole } from './blackhole.js';
import { createBloomworld } from './bloomworld.js';
import { createCanyon } from './canyon.js';
import { createCity } from './city.js';
import { createCloudsea } from './cloudsea.js';
import { createComet } from './comet.js';
import { createForest } from './forest.js';
import { createHarvest } from './harvest.js';
import { createIce } from './ice.js';
import { createLava } from './lava.js';
import { createMirror } from './mirror.js';
import { createMoon } from './moon.js';
import { createOcean } from './ocean.js';
import { createPillars } from './pillars.js';
import { createRing } from './ring.js';
import { createRocky } from './rocky.js';
import { createTwilight } from './twilight.js';
import { createTwins } from './twins.js';
import { createWrecks } from './wrecks.js';

const PLACES = { ring: createRing, canyon: createCanyon, moon: createMoon, ice: createIce, belt: createBelt, lava: createLava, city: createCity, bloomworld: createBloomworld, twilight: createTwilight, cloudsea: createCloudsea, mirror: createMirror, harvest: createHarvest, pillars: createPillars, ocean: createOcean, forest: createForest, wrecks: createWrecks, rocky: createRocky, blackhole: createBlackhole, comet: createComet, twins: createTwins };

/** Draws `name` in place of the world that `gfx` shows, your ship (at `ship`) left in it: `look(from, to, time, seat)` draws one frame, and answers its cost. */
export function showDraft(gfx, name, ship) {
  for (const _ of makeNoise());
  const { scene, camera, renderer } = gfx, place = PLACES[name](), root = scene.children.find((o) => o.isGroup), yours = [];
  const at = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (!yours.length && !o.isMesh && !o.isLight && o !== root && o.getWorldPosition(at).distanceTo(ship) < 3) { let meshes = 0; o.traverse((m) => { if (m.isMesh && m.visible) meshes++; }); if (meshes) yours.push(o); } });
  if (yours[0]) scene.attach(yours[0]);
  for (const o of [...scene.children.filter((o) => o !== camera && o !== root && o !== yours[0]), ...root.children]) {
    if (o.isLight) { if (o.isDirectionalLight) o.position.copy(place.sun).multiplyScalar(900).add(o.target.position); continue; }
    o.visible = false;
  }
  scene.fog = null;
  scene.add(place.object);
  place.bake(renderer);
  return {
    /** Milliseconds a frame for the whole picture, and with the draft's `part` (its place among the draft's children) left out. */
    cost(part, turns = 40) {
      const gl = renderer.getContext(), its = place.object.children.at(part), one = new Uint8Array(4);
      const run = (show) => { its.visible = show; const all = []; for (let k = 0; k < 5; k++) { const from = performance.now(); for (let i = 0; i < turns; i++) { place.update(40, camera, renderer); gfx.render(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); all.push((performance.now() - from) / turns); } its.visible = true; return Math.min(...all).toFixed(2); };
      run(true);
      return `ok ${run(true)} ms a frame, ${run(false)} without the draft's part ${part}`;
    },
    look(from, to, time, seat = true) {
      camera.position.fromArray(from);
      camera.up.set(0, 1, 0);
      camera.lookAt(...to);
      camera.fov = 70;
      camera.near = 1;
      camera.far = 60000;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      for (const o of yours) { o.visible = seat; o.position.set(0, -3.4, -15).applyQuaternion(camera.quaternion).add(camera.position); o.quaternion.copy(camera.quaternion); }
      place.update(time, camera, renderer);
      let calls = 0, triangles = 0;
      place.object.traverse((o) => { if (o.isMesh) { calls++; triangles += ((o.geometry.index ?? o.geometry.attributes.position).count / 3) * (o.isInstancedMesh ? o.count : o.userData.count ?? 1); } });
      gfx.render();
      return `ok ${calls} draws, ${Math.round(triangles)} triangles, ship of ${yours.length}`;
    },
  };
}
