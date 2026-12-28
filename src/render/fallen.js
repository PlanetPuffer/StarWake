// The big ships a fleet battle leaves burning where they fell (the fleet war design, §3): the last MAX_FALLEN frigates,
// gunboats and larger, each the largest chunks of its own cut hull (see wreckage.js), broken apart and askew, its rents
// glowing, burning from the breaks and trailing smoke (see wreckfire.js). It tumbles as it falls and comes to rest across
// the way it flew: nose on, its fire and smoke would stream off its tail and pass for an engine's. The bigger the ship,
// the more of it stays and the more it burns. Scenery: nothing meets them, and the sim keeps nothing of them. One draw
// each and one for all their fire; the oldest shrinks away as a new one falls, as does one a capital flies into. A vehicle
// that attacked your base is left so too, for a while, lying where it was shot (LIES), a dropship where it comes down,
// and a ship shot down over two armies, which burns all the way (DOWN).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullGap } from '../sim/boss.js';
import { BIG_WRECK, HULK_DRAG, HULK_FADE, HULK_MOMENTUM } from '../sim/wreck.js';
import { burntMaterial } from './burnt.js';
import { createWreckFire } from './wreckfire.js';

export const MAX_FALLEN = 12;
const GAP = 0.6;                   // its chunks lie this share further apart than they were…
const ASKEW = [0.25, 0.6];         // …each turned this far out of line (rad)
const TUMBLE = [1.2, 1.9];         // it turns this far as it falls (rad), until it lies across the way it flew…
const SETTLE = 0.7;                // …slowing by this (per second); and all the while it rolls
const SPIN = [0.02, 0.08];         // about that way, this slowly (rad/s), so it stays across it
const RENT = 3.5;                  // its plate's glowing rents, one to a few cells this wide (units)
const FILL = 0.34;                 // what it gives off of its own, by which its torn shape reads against the dark
// By its size, from the least that stays (BIG_WRECK) to half as much again:
const PIECES = [3, 4];             // the chunks of it that stay…
const HEARTHS = [5, 7];            // …the places it burns at, one at each break first…
const TONGUES = 3;                 // …with this many tongues of flame each…
const TONGUE = [1, 1.35];          // …this long, by its size, the longest of them…
const TRAIL = [150, 230];          // …and its smoke's length (units)
const SCATTER = 0.22;              // a hearth's tongues stand this far about it, by the ship's size
const HEAT = 0.55;                 // the plate glows this far round a hearth, by the ship's size
/** One of an attacker's vehicles lies where it was shot: its chunks this little further apart and out of line, burning at this many places, its smoke this long (units); then it shrinks away after this long (s), before the next squad comes by; one that is `lasting` (a command crawler) never does. */
const LIES = { gap: 0.3, askew: [0.15, 0.4], hearths: 3, trail: 46, tongue: 0.5, for: 26 };
/** …and a ship shot down over a battle falls so: it burns with a long trail behind it, rolls about its way this fast (rad/s), and is gone after so long (s), its smoke on the ground so long. */
const DOWN = Object.freeze({ trail: 130, tongue: 1.1, roll: [0.7, 1.8], lies: 40, smokes: 70 });
const LARGE = 30;                  // one bigger than this that lies on your base's ground glows only close about its hearths
const FALLS = 22;                  // a dropship shot down in the air falls this fast (u/s²), and strikes the ground
const STOOD = 1, LEVELS = 1.2;     // …one this near it as it was shot stood there already (units); it rights itself this fast as it falls (a second)
const STILL = 4;                   // slower than this as it fell (u/s), its smoke streams up instead of behind it

const UP = new THREE.Vector3(0, 1, 0), _turn = new THREE.Quaternion(), _p = new THREE.Vector3(), _axis = new THREE.Vector3(), _none = new THREE.Quaternion(), _stands = new THREE.Matrix4();

/** Of some corners of `geometry` drawn by lot, the one `score` rates least. */
function corner(geometry, score) {
  const at = geometry.attributes.position, best = new THREE.Vector3();
  let least = Infinity;
  for (let i = 0; i < 40; i++) {
    const s = score(_p.fromBufferAttribute(at, Math.floor(Math.random() * at.count)));
    if (s < least) { least = s; best.copy(_p); }
  }
  return best;
}

const range = ([lo, hi]) => lo + Math.random() * (hi - lo);
const between = ([lo, hi], k) => lo + (hi - lo) * k;

/** `geometry` moved up or down till its lowest corner is at `y`. */
function lower(geometry, y) {
  const { array } = geometry.attributes.position;
  let least = Infinity;
  for (let i = 1; i < array.length; i += 3) least = Math.min(least, array[i]);
  for (let i = 1; i < array.length; i += 3) array[i] += y - least;
}

