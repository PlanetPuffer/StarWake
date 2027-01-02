// Draft only (see index.js): by the star. Its boiling face fills the lower half of the sky, painted once into a cube map;
// over it hangs a harvest of sunlight, a sail of hexagon mirrors whose one side blazes with the star it throws back, and
// whose other lies in blue shade, where a tower and its docks stand with their lamps on. Light falls through its gaps.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { createCubeBake } from '../cubebake.js';
import { OUT, PARS, builder, builtPaint, sunPicture } from './kit.js';
import { uNoise } from '../roguenoise.js';

const WAY = new THREE.Vector3(0.287, -0.866, -0.41).normalize(); // to the middle of the star
const WIDE = 0.951; // the sine of half its width
const ACROSS = 78, SIDE = ACROSS / Math.sqrt(3); // a mirror, flat to flat, and its side
const vec = (v) => `vec3(${v.toArray().map((x) => x.toFixed(6)).join(', ')})`;

const PAINT = /* glsl */ `
varying vec3 vDir;
${PARS}
const vec3 STAR = ${vec(WAY)};
const float WIDE = ${WIDE};
vec2 cells(vec3 x) {
  vec3 i = floor(x), f = fract(x); float a = 9.0, b = 9.0;
  for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int h = -1; h <= 1; h++) {
    vec3 g = vec3(float(h), float(j), float(k)), c = i + g;
    vec3 o = vec3(n3(c * 1.0), n3(c + 17.0), n3(c + 31.0));
    float e = length(g + o - f);
    if (e < a) { b = a; a = e; } else if (e < b) b = e;
  }
  return vec2(a, b);
}
vec3 fire(float h) { // from a spot's heart to a flare
  vec3 c = mix(vec3(0.05, 0.008, 0.002), vec3(0.44, 0.075, 0.006), smoothstep(0.0, 0.3, h));
  c = mix(c, vec3(0.78, 0.3, 0.025), smoothstep(0.25, 0.6, h));
  return mix(c, vec3(1.0, 0.72, 0.28), smoothstep(0.55, 1.0, h));
}
vec3 face(vec3 n, vec3 d) {
  float slant = clamp(dot(-d, n), 0.0, 1.0), big = fbm(n * 11.0), flow = fbm(n * 30.0 + big * 3.0);
  vec3 p = n + (vec3(fbm(n * 60.0), fbm(n * 60.0 + 9.0), fbm(n * 60.0 + 21.0)) - 0.5) * 0.012;
  vec2 g = cells(p * 430.0 + flow * 2.0), f = cells(p * 70.0 + flow * 1.6 + 5.0);
  float grain = 1.0 - smoothstep(0.05, 0.95, g.x), net = smoothstep(0.95, 0.15, f.x);
  float thread = fbm(vec3(p.x * 420.0 + flow * 30.0, p.y * 130.0, p.z * 420.0));
  float h = 0.3 + 0.2 * mix(0.55, grain, smoothstep(0.1, 0.45, slant)) + 1.1 * (big - 0.47) + 0.95 * (flow - 0.47) + 0.16 * (net - 0.5) + 0.75 * (thread - 0.48);
  float storm = smoothstep(0.6, 0.72, fbm(n * 17.0 + 4.0) * 0.6 + flow * 0.42); // bright veins round the busy places
  h += 0.34 * storm * (0.4 + thread);
  float spots = fbm(n * 15.0 + 40.0) + 0.02 + 0.35 * (fbm(n * 75.0) - 0.5), ring = smoothstep(0.64, 0.7, spots), heart = smoothstep(0.7, 0.74, spots);
  h = mix(h, 0.24 + 0.5 * (fbm(vec3(spots * 5.0, n.xz * 130.0)) - 0.35), ring * 0.85) * (1.0 - 0.9 * heart);
  return fire(h) * (0.72 + 0.4 * sqrt(slant)) * mix(vec3(1.0, 0.72, 0.5), vec3(1.0), smoothstep(0.02, 0.3, slant)) * 0.92;
}
vec3 arch(float a, float h, vec3 k, float seed) { // a loop of fire; k: where along the limb, half its width, its height
  float x = (a - k.x) / k.y, y = h / k.z;
  if (abs(x) > 1.7 || y > 1.8) return vec3(0.0);
  float turn = atan(y, x), up = sin(turn), s = 0.0, r0 = length(vec2(x, y));
  for (int i = 0; i < 9; i++) {
    float j = float(i), own = n3(vec3(j, seed, 2.0)), r = length(vec2(x + (own - 0.5) * 0.3 * up, y * (0.94 + 0.12 * n3(vec3(j, seed, 8.0)))));
    float at = 1.04 - 0.04 * j + (fbm(vec3(turn * 1.6 + j * 2.7, seed, j)) - 0.47) * 0.5 * up, wide = mix(0.012, 0.045, own) * (0.5 + 0.7 * up), e = (r - at) / wide;
    s += exp(-e * e) * smoothstep(0.34, 0.66, fbm(vec3(turn * 3.0 + j * 5.0, seed, r * 2.0))) * (0.4 + own);
  }
  float body = exp(-pow(max(abs((r0 - 0.9) / 0.2), 0.0), 2.0)) * smoothstep(0.35, 0.7, fbm(vec3(x * 3.0, y * 3.0, seed)) ) + 0.18 * exp(-r0 * r0 * 1.6);
  return (vec3(1.5, 0.42, 0.07) * s + vec3(0.6, 0.1, 0.03) * body) * (0.55 + 0.45 * smoothstep(1.1, 0.0, y));
}
void main() {
  vec3 d = normalize(vDir), o = STAR;
  float along = dot(d, o), off = sqrt(max(0.0, 1.0 - along * along));
  vec3 c;
  float solid = 0.0;
  if (along > 0.0 && off < WIDE) {
    c = face(normalize(d * (along - sqrt(WIDE * WIDE - off * off)) - o), d);
    solid = 2.0;
  } else {
    vec3 ahead = normalize(vec3(0.0, 0.0, -1.0) - o * dot(vec3(0.0, 0.0, -1.0), o)), side = cross(ahead, o);
    float h = acos(clamp(along, -1.0, 1.0)) - asin(WIDE), a = atan(dot(d, side), dot(d, ahead));
    vec3 q = d * 2.0 + 3.0;
    float f = fbm(q), g = fbm(q * 2.3 + f * 2.5), dust = fbm(q * 6.0 + g * 3.0);
    c = vec3(0.006, 0.012, 0.045) + vec3(0.022, 0.045, 0.15) * smoothstep(0.38, 0.62, f * 0.5 + g * 0.5) * (0.3 + dust) + vec3(0.1, 0.05, 0.14) * pow(max(smoothstep(0.42, 0.68, g), 0.0), 2.0) * dust;
    float ray = fbm(vec3(a * 7.0, h * 0.8, 2.0)), fine = fbm(vec3(a * 26.0, h * 1.5, 7.0)); // its streamers
    c += vec3(0.62, 0.2, 0.05) * exp(-h * 9.0) * (0.12 + 0.75 * smoothstep(0.3, 0.7, ray * 0.7 + fine * 0.35)) + vec3(1.0, 0.36, 0.07) * 0.4 * exp(-h * 40.0) + vec3(0.13, 0.04, 0.08) * exp(-h * 2.6) * 0.5;
    c += vec3(1.5, 0.62, 0.2) * exp(-h * 190.0) * (0.6 + 0.8 * fbm(vec3(a * 130.0, h * 160.0, 1.0)));
    vec3 s = arch(a, h, vec3(0.02, 0.2, 0.25), 1.0) + arch(a, h, vec3(0.62, 0.12, 0.17), 5.0) + 0.8 * arch(a, h, vec3(0.34, 0.06, 0.07), 9.0) + 0.9 * arch(a, h, vec3(-0.72, 0.12, 0.1), 13.0) + arch(a, h, vec3(1.3, 0.2, 0.22), 17.0) + arch(a, h, vec3(2.5, 0.2, 0.2), 21.0);
    c += s;
    vec2 star = vec2(n3(floor(d * 330.0)), n3(floor(d * 330.0) + 50.0));
    c += vec3(0.8, 0.9, 1.0) * step(0.9975, star.x) * (0.3 + star.y) * smoothstep(0.5, 0.1, length(fract(d * 330.0) - 0.5)) * smoothstep(0.05, 0.4, h);
  }
  gl_FragColor = vec4(c, solid);
}`;

