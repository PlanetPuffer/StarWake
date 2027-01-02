// Draft only (see index.js): a sea of cloud, marched. What stands in it is drawn once more for its depth alone; the cloud is marched at
// half the picture's size up to that depth, then laid over the picture, each pixel taking the marched ones that lie as deep as itself.
import * as THREE from 'three';
import { OUT, PARS } from '../places/kit.js';

const FULL = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', HIGH = 185;
/** How far off what stands at `uv` is, along the way the camera looks. */
const DEEP = 'uniform sampler2D uDepth; uniform vec2 uNearFar; float deepAt(vec2 uv) { float z = texture2D(uDepth, uv).r * 2.0 - 1.0; return 2.0 * uNearFar.x * uNearFar.y / (uNearFar.y + uNearFar.x - z * (uNearFar.y - uNearFar.x)); }';
const MARCH = (air) => /* glsl */ `
layout(location = 0) out vec4 seaOut; layout(location = 1) out vec4 deepOut;
varying vec2 vUv; uniform vec3 uRight, uOver, uAhead; uniform sampler2D uSunDepth, uSunDepthWide; uniform mat4 uSunMatrix, uSunMatrixWide;
${PARS}
${DEEP}
${air}
float shade(vec3 at) { vec3 p = (uSunMatrix * vec4(at, 1.0)).xyz; if (all(greaterThan(p, vec3(0.002))) && all(lessThan(p, vec3(0.998)))) return step(p.z - 0.001, texture2D(uSunDepth, p.xy).r); p = (uSunMatrixWide * vec4(at, 1.0)).xyz; return all(greaterThan(p, vec3(0.002))) && all(lessThan(p, vec3(0.998))) ? step(p.z - 0.001, texture2D(uSunDepthWide, p.xy).r) : 1.0; }
/** How thick the cloud is at p: long swells, rolls drawn out along the wind, and their torn edges. */
float thick(vec3 p, float fine) {
  vec2 w = vec2(p.x * 0.86 + p.z * 0.5, p.z * 0.86 - p.x * 0.5) + vec2(uTime * 5.0, 0.0);
  float swell = fbm(vec3(w * vec2(0.00085, 0.0013), 1.0 + uTime * 0.002)), top = -68.0 + 460.0 * (swell - 0.28), base = (top - p.y) / 82.0; if (base < -1.1) return -1.0;
  vec3 q = vec3(w.x * 0.0052, p.y * 0.0085 - uTime * 0.012, w.y * 0.0078); q += 0.9 * (fbm(q * 0.6 + 4.0) - 0.5); float roll = abs(2.0 * fbm(q) - 1.0) * 2.0, d = base + 1.5 * (roll - 0.36);
  if (fine > 0.0) d += fine * (0.95 * (fbm(q * 3.3 + vec3(0.0, uTime * 0.02, 0.0)) - 0.5) + 0.5 * (fbm(q * 9.0) - 0.5)); return d;
}
void main() {
  vec3 w = uAhead + (vUv.x * 2.0 - 1.0) * uRight + (vUv.y * 2.0 - 1.0) * uOver; float one = length(w); w /= one; float deep = deepAt(vUv), end = min(deep * one, 26000.0), t = cameraPosition.y > ${HIGH}.0 ? (w.y < -0.0005 ? (cameraPosition.y - ${HIGH}.0) / -w.y : 1e6) : 0.0, left = 1.0, first = 0.0, from = 0.0;
  vec3 sum = vec3(0.0); t += fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * max(5.0, t * 0.016);
  for (int i = 0; i < 110; i++) {
    if (t > end || left < 0.015) break; vec3 p = cameraPosition + w * t; if (p.y > ${HIGH}.5 && w.y > 0.0) break; float dt = max(6.0, t * 0.017), fine = smoothstep(7000.0, 1500.0, t), d = thick(p, fine);
    if (d > 0.0) {
      float body = smoothstep(0.0, 0.55, d), q = 1.0 - exp(-body * min(dt, end - t) * 0.03), sky = exp(-max(d, 0.0) * 0.8), o = max(thick(p + uSunWay * 16.0, fine), 0.0) * 14.0 + max(thick(p + uSunWay * 46.0, 0.0), 0.0) * 30.0 + max(thick(p + uSunWay * 120.0, 0.0), 0.0) * 60.0, lit = exp(-o * 0.013), sun = mix(0.34, 1.0, shade(p + uSunWay * 14.0)) * smoothstep(0.0, 0.14, lit);
      vec3 under = mix(vec3(0.05, 0.1, 0.32), vec3(0.24, 0.27, 0.55), sky) * (0.5 + 0.6 * smoothstep(-110.0, 90.0, p.y)), on = mix(vec3(0.7, 0.2, 0.24), vec3(1.25, 0.72, 0.36), smoothstep(0.08, 0.7, lit)) * (0.2 + 0.8 * lit), c = under + on * sun * (0.75 + 0.5 * pow(max(dot(w, uSunWay), 0.0), 5.0));
      float h = 1.0 - exp(-max(t - 700.0, 0.0) / 7600.0); c = mix(c, airOf(w) * 0.95, h); sum += left * q * c; if (first == 0.0) first = t; from += left * q; left *= 1.0 - q;
    } else if (d < -0.9) dt *= 1.7;
    t += dt;
  }
  // past where it is marched the cloud and the air are one
  if (end > 25000.0 && w.y < 0.0) { float q = smoothstep(0.0, -0.01, w.y); sum += left * q * airOf(w) * 0.95; left *= 1.0 - q; if (first == 0.0) first = 25000.0; }
  seaOut = vec4(held(sum), 1.0 - left); deepOut = vec4(first / one, deep, 0.0, 1.0);
}`;
const LAY = /* glsl */ `
varying vec2 vUv; uniform sampler2D uCloud, uFirst; uniform vec2 uHalf;
${DEEP}
void main() {
  float deep = deepAt(vUv), all = 0.0, first = 1e6; vec2 at = vUv * uHalf - 0.5, i = floor(at), f = at - i; vec4 c = vec4(0.0);
  for (int y = -1; y <= 2; y++) for (int x = -1; x <= 2; x++) { vec2 o = vec2(float(x), float(y)), uv = (i + o + 0.5) / uHalf, g = o - f; vec2 was = texture2D(uFirst, uv).xy; float k = exp(-dot(g, g) * 0.75) / (0.004 + abs(was.y - deep) / deep); c += k * texture2D(uCloud, uv); all += k; if (was.x > 0.0) first = min(first, was.x); }
  c /= all; if (c.a < 0.004) discard; gl_FragColor = vec4(c.rgb / max(c.a, 0.004), c.a); gl_FragDepth = clamp((uNearFar.y + uNearFar.x - 2.0 * uNearFar.x * uNearFar.y / max(min(first, deep * 0.999), uNearFar.x)) / (uNearFar.y - uNearFar.x) * 0.5 + 0.5, 0.0, 1.0); ${OUT}
}`;

