// Flat-shaded, vertex-painted lofts, boxes, plates, trusses and pipes, merged into one mesh, with lamps of their own
// (unlit, drawn bright). `aGlow` (0 to 1) takes the light of glowMaterial's colour, for light that has no lamp.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();

/** A kit drawn on `seed`'s stream; `tint(rng, hex)` gives the colour a face of `hex` is painted (its shade). */
export function createKit(seed, tint = (rng, hex) => hex) {
  const rng = createRng(seed);
  const pos = [], nor = [], col = [], lampPos = [], lampCol = [];
  const kit = {
    rng,
    /** A triangle a, b, c (Vector3), painted; its normal from its winding. */
    tri(a, b, c, color) {
      _n.crossVectors(_u.subVectors(b, a), _v.subVectors(c, a)).normalize();
      for (const p of [a, b, c]) {
        pos.push(p.x, p.y, p.z);
        nor.push(_n.x, _n.y, _n.z);
        col.push(color.r, color.g, color.b);
      }
    },
    quad(a, b, c, d, color) {
      kit.tri(a, b, c, color);
      kit.tri(a, c, d, color);
    },
    shade: (hex, lo = 0.82, hi = 1.12) => new THREE.Color(tint(rng, hex)).multiplyScalar(rng.range(lo, hi)),
    /** Lofted along `path` ([{ p, w, h, c }], w across, h up, c its corners' cut), `up` a hint; a colour each face and step. */
    loft(path, hex, { up = new THREE.Vector3(0, 1, 0), split = 1, lo = 0.82, hi = 1.12, cap = true } = {}) {
      const rings = path.map((step, i) => {
        const a = path[Math.max(0, i - 1)].p, b = path[Math.min(path.length - 1, i + 1)].p;
        const f = new THREE.Vector3().subVectors(b, a).normalize();
        const r = new THREE.Vector3().crossVectors(up, f).normalize(), t = new THREE.Vector3().crossVectors(f, r);
        const { w, h, c = Math.min(step.w, step.h) * 0.18 } = step, x = w / 2, y = h / 2;
        return [[x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y], [x - c, -y], [x, -y + c]]
          .map(([s, q]) => step.p.clone().addScaledVector(r, s).addScaledVector(t, q));
      });
      for (let i = 0; i + 1 < rings.length; i++) {
        for (let k = 0; k < split; k++) {
          for (let j = 0; j < 8; j++) {
            const j2 = (j + 1) % 8, at = (q, s) => rings[i][q].clone().lerp(rings[i + 1][q], s);
            kit.quad(at(j, k / split), at(j2, k / split), at(j2, (k + 1) / split), at(j, (k + 1) / split), kit.shade(hex, lo, hi));
          }
        }
      }
      if (!cap) return;
      for (const [ring, flip] of [[rings[0], false], [rings[rings.length - 1], true]]) {
        const color = kit.shade(hex, lo * 0.8, hi * 0.8);
        for (let j = 1; j < 7; j++) flip ? kit.tri(ring[0], ring[j], ring[j + 1], color) : kit.tri(ring[0], ring[j + 1], ring[j], color);
      }
    },
    /** A straight bar. */
    bar(a, b, w, h, hex, more = {}) {
      kit.loft([{ p: a, w, h }, { p: b, w, h }], hex, more);
    },
    /** A box by its centre and half sizes, turned by `q`. */
    box(center, half, hex, q = null, { lo, hi } = {}) {
      const p = Array.from({ length: 8 }, (_, i) => {
        const v = new THREE.Vector3(i & 1 ? half[0] : -half[0], i & 2 ? half[1] : -half[1], i & 4 ? half[2] : -half[2]);
        if (q) v.applyQuaternion(q);
        return v.add(center);
      });
      for (const [a, b, c, d] of [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]]) kit.quad(p[a], p[b], p[c], p[d], kit.shade(hex, lo, hi));
    },
    /**
     * Raised plates over the rectangle from `o` along `u` (length lu) and `v` (lv), standing out along u × v: each a shade
     * from `lo` to `hi`; `run`, the chance a plate runs on into the next place; `keep(point)`, whether one with its middle there is wanted.
     */
    plates(o, u, v, lu, lv, { du, dv, hex, rise = 1.1, gap = 0.7, miss = 0.12, lo = 0.85, hi = 1.15, run = 0, keep = null }) {
      const n = new THREE.Vector3().crossVectors(u, v).normalize();
      const nu = Math.max(1, Math.round(lu / du)), nv = Math.max(1, Math.round(lv / dv)), su = lu / nu, sv = lv / nv;
      const at = (a, b, e) => o.clone().addScaledVector(u, a).addScaledVector(v, b).addScaledVector(n, e);
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < nu; i++) {
          if (rng.chance(miss)) continue;
          let wide = 1;
          while (run > 0 && wide < 3 && i + wide < nu && rng.chance(run)) wide++;
          const a0 = i * su + gap, a1 = (i + wide) * su - gap, b0 = j * sv + gap, b1 = (j + 1) * sv - gap;
          i += wide - 1;
          if (keep && !keep(at((a0 + a1) / 2, (b0 + b1) / 2, rise))) continue;
          const h = rise * rng.range(0.6, 1.5), color = kit.shade(hex, lo, hi);
          const t = [at(a0, b0, h), at(a1, b0, h), at(a1, b1, h), at(a0, b1, h)], b = [at(a0, b0, 0), at(a1, b0, 0), at(a1, b1, 0), at(a0, b1, 0)];
          kit.quad(t[0], t[1], t[2], t[3], color);
          const side = color.clone().multiplyScalar(0.55);
          for (let e = 0; e < 4; e++) kit.quad(b[e], b[(e + 1) % 4], t[(e + 1) % 4], t[e], side);
        }
      }
    },
    /** An open truss from a to b: four chords and their diagonals, `w` by `h`, a bay every `step`. */
    truss(a, b, w, h, bar, hex, step) {
      const up = new THREE.Vector3(0, 1, 0), f = new THREE.Vector3().subVectors(b, a), len = f.length();
      f.normalize();
      const r = new THREE.Vector3().crossVectors(up, f).normalize(), t = new THREE.Vector3().crossVectors(f, r);
      const n = Math.max(1, Math.round(len / step));
      const ring = (i) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([s, q]) => a.clone().addScaledVector(f, (len * i) / n).addScaledVector(r, (s * w) / 2).addScaledVector(t, (q * h) / 2));
      const first = ring(0), last = ring(n);
      for (let k = 0; k < 4; k++) kit.bar(first[k], last[k], bar, bar, hex, { up: t, split: n });
      for (let i = 0; i <= n; i++) {
        const c = ring(i);
        for (let k = 0; k < 4; k++) kit.bar(c[k], c[(k + 1) % 4], bar * 0.7, bar * 0.7, hex, { up: f, cap: false });
        if (i === n) break;
        const d = ring(i + 1);
        for (let k = 0; k < 4; k++) kit.bar(i % 2 ? c[k] : c[(k + 1) % 4], i % 2 ? d[(k + 1) % 4] : d[k], bar * 0.55, bar * 0.55, hex, { up: r, cap: false });
      }
    },
    /** A tube through `points`, `steps` long between each two. */
    pipe(points, radius, hex, steps = 5) {
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * steps, radius, 6);
      const g = tube.toNonIndexed(), p = g.attributes.position, color = kit.shade(hex);
      const corner = (i) => new THREE.Vector3().fromBufferAttribute(p, i);
      for (let i = 0; i < p.count; i += 3) kit.tri(corner(i), corner(i + 1), corner(i + 2), color);
      tube.dispose();
      g.dispose();
    },
    /** A lit quad drawn bright, by its centre and two half edges. */
    lamp(c, u, v, hex, power = 2) {
      _c.set(hex).multiplyScalar(power);
      const a = c.clone().sub(u).sub(v), b = c.clone().add(u).sub(v), d = c.clone().add(u).add(v), e = c.clone().sub(u).add(v);
      for (const p of [a, b, d, a, d, e]) {
        lampPos.push(p.x, p.y, p.z);
        lampCol.push(_c.r, _c.g, _c.b);
      }
    },
    /** What was built: the painted triangles, each with no glow yet (see `aGlow`). */
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aGlow', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1));
      return g;
    },
    /** The lamps, as a mesh, or null with none. */
    lamps() {
      if (lampPos.length === 0) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(lampCol, 3));
      return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
    },
  };
  return kit;
}

/** A painted hull's material: `aGlow` takes light of colour `glow`, and a little `fill` so no face is black. */
export function glowMaterial(glow, fill) {
  const uGlow = { value: new THREE.Color(...glow) };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.3, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = uGlow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform vec3 uGlow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (${fill.toFixed(3)} + uGlow * vGlow);`);
  };
  return m;
}
