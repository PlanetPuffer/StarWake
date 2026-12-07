// The danger zones (src/sim/zones.js): each a glowing shell at its reach round its centre, synced from the sim each
// frame. The shell is lit by its edge (fresnel): amber where you look along it, its rim, deepening to red across its
// face, so its edge reads from outside and from within. It brightens as its carrier's well surges (a zone on a carrier
// with no well holds steady).
import * as THREE from 'three';
import { surgeShare } from '../sim/wells.js';

export const ZONE_RIM = new THREE.Color(1.0, 0.5, 0.1).multiplyScalar(0.8);  // amber, at the shell's edge…
export const ZONE_DEEP = new THREE.Color(0.9, 0.06, 0.03).multiplyScalar(0.6); // …red across its face
const SURGE_GLOW = 1.2; // a surge at its peak lights the shell this much brighter than at rest
const SEGMENTS = [48, 32];

/** How bright a zone's shell is drawn by its carrier's `well` (null: none): 1 at rest, brighter through a surge. */
export const zoneGlow = (well) => 1 + SURGE_GLOW * (well ? surgeShare(well) : 0);

const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - world.xyz);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;
const fragmentShader = /* glsl */ `
  uniform vec3 uRim;
  uniform vec3 uDeep;
  uniform float uGlow;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float edge = 1.0 - clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0); // 1 along the shell, 0 square on: inside or out
    float rim = pow(edge, 4.0);
    gl_FragColor = vec4(mix(uDeep, uRim, rim) * (0.012 + 0.9 * rim) * uGlow, 1.0);
  }
`;

/** The zones' shells under `scene`, up to `max` of them at once. */
export function createZoneView(scene, max = 4) {
  const geometry = new THREE.SphereGeometry(1, ...SEGMENTS);
  const shells = Array.from({ length: max }, () => {
    const material = new THREE.ShaderMaterial({
      uniforms: { uRim: { value: ZONE_RIM }, uDeep: { value: ZONE_DEEP }, uGlow: { value: 1 } },
      vertexShader, fragmentShader,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'zone';
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });

  return {
    shells,
    /** Each of `zones` (the sim's) drawn at its centre and reach, lit by its carrier's well; the rest hidden. */
    sync(zones) {
      shells.forEach((mesh, k) => {
        const zone = zones[k];
        mesh.visible = zone !== undefined;
        if (!zone) return;
        mesh.position.copy(zone.center);
        mesh.scale.setScalar(zone.radius);
        mesh.material.uniforms.uGlow.value = zoneGlow(zone.carrier?.well);
      });
    },
    dispose() {
      for (const mesh of shells) {
        scene.remove(mesh);
        mesh.material.dispose();
      }
      geometry.dispose();
    },
  };
}
