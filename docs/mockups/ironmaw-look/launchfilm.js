// The chosen Ironmaw at its work, for the film: the shuttle drops three blades into the right launcher's rail, they spin
// up, leave in a quick burst and fly dead straight (one past your ship, one into a rock), and the launcher loads again.
// `attack.set(t)` stands everything at second `t`.
import * as THREE from 'three';
import { drawn } from './build.js';
import { blade, bladeEdges, bladeHub, RACK, rackAt, rail, RAIL, shuttle } from './chosen.js';

export const LONG = 10;
const UNIT = 10, Y = new THREE.Vector3(0, 1, 0);
const clamp = (v) => Math.min(1, Math.max(0, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const rnd = (i, s = 0) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
const world = (p) => new THREE.Vector3(...p).multiplyScalar(UNIT);
const glowing = (o = {}) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, ...o });

/** A blade's speed off the muzzle, in the world's units a second. It never changes. */
const SPEED = 170;
/** The blades the shuttle takes, in order: when it starts for each, and the slot of the rail it drops it in. */
const LOADS = [[0.2, 0], [0.95, 1], [1.7, 2], [6.3, 0], [7.15, 1], [8.0, 2]];
const CARRY = 0.6;
/** The burst: when each of the three starts down the rail, and how far out the rail has turned to lay it. */
const SHOTS = [[3.9, 0.46], [4.3, 0.23], [4.7, 0.34]];
/** The blade that bites, and how far off the muzzle the rock is. */
const BITER = 1, ROCK = 180, ROCK_SIZE = 11;

