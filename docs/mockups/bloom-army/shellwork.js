// (From docs/mockups/still-creatures/shellwork.js, with bare steel and a second light added: the machine under the shell.)
// What the second round's still creatures are made of: hard plates with bevelled edges that lap over one another, horns, lit
// cores behind them, cut glass, broken stone. Each creature is one mesh in one draw, its shade worked out as it is made.
//
//   const s = work();
//   s.plate((u, v) => [x, y, z], { t: 0.3 });        // a plate over (0..1, 0..1), its outside where that goes, `t` thick
//   s.horn([[0, 0, 0], [0, 4, 0]], [[1, 0.6], [0, 0]]); s.core([0, 2, 0], [1, 2, 1]); s.shard([0, 0, 0], [0, 3, 0], 0.8);
//   s.within(turnAbout([0, 1, 0], [1, 0, 0], 0.5), () => { ... });   // all drawn in there, turned
//   const mesh = s.finish({ inner: 0xff7428, size: 2 });
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { SKIN_NORMAL, SKIN_PARS } from '../../../src/render/flesh.js';

export const TAU = Math.PI * 2;
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
/** A place `r` out and `y` up round the upright at angle `a` (0: ahead, -z). */
export const round = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
export const each = (n, f, off = 0) => { for (let i = 0; i < n; i++) f(((i + off) / n) * TAU, i); };
export const mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
/** The smooth line through `pts` (numbers or places) at `t`, 0 to 1. */
export function along(pts, t) {
  if (!Array.isArray(pts[0])) return along(pts.map((p) => [p]), t)[0];
  const x = Math.min(0.99999, Math.max(0, t)) * (pts.length - 1), i = Math.floor(x), f = x - i, P = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))], [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
  return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3));
}
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
/** Turned by `by` about the line through `at` along `axis`, then moved by `slide`. */
export const turnAbout = (at, axis, by, slide = [0, 0, 0]) => new THREE.Matrix4().makeTranslation(...at.map((v, i) => v + slide[i])).multiply(new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(...axis).normalize(), by)).multiply(new THREE.Matrix4().makeTranslation(...at.map((v) => -v)));

/** What a face is: its colour, and its kind (0 dark shell, 1 bone, 2 stone, 3 light, 4 glass, 5 steel, 6 the second light). */
export const stuff = (hex, kind) => ({ c: new THREE.Color(hex).toArray(), kind });
export const BONE = stuff(0xb9ae95, 1), IVORY = stuff(0xd0c7b0, 1), HORN = stuff(0x94876d, 1), PLUM = stuff(0x74385f, 0), DARK = stuff(0x2a1c30, 0), STONE = stuff(0x6b6a70, 2), LIGHT = stuff(0x201018, 3), GLASS = stuff(0x2a1420, 4), STEEL = stuff(0x9097a2, 5), IRON = stuff(0x565b66, 5), FIRE = stuff(0x201018, 6);