const SKY = `uniform samplerCube uSky; varying vec3 vDir; void main() { gl_FragColor = vec4(textureCube(uSky, normalize(vDir)).rgb, 1.0); ${OUT} }`;
const AIR = /* glsl */ `
vec3 hazed(vec3 c, vec3 at) { float far = length(at - cameraPosition); return mix(c, vec3(0.09, 0.08, 0.16), 1.0 - exp(-far / 20000.0)); }
vec3 lightOn(vec3 paint, float sun, vec3 f) { return paint * (vec3(2.6, 1.55, 0.7) * sun + 0.72 * (mix(vec3(0.1, 0.13, 0.22), vec3(0.16, 0.25, 0.46), f.y * 0.5 + 0.5) + vec3(0.1, 0.1, 0.12) * max(f.x * 0.6 + f.z * 0.6, 0.0))); }`;

/** Where the sail is at `u` along it and `v` over it, and its bright side's way there. It twists: at its left end that side leans to you, at its right the other. */
export function sail(u, v) {
  const t = THREE.MathUtils.smoothstep(u, -900, 800), lean = THREE.MathUtils.lerp(1.05, -0.8, t), over = -v / 1500;
  const n = new THREE.Vector3(-u / 2600, -Math.cos(lean + over), Math.sin(lean + over)).normalize(), up = new THREE.Vector3(0, Math.sin(lean + over / 2), Math.cos(lean + over / 2));
  return { at: new THREE.Vector3(u, 330 - 400 * t + (u / 900) ** 2 * 90, -1010 - 190 * Math.cos(u / 620)).addScaledVector(up, v), n };
}

