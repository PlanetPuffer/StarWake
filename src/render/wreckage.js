// A destroyed ship's wreck: its drawn hull cut, triangle by triangle, into the cells the sim chose (see sim/wreck.js),
// each chunk a piece of that very ship in its own colours, scorched. A chunk flies off with the ship's momentum,
// tumbling and trailing smoke, and shrinks away; a big wreck's hulk chunks ride their sim hulks, drifting and turning
// slowly, smouldering, and shrink with them as they go. One material for every chunk, made with the view so it
// compiles once; the visual chunks are bounded (the oldest goes first), the hulks by the sim.
import * as THREE from 'three';
import { nearestSeed } from '../sim/wreck.js';

export const MAX_CHUNKS = 32;      // visual chunks at once; past this the oldest goes at once
const CHUNK_LIFE = [2.5, 3.5];     // a visual chunk flies this long (s)…
const CHUNK_FADE = 0.6;            // …shrinking away over its last this-long
const KICK = [4, 10];              // a chunk flies out from the ship's middle this fast (u/s), plus…
const KICK_RADII = 0.5;            // …this many of the ship's radii a second
const SPIN = [1, 3];               // a visual chunk tumbles this fast (radians a second)…
const HULK_SPIN = [0.04, 0.15];    // …a hulk's this slowly
const DRAG = 0.2;                  // a visual chunk slows by this (per second)
const FALL = 20;                   // on a surface a visual chunk falls at this (u/s²)
const SMOKE_FOR = 1.2;             // a visual chunk trails smoke this long…
const SMOKE_RATE = 12;             // …this many puffs a second
const SMOULDER = 3;                // a hulk chunk smoulders this many puffs a second
const SCORCH = 0.55;               // a chunk's colours, darkened by fire…
const SCORCH_SPREAD = [0.7, 1.1];  // …and varied per triangle

const range = ([lo, hi]) => lo + Math.random() * (hi - lo);

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _mid = new THREE.Vector3();
const _n = new THREE.Vector3();
const _color = new THREE.Color();

/** `o`'s matrix in the frame of `root` (an ancestor), from their local matrices, however stale their world ones are. */
function frameMatrix(o, root, out) {
  out.identity();
  for (let n = o; n && n !== root; n = n.parent) {
    n.updateMatrix();
    out.premultiply(n.matrix);
  }
  return out;
}

/** Whether `o` is drawn as part of `root`'s hull: a solid mesh, shown, under shown groups (the root's own visibility aside). */
function hullPart(o, root) {
  if (!o.isMesh || o.isInstancedMesh || o.material.blending === THREE.AdditiveBlending) return false;
  for (let n = o; n && n !== root; n = n.parent) if (!n.visible) return false;
  return true;
}

/**
 * The hull of ship mesh `root` cut into `cells` (each `{ seed, center }` in the ship's frame): per cell, a geometry of
 * every hull triangle whose centroid is nearest its seed, in the ship's frame less the cell's centre, coloured from
 * its material and scorched; null for a cell no triangle falls in.
 */
export function cutMesh(root, cells) {
  const seeds = cells.map((c) => c.seed);
  const parts = [];
  root.traverse((o) => {
    if (!hullPart(o, root)) return;
    const m = frameMatrix(o, root, new THREE.Matrix4());
    parts.push({ geometry: o.geometry, matrix: m, normal: new THREE.Matrix3().getNormalMatrix(m), color: o.material.color });
  });
  const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const corner = (g, t, k) => (g.index ? g.index.getX(t * 3 + k) : t * 3 + k);
  // Which cell each triangle goes to, counted first so each cell's buffers are made once at their size.
  const owners = parts.map(({ geometry: g, matrix }) => {
    const out = new Uint8Array(triangles(g));
    const p = g.attributes.position;
    for (let t = 0; t < out.length; t++) {
      _a.fromBufferAttribute(p, corner(g, t, 0)).applyMatrix4(matrix);
      _b.fromBufferAttribute(p, corner(g, t, 1)).applyMatrix4(matrix);
      _c.fromBufferAttribute(p, corner(g, t, 2)).applyMatrix4(matrix);
      out[t] = nearestSeed(seeds, _mid.copy(_a).add(_b).add(_c).divideScalar(3));
    }
    return out;
  });
  const counts = new Array(cells.length).fill(0);
  for (const o of owners) for (const k of o) counts[k]++;
  const out = counts.map((n) => (n ? { pos: new Float32Array(n * 9), normal: new Float32Array(n * 9), color: new Float32Array(n * 9), at: 0 } : null));
  parts.forEach(({ geometry: g, matrix, normal, color }, i) => {
    const p = g.attributes.position, nm = g.attributes.normal;
    _color.copy(color);
    _color.setRGB(Math.min(1, _color.r), Math.min(1, _color.g), Math.min(1, _color.b)).multiplyScalar(SCORCH);
    owners[i].forEach((k, t) => {
      const b = out[k], center = cells[k].center, shade = range(SCORCH_SPREAD);
      for (let v = 0; v < 3; v++) {
        const c = corner(g, t, v), at = b.at + v * 3;
        _a.fromBufferAttribute(p, c).applyMatrix4(matrix).sub(center).toArray(b.pos, at);
        if (nm) _n.fromBufferAttribute(nm, c).applyMatrix3(normal).normalize().toArray(b.normal, at);
        b.color[at] = _color.r * shade; b.color[at + 1] = _color.g * shade; b.color[at + 2] = _color.b * shade;
      }
      b.at += 9;
    });
  });
  return out.map((b) => {
    if (!b) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(b.normal, 3));
    g.setAttribute('color', new THREE.BufferAttribute(b.color, 3));
    return g;
  });
}