export function work() {
  const pos = [], col = [], body = [], plate = [], stack = [new THREE.Matrix4()], v3 = new THREE.Vector3();
  const tri = (a, b, c, paint, flow, uv) => { for (const [i, p] of [a, b, c].entries()) { v3.set(...p).applyMatrix4(stack.at(-1)); pos.push(v3.x, v3.y, v3.z); col.push(...paint.c); body.push(paint.kind, Array.isArray(flow) ? flow[i] : flow); plate.push(...(uv ? uv[i] : [0.5, 0.5, 0, 0])); } };
  const quad = (a, b, c, d, paint, f = 0, uv = null) => { const F = Array.isArray(f) ? f : [f, f, f, f]; tri(a, b, c, paint, [F[0], F[1], F[2]], uv && [uv[0], uv[1], uv[2]]); tri(a, c, d, paint, [F[0], F[2], F[3]], uv && [uv[0], uv[2], uv[3]]); };
  const self = {
    tri, quad,
    within(m, draw) { stack.push(stack.at(-1).clone().multiply(m)); draw(); stack.pop(); return self; },
    /** A plate: its outside at `P(u, v)`, `t` thick, its edges cut back; seen from inside it is dark shell. `flow` its place in the run of light; `paint` may be told by (u, v). `thin`: one sheet, no edges to it. */
    plate(P, { t = 0.3, nu = 4, nv = 5, paint = BONE, rim = IVORY, bevel = 0.09, flow = 0, out = null, thin = false } = {}) {
      const list = (n, b) => thin ? Array.from({ length: n + 1 }, (_, i) => i / n) : [0, ...Array.from({ length: n + 1 }, (_, i) => b + ((1 - 2 * b) * i) / n), 1], U = list(nu, bevel), V = list(nv, bevel * 0.8), e = 0.004;
      const grid = V.map((v) => U.map((u) => P(u, v))), W = Math.hypot(...sub(P(1, 0.45), P(0, 0.45))), L = [0, 1, 2, 3].reduce((s, i) => s + Math.hypot(...sub(P(0.5, (i + 1) / 4), P(0.5, i / 4))), 0);
      const mid = [0, 1, 2].map((k) => (P(0, 0.5)[k] + P(1, 0.5)[k]) / 2), n0 = cross(sub(P(0.5 + e, 0.5), P(0.5 - e, 0.5)), sub(P(0.5, 0.5 + e), P(0.5, 0.5 - e))), s = Math.sign(dot(n0, out ?? sub(P(0.5, 0.5), mid))) || 1;
      const N = (u, v) => unit(cross(sub(P(Math.min(1, u + e), v), P(Math.max(0, u - e), v)), sub(P(u, Math.min(1, v + e)), P(u, Math.max(0, v - e)))).map((x) => x * s));
      const sink = (i, j, h) => { const n = N(Math.min(0.97, Math.max(0.03, U[j])), Math.min(0.97, Math.max(0.03, V[i]))); return grid[i][j].map((x, k) => x - n[k] * h); };
      const edge = (i, j) => !thin && (i === 0 || j === 0 || i === V.length - 1 || j === U.length - 1), top = grid.map((r, i) => r.map((p, j) => (edge(i, j) ? sink(i, j, t * 0.45) : p)));
      const f = (v) => (Array.isArray(flow) ? mix(flow[0], flow[1], v) : flow), put = (a, b, c, d, ...o) => (s > 0 ? quad(a, b, c, d, ...o) : quad(a, d, c, b, o[0], o[1] && [o[1][0], o[1][3], o[1][2], o[1][1]], o[2] && [o[2][0], o[2][3], o[2][2], o[2][1]]));
      for (let i = 0; i < V.length - 1; i++) for (let j = 0; j < U.length - 1; j++) put(top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j], edge(i, j) || edge(i + 1, j + 1) ? rim : typeof paint === 'function' ? paint((U[j] + U[j + 1]) / 2, (V[i] + V[i + 1]) / 2) : paint, [f(V[i]), f(V[i]), f(V[i + 1]), f(V[i + 1])], [[U[j], V[i], W, L], [U[j + 1], V[i], W, L], [U[j + 1], V[i + 1], W, L], [U[j], V[i + 1], W, L]]);
      const ring = thin ? [] : [...U.map((_, j) => [0, j]), ...V.map((_, i) => [i, U.length - 1]).slice(1), ...U.map((_, j) => [V.length - 1, U.length - 1 - j]).slice(1), ...V.map((_, i) => [V.length - 1 - i, 0]).slice(1)];
      for (let q = 0; q < ring.length - 1; q++) { const [a, b] = [ring[q], ring[q + 1]]; put(sink(...a, t), sink(...b, t), top[b[0]][b[1]], top[a[0]][a[1]], HORN, [f(V[a[0]]), f(V[b[0]]), f(V[b[0]]), f(V[a[0]])]); }
      return self;
    },
    /** A horn along `pts`, `sizes` ([half its width, half its thickness]) along it, `side` across it, keeled down its back: `n` its faces, `rows` its steps, `twist` how far it winds. */
    horn(pts, sizes, { side = [1, 0, 0], n = 6, rows = (pts.length - 1) * 3, paint = BONE, tip = IVORY, flow = 0, twist = 0, section = null } = {}) {
      const ring = Array.from({ length: rows + 1 }, (_, i) => {
        const v = i / rows, p = along(pts, v), way = unit(sub(along(pts, Math.min(1, v + 0.01)), along(pts, Math.max(0, v - 0.01)))), up = unit(cross(way, side)), across = unit(cross(up, way)), [w, h] = along(sizes, v).map((x) => Math.max(0.004, x));
        return Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU + twist * v, q = section ? section(j / n, v) : 1; return p.map((x, k) => x + across[k] * Math.cos(a) * w * q + up[k] * Math.sin(a) * h * q); });
      });
      const L = sizes.length && Math.hypot(...sub(pts.at(-1), pts[0])), f = (i) => (Array.isArray(flow) ? mix(flow[0], flow[1], i / rows) : flow);
      for (let i = 0; i < rows; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, W = sizes[0][0] * 1.5, uv = (u, q) => [u, q / rows, -W, L]; quad(ring[i][j], ring[i][k], ring[i + 1][k], ring[i + 1][j], tip && i >= rows - 2 ? tip : typeof paint === 'function' ? paint(j / n, i / rows) : paint, [f(i), f(i), f(i + 1), f(i + 1)], [uv(0, i), uv(1, i), uv(1, i + 1), uv(0, i + 1)]); }
      return self;
    },
    /** A closed body of light (or of what `paint` says): an egg at `at`, its rows and faces few, its light in `slats` of dark shell if asked. */
    core(at, [rx, ry, rz], { nu = 12, nv = 7, paint = LIGHT, flow = 0.5, from = 0, to = 1 } = {}) {
      const P = (i, j) => { const e = (from + ((to - from) * i) / nv) * Math.PI, a = (j / nu) * TAU; return [at[0] + Math.sin(a) * Math.sin(e) * rx, at[1] - Math.cos(e) * ry, at[2] - Math.cos(a) * Math.sin(e) * rz]; };
      for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const uv = (a, b) => [a / nu, b / nv, -1, 1]; if (i === nv - 1 && to === 1) tri(P(i, j), P(i + 1, j), P(i, j + 1), paint, flow, [uv(j, i), uv(j, i + 1), uv(j + 1, i)]); else if (i === 0 && from === 0) tri(P(0, j), P(1, j), P(1, j + 1), paint, flow, [uv(j, 0), uv(j, 1), uv(j + 1, 1)]); else quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), paint, flow, [uv(j, i), uv(j, i + 1), uv(j + 1, i + 1), uv(j + 1, i)]); }
      return self;
    },
    /** A shard of glass from `a` to its point `b`, `r` thick, `n` uneven faces, its shoulder at `at`. */
    shard(a, b, r, { n = 6, at = 0.72, base = 0.72, salt = a[0] * 3.1 + a[2] * 1.7 + r, paint = GLASS, flow = [0.2, 1], blunt = 0.12 } = {}) {
      const way = unit(sub(b, a)), side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, way), long = Math.hypot(...sub(b, a));
      const spin = hash(salt, 1) * TAU, out = Array.from({ length: n }, (_, j) => [((j + 0.55 * (hash(salt, j) - 0.5)) / n) * TAU + spin, 0.82 + 0.3 * hash(j, salt)]);
      const ring = (t, q, tilt = 0) => out.map(([g, k]) => { const x = Math.cos(g) * r * k * q, y = Math.sin(g) * r * k * q, d = t * long + tilt * x; return a.map((v, i) => v + way[i] * d + side[i] * x + up[i] * y); });
      const R = [ring(0, base), ring(at, 1, 0.5), ring(1, blunt, 0.4)], T = [0, at, 1], f = T.map((t) => mix(flow[0], flow[1], t));
      for (let i = 0; i < 2; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n, uv = (u, t) => [u, t, r, long]; quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j], paint, [f[i], f[i], f[i + 1], f[i + 1]], [uv(0, T[i]), uv(1, T[i]), uv(1, T[i + 1]), uv(0, T[i + 1])]); }
      const top = b; for (let j = 0; j < n; j++) tri(R[2][j], R[2][(j + 1) % n], top, paint, f[2], [[0, 0.98, r, long], [1, 0.98, r, long], [0.5, 1, r, long]]);
      return self;
    },
    get triangles() { return pos.length / 9; },
    /** The whole of it as one mesh. */
    finish(look = {}) {
      const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g0.setAttribute('aBody', new THREE.Float32BufferAttribute(body, 2)); g0.setAttribute('aPlate', new THREE.Float32BufferAttribute(plate, 4));
      const g = toCreasedNormals(g0, look.crease ?? 0.5); g.setAttribute('aShade', new THREE.Float32BufferAttribute(shade(g), 1));
      const mesh = new THREE.Mesh(g, coat(look)); mesh.userData.triangles = pos.length / 9; return mesh;
    },
  };
  return self;
}

