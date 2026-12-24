// Scratch (jump trap and dead ship pictures): flat-shaded, vertex-painted lofts, plates and trusses, merged into one mesh.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';

const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();

export function createKit(seed) {
  const rng = createRng(seed);
  const pos = [], nor = [], col = [], glow = [], lampPos = [], lampCol = [];
  const kit = {
    rng,
    pos, nor, col, glow,
    /** A triangle a, b, c (Vector3), painted; its normal from its winding. */
    tri(a, b, c, color, lit = 0) {
      _n.crossVectors(_u.subVectors(b, a), _v.subVectors(c, a)).normalize();
      for (const p of [a, b, c]) { pos.push(p.x, p.y, p.z); nor.push(_n.x, _n.y, _n.z); col.push(color.r, color.g, color.b); glow.push(lit); }
    },
    quad(a, b, c, d, color, lit = 0) { kit.tri(a, b, c, color, lit); kit.tri(a, c, d, color, lit); },
    shade: (hex, lo = 0.82, hi = 1.12) => new THREE.Color(hex).multiplyScalar(rng.range(lo, hi)),
    /** Lofted along `path` ([{ p, w, h, c }], w across, h up, c its corners' cut), `up` a hint; panelled a colour each face and step. */
    loft(path, hex, { up = new THREE.Vector3(0, 1, 0), split = 1, lo = 0.82, hi = 1.12, cap = true, paint = null } = {}) {
      const rings = [];
      for (let i = 0; i < path.length; i++) {
        const a = path[Math.max(0, i - 1)].p, b = path[Math.min(path.length - 1, i + 1)].p;
        const f = new THREE.Vector3().subVectors(b, a).normalize();
        const r = new THREE.Vector3().crossVectors(up, f).normalize(), t = new THREE.Vector3().crossVectors(f, r);
        const { w, h, c = Math.min(path[i].w, path[i].h) * 0.18 } = path[i], x = w / 2, y = h / 2;
        rings.push([[x, y - c], [x - c, y], [-x + c, y], [-x, y - c], [-x, -y + c], [-x + c, -y], [x - c, -y], [x, -y + c]]
          .map(([s, q]) => path[i].p.clone().addScaledVector(r, s).addScaledVector(t, q)));
      }
      for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < split; k++) for (let j = 0; j < 8; j++) {
        const j2 = (j + 1) % 8, s0 = k / split, s1 = (k + 1) / split;
        const at = (q, s) => rings[i][q].clone().lerp(rings[i + 1][q], s);
        const color = paint ? paint(i, k, j) : kit.shade(hex, lo, hi);
        kit.quad(at(j, s0), at(j2, s0), at(j2, s1), at(j, s1), color);
      }
      if (cap) {
        for (const [ring, flip] of [[rings[0], false], [rings[rings.length - 1], true]]) {
          const color = kit.shade(hex, lo * 0.8, hi * 0.8);
          for (let j = 1; j < 7; j++) flip ? kit.tri(ring[0], ring[j], ring[j + 1], color) : kit.tri(ring[0], ring[j + 1], ring[j], color);
        }
      }
      return rings;
    },
    /** A straight bar. */
    bar(a, b, w, h, hex, more = {}) { return kit.loft([{ p: a, w, h, c: more.c }, { p: b, w, h, c: more.c }], hex, more); },
    /** A box by its centre and half sizes, turned by `q`. */
    box(center, half, hex, q = null, more = {}) {
      const p = [];
      for (let i = 0; i < 8; i++) {
        const v = new THREE.Vector3(i & 1 ? half[0] : -half[0], i & 2 ? half[1] : -half[1], i & 4 ? half[2] : -half[2]);
        if (q) v.applyQuaternion(q);
        p.push(v.add(center));
      }
      for (const [a, b, c, d] of [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]]) kit.quad(p[a], p[b], p[c], p[d], kit.shade(hex, more.lo, more.hi), more.lit ?? 0);
    },
    /** Raised plates over the rectangle from `o` along `u` (length lu) and `v` (lv), standing out along u × v. */
    plates(o, u, v, lu, lv, { du = 16, dv = 11, rise = 1.1, gap = 0.7, miss = 0.12, hex, lo = 0.85, hi = 1.15 }) {
      const n = new THREE.Vector3().crossVectors(u, v).normalize();
      const nu = Math.max(1, Math.round(lu / du)), nv = Math.max(1, Math.round(lv / dv)), su = lu / nu, sv = lv / nv;
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        if (rng.chance(miss)) continue;
        let wide = 1;
        while (i + wide < nu && wide < 3 && rng.chance(0.35)) wide++;
        const h = rise * rng.range(0.6, 1.5), color = kit.shade(hex, lo, hi);
        const at = (a, b, e) => o.clone().addScaledVector(u, a).addScaledVector(v, b).addScaledVector(n, e);
        const a0 = i * su + gap, a1 = (i + wide) * su - gap, b0 = j * sv + gap, b1 = (j + 1) * sv - gap;
        const t = [at(a0, b0, h), at(a1, b0, h), at(a1, b1, h), at(a0, b1, h)], b = [at(a0, b0, 0), at(a1, b0, 0), at(a1, b1, 0), at(a0, b1, 0)];
        kit.quad(t[0], t[1], t[2], t[3], color);
        const dark = color.clone().multiplyScalar(0.55);
        for (let e = 0; e < 4; e++) { const e2 = (e + 1) % 4; kit.quad(b[e], b[e2], t[e2], t[e], dark); }
        i += wide - 1;
      }
    },
    /** An open truss from a to b: four chords and their diagonals, `w` by `h`. */
    truss(a, b, w, h, bar, hex, { step = null, up = new THREE.Vector3(0, 1, 0), taper = 1 } = {}) {
      const f = new THREE.Vector3().subVectors(b, a), len = f.length();
      f.normalize();
      const r = new THREE.Vector3().crossVectors(up, f).normalize(), t = new THREE.Vector3().crossVectors(f, r);
      const n = Math.max(1, Math.round(len / (step ?? Math.max(w, h)))), corner = (i, s, q) => { const k = 1 + (taper - 1) * (i / n); return a.clone().addScaledVector(f, (len * i) / n).addScaledVector(r, (s * w * k) / 2).addScaledVector(t, (q * h * k) / 2); };
      for (const [s, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) kit.bar(corner(0, s, q), corner(n, s, q), bar, bar, hex, { up: t, split: n });
      for (let i = 0; i <= n; i++) {
        const c = [corner(i, 1, 1), corner(i, -1, 1), corner(i, -1, -1), corner(i, 1, -1)];
        for (let k = 0; k < 4; k++) kit.bar(c[k], c[(k + 1) % 4], bar * 0.7, bar * 0.7, hex, { up: f, cap: false });
        if (i === n) break;
        const d = [corner(i + 1, 1, 1), corner(i + 1, -1, 1), corner(i + 1, -1, -1), corner(i + 1, 1, -1)];
        for (let k = 0; k < 4; k++) kit.bar(i % 2 ? c[k] : c[(k + 1) % 4], i % 2 ? d[(k + 1) % 4] : d[k], bar * 0.55, bar * 0.55, hex, { up: r, cap: false });
      }
    },
    /** A tube through `points`. */
    pipe(points, radius, hex, sides = 6) {
      const curve = new THREE.CatmullRomCurve3(points), g = new THREE.TubeGeometry(curve, points.length * 5, radius, sides).toNonIndexed(), p = g.attributes.position;
      const color = kit.shade(hex), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      for (let i = 0; i < p.count; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, i + k); kit.tri(v[0].clone(), v[1].clone(), v[2].clone(), color); }
      g.dispose();
    },
    /** A lit quad (unlit colour, drawn bright), by its centre, two half edges. */
    lamp(c, u, v, hex, power = 2) {
      _c.set(hex).multiplyScalar(power);
      const a = c.clone().sub(u).sub(v), b = c.clone().add(u).sub(v), d = c.clone().add(u).add(v), e = c.clone().sub(u).add(v);
      for (const p of [a, b, d, a, d, e]) { lampPos.push(p.x, p.y, p.z); lampCol.push(_c.r, _c.g, _c.b); }
    },
    triangles: () => pos.length / 9,
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1));
      return g;
    },
    lamps() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(lampCol, 3));
      return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
    },
  };
  return kit;
}

/** A hull material whose `aGlow` (0 to 1) takes light of colour `glow` that has no lamp of its own, and a little fill. */
export function glowMaterial(glow, { fill = 0.12, sun = false } = {}) {
  const uGlow = { value: new THREE.Color(...glow) };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.3, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGlow = uGlow;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float aGlow;\nvarying float vGlow;${sun ? '\nattribute float aSun, aSky;\nattribute vec3 aLit;\nvarying float vSun, vSky;\nvarying vec3 vLit;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGlow = aGlow;${sun ? '\nvSun = aSun; vSky = aSky; vLit = aLit;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vGlow;\nuniform vec3 uGlow;${sun ? '\nvarying float vSun, vSky;\nvarying vec3 vLit;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (${sun ? 'vec3(0.55, 0.68, 0.85) * (0.075 + 0.34 * smoothstep(0.0, 0.55, vSky)) + vLit' : fill.toFixed(3)} + uGlow * vGlow);`);
    if (sun) s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vSun;\nreflectedLight.directSpecular *= vSun;\nreflectedLight.indirectDiffuse *= 0.25 + 0.75 * smoothstep(0.0, 0.5, vSky);');
  };
  m.userData.glow = uGlow;
  return m;
}
