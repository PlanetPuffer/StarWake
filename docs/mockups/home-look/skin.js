// What the home base wears, drawn per pixel by the metre: armour plates with their seams, rows of lit windows, bedded rock,
// decks and green. One material for the whole base. And its sky and the cloud lying in the valley.
import * as THREE from 'three';
import { radialFog } from '../../../src/render/fog.js';

const HASH = /* glsl */ `
  float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 7.1) * 0.25 + vn(p * 4.1 + 3.7) * 0.125 + vn(p * 8.3 + 1.9) * 0.0625; }`;

/** The same two noises out of one small picture, a look-up each; `w`: how much of `p` a pixel covers. */
const BAKED = /* glsl */ `
  uniform sampler2D uNoise;
  float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  vec2 both(vec2 p, float w) { return textureLod(uNoise, p / 64.0, log2(max(w * 16.0, 1.0))).rg; }
  float fbm(vec2 p, float w) { return both(p, w).r; }
  float vn(vec2 p, float w) { return both(p, w).g; }`;
/** Red: four octaves, green: one; it repeats every 64. */
function bakeNoise() {
  const N = 1024, L = 64, data = new Uint8Array(N * N * 4), rnd = (x, y, n) => { const v = Math.sin(x * 127.1 + y * 311.7 + n) * 43758.5453; return v - Math.floor(v); }, grids = [1, 2, 4, 8].map((k) => { const n = L * k, g = new Float32Array(n * n); for (let i = 0; i < n * n; i++) g[i] = rnd(i % n, Math.floor(i / n), n); return [n, g]; });
  const at = ([n, g], x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (p, r) => g[(r % n) * n + (p % n)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let b = 0, k = 0; b < N; b++) for (let a = 0; a < N; a++, k += 4) { let sum = 0, one = 0; grids.forEach((g, o) => { const s = (L * 2 ** o) / N, v = at(g, a * s, b * s); if (!o) one = v; sum += v * 0.5 ** (o + 1); }); data[k] = sum * 255; data[k + 1] = one * 255; data[k + 3] = 255; }
  const t = new THREE.DataTexture(data, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
let noise = null;
export const noiseMap = () => ({ value: (noise ??= bakeNoise()) });

const SKIN = /* glsl */ `
  #include <color_fragment>
  {
    vec2 m = vMetre; float k = floor(vKind + 0.5), w = max(length(fwidth(m)), 1e-4), W = max(length(fwidth(vWorld)), 1e-4); bool off = k == 9.0; if (off) k = 2.0;
    vec3 c = diffuseColor.rgb;
    if (k == 1.0 || k == 5.0 || k == 6.0 || k == 2.0) {
      vec2 cell = k == 5.0 ? vec2(9.0, 9.0) : k == 6.0 ? vec2(3.6, 1.7) : vec2(8.5, 3.6);
      vec2 q = m / cell; float row = floor(q.y); q.x += hh(vec2(row, 3.0));
      vec2 id = floor(q), f = fract(q); float h = hh(id + 0.5);
      if (h > 0.55 && k != 5.0) { f.x *= 2.0; id.x += 0.31 * floor(f.x); f.x = fract(f.x); cell.x *= 0.5; }
      vec2 d = min(f, 1.0 - f) * cell; float near = 1.0 - smoothstep(0.7, 3.2, w);
      float seam = clamp((0.09 - min(d.x, d.y)) / w + 0.5, 0.0, 1.0) * clamp(0.2 / w, 0.25, 1.0);
      float tone = hh(id * 1.7 + 9.0);
      c *= 1.0 + near * ((tone - 0.5) * 0.2 - (tone > 0.9 ? 0.16 : 0.0));
      c *= 1.0 - 0.5 * seam * near;
      c *= 0.94 + 0.12 * fbm(m * vec2(0.5, 0.09), w * 0.5); // rain has run down it
    }
    if (k == 2.0) {
      vec2 cell = vec2(2.3, 3.0), q = m / cell, id = floor(q), f = fract(q);
      vec2 e = smoothstep(vec2(0.0), vec2(w * 0.6) / cell, vec2(0.33, 0.28) - abs(f - 0.5)); float pane = e.x * e.y;
      pane = mix(pane, 0.36, smoothstep(0.9, 2.4, w));
      float lit = step(0.42, hh(id + 2.7));
      lit = off ? 0.0 : mix(lit, 0.58, smoothstep(0.9, 2.4, w));
      c = mix(c, vec3(0.035, 0.05, 0.07), pane);
      totalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * lit * pane * (0.55 + 0.5 * hh(id));
    }
    if (k == 3.0) { // rock in beds, stained down its face
      float y = vWorld.y + 5.0 * vn(vWorld.xz * 0.02, W * 0.02) + 1.2 * vn(vWorld.xz * 0.15, W * 0.15), b = vn(vec2(y * 0.62, 1.0), W * 0.62), fineBed = vn(vec2(y * 2.3, 5.0), W * 2.3);
      float side = 1.0 - smoothstep(0.55, 0.85, abs(vUp)), stain = fbm(vec2(m.x * 0.22, vWorld.y * 0.035), w * 0.22);
      c *= mix(1.0, 0.8 + 0.27 * b + 0.12 * (fineBed - 0.5) * (1.0 - smoothstep(0.4, 1.6, w)), side);
      c *= mix(vec3(1.0), vec3(0.83, 0.78, 0.76), side * smoothstep(0.5, 0.68, stain));
      float crack = abs(vn(vec2(m.x * 0.13 + 0.4 * b, 3.0 + floor(y * 0.08)), w * 0.13) - 0.5);
      c *= 1.0 - 0.32 * side * (1.0 - smoothstep(0.0, 0.03 + w * 0.02, crack));
      c = mix(c, vec3(0.2, 0.27, 0.09), 0.85 * smoothstep(0.62, 0.9, vUp) * smoothstep(0.34, 0.56, fbm(vWorld.xz * 0.11, W * 0.11)));
    }
    if (k == 4.0) { float g = fbm(vWorld.xz * 0.35 + vWorld.y * 0.2, W * 0.35); c *= 0.75 + 0.95 * g; c = mix(c, c * vec3(1.3, 1.12, 0.95), smoothstep(0.35, 0.7, vn(vWorld.xz * 0.09 + vWorld.y * 0.05, W * 0.09))); }
    if (k == 8.0) c *= 0.72 + 0.6 * fbm(vWorld.xz * vec2(0.9, 1.3), W);
    if (k == 7.0) { // a lit room seen through its glass
      float bar = min(abs(fract(m.x / 2.7) - 0.5) * 2.7, 9.0);
      float glass = mix(smoothstep(0.07, 0.07 + w, bar), 0.85, smoothstep(0.6, 1.6, w));
      totalEmissiveRadiance += c * glass * (0.55 + 0.6 * vn(m * 0.45, w * 0.45)); c *= 0.1;
    }
    #ifdef BURNS
      for (int i = 0; i < BURNS; i++) { vec3 d = vWorld - uBurn[i].xyz; float near = 1.0 - length(d) / uBurn[i].w; if (near > 0.0) { float soot = smoothstep(0.1, 0.6, near + 0.7 * (fbm(vWorld.xz * 0.13 + vWorld.y * 0.17, W * 0.2) - 0.45)); c *= 1.0 - 0.8 * soot; totalEmissiveRadiance *= 1.0 - soot; } }
    #endif
    // What the ground and the sky throw back into the shade; the deep pink takes the most, or it goes black there.
    totalEmissiveRadiance += c * (0.05 + 0.42 * (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)))) * vOpen;
    diffuseColor.rgb = c * vOpen;
    totalEmissiveRadiance *= mix(1.0, vOpen, 0.3);
  }`;

/** The base's one material. Its geometry carries `metre`, `kind` and `open` (how much sky each point sees). */
export function skinMaterial(map = null, burns = []) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map })), fogged = material.onBeforeCompile;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    shader.uniforms.uNoise = noiseMap(); shader.uniforms.uBurn = { value: burns.map((b) => new THREE.Vector4(...b)) };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 metre; attribute float kind, open; varying vec2 vMetre; varying float vKind, vOpen, vUp; varying vec3 vWorld;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMetre = metre; vKind = kind; vOpen = open; vUp = abs(normal.y); vWorld = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vMetre; varying float vKind, vOpen, vUp; varying vec3 vWorld;${burns.length ? `\n#define BURNS ${burns.length}\nuniform vec4 uBurn[BURNS];` : ''}${BAKED}`).replace('#include <color_fragment>', SKIN);
  };
  material.customProgramCacheKey = () => `home${!!map}${burns.length}`;
  return material;
}

/** How the baked sky lies in its picture: round by angle, up from just under the horizon, finest there. */
const LOW = -0.12, SPAN = 1.7, BEND = 1.7;
/** The sky from the plateau, drawn once into a picture: towers of cloud along the horizon, thin high cloud, and the ringed neighbour the planet goes round with. */
export function createSky(renderer, horizon, sunDir) {
  const baked = new THREE.WebGLRenderTarget(8192, 1536, { depthBuffer: false }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uHorizon: { value: horizon.clone() }, uMoon: { value: new THREE.Vector3(-0.16, 0.098, -0.98).normalize() } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform vec3 uHorizon, uMoon; varying vec2 vAt;
      ${HASH}
      float tower(vec2 p) { // how thick the cloud is at (round, up), both in radians
        float base = fbm(vec2(p.x * 3.1, 2.0)), top = 0.02 + 0.3 * smoothstep(0.3, 0.72, base);
        float puff = fbm(vec2(p.x * 15.0, p.y * 24.0)) + 0.45 * fbm(vec2(p.x * 46.0, p.y * 70.0) + 4.0);
        return smoothstep(-0.03, 0.06, top * (0.35 + 1.05 * puff) - p.y) * smoothstep(-0.01, 0.035, p.y);
      }
      void main() {
        float turn = (vAt.x - 0.5) * 6.2831853, rise = ${LOW} + ${SPAN} * pow(vAt.y, ${BEND}); vec3 d = vec3(sin(turn) * cos(rise), sin(rise), -cos(turn) * cos(rise)); float up = max(d.y, 0.0);
        vec3 c = mix(uHorizon, vec3(0.15, 0.24, 0.54), 1.0 - exp(-up * 9.0));
        c = mix(c, vec3(0.04, 0.09, 0.32), smoothstep(0.12, 0.75, up));
        vec3 r = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), t = cross(r, uMoon); vec2 q = vec2(dot(d, r), dot(d, t)); // the neighbour
        if (dot(d, uMoon) > 0.0) {
          float R = 0.075, l = length(q); vec2 e = mat2(0.94, 0.34, -0.34, 0.94) * q; float ring = length(e * vec2(1.0, 4.6)), band = smoothstep(0.1, 0.104, ring) * smoothstep(0.158, 0.152, ring) * (0.55 + 0.45 * sin(ring * 420.0));
          float face = smoothstep(R, R - 0.0015, l), lit = smoothstep(-0.25, 0.9, dot(vec3(q / R, sqrt(max(0.0, 1.0 - l * l / (R * R)))), normalize(vec3(-0.75, 0.35, 0.5))));
          float clear = 0.7 * smoothstep(0.0, 0.1, d.y);
          c = mix(c, c * 0.72 + vec3(0.62, 0.5, 0.5) * lit * (0.85 + 0.15 * sin(e.y * 190.0 + 3.0 * vn(e * 40.0))), face * clear);
          c = mix(c, c + vec3(0.42, 0.34, 0.36), band * (1.0 - face * step(0.0, e.y)) * clear);
        }
        vec2 p = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
        float high = smoothstep(0.42, 0.75, fbm(vec2(p.x * 2.2 + p.y * 5.0, p.y * 17.0))) * smoothstep(0.05, 0.3, up);
        c = mix(c, vec3(0.6, 0.55, 0.64), high * 0.5);
        float thick = tower(p);
        if (thick > 0.0) {
          float shade = clamp(0.5 + 1.5 * (thick - tower(p + vec2(-0.022, 0.02))) + 1.3 * p.y, 0.0, 1.0);
          float lump = fbm(vec2(p.x * 24.0, p.y * 36.0));
          vec3 cloud = mix(vec3(0.3, 0.29, 0.47), vec3(0.8, 0.69, 0.61), smoothstep(0.2, 0.95, shade * 0.6 + lump * 0.75) * smoothstep(-0.03, 0.075, p.y));
          c = mix(c, mix(uHorizon, cloud, smoothstep(-0.012, 0.03, p.y)), thick * 0.95);
        }
        gl_FragColor = vec4(sqrt(c), 1.0);
      }`,
  })), was = renderer.getRenderTarget();
  renderer.setRenderTarget(baked); renderer.render(quad, new THREE.Camera()); renderer.setRenderTarget(was);
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSky: { value: baked.texture }, uSun: { value: sunDir } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uSky; uniform vec3 uSun; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir); float s = max(dot(d, uSun), 0.0);
        vec3 c = textureLod(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, pow(clamp((asin(d.y) - ${LOW}) / ${SPAN}, 0.0, 1.0), ${1 / BEND})), 0.0).rgb;
        gl_FragColor = vec4(c * c + vec3(1.0, 0.85, 0.66) * (pow(s, 900.0) * 3.0 + pow(s, 10.0) * 0.16), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 5; // after all that is solid: only where it shows
  mesh.frustumCulled = false;
  return mesh;
}

