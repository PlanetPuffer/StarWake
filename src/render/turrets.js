// A capital ship's point-defence turrets (its 'pdturret' parts, see sim/capitalraid.js) drawn instanced: every live
// turret of one design and paint shares one InstancedMesh per material and per group of its gun mount (its fixed base,
// its yawing body, its pitching barrels), each instance posed from the view's interpolated pose for that turret and
// turned on its mount as the sim aims it (see sim/pivots.js), as buildShipMesh turns a ship's. A capital's 36 turrets
// are a handful of draw calls, not 36 meshes. One gone dark (its fire control or its section down, see
// sim/capitalraid.js silenced) droops its barrels and loses its colour and glow.
import * as THREE from 'three';
import { materialsFor, shipGeometries } from './ships.js';
import { restOf } from '../sim/pivots.js';
import { silenced } from '../sim/capitalraid.js';

/** The role drawn here. */
export const TURRET_ROLE = 'pdturret';
/** The most turrets of one design and paint drawn at once: two capitals' worth. */
export const MAX_TURRETS = 72;
/** A silenced gun's barrels droop to this pitch (radians, down), this fast (radians a second)… */
export const DROOP = -0.38, DROOP_RATE = 0.7;
/** …and it is painted this share of its colours, its glow with them. */
export const DEAD_SHADE = 0.16;
const LIVE = new THREE.Color(1, 1, 1), DEAD_GUN = new THREE.Color(DEAD_SHADE, DEAD_SHADE, DEAD_SHADE);

const UP = new THREE.Vector3(0, 1, 0);
const X = new THREE.Vector3(1, 0, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const _pose = new THREE.Matrix4();
const _body = new THREE.Matrix4();
const _barrels = new THREE.Matrix4();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _yaw = new THREE.Quaternion();

/**
 * A turret's entry pose (the view's stand-in for its mesh, see actors.js): an empty object the view places, whose
 * `setPivot` keeps the sim's aim for the instancer to draw.
 */
export function turretPose() {
  const pose = new THREE.Object3D();
  pose.userData = {
    pivot: { yaw: 0, pitch: 0, kick: 0 },
    droop: 0, // how far its barrels have dropped, 0 to 1
    setPivot(k, yaw, pitch, kick) { Object.assign(pose.userData.pivot, { yaw, pitch, kick }); },
    setEngines() {}, setGlow() {}, dispose() {},
  };
  return pose;
}

/** The turrets' meshes: `update(entries)` poses one instance per live turret among the view's ship entries. */
export function createTurrets() {
  const object = new THREE.Group();
  const sets = new Map(); // by design and paint: its meshes, each with the group it is drawn in, and its mount

  function setOf(ship) {
    const key = `${ship.plan.design}:${ship.palette.body}:${ship.palette.accent}`;
    let set = sets.get(key);
    if (set) return set;
    const materials = materialsFor(ship.palette), spec = ship.plan.pivots[0];
    const meshes = Object.entries(shipGeometries(ship.plan)).map(([k, geometry]) => {
      const [material, on] = k.split('@');
      const mesh = new THREE.InstancedMesh(geometry, materials[material], MAX_TURRETS);
      for (let i = 0; i < MAX_TURRETS; i++) mesh.setColorAt(i, LIVE); // its colours' buffer made with it, not mid-fight
      mesh.count = 0;
      mesh.frustumCulled = false;
      object.add(mesh);
      return { mesh, group: on?.startsWith('elev') ? 'barrels' : on?.startsWith('pivot') ? 'body' : 'base' };
    });
    // Drawn where it was planned at rest: back through its mount's rest turn, about its pivot (see buildShipMesh).
    const at = new THREE.Vector3().fromArray(spec.at), rest = restOf(spec);
    const back = new THREE.Matrix4().makeRotationFromQuaternion(_q.copy(rest).invert()).multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    set = { meshes, at, rest, back, materials, n: 0 };
    sets.set(key, set);
    return set;
  }

  return {
    object,
    update(entries, dt = 0) {
      for (const set of sets.values()) set.n = 0;
      for (const { ship, mesh: pose } of entries) {
        if (ship.role !== TURRET_ROLE || !ship.alive || ship.mount?.host.flagship) continue; // a cruiser's are part of its own mesh
        const set = setOf(ship);
        if (set.n >= MAX_TURRETS) continue;
        const { yaw, pitch: aimed, kick } = pose.userData.pivot;
        const dead = Boolean(ship.mount?.host.silent) && silenced(ship);
        const u = pose.userData;
        u.droop = dead ? Math.min(1, u.droop + (dt * DROOP_RATE) / -DROOP) : 0;
        const pitch = aimed + (DROOP - aimed) * u.droop;
        _pose.compose(pose.position, pose.quaternion, ONE);
        _body.copy(_pose).multiply(_m.makeTranslation(set.at.x, set.at.y, set.at.z)).multiply(_m.makeRotationFromQuaternion(_q.copy(set.rest).multiply(_yaw.setFromAxisAngle(UP, yaw))));
        _barrels.copy(_body).multiply(_m.makeRotationAxis(X, pitch)).multiply(_m.makeTranslation(0, 0, kick)).multiply(set.back);
        _body.multiply(set.back);
        for (const { mesh, group } of set.meshes) {
          mesh.setMatrixAt(set.n, group === 'base' ? _pose : group === 'body' ? _body : _barrels);
          mesh.setColorAt(set.n, dead ? DEAD_GUN : LIVE);
        }
        set.n++;
      }
      for (const set of sets.values()) {
        for (const { mesh } of set.meshes) {
          mesh.count = set.n;
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        }
      }
    },
    dispose() {
      for (const set of sets.values()) {
        for (const { mesh } of set.meshes) mesh.geometry.dispose();
        for (const m of Object.values(set.materials)) m.dispose();
      }
      sets.clear();
    },
  };
}
