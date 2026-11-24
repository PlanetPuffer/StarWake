// The Encounters tab's models: an enemy as the game builds it (its design `step`, in turn, when it has several), a
// boss with its parts seated as they arrive, a structure as it stands on its site. Each comes centred on the origin
// with the radius that holds it, for the dock's preview.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { planShip } from '../gen/shipplan.js';
import { pickPalette } from '../gen/palettes.js';
import { STRUCTURES } from '../gen/sites.js';
import { ROLE_STATS } from '../sim/ai.js';
import { bossParts, partPoses } from '../sim/bossparts.js';
import { buildShipMesh } from './ships.js';
import { sitesGeometry } from './sites.js';
import { satelliteGeometry } from './satellites.js';
import { SATELLITE_DESIGNS, SATELLITE_MIDDLE } from '../gen/satellites.js';

const SCAN = 32; // looks tried for a role's designs; every role's come up well within it
const designCache = new Map();

/** The first look of each of `role`'s designs, in the order they come up. */
function designLooks(role) {
  if (!designCache.has(role)) {
    const firsts = new Map();
    for (let look = 0; look < SCAN; look++) {
      const { design } = planShip(createRng(look), role);
      if (!firsts.has(design)) firsts.set(design, look);
    }
    designCache.set(role, [...firsts.values()]);
  }
  return designCache.get(role);
}

/** How many designs the Encounters tab steps through for `id` (1 for a structure). */
export const encounterDesigns = (id) => (id === 'derelict' ? SATELLITE_DESIGNS.length : Object.hasOwn(STRUCTURES, id) ? 1 : designLooks(id).length);

/** An enemy of `role` in look `look`, as the sim builds it (see addEnemy), with a boss's parts seated on it. */
function shipModel(role, look) {
  const looks = createRng(look);
  const plan = planShip(looks, role);
  const stats = ROLE_STATS[role];
  const palette = pickPalette(looks, stats.creature ? 'creature' : 'raider', role);
  if (stats.disguised) palette.rock = 'rock'; // a mimic wears its field's rock; here, plain rock
  const group = new THREE.Group();
  const add = (p) => {
    const mesh = buildShipMesh(p, palette);
    mesh.userData.setEngines(0.3, 0);
    group.add(mesh);
    return mesh;
  };
  add(plan);
  const parts = bossParts(plan, look);
  partPoses(plan, parts).forEach(({ position, quaternion }, i) => {
    const mesh = add(parts[i].plan);
    mesh.position.fromArray(position);
    mesh.quaternion.fromArray(quaternion);
  });
  return { group, design: plan.design, parts: parts.length };
}

/** A derelict satellite of the `step`th design (wrapping round them), at a middling size. */
function derelictModel(step) {
  const design = SATELLITE_DESIGNS[step % SATELLITE_DESIGNS.length];
  const mesh = new THREE.Mesh(satelliteGeometry(design).geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.45, side: THREE.DoubleSide }));
  mesh.scale.setScalar(SATELLITE_MIDDLE);
  const group = new THREE.Group();
  group.add(mesh);
  return { group, design, parts: 0 };
}

/** A structure of `kind` standing on the origin. */
function structureModel(kind) {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(sitesGeometry({ kind, x: 0, y: 0, z: 0, yaw: 0 }), new THREE.MeshLambertMaterial({ vertexColors: true })));
  return { group, design: kind, parts: 0 };
}

/**
 * Encounter `id`'s model at design `step` (wrapping round its designs): `{ object, radius }`, the object centred on
 * the origin, its `userData.design` the design shown and `userData.parts` how many parts a boss carries.
 */
export function encounterModel(id, step) {
  let model;
  if (id === 'derelict') model = derelictModel(step);
  else if (Object.hasOwn(STRUCTURES, id)) model = structureModel(id);
  else {
    const looks = designLooks(id);
    model = shipModel(id, looks[step % looks.length]);
  }
  model.group.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(model.group).getBoundingSphere(new THREE.Sphere());
  model.group.position.copy(sphere.center).negate();
  const object = new THREE.Group();
  object.add(model.group);
  object.userData.design = model.design;
  object.userData.parts = model.parts;
  return { object, radius: sphere.radius };
}
