// The orbiting debris (src/sim/debris.js): one InstancedMesh of rocks (the asteroids' shape, in the field's rock look)
// drawn where the sim's pieces are, each tumbling, and over each telling or flung piece an additive shell glowing in
// its host's type colour, a telling one brightening through its tell. Synced from the sim's pool each frame.
import * as THREE from 'three';
import { ROCK_LOOKS, rockGeometry } from './asteroids.js';
import { typeColor } from '../gen/palettes.js';

const SHAPE_SEED = 0xde5b; // the pieces' rock shape
const TUMBLE = 0.7;   // a piece tumbles this fast about its own axis (radians a second)
const SHELL = 1.2;    // a glowing piece's shell is this many times its radius…
const GLOW = 0.5;     // …and this bright at full glow (the bloom does the rest)
const PLAIN = new THREE.Color(0xffffff); // the glow of a host with no type colour

/** How much a piece glows (0–1): a flung one fully, a telling one rising through its tell, an orbiting one not. */
export function debrisGlow(piece) {
  if (piece.mode === 'flung') return 1;
  if (piece.mode !== 'tell') return 0;
  return Math.min(1, Math.max(0, 1 - piece.tell / piece.hold.spec.tell));
}

/** The debris under `scene`, `max` pieces (the sim pool's size) in `look` (one of ROCK_LOOKS). */
export function createDebrisView(scene, max, look = ROCK_LOOKS.rock) {
  const geometry = rockGeometry(SHAPE_SEED);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: look.roughness, metalness: look.metalness });
  const rocks = new THREE.InstancedMesh(geometry, material, max);
  const glowMaterial = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const glows = new THREE.InstancedMesh(geometry, glowMaterial, max);
  const tint = new THREE.Color(), hue = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), axis = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < max; i++) {
    rocks.setMatrixAt(i, hidden);
    glows.setMatrixAt(i, hidden);
    rocks.setColorAt(i, tint.setHex(look.tints[i % look.tints.length]));
    glows.setColorAt(i, tint.setRGB(0, 0, 0));
  }
  for (const mesh of [rocks, glows]) {
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  rocks.name = 'debris';
  glows.name = 'debrisGlow';

  return {
    rocks, glows,
    /** The pool's live pieces drawn where they are at `time` (seconds, for their tumble); the rest hidden. */
    sync(pool, time) {
      pool.pieces.forEach((p, i) => {
        if (!p.alive) {
          rocks.setMatrixAt(i, hidden);
          glows.setMatrixAt(i, hidden);
          return;
        }
        axis.set(Math.sin(i * 1.7), Math.cos(i * 2.3), Math.sin(i * 0.9 + 1)).normalize();
        q.setFromAxisAngle(axis, TUMBLE * time + i);
        m.compose(p.pos, q, s.setScalar(p.radius));
        rocks.setMatrixAt(i, m);
        const glow = debrisGlow(p);
        if (glow <= 0) {
          glows.setMatrixAt(i, hidden);
          return;
        }
        m.compose(p.pos, q, s.setScalar(p.radius * SHELL));
        glows.setMatrixAt(i, m);
        const color = typeColor(p.hold.host.role);
        glows.setColorAt(i, hue.copy(color ? tint.setHex(color.hex) : PLAIN).multiplyScalar(glow * GLOW));
      });
      for (const mesh of [rocks, glows]) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of [rocks, glows]) {
        scene.remove(mesh);
        mesh.dispose();
      }
      geometry.dispose();
      material.dispose();
      glowMaterial.dispose();
    },
  };
}
