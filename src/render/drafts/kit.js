// Drafts only (see index.js): what both rough places share. A sun's depth picture drawn once, a builder that merges boxes
// and tubes into one painted mesh, and the one paint for what is built.
import * as THREE from 'three';
import { HELD_GLSL, VOLUME_GLSL, uNoise } from '../roguenoise.js';

export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export const PARS = `${VOLUME_GLSL}\n${HELD_GLSL}\nuniform samplerCube uSky; uniform vec3 uSunWay; uniform float uTime;`;
export const SHADOW = /* glsl */ `
uniform sampler2D uSunDepth; uniform mat4 uSunMatrix;
float sunOne(vec3 p, vec2 o) { return step(p.z - 0.0009, texture2D(uSunDepth, p.xy + o / 4096.0).r); }
float sunAt(vec3 at) {
  vec3 p = (uSunMatrix * vec4(at, 1.0)).xyz;
  if (any(lessThan(p, vec3(0.002))) || any(greaterThan(p, vec3(0.998)))) return 1.0;
  float s = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += sunOne(p, vec2(float(i), float(j)) * 1.3);
  return s / 9.0;
}`;

/** A sun's depth picture of `meshes` round `middle`, `half` to each side: uniforms, and `draw(renderer)`, once. */
export function sunPicture(way, middle, half) {
  const target = new THREE.WebGLRenderTarget(4096, 4096, { depthTexture: new THREE.DepthTexture(4096, 4096, THREE.FloatType) });
  const eye = new THREE.OrthographicCamera(-half, half, half, -half, 1, half * 4);
  eye.position.copy(middle).addScaledVector(way, half * 2);
  eye.lookAt(middle);
  eye.updateMatrixWorld();
  const matrix = new THREE.Matrix4().makeTranslation(0.5, 0.5, 0.5).multiply(new THREE.Matrix4().makeScale(0.5, 0.5, 0.5)).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  return {
    uniforms: { uSunDepth: { value: target.depthTexture }, uSunMatrix: { value: matrix } },
    draw(renderer, meshes) {
      const scene = new THREE.Scene(), was = renderer.getRenderTarget();
      scene.overrideMaterial = depth;
      const homes = meshes.map((m) => m.parent);
      scene.add(...meshes);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, eye);
      renderer.setRenderTarget(was);
      meshes.forEach((m, i) => homes[i]?.add(m));
    },
  };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Matrix3();
const BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), ROUND = new THREE.CylinderGeometry(1, 1, 1, 14, 1).toNonIndexed(), BALL = new THREE.SphereGeometry(1, 16, 10).toNonIndexed(), RIM = new THREE.TorusGeometry(1, 0.06, 6, 28).rotateX(Math.PI / 2).toNonIndexed();

