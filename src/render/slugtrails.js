// The Ricochet gun's slugs as solid streaks: each live slug's tail, the leg it leaves where its flight ended on
// something or followed a bounce, so the turn it made reads after it has gone, and a star of spikes where it turned.
// Solid (not light added to the picture, which washes to nothing over bright ice): an edge in the side's colour round a
// hot core. All of them are two instanced draws made once: nothing is made per slug or per frame. Show only.
import * as THREE from 'three';
import { ALLY_COLOR } from '../gen/palettes.js';
import { hashNoise } from './jagarcs.js';

const MAX_MARKS = 64;    // legs and spikes fading at once; past it the oldest is taken
const MAX_DRAWN = 128;   // those and the live slugs' tails
const LEG_HOLD = 0.24, SPIKE_HOLD = 0.16;
const TAIL = 26;         // a live slug's, at most: less while it has not flown that far
const SPIKES = 4, SPIKE_LONG = 9;
// A streak's half width: this much of its distance from the eye (so it holds its width on screen), never thinner than MIN.
const TAIL_WIDE = 0.005, LEG_WIDE = 0.0036, SPIKE_WIDE = 0.0036, MIN_WIDE = 0.15;
const CORE = 0.45;       // the core's share of the width
const EDGES = {
  player: new THREE.Color(0xb04c14), // copper
  enemy: new THREE.Color(0xb02634),
  wing: new THREE.Color(ALLY_COLOR).multiplyScalar(0.7),
};
const CORES = {
  player: new THREE.Color(0xffc090),
  enemy: new THREE.Color(0xff7a70),
  wing: new THREE.Color(ALLY_COLOR).lerp(new THREE.Color(0xffffff), 0.45),
};

export function createSlugTrails(scene) {
  // a tapered rod from z = 0 (thin, its old end) to z = 1 (full, its new end)
  const rod = new THREE.CylinderGeometry(1, 0.55, 1, 5, 1, false).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const layer = (name, material) => {
    const mesh = new THREE.InstancedMesh(rod, material, MAX_DRAWN);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.setColorAt(0, EDGES.player); // the colour attribute, made before the first frame
    scene.add(mesh);
    return mesh;
  };
  // the edge is the rod's far side only (BackSide), so the core shows through its middle from every side
  const edges = layer('slugTrails', new THREE.MeshBasicMaterial({ side: THREE.BackSide, toneMapped: false, fog: false }));
  const cores = layer('slugTrailCores', new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }));

  const marks = Array.from({ length: MAX_MARKS }, () => ({ age: 0, hold: 0, wide: 0, owner: 'player', from: new THREE.Vector3(), to: new THREE.Vector3() }));
  let next = 0, n = 0;
  const way = new THREE.Vector3(), back = new THREE.Vector3(), tail = new THREE.Vector3(), mid = new THREE.Vector3(), scale = new THREE.Vector3(), z = new THREE.Vector3(0, 0, 1);
  const turn = new THREE.Quaternion(), m = new THREE.Matrix4();

  function mark(from, to, owner, hold, wide) {
    const k = marks[next];
    next = (next + 1) % MAX_MARKS;
    k.age = 0;
    k.hold = hold;
    k.wide = wide;
    k.owner = owner;
    k.from.copy(from);
    k.to.copy(to);
  }

  /** The streak from `from` to `to`, `wide` of its far end's distance from `eye`, shrunk to `left` of that. */
  function streak(from, to, owner, wide, left, eye) {
    if (n >= MAX_DRAWN) return;
    way.subVectors(to, from);
    const long = way.length();
    if (long < 1e-3) return;
    turn.setFromUnitVectors(z, way.divideScalar(long));
    const r = Math.max(MIN_WIDE, to.distanceTo(eye) * wide) * left;
    m.compose(from, turn, scale.set(r, r, long));
    edges.setMatrixAt(n, m);
    edges.setColorAt(n, EDGES[owner] ?? EDGES.player);
    mid.subVectors(to, from).multiplyScalar(0.02); // the core a touch inside the edge at both ends
    m.compose(tail.copy(from).add(mid), turn, scale.set(r * CORE, r * CORE, long * 0.96));
    cores.setMatrixAt(n, m);
    cores.setColorAt(n, CORES[owner] ?? CORES.player);
    n++;
  }

  let from = null; // the eye this frame
  /** A live slug's tail, no longer than it has flown on this leg. */
  function tailOf(b) {
    if (b.kind !== 'ricochet') return;
    const long = Math.min(TAIL, b.pos.distanceTo(b.origin));
    back.copy(b.vel).normalize().multiplyScalar(-long).add(b.pos);
    streak(back, b.pos, b.owner, TAIL_WIDE, 1, from);
  }

  return {
    /**
     * A leg of a slug's flight (a record of projectiles.js `strikes`). The leg before its first bounce is left only
     * where it met something: a shot into empty space leaves no line.
     */
    leg({ from, to, owner, hit, bounced }) {
      if (hit || bounced) mark(from, to, owner, LEG_HOLD, LEG_WIDE);
    },
    /** A slug glancing off at `at`, `owner`'s: a star of spikes there, its shape the place's. */
    turned(at, owner) {
      const seed = Math.round(at.x * 7 + at.y * 13 + at.z * 29);
      for (let i = 0; i < SPIKES; i++) {
        way.set(hashNoise(seed, i * 3), hashNoise(seed, i * 3 + 1), hashNoise(seed, i * 3 + 2)).setLength(SPIKE_LONG).add(at);
        mark(way, at, owner, SPIKE_HOLD, SPIKE_WIDE);
      }
    },
    /** A frame on, seen from `eye`: every live slug's tail in `projectiles`, then the fading marks, thinning away. */
    draw(dt, eye, projectiles) {
      n = 0;
      from = eye;
      projectiles.forEachActive(tailOf);
      for (const k of marks) {
        if (k.age >= k.hold) continue;
        streak(k.from, k.to, k.owner, k.wide, 1 - (k.age / k.hold) ** 2, eye);
        k.age += dt;
      }
      for (const mesh of [edges, cores]) {
        mesh.count = n;
        mesh.visible = n > 0;
        if (n === 0) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of [edges, cores]) {
        scene.remove(mesh);
        mesh.material.dispose();
        mesh.dispose();
      }
      rod.dispose();
    },
  };
}
