// The burners' fire (see sim/landingforce.js): tongues of flame from the mouths of a standing burner's head (shipkit/burners.js
// `flame`), down to the living ground ahead of it, and which way that head is turned. The ground they burn is the ground's own shader (see grounddetail.js).
import * as THREE from 'three';
import { GROUND } from '../gen/shipkit/ground.js';

const MOUTHS = 2;         // the most a burner has
export const TONGUES = 2; // from each, one inside the other
const ROOT = 0.17, FULL = 0.6; // a tongue is this much of its full width where it leaves, and is at its fullest this far along
const INNER = 0.6;        // the inner tongue's size, and how steeply it goes down, of the outer's
const TURN = 0.7, LAY = 1.5, EASE = 3; // the head's turning: at most this fast (radians a second), this fast for each radian it is off, easing to it so
const SWEEP = 0.45, SWAY = 0.5; // with no nest left it swings to and fro: how fast at most, and how often
const HOT = new THREE.Color(1.5, 0.62, 0.13), EDGE = new THREE.Color(0.9, 0.13, 0.01);

const ROAR_REACH = 420; // a burner's fire is heard from this near it

/** How loud the nearest standing burner's fire is at `position`, 0 to 1. */
export function burnerRoar(sim, position) {
  let loud = 0;
  for (const e of sim.enemies) {
    if (e.alive && e.role === 'burner') loud = Math.max(loud, 1 - e.flight.position.distanceTo(position) / ROAR_REACH);
  }
  return loud * loud;
}

const turned = new WeakMap(); // each burner's head: its yaw, how fast that changes, and the nest it burns
/** Which way `ship`'s head is turned, 0 straight ahead, as its fire is. */
export const burnerYaw = (ship) => turned.get(ship)?.yaw ?? 0;

const _to = new THREE.Vector3(), _back = new THREE.Quaternion();
/** The living nest nearest burner `e`: the one its fire, which spreads evenly round it, has been burning longest or reaches next. */
function nestFor(e, enemies) {
  let best = null, near = Infinity;
  for (const nest of enemies) {
    if (!nest.nest || !nest.alive) continue;
    const a = nest.flight.position, b = e.flight.position, d = Math.hypot(a.x - b.x, a.z - b.z) - nest.plan.radius;
    if (d < near) [best, near] = [nest, d];
  }
  return best;
}
/** Turns burner `e`'s head on by `dt`, at `time`. */
function turnHead(e, enemies, time, dt) {
  let head = turned.get(e);
  if (!head) turned.set(e, head = { yaw: 0, rate: 0, nest: null });
  if (!head.nest?.alive) head.nest = nestFor(e, enemies);
  let rate = SWEEP * Math.cos(time * SWAY + e.id);
  if (head.nest) {
    _to.copy(head.nest.flight.position).sub(e.flight.position).applyQuaternion(_back.copy(e.flight.quaternion).invert());
    const off = Math.atan2(-_to.x, -_to.z) - head.yaw;
    rate = THREE.MathUtils.clamp(Math.atan2(Math.sin(off), Math.cos(off)) * LAY, -TURN, TURN); // (the short way round)
  }
  head.rate += (rate - head.rate) * Math.min(1, EASE * dt);
  head.yaw += head.rate * dt;
  return head.yaw;
}

/** A tongue along +Z from the origin, a unit long and one wide at its fullest: no wider than its mouth where it leaves, hot there and fading to nothing (it is added to what is behind it). */
export function tongueGeometry() {
  const geo = new THREE.ConeGeometry(0.5, 1, 8, 6, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const at = geo.attributes.position, color = new Float32Array(at.count * 3), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i), rise = Math.min(1, z / FULL), fall = Math.max(0, (z - FULL) / (1 - FULL));
    const swell = (ROOT + (1 - ROOT) * Math.sin(rise * Math.PI / 2)) * Math.sqrt(Math.max(0, 1 - fall * fall));
    const across = Math.hypot(at.getX(i), at.getY(i)) || 1;
    at.setXY(i, at.getX(i) / across * 0.5 * swell, at.getY(i) / across * 0.5 * swell);
    c.copy(HOT).lerp(EDGE, Math.min(1, z * 1.6)).multiplyScalar((1 - z) ** 1.3).toArray(color, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geo;
}

/** The flames of `sim`'s burners (at most `burners` standing at once), in `root`: one draw while any stands, none otherwise. */
export function createBurnerFlames(sim, root, burners) {
  const most = burners * MOUTHS * TONGUES;
  const geometry = tongueGeometry();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const flames = new THREE.InstancedMesh(geometry, material, most);
  flames.frustumCulled = false; // they stand all over the ground
  flames.count = 0;
  root.add(flames);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3();
  const FORWARD = new THREE.Vector3(0, 0, 1);
  let last = null;
  return {
    update(time) {
      const dt = last === null ? 0 : THREE.MathUtils.clamp(time - last, 0, 0.1);
      last = time;
      let n = 0;
      for (const e of sim.enemies) {
        if (!e.alive || e.role !== 'burner') continue;
        const { position, quaternion } = e.flight, { foot, reach, flame } = GROUND[e.plan.design], scale = e.plan.radius / reach;
        const yaw = turnHead(e, sim.enemies, time, dt), sin = Math.sin(yaw), cos = Math.cos(yaw);
        for (let k = 0; k < flame.mouths.length; k++) {
          const [x, y, far] = flame.mouths[k], z = far - flame.turnsAt;
          _p.set(x * cos + z * sin, y - foot, flame.turnsAt + z * cos - x * sin).multiplyScalar(scale).applyQuaternion(quaternion).add(position);
          for (let j = 0; j < TONGUES; j++) {
            const lick = 0.72 + 0.18 * Math.sin(time * 23 + k * 2.1 + j * 1.3 + e.id) + 0.1 * Math.sin(time * 41 + k * 3.7); // (at most 1)
            const size = j ? INNER : 1, dips = flame.dips * size, wide = flame.wide / ROOT * scale * size * (0.75 + 0.25 * lick);
            _d.set(-sin * Math.cos(dips), -Math.sin(dips), -cos * Math.cos(dips)).applyQuaternion(quaternion);
            _q.setFromUnitVectors(FORWARD, _d);
            _s.set(wide, wide, flame.long * scale * size * lick);
            flames.setMatrixAt(n++, _m.compose(_p, _q, _s));
          }
        }
      }
      flames.count = n;
      flames.visible = n > 0;
      if (n > 0) flames.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      flames.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
