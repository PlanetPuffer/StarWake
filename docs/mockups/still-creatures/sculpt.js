// Clay for the rough models of the still creatures: balls and limbs that run into each other as flesh does (a distance field,
// made into one skin), blades of bone and thin skins set into it, and the shade of every fold worked out once, as it is made.
//
//   const c = clay(0.3);              // how fine its skin is, in its own units
//   c.ball([0, 2, 0], [2, 3, 2], { paint: FLESH }); c.limb([[0, 0, 0], [0, 4, 0]], [2, 1], { k: 1 }); c.carve([0, 5, 0], 1);
//   c.blade([[0, 0, 0], [0, 4, 0]], [[1, 0.3], [0, 0]], { side: [1, 0, 0], paint: BONE }); c.eye([0, 3, -1], 0.4);
//   const mesh = c.finish({ inner: 0xff7428 });
import * as THREE from 'three';
import { SKIN_NORMAL, SKIN_PARS, noise } from '../../../src/render/flesh.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
/** A place `r` out and `y` up round the upright at angle `a` (0: ahead, -z). */
export const round = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
export const each = (n, f, off = 0) => { for (let i = 0; i < n; i++) f(((i + off) / n) * Math.PI * 2, i); };
/** `pts` as a smooth line, `n` steps between each two. */
export function curve(pts, n = 5) {
  const out = [], P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < n; s++) {
    const t = s / n, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    out.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
  }
  return [...out, pts.at(-1)];
}

/** What a part is made of: its colour, how much bone (1), stone (2) or flesh (0) it is, and how far light comes through it. */
const stuff = (hex, kind = 0, glow = 0) => ({ c: new THREE.Color(hex).toArray(), kind, glow });
export const FLESH = stuff(0x6a2250), PLUM = stuff(0x35163c), WINE = stuff(0x8e2f5c), PALE = stuff(0xa8607c), BONE = stuff(0xc9bb99, 1), HORN = stuff(0x6f5c50, 1), GUM = stuff(0xb03a62), SAC = stuff(0x7a2c3c, 0, 1), DARK = stuff(0x150812), STONE = stuff(0x6b6a70, 2);
export const tint = (paint, more) => ({ ...paint, ...more });

