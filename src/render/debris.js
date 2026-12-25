// The Maelstrom's black orbs (the held pieces, src/sim/debris.js): one InstancedMesh of balls drawn where the sim's
// pieces are, nothing inside them and a thin pale rim; one glowing before it goes, and one flung, has a bright violet rim.
// Synced from the sim's pool each frame.
import * as THREE from 'three';
import { inBall } from '../sim/debris.js';

const RIM = new THREE.Color(0.42, 0.38, 0.62); // the pale rim of one at rest…
const LIT = new THREE.Color(1.5, 0.75, 2.6);   // …and of one glowing or flung

/** How much a piece glows (0–1): a flung one fully, a telling one rising through its tell, a circling one not. */
export function debrisGlow(piece) {
  if (piece.mode === 'flung') return 1;
  if (piece.mode !== 'tell') return 0;
  return Math.min(1, Math.max(0, 1 - piece.tell / piece.hold.spec.tell));
}

const VERTEX = `attribute float aGlow; varying vec3 vN, vV; varying float vGlow;
void main() { vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = -mv.xyz; vGlow = aGlow; gl_Position = projectionMatrix * mv; }`;
const FRAGMENT = `uniform vec3 uRim, uLit; varying vec3 vN, vV; varying float vGlow;
void main() {
  float off = 1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);
  vec3 rim = mix(uRim, uLit, vGlow);
  gl_FragColor = vec4(vec3(0.012, 0.008, 0.022) + rim * pow(off, 4.0 - 2.2 * vGlow), 1.0);
}`;

/** The pieces under `scene`, `max` of them (the sim pool's size). */
export function createDebrisView(scene, max) {
  const geometry = new THREE.SphereGeometry(1, 20, 14);
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aGlow', glow);
  const material = new THREE.ShaderMaterial({ uniforms: { uRim: { value: RIM }, uLit: { value: LIT } }, vertexShader: VERTEX, fragmentShader: FRAGMENT });
  const orbs = new THREE.InstancedMesh(geometry, material, max);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < max; i++) orbs.setMatrixAt(i, hidden);
  orbs.frustumCulled = false;
  orbs.name = 'debris';
  scene.add(orbs);

  return {
    orbs,
    /** The pool's live pieces drawn where they are; the rest, and those drawn into their host, hidden. */
    sync(pool) {
      pool.pieces.forEach((p, i) => {
        if (!p.alive || inBall(p)) {
          orbs.setMatrixAt(i, hidden);
          return;
        }
        orbs.setMatrixAt(i, m.compose(p.pos, q, s.setScalar(p.radius)));
        glow.array[i] = debrisGlow(p);
      });
      orbs.instanceMatrix.needsUpdate = true;
      glow.needsUpdate = true;
    },
    dispose() {
      scene.remove(orbs);
      orbs.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
