// Needlefins: every live fin of every shoal as one InstancedMesh (at most MAX_SHOALS × SHOAL_SIZE), posed from the
// view's interpolated pose for each fin. A bunching shoal's fins glint together, the tell before its run.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { typeColor } from '../gen/palettes.js';
import { planShip } from '../gen/shipplan.js';
import { SHOAL_SIZE } from '../sim/ai.js';
import { MAX_SHOALS } from '../sim/world.js';
import { partGeometries } from './partgeometry.js';

const SILVER = new THREE.Color(0xc8d0da);
const EYE = new THREE.Color(1.6, 1.3, 0.6);
const WHITE = new THREE.Color(1, 1, 1);
const GLINT = new THREE.Color(2.2, 2.2, 2.2); // a bunching fin's colour scale
const MAX_FINS = MAX_SHOALS * SHOAL_SIZE;

/** `g` painted `color` (it keeps only position and normal, as `partGeometries` leaves them). */
function painted(g, color) {
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < g.attributes.position.count; i++) color.toArray(colors, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute('uv');
  return g;
}

/**
 * One fin at radius 1, nose along -z: the needlefin's plan (the model the Encounters tab shows), its body silver,
 * its fins in its type colour and its eye lit, so a fin scaled by its radius fills its collision sphere as a ship does.
 */
export function finGeometry() {
  const colors = { body: SILVER, accent: new THREE.Color(typeColor('needlefin').hex), glow: EYE };
  const parts = planShip(createRng(0), 'needlefin', 1).parts.flatMap((p) => partGeometries(p).map((g) => painted(g, colors[p.material] ?? SILVER)));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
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
