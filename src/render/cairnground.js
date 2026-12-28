// The land Cairn stands on as it is seen from space, and the city on it (cairnbelow.js draws them for an attack fought over it): an island of
// the planet's own surface, its shallows running out into the sea the planet draws, a green terrace, the pale cliffs, the green top;
// and cloud, thin over the city. All of it is laid in one frame: the surface under the tower at the middle, +Y up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ATMOSPHERE } from './bodies.js';
import { slowNoise } from './planetlife/living.js';

/** Units: the height of the top the city stands on, over the sea; how far out the island's shallows go, and its cloud. */
export const TOP = 13;
const OUT_TO = 190, CLOUDS = 270, CLOUD_HIGH = 21;
const RINGS = 74, SPOKES = 120;
const PAINT = { white: 0xece5d8, stone: 0xb9b09f, wine: 0xa02c5c, green: 0x55803a, leaf: 0x4d7a34, bloom: 0xa85a86, strip: 0x75696a, paved: 0xc9bfac };

const step = (x, over) => { const t = Math.min(1, Math.max(0, x / over)); return t * t * (3 - 2 * t); };
const coast = (a) => 108 + 16 * Math.sin(2 * a + 0.6) + 11 * Math.sin(3 * a + 2) + 5 * Math.sin(7 * a + 1);
const terrace = (a) => Math.min(coast(a) - 7, 78 + 9 * Math.sin(2 * a + 0.9) + 5 * Math.sin(5 * a));
const cliff = (a) => 59 + 4 * Math.sin(3 * a + 1) + 2.5 * Math.sin(8 * a + 2);
/** The land's height over the sea `r` out from the tower, at angle `a` round it. */
const heightAt = (a, r) => 0.7 + 2 * step(coast(a) - r, 9) + 4.3 * step(terrace(a) - r, 3.6) + (TOP - 7) * step(cliff(a) - r, 3.6);
/** How far the planet, `radius` wide, has fallen away `r` out. */
const falls = (r, radius) => (r * r) / (2 * radius);

/** The land, on a planet `radius` wide: `aIn` how far inland of its shore each point is. */
function landGeometry(radius) {
  const at = [], within = [], index = [];
  for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SPOKES; j++) {
    const r = OUT_TO * (i / RINGS) ** 0.9, a = (j / SPOKES) * 2 * Math.PI;
    at.push(Math.cos(a) * r, heightAt(a, r) - falls(r, radius), Math.sin(a) * r);
    within.push(coast(a) - r);
    if (i === RINGS) continue;
    const n = i * SPOKES + j, m = i * SPOKES + ((j + 1) % SPOKES);
    index.push(n, m, n + SPOKES, m, m + SPOKES, n + SPOKES);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('aIn', new THREE.Float32BufferAttribute(within, 1));
  g.setIndex(index);
  return g;
}

const SUNLIT = /* glsl */ `
uniform vec3 uSun; uniform vec3 uAir; uniform vec3 uUp;
/** Colour c on a slope facing n, lit as the planet is (bodies.js planetFragment), the slope counting for part of it. */
vec3 sunlit(vec3 c, vec3 n, vec3 world) {
  float day = smoothstep(-0.15, 0.6, dot(uUp, uSun)), face = 0.55 + 0.75 * max(0.0, dot(n, uSun));
  vec3 v = normalize(cameraPosition - world);
  float rim = pow(1.0 - clamp(dot(uUp, v), 0.0, 1.0), 3.0);
  return c * (0.02 + day * 1.1 * face) + uAir * rim * smoothstep(-0.3, 0.5, dot(uUp, uSun)) * 0.8;
}`;
const landVertex = /* glsl */ `
attribute float aIn; varying float vIn; varying vec3 vAt; varying vec3 vWorld;
void main() {
  vIn = aIn; vAt = position;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const landFragment = /* glsl */ `