/** Turns a mirror's z along `n`, its x along the sail. */
const turnTo = (n) => { const x = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(n, x), n)); };

function freighter(b, n, colors = [0xc8702c, 0x3c6f9c, 0xb9b4a4, 0x9a3b30]) { // some 120 long, its nose to -z
  b.box([0, 0, 0], [9, 7, 104], 0x8d939a).box([0, 5, 46], [22, 16, 22], 0xb9bcc0).box([0, 15, 42], [14, 6, 10], 0xa4a9ae).box([0, 16, 36.8], [12, 2, 0.6], 0xffd9a0, 2.2).box([0, 1, -52], [16, 10, 14], 0xa9adb2);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.box([s * 9.5, 1, 24 - i * 15], [10, 11, 13], colors[(i + (s > 0 ? n : n + 2)) % 4]);
  for (const s of [-1, 1]) b.drum([s * 7, 5, 58], 4, 4, 0x555a60).box([s * 7, 5, 60.5], [5, 5, 0.6], 0x9fd0ff, 3.5);
  return b;
}

/** The tower in the shade, `b`'s frame set at its foot, its own up away from the sail. */
function tower(b) {
  const steel = 0x8fa3bd, pale = 0xc6d2e0, dark = 0x46566e, lamp = 0xffc46a;
  b.drum([0, 12, 0], 74, 24, dark).drum([0, 30, 0], 52, 14, steel).truss([0, 30, 0], [0, 560, 0], 34, 16, steel).drum([0, 300, 0], 9, 560, pale);
  for (const [y, r, h] of [[120, 46, 40], [215, 62, 26], [330, 40, 60], [455, 54, 30], [520, 30, 34]]) {
    b.drum([0, y, 0], r, h, pale).drum([0, y + h / 2 + 2, 0], r * 0.8, 5, steel).drum([0, y - h / 2 - 2, 0], r * 0.86, 5, dark);
    for (let k = 0; k < 26; k++) { const a = (k / 26) * Math.PI * 2; for (let j = 0; j < Math.floor(h / 13); j++) if ((k * 7 + j * 5 + y) % 3) b.at2(Math.cos(a) * r, y - h / 2 + 8 + j * 12, Math.sin(a) * r, a, [1.2, 3.4, 5], lamp, 1.25); }
  }
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; b.beam([Math.cos(a) * 70, 20, Math.sin(a) * 70], [Math.cos(a) * 16, 190, Math.sin(a) * 16], 3, steel); }
  for (const s of [-1, 1]) { // the docks: an arm to each side, two berths on it
    b.truss([0, 262, 0], [s * 290, 262, 0], 20, 10, steel);
    for (const x of [130, 265]) { b.box([s * x, 262, 0], [26, 16, 120], dark).box([s * x, 271, 0], [20, 2, 114], pale); for (let k = -2; k <= 2; k++) b.ball([s * x - 14, 272, k * 26], 2.2, lamp, 2).ball([s * x + 14, 272, k * 26], 2.2, lamp, 2); }
    b.ball([s * 292, 264, 0], 5, 0xff5a3c, 6);
  }
  b.beam([0, 560, 0], [0, 660, 0], 2.5, pale).ball([0, 662, 0], 6, 0xff5a3c, 7);
}

