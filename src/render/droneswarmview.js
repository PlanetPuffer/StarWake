// The Swarm as drawn (see sim/droneswarm.js): its drones all in one instanced mesh, their guns' lights in another, and a
// command drone's own mesh. A first, plain drawing, kept in this one file for the look to replace
// (docs/superpowers/specs/2026-12-24-swarm-design.md §9, §11).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PAINT = { body: 0x93abd6, accent: 0xb8802a, dark: 0x3e4e6a, metal: 0xa8bde4 };
const GUN_GLOW = 0xff8a30, LANTERN = 0xffffff, LANTERN_DARK = 0x2a3550, SEAL = 0x9fd8ff, HARD = 0xffb060;
const DRONE_SCALE = 1.5, COMMAND_SCALE = 1.35, FAST = 70; // a drone faster than this faces the way it flies
const NOSE = new THREE.Vector3(0, 0, -1), AXIS = new THREE.Vector3(0.4, 1, 0.3).normalize();

/** A box of `size` at `pos`, painted `color`. */
function box(size, pos, color) {
  const g = new THREE.BoxGeometry(...size).translate(...pos), c = new THREE.Color(color), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
  return g;
}

function merged(boxes) {
  const g = mergeGeometries(boxes);
  for (const b of boxes) b.dispose();
  return g;
}

const paintMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.35 });

/** A drone: a block with a gun out ahead and a pod on a rod at each corner. */
const droneGeometry = () => merged([
  box([1.15, 1.15, 1.9], [0, 0, 0.1], PAINT.body),
  box([1.3, 1.3, 0.3], [0, 0, 0.35], PAINT.accent),
  box([0.4, 0.4, 2.2], [0, 0, -1.7], PAINT.dark),
  box([0.62, 0.62, 0.34], [0, 0, -2.85], PAINT.metal),
  ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([x, y]) => [
    box([1, 0.14, 0.14], [x * 0.95, y * 0.75, 0.2], PAINT.metal),
    box([0.74, 0.74, 1.7], [x * 1.55, y * 1.2, 0.25], PAINT.body),
    box([0.46, 0.46, 1.1], [x * 1.55, y * 1.2, 1.55], PAINT.dark),
  ]),
]);

/** A command drone's mesh: a lantern between two plates, a big pod at each corner, an aerial frame and masts. */
export function commandDroneMesh() {
  const mesh = new THREE.Group(), paint = paintMaterial(), lantern = new THREE.MeshBasicMaterial({ color: LANTERN_DARK });
  const hull = new THREE.Mesh(merged([
    ...[-2.1, 2.1].map((z) => box([3.7, 3.7, 1], [0, 0, z], PAINT.body)),
    ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([x, y]) => [
      box([2.1, 2.1, 5.2], [x * 4.5, y * 3.5, 0.4], PAINT.body),
      box([2.3, 2.3, 0.8], [x * 4.5, y * 3.5, -0.6], PAINT.accent),
      box([1.3, 1.3, 1.6], [x * 4.5, y * 3.5, 3.8], PAINT.dark),
      box([3, 0.35, 0.35], [x * 2.6, y * 2.6, 0], PAINT.metal),
    ]),
    ...[-1, 1].flatMap((s) => [box([14.8, 0.2, 0.2], [0, s * 6.4, 0], PAINT.metal), box([0.2, 12.8, 0.2], [s * 7.4, 0, 0], PAINT.metal), box([0.3, 7, 0.3], [0, s * 6.5, 0], PAINT.dark)]),
  ]), paint);
  const geo = new THREE.OctahedronGeometry(2.2, 1);
  const lamp = new THREE.Mesh(geo, lantern);
  mesh.add(hull, lamp);
  mesh.scale.setScalar(COMMAND_SCALE);
  let lit = false;
  mesh.userData = {
    setLit(on) {
      if (on === lit) return;
      lit = on;
      lantern.color.setHex(on ? LANTERN : LANTERN_DARK);
    },
    /** Its hull hardening (`glow` 0 to 1) or sealed, as a boss's seams. */
    setBrace(glow, sealed, flare) {
      paint.emissive.setHex(sealed ? SEAL : HARD);
      paint.emissiveIntensity = glow * 0.5 * flare;
    },
    setEngines() {},
    setGlow() {},
    setCloak() {},
    dispose() {
      hull.geometry.dispose();
      geo.dispose();
      paint.dispose();
      lantern.dispose();
    },
  };
  return mesh;
}

/** The drones of `sim.swarm`, drawn into `group`; a puff from `effects` where each dies. `update(alpha)` a frame. */
export function createDroneSwarmView(sim, group, effects) {
  let shown = null, body = null, lamp = null, seen = 0;
  const geos = { body: droneGeometry(), lamp: new THREE.BoxGeometry(0.75, 0.75, 0.75) };
  const mats = { body: paintMaterial(), lamp: new THREE.MeshBasicMaterial({ color: GUN_GLOW }) };
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), dir = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3();

  function meshes(N) {
    remove();
    body = new THREE.InstancedMesh(geos.body, mats.body, N);
    lamp = new THREE.InstancedMesh(geos.lamp, mats.lamp, N);
    body.name = 'swarm drones';
    lamp.name = 'swarm guns';
    for (const x of [body, lamp]) {
      x.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      x.frustumCulled = false;
      group.add(x);
    }
  }

  function remove() {
    for (const x of [body, lamp]) {
      if (!x) continue;
      group.remove(x);
      x.dispose();
    }
    body = lamp = null;
  }

  return {
    update(alpha) {
      const s = sim.swarm;
      if (s !== shown) {
        shown = s;
        seen = 0;
        if (s) meshes(s.N);
        else remove();
      }
      if (!s) return;
      body.visible = lamp.visible = !(s.boss.arrival > 0);
      for (; seen < s.fallen; seen++) {
        if (s.fallen - seen > 40) continue; // only the latest, after a long frame
        const k = (seen % s.N) * 6;
        at.set(s.downs[k], s.downs[k + 1], s.downs[k + 2]);
        effects.pop(at, 2.5);
        effects.sparks(at, false);
      }
      const player = sim.player.flight.position;
      let n = 0, lit = 0;
      for (let i = 0; i < s.N; i++) {
        const state = s.state[i];
        if (state === 0) continue;
        at.set(s.ox[i] + (s.px[i] - s.ox[i]) * alpha, s.oy[i] + (s.py[i] - s.oy[i]) * alpha, s.oz[i] + (s.pz[i] - s.oz[i]) * alpha);
        if (state === 2 || s.thrown[i] > 0) q.setFromAxisAngle(AXIS, sim.time * 4 + i);
        else {
          dir.set(s.vx[i], s.vy[i], s.vz[i]);
          if (dir.lengthSq() < FAST * FAST) {
            if (s.shape === 'wall') dir.copy(s.way);
            else dir.copy(player).sub(at);
          }
          q.setFromUnitVectors(NOSE, dir.normalize());
        }
        body.setMatrixAt(n++, m.compose(at, q, size.setScalar(DRONE_SCALE)));
        const tell = s.tell[i];
        if (tell > 0) {
          dir.set(0, 0, -3.1 * DRONE_SCALE).applyQuaternion(q);
          lamp.setMatrixAt(lit++, m.compose(at.add(dir), q, size.setScalar(0.5 + 1.5 * tell)));
        }
      }
      body.count = n;
      lamp.count = lit;
      body.instanceMatrix.needsUpdate = lamp.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      remove();
      for (const x of [...Object.values(geos), ...Object.values(mats)]) x.dispose();
    },
  };
}
