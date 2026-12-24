// The air: clouds with a lit top and a shaded foot in place of today's round blobs, high thin cloud on the sky itself,
// and the signs of a war further off.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { flare, plume, streak } from './fx.js';
import { gfx } from './stage.js';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const fbm = (x, y, n = 5) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= 0.5; } return s; };

/** What hangs over each world: the clouds' kind, how many near, how high, and their colours lit and shaded. */
export const SKIES = {
  rocky: { kind: 'bank', n: 24, up: [430, 640], size: [700, 1300], lit: 0xdfe3ea, shade: 0x7d8796, high: 0.5 },
  ice: { kind: 'bank', n: 26, up: [420, 600], size: [700, 1300], lit: 0xeef3f8, shade: 0xa4b2c6, high: 0.7 },
  desert: { kind: 'bank', n: 14, up: [560, 720], size: [700, 1200], lit: 0xf0dcc0, shade: 0xb79a86, high: 0.55 },
  ocean: { kind: 'heap', n: 34, up: [360, 560], size: [460, 980], lit: 0xffffff, shade: 0x8fa3b8, high: 0.45 },
  lava: { kind: 'heap', n: 34, up: [430, 640], size: [500, 900], lit: 0x4a3a36, shade: 0x1a1210, under: 0xc04818, high: 0.25 },
  city: { kind: 'bank', n: 26, up: [520, 700], size: [800, 1400], lit: 0x39405c, shade: 0x181a2c, under: 0x6a5a78, high: 0.3 },
  forest: { kind: 'heap', n: 34, up: [400, 620], size: [440, 900], lit: 0xf2f3ee, shade: 0x8b98a0, high: 0.5 },
  gas: { kind: 'heap', n: 46, up: [40, 420], size: [500, 1100], lit: 0xf2dcb8, shade: 0xa87850, high: 0.8 },
};
const sheets = new Map();
/** Four clouds of `kind` in `sky`'s colours, 512 by 256 each: thickness, then light let down through it from the upper left. */
function sheet(kind, sky, seed) {
  const key = `${kind}${sky.lit}${seed}`;
  if (sheets.has(key)) return sheets.get(key);
  const W = 384, H = 192, r = createRng(seed), d = new Float32Array(W * H), c = document.createElement('canvas');
  c.width = W; c.height = H;
  const balls = [];
  if (kind === 'heap') {
    const towers = r.int(2, 4);
    for (let t = 0; t < towers; t++) { const tx = r.range(-0.95, 0.95), tall = r.range(0.45, 1) * (1 - Math.abs(tx) * 0.5); for (let i = 0; i < 16; i++) { const h = r.next(); balls.push([tx + r.range(-1, 1) * 0.42 * (1 - h * 0.55), -0.62 + h * 1.25 * tall, r.range(0.14, 0.3) * (1.05 - h * 0.35)]); } }
    for (let i = 0; i < 16; i++) balls.push([r.range(-1.45, 1.45), -0.6 + r.range(0, 0.12), r.range(0.12, 0.22)]);
  }
  const ox = r.range(0, 90), oy = r.range(0, 90);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i / W) * 4 - 2, v = 1 - (j / H) * 2;
    let q = 0;
    if (kind === 'heap') {
      const wx = u + (fbm(u * 3 + ox, v * 3 + oy, 3) - 0.45) * 0.3 + (fbm(u * 13 + ox, v * 13 + oy, 4) - 0.47) * 0.16, wy = v + (fbm(u * 3 + oy, v * 3 + ox, 3) - 0.45) * 0.3 + (fbm(u * 13 + oy, v * 13 + ox, 4) - 0.47) * 0.16;
      for (const [bx, by, br] of balls) { const e = ((wx - bx) ** 2 + (wy - by) ** 2) / (br * br); if (e < 1) q += (1 - e) * br * 3.4; }
      q *= Math.max(0, Math.min(1, (v + 0.72 + (fbm(u * 4 + ox, 3, 3) - 0.5) * 0.12) * 7)); // a flat foot
      q = Math.max(0, q - (1 - fbm(u * 6 + ox, v * 6 + oy)) * 0.62);
    } else {
      const f = fbm(u * 1.3 + ox, v * 4.2 + oy, 6), env = Math.max(0, 1 - (u / 1.9) ** 2) * Math.max(0, 1 - (v / 0.62) ** 2);
      q = Math.max(0, f - 0.68 + env * 0.34) * 2.6 * Math.min(1, env * 3);
    }
    d[j * W + i] = q;
  }
  const x = c.getContext('2d'), im = x.createImageData(W, H), lit = new THREE.Color(sky.lit).convertLinearToSRGB(), shade = new THREE.Color(sky.shade).convertLinearToSRGB(), under = sky.under ? new THREE.Color(sky.under).convertLinearToSRGB() : null, o = new THREE.Color();
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const q = d[j * W + i];
    let s = 0, b = 0;
    for (let t = 1; t < 9; t++) { const a = i - t * 1.9, y = j - t * 2.7; if (a >= 0 && y >= 0) s += d[(y | 0) * W + (a | 0)]; const z = j + t * 3; if (z < H) b += d[z * W + i]; }
    const l = Math.exp(-s * (kind === 'heap' ? 0.34 : 0.5));
    o.copy(shade).lerp(lit, Math.min(1, l * 1.12));
    if (under) o.lerp(under, Math.exp(-b * 0.7) * 0.75 * (1 - l * 0.6));
    const k = (j * W + i) * 4;
    im.data[k] = o.r * 255; im.data[k + 1] = o.g * 255; im.data[k + 2] = o.b * 255; im.data[k + 3] = 255 * (1 - Math.exp(-q * (kind === 'heap' ? 2.7 : 2.4)));
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  sheets.set(key, t);
  return t;
}
/** Thin high cloud, worked out once onto a flat map of the sky's upper half and then only looked up: a dome round the eye. */
const HIGH = `float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
  float high(vec3 v) { vec2 p = v.xz / (v.y + 0.12); p = mat2(0.8, 0.6, -0.6, 0.8) * p; p += 0.26 * vec2(n(p * 1.3), n(p * 1.3 + 7.)); vec2 q = p * vec2(0.9, 3.4);
    return smoothstep(0.48, 0.86, 0.5 * n(q) + 0.25 * n(q * 2.1) + 0.14 * n(q * 4.3) + 0.08 * n(q * 9.) + 0.05 * n(q * 19.)) * smoothstep(0.02, 0.22, v.y); }`;
