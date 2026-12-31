// Where the Bloom's digger (src/sim/digger.js) stands as it drills each thing of a base, by the sim's own choice, and that base as it is drawn.
import * as THREE from 'three';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { groundShape } from '../src/render/base/ground.js';
import { drawnAs } from '../src/render/diggerscar.js';
import { buildShipMesh } from '../src/render/ships.js';
import { sceneOf } from '../src/sim/base.js';
import { baseGround } from '../src/sim/basevehicles.js';
import { DIGGER, createDiggers } from '../src/sim/digger.js';
import { createRng } from '../src/core/rng.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, withLoad } from './basefightkit.js';

/** Units before its middle that its blades still reach: what is nearer than that they meet. */
export const MEETS = 3.1;

/**
 * Every place a digger drills from in a fight at `base`: `{ name, way, on, x, y, z, yaw }`, its middle as it drills, `way` by which way it came, in degrees. Each building, the tower and each gun inside come at from
 * eight sides with nothing else to go for, each section of wall by each lane that meets it: where the sim then sends it, each place once. With the `sim` they stand in.
 */
export function drillPlaces(base = withLoad(BASES.full, 'light')) {
  const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base }), { guns } = sim.baseFight, R = DIGGER.radius, near = R + 0.3 - DIGGER.close, places = [], had = new Set(), q = {};
  sim.step(DT, controls(sim));
  const ground = baseGround(sim, guns, true), all = [...ground.marks], list = [], high = (x, z) => sim.terrain.surfaceAt(x, z);
  /** The place `far` along `lane`, and the way across it there (packs.js). */
  const lane = (l, far) => {
    let i = 0;
    while (i < l.points.length - 2 && l.went[i + 1] < far) i++;
    const p = l.points[i], n = l.points[i + 1], long = l.went[i + 1] - l.went[i], k = (far - l.went[i]) / long;
    return Object.assign(q, { x: p.x + (n.x - p.x) * k, z: p.z + (n.z - p.z) * k, i, nx: -(n.z - p.z) / long, nz: (n.x - p.x) / long });
  };
  const diggers = createDiggers({ sim, emit() {}, hits() {} }, { ground, list, wrecks: [], lane, whole: () => true, ways: { next: (pack, path, p, to, now, into) => Object.assign(into, { x: to.x, z: to.z, i: 0 }) }, rng: createRng(1) });
  const laneOf = (w, k) => { const l = ground.lane(w, 'tank', k), went = [0]; for (let i = 1; i < l.points.length; i++) went.push(went[i - 1] + Math.hypot(l.points[i].x - l.points[i - 1].x, l.points[i].z - l.points[i - 1].z)); return { ...l, went }; };
  const from = (x, z, pack, more) => {
    const ship = { id: -1, alive: true, stun: 0, dmg: { hull: 1, hullMax: 1 }, flight: { position: new THREE.Vector3(x, high(x, z) + R, z), velocity: new THREE.Vector3(), quaternion: new THREE.Quaternion() } }, b = { ship, pack };
    Object.assign(b, diggers.of(pack, 0, 0, ship.flight.position, 1), { phase: 'goes', ...more });
    list.splice(0, Infinity, b);
    diggers.step(b, DT);
    if (!b.on) return;
    const { x: dx, z: dz, dx: ax, dz: az } = b.door, name = !b.on.stand ? `gun ${b.on.role}` : b.on.stand.id === 'wall' ? b.on.stand.at : b.on.stand.id, key = [b.on.id, dx.toFixed(1), dz.toFixed(1)].join();
    if (had.has(key)) return;
    had.add(key);
    const px = dx + ax * near, pz = dz + az * near;
    places.push({ name, way: Math.round((Math.atan2(az, ax) * 180) / Math.PI), on: b.on, x: px, y: high(px, pz) + R, z: pz, yaw: Math.atan2(-ax, -az) });
  };
  for (let w = 0; w < ground.ways.length; w++) for (const k of [0, 1]) {
    const l = laneOf(w, k), section = ground.closes(l.way);
    if (section) from(l.points[0].x, l.points[0].z, { lane: l, section }, { out: true });
  }
  const pack = { lane: laneOf(0, 0), section: null };
  for (const mark of all) for (let a = 0; a < 8; a++) {
    ground.marks.splice(0, Infinity, ...(mark.kind === 'tower' ? all.filter(({ kind }) => kind === 'tower') : [mark]));
    const { x, z } = mark.e.flight.position;
    from(x + 60 * Math.cos((a * Math.PI) / 4 + 0.01), z + 60 * Math.sin((a * Math.PI) / 4 + 0.01), pack, { inside: true });
  }
  return { sim, places, high };
}

