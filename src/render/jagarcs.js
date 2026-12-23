// Jagged lines of light from one point to another: the Arc caster's leaps, and shaped so the penetration missile's
// chain arcs can be drawn by it too. All of a pool's arcs are one draw of line segments, made once: nothing is made
// per arc or per frame. Show only: it reads no sim state.
import * as THREE from 'three';

/**
 * A pool of `max` arcs under `name` in `scene`, each `strands` strands of `pieces` straight pieces (so `pieces - 1`
 * kinks). A corner strays from the straight line by up to `sway` of the arc's length on each axis, as `noise(seed, i)`
 * (−1 to 1) says: a noise of its own each frame crackles, one of the arc's `seed` alone holds its shape. With
 * `spread`, the strands past the first keep to the first's corners, that far (world units) off it, so it reads as one
 * thick bolt; without it each strays by itself. An arc starts `step` seconds after the one before it in its chain
 * (`link`), grows to its far end over `grow`, then fades over `hold`, as 1 − u^`fade`.
 *
 * With `bunch` over 1 the pieces gather at the near end (an arc added `mirror`ed: the far one) and stray less there,
 * for a long arc seen from behind that end, where perspective would draw even pieces as one straight leg and a few
 * tiny kinks.
 *
 * With `edge` (radians on screen), an arc is rimmed: its first strand again, that far to each side as `update`'s eye
 * sees it, in the arc's `rim` colour laid over the picture rather than added to it, so the colour of an arc still tells
 * against a bright ground, where its light alone washes to white.
 */