/** How open to the sky each corner of `g` is, 0 to 1, by the cells its faces fill. */
function shade(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, box = new THREE.Box3().setFromArray(p), size = box.getSize(new THREE.Vector3()), cell = Math.max(size.x, size.y, size.z) / 44, full = new Set(), known = new Map(), out = new Float32Array(p.length / 3), key = (x, y, z) => (Math.floor((x - box.min.x) / cell) + 2) + 64 * ((Math.floor((y - box.min.y) / cell) + 2) + 64 * (Math.floor((z - box.min.z) / cell) + 2));
  for (let i = 0; i < p.length; i += 9) {
    const long = Math.max(Math.hypot(p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]), Math.hypot(p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2])), k = Math.min(40, Math.ceil(long / cell) + 1);
    for (let a = 0; a <= k; a++) for (let b = 0; a + b <= k; b++) { const c = k - a - b; full.add(key((p[i] * a + p[i + 3] * b + p[i + 6] * c) / k, (p[i + 1] * a + p[i + 4] * b + p[i + 7] * c) / k, (p[i + 2] * a + p[i + 5] * b + p[i + 8] * c) / k)); }
  }
  const ways = Array.from({ length: 22 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 22, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  for (let i = 0; i < out.length; i++) {
    const [x, y, z, nx, ny, nz] = [p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2]], id = [x, y, z, nx, ny, nz].map((v) => v.toFixed(2)).join();
    if (!known.has(id)) {
      let open = 0, all = 0;
      for (const w of ways) { const up = w[0] * nx + w[1] * ny + w[2] * nz; if (up < 0.25) continue; let hit = 0; for (let s = 2.1; s < 9; s += 1.1) if (full.has(key(x + (nx * 0.8 + w[0] * s) * cell, y + (ny * 0.8 + w[1] * s) * cell, z + (nz * 0.8 + w[2] * s) * cell))) { hit = 1 - (s - 2) / 9; break; } all += up; open += up * (1 - hit); }
      known.set(id, all ? open / all : 1);
    }
    out[i] = known.get(id);
  }
  return out;
}