/**
 * The wrecks under `group`, smoking through `effects`. `break(entry, ev)` cuts drawn ship `entry` (its mesh) by an
 * `explode` event's `wreck`; `update(dt, fall)` flies every chunk a frame on (`fall`: whether chunks fall, on a
 * surface); `visual` and `hulks` count the chunks of each kind; `dispose()` frees them all.
 */
export function createWreckage(group, effects) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.35 });
  // Shown to the view's compile from the start (hidden), so the first wreck compiles nothing mid-fight.
  const swatch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  swatch.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(swatch.geometry.attributes.position.count * 3).fill(1), 3));
  swatch.visible = false;
  group.add(swatch);
  const visual = []; // oldest first
  const hulks = [];

  function drop(list, i) {
    const [chunk] = list.splice(i, 1);
    group.remove(chunk.mesh);
    chunk.mesh.geometry.dispose();
  }

  const spinAxis = () => new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  const _turn = new THREE.Quaternion();

  return {
    get visual() { return visual.length; },
    get hulks() { return hulks.length; },
    break(entry, ev) {
      const w = ev.wreck;
      cutMesh(entry.mesh, w.cells).forEach((geometry, k) => {
        if (!geometry) return;
        const cell = w.cells[k];
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = 'chunk';
        mesh.quaternion.copy(w.quaternion);
        mesh.position.copy(cell.center).applyQuaternion(w.quaternion).add(ev.pos);
        group.add(mesh);
        if (cell.hulk) {
          hulks.push({ mesh, hulk: cell.hulk, base: cell.hulk.radius, axis: spinAxis(), spin: range(HULK_SPIN), carry: 0 });
          return;
        }
        const out = _n.copy(mesh.position).sub(ev.pos);
        if (out.lengthSq() < 1e-9) out.copy(spinAxis());
        const vel = out.setLength(range(KICK) + ev.size * KICK_RADII).add(w.velocity).clone();
        if (visual.length >= MAX_CHUNKS) drop(visual, 0);
        const life = range(CHUNK_LIFE);
        visual.push({ mesh, vel, axis: spinAxis(), spin: range(SPIN), life, age: 0, carry: 0, puff: Math.max(0.8, ev.size * 0.3) });
      });
    },
    update(dt, fall) {
      for (let i = visual.length - 1; i >= 0; i--) {
        const c = visual[i];
        c.life -= dt;
        c.age += dt;
        if (c.life <= 0) {
          drop(visual, i);
          continue;
        }
        if (fall) c.vel.y -= FALL * dt;
        c.vel.multiplyScalar(Math.exp(-DRAG * dt));
        c.mesh.position.addScaledVector(c.vel, dt);
        c.mesh.quaternion.premultiply(_turn.setFromAxisAngle(c.axis, c.spin * dt));
        c.mesh.scale.setScalar(Math.min(1, c.life / CHUNK_FADE));
        if (c.age < SMOKE_FOR && effects.room()) {
          c.carry += SMOKE_RATE * dt;
          for (; c.carry >= 1; c.carry--) effects.smoke(c.mesh.position, c.puff);
        }
      }
      for (let i = hulks.length - 1; i >= 0; i--) {
        const c = hulks[i];
        if (!c.hulk.alive) {
          drop(hulks, i);
          continue;
        }
        c.mesh.position.copy(c.hulk.pos);
        c.mesh.quaternion.premultiply(_turn.setFromAxisAngle(c.axis, c.spin * dt));
        c.mesh.scale.setScalar(c.hulk.radius / c.base);
        if (effects.room()) {
          c.carry += SMOULDER * dt;
          for (; c.carry >= 1; c.carry--) effects.smoke(c.hulk.pos, Math.min(10, c.base * 0.4));
        }
      }
    },
    dispose() {
      while (visual.length) drop(visual, 0);
      while (hulks.length) drop(hulks, 0);
      group.remove(swatch);
      swatch.geometry.dispose();
      material.dispose();
    },
  };
}