export function createJagArcs(scene, { name, max, strands, pieces, sway, spread = 0, grow = 0, hold, step = 0, fade = 1, edge = 0, bunch = 1, noise }) {
  const verts = max * strands * pieces * 2;
  const pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3), col = new THREE.BufferAttribute(new Float32Array(verts * 3), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  col.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute('position', pos).setAttribute('color', col);
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.name = name;
  lines.frustumCulled = false;
  lines.visible = false;
  lines.renderOrder = 1; // over its rim
  scene.add(lines);
  const rim = edge > 0 ? createRim(scene, `${name}Rim`, max * pieces * 4) : null;

  const arcs = Array.from({ length: max }, () => ({
    age: 0, live: false, drawn: false, landed: false, fromId: -1, toId: -1, seed: 0, color: null, rim: null, tail: 1, mirror: false, from: new THREE.Vector3(), to: new THREE.Vector3(),
  }));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), head = new THREE.Vector3();
  const side = new THREE.Vector3(), sight = new THREE.Vector3(), end = new THREE.Vector3();
  let next = 0;

  /** The rim of the piece from `a` to `b`, written from rim vertex `at`, lit `near` at `a` and `far` at `b`. */
  function rimPiece(at, arc, eye, near, far) {
    side.subVectors(b, a).cross(sight.subVectors(a, eye)).normalize();
    for (const way of [-edge, edge]) {
      end.copy(a).addScaledVector(side, way * a.distanceTo(eye));
      rim.set(at++, end, arc.rim, Math.sqrt(near)); // the rim holds as the light dims: over a bright ground it is what shows
      end.copy(b).addScaledVector(side, way * b.distanceTo(eye));
      rim.set(at++, end, arc.rim, Math.sqrt(far));
    }
  }

  /**
   * Strand `s` of `arc`, written from vertex `at`, its pieces from its near end to `head`, lit by `light` at its near
   * end and `arc.tail` of that at its far one; `rimAt`: the rim vertex its rim starts at (-1: none).
   */
  function strand(at, arc, s, light, eye, rimAt) {
    const reach = arc.from.distanceTo(head) * sway, own = spread > 0 ? 0 : s, off = spread > 0 ? s * spread : 0;
    const { r, g, b: blue } = arc.color;
    a.copy(arc.from).addScalar(off);
    for (let k = 1; k <= pieces; k++) {
      const u = (arc.mirror ? pieces - k : k) / pieces, bunched = u ** bunch;
      const t = arc.mirror ? 1 - bunched : bunched, stray = bunch > 1 ? reach * Math.sqrt(bunched) : reach;
      b.lerpVectors(arc.from, head, t);
      if (k < pieces) {
        const i = (own * pieces + k) * 3;
        b.x += noise(arc.seed, i) * stray;
        b.y += noise(arc.seed, i + 1) * stray;
        b.z += noise(arc.seed, i + 2) * stray;
      }
      b.addScalar(off);
      const near = light * (1 - (1 - arc.tail) * (k - 1) / pieces), far = light * (1 - (1 - arc.tail) * k / pieces);
      pos.setXYZ(at, a.x, a.y, a.z);
      pos.setXYZ(at + 1, b.x, b.y, b.z);
      col.setXYZ(at, r * near, g * near, blue * near);
      col.setXYZ(at + 1, r * far, g * far, blue * far);
      at += 2;
      if (rimAt >= 0) rimPiece(rimAt + (k - 1) * 4, arc, eye, near, far);
      a.copy(b);
    }
  }

  return {
    /**
     * An arc from `from` to `to` in `color` (kept, not copied), its shape `seed`'s, link `link` (1 up) of its chain.
     * With ship ids, its ends follow those ships while they stand (see update). `tail`: its light at the far end as a
     * share of the near one's; `rim`: its rim's colour, for a pool with an `edge`. Past `max` the oldest is taken.
     */
    add(from, to, color, { seed = 0, link = 1, fromId = -1, toId = -1, tail = 1, mirror = false, rim: edging = color } = {}) {
      const arc = arcs[next];
      next = (next + 1) % max;
      arc.live = true;
      arc.landed = false;
      arc.age = -(link - 1) * step;
      arc.seed = seed;
      arc.color = color;
      arc.rim = edging;
      arc.tail = tail;
      arc.mirror = mirror;
      arc.fromId = fromId;
      arc.toId = toId;
      arc.from.copy(from);
      arc.to.copy(to);
    },
    /** A frame on: each end follows `where(id)` while its ship stands; `land(at)` as an arc reaches its ship; `eye`, where it is seen from (a rim needs it). */
    update(dt, where = null, land = null, eye = null) {
      let any = false, wrote = false;
      for (let i = 0; i < max; i++) {
        const arc = arcs[i], at = i * strands * pieces * 2;
        if (arc.live && arc.age >= grow + hold) arc.live = false; // drawn at least once: its age is looked at before it grows
        if (arc.live && arc.age >= 0) {
          const f = where?.(arc.fromId), t = where?.(arc.toId);
          if (f) arc.from.copy(f);
          if (t) arc.to.copy(t);
          if (!arc.landed && arc.age >= grow) {
            arc.landed = true;
            land?.(arc.to);
          }
          head.lerpVectors(arc.from, arc.to, grow > 0 ? Math.min(1, arc.age / grow) : 1);
          const light = 1 - (Math.max(0, arc.age - grow) / hold) ** fade;
          for (let s = 0; s < strands; s++) strand(at + s * pieces * 2, arc, s, s === 0 ? light : light * 0.5, eye, rim && s === 0 ? i * pieces * 4 : -1);
          arc.drawn = any = wrote = true;
        } else if (arc.drawn) { // blanked once as it ends (additive: black is not there); an idle arc costs nothing
          for (let v = at; v < at + strands * pieces * 2; v++) col.setXYZ(v, 0, 0, 0);
          rim?.blank(i * pieces * 4, pieces * 4);
          arc.drawn = false;
          wrote = true;
        }
        if (arc.live) arc.age += dt;
      }
      lines.visible = any;
      if (wrote) pos.needsUpdate = col.needsUpdate = true;
      rim?.show(any, wrote);
    },
    dispose() {
      scene.remove(lines);
      geometry.dispose();
      material.dispose();
      rim?.dispose();
    },
  };
}

/** A pool's rims: `verts` vertices of line segments laid over the picture, each with its own opacity. */
function createRim(scene, name, verts) {
  const pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3), col = new THREE.BufferAttribute(new Float32Array(verts * 4), 4);
  pos.setUsage(THREE.DynamicDrawUsage);
  col.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry().setAttribute('position', pos).setAttribute('color', col);
  const material = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.name = name;
  lines.frustumCulled = false;
  lines.visible = false;
  scene.add(lines);
  return {
    set(i, p, color, alpha) {
      pos.setXYZ(i, p.x, p.y, p.z);
      col.setXYZW(i, color.r, color.g, color.b, alpha);
    },
    blank(at, n) {
      for (let i = at; i < at + n; i++) col.setW(i, 0);
    },
    show(any, wrote) {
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

/** A noise from −1 to 1 of `seed` and `i` alone: the same arc keeps the same shape from frame to frame. */
export function hashNoise(seed, i) {
  let h = Math.imul(seed ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(i + 1, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return ((h >>> 0) / 0xffffffff) * 2 - 1;
}
