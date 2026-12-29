// Behind the title once the story is won: the Starwake alone out in the dark, in your side's paint, its wake streaming off
// past the edge of the window. A still picture: drawn when it is made and when the window changes, and not between.
import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { buildShipMesh } from './ships.js';
import { POINTS, wakeBands } from './titlecourse.js';
import { createTrailView } from './trail.js';
import { TRAIL } from '../sim/trail.js';
import { titleLayout } from './titlelayout.js';

const DARK = Object.freeze({ colors: [0x1b2a6b, 0x9a5cff], density: 0.42 }), SKY = 4248; // the dark sky it is out in, its violet clouds
const FOV = 40, FAR = 100;               // the eye, and how far off the ship stands when it is one unit to a unit
const FLAME = 1.2;                       // its engines' light
const WAY = new THREE.Vector3(-0.66, -0.12, 0.74).normalize(), ROLL = 0.5; // coming toward you and to the left, banked to show its back
const WAKE = 0xaedcff, BRIGHT = 2.3;     // the wake's light, blue-white whatever your paint, and how much over its own
const AGED = 0.94;                       // the share of its life the far end has had: all but gone

const ORIGIN = new THREE.Vector3();

/**
 * The picture, of the ship `plan` in `palette`, drawn by `gfx`: `draw(words)` lays it for the window as it is, clear of the
 * words, which end `words.right` pixels across and `words.bottom` down, and draws it; `dispose()` frees it.
 */
export function createTitleScene({ plan, palette }, gfx) {
  const scene = new THREE.Scene(), backdrop = createBackdrop(DARK, SKY), forget = gfx.bake(backdrop.bake);
  const sun = new THREE.DirectionalLight(0xfff1e0, 3), rim = new THREE.DirectionalLight(0x79b8ff, 1.6);
  sun.position.set(-0.4, 0.8, 0.7);
  rim.position.set(1, 0.2, -0.6);
  const ship = buildShipMesh(plan, palette);
  ship.userData.setEngines(FLAME);
  ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), WAY, new THREE.Vector3(0, 1, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ROLL));
  scene.add(backdrop.object, sun, rim, new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.7), ship);
  // The game's own wake (trail.js), handed a course as a wake flown: its points, their ages from the ship back.
  const wake = createTrailView(scene, { strength: BRIGHT, points: POINTS });
  const trail = { count: POINTS, flowed: 0, points: POINTS + 1, last: POINTS, broken: true, stays: false, before: 0, blown: 0, at: null,
    born: Float64Array.from({ length: POINTS + 1 }, (_, i) => -TRAIL.life * AGED * (1 - i / (POINTS - 1))), cut: new Uint8Array(POINTS + 1) };
  return {
    draw(words) {
      const { camera } = gfx, width = globalThis.innerWidth, height = globalThis.innerHeight, up = Math.tan((FOV * Math.PI) / 360);
      camera.position.set(0, 0, 0);
      camera.quaternion.identity();
      camera.fov = FOV;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(); // (it hangs in the scene of the view before, which is not drawn now)
      const up2 = up * FAR, laid = titleLayout(width, height, words.right), size = (laid.wide / height) * up2; // (half of it across, at FAR)
      // (the ship stays its own size, so that the wake is the one you know: it stands as near as that takes)
      const far = (FAR * plan.radius) / size;
      ship.position.set((2 * laid.x / width - 1) * up * (width / height) * far, (1 - 2 * laid.y / height) * up * far, -far);
      ship.updateMatrixWorld(true);
      trail.at = wakeBands({ width, height, words, eye: up, ship: { position: ship.position, quaternion: ship.quaternion, radius: plan.radius }, way: WAY });
      trail.flowed++;
      wake.update({ trail, time: 0, player: { palette: { glow: WAKE } } }, null, 1, 'high', ORIGIN);
      gfx.scene = scene;
      gfx.render();
    },
    dispose() {
      wake.dispose();
      forget();
      backdrop.dispose();
      backdrop.object.geometry.dispose(); // (a view frees these with its scene: this scene is its own)
      backdrop.object.material.dispose();
      ship.userData.dispose?.();
    },
  };
}
