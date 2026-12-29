// Behind the title once the story is won: the Starwake alone out in the dark, in your side's paint, its wake streaming off
// past the edge of the window. A still picture: drawn when it is made and when the window changes, and not between.
import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { buildShipMesh } from './ships.js';
import { titleLayout } from './titlelayout.js';

const DARK = Object.freeze({ colors: [0x3a2090, 0x0c3a66], density: 0.9 }), SKY = 4248; // the dark sky it is out in
const FOV = 40, FAR = 100;               // the eye, and how far off the ship stands
const FLAME = 1.2;                       // its engines' light
const WAY = new THREE.Vector3(-0.66, -0.12, 0.74).normalize(), ROLL = 0.5; // coming toward you and to the left, banked to show its back
const STEPS = 48;                        // pieces to a strand of the wake
// The wake's strands: where each leaves the ship (in its radii: across, up, back), how wide it is there and at its far end, and how bright.
const STRANDS = Object.freeze([
  { from: [-0.3, 0, 0.8], thin: 0.035, broad: 0.08, light: 1.5 },
  { from: [0.3, 0, 0.8], thin: 0.035, broad: 0.08, light: 1.5 },
  { from: [0, 0, 0.85], thin: 0.14, broad: 0.4, light: 0.3 },
]);

const vertexShader = /* glsl */ `
attribute vec2 at;
varying vec2 vAt;
void main() {
  vAt = at;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragmentShader = /* glsl */ `
uniform float uLight;
varying vec2 vAt; // across the strand, -1 to 1, and how far along it
void main() {
  float across = max(0.0, 1.0 - vAt.x * vAt.x);
  float along = pow(max(0.0, 1.0 - vAt.y), 1.1) * smoothstep(0.0, 0.03, vAt.y);
  gl_FragColor = vec4(mix(vec3(0.32, 0.6, 1.0), vec3(0.85, 0.95, 1.0), across * along) * across * across * along * uLight, 1.0);
}`;

/** A strand along `curve`, turned to face the eye at the origin. */
function strand(curve, { thin, broad, light }, size) {
  const positions = [], at = [], index = [], p = new THREE.Vector3(), t = new THREE.Vector3(), side = new THREE.Vector3();
  for (let i = 0; i <= STEPS; i++) {
    const u = i / STEPS;
    curve.getPoint(u, p);
    curve.getTangent(u, t);
    side.crossVectors(t, p).normalize().multiplyScalar(size * (thin + (broad - thin) * u));
    for (const k of [-1, 1]) {
      positions.push(p.x + side.x * k, p.y + side.y * k, p.z + side.z * k);
      at.push(k, u);
    }
    if (i < STEPS) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)).setAttribute('at', new THREE.Float32BufferAttribute(at, 2));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uLight: { value: light } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * The picture, of the ship `plan` in `palette`, drawn by `gfx`: `draw(words)` lays it for the window as it is, clear of
 * words that end at `words` pixels across, and draws it; `dispose()` frees it.
 */
export function createTitleScene({ plan, palette }, gfx) {
  const scene = new THREE.Scene(), backdrop = createBackdrop(DARK, SKY), forget = gfx.bake(backdrop.bake);
  const sun = new THREE.DirectionalLight(0xfff1e0, 3), rim = new THREE.DirectionalLight(0x79b8ff, 1.6);
  sun.position.set(-0.4, 0.8, 0.7);
  rim.position.set(1, 0.2, -0.6);
  const ship = buildShipMesh(plan, palette);
  ship.userData.setEngines(FLAME);
  ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), WAY, new THREE.Vector3(0, 1, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ROLL));
  const wake = new THREE.Group();
  scene.add(backdrop.object, sun, rim, new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.7), ship, wake);
  const clear = () => {
    for (const mesh of wake.children) { mesh.geometry.dispose(); mesh.material.dispose(); }
    wake.clear();
  };

  return {
    draw(words) {
      const { camera } = gfx, width = globalThis.innerWidth, height = globalThis.innerHeight, up = Math.tan((FOV * Math.PI) / 360);
      camera.position.set(0, 0, 0);
      camera.quaternion.identity();
      camera.fov = FOV;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld(); // (it hangs in the scene of the view before, which is not drawn now)
      /** The point shown at pixel (`x`, `y`), `far` off. */
      const at = (x, y, far) => new THREE.Vector3((2 * x / width - 1) * up * (width / height) * far, (1 - 2 * y / height) * up * far, -far);
      const laid = titleLayout(width, height, words), size = (laid.wide / height) * up * FAR; // (half of it across, in the world)
      ship.position.copy(at(laid.x, laid.y, FAR));
      ship.scale.setScalar(size / plan.radius);
      ship.updateMatrixWorld(true);
      clear();
      const off = at(width * 1.12, laid.y - laid.wide * 0.55, FAR * 1.9);
      for (const s of STRANDS) {
        const from = ship.localToWorld(new THREE.Vector3(...s.from).multiplyScalar(plan.radius));
        const back = from.clone().addScaledVector(WAY, -size * 1.6);
        wake.add(strand(new THREE.CubicBezierCurve3(from, back, off.clone().add(new THREE.Vector3(-size * 2, -size, size * 2)), off), s, size));
      }
      gfx.scene = scene;
      gfx.render();
    },
    dispose() {
      clear();
      forget();
      backdrop.dispose();
      backdrop.object.geometry.dispose(); // (a view frees these with its scene: this scene is its own)
      backdrop.object.material.dispose();
      ship.userData.dispose?.();
    },
  };
}