/**
 * What it wears, in the game's own light: `inner` its light, `size` a middling plate's width (what its lines are measured by). `beat` how full its light is,
 * `charge` how far that has run up it before it acts, `dead` (0 or 1), and where it was struck: `hit` ([x, y, z]), the ripple of light `ripple` off it, the plates cracked within `crack` of it.
 */
export function coat({ size = 1, inner = 0xff7428, second = 0xffb060, charge = 0, beat = 1, dead = 0, hit = [0, 0, 0], ripple = 0, crack = 0, seed = 0, fill = 0.2, relief = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, emissive: 0xffffff });
  const u = { uSize: { value: size }, uInner: { value: new THREE.Color(inner) }, uSecond: { value: new THREE.Color(second) }, uState: { value: new THREE.Vector4(charge, beat, fill, dead) }, uHit: { value: new THREE.Vector4(...hit, ripple) }, uCrack: { value: crack }, uSeed: { value: seed }, uRelief: { value: relief } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aBody; attribute vec4 aPlate; attribute float aShade; varying vec2 vBody; varying vec4 vPlate; varying float vShade; varying vec3 vAt, vEye;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = aBody; vPlate = aPlate; vShade = aShade; vAt = position; vEye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vBody; varying vec4 vPlate; varying float vShade; varying vec3 vAt, vEye; uniform float uSize, uCrack, uSeed, uRelief; uniform vec3 uInner, uSecond; uniform vec4 uState, uHit;
      float hiveRidge = 0.0, kBone, kStone, kLight, kGlass, kDark, kSteel, kSecond, cracked, inside, within;
      ${SKIN_PARS}
      float line( float d, float w, float a ) { return 1.0 - smoothstep( w, w + a * 1.5 + 1e-5, abs( d ) ); }
      float breaks( vec3 p ) { vec3 i = floor( p ), f = fract( p ); float a = 9.0, b = 9.0; for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) for ( int z = -1; z <= 1; z ++ ) { vec3 g = vec3( x, y, z ), q = g + vec3( hiveHash( i + g ), hiveHash( i + g + 7.3 ), hiveHash( i + g + 3.7 ) ) - f; float d = length( q ); if ( d < a ) { b = a; a = d; } else b = min( b, d ); } return b - a; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float kind = floor( vBody.x + 0.5 ); kDark = kind == 0.0 ? 1.0 : 0.0; kBone = kind == 1.0 ? 1.0 : 0.0; kStone = kind == 2.0 ? 1.0 : 0.0; kSteel = kind == 5.0 ? 1.0 : 0.0; kSecond = kind == 6.0 ? 1.0 : 0.0; kLight = kind == 3.0 || kind == 6.0 ? 1.0 : 0.0; kGlass = kind == 4.0 ? 1.0 : 0.0;
        inside = gl_FrontFacing || kLight + kGlass + kStone > 0.0 ? 0.0 : 1.0;
        vec3 q = vAt / uSize + uSeed; float broad = hiveNoise( q * 0.9 ), mid = hiveNoise( q * 3.1 ), fine = hiveNoise( q * 11.0 ), near = 1.0 - smoothstep( 0.06, 0.25, length( fwidth( q ) ) );
        vec3 c = diffuseColor.rgb;
        // Bone: laid down in bands, each a fine cut line, a cut run round inside its edge, its lip worn pale.
        float W = vPlate.z / uSize, L = abs( vPlate.w ) / uSize, e = W > 0.0 ? min( min( vPlate.x, 1.0 - vPlate.x ) * W, min( vPlate.y, 1.0 - vPlate.y ) * L ) : 9.0;
        float grown = pow( max( vPlate.y, 0.0 ), 0.75 ) * L * 2.1 - ( W > 0.0 ? 0.9 * W * pow( abs( 2.0 * vPlate.x - 1.0 ), 2.0 ) : 0.0 ) + 8.0, wide = min( fwidth( grown ), 0.5 ), band = L > 0.0 ? line( fract( grown ) - 0.5, 0.025, wide ) * near * ( 1.0 - smoothstep( 0.15, 0.4, wide ) ) : 0.0, tone = L > 0.0 ? hiveHash( vec3( floor( grown + 0.5 ), 3.0, floor( L * 7.0 ) ) ) : 0.5, groove = line( e - 0.17, 0.014, fwidth( e ) ) * near;
        c *= mix( 1.0, ( 0.88 + 0.16 * broad ) * ( 0.94 + 0.1 * tone ) * ( 0.97 + 0.06 * fine ) * ( 1.0 - 0.2 * band ) * ( 1.0 - 0.5 * groove ), kBone );
        c = mix( c, c * ( 0.62 + 0.55 * broad ) * ( 0.75 + 0.45 * mid ) * ( 0.8 + 0.4 * fine ), kStone );
        // Steel: turned in rings, scuffed.
        { float turns = vPlate.y * abs( vPlate.w ) / uSize * 2.6; c *= mix( 1.0, ( 0.72 + 0.4 * mid ) * ( 1.0 - 0.55 * line( fract( turns ) - 0.5, 0.05, min( fwidth( turns ), 0.4 ) ) ), kSteel ); }
        c = mix( c, vec3( 0.085, 0.062, 0.05 ) * ( 0.85 + 0.3 * mid ), inside );
        c *= mix( 1.0, 0.42 + 0.58 * smoothstep( 0.05, 0.75, vShade ), 1.0 - kLight );
        hiveRidge = uSize * uRelief * near * ( 1.0 - inside ) * ( kBone * ( -0.022 * band - 0.03 * groove + 0.004 * fine ) + kStone * ( 0.12 * mid + 0.045 * fine ) );
        within = distance( vAt, uHit.xyz ); cracked = 0.0;
        if ( uCrack > 0.0 && kLight < 0.5 ) { float b = breaks( vAt / uSize * 1.7 + 3.1 ), far = within / uCrack; cracked = ( 1.0 - smoothstep( 0.0, 0.075 * ( 1.0 - far ) + 0.002, b ) ) * step( far, 1.0 ); c *= 1.0 - 0.45 * ( 1.0 - smoothstep( 0.0, 0.55, far ) ); c *= 1.0 - 0.8 * cracked; }
        float grey = dot( c, vec3( 0.3, 0.5, 0.2 ) );
        c = mix( c, mix( vec3( grey ), c, 0.35 ) * vec3( 0.60, 0.56, 0.54 ) * ( 0.55 + 0.6 * mid ), uState.w );
        diffuseColor.rgb = c;
      }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = kBone * 0.52 + kDark * 0.38 + kStone * 0.95 + kLight * 0.5 + kGlass * 0.3 + kSteel * 0.38; roughnessFactor = mix( max( roughnessFactor, 0.6 * inside ), 0.9, uState.w * 0.8 );')
      .replace('#include <normal_fragment_maps>', SKIN_NORMAL)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = kSteel * 0.35;')
      .replace('#include <emissivemap_fragment>', `
      {
        vec3 inn = kSecond > 0.5 ? uSecond : uInner;
        float facing = saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), alive = 1.0 - uState.w, full = uState.y;
        float run = uState.x > 0.0 ? exp( -pow( ( vBody.y - uState.x * 1.1 ) / 0.2, 2.0 ) ) + 0.6 * step( vBody.y, uState.x ) : 0.0;
        vec3 hot = inn * vec3( 1.1, 1.7, 1.4 ) + vec3( 0.06, 0.05, 0.02 ), leak = inn * vec3( 1.0, inn.g > inn.r ? 0.75 : 1.9, 1.2 ) + vec3( 0.0, 0.05, 0.02 );
        totalEmissiveRadiance = diffuseColor.rgb * uState.z * ( 0.5 + 0.5 * vShade );
        // What light gets out between the plates lies on whatever is deep among them.
        float deep = pow( 1.0 - vShade, 2.0 );
        totalEmissiveRadiance += leak * diffuseColor.rgb * ( 1.5 * deep + inside * 2.2 ) * full * ( 1.0 + 0.8 * run ) * ( kBone + kDark ) * alive;
        // The light itself: brightest where it faces you, its edges deep, dark laths across it.
        float lath = line( fract( vPlate.y * 7.0 ) - 0.5, 0.05, fwidth( vPlate.y * 7.0 ) );
        totalEmissiveRadiance += kLight * mix( inn * vec3( 0.55, 0.3, 0.45 ), mix( inn, hot, 0.3 * uState.x + 0.3 * facing + 0.3 * saturate( full - 1.0 ) ), smoothstep( 0.15, 0.9, facing ) ) * ( 0.75 + 0.35 * hiveNoise( vAt / uSize * 2.0 ) ) * ( 1.0 - 0.45 * lath ) * full * 0.85 * ( 1.0 + 0.4 * run ) * alive;
        if ( kGlass > 0.5 ) {
          // Cut glass: each face its own tone, flaws and a lit heart that shift behind it as you pass, its edges bright.
          vec3 view = normalize( vAt - vEye ), n0 = normalize( cross( dFdx( vAt ), dFdy( vAt ) ) );
          float tone = hiveHash( floor( abs( n0 ) * 9.0 ) + 1.0 ), heart = 1.0 - smoothstep( 0.0, 1.0, vPlate.y );
          vec3 p = ( vAt + refract( view, n0 * -sign( dot( view, n0 ) ), 0.66 ) * uSize * 0.55 ) / uSize;
          float flaw = abs( hiveNoise( p * 1.6 + 9.0 ) - 0.5 ) * 2.0, cut = 1.0 - smoothstep( 0.02, 0.05, min( vPlate.x, 1.0 - vPlate.x ) );
          float glow = ( 0.34 + 0.55 * tone * tone + 0.6 * heart * heart + 0.35 * smoothstep( 0.5, 0.95, flaw ) ) * ( 0.6 + 0.4 * vShade );
          totalEmissiveRadiance = mix( inn * vec3( 0.75, 0.4, 0.35 ), mix( inn, hot, 0.4 * heart ), saturate( glow * 1.3 ) ) * glow * full * ( 1.0 + 0.6 * run ) * alive + mix( inn, vec3( 1.0 ), 0.55 ) * ( 0.32 * cut + 0.3 * pow( 1.0 - facing, 3.0 ) ) * ( 0.25 + 0.75 * alive ) * mix( 1.0, 0.3, uState.w );
          diffuseColor.rgb = mix( inn * 0.10 + 0.02, vec3( 0.06, 0.055, 0.06 ) * ( 0.6 + tone ), uState.w );
        }
        if ( uHit.w > 0.0 ) {
          float ring = exp( -pow( ( within - uHit.w ) / ( 0.16 * uSize ), 2.0 ) ), core = exp( - within / ( 0.3 * uSize ) );
          totalEmissiveRadiance += mix( inn, hot, 0.5 ) * ( ring * ( 0.34 + 0.5 * deep + 0.12 * kGlass ) + 0.9 * core ) * alive;
        }
        totalEmissiveRadiance += mix( inn, hot, 0.4 ) * cracked * ( 0.35 + 1.1 * exp( - within / ( uCrack * 0.35 + 1e-4 ) ) ) * full * alive;
      }`);
  };
  m.customProgramCacheKey = () => 'shellwork-steel';
  return m;
}

/** A model for the studio from `make(state)`, a mesh for each of its states, made once; `size` ([wide, high, long]) says what room it takes. */
export function model(name, size, make, { ground = 0, unit: one = 1 } = {}) {
  const made = new Map();
  return {
    name, size, unit: one, make, ...(ground === null ? { origin: true } : { ground }), pieces: { body: { object: () => new THREE.Group() } },
    pose(state, { body: own }) {
      const { time, burn, ...now } = state, key = JSON.stringify(now), stand = own.children[0];
      if (!made.has(key)) made.set(key, make(now));
      stand.clear(); stand.add(made.get(key).clone());
    },
  };
}