/** `base` as it is drawn, each piece a mesh by its name, the ground 'ground'; and its guns by `meshOf(ship)`. */
export function drawnFor(base = withLoad(BASES.full, 'light')) {
  const object = new THREE.Group(), material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); // (as the base's is)
  for (const [name, part] of Object.entries(piecesOf({ ...sceneOf(base), fight: true }))) {
    const c = drawPiece(name, part, () => true);
    c.s.join(c.vines); c.s.join(c.glow);
    const soups = ['town', 'yard', 'fill'].includes(name) ? c.s.quarters() : [c.s];
    for (const s of soups) {
      if (!s.pos.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(s.pos), 3));
      g.setAttribute('ink', new THREE.BufferAttribute(Uint16Array.from({ length: (s.pos.length / 3) * 4 }, () => 16384), 4, true));
      const mesh = new THREE.Mesh(g, material);
      mesh.name = name;
      object.add(mesh);
    }
  }
  const ground = new THREE.Mesh(groundShape(), material); 
  ground.name = 'ground';
  object.add(ground);
  object.updateMatrixWorld(true);
  const guns = new Map();
  /** A gun's mesh as actors.js makes and sets it. */
  const meshOf = (ship) => {
    if (!guns.has(ship.id)) guns.set(ship.id, buildShipMesh(ship.plan, ship.palette, { ground: true }));
    const m = guns.get(ship.id);
    m.position.copy(ship.flight.position); m.quaternion.copy(ship.flight.quaternion); m.updateMatrixWorld(true);
    return m;
  };
  return { object, meshOf };
}

/** The meshes of what place `p` is before. */
export const drawingOf = (p, { object, meshOf }) => (p.on.stand ? object.children.filter((m) => drawnAs(p.on, m)) : [meshOf(p.on)].flatMap((m) => { const hulls = []; m.traverse((h) => { if (h.isMesh && h.userData.paintOf) hulls.push(h); }); return hulls; }));

const _ray = new THREE.Raycaster(), _from = new THREE.Vector3(), _way = new THREE.Vector3();
/**
 * How far before the middle of place `p` (drillPlaces) the drawn thing's faces are, at points all round the ring and in it, seen from `back` before it: one distance each (Infinity: nothing), nothing under a kerb's
 * height. `ring`: those of the blades alone.
 */
export function facesAt(p, { object, meshOf }, back = 9) {
  const dx = -Math.sin(p.yaw), dz = -Math.cos(p.yaw), all = [], ring = [];
  const on = drawingOf(p, { object, meshOf });
  _way.set(dx, 0, dz);
  for (const r of [0, 1.4, 2.86, 3.6, 4.4]) for (let k = 0; k < (r ? 24 : 1); k++) {
    const a = (k * Math.PI) / 12, y = r * Math.cos(a), u = r * Math.sin(a);
    if (DIGGER.radius + y < 1.4) continue;
    _ray.set(_from.set(p.x - dz * u - dx * back, p.y + y, p.z + dx * u - dz * back), _way);
    const far = (_ray.intersectObjects(on, true)[0]?.distance ?? Infinity) - back;
    all.push(far);
    if (r === 2.86 || r === 4.4) ring.push(far);
  }
  return { all, ring };
}
