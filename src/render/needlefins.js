// Needlefins: every live fin of every shoal as one InstancedMesh (at most MAX_SHOALS × SHOAL_SIZE), posed from the
// view's interpolated pose for each fin. A bunching shoal's fins glint together, the tell before its run.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { typeColor } from '../gen/palettes.js';
import { SHOAL_SIZE } from '../sim/ai.js';
import { MAX_SHOALS } from '../sim/world.js';

const SILVER = new THREE.Color(0xc8d0da);
const WHITE = new THREE.Color(1, 1, 1);
const GLINT = new THREE.Color(2.2, 2.2, 2.2); // a bunching fin's colour scale
const MAX_FINS = MAX_SHOALS * SHOAL_SIZE;

/** `g` made non-indexed and painted `color`. */
function painted(g, color) {
  const out = g.index ? g.toNonIndexed() : g;
  const colors = new Float32Array(out.attributes.position.count * 3);
  for (let i = 0; i < out.attributes.position.count; i++) color.toArray(colors, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.deleteAttribute('uv');
  return out;
}

/** One fin, nose along -z, inside the unit sphere: a silver body and three fins in its type colour. */
export function finGeometry() {
  const fin = new THREE.Color(typeColor('needlefin').hex);
  const parts = [
    painted(new THREE.ConeGeometry(0.22, 1, 6).rotateX(-Math.PI / 2), SILVER),
    painted(new THREE.BoxGeometry(0.03, 0.36, 0.42).translate(0, 0.2, 0.08), fin),
    painted(new THREE.BoxGeometry(0.36, 0.03, 0.3).rotateY(0.5).translate(0.22, 0, 0.18), fin),
    painted(new THREE.BoxGeometry(0.36, 0.03, 0.3).rotateY(-0.5).translate(-0.22, 0, 0.18), fin),
  ];
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  geo.computeVertexNormals();
  return geo;
}

/** The fins' mesh: `update(entries)` poses one instance per live fin among the view's ship entries. */
export function createFins() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.3, emissive: typeColor('needlefin').hex, emissiveIntensity: 0.15 });
  const mesh = new THREE.InstancedMesh(finGeometry(), material, MAX_FINS);
  mesh.count = 0;
  mesh.frustumCulled = false;
  for (let i = 0; i < MAX_FINS; i++) mesh.setColorAt(i, WHITE);
  const m = new THREE.Matrix4(), s = new THREE.Vector3();
  return {
    object: mesh,
    update(entries) {
      let i = 0;
      for (const { ship, mesh: pose } of entries) {
        if (ship.role !== 'needlefin' || !ship.alive || i >= MAX_FINS) continue;
        mesh.setMatrixAt(i, m.compose(pose.position, pose.quaternion, s.setScalar(ship.radius)));
        mesh.setColorAt(i, ship.ai.shoal?.mode === 'bunch' ? GLINT : WHITE);
        i++;
      }
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
