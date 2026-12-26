// The Organ's guards as its sound sets them off (docs/superpowers/specs/2026-12-25-organ-design.md, "Ringing"): pale bars that
// leave a guard's edges and fade, for as long as it rings; and your own ship's, while your hull rings and the next bites deeper (sim/organfront.js RINGING). One draw for all of them, and nothing made a frame.
import * as THREE from 'three';
import { GUARD, RING } from '../gen/warships/organguards.js';
import { calm as askedCalm } from './playership.js';

const MOST = 6, WAVES = 3;                     // guards in the air at once (sim/organwave.js), and bars that follow each other off an edge
const RATE = 2.6, OUT = [0.2, 1.7], WIDE = 0.1; // how often one leaves (a second), from how far off its edge to how far, and how thick (a guard's drawn units)
const BRIGHT = 0.75, DIES = 0.8;               // at its brightest; it dies away over its last so many seconds
const COLOR = new THREE.Color(0xd8efff);

const Y = new THREE.Vector3(0, 1, 0);
const EDGE = 15; // numbers to an edge: its bar's turn and size (nine, a column at a time), its middle, and the way it leaves
/** `edges` of a ship as their bars stand, in its own frame, `u` times as big, each bar `wide` thick. */
const barsOf = (edges, u, wide = WIDE) => Float64Array.from(edges.flatMap(([a, b]) => {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), at = from.clone().add(to).multiplyScalar(0.5), way = to.sub(from), long = way.length();
  const e = new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(Y, way.divideScalar(long)), new THREE.Vector3(wide, long, wide).multiplyScalar(u)).elements;
  const out = new THREE.Vector3(at.x, at.y * 0.15, at.z * 0.4).normalize().multiplyScalar(u);
  return [e[0], e[1], e[2], e[4], e[5], e[6], e[8], e[9], e[10], at.x * u, at.y * u, at.z * u, out.x, out.y, out.z];
}));
/** Each kind of guard's, at the size it is flown. */
const bars = Object.fromEntries(Object.entries(RING).map(([kind, edges]) => [kind, barsOf(edges, GUARD[kind])]));
/** Yours, whatever you fly: down each side, for a ship of radius 1. */
const YOURS = barsOf([-1, 1].flatMap((s) => [[[s * 0.45, 0, -0.85], [s * 0.95, 0, 0.1]], [[s * 0.95, 0, 0.14], [s * 0.7, 0, 0.8]]]), 1, 0.012);
const ROOM = WAVES * (MOST * Math.max(...Object.values(bars).map((l) => l.length / EDGE)) + YOURS.length / EDGE);

// Worked in numbers held here and written straight into the mesh: through vectors and matrices it swept up thousands of bytes a frame.
const _g = new Float64Array(9), _l = new Float64Array(9);

/** `_g`, the turn of `q`, a row at a time. */
function turned({ x, y, z, w }) {
  _g[0] = 1 - 2 * (y * y + z * z); _g[1] = 2 * (x * y - w * z); _g[2] = 2 * (x * z + w * y);
  _g[3] = 2 * (x * y + w * z); _g[4] = 1 - 2 * (x * x + z * z); _g[5] = 2 * (y * z - w * x);
  _g[6] = 2 * (x * z - w * y); _g[7] = 2 * (y * z + w * x); _g[8] = 1 - 2 * (x * x + y * y);
}

/** Under `scene`: `sync(sim, time, poseOf)` each frame, `poseOf(ship)` where it is drawn. */
export function createOrganRing(scene, { calm = askedCalm } = {}) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), ROOM);
  mesh.name = 'organ ring';
  mesh.frustumCulled = mesh.visible = false;
  mesh.setColorAt(0, COLOR);
  scene.add(mesh);
  let n = 0;
  /** The bars of `list`, `size` times over, about `pose`, `left` seconds before they are gone. */
  function shed(list, size, pose, left, time) {
    const M = mesh.instanceMatrix.array, C = mesh.instanceColor.array, p = pose.position, fade = BRIGHT * Math.min(1, left / DIES), still = calm();
    turned(pose.quaternion);
    for (let e = 0; e < list.length; e += EDGE) {
      for (let k = 0; k < 9; k++) { const r = 3 * (k % 3), c = e + k - (k % 3); _l[k] = size * (_g[r] * list[c] + _g[r + 1] * list[c + 1] + _g[r + 2] * list[c + 2]); }
      for (let w = 0; w < WAVES && n < ROOM; w++, n++) {
        const gone = still ? w / WAVES : (time * RATE + w / WAVES) % 1, far = OUT[0] + (OUT[1] - OUT[0]) * gone, o = 16 * n, lit = fade * (1 - gone);
        const x = size * list[e + 9] + list[e + 12] * far, y = size * list[e + 10] + list[e + 13] * far, z = size * list[e + 11] + list[e + 14] * far;
        M[o] = _l[0]; M[o + 1] = _l[1]; M[o + 2] = _l[2]; M[o + 3] = 0;
        M[o + 4] = _l[3]; M[o + 5] = _l[4]; M[o + 6] = _l[5]; M[o + 7] = 0;
        M[o + 8] = _l[6]; M[o + 9] = _l[7]; M[o + 10] = _l[8]; M[o + 11] = 0;
        M[o + 12] = _g[0] * x + _g[1] * y + _g[2] * z + p.x;
        M[o + 13] = _g[3] * x + _g[4] * y + _g[5] * z + p.y;
        M[o + 14] = _g[6] * x + _g[7] * y + _g[8] * z + p.z;
        M[o + 15] = 1;
        C[3 * n] = COLOR.r * lit; C[3 * n + 1] = COLOR.g * lit; C[3 * n + 2] = COLOR.b * lit;
      }
    }
  }
  return {
    mesh,
    sync(sim, time, poseOf) {
      const organ = sim.boss?.role === 'organ' ? sim.boss.ai : null, you = sim.player, left = organ?.ringing.get(you?.id)?.left;
      n = 0;
      if (organ) for (let i = 0; i < organ.bay.guards.length; i++) {
        const g = organ.bay.guards[i];
        if (g.alive && g.ai.rings > 0) shed(bars[g.role], 1, poseOf(g), g.ai.rings, time);
      }
      if (left > 0 && you.alive) shed(YOURS, you.radius, poseOf(you), left, time);
      mesh.count = n;
      mesh.visible = n > 0;
      if (n > 0) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