export function createHarvest() {
  const r = createRng(11).fork('harvest'), object = new THREE.Group();
  const round = new THREE.SphereGeometry(40000, 48, 24), map = createCubeBake(round, { vertexShader: 'varying vec3 vDir;\nvoid main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: PAINT, uniforms: { uNoise } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const sky = new THREE.Mesh(round, new THREE.ShaderMaterial({ vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); }', fragmentShader: SKY, side: THREE.BackSide, depthWrite: false, uniforms: { uSky: { value: map.texture } } }));
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  object.add(sky);

  // The mirrors, and where some are gone.
  const HOLES = [[-430, 60, 75], [-120, -190, 92], [120, 120, 80], [330, -150, 112], [480, 210, 84], [700, -60, 88], [-680, -170, 70]], spots = [], gaps = [];
  for (let i = -14; i <= 14; i++) for (let j = -8; j <= 8; j++) {
    const u = i * SIDE * 1.5, v = (j + (i & 1) / 2) * ACROSS, out = Math.hypot(u / 960, v / 430);
    if (out > 1 || (out > 0.9 && r.chance(0.3))) continue;
    (HOLES.some(([x, y, w]) => Math.hypot(u - x, v - y) < w) ? gaps : spots).push({ ...sail(u, v), u, v });
  }
  const back = builder();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, b = ((k + 1) / 6) * Math.PI * 2, c = SIDE * 0.95, at = (q, s, z) => [Math.cos(q) * s, Math.sin(q) * s, z];
    back.beam(at(a, c, -1), at(b, c, -1), 2.6, 0x93a8c4, { square: true }).beam(at(a, c, -2), at(a, 7, -11), 2.4, 0x7c90ac, { square: true });
  }
  back.ball([0, 0, -11], 7, 0xaab9cc);
  const sun = sunPicture(WAY, new THREE.Vector3(0, 100, -1400), 1300), uniforms = { uSky: { value: map.texture }, uSunWay: { value: WAY }, uTime: { value: 0 }, ...sun.uniforms };
  const steel = builtPaint(AIR, uniforms, [0.2, 0.25, 0.34]), frameOf = back.mesh(steel).geometry;
  const plateOf = new THREE.CircleGeometry(SIDE * 0.955, 6), plates = new THREE.InstancedMesh(plateOf, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uNoise, ...uniforms },
    vertexShader: 'varying vec2 vOn; varying vec3 vAt, vFace; flat varying vec3 vIts; void main() { vOn = position.xy; vec4 w = instanceMatrix * vec4(position, 1.0); vAt = w.xyz; vFace = mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0); vIts = instanceMatrix[3].xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
