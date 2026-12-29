// The dead warships of a wreck field (their drawing: gen/shipkit/deadwarships.js): each hulk one mesh in the kit ships' own material, whole from
// near and a plain drawing of the same ship from afar. Every part stays inside the hulk's collision spheres and nearly fills them, so what you
// see is what you hit.
import * as THREE from 'three';
import { hulkSide } from '../gen/hulks.js';
import { PAINTS, R, drawDeadWarship } from '../gen/shipkit/deadwarships.js';
import { createKit } from '../gen/shipkit/kit.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { shipMaterial } from './kitship.js';

const NEAR = 8, SLACK = 1.12; // a hulk is drawn whole within this many of its radii of its nearest part, and stays so until this much farther
const FILL = 0.2; // the share of its paint it gives off, so its shaded side is a ship and not a hole in the sky

/** A dead warship's paints, by which navy's it was. */
export const hulkPaints = (side) => Object.fromEntries(Object.entries(PAINTS[side]).map(([name, hex]) => [name, new THREE.Color(hex)]));

/** The geometry of hulk `wreck`, made in steps, in its own units (standHulk places it): `stripped`, as a Reaver leaves it; `fine` false, the plain one. */
export function* hulkSteps(wreck, { stripped = false, fine = true } = {}) {
  const k = createKit({ fine });
  yield* drawDeadWarship(k, wreck, hulkSide(wreck.seed), stripped);
  const g = yield* k.finishSteps({ shade: false, flat: true });
  yield* shadeWounds(g, wreck);
  return g;
}
const SLICE = 6000; // the corners shaded between two yields
const _b = new THREE.Vector3(), _p = new THREE.Vector3(), _l = new THREE.Line3();
/** Its corners' shade, by how deep in the hull each is: so a wound is dark at its bottom. */
function* shadeWounds({ attributes: { position, lit } }, { pieces }) {
  const { centers, radius } = pieces[0], home = new THREE.Vector3(...centers[0]).add(_b.fromArray(centers.at(-1))).multiplyScalar(0.5);
  const axes = pieces.map((p) => [p.centers[0], p.centers.at(-1)].map((c) => new THREE.Vector3(...c).sub(home).multiplyScalar(R / radius)));
  for (let i = 0; i < position.count; i++) {
    if (i && i % SLICE === 0) yield;
    _p.fromBufferAttribute(position, i);
    let r = Infinity;
    for (const [a, b] of axes) r = Math.min(r, _l.set(a, b).closestPointToPoint(_p, true, _b).distanceTo(_p));
    lit.array[i] = THREE.MathUtils.clamp((r / R - 0.52) / 0.28, 0.45, 1);
  }
}
const inOneGo = (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value; } };
export const hulkGeometry = (wreck, how) => inOneGo(hulkSteps(wreck, how));

/** `mesh`, of a hulkGeometry of `wreck`, put where the hulk is. */
export function standHulk(mesh, { pieces: [{ centers, radius }] }) {
  mesh.position.fromArray(centers[0]).add(new THREE.Vector3(...centers.at(-1))).multiplyScalar(0.5);
  mesh.scale.setScalar(radius / R);
  return mesh;
}

/** The hulls of `sides`' dead warships: one material each. */
function materialsOf(sides) {
  const moves = createMoves([]);
  moves.set(restState());
  return new Map([...new Set(sides)].map((side) => [side, shipMaterial(hulkPaints(side), { moves, fill: FILL })]));
}

const _at = new THREE.Vector3();
/**
 * The field's derelict hulks, made in steps; `records` the sim's (its `derelictHulks`, in the same order): `update(camera)` draws each whole or
 * plain by how far it is, and one stripped, a little more of it made each frame, once its record is.
 */
export function* buildWrecks(wrecks, records = []) {
  const group = new THREE.Group(), materials = materialsOf(wrecks.map((w) => hulkSide(w.seed)));
  const hulks = [];
  for (const wreck of wrecks) {
    const [near, far] = [yield* hulkSteps(wreck), yield* hulkSteps(wreck, { fine: false })].map((g) => {
      const mesh = standHulk(new THREE.Mesh(g, materials.get(hulkSide(wreck.seed))), wreck);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      return mesh;
    });
    near.name = far.name = 'dead warship';
    far.visible = false;
    hulks.push({ near, far, ends: wreck.pieces.flatMap((p) => [p.centers[0], p.centers[p.centers.length >> 1], p.centers.at(-1)]).map((p) => new THREE.Vector3(...p)), radius: wreck.pieces[0].radius, bare: null, wreck });
    yield;
  }
  /** How hulk `h` looks once stripped, in steps: both its drawings, put in place of the whole ship's at once. */
  function* strip(h) {
    const made = [yield* hulkSteps(h.wreck, { stripped: true }), yield* hulkSteps(h.wreck, { stripped: true, fine: false })];
    [h.near, h.far].forEach((mesh, i) => { mesh.geometry.dispose(); mesh.geometry = made[i]; });
  }
  return {
    object: group,
    update(camera) {
      hulks.forEach((h, i) => {
        if (records[i]?.stripped) (h.bare ??= strip(h)).next();
        let off = Infinity;
        for (const at of h.ends) off = Math.min(off, _at.copy(camera.position).distanceTo(at));
        const near = off < h.radius * NEAR * (h.near.visible ? SLACK : 1);
        h.near.visible = near;
        h.far.visible = !near;
      });
    },
    dispose() {
      for (const mesh of group.children) mesh.geometry.dispose();
      for (const m of materials.values()) m.dispose();
    },
  };
}

/** `buildWrecks` in one go. */
export const createWrecks = (wrecks, records) => inOneGo(buildWrecks(wrecks, records));