const COARSE = 1.6; // every skin is this much coarser than its drawing asks: a third of the triangles, and nothing lost that shows
export function clay(fine) {
  const cell = fine * COARSE;
  const parts = [], solids = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  let rough = 0, grain = 1;
  const grow = (p, r) => { for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k] - r); hi[k] = Math.max(hi[k], p[k] + r); } };
  const add = (d, at, reach, { k = cell * 2, paint = FLESH, cut = false, fold = 0, flow = null } = {}) => { parts.push({ d, at, reach, k, paint, cut, fold, flow }); if (!cut) grow(at, reach); };
  /** The field at `p`: how far off the skin is, and what it is made of there (into `out`). */
  function field(p, out = null) {
    let d = 1e9, c = null, kind = 0, glow = 0, flow = 0;
    for (const q of parts) {
      const near = Math.hypot(p[0] - q.at[0], p[1] - q.at[1], p[2] - q.at[2]) - q.reach;
      if (q.cut ? -near < d - q.k : near > d + q.k) continue;
      const e = q.cut ? -q.d(p) : q.d(p), h = Math.max(q.k - Math.abs(d - e), 0) / q.k, first = d > 1e8;
      const over = q.cut ? e > d : e < d;
      if (out && (first || over || h > 0)) {
        const m = first ? 1 : Math.max(0, Math.min(1, 0.5 + (0.5 * (q.cut ? e - d : d - e)) / (q.k * 0.45)));
        c = c ? c.map((v, i) => v + (q.paint.c[i] - v) * m) : [...q.paint.c];
        kind += (q.paint.kind - kind) * m; glow += (q.paint.glow - glow) * m; flow += ((q.flow ? q.flow(p) : 0) - flow) * m;
      }
      d = first ? e : (over ? e : d) + (q.cut ? 1 : -1) * h * h * q.k * 0.25;
    }
    if (rough && Math.abs(d) < rough * 3) { const f = grain; d += rough * (noise(p[0] * f + 31, p[1] * f + p[2] * f * 0.7 + 17, 4096) - 0.5 + 0.5 * (noise(p[2] * f * 2.1 + 9, p[0] * f * 1.3 - p[1] * f * 2 + 5, 4096) - 0.5)); }
    if (out) Object.assign(out, { c: c ?? [1, 0, 1], kind, glow, flow });
    return d;
  }
  const slope = (p, e = cell * 0.35) => unit([0, 1, 2].map((k) => { const a = [...p], b = [...p]; a[k] += e; b[k] -= e; return field(a) - field(b); }));
  const self = {
    cell, field,
    /** Lumps all over it, `amount` deep, `freq` to a unit. */
    lumps(amount, freq) { rough = amount; grain = freq; return self; },
    ball(at, r, o) {
      const s = Array.isArray(r) ? r : [r, r, r], least = Math.min(...s);
      add((p) => { const x = (p[0] - at[0]) / s[0], y = (p[1] - at[1]) / s[1], z = (p[2] - at[2]) / s[2], l = Math.hypot(x, y, z), g = Math.hypot(x / s[0], y / s[1], z / s[2]); return g < 1e-6 ? -least : (l * (l - 1)) / g; }, at, Math.max(...s), o);
      return self;
    },
    carve(at, r, o = {}) { return self.ball(at, r, { paint: DARK, ...o, cut: true }); },
    /** All of it past the plane at `off` along `way` taken away, its edge as jagged as `jag`. */
    slice(way, off, { jag = 0, paint = DARK, k = 0.12 } = {}) { parts.push({ d: (p) => off + jag * (hash(Math.round(p[0] * 0.8 + p[2] * 0.45)) - 0.5 + 0.9 * (noise(p[0] * 0.7 + 50, p[1] * 0.7 + p[2] * 0.7 + 50, 4096) - 0.5)) - dot(p, way), at: [0, 0, 0], reach: 1e3, k, paint, cut: true }); return self; },
    /** A limb through `pts`, as thick as `radii` (as many), its rings of muscle `rings` ([how many, how deep]). `flow`: from what to what its light runs along it. */
    limb(pts, radii, { rings = null, flow = null, n = 5, ...o } = {}) {
      const line = curve(pts, n), at = (t) => { const u = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(u)), f = u - i, s = f * f * (3 - 2 * f); return radii[i] + (radii[i + 1] - radii[i]) * s; };
      const last = line.length - 1, mid = [0, 1, 2].map((k) => (Math.min(...line.map((p) => p[k])) + Math.max(...line.map((p) => p[k]))) / 2);
      const nearest = (p) => {
        let best = 1e9, where = 0;
        for (let i = 0; i < last; i++) {
          const a = line[i], ab = sub(line[i + 1], a), ap = sub(p, a), t = Math.max(0, Math.min(1, dot(ap, ab) / dot(ab, ab))), l = Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t), u = (i + t) / last;
          const d = l - at(u);
          if (d < best) { best = d; where = u; }
        }
        return [best, where];
      };
      add((p) => { const [d, u] = nearest(p); return rings ? d - rings[1] * (Math.abs(Math.sin(u * Math.PI * rings[0])) - 0.6) : d; }, mid, Math.max(...line.map((p) => Math.hypot(...sub(p, mid)))) + Math.max(...radii) + (rings?.[1] ?? 0),
        { ...o, flow: flow && ((p) => flow[0] + (flow[1] - flow[0]) * nearest(p)[1]) });
      return self;
    },
    /** A blade along `pts`: `sizes` ([half its width, half its thickness]) along it, `side` across it, its edges bent by `curl`; bone unless `paint` says else. */
    blade(pts, sizes, { side = [1, 0, 0], curl = 0, paint = BONE, n = 5, m = 10, flow = [0, 0], ridge = 0 } = {}) {
      const line = curve(pts, n), rows = curve(sizes.map(([w, t]) => [w, t, 0]), n * Math.max(1, Math.round((pts.length - 1) / (sizes.length - 1)))), pos = [], idx = [], at = (i) => rows[Math.min(rows.length - 1, Math.round((i / (line.length - 1)) * (rows.length - 1)))];
      line.forEach((p, i) => {
        const along = unit(sub(line[Math.min(line.length - 1, i + 1)], line[Math.max(0, i - 1)])), up = unit(cross(along, side)), across = unit(cross(up, along)), [w, t] = at(i).map((v) => Math.max(0.001, v));
        for (let j = 0; j < m; j++) { const a = (j / m) * Math.PI * 2, x = Math.cos(a) * w, y = Math.sin(a) * t + curl * w * Math.cos(a) ** 2 + (ridge && Math.sin(a) > 0.95 ? ridge * w : 0); pos.push(...p.map((v, k) => v + across[k] * x + up[k] * y)); }
      });
      for (let i = 0; i < line.length - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; idx.push(a, b, c, b, d, c); }
      const last = line.length - 1, g = pos.length / 3; pos.push(...line[0], ...line[last]);
      for (let j = 0; j < m; j++) { idx.push(g, (j + 1) % m, j, g + 1, last * m + j, last * m + ((j + 1) % m)); }
      solids.push({ pos, idx, paint, flow: (v) => flow[0] + ((flow[1] - flow[0]) * Math.min(last, Math.floor(v / m))) / last });
      return self;
    },
    /** A spine from `a` to `b`, `r` thick at its root, bent by `bend` on its way. */
    spine(a, b, r, { bend = [0, 0, 0], paint = BONE, flow } = {}) { return self.blade([a, a.map((v, k) => (v + b[k]) / 2 + bend[k]), b], [[r, r], [r * 0.62, r * 0.62], [0.01, 0.01]], { side: Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) ? [1, 0, 0] : [0, 0, 1], paint, m: r < cell ? 4 : 6, n: 2, ...(flow && { flow }) }); },
    /** A thin skin over the grid `at(u, v)`. */
    skin(at, { paint = SAC, nu = 14, nv = 10, flow = (u) => u } = {}) {
      const pos = [], idx = [], flows = [];
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...at(i / nu, j / nv)); flows.push(flow(i / nu, j / nv)); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j; idx.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
      solids.push({ pos, idx, paint, flow: (v) => flows[v], thin: true });
      return self;
    },
    /** An eye, lit. */
    eye(at, r, paint = tint(DARK, { kind: 3 })) { const g = new THREE.SphereGeometry(1, 14, 10), s = Array.isArray(r) ? r : [r, r, r], q = g.attributes.position; solids.push({ pos: Array.from({ length: q.count }, (_, i) => [q.getX(i) * s[0] + at[0], q.getY(i) * s[1] + at[1], q.getZ(i) * s[2] + at[2]]).flat(), idx: [...g.index.array], paint, flow: () => 0 }); return self; },

    /** The whole of it as one mesh. */
    finish(look = {}) {
      const pos = [], nor = [], col = [], body = [], idx = [], out = {};
      const put = (p, n, m, ao) => { pos.push(...p); nor.push(...n); col.push(...m.c.map((v) => v * ao)); body.push(m.kind, m.glow * (0.35 + 0.65 * ao), m.flow, ao); };
      const shade = (p, n) => { let s = 0; for (const h of [1.5, 3.5, 8]) s += Math.max(0, 1 - Math.max(0, field(p.map((v, k) => v + n[k] * h * cell))) / (h * cell)); return 1 - 0.8 * Math.min(1, s / 2.4); };
      if (parts.length) net(pos.length, (p) => { const n = slope(p); field(p, out); put(p, n, out, shade(p, n)); }, idx);
      for (const { pos: q, idx: own, paint, flow } of solids) {
        const g = new THREE.BufferGeometry(), first = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(own); g.computeVertexNormals();
        const N = g.attributes.normal;
        for (let i = 0; i < q.length / 3; i++) { const p = q.slice(i * 3, i * 3 + 3), n = [N.getX(i), N.getY(i), N.getZ(i)]; put(p, n, { ...paint, flow: flow(i) }, parts.length ? Math.max(0.35, shade(p, n)) : 1); }
        for (const i of own) idx.push(first + i);
      }
      const g = new THREE.BufferGeometry();
      for (const [name, list, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['aBody', body, 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
      g.setIndex(idx);
      const mesh = new THREE.Mesh(g, hide(look));
      mesh.userData.triangles = idx.length / 3;
      return mesh;
    },
  };
  /** Surface nets over the field: a corner in every cell the skin passes through, drawn onto the skin. */
  function net(_, corner, idx) {
    const pad = cell * 1.5, from = lo.map((v) => v - pad), n = hi.map((v, k) => Math.ceil((v + pad - from[k]) / cell) + 1), [nx, ny, nz] = n, at = (i, j, k) => i + nx * (j + ny * k), D = new Float32Array(nx * ny * nz), own = new Int32Array(nx * ny * nz).fill(-1);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) D[at(i, j, k)] = field([from[0] + i * cell, from[1] + j * cell, from[2] + k * cell]);
    let count = 0;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      let s = [0, 0, 0], hits = 0;
      for (const [a, b] of EDGES) {
        const p = D[at(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))], q = D[at(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))];
        if (p < 0 === q < 0) continue;
        const t = p / (p - q); hits++;
        for (let x = 0; x < 3; x++) { const u = (a >> x) & 1, v = (b >> x) & 1; s[x] += u + (v - u) * t; }
      }
      if (!hits) continue;
      let p = [i, j, k].map((v, x) => from[x] + (v + s[x] / hits) * cell);
      for (let r = 0; r < 2; r++) { const d = field(p), g = slope(p); p = p.map((v, x) => v - g[x] * Math.max(-cell * 0.4, Math.min(cell * 0.4, d))); }
      own[at(i, j, k)] = count++;
      corner(p);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const a = D[at(i, j, k)] < 0;
      for (const [di, dj, dk, q] of FACES) {
        if (a === D[at(i + di, j + dj, k + dk)] < 0) continue;
        const [A, B, C, E] = q.map(([x, y, z]) => own[at(i + x, j + y, k + z)]);
        if (a) idx.push(A, B, C, A, C, E); else idx.push(A, C, B, A, E, C);
      }
    }
  }
  return self;
}
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
const FACES = [[1, 0, 0, [[0, -1, -1], [0, 0, -1], [0, 0, 0], [0, -1, 0]]], [0, 1, 0, [[-1, 0, -1], [-1, 0, 0], [0, 0, 0], [0, 0, -1]]], [0, 0, 1, [[-1, -1, 0], [0, -1, 0], [0, 0, 0], [-1, 0, 0]]]];

