// A Grafter's tendril and the guns it has stolen (sim/rack.js), drawn on whatever draws the ship itself: each gun a kit
// model of its own (gen/shipkit/grafter.js) in the paint of the ship it came from, on its knot, turned as the sim turns
// it; the tendril one cord from the bow, out to what it holds, taut while it pulls, then reeling the gun in, which
// swells out of the flesh or is eaten at the bow. A draw a gun, one for the cord and one for a gun on its way: none of
// them there until needed. Low leaves out only the cord's sway.
import * as THREE from 'three';
import { createKit } from '../gen/shipkit/kit.js';
import { MOUTH, STOLEN_MODELS } from '../gen/shipkit/grafter.js';
import { assembleKitShip } from './kitship.js';
import { cloakOpacity } from './ships.js';
import { restOf } from '../sim/pivots.js';
import { WORN_MOST } from '../sim/rack.js';

const REACH_TIME = 0.14;  // seconds for the cord to lash out to what it holds…
const SLIP_TIME = 0.22;   // …to come back with nothing…
const REEL_TIME = 0.5;    // …and with a gun
const SWELL_TIME = 0.55;  // a gun swells out of its knot over this
/** A stolen gun's unit, in ship radii. */
export const GUN_SIZE = 0.31;
const RINGS = 28, SIDES = 7;
const THICK = [0.17, 0.07]; // the cord's half width at the bow and the tip…
const GRIP = 0.2;         // …where it swells to hold on
const LEAST = 1.1;        // never thinner than this many pixels, so it is seen out where it holds
const SWAY = 0.03;       // how far it bellies as it flies out, times its length, and as little as a tenth of that when taut
const FLESH = new THREE.Color(0x4b2a62), VEIN = new THREE.Color(0x35b39c);

const models = new Map(); // by kind, shared by every gun of it and kept, as the kit's ships are (kitbuild.js)
function modelOf(kind) {
  let m = models.get(kind);
  if (!m) {
    const k = createKit({ fine: true });
    STOLEN_MODELS[kind](k);
    models.set(kind, m = { geometry: k.finish(), flames: null, parts: k.parts });
  }
  return m;
}

/** How large a gun stands `t` (0 to 1) into its swelling: it overshoots, and settles. */
export const swellAt = (t) => (t >= 1 ? 1 : 0.35 + 0.65 * t + 0.35 * Math.sin(Math.PI * t));

/** A stolen gun of `kind` in `palette`, sized for a ship of `radius`: `{ object, pose(pivot, kick), fade(opacity), dispose() }`. */
export function stolenGun(kind, palette, radius) {
  const { object, hull, pose } = assembleKitShip(modelOf(kind), { palette, radius: 1, flame: 1 });
  const state = { yaw: 0, pitch: 0, kick: 0 };
  let seen = 1;
  object.name = 'stolen';
  return {
    kind, object, size: GUN_SIZE * radius,
    pose(yaw, pitch, kick) {
      state.yaw = yaw;
      state.pitch = pitch;
      state.kick = kick;
      pose(state, 0);
    },
    fade(opacity) {
      if (opacity === seen) return;
      seen = opacity;
      const m = hull.material, clear = opacity < 1;
      if (m.transparent !== clear) {
        m.transparent = clear;
        m.depthWrite = !clear;
        m.needsUpdate = true;
      }
      m.opacity = opacity;
    },
    dispose() {
      object.removeFromParent();
      hull.material.dispose();
    },
  };
}

function cordMesh() {
  const n = RINGS * SIDES, geometry = new THREE.BufferGeometry(), index = [], colors = new Float32Array(n * 3);
  for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) {
    (j === 0 ? VEIN : FLESH).toArray(colors, (i * SIDES + j) * 3);
    if (i === RINGS - 1) continue;
    const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES);
    index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
  }
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true }));
  mesh.name = 'tendril';
  mesh.frustumCulled = false; // laid anew each frame from the ship to what it holds
  mesh.visible = false;
  return mesh;
}