/** The sea round `solids`: `sheet` to put in the scene, `on(renderer)` once, then `draw(camera)` before each picture. */
export function cloudOver(shared, air, solids) {
  const plane = new THREE.BufferGeometry(); plane.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const own = { uDepth: { value: null }, uNearFar: { value: new THREE.Vector2() }, uRight: { value: new THREE.Vector3() }, uOver: { value: new THREE.Vector3() }, uAhead: { value: new THREE.Vector3() }, uCloud: { value: null }, uFirst: { value: null }, uHalf: { value: new THREE.Vector2() } }, uniforms = { ...shared, ...own };
  const only = new THREE.Scene(), march = new THREE.Scene(), eye = new THREE.Camera(), size = new THREE.Vector2(); only.overrideMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  only.matrixWorldAutoUpdate = false; for (const m of solids) { const o = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, undefined, m.count) : new THREE.Mesh(m.geometry); if (m.isInstancedMesh) o.instanceMatrix = m.instanceMatrix; o.frustumCulled = false; only.add(o); }
  const pass = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader: MARCH(air), depthTest: false, depthWrite: false, glslVersion: THREE.GLSL3 })); pass.frustumCulled = false; march.add(pass);
  const sheet = new THREE.Mesh(plane, new THREE.ShaderMaterial({ uniforms, vertexShader: FULL, fragmentShader: LAY, transparent: true, depthWrite: false })); sheet.renderOrder = 110;
  let renderer, full, half;
  return {
    sheet, on(r) { renderer = r; renderer.getDrawingBufferSize(size); full = new THREE.WebGLRenderTarget(size.x, size.y, { depthTexture: new THREE.DepthTexture(size.x, size.y, THREE.FloatType) }); half = new THREE.WebGLRenderTarget(size.x >> 1, size.y >> 1, { count: 2, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
      own.uDepth.value = full.depthTexture; [own.uCloud.value, own.uFirst.value] = half.textures; own.uHalf.value.set(half.width, half.height); },
    draw(camera) {
      const was = renderer.getRenderTarget(), tall = Math.tan((camera.fov * Math.PI) / 360); own.uNearFar.value.set(camera.near, camera.far); own.uRight.value.setFromMatrixColumn(camera.matrixWorld, 0).multiplyScalar(tall * camera.aspect); own.uOver.value.setFromMatrixColumn(camera.matrixWorld, 1).multiplyScalar(tall); own.uAhead.value.setFromMatrixColumn(camera.matrixWorld, 2).negate(); eye.position.copy(camera.position);
      renderer.setRenderTarget(full); renderer.clear(); renderer.render(only, camera); renderer.setRenderTarget(half); eye.updateMatrixWorld(); renderer.render(march, eye); renderer.setRenderTarget(was);
    },
  };
}