/** Cloud lying in the valley: level sheets, thin where the land comes through them. */
export function createMist(terrain, horizon) {
  const group = new THREE.Group(), N = 90, S = 46, color = horizon.clone().lerp(new THREE.Color(1, 0.95, 0.95), 0.35);
  for (const [y, thick] of [[36, 0.8], [56, 0.6], [78, 0.4]]) {
    const pos = [], a = [], index = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i - N / 2) * S, z = (j - N / 2) * S, d = Math.hypot(x, z); pos.push(x, y, z); a.push(thick * Math.min(1, Math.max(0, (y + 8 - terrain.heightAt(x, z)) / 34)) * Math.min(1, Math.max(0, (d - 420) / 160)) * Math.min(1, Math.max(0, (2050 - d) / 500))); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = j * (N + 1) + i, n = N + 1; if (a[v] + a[v + 1] + a[v + n] + a[v + n + 1] > 0) index.push(v, v + n, v + 1, v + 1, v + n, v + n + 1); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('a', new THREE.Float32BufferAttribute(a, 1));
    g.setIndex(index);
    group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: color }, uFar: { value: horizon.clone() }, uNoise: noiseMap() },
      vertexShader: 'attribute float a; varying float vA; varying vec3 vP, vV; void main() { vA = a; vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform vec3 uColor, uFar; varying float vA; varying vec3 vP, vV; ${BAKED}
        void main() { float w = length(fwidth(vP.xz)), n = fbm(vP.xz * 0.0045 + vP.y, w * 0.0045) + 0.5 * fbm(vP.xz * 0.016 + vP.y * 2.0, w * 0.016); gl_FragColor = vec4(mix(uColor, uFar, smoothstep(500.0, 1500.0, length(vV))), vA * smoothstep(0.42, 0.95, n));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })));
  }
  return group;
}
