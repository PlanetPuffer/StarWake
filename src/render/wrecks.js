// Wreck hulks: each piece of a dead capital ship is an eight-sided hull with
// tapered ends, ribbed every other collision sphere and dotted with boxy
// greebles. Every part stays inside the piece's collision spheres and the hull
// fills them, so what you see is what you hit. One merged mesh per hulk.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';

const SIDES = 8;
const HULL = 0.9; // hull radius, in sphere radii
const END = 0.4; // how far the full-width hull runs past the end spheres' centres
const NOSE = 0.85; // where the tapered end closes, past the end centres
const RIB = 0.95, RIB_WIDTH = 0.12;
const GREEBLE_BASE = 0.8, GREEBLE_TOP = 0.93, GREEBLE_HALF = 0.2; // keep the corners inside the sphere they sit on
const HULL_SHADE = new THREE.Color(0x5a6068), RIB_SHADE = new THREE.Color(0x3f444b), GREEBLE_SHADE = new THREE.Color(0x7a7f86);
const STRIPPED_SHADE = 0.55; // a stripped hulk's panels, this bright: scorched bare metal
const UP = new THREE.Vector3(0, 1, 0);

/** Paint every triangle of a non-indexed geometry `shade`, varied per panel by `rng`. */
function paint(geometry, shade, rng) {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i += 3) {
    c.copy(shade).multiplyScalar(rng.range(0.75, 1.1));
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry;
}

/**
 * The parts of one piece, built along +y around its midpoint, then turned onto its axis. `stripped` (a Reaver took its
 * plating, see the sim's stepStrips): its greebles are drawn but left off, so its panels' shades are the whole hulk's.
 */
function pieceParts(piece, rng, stripped) {
  const R = piece.radius, n = piece.centers.length;
  const half = piece.centers[0].reduce((s, v, i) => s + (piece.centers[n - 1][i] - v) ** 2, 0) ** 0.5 / 2;
  const ends = half + NOSE * R;
  const profile = [
    [0, -ends], [R * 0.45, -ends], [R * HULL, -(half + END * R)], [R * HULL, half + END * R], [R * 0.45, ends], [0, ends],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const parts = [paint(new THREE.LatheGeometry(profile, SIDES).toNonIndexed(), HULL_SHADE, rng)];
  const step = (2 * half) / Math.max(1, n - 1);
  for (let i = 0; i < n; i += 2) {
    const rib = new THREE.CylinderGeometry(R * RIB, R * RIB, R * RIB_WIDTH, SIDES).toNonIndexed();
    rib.translate(0, -half + i * step, 0);
    parts.push(paint(rib, RIB_SHADE, rng));
  }
  const m = new THREE.Matrix4(), x = new THREE.Vector3(), normal = new THREE.Vector3();
  for (let g = rng.int(3, 7); g > 0; g--) {
    const phi = (rng.int(0, SIDES - 1) + 0.5) * ((2 * Math.PI) / SIDES); // the middle of a hull face
    const at = rng.int(0, n - 1);
    const height = R * (GREEBLE_TOP - GREEBLE_BASE);
    const box = new THREE.BoxGeometry(R * rng.range(0.15, 2 * GREEBLE_HALF), height, R * rng.range(0.15, 2 * GREEBLE_HALF)).toNonIndexed();
    normal.set(Math.sin(phi), 0, Math.cos(phi));
    x.crossVectors(normal, UP);
    m.makeBasis(x, normal, UP).setPosition(normal.clone().multiplyScalar(R * GREEBLE_BASE + height / 2).add(new THREE.Vector3(0, -half + at * step, 0)));
    const greeble = paint(box.applyMatrix4(m), GREEBLE_SHADE, rng);
    if (stripped) greeble.dispose();
    else parts.push(greeble);
  }
  const first = new THREE.Vector3(...piece.centers[0]), last = new THREE.Vector3(...piece.centers[n - 1]);
  const place = new THREE.Matrix4().compose(
    first.add(last).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...piece.axis)),
    new THREE.Vector3(1, 1, 1),
  );
  for (const p of parts) p.applyMatrix4(place);
  return parts;
}

/**
 * One hulk's hull, ribs and greebles as a single non-indexed geometry with per-panel colours; `stripped`, bare: its
 * greebles torn off and every panel STRIPPED_SHADE as bright.
 */
export function hulkGeometry(wreck, { stripped = false } = {}) {
  const rng = createRng(wreck.seed);
  const parts = wreck.pieces.flatMap((piece) => pieceParts(piece, rng, stripped));
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  if (stripped) {
    const c = merged.attributes.color.array;
    for (let i = 0; i < c.length; i++) c[i] *= STRIPPED_SHADE;
  }
  return merged;
}

/**
 * The field's derelict hulks, one mesh each; `records` the sim's (its `derelictHulks`, in the same order): `update`
 * redraws one bare (see hulkGeometry) once its record is stripped.
 */
export function createWrecks(wrecks, records = []) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0.4 });
  for (const w of wrecks) group.add(new THREE.Mesh(hulkGeometry(w), material));
  const bare = wrecks.map(() => false);
  return {
    object: group,
    update() {
      records.forEach((r, i) => {
        if (!r.stripped || bare[i]) return;
        bare[i] = true;
        const mesh = group.children[i];
        mesh.geometry.dispose();
        mesh.geometry = hulkGeometry(wrecks[i], { stripped: true });
      });
    },
    dispose() {
      for (const mesh of group.children) mesh.geometry.dispose();
      material.dispose();
    },
  };
}