/**
 * The hide it all wears, in the game's own light: `size` (what one of its folds is, in its units), `inner` (its light), `eyes`, `rim`;
 * `young` ([{ at, r, out, turn }]) are the shadows of what lies curled behind a lit skin: `at` on it, `r` long, `out` the angle it faces; `charge` (how far the light has run up it before it fires, 0 to 1), `beat` (how full its light is), `hurt` and `dead` (0 to 1).
 */
function hide({ size = 1, inner = 0xff7428, eyes = 0xffb040, rim = 0x7a2a70, charge = 0, beat = 1, hurt = 0, dead = 0, wet = 0.42, seed = 0, young = [] } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: wet, metalness: 0, side: THREE.DoubleSide, emissive: 0xffffff });
  const u = { uSize: { value: size }, uInner: { value: new THREE.Color(inner) }, uEyes: { value: new THREE.Color(eyes) }, uRimC: { value: new THREE.Color(rim) }, uState: { value: new THREE.Vector4(charge, beat, hurt, dead) }, uSeed: { value: seed },
    uYoung: { value: Array.from({ length: 7 }, (_, i) => new THREE.Vector4(...(young[i]?.at ?? [0, 0, 0]), young[i]?.r ?? 0)) }, uCurl: { value: Array.from({ length: 7 }, (_, i) => new THREE.Vector2(young[i]?.out ?? 0, young[i]?.turn ?? 0)) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aBody; varying vec4 vBody; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = aBody; vAt = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vBody; varying vec3 vAt; uniform float uSize; uniform vec3 uInner, uEyes, uRimC; uniform vec4 uState; uniform float uSeed; uniform vec4 uYoung[ 7 ]; uniform vec2 uCurl[ 7 ]; float hiveRidge = 0.0; float hVein = 0.0; float hBroad = 0.0;
      ${SKIN_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 q = vAt / uSize + uSeed; float bone = clamp( vBody.x, 0.0, 1.0 ) * step( vBody.x, 1.5 ), stone = smoothstep( 1.4, 1.9, vBody.x ), flesh = 1.0 - max( bone, stone );
        hBroad = hiveNoise( q * 0.8 ); float mid = hiveNoise( q * 2.6 + hBroad * 2.0 ), fine = hiveNoise( q * 8.0 ), grit = hiveNoise( q * 19.0 );
        float near = 1.0 - smoothstep( 0.05, 0.2, length( fwidth( q ) ) );
        float w = abs( hiveNoise( q * 1.5 + 2.5 * hBroad ) - 0.5 ); hVein = 1.0 - smoothstep( 0.0, 0.055, w );
        float fold = abs( mid - 0.5 ) * 2.0;
        vec3 c = diffuseColor.rgb;
        vec3 f = c * ( 0.55 + 0.75 * hBroad ) * ( 0.7 + 0.45 * smoothstep( 0.0, 0.35, fold ) ) * ( 0.85 + 0.3 * fine );
        f = mix( f, f * vec3( 1.5, 0.75, 1.2 ), hVein * 0.45 );
        float streak = hiveNoise( q * vec3( 7.0, 1.1, 7.0 ) + hBroad * 3.0 ), split = 1.0 - smoothstep( 0.0, 0.05, abs( hiveNoise( q * vec3( 2.2, 0.8, 2.2 ) + 40.0 ) - 0.5 ) );
        vec3 b = c * ( 0.4 + 0.75 * hBroad ) * ( 0.66 + 0.5 * streak ) * ( 0.85 + 0.25 * fine ) * ( 1.0 - 0.45 * split );
        b = mix( b * vec3( 0.62, 0.42, 0.5 ), b, smoothstep( 0.25, 0.8, vBody.w ) );
        vec3 s = c * ( 0.6 + 0.6 * hBroad ) * ( 0.75 + 0.4 * mid ) * ( 0.8 + 0.4 * grit );
        diffuseColor.rgb = f * flesh + b * bone + s * stone;
        hiveRidge = uSize * near * ( 1.0 - 0.72 * clamp( vBody.y, 0.0, 1.0 ) ) * ( flesh * ( 0.10 * smoothstep( 0.0, 0.4, fold ) + 0.035 * fine + 0.05 * hVein ) + bone * ( 0.05 * streak + 0.02 * fine - 0.05 * split ) + stone * ( 0.12 * mid + 0.05 * fine + 0.02 * grit ) );
        float grey = dot( diffuseColor.rgb, vec3( 0.3, 0.5, 0.2 ) );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( grey ) * vec3( 0.62, 0.55, 0.5 ), uState.w * 0.85 );
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.75, 0.55, 0.6 ), uState.z * 0.2 * flesh );
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix( roughnessFactor, 0.85, clamp( vBody.x, 0.0, 1.0 ) * ( vBody.x < 2.5 ? 1.0 : 0.0 ) ); roughnessFactor = mix( roughnessFactor, 0.9, uState.w );')
      .replace('#include <normal_fragment_maps>', SKIN_NORMAL)
      .replace('#include <emissivemap_fragment>', `
      {
        float facing = saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), alive = 1.0 - uState.w, flesh = 1.0 - clamp( vBody.x, 0.0, 1.0 );
        float run = exp( -pow( ( vBody.z - uState.x * 1.15 ) / 0.16, 2.0 ) ) * step( 0.001, uState.x ) + uState.x * 0.7 * smoothstep( uState.x * 1.15, uState.x * 1.15 - 0.3, vBody.z ) * step( 0.001, uState.x );
        totalEmissiveRadiance = diffuseColor.rgb * 0.17;
        totalEmissiveRadiance += uRimC * pow( 1.0 - facing, 3.0 ) * ( 0.55 * flesh + 0.12 ) * vBody.w * ( 0.25 + 0.75 * alive );
        totalEmissiveRadiance += uInner * hVein * flesh * vBody.w * ( 0.10 + 1.7 * run * step( 0.001, vBody.z ) ) * alive;
        float through = vBody.y * ( 0.25 + 0.9 * facing * facing ) * ( 0.45 + 0.9 * hBroad ) * ( 1.0 - 0.72 * hVein );
        if ( through > 0.0 ) for ( int i = 0; i < 7; i ++ ) if ( uYoung[ i ].w > 0.0 ) {
          vec3 o = vec3( sin( uCurl[ i ].x ), 0.0, - cos( uCurl[ i ].x ) ), d = vAt - uYoung[ i ].xyz; float turn = uCurl[ i ].y;
          vec2 y = vec2( dot( d, vec3( - o.z, 0.0, o.x ) ), d.y ) / uYoung[ i ].w; y = mat2( cos( turn ), - sin( turn ), sin( turn ), cos( turn ) ) * y;
          float a = mod( atan( y.y, y.x ) + 0.35, 6.2832 ), body = abs( length( y ) - 0.44 ) - mix( 0.33, 0.0, smoothstep( 0.6, 4.4, a ) ) - 0.02 * sin( a * 11.0 ), head = length( ( y - vec2( 0.52, -0.26 ) ) * vec2( 0.85, 1.0 ) ) - 0.3;
          if ( a > 4.4 ) body = 1.0;
          float shade = 1.0 - smoothstep( -0.05, 0.09, min( body, head ) ), lit = 1.0 - smoothstep( 0.0, 0.05, length( y - vec2( 0.62, -0.26 ) ) - 0.045 );
          shade *= step( -0.4, dot( d, o ) / uYoung[ i ].w );
          through *= 1.0 - 0.95 * shade; diffuseColor.rgb *= 1.0 - 0.75 * shade; totalEmissiveRadiance *= 1.0 - 0.9 * shade; totalEmissiveRadiance += uEyes * lit * step( -0.4, dot( d, o ) / uYoung[ i ].w ) * uState.x * 1.6 * alive;
        }
        totalEmissiveRadiance += mix( vec3( 0.42, 0.015, 0.13 ), uInner, smoothstep( 0.3, 0.92, facing ) ) * through * uState.y * alive;
        if ( vBody.x > 2.5 ) totalEmissiveRadiance = uEyes * ( 0.5 + 1.8 * facing * facing ) * alive;
      }`);
  };
  m.customProgramCacheKey = () => 'clay hide';
  return m;
}

/** A model for the studio from `make(state)`, a mesh for each of its states, made once; `size` ([wide, high, long]) says what room it takes. */
export function model(name, size, make, { ground = 0, unit = 1 } = {}) {
  const made = new Map();
  return {
    name, size, unit, ...(ground === null ? { origin: true } : { ground }), pieces: { body: { object: () => new THREE.Group() } },
    pose(state, { body }) {
      const { time, burn, ...own } = state, key = JSON.stringify(own), stand = body.children[0];
      if (!made.has(key)) { const g = new THREE.Group(); g.add(...[make(own)].flat()); let n = 0; g.traverse((o) => { n += o.userData.triangles ?? 0; }); console.log(`${name} ${key}: ${n} triangles, ${g.children.length} draw(s)`); made.set(key, g); }
      stand.clear(); stand.add(made.get(key).clone());
    },
  };
}