uniform sampler2D uNoise; varying float vIn; varying vec3 vAt; varying vec3 vWorld;
${SUNLIT}
void main() {
  vec4 near = texture2D(uNoise, vAt.xz * 0.0115), wide = texture2D(uNoise, vec2(vAt.x * 0.8 + vAt.z * 0.6, vAt.z * 0.8 - vAt.x * 0.6) * 0.0067 + 0.3); // two looks at one picture: any more is felt, low over it
  float r = length(vAt.xz), grain = near.r + wide.r - 1.0, fine = 2.0 * near.g - 1.0;
  float inland = vIn + 9.0 * grain + 1.6 * fine;
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (dot(n, uUp) < 0.0) n = -n;
  float steep = 1.0 - smoothstep(0.62, 0.86, dot(n, uUp));
  vec3 sea = mix(vec3(0.03, 0.17, 0.33), vec3(0.09, 0.47, 0.5), smoothstep(-46.0, -3.0, inland));
  sea = mix(sea, vec3(0.55, 0.66, 0.62), smoothstep(-5.0, -0.5, inland + 1.5 * fine)); // the surf
  vec3 green = mix(vec3(0.05, 0.12, 0.03), vec3(0.17, 0.25, 0.07), smoothstep(-0.5, 0.6, grain + 0.35 * fine));
  green = mix(green, vec3(0.27, 0.07, 0.17), 0.7 * smoothstep(0.64, 0.8, wide.g)); // the blossom
  vec3 land = mix(vec3(0.62, 0.52, 0.36), green, smoothstep(2.0, 8.0, inland));
  vec3 rock = vec3(0.5, 0.46, 0.4) * (0.8 + 0.3 * fine) * (0.9 + 0.15 * sin(vAt.y * 2.6));
  land = mix(land, rock, steep);
  vec3 c = mix(sea, land, smoothstep(-0.4, 0.8, inland));
  float out_ = smoothstep(-62.0, -14.0, inland) * (1.0 - smoothstep(150.0, 185.0, r));
  gl_FragColor = vec4(sunlit(c, n, vWorld), max(out_, step(1.5, vAt.y + r * r / 4000.0)));
}`;
const cloudFragment = /* glsl */ `
uniform float uTime; uniform sampler2D uNoise;
varying float vIn; varying vec3 vAt; varying vec3 vWorld;
${SUNLIT}
void main() {
  float r = length(vAt.xz);
  vec4 bank = texture2D(uNoise, vAt.xz * 0.0031 + vec2(uTime * 0.0009, 0.1)), wisp = texture2D(uNoise, vAt.zx * 0.0083 - vec2(0.0, uTime * 0.0014));
  float n = 1.5 * (bank.r - 0.5) + 0.8 * (wisp.r - 0.5) + 0.35 * (wisp.g - 0.5);
  float a = smoothstep(0.14, 0.72, n) * smoothstep(62.0, 118.0, r) * (1.0 - smoothstep(170.0, 262.0, r));
  gl_FragColor = vec4(sunlit(vec3(0.68, 0.7, 0.73) * (0.8 + 0.3 * n), uUp, vWorld), a * 0.86);
}`;

/** `geometry` in one colour, its triangles apart. */
function painted(geometry, hex) {
  const c = new THREE.Color(hex), n = geometry.attributes.position.count, colors = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) c.toArray(colors, 3 * i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry.index ? geometry.toNonIndexed() : geometry;
}
const drum = (top, foot, high, y, hex, sides = 24, x = 0, z = 0) => painted(new THREE.CylinderGeometry(top, foot, high, sides).translate(x, y + high / 2, z), hex);
const block = (x, z, w, h, d, hex, turn = 0, y = TOP) => painted(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y + h / 2, z), hex);

const STRIP = { x: 4, z: 40, turn: 0.16, long: 104, wide: 6.4 }; // it runs past the town and out over the cliff, as it does on the ground
const WALL = 31;
/** The city: the terraced rock its tower stands on, the houses round it, the wall, the strip, the trees. One mesh. */
function cityGeometry(r, radius) {
  const parts = [], floor = TOP + 0.4;
  for (let i = 0; i < 5; i++) { // the stepped rock under the tower: a pale wall, a green step
    const w = 16.5 - 3 * i;
    parts.push(drum(w - 0.5, w, 2.1, floor + 2.3 * i, PAINT.white, 28), drum(w - 0.7, w - 0.7, 0.25, floor + 2.1 + 2.3 * i, PAINT.green, 28));
  }
  parts.push(drum(30.5, 30.5, 0.4, TOP, PAINT.paved, 12));
  const foot = floor + 11.4;
  parts.push(drum(1.5, 2.6, 5, foot, PAINT.white, 10), drum(2.4, 1.3, 4.5, foot + 5, PAINT.wine, 10), drum(1.1, 2.4, 4.5, foot + 11, PAINT.white, 10), drum(2.6, 2.2, 1.2, foot + 15.5, PAINT.white, 12), drum(0.12, 0.5, 8, foot + 16.7, PAINT.stone, 6));
  for (let i = 0; i < 12; i++) { // the wall, twelve sides, its walk in wine red, a turret at each corner
    const a = (i + 0.5) * (Math.PI / 6), long = 2 * WALL * Math.tan(Math.PI / 12), x = Math.cos(a) * WALL, z = Math.sin(a) * WALL;
    parts.push(block(x, z, 2.2, 3, long, PAINT.white, -a), block(x, z, 0.6, 0.4, long, PAINT.wine, -a, TOP + 3));
    const b = i * (Math.PI / 6), c = WALL / Math.cos(Math.PI / 12);
    parts.push(drum(1.9, 2.2, 4.4, TOP, PAINT.white, 8, Math.cos(b) * c, Math.sin(b) * c));
  }
  for (let i = 0; i < 74; i++) {
    const a = r.range(0, 2 * Math.PI), d = r.range(18.5, 28.5), h = r.range(1.4, 4.6);
    parts.push(block(Math.cos(a) * d, Math.sin(a) * d, r.range(1.5, 3.4), h, r.range(1.5, 3.4), r.chance(0.2) ? PAINT.wine : r.chance(0.4) ? PAINT.stone : PAINT.white, a));
  }
  const { x, z, turn, long, wide } = STRIP;
  parts.push(block(x, z, long, 1.4, wide, PAINT.white, turn, TOP - 0.2), block(x, z, long, 0.3, wide * 0.62, PAINT.strip, turn, TOP + 1.2));
  for (const s of [1, -1]) parts.push(block(x + Math.sin(turn) * s * wide * 0.42, z + Math.cos(turn) * s * wide * 0.42, long, 0.7, 0.7, PAINT.wine, turn, TOP + 1.2));
  for (let i = 0; i < 130; i++) { // trees, on the top outside the wall and down on the terrace
    const a = r.range(0, 2 * Math.PI), high = r.chance(0.55), d = high ? r.range(36, cliff(a) - 6) : r.range(cliff(a) + 2, terrace(a) - 5), size = r.range(1, 2.2);
    if (d < cliff(a) !== high) continue;
    parts.push(painted(new THREE.IcosahedronGeometry(size, 0).scale(1, 0.55, 1).translate(Math.cos(a) * d, heightAt(a, d) - falls(d, radius) + size * 0.4, Math.sin(a) * d), r.chance(0.28) ? PAINT.bloom : PAINT.leaf));
  }
  return mergeGeometries(parts);
}

/** Its lights, as points: windows on the steps and in the town, the wall's lamps, the strip's, the tower's. */
function lampsGeometry(r) {
  const at = [], tints = [], lamp = (x, y, z, hex) => { at.push(x, y, z); tints.push(...new THREE.Color(hex).toArray()); };
  for (let i = 0; i < 70; i++) { const k = r.int(0, 4), a = r.range(0, 2 * Math.PI), d = 16.8 - 3 * k; lamp(Math.cos(a) * d, TOP + 1.6 + 2.3 * k, Math.sin(a) * d, 0xffc27a); }
  for (let i = 0; i < 90; i++) { const a = r.range(0, 2 * Math.PI), d = r.range(18, 29); lamp(Math.cos(a) * d, TOP + r.range(1.5, 5), Math.sin(a) * d, r.chance(0.7) ? 0xffc27a : 0xbfe0ff); }
  for (let i = 0; i < 36; i++) { const a = (i / 36) * 2 * Math.PI; lamp(Math.cos(a) * WALL * 1.02, TOP + 4, Math.sin(a) * WALL * 1.02, 0xffe2b0); }
  for (let i = 0; i < 26; i++) for (const s of [1, -1]) {
    const along = (i / 25 - 0.5) * STRIP.long, side = s * STRIP.wide * 0.3;
    lamp(STRIP.x + Math.cos(STRIP.turn) * along + Math.sin(STRIP.turn) * side, TOP + 2, STRIP.z - Math.sin(STRIP.turn) * along + Math.cos(STRIP.turn) * side, 0xffd59a);
  }
  for (let i = 0; i < 5; i++) lamp(0, TOP + 21, 0, 0xfff0d0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  return g;
}

/**
 * The land, the city and the cloud under `group`, whose +Y is `up` in the world, on a planet `radius` wide lit from the way `sun`; `r` draws the houses. `sync(time)` each frame.
 */
export function createCairnGround(group, { up, sun, radius, r }) {
  const light = { uSun: { value: sun }, uUp: { value: up }, uAir: { value: new THREE.Color(ATMOSPHERE.ocean) }, uNoise: { value: slowNoise() } }, night = 1 - THREE.MathUtils.smoothstep(up.dot(sun), -0.05, 0.3);
  const land = new THREE.Mesh(landGeometry(radius), new THREE.ShaderMaterial({ uniforms: light, vertexShader: landVertex, fragmentShader: landFragment, transparent: true }));
  const city = new THREE.Mesh(cityGeometry(r, radius), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: new THREE.Color(0.02, 0.025, 0.035).multiplyScalar(1 - night) }));
  const lamps = new THREE.Points(lampsGeometry(r), new THREE.PointsMaterial({ size: 2 + 1.4 * night, vertexColors: true, transparent: true, opacity: 0.35 + 0.65 * night, depthWrite: false, blending: THREE.AdditiveBlending }));
  const over = new THREE.RingGeometry(40, CLOUDS, 72, 10).rotateX(-Math.PI / 2), p = over.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, CLOUD_HIGH - falls(Math.hypot(p.getX(i), p.getZ(i)), radius));
  over.setAttribute('aIn', new THREE.Float32BufferAttribute(new Float32Array(p.count), 1));
  const time = { value: 0 }, cloud = new THREE.Mesh(over, new THREE.ShaderMaterial({ uniforms: { ...light, uTime: time }, vertexShader: landVertex, fragmentShader: cloudFragment, transparent: true, depthWrite: false }));
  land.renderOrder = -3; // over the planet, under all else that is seen through
  cloud.renderOrder = -1;
  group.add(land, city, lamps, cloud);
  return { sync(now) { time.value = now; } };
}