let baked = null;
function bake() {
  if (baked) return baked;
  baked = new THREE.WebGLRenderTarget(1536, 1536, { format: THREE.RedFormat, depthBuffer: false });
  const { renderer } = gfx, was = renderer.getRenderTarget(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 q; void main() { q = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 q; ${HIGH} void main() { float r = min(dot(q, q), 1.); gl_FragColor = vec4(high(vec3(2. * q.x, 1. - r, 2. * q.y) / (1. + r)), 0., 0., 1.); }` }));
  quad.frustumCulled = false;
  renderer.setRenderTarget(baked); renderer.render(quad, new THREE.Camera()); renderer.setRenderTarget(was);
  return baked;
}
function high(sky, sunDir) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { uTone: { value: new THREE.Color(sky.lit) }, uThick: { value: sky.high }, uSun: { value: sunDir }, uMap: { value: bake().texture } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; uniform vec3 uTone, uSun; uniform float uThick; uniform sampler2D uMap; void main() { vec3 v = normalize(d); if (v.y < 0.02) discard; gl_FragColor = vec4(uTone * (0.85 + 0.5 * pow(max(dot(v, uSun), 0.), 8.)), texture2D(uMap, v.xz / (1. + v.y) * 0.5 + 0.5).r * uThick); }',
  }));
  m.renderOrder = -0.5; m.frustumCulled = false;
  m.onBeforeRender = (_, __, cam) => { m.position.copy(cam.position); m.updateMatrixWorld(); };
  return m;
}
/** Takes today's clouds out of `s`'s scene and hangs these. */
export function newSky(s, id = s.terrain.plan.biome, { seed = 4, clear = null } = {}) {
  const sky = SKIES[id], r = createRng(seed), g = new THREE.Group(), p = s.sim.player.flight.position;
  oldClouds(s, false);
  g.add(high(sky, new THREE.Vector3(0.5, 0.5, 0.3).normalize()));
  for (let i = 0; i < sky.n; i++) {
    const a = r.range(0, 6.283), d = 500 + 2000 * Math.sqrt(r.next()), w = r.range(...sky.size) * (0.7 + d / 3200);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: sheet(sky.kind, sky, 20 + (i % 4)), transparent: true, depthWrite: false, opacity: 0.96 }));
    const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (clear && clear(x, z)) continue;
    m.position.set(x, s.terrain.mean + r.range(...sky.up), z);
    m.scale.set(w * (r.chance(0.5) ? 1 : -1), w * 0.5, 1);
    g.add(m);
  }
  return g;
}
export function oldClouds(s, on) { s.view.scene.traverse((o) => { if (o.isSprite && !s.extra.getObjectById(o.id) && o.scale.x >= 119 && o.scale.x === o.scale.y) o.visible = on; }); }

/** A war further off, round `spot`: `smokes` columns from the ground, flashes and tracers over the horizon. */
export function war(s, { spot, dir = 0, smokes = 4, fires = 5, seed = 1 }) {
  const g = new THREE.Group(), r = createRng(seed), T = s.terrain;
  for (let i = 0; i < smokes; i++) { const a = dir + r.range(-0.75, 0.75), d = r.range(420, 1050), x = spot[0] - Math.sin(a) * d, z = spot[1] - Math.cos(a) * d; g.add(plume(new THREE.Vector3(x, T.surfaceAt(x, z), z), { high: r.range(220, 380), wide: r.range(22, 40), wind: [0.45, 0.1], n: 30, color: 0x26221f, fire: 0xff7a30, seed: i + 3, opacity: 0.75 })); }
  for (let i = 0; i < fires; i++) { const a = dir + r.range(-0.9, 0.9), d = r.range(900, 1300), p = new THREE.Vector3(spot[0] - Math.sin(a) * d, 0, spot[1] - Math.cos(a) * d); p.y = T.surfaceAt(p.x, p.z) + r.range(10, 160); g.add(flare(p, r.range(60, 130), 0xffb060, 0.7)); if (i % 2) for (let j = 0; j < 4; j++) { const q = p.clone().add(new THREE.Vector3(j * 16, 40 + j * 34, 0)); g.add(streak(q, q.clone().add(new THREE.Vector3(5, 12, 0)), 0.9, 0xff8040, 1.6)); } }
  return g;
}
export { noise, fbm };
