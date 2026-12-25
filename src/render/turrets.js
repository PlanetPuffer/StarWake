// A capital ship's point-defence turrets (its 'pdturret' parts, see sim/capitalraid.js) drawn instanced: every live
// turret of one design and paint shares one InstancedMesh per material and per group of its gun mount (its fixed ring,
// its yawing house, its pitching barrels), each instance posed from the view's interpolated pose for that turret and
// turned on its mount as the sim aims it (see sim/pivots.js), as buildShipMesh turns a ship's. A gun of the turret family
// (gen/shipkit/guns.js; kitbuild.js gunOf) is drawn as the kit ships are, near or far; a Hive-ark's spitter, its own
// organ, from its plan's parts. A capital's 36 turrets are a handful of draw calls, not 36 meshes. One gone dark (its fire control or its section down, see
// sim/capitalraid.js silenced) droops its barrels and loses its colour and glow.
import * as THREE from 'three';
import { get, gunOf, specOf } from './kitbuild.js';
import { materialsFor, shipGeometries } from './ships.js';
import { shipMaterial } from './kitship.js';
import { gunLook } from './raiderlook.js';
import { createMoves } from '../gen/shipkit/motion.js';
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
/** A gun smaller than this on screen (its radius, device pixels) is drawn as its far version, and takes its near one back above NEAR_AT: as the kit ships do (playership.js). */
const FAR_UNDER = 80, NEAR_AT = 90;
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
    far: false, // whether it is drawn far off
    setPivot(k, yaw, pitch, kick) { Object.assign(pose.userData.pivot, { yaw, pitch, kick }); },
    setEngines() {}, setGlow() {}, dispose() {},
  };
  return pose;
}

/** Geometry `of` cut in the three groups of a gun's mount, as its moving `parts` say: its fixed ring, its house (which yaws) and its barrels (which pitch on the house). */
function groupsOf(geometry, parts) {
  const { part } = geometry.attributes, keep = { base: [], body: [], barrels: [] };
  for (let v = 0; v < part.count; v += 3) {
    const k = part.getX(v);
    keep[k < 0 ? 'base' : parts[k].on < 0 ? 'body' : 'barrels'].push(v, v + 1, v + 2);
  }
  return Object.entries(keep).map(([group, corners]) => {
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(geometry.attributes)) {
      const array = new Float32Array(corners.length * a.itemSize);
      corners.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) array[i * a.itemSize + c] = name === 'part' ? -1 : a.array[v * a.itemSize + c]; });
      out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize));
    }
    return { group, geometry: out };
  });
}

/** A material of the guns painted in `palette`, instanced, their lamps `risen` for how far off they are seen (0 close by, 1 far). */
function gunMaterial(palette, risen = 0) {
  const look = gunLook(palette), moves = createMoves([]);
  const material = shipMaterial(look.paints, { moves, rim: palette.rim ?? null });
  look.dress({ hull: { material }, moves });
  material.userData.u.uLamp.value = look.lamps(0, 1, risen);
  return material;
}

/** A hidden instanced gun, so the view compiles its program before a capital's turrets are first drawn. */
export function turretSwatch() {
  const geometry = new THREE.BoxGeometry(1, 1, 1), n = geometry.attributes.position.count;
  for (const name of ['slot', 'part', 'round', 'lit']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n).fill(name === 'part' ? -1 : 0), 1));
  geometry.setAttribute('edge', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  const mesh = new THREE.InstancedMesh(geometry, gunMaterial({ body: 0xffffff, accent: 0xffffff, dark: 0, glow: 0xffffff }), 1);
  mesh.setColorAt(0, LIVE);
  mesh.visible = false;
  mesh.userData.dispose = () => { geometry.dispose(); mesh.material.dispose(); mesh.dispose(); };
  return mesh;
}

