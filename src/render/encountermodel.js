// The Encounters tab's models: an enemy as the game builds it at one of its variants (see sim/encountervariants.js),
// an elite with its strobes, a boss with its parts seated as they arrive, a structure as it stands on its site. Each
// comes centred on the origin with the radius that holds it, for the dock's preview.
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
import { SATELLITE_MIDDLE } from '../gen/satellites.js';

/**
 * An enemy of `role` in look `look`, as the sim builds it (see addEnemy), with a boss's parts seated on it; an
 * `elite` carries its strobes, which `animate(t)` flashes. Its design is the plan's, or a boss's its host's and then
 * each kind of part's, in bossParts order.
 */
function shipModel(role, look, elite) {
  const looks = createRng(look);
  const plan = planShip(looks, role);
  const stats = ROLE_STATS[role];
  const palette = pickPalette(looks, stats.creature ? 'creature' : 'raider', role);
  if (stats.disguised) palette.rock = 'rock'; // a mimic wears its field's rock; here, plain rock
  const group = new THREE.Group();
  const add = (p, options) => {
    const mesh = buildShipMesh(p, palette, options);
    mesh.userData.setEngines(0.3, 0);
    group.add(mesh);
    return mesh;
  };
  const host = add(plan, { elite });
  const parts = bossParts(plan, look);
  partPoses(plan, parts).forEach(({ position, quaternion }, i) => {
    const mesh = add(parts[i].plan);
    mesh.position.fromArray(position);
    mesh.quaternion.fromArray(quaternion);
  });
  // Read back from the parts just built, not taken from the variant, so the tests can check the model is the label.
  const kinds = [...new Set(parts.map((p) => p.role))];
  const design = kinds.length ? [plan.design, ...kinds.map((k) => parts.find((p) => p.role === k).plan.design)] : plan.design;
  return { group, design, parts: parts.length, animate: elite ? (t) => host.userData.setElite(t) : undefined };
}

/** A derelict satellite of `design`, at a middling size. */
function derelictModel(design) {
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
 * Encounter `id`'s model at `variant` (one of encounterVariants'): `{ object, radius }`, the object centred on the
 * origin, its `userData.design` the design shown, `userData.parts` how many parts a boss carries, and for an elite
 * `userData.animate(t)`, which lights its strobes at time `t` (s).
 */
export function encounterModel(id, variant) {
  let model;
  if (id === 'derelict') model = derelictModel(variant.design);
  else if (Object.hasOwn(STRUCTURES, id)) model = structureModel(id);
  else model = shipModel(id, variant.look, variant.elite);
  model.group.updateMatrixWorld(true);
  const sphere = new THREE.Box3().setFromObject(model.group).getBoundingSphere(new THREE.Sphere());
  model.group.position.copy(sphere.center).negate();
  const object = new THREE.Group();
  object.add(model.group);
  object.userData.design = model.design;
  object.userData.parts = model.parts;
  if (model.animate) object.userData.animate = model.animate;
  return { object, radius: sphere.radius };
}
