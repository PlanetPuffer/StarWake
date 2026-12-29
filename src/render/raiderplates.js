// The axe plates on the leaders your old Bastion sends out (src/sim/oldship.js, boltarmour.js RAIDER_PLATES): four to a ship, lying on
// its back, each gone as it is shot off and tumbling away for a moment. All of them in the sector are one draw. A raider's hull is
// felt for once, straight down over each plate's place, when it has been built.
import * as THREE from 'three';
import { placeOf } from '../sim/boltarmour.js';

const MOST = 96;           // drawn at once, those tumbling away among them
const SIZE = 0.3;          // a plate's half length to its ship's radius
const TUMBLE = 1.8, KICK = 14; // seconds one shot off is seen, and how fast it goes
const TRIES = 240;         // frames a ship still being built is waited for
/** An axe's head, its edge outward (gen/shipkit/boltplates.js AXE). */
const AXE = [[-0.42, -0.5], [-0.06, -0.56], [0.3, -0.92], [0.5, -0.6], [0.58, -0.1], [0.56, 0.42], [0.42, 0.86], [0.08, 0.38], [-0.42, 0.34]];
const IRON = new THREE.Color(0x868a90), KEEN = new THREE.Color(0xc4c9ce), STRIPE = new THREE.Color(0xc8651a);

/** One plate, its face up along +Y, iron with a ground edge and a painted stripe. */
function plateGeometry() {
  const slab = (line, depth, bevel) => new THREE.ExtrudeGeometry(new THREE.Shape(line.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
  const parts = [[slab(AXE, 0.05, 0.05), IRON], [slab([[0.2, -0.62], [0.3, -0.62], [0.36, 0.5], [0.26, 0.5]], 0.125, 0), STRIPE], [slab([[-0.36, -0.12], [-0.2, -0.12], [-0.2, 0.06], [-0.36, 0.06]], 0.16, 0), STRIPE]];
  const position = [], normal = [], color = [];
  for (const [g, paint] of parts) {
    const flat = g.index ? g.toNonIndexed() : g, n = flat.attributes.normal;
    position.push(...flat.attributes.position.array);
    normal.push(...n.array);
    for (let i = 0; i < n.count; i++) color.push(...(paint === IRON && Math.abs(n.getZ(i)) < 0.9 ? KEEN : paint).toArray());
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries({ position, normal, color })) out.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  return out.rotateX(-Math.PI / 2);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Vector3(), _back = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ABOUT = new THREE.Quaternion(0, 1, 0, 0);

/** `turn`, a plate's on the right, for plate `i`: the left ones lie the other way about, their edges outward too. */
const outward = (turn, i) => (i % 2 ? turn.multiply(ABOUT) : turn);

/** The plates of the sector's raiders, under `root`: `sync(enemies, meshOf, dt)` each frame, and `off(ship, plate)` as one is shot off. */
export function createRaiderPlates(root) {
  const seats = new Map(), loose = [], ray = new THREE.Raycaster();
  let mesh = null;

  /** Made with the first ship that wears any. */
  function make() {
    mesh = new THREE.InstancedMesh(plateGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), MOST);
    mesh.name = 'raider plates';
    mesh.frustumCulled = false;
    root.add(mesh);
  }
  /** Where plate `i` lies on `ship`, drawn as `drawn`, in its own frame: `{ at, turn }`; null with no hull met there. */
  function seat(ship, drawn, i) {
    const [x, z] = placeOf(null, ship.radius, i), high = 3 * ship.radius;
    drawn.updateMatrixWorld(true);
    ray.set(_p.set(x, high, z).applyQuaternion(drawn.quaternion).add(drawn.position), _n.set(0, -1, 0).applyQuaternion(drawn.quaternion));
    ray.far = high * 1.4;
    const hit = ray.intersectObject(drawn, true).find((h) => h.face && h.object.isMesh && !h.object.material.transparent);
    if (!hit) return null;
    _back.copy(drawn.quaternion).invert();
    const at = hit.point.clone().sub(drawn.position).applyQuaternion(_back), n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).applyQuaternion(_back);
    if (n.y < 0) n.negate();
    n.lerp(UP, 0.5).normalize(); // it bridges what is uneven under it
    at.addScaledVector(n, 0.03 * ship.radius);
    return { at, turn: outward(new THREE.Quaternion().setFromUnitVectors(UP, n), i) };
  }
  /** Where a plate `i` with no hull under it would lie: just over its middle. */
  const middle = (ship, i) => { const [x, z] = placeOf(null, ship.radius, i); return { at: new THREE.Vector3(x, 0.2 * ship.radius, z), turn: outward(new THREE.Quaternion(), i) }; };
  const pose = ({ at, turn }, ship, drawn) => {
    _q.copy(drawn.quaternion).multiply(turn);
    _p.copy(at).applyQuaternion(drawn.quaternion).add(drawn.position);
    _s.setScalar(SIZE * ship.radius);
  };

  return {
    off(ship, plate, drawn) {
      const s = seats.get(ship)?.places[plate];
      if (!s || !drawn) return;
      pose(s, ship, drawn);
      const way = _p.clone().sub(drawn.position).normalize();
      loose.push({ p: _p.clone(), q: _q.clone(), s: _s.clone(), v: way.clone().multiplyScalar(KICK).add(ship.flight.velocity), axis: new THREE.Vector3(way.z, 0.4, -way.x).normalize(), left: TUMBLE });
    },
    sync(enemies, meshOf, dt) {
      let n = 0;
      for (const ship of enemies) {
        if (!ship.fits?.plates.length || !ship.alive) continue;
        const drawn = meshOf(ship);
        if (!drawn) continue;
        if (!mesh) make();
        const kept = seats.get(ship) ?? { places: [], tries: 0 };
        seats.set(ship, kept);
        if (kept.places.length === 0) {
          const found = ship.fits.plates.map((_, i) => seat(ship, drawn, i));
          if (found.some(Boolean) || ++kept.tries > TRIES) kept.places = found.map((f, i) => f ?? middle(ship, i));
        }
        if (!drawn.visible) continue;
        for (const [i, s] of kept.places.entries()) {
          if (ship.fits.plates[i] <= 0 || n === MOST) continue;
          pose(s, ship, drawn);
          mesh.setMatrixAt(n++, _m.compose(_p, _q, _s));
        }
      }
      for (let i = loose.length - 1; i >= 0; i--) {
        const l = loose[i];
        if ((l.left -= dt) <= 0) { loose.splice(i, 1); continue; }
        l.p.addScaledVector(l.v, dt);
        l.q.premultiply(_q.setFromAxisAngle(l.axis, 7 * dt));
        if (n < MOST) mesh.setMatrixAt(n++, _m.compose(l.p, l.q, l.s));
      }
      for (const ship of seats.keys()) if (!ship.alive) seats.delete(ship);
      if (!mesh) return;
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      mesh?.geometry.dispose();
      mesh?.material.dispose();
      mesh?.removeFromParent();
    },
  };
}