/** How near each corner of `geometry` is to a hearth, 1 at one to 0 away from all, as its `heat` (see burnt.js). */
function heated(geometry, hearths, reach) {
  const at = geometry.attributes.position, heat = new Float32Array(at.count);
  for (let i = 0; i < at.count; i++) {
    let near = Infinity;
    _p.fromBufferAttribute(at, i);
    for (let k = 0; k < hearths.length; k++) near = Math.min(near, hearths[k].distanceToSquared(_p));
    heat[i] = Math.exp(-near / reach ** 2);
  }
  geometry.setAttribute('heat', new THREE.BufferAttribute(heat, 1));
}

/**
 * The fallen under `group`, lit by the star at `sun`: `add(id, pieces, wreck, pos, size)` leaves ship `id`'s, `size`
 * across, of its `pieces` (`{ geometry, center, reach }`, in its frame) in an `explode` event's `wreck` at `pos`, and
 * returns those it did not keep; `raise(id)` takes one away at once; `update(dt, capitals, quality)`;
 * `count`; `struck`, those that came down on the ground this frame, each `{ pos, size }`; `dispose()`. `also`: what else burns with them, in the one draw (its `fires` each frame, of `most` tongues and trails).
 */
export function createFallen(group, sun, also = { fires: [], most: 0 }) {
  const material = burntMaterial(RENT, { fill: FILL, heat: true });
  // Shown to the view's compile from the start (hidden), so the first to fall compiles nothing mid-fight.
  const swatch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  const corners = swatch.geometry.attributes.position.count;
  swatch.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(corners * 3).fill(1), 3));
  swatch.geometry.setAttribute('heat', new THREE.BufferAttribute(new Float32Array(corners), 1));
  swatch.visible = false;
  group.add(swatch);
  // One more than stay, as the oldest goes while the newest comes; and more than one may be going.
  const fire = createWreckFire(group, (MAX_FALLEN + 4) * (HEARTHS[1] * TONGUES + 2) + also.most, sun);
  const all = [], burning = []; // oldest first; and all that burns this frame
  const struck = []; // those that came down on the ground this frame, `{ pos, size }`
  let looked = 0, time = 0;

  function drop(i) {
    const [f] = all.splice(i, 1);
    group.remove(f.mesh);
    f.mesh.geometry.dispose();
  }

  /** One that lies `f.drops` under its middle comes down on the ground, level, and stays: struck once, and never if it stood there. */
  function fall(f, dt, ground) {
    if (!ground) return;
    const p = f.mesh.position;
    f.down ??= p.y - f.drops - ground(p.x, p.z) < STOOD;
    if (f.down) return;
    f.vel.y -= FALLS * dt;
    p.addScaledVector(f.vel, dt);
    if (f.falls) { // nose down along its curve, rolling, its fire and smoke behind it
      f.way.copy(f.vel).normalize();
      f.wind.copy(f.way).negate();
      f.mesh.quaternion.premultiply(_turn.setFromAxisAngle(f.way, f.spin * dt)).premultiply(_turn.setFromUnitVectors(_p.set(0, 0, -1).applyQuaternion(f.mesh.quaternion), f.way).slerp(_none, 1 - Math.min(1, dt)));
    } else f.mesh.quaternion.slerp(f.level, 1 - Math.exp(-LEVELS * dt));
    const rests = ground(p.x, p.z) + f.drops;
    if (p.y > rests) return;
    p.y = rests;
    f.mesh.quaternion.copy(f.level);
    f.down = true;
    if (f.falls) {
      f.wind.set(0.3, 1, 0.2).normalize();
      for (const t of f.trails) t.long = DOWN.smokes;
      for (const t of f.tongues) t.long *= 0.6;
    }
    struck.push({ pos: p.clone(), size: f.size });
  }

  return {
    get count() { return all.length; },
    struck,
    add(id, pieces, wreck, pos, size) {
      const big = Math.min(1, Math.max(0, (size / BIG_WRECK - 1) * 2)), lies = wreck.lies ?? null;
      const kept = [...pieces].sort((a, b) => b.reach - a.reach).slice(0, Math.round(between(PIECES, big)));
      if (!kept.length) return pieces; // nothing of it was drawn
      for (const { geometry: g, center } of kept) {
        const by = 1 + (lies === null ? GAP : LIES.gap);
        g.applyMatrix4(_stands.makeRotationFromQuaternion(_turn.setFromAxisAngle(_axis.randomDirection(), range(lies === null ? ASKEW : LIES.askew))).setPosition(center.x * by, center.y * by, center.z * by));
        if (lies !== null) lower(g, -lies);
      }
      const hearths = kept.map(({ geometry: g }) => corner(g, (p) => p.lengthSq())); // where it broke: each chunk's corner nearest the ship's middle
      const geometry = mergeGeometries(kept.map((p) => p.geometry));
      for (const { geometry: g } of kept) g.dispose();
      while (hearths.length < (lies === null ? Math.round(between(HEARTHS, big)) : LIES.hearths)) { // the rest, far from those
        hearths.push(corner(geometry, (p) => -Math.min(...hearths.map((h) => h.distanceToSquared(p)))));
      }
      heated(geometry, hearths, (lies !== null && size > LARGE ? HEAT * 0.4 : HEAT) * size);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'fallen';
      mesh.position.copy(pos);
      mesh.quaternion.copy(wreck.quaternion);
      group.add(mesh);
      const speed = wreck.velocity.length(), way = new THREE.Vector3().randomDirection();
      if (speed > STILL) way.copy(wreck.velocity).divideScalar(speed);
      const rests = lies === null ? { vel: wreck.velocity.clone().multiplyScalar(HULK_MOMENTUM), spin: range(SPIN), tumble: range(TUMBLE) * SETTLE, left: Infinity } : { vel: wreck.velocity.clone(), spin: wreck.falls ? range(DOWN.roll) * (Math.random() < 0.5 ? -1 : 1) : 0, tumble: 0, left: wreck.lasting ? Infinity : wreck.falls ? DOWN.lies : LIES.for, falls: wreck.falls === true };
      all.push({
        id, mesh, lasting: wreck.lasting === true, ...rests, level: lies === null ? null : new THREE.Quaternion().setFromUnitVectors(_p.set(0, 1, 0).applyQuaternion(wreck.quaternion), UP).multiply(wreck.quaternion), down: null, size, drops: lies === null ? null : lies, way, over: new THREE.Vector3().randomDirection().cross(way).normalize(), age: 0,
        wind: speed > STILL && lies === null ? way.clone().negate() : new THREE.Vector3(0.3, 1, 0.2).normalize(),
        tongues: hearths.flatMap((h) => Array.from({ length: TONGUES }, (_, k) => ({
          at: new THREE.Vector3().randomDirection().multiplyScalar(k ? SCATTER * size : 0).add(h),
          out: h.clone().normalize(), long: size * (lies === null ? between(TONGUE, big) : wreck.falls ? DOWN.tongue : LIES.tongue) * (k ? 0.45 + 0.35 * Math.random() : 1), seed: Math.random(),
        }))),
        trails: hearths.slice(0, big > 0.5 && lies === null ? 2 : 1).map((h, k) => ({ at: h, long: (lies === null ? between(TRAIL, big) : wreck.falls ? DOWN.trail : LIES.trail) * (k ? 0.65 : 1), seed: Math.random() })),
      });
      let over = all.length - MAX_FALLEN;
      for (const f of all) if (over > 0 && !f.lasting) { f.left = Math.min(f.left, HULK_FADE); over--; }
      return pieces.filter((p) => !kept.includes(p));
    },
    raise(id) {
      const i = all.findIndex((f) => f.id === id);
      if (i >= 0) drop(i);
    },
    /** A frame `dt` on over the ground `ground(x, z)` (null: space). */
    update(dt, capitals, quality, ground = null) {
      struck.length = 0;
      time += dt;
      material.userData.time.value = time % 1000;
      if (all.length) {
        const next = all[looked++ % all.length]; // one a frame looked at
        if (next.left === Infinity) for (const c of capitals) if (c.alive && hullGap(c, next.mesh.position) < 0) next.left = HULK_FADE;
      }
      for (let i = all.length - 1; i >= 0; i--) {
        const f = all[i], { mesh } = f;
        f.left -= dt;
        if (f.left <= 0) {
          drop(i);
          continue;
        }
        f.age += dt;
        if (f.drops !== null) {
          fall(f, dt, ground);
          mesh.scale.setScalar(Math.min(1, f.left / HULK_FADE));
          continue;
        }
        mesh.position.addScaledVector(f.vel.multiplyScalar(Math.exp(-HULK_DRAG * dt)), dt);
        mesh.quaternion.premultiply(_turn.setFromAxisAngle(f.over, (f.tumble *= Math.exp(-SETTLE * dt)) * dt));
        mesh.quaternion.premultiply(_turn.setFromAxisAngle(f.way, f.spin * dt));
        f.over.applyQuaternion(_turn); // the tumble rolls with it
        mesh.scale.setScalar(Math.min(1, f.left / HULK_FADE));
      }
      burning.length = 0;
      burning.push(...all, ...also.fires);
      fire.sync(burning, time, quality);
    },
    dispose() {
      while (all.length) drop(0);
      fire.dispose();
      group.remove(swatch);
      swatch.geometry.dispose();
      material.dispose();
    },
  };
}