varying vec2 vOn; varying vec3 vAt, vFace; flat varying vec3 vIts;
${PARS}
${AIR}
void main() {
  float turn = atan(vOn.y, vOn.x) / 1.0471976, part = floor(turn), its = n3(floor(vIts * 0.37)), own = n3(floor(vIts * 0.37) + part * 3.0 + 7.0);
  if (its > 0.93 && own > 0.45) discard;
  vec3 d = normalize(vAt - cameraPosition), n = normalize(vFace);
  float seam = smoothstep(0.9, 0.3, min(fract(turn), 1.0 - fract(turn)) * 1.0472 * length(vOn)), rows = abs(fract(length(vOn) / 15.0) - 0.5);
  float grime = fbm(vAt * 0.03), fine = fbm(vAt * 0.25);
  vec3 c;
  if (dot(d, n) < 0.0) {
    vec3 m = normalize(n + (vec3(its, n3(vIts * 0.7 + 3.0), own) - 0.5) * vec3(0.1, 0.1, 0.04));
    vec3 s = textureLod(uSky, reflect(d, m), 2.2).rgb;
    c = s * vec3(1.5, 1.85, 2.5) * (0.9 + 0.35 * its) * (1.0 - 0.45 * smoothstep(0.52, 0.7, grime * 0.6 + fine * 0.4)) + vec3(0.06, 0.06, 0.09);
    c += vec3(1.0, 0.75, 0.4) * pow(max(smoothstep(0.82, 1.0, its), 0.0), 2.0) * 0.9;
    c *= 1.0 - 0.5 * seam;
  } else {
    c = vec3(0.05, 0.095, 0.2) * (0.55 + 0.5 * its + 0.35 * own) * (0.7 + 0.6 * grime) * (1.0 - 0.55 * seam) * (1.0 - 0.35 * smoothstep(0.46, 0.5, rows));
    c = mix(c, vec3(0.12, 0.09, 0.1), smoothstep(0.55, 0.7, fine) * 0.4);
    c += vec3(0.5, 0.2, 0.04) * smoothstep(${(SIDE * 0.8).toFixed(1)}, ${(SIDE * 0.95).toFixed(1)}, length(vOn)) * 0.35; // the glow that comes round its rim
  }
  gl_FragColor = vec4(hazed(c, vAt), 1.0);
  ${OUT}
}`,
  }), spots.length);
  const frames = new THREE.InstancedMesh(frameOf, steel.clone(), spots.length + gaps.length), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  frames.material.uniforms = { uNoise, ...uniforms };
  frames.material.vertexShader = steel.vertexShader.replaceAll('modelMatrix', '(modelMatrix * instanceMatrix)').replace('modelViewMatrix', '(modelViewMatrix * instanceMatrix)');
  [...spots, ...gaps].forEach((s, i) => { m.compose(s.at, turnTo(s.n), one); if (i < spots.length) plates.setMatrixAt(i, m); frames.setMatrixAt(i, m); });
  plates.frustumCulled = frames.frustumCulled = false;
  object.add(plates, frames);

  // The ribs that bear them, the tower on the shaded side, its docks, and ships for size.
  const b = builder();
  b.at2 = (x, y, z, yaw, size, color, glow) => { const s = Math.sin(yaw), c = Math.cos(yaw); return b.beam([x - s * size[2] / 2, y, z + c * size[2] / 2], [x + s * size[2] / 2, y, z - c * size[2] / 2], 1.7, color, { glow }); };
  const behind = (u, v, far) => { const s = sail(u, v); return s.at.addScaledVector(s.n, -far).toArray(); };
  for (let u = -800; u <= 800; u += 200) { const most = 400 * Math.sqrt(1 - (u / 960) ** 2), n = 5; for (let k = -n; k < n; k++) b.truss(behind(u, (k / n) * most, 30), behind(u, ((k + 1) / n) * most, 30), 15, 3, 0x8398b6); }
  for (const v of [-210, 0, 210]) for (let u = -800; u < 800; u += 100) b.truss(behind(u, v, 30), behind(u + 100, v, 30), 17, 4, 0x8398b6);
  const foot = sail(470, 30), stand = (x, y, z, yaw = 0) => { const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), foot.n.clone().negate()), e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), p = new THREE.Vector3(x, y, z).applyQuaternion(q).add(foot.at); return b.at(p.x, p.y, p.z, e.y + yaw, e.x, e.z); };
  tower(stand(0, 34, 0));
  freighter(stand(-150, 320, 10), 0);
  freighter(stand(290, 320, -6, Math.PI), 1);
  freighter(b.at(-95, 5, -560, -1.15, 0.05, 0), 2);
  freighter(b.at(-600, 40, -1010, -1.3, 0.05, 0), 1);
  const built = b.mesh(steel);
  object.add(built);

  // Light through the gaps: a shaft of it for each, seen by its edges' slant.
  const shafts = [], slants = [], lasts = [], far = WAY.clone().multiplyScalar(-950);
  for (const g of gaps) {
    const side = new THREE.Vector3().crossVectors(WAY, new THREE.Vector3(0, 0, 1)).normalize();
    for (let k = 0; k < 24; k++) { // a round one, for its edge to be soft
      const p = [k, k + 1].map((i) => { const a = (i / 24) * Math.PI * 2; return side.clone().multiplyScalar(Math.cos(a) * SIDE * 0.86).addScaledVector(new THREE.Vector3().crossVectors(WAY, side), Math.sin(a) * SIDE * 0.86); });
      for (const [i, e] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { shafts.push(...p[i].clone().add(g.at).addScaledVector(far, e).toArray()); slants.push(...p[i].clone().normalize().toArray()); lasts.push(e); }
    }
  }
  const light = new THREE.BufferGeometry();
  light.setAttribute('position', new THREE.Float32BufferAttribute(shafts, 3));
  light.setAttribute('normal', new THREE.Float32BufferAttribute(slants, 3));
  light.setAttribute('aFar', new THREE.Float32BufferAttribute(lasts, 1));
  const beams = new THREE.Mesh(light, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNoise, ...uniforms },
    vertexShader: 'attribute float aFar; varying float vFar; varying vec3 vAt, vFace; void main() { vFar = aFar; vAt = position; vFace = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float vFar; varying vec3 vAt, vFace;\n${PARS}\nvoid main() { vec3 d = normalize(vAt - cameraPosition), w = ${vec(WAY)}; vec3 a = normalize(d - w * dot(d, w)); float s = pow(max(abs(dot(a, normalize(vFace))), 0.0), 1.6) * 0.5; gl_FragColor = vec4(vec3(1.0, 0.66, 0.3) * 0.075 * s * pow(max(1.0 - vFar, 0.0), 1.3) * (0.4 + 1.1 * fbm(vAt * 0.02)) * smoothstep(20.0, 160.0, length(vAt - cameraPosition)), 1.0); ${OUT} }`,
  }));
  beams.frustumCulled = false;
  object.add(beams);
  return {
    object, sun: WAY,
    bake(renderer) { map.bake(renderer); sun.draw(renderer, [plates, built]); },
    update(time) { uniforms.uTime.value = time; },
  };
}
