// The arc a penetration missile's breach runs along as it chains (the weapons and Nightjar design, §1): a jagged
// bolt of amber light from each link to the next, one after another, gone in under a second. All the arcs are one
// draw of lines, made once: nothing is made per arc or per frame. Show only: it reads the ships and never writes.
import * as THREE from 'three';

const COLOR = new THREE.Color(0xffb24a).multiplyScalar(3); // the breach mark's, brighter
export const MAX_ARCS = 16;   // two level-5 chains and more at once; past it the oldest is taken
export const STEP = 0.08;     // each link's arc starts this long after the one before it…
const GROW = 0.08;            // …and takes this long to reach its ship…
export const HOLD = 0.45;     // …then fades over this
const PIECES = 12, STRANDS = 3;
const JITTER = 0.06;          // a piece's corner strays this share of the arc's length, the strands apart

export function createChainArcs(scene) {
  const verts = MAX_ARCS * STRANDS * PIECES * 2;
  const pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3), col = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  col.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute('position', pos).setAttribute('color', col);
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.name = 'chainArcs';
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);

  const arcs = Array.from({ length: MAX_ARCS }, () => ({ age: 0, live: false, drawn: false, landed: false, fromId: -1, toId: -1, from: new THREE.Vector3(), to: new THREE.Vector3() }));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), head = new THREE.Vector3();
  let next = 0;

  /** One strand, written from vertex `at`: jittered corners from `from` to `to`, each piece a segment, lit by `light`. */
  function strand(at, from, to, light) {
    const sway = from.distanceTo(to) * JITTER;
    a.copy(from);
    for (let k = 1; k <= PIECES; k++) {
      b.lerpVectors(from, to, k / PIECES);
      if (k < PIECES) b.set(b.x + (Math.random() - 0.5) * sway * 2, b.y + (Math.random() - 0.5) * sway * 2, b.z + (Math.random() - 0.5) * sway * 2);
      pos.setXYZ(at, a.x, a.y, a.z);
      pos.setXYZ(at + 1, b.x, b.y, b.z);
      col.setXYZ(at, COLOR.r * light, COLOR.g * light, COLOR.b * light);
      col.setXYZ(at + 1, COLOR.r * light, COLOR.g * light, COLOR.b * light);
      at += 2;
      a.copy(b);
    }
  }

  return {
    /** How many arcs are under way. */
    get live() { return arcs.reduce((n, arc) => n + (arc.live ? 1 : 0), 0); },
    /** An arc for link `link` (1 up) from ship `fromId` at `from` to ship `toId` at `to`. */
    add(fromId, from, toId, to, link) {
      const arc = arcs[next];
      next = (next + 1) % MAX_ARCS;
      Object.assign(arc, { live: true, landed: false, age: -(link - 1) * STEP, fromId, toId });
      arc.from.copy(from);
      arc.to.copy(to);
    },
    /** A frame on: each end follows `where(id)` while its ship stands; `land(at)` as an arc reaches its ship. */
    update(dt, where, land) {
      let any = false, wrote = false;
      for (let i = 0; i < MAX_ARCS; i++) {
        const arc = arcs[i], at = i * STRANDS * PIECES * 2;
        if (arc.live) {
          arc.age += dt;
          if (arc.age >= GROW + HOLD) arc.live = false;
        }
        if (arc.live && arc.age > 0) {
          const f = where(arc.fromId), t = where(arc.toId);
          if (f) arc.from.copy(f);
          if (t) arc.to.copy(t);
          if (!arc.landed && arc.age >= GROW) {
            arc.landed = true;
            land(arc.to);
          }
          head.lerpVectors(arc.from, arc.to, Math.min(1, arc.age / GROW));
          const fade = 1 - Math.max(0, arc.age - GROW) / HOLD;
          for (let s = 0; s < STRANDS; s++) strand(at + s * PIECES * 2, arc.from, head, s === 0 ? fade : fade * 0.5);
          arc.drawn = any = wrote = true;
        } else if (arc.drawn) { // blanked once as it ends (additive: black is not there); an idle arc costs nothing
          for (let v = at; v < at + STRANDS * PIECES * 2; v++) col.setXYZ(v, 0, 0, 0);
          arc.drawn = false;
          wrote = true;
        }
      }
      lines.visible = any;
      if (wrote) pos.needsUpdate = col.needsUpdate = true;
    },
    dispose() {
      scene.remove(lines);
      geometry.dispose();
      material.dispose();
    },
  };
}