const ease = (t) => t * t * (3 - 2 * t);
const kickOf = (since) => (since >= 0 && since < 0.3 ? 1 - since / 0.3 : 0);
const _mouth = new THREE.Vector3(), _end = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion();

/** The tendril and stolen guns of `sim`'s player, the cord under `root`; `poseOf(ship)` where a ship is drawn. */
export function createLash(sim, root, poseOf) {
  const state = sim.rack;
  const worn = Array(WORN_MOST).fill(null); // by place: { gun, of (the sim's record of it), t (its swelling) }
  const cord = { t: 0, tip: new THREE.Vector3(), from: new THREE.Vector3(), mouth: new THREE.Vector3(), mode: 'none', sway: 0 };
  let mesh = null, carried = null, clock = 0, begun = false; // begun: what it wears as it is first drawn is grown already
  const later = []; // guns taken while one is on its way

  const cordOf = () => {
    if (!mesh) root.add(mesh = cordMesh());
    return mesh;
  };
  const mouthAt = (ship, out) => out.set(...MOUTH).multiplyScalar(sim.player.radius / 3.1).applyQuaternion(ship.quaternion).add(ship.position);
  const paintOf = (paint) => paint ?? sim.player.palette;

  function drop(k) {
    worn[k]?.gun.dispose();
    worn[k] = null;
  }
  /** The gun on its way has arrived (`carried`: its event, its gun, and how far it has come, `t`). */
  function land() {
    carried?.gun.dispose();
    carried = null;
  }
  /** Whether a gun for place `k` waits its turn to come in. */
  function awaited(k) {
    for (const ev of later) if (ev.place === k) return true;
    return false;
  }
  function reel(ev) {
    carried = { ev, t: 0, gun: stolenGun(ev.kind, paintOf(ev.paint), sim.player.radius) };
    root.add(carried.gun.object);
  }

  if (sim.ship.rack) { // made ready with the sector, not in the fight
    cordOf();
    Object.keys(STOLEN_MODELS).forEach(modelOf);
  }

  return {
    /** Whether the tendril is out of the bow. */
    get out() { return cord.mode !== 'none'; },
    /** The sim's `gunTaken` event: its gun comes in along the cord. */
    taken(ev) {
      if (carried) later.push(ev);
      else reel(ev);
    },
    sync(ship, dt, quality) {
      const p = sim.player, guns = sim.ship.rack && p.alive && ship ? state.guns : null;
      if (!guns && cord.mode === 'none' && !worn.some(Boolean)) return;
      clock += dt;
      if (carried && guns && (carried.t += dt / (later.length ? REEL_TIME / 2 : REEL_TIME)) >= 1) {
        land();
        if (later.length) reel(later.shift());
      }
      // The cord: out to its prey (a gun still on its way comes in without it), in with a gun, or back with nothing.
      const prey = guns && state.prey;
      if (!guns) {
        land();
        later.length = 0;
        cord.mode = 'none';
      } else if (prey) {
        if (cord.mode !== 'hold') {
          cord.mode = 'hold';
          cord.t = 0;
        }
        cord.t = Math.min(1, cord.t + dt / REACH_TIME);
        cord.from.copy(poseOf(prey).position);
      } else if (carried) cord.mode = 'reel';
      else if (cord.mode === 'hold') {
        cord.mode = 'slip';
        cord.t = 0;
      } else if (cord.mode === 'reel' || (cord.mode === 'slip' && (cord.t += dt / SLIP_TIME) >= 1)) cord.mode = 'none';

      const opacity = p.cloaked ? cloakOpacity(sim.time) : 1;
      for (let k = 0; k < WORN_MOST; k++) {
        const g = (guns && k < sim.ship.rack.count && guns[k]) || null, w = worn[k];
        const coming = g && (carried?.ev.place === k || awaited(k));
        if (w && (!g || (w.of !== g && !coming))) drop(k);
        if (g && !worn[k] && !coming) worn[k] = { of: g, gun: stolenGun(g.kind, paintOf(g.paint), p.radius), t: begun ? 0 : 1 };
        const now = worn[k];
        if (!now) continue;
        if (now.gun.object.parent !== ship) ship.add(now.gun.object);
        const spec = p.plan.pivots[k], at = p.pivots[k];
        now.t = Math.min(1, now.t + dt / SWELL_TIME);
        now.gun.object.position.fromArray(spec.at);
        now.gun.object.quaternion.copy(restOf(spec));
        now.gun.object.scale.setScalar(now.gun.size * swellAt(now.t));
        now.gun.pose(at.yaw, at.pitch, kickOf(sim.time - at.fired));
        now.gun.fade(opacity);
      }
      begun = Boolean(guns);
      if (cord.mode === 'none' || !ship) {
        if (mesh) mesh.visible = false;
        return;
      }
      mouthAt(ship, _mouth);
      if (carried) {
        const { place, pos } = carried.ev, { t, gun: { object: o, size } } = carried;
        if (place >= 0) _end.fromArray(p.plan.pivots[place].at).applyQuaternion(ship.quaternion).add(ship.position).lerp(_mouth, 0.3);
        else _end.copy(_mouth);
        o.position.copy(pos).lerp(_end, ease(t));
        o.quaternion.copy(ship.quaternion).multiply(_q.setFromAxisAngle(_d.set(0.4, 0.8, 0.45).normalize(), (1 - t) * 5));
        o.scale.setScalar(size * (1.1 - (place < 0 ? 0.9 : 0.6) * t * t));
        carried.gun.fade(opacity);
      }
      if (cord.mode === 'hold') cord.tip.copy(_mouth).lerp(cord.from, ease(cord.t));
      else if (cord.mode === 'reel') cord.tip.copy(carried.gun.object.position);
      else cord.tip.copy(cord.from).lerp(_mouth, ease(cord.t));
      cord.sway = quality === 'low' ? 0 : SWAY * cord.tip.distanceTo(_mouth) * (cord.mode === 'hold' ? Math.max(0.1, 1 - cord.t) : 0.5);
      cordOf().visible = true;
      mesh.material.opacity = opacity;
      cord.mouth.copy(_mouth);
    },
    /** Lay the cord for this frame's `camera`, on a canvas `heightPx` high. */
    draw(camera, heightPx) {
      if (!mesh?.visible) return;
      const at = mesh.geometry.attributes.position, wide = (2 * Math.tan((camera.fov * Math.PI) / 360)) / heightPx;
      _d.copy(cord.tip).sub(cord.mouth);
      _u.set(0, 1, 0).cross(_d);
      if (_u.lengthSq() < 1e-6) _u.set(1, 0, 0);
      _u.normalize();
      _v.crossVectors(_d, _u).normalize();
      for (let i = 0; i < RINGS; i++) {
        const t = i / (RINGS - 1), belly = Math.sin(Math.PI * t) * cord.sway;
        _p.copy(cord.mouth).addScaledVector(_d, t).addScaledVector(_u, belly * Math.sin(t * 6 - clock * 18)).addScaledVector(_v, belly * Math.cos(t * 5 - clock * 14));
        const grip = Math.max(0, 1 - Math.abs(t - 0.96) / 0.05) * (GRIP - THICK[1]);
        const r = Math.max(THICK[0] + (THICK[1] - THICK[0]) * t + grip, LEAST * wide * _p.distanceTo(camera.position));
        for (let j = 0; j < SIDES; j++) {
          const a = (2 * Math.PI * j) / SIDES + t * 9, c = Math.cos(a) * r, s = Math.sin(a) * r; // its vein winds round it
          at.setXYZ(i * SIDES + j, _p.x + _u.x * c + _v.x * s, _p.y + _u.y * c + _v.y * s, _p.z + _u.z * c + _v.z * s);
        }
      }
      at.needsUpdate = true;
    },
    dispose() {
      land();
      for (let k = 0; k < WORN_MOST; k++) drop(k);
      mesh?.removeFromParent();
      mesh?.geometry.dispose();
      mesh?.material.dispose();
      mesh = null;
    },
  };
}