/** The turrets' meshes: `update(entries)` poses one instance per live turret among the view's ship entries; `lod(camera, heightPx)` says where they are seen from. */
export function createTurrets() {
  const object = new THREE.Group();
  const sets = new Map(); // by design, side and paint: its meshes near and far, and its mount
  const eye = new THREE.Vector3();
  let reach = 0; // a gun's radius times this, over its distance, is its size on screen; 0 before the camera is known

  /** One instanced mesh of `geometry` in `material`, of the mount's `group`, standing idle until it has one to draw. */
  function instanced(group, geometry, material, name) {
    const mesh = new THREE.InstancedMesh(geometry, material, MAX_TURRETS);
    for (let i = 0; i < MAX_TURRETS; i++) mesh.setColorAt(i, LIVE); // its colours' buffer made with it, not mid-fight
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.name = name;
    object.add(mesh);
    return { mesh, group };
  }

  /** The meshes of a family gun, near and far, and their materials (one program). */
  function gunMeshes(ship, side) {
    const materials = [gunMaterial(ship.palette), gunMaterial(ship.palette, 1)], spec = specOf(ship.plan, side);
    const lods = [true, false].map((fine, i) => {
      const built = get(spec, fine), material = materials[i];
      return { n: 0, meshes: groupsOf(built.geometry, built.parts).map(({ group, geometry }) => instanced(group, geometry, material, fine ? group : `far ${group}`)) };
    });
    return { lods, materials };
  }

  /** The meshes of a gun drawn from its plan's parts, one detail at any distance, and its materials. */
  function partMeshes(ship) {
    const materials = materialsFor(ship.palette);
    const meshes = Object.entries(shipGeometries(ship.plan)).map(([k, geometry]) => {
      const [material, on] = k.split('@');
      return instanced(on?.startsWith('elev') ? 'barrels' : on?.startsWith('pivot') ? 'body' : 'base', geometry, materials[material], k);
    });
    return { lods: [{ n: 0, meshes }], materials: Object.values(materials) };
  }

  function setOf(ship) {
    const side = ship.mount?.host.side ?? ship.side;
    const key = `${ship.plan.design}:${side}:${ship.palette.body}:${ship.palette.accent}`;
    let set = sets.get(key);
    if (set) return set;
    const { lods, materials } = gunOf(ship.plan) ? gunMeshes(ship, side) : partMeshes(ship);
    // Drawn where it was planned at rest: back through its mount's rest turn, about its pivot (see buildShipMesh).
    const pivot = ship.plan.pivots[0], at = new THREE.Vector3().fromArray(pivot.at), rest = restOf(pivot);
    const back = new THREE.Matrix4().makeRotationFromQuaternion(_q.copy(rest).invert()).multiply(new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z));
    set = { lods, at, rest, back, materials };
    sets.set(key, set);
    return set;
  }

  /** Whether the gun of `ship` posed at `pose` is drawn far. */
  function far(ship, pose) {
    const px = reach ? (ship.plan.radius * reach) / eye.distanceTo(pose.position) : Infinity;
    if (px < FAR_UNDER) pose.userData.far = true;
    else if (px > NEAR_AT) pose.userData.far = false;
    return pose.userData.far;
  }

  return {
    object,
    lod(camera, heightPx) {
      eye.setFromMatrixPosition(camera.matrixWorld);
      reach = heightPx / Math.tan((camera.fov * Math.PI) / 360);
    },
    update(entries, dt = 0) {
      for (const set of sets.values()) for (const lod of set.lods) lod.n = 0;
      for (const { ship, mesh: pose } of entries) {
        if (ship.role !== TURRET_ROLE || !ship.alive || ship.mount?.host.flagship) continue; // a cruiser's are part of its own mesh
        const set = setOf(ship), lod = set.lods[far(ship, pose) && set.lods.length > 1 ? 1 : 0];
        if (lod.n >= MAX_TURRETS) continue;
        const { yaw, pitch: aimed, kick } = pose.userData.pivot;
        const dead = Boolean(ship.mount?.host.silent) && silenced(ship);
        const u = pose.userData;
        u.droop = dead ? Math.min(1, u.droop + (dt * DROOP_RATE) / -DROOP) : 0;
        const pitch = aimed + (DROOP - aimed) * u.droop;
        _pose.compose(pose.position, pose.quaternion, ONE);
        _body.copy(_pose).multiply(_m.makeTranslation(set.at.x, set.at.y, set.at.z)).multiply(_m.makeRotationFromQuaternion(_q.copy(set.rest).multiply(_yaw.setFromAxisAngle(UP, yaw))));
        _barrels.copy(_body).multiply(_m.makeRotationAxis(X, pitch)).multiply(_m.makeTranslation(0, 0, kick)).multiply(set.back);
        _body.multiply(set.back);
        for (const { mesh, group } of lod.meshes) {
          mesh.setMatrixAt(lod.n, group === 'base' ? _pose : group === 'body' ? _body : _barrels);
          mesh.setColorAt(lod.n, dead ? DEAD_GUN : LIVE);
        }
        lod.n++;
      }
      for (const set of sets.values()) {
        for (const lod of set.lods) {
          for (const { mesh } of lod.meshes) {
            mesh.count = lod.n;
            mesh.visible = lod.n > 0;
            mesh.instanceMatrix.needsUpdate = true;
            mesh.instanceColor.needsUpdate = true;
          }
        }
      }
    },
    dispose() {
      for (const set of sets.values()) {
        for (const lod of set.lods) for (const { mesh } of lod.meshes) { mesh.geometry.dispose(); mesh.dispose(); }
        for (const m of set.materials) m.dispose();
      }
      sets.clear();
    },
  };
}
