// Where the Bloom's digger (src/sim/digger.js) stands as it drills each thing of a base, by the sim's own choice, and that base as it is drawn.
import * as THREE from 'three';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { groundShape } from '../src/render/base/ground.js';
import { drawnAs } from '../src/render/diggerscar.js';
import { buildShipMesh } from '../src/render/ships.js';
import { offWall } from '../src/gen/baseplan.js';
import { sceneOf } from '../src/sim/base.js';
import { baseGround } from '../src/sim/basevehicles.js';
import { DIGGER, createDiggers } from '../src/sim/digger.js';
import { DIGGER_STANDS } from '../src/sim/diggerstands.js';
import { BOLT_RADIUS } from '../src/sim/world.js';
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
  const diggers = createDiggers({ sim, emit() {}, hits() {} }, { ground, list, wrecks: [], cars: [], lane, whole: () => true, ways: { beside: (pack, at) => at, next: (pack, path, p, to, now, into) => Object.assign(into, { x: to.x, z: to.z, i: 0 }) }, rng: createRng(1) });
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

/** Every place of the table (src/sim/diggerstands.js) at what stands in `sim`, whether anything goes there or not: as drillPlaces has them, `key` the thing's name in the table. One of each kind of gun. */
export function tablePlaces(sim) {
  const places = [], had = new Set();
  for (const on of [...sim.standing, ...sim.enemies, ...sim.wing, ...(sim.baseFight?.guns.guns.map(({ ship }) => ship) ?? [])]) {
    const s = on.stand, whole = s?.kind === 'wall' || s?.kind === 'tower', key = !s ? on.role : s.kind === 'wall' ? `${s.at}.${s.level}` : s.kind === 'tower' ? 'tower' : `${s.id}${s.level}`, { position: p, quaternion: q } = on.flight;
    if (!DIGGER_STANDS[key] || had.has(key) || (!s && offWall(p.x, p.z) < 5 + DIGGER.radius)) continue; // (a gun on the wall goes with its section)
    had.add(key);
    const own = s ? s.yaw ?? 0 : 2 * Math.atan2(q.y, q.w), c = Math.cos(own), n = Math.sin(own);
    for (const [px, pz, way] of DIGGER_STANDS[key]) {
      const a = (way * Math.PI) / 180, dx = Math.cos(a) * c + Math.sin(a) * n, dz = Math.sin(a) * c - Math.cos(a) * n, x = (whole ? 0 : p.x) + px * c + pz * n, z = (whole ? 0 : p.z) + pz * c - px * n;
      places.push({ key, name: key, way, on, x, y: sim.terrain.surfaceAt(x, z) + DIGGER.radius, z, yaw: Math.atan2(-dx, -dz) });
    }
  }
  return places;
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

/** The ways a ship's shot comes from, `{ up, round, d }`: from straight over it, and from 10, 30 and 60 degrees over the ground from eight sides, `round` degrees from right behind it. */
export const SHOT_WAYS = [{ up: 90, round: 0, d: [0, 1, 0] }, ...[10, 30, 60].flatMap((up) => [0, 45, 90, 135, 180, -135, -90, -45].map((round) => {
  const e = (up * Math.PI) / 180, a = (round * Math.PI) / 180;
  return { up, round, d: [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)] };
}))];
/** Whether what a digger drills can be shot there, by what `landed` (shotsIn) says of it: from straight above and from half the other ways at least. (At a flat wall a shot along the face, or from behind it, meets that.) */
export const isShot = ([above, ...round]) => above && round.filter(Boolean).length >= round.length / 2;
const fixed = ({ stand }) => stand?.kind === 'tower' || stand?.kind === 'wall' || stand?.id === 'garage';
/**
 * Real shots at a digger that drills, in `sim` (of baseSim; nobody else in it does anything after this): `landed(p)` stands one at a place `{ on, x, z, yaw }` and says of each of SHOT_WAYS whether a shot of yours from
 * `far` units off that way strikes it; `alone`: past nothing but what it drills and what stands there in every base (the tower, the wall, the Garage by its gate), as the table is made.
 */
export function shotsIn(sim, far = 40) {
  const { packs } = sim.baseFight, R = DIGGER.radius;
  let b = null;
  for (let i = 0; i < 40 / DT && !b; i++) { sim.step(DT, controls(sim)); b = packs.flatMap((k) => k.bells).find((s) => s.digger && s.phase !== 'climbs') ?? null; }
  if (!b) throw new Error('no digger came');
  for (const e of [...sim.enemies, ...sim.wing]) if (e !== b.ship) { if (e.friendly && e.grounded) e.stun = Infinity; else e.alive = false; }
  sim.drainEvents();
  const { ship } = b;
  return function landed({ on, x, z, yaw }, alone = false) {
    const fight = sim.groundFight, { solid } = fight;
    if (alone) fight.solid = fixed(on) ? solid.filter(fixed) : solid.filter(({ stand }) => stand.at && stand.at === on.stand?.at);
    const y = sim.terrain.surfaceAt(x, z) + R, dx = -Math.sin(yaw), dz = -Math.cos(yaw), near = R + 0.3 - DIGGER.close;
    Object.assign(b, { phase: 'drills', on, tower: false, face: 1, yaw, sink: 0, tip: 0, climbs: 0, out: true, straight: true, bite: 1e9, door: { x: x - dx * near, z: z - dz * near, dx, dz, back: 0 } });
    Object.assign(ship, { alive: true, hidden: false, under: false, digs: false, stun: 1e9, thrown: false });
    ship.flight.position.set(x, y, z);
    ship.dmg.hull = ship.dmg.hullMax;
    const ways = SHOT_WAYS.map(({ d: [back, up, side] }) => new THREE.Vector3(-dx * back - dz * side, up, -dz * back + dx * side)), hit = new Set(), v = new THREE.Vector3();
    for (const d of ways) {
      sim.projectiles.spawn({ pos: new THREE.Vector3(x, y, z).addScaledVector(d, far), vel: d.clone().multiplyScalar(-400), damage: 1, damageKind: 'kinetic', owner: 'player', source: sim.player.id, life: far / 400, radius: BOLT_RADIUS });
    }
    for (let t = 0; t < far / 400 + 2 * DT; t += DT) {
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'hit' && e.targetId === ship.id && e.pos) { v.copy(e.pos).sub(ship.flight.position).normalize(); hit.add(ways.reduce((best, d) => (d.dot(v) > best.dot(v) ? d : best))); } // (each shot goes for its middle: it struck on the side it came from)
    }
    fight.solid = solid;
    return ways.map((d) => hit.has(d));
  };
}