/** Parts set down in one frame after another (`at`), merged by `mesh`. `glow` above 0 is a lamp's. */
export function builder() {
  const position = [], normal = [], paint = [], frame = new THREE.Matrix4(), c = new THREE.Color(), v = new THREE.Vector3();
  const put = (shape, matrix, color, glow) => {
    const p = shape.attributes.position, n = shape.attributes.normal;
    _m.multiplyMatrices(frame, matrix);
    _n.getNormalMatrix(_m);
    c.set(color);
    for (let i = 0; i < p.count; i++) {
      position.push(...v.fromBufferAttribute(p, i).applyMatrix4(_m).toArray());
      normal.push(...v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize().toArray());
      paint.push(c.r, c.g, c.b, glow);
    }
  };
  const self = {
    at(x, y, z, yaw = 0, pitch = 0, roll = 0) { frame.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1)); return self; },
    box([x, y, z], [w, h, d], color, glow = 0) { put(BOX, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.identity(), new THREE.Vector3(w, h, d)), color, glow); return self; },
    ball([x, y, z], r, color, glow = 0, flat = 1) { put(BALL, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.identity(), new THREE.Vector3(r, r * flat, r)), color, glow); return self; },
    rim([x, y, z], r, color, glow = 0) { put(RIM, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.identity(), new THREE.Vector3(r, r, r)), color, glow); return self; },
    drum([x, y, z], r, h, color, glow = 0) { put(ROUND, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.identity(), new THREE.Vector3(r, h, r)), color, glow); return self; },
    beam(a, b, r, color, { glow = 0, square = false } = {}) {
      const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length();
      put(square ? BOX : ROUND, new THREE.Matrix4().compose(p.addScaledVector(d, 0.5), _q.setFromUnitVectors(_up, d.normalize()), new THREE.Vector3(r, l, r)), color, glow);
      return self;
    },
    /** A lattice from `a` to `b`, `w` wide, in `n` bays. */
    truss(a, b, w, n, color, r = w * 0.07) {
      const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), d = q.clone().sub(p).normalize(), s = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : _up).normalize(), t = new THREE.Vector3().crossVectors(d, s);
      const corner = (i, k) => p.clone().lerp(q, i / n).addScaledVector(s, (k === 0 || k === 3 ? -w : w) / 2).addScaledVector(t, (k < 2 ? -w : w) / 2).toArray();
      for (let k = 0; k < 4; k++) {
        self.beam(corner(0, k), corner(n, k), r, color, { square: true });
        for (let i = 0; i < n; i++) { self.beam(corner(i, k), corner(i, (k + 1) % 4), r * 0.7, color, { square: true }); self.beam(corner(i, k), corner(i + 1, (k + 1) % 4), r * 0.6, color, { square: true }); }
      }
      return self;
    },
    mesh(material) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
      g.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 4));
      const mesh = new THREE.Mesh(g, material);
      mesh.frustumCulled = false;
      return mesh;
    },
  };
  return self;
}

/** What is built: plates, streaks and wear by noise, `air` (GLSL: `vec3 hazed(vec3, vec3)` and `vec3 lightOn(vec3 paint, float sun, vec3 face)`) the place's own. */
export const builtPaint = (air, uniforms, dust) => new THREE.ShaderMaterial({
  uniforms: { uNoise, ...uniforms },
  vertexShader: 'attribute vec4 aPaint; varying vec4 vPaint; varying vec3 vAt, vFace; void main() { vPaint = aPaint; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }',
  fragmentShader: /* glsl */ `
varying vec4 vPaint; varying vec3 vAt, vFace;
${PARS}
${SHADOW}
${air}
void main() {
  vec3 f = normalize(vFace), c = vPaint.rgb;
  vec2 on = abs(f.y) > 0.7 ? vAt.xz : vec2(dot(vAt, normalize(vec3(f.z, 0.0, -f.x) + 1e-4)), vAt.y);
  vec2 cell = on / vec2(5.2, 3.4), line = abs(fract(cell) - 0.5), w = fwidth(cell) * 1.2;
  float seam = max(smoothstep(0.5 - w.x - 0.02, 0.5, line.x), smoothstep(0.5 - w.y - 0.02, 0.5, line.y)) * smoothstep(0.35, 0.05, max(w.x, w.y)), plate = n3(vec3(floor(cell), 3.0));
  float wear = fbm(vAt * 0.21), streak = fbm(vec3(vAt.xz * 0.9, vAt.y * 0.09)), up = smoothstep(0.35, 0.9, f.y);
  c *= 0.72 + 0.34 * plate + 0.3 * (wear - 0.5);
  c = mix(c, c * vec3(0.5, 0.36, 0.3) + vec3(0.07, 0.025, 0.01), smoothstep(0.5, 0.68, streak * 0.6 + wear * 0.5) * 0.75);
  c = mix(c * (1.0 - 0.45 * seam), vec3(${dust.join(',')}), up * smoothstep(0.35, 0.6, wear) * 0.8);
  float sun = max(dot(f, uSunWay), 0.0);
  if (sun > 0.0) sun *= sunAt(vAt + f * 0.8);
  vec3 lit = held(hazed(lightOn(c, sun, f), vAt));
  gl_FragColor = vec4(vPaint.a > 0.0 ? vPaint.rgb * vPaint.a : lit, 1.0);
  ${OUT}
}`,
});