/** `group`: the ship's; `ship`: its hull without rails and racked blades, as geometry; `paint(kitGeometry)`, `material`. */
export function createAttack({ group, ship, paint, material }) {
  const part = (draw) => { const m = new THREE.Mesh(paint(drawn('v2', 0, { only: draw }).geo), material); m.frustumCulled = false; return m; };
  const hull = new THREE.Mesh(ship, material);
  hull.frustumCulled = false;
  group.add(hull);
  material.userData.u.uFire.value = 1.15;
  const body = part((k) => blade(k, [0, 0, 0], { edges: false, hub: false })).geometry, hub = part((k) => bladeHub(k, [0, 0, 0])).geometry, edge = part((k) => bladeEdges(k, [0, 0, 0])).geometry;
  const disc = () => {
    // Its cutters' own steel, which takes a dull heat in flight, so all three show against the dark.
    const steel = new THREE.MeshStandardMaterial({ color: 0x5d646e, metalness: 0.3, roughness: 0.55 });
    const m = new THREE.Mesh(body, steel), hot = new THREE.MeshStandardMaterial({ color: 0xc4cad0, metalness: 0.35, roughness: 0.45, emissive: 0x000000 });
    const rim = new THREE.Mesh(edge, hot);
    m.frustumCulled = rim.frustumCulled = false;
    const axle = new THREE.Mesh(hub, material);
    axle.frustumCulled = false;
    m.add(rim, axle);
    group.add(m);
    return { m, hot, steel };
  };
  const warm = (d, h) => d.steel?.emissive.setRGB(0.2 * h, 0.045 * h, 0.008 * h);
  const heat = (d, h) => d.hot.emissive.setRGB(0.16 * (1 - h) + 1.05 * h, 0.18 * (1 - h) + 0.24 * h * h, 0.2 * (1 - h) + 0.02 * h); // cold edges still catch the bay's light

  const sides = [1, -1].map((s) => {
    const at = world(RAIL.pivot(s)), turn = new THREE.Group(), slide = part((k) => rail(k, s));
    slide.position.copy(at).negate();
    turn.position.copy(at);
    const kick = new THREE.Group();
    kick.add(slide);
    turn.add(kick);
    group.add(turn);
    const claw = part((k) => shuttle(k, s));
    group.add(claw);
    const racked = Array.from({ length: RACK.length }, (_, i) => { const d = disc(); d.m.position.copy(world(rackAt(s, i))); return d; });
    return { s, at, turn, kick, claw, racked };
  });
  const right = sides[0];
  /** Where the rail's blades lie: `slot` along it, the rail out at `yaw` and kicked back `back`. */
  const along = (yaw) => new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
  const inRail = (slot, yaw, run = 0) => right.at.clone().addScaledVector(along(yaw), -RAIL.queue[slot] * UNIT + run);

  // Trails: a thin line of heat behind each flying blade, brightest at the blade.
  const tail = new THREE.CylinderGeometry(1, 0.15, 1, 6, 8, true).translate(0, -0.5, 0);
  const colours = [];
  for (let i = 0; i < tail.attributes.position.count; i++) { const k = (1 + tail.attributes.position.getY(i)) ** 2.2; colours.push(1.5 * k, 0.42 * k * k, 0.06 * k * k); }
  tail.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const trails = SHOTS.map(() => { const m = new THREE.Mesh(tail, new THREE.MeshBasicMaterial(glowing({ vertexColors: true, side: THREE.DoubleSide }))); m.frustumCulled = false; group.add(m); return m; });

  // The heat round each blade in flight: a small glow, so a blade shows at a distance without being drawn bigger.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const paintOn = canvas.getContext('2d'), fade = paintOn.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const [at, a] of [[0, 0.9], [0.3, 0.35], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
  paintOn.fillStyle = fade;
  paintOn.fillRect(0, 0, 64, 64);
  const sprite = new THREE.CanvasTexture(canvas);
  const halos = SHOTS.map(() => { const m = new THREE.Sprite(new THREE.SpriteMaterial(glowing({ map: sprite, color: 0x431a05 }))); m.scale.setScalar(12); group.add(m); return m; });
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(glowing()), 110);
  const stone = new THREE.MeshStandardMaterial({ color: 0x5e564d, roughness: 1, flatShading: true });
  const rough = (seed) => {
    const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(0.72 + 0.5 * rnd(Math.round(v.x * 30) + 97 * Math.round(v.y * 30) + 991 * Math.round(v.z * 30), seed));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const muzzle = right.at.clone().addScaledVector(along(SHOTS[BITER][1]), -RAIL.muzzle * UNIT);
  const way = along(SHOTS[BITER][1]), where = muzzle.clone().addScaledVector(way, ROCK);
  const rock = new THREE.Mesh(rough(3), stone);
  rock.position.copy(where);
  rock.scale.setScalar(ROCK_SIZE);
  group.add(rock);
  const chunks = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(rough(i + 7), stone); group.add(m); return m; });
  const shards = [0, 1, 2].map(() => disc());
  sparks.frustumCulled = false;
  group.add(sparks);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const X = new THREE.Vector3(1, 0, 0);
  /** A blade flat in the rail's own plane, rolled `angle` about its axle. */
  const lie = (mesh, yaw, angle) => mesh.quaternion.setFromAxisAngle(Y, -yaw).multiply(Q.setFromAxisAngle(X, -angle));
  /** How far a blade in slot `slot` has run, `age` seconds after it starts: an even push to the muzzle, then free. */
  const run = (slot, age) => {
    const length = (RAIL.queue[slot] - RAIL.muzzle) * UNIT, push = (2 * length) / SPEED;
    return age < push ? length * (age / push) ** 2 : length + SPEED * (age - push);
  };
  const exits = SHOTS.map(([t], slot) => t + (2 * (RAIL.queue[slot] - RAIL.muzzle) * UNIT) / SPEED);
  const bite = exits[BITER] + (ROCK - ROCK_SIZE * 0.8) / SPEED, broken = bite + 0.22;
  const spinUp = (t) => { const k = span(t, 2.4, 3.8); return 14 * (Math.max(0, t - 3.8) + (1.4 / 3) * k ** 3); };

  function set(t) {
    // The rail lays each shot before it goes: at rest while loading, out to the first, then to the next.
    let yaw = RAIL.rest;
    [[2.6, 3.6], [4.12, 4.3], [4.52, 4.7], [5.4, 6.2]].forEach(([a, b], i) => { yaw += ((SHOTS[i]?.[1] ?? RAIL.rest) - yaw) * smooth(span(t, a, b)); });
    let kick = 0;
    for (const e of exits) if (t > e - 0.04) kick += 0.3 * UNIT * clamp((t - e + 0.04) / 0.04) * Math.exp(-Math.max(0, t - e) * 11);
    for (const side of sides) {
      const a = side.s > 0 ? yaw : RAIL.rest;
      side.turn.rotation.set(0, -side.s * a, 0);
      side.kick.position.set(0, 0, side.s > 0 ? kick : 0);
      side.claw.position.copy(world([side.s * 5.6, 0, 1.5]));
      side.racked.forEach((d, i) => { d.m.visible = true; d.m.position.copy(world(rackAt(side.s, i))); d.m.quaternion.identity(); heat(d, 0); warm(d, 0); });
    }
    // The feed: out of the rack, to the port's height, forward through it into the rail; the shuttle goes back empty.
    LOADS.forEach(([start, slot], i) => {
      const k = (t - start) / CARRY;
      if (k < 0) return;
      const d = right.racked[i], from = world(rackAt(1, i)), out = from.clone().setX(right.at.x), port = out.clone().setY(0);
      const home = inRail(slot, k < 1 ? RAIL.rest : yaw);
      const p = k < 0.18 ? from.clone().lerp(out, smooth(k / 0.18)) : k < 0.42 ? out.clone().lerp(port, smooth(span(k, 0.18, 0.42))) : port.clone().lerp(home, smooth(span(k, 0.42, 1)));
      d.m.position.copy(p);
      if (k < 1) { right.claw.position.copy(p); return; }
      if (k < 1.25) right.claw.position.copy(home).lerp(world([5.6, 0, 1.5]), smooth(span(k, 1, 1.25)));
      if (i < SHOTS.length) return; // fired ones are flown below
      lie(d.m, yaw, 0);
    });
    // Spin up, burst and flight. Each keeps the heading it left on: no curve, no slowing.
    SHOTS.forEach(([start, out], n) => {
      const d = right.racked[n], trail = trails[n], age = t - start;
      trail.visible = halos[n].visible = false;
      if (t < 2.4) return;
      const gone = age >= 0;
      heat(d, smooth(span(t, 2.6, 3.9)));
      warm(d, smooth(span(t, 2.6, 3.9)));
      lie(d.m, gone ? out : yaw, spinUp(t));
      if (!gone) { d.m.position.copy(inRail(n, yaw)); d.m.position.addScaledVector(along(yaw), -kick); return; }
      const far = run(n, age);
      d.m.position.copy(inRail(n, out, far));
      if (n === BITER && t >= bite) {
        d.m.position.copy(inRail(n, out, run(n, bite - start) + 4 * span(t, bite, broken)));
        d.m.visible = t < broken;
      }
      const length = Math.min(62, Math.max(0, far - (RAIL.queue[n] - RAIL.muzzle) * UNIT)) * (n === BITER ? 1 - span(t, bite, bite + 0.15) : 1);
      halos[n].visible = d.m.visible;
      halos[n].position.copy(d.m.position);
      trail.visible = length > 1;
      trail.position.copy(d.m.position).addScaledVector(along(out), -0.3 * UNIT);
      trail.quaternion.setFromUnitVectors(Y, along(out));
      trail.scale.set(1.05, length, 1.05);
    });
    // The rock: bitten, cracked apart, the pieces carried on the way the blade was going.
    const since = t - broken;
    rock.visible = since < 0;
    rock.rotation.set(0.3 * t, 0.2 * t, 0);
    chunks.forEach((m, i) => {
      m.visible = since >= 0;
      if (!m.visible) return;
      const off = new THREE.Vector3(rnd(i, 1) - 0.5, rnd(i, 2) - 0.5, rnd(i, 3) - 0.5).normalize();
      m.position.copy(where).addScaledVector(off, ROCK_SIZE * 0.5 + since * (8 + 22 * rnd(i, 4))).addScaledVector(way, since * (7 + 14 * rnd(i, 5)));
      m.rotation.set(since * 4 * rnd(i, 6), since * 4 * rnd(i, 7), i);
      m.scale.setScalar(ROCK_SIZE * (i < 4 ? 0.42 : 0.16 + 0.12 * rnd(i, 8)));
    });
    shards.forEach(({ m, hot }, i) => {
      m.visible = since >= 0;
      if (!m.visible) return;
      const off = new THREE.Vector3(rnd(i, 11) - 0.5, rnd(i, 12) - 0.2, rnd(i, 13) - 0.5).normalize();
      m.position.copy(where).addScaledVector(way, -ROCK_SIZE + 10 * since).addScaledVector(off, 26 * since);
      m.rotation.set(9 * since + i, 7 * since, i * 2);
      m.scale.setScalar(0.55);
      heat({ hot }, 1 - span(since, 0, 1.6));
    });
    // Sparks: at the rail as it spins up, at the muzzle as each leaves, off the rock as the blade bites.
    for (let i = 0; i < 110; i++) {
      let born, from, v, life, long = 5;
      const toss = new THREE.Vector3(rnd(i, 3) - 0.5, rnd(i, 4) - 0.5, rnd(i, 5) - 0.5);
      if (i < 36) { const n = i % 3; born = 3.0 + rnd(i, 1) * 0.85; life = 0.22; from = inRail(n, yaw).add(new THREE.Vector3(1.6, -3.5, 0)); v = along(yaw).multiplyScalar(-34).add(toss.multiplyScalar(16)); long = 3; }
      else if (i < 63) { const n = i % 3; born = exits[n] + rnd(i, 1) * 0.04; life = 0.3; from = right.at.clone().addScaledVector(along(SHOTS[n][1]), -RAIL.muzzle * UNIT); v = along(SHOTS[n][1]).multiplyScalar(50).add(toss.multiplyScalar(60)); }
      else { born = bite + rnd(i, 1) * 0.2; life = 0.45; from = where.clone().addScaledVector(way, -ROCK_SIZE * 0.85); v = way.clone().multiplyScalar(-30).add(toss.multiplyScalar(150)); long = 7; }
      const age = t - born;
      if (age < 0 || age > life) { sparks.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
      P.copy(from).addScaledVector(v, age);
      Q.setFromUnitVectors(Y, v.clone().normalize());
      sparks.setMatrixAt(i, M.compose(P, Q, S.set(0.35, long * (1 - age / life), 0.35)));
      sparks.setColorAt(i, C.setRGB(1.5, 0.75 - 0.6 * (age / life), 0.2 - 0.19 * (age / life)));
    }
    sparks.instanceMatrix.needsUpdate = true;
    if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;
  }
  return { set };
}
