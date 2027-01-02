// What the rough places share. A sun's depth picture drawn once, a builder that merges boxes
// and tubes into one painted mesh, and the one paint for what is built.
import * as THREE from 'three';
import { SLOTS } from '../../gen/shipkit/kit.js';
import { createCubeBake } from '../cubebake.js';
import { paintsOf } from '../kitship.js';
import { HELD_GLSL, VOLUME_GLSL, uNoise } from '../roguenoise.js';

export const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export const PARS = `${VOLUME_GLSL}\n${HELD_GLSL}\nuniform samplerCube uSky; uniform vec3 uSunWay; uniform float uTime;`;
/** A mesh in the world's own places, one or many of it. */
export const STAND = 'varying vec3 vAt, vFace; void main() { mat4 m = modelMatrix;\n#ifdef USE_INSTANCING\nm = m * instanceMatrix;\n#endif\nvAt = (m * vec4(position, 1.0)).xyz; vFace = normalize(mat3(m) * normal); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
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

/** As SHADOW, from two pictures: a near one, and where that ends a wide one (`sunPicture(…, 'Wide')`). */
export const SHADOW_TWO = /* glsl */ `
uniform sampler2D uSunDepth, uSunDepthWide; uniform mat4 uSunMatrix, uSunMatrixWide;
float sunIn(sampler2D map, vec3 p, float bias) {
  float s = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += step(p.z - bias, texture2D(map, p.xy + vec2(float(i), float(j)) / 4096.0).r);
  return s / 9.0;
}
float sunAt(vec3 at) {
  vec3 p = (uSunMatrix * vec4(at, 1.0)).xyz;
  if (all(greaterThan(p, vec3(0.002))) && all(lessThan(p, vec3(0.998)))) return sunIn(uSunDepth, p, 0.0006);
  p = (uSunMatrixWide * vec4(at, 1.0)).xyz;
  return all(greaterThan(p, vec3(0.002))) && all(lessThan(p, vec3(0.998))) ? sunIn(uSunDepthWide, p, 0.0005) : 1.0;
}`;

/** A sun's depth picture of `meshes` round `middle`, `half` to each side: uniforms (their names ending in `tag`), and `draw(renderer)`, once. */
export function sunPicture(way, middle, half, tag = '') {
  const target = new THREE.WebGLRenderTarget(4096, 4096, { depthTexture: new THREE.DepthTexture(4096, 4096, THREE.FloatType) });
  const eye = new THREE.OrthographicCamera(-half, half, half, -half, 1, half * 4);
  eye.position.copy(middle).addScaledVector(way, half * 2);
  eye.lookAt(middle);
  eye.updateMatrixWorld();
  const matrix = new THREE.Matrix4().makeTranslation(0.5, 0.5, 0.5).multiply(new THREE.Matrix4().makeScale(0.5, 0.5, 0.5)).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  return {
    uniforms: { [`uSunDepth${tag}`]: { value: target.depthTexture }, [`uSunMatrix${tag}`]: { value: matrix } },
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
    dispose() { target.depthTexture.dispose(); target.dispose(); depth.dispose(); },
  };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _n = new THREE.Matrix3();
const BOX = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), ROUND = new THREE.CylinderGeometry(1, 1, 1, 14, 1).toNonIndexed(), BALL = new THREE.SphereGeometry(1, 16, 10).toNonIndexed(), FINE = new THREE.SphereGeometry(1, 48, 28).toNonIndexed(), RIM = new THREE.TorusGeometry(1, 0.06, 6, 28).rotateX(Math.PI / 2).toNonIndexed();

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
    /** How many corners it holds so far. */
    get count() { return position.length / 3; },
    at(x, y, z, yaw = 0, pitch = 0, roll = 0) { frame.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')), new THREE.Vector3(1, 1, 1)); return self; },
    /** As `at`, by a matrix. */
    on(matrix) { frame.copy(matrix); return self; },
    /** Any other shape, not indexed, set down by `matrix`. */
    part(shape, matrix, color, glow = 0) { put(shape, matrix, color, glow); return self; },
    box([x, y, z], [w, h, d], color, glow = 0) { put(BOX, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.identity(), new THREE.Vector3(w, h, d)), color, glow); return self; },
    ball([x, y, z], r, color, glow = 0, flat = 1) { put(r > 18 ? FINE : BALL, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.identity(), new THREE.Vector3(r, r * flat, r)), color, glow); return self; },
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
    /** One of the game's own ships (`group`, from buildShipMesh), its middle at the frame's, `size` times as large, its parts stood at `act` (1: landed, its legs out). */
    ship(group, palette, size = 1, act = 0) {
      group.userData.setAct(act);
      group.userData.setEngines(0);
      const worn = paintsOf(palette), paints = SLOTS.map((slot) => worn[slot] ?? new THREE.Color(0x888888)), whole = new THREE.Matrix4().makeScale(size, size, size), one = new THREE.Matrix4(), stood = new Map();
      group.updateMatrixWorld(true);
      const hull = []; group.traverse((o) => { if (!hull.length && o.isMesh && o.geometry.attributes.slot) hull.push(o); });
      const { attributes: { position: p, normal: n, slot, part, lit } } = hull[0].geometry;
      for (let i = 0; i < p.count; i++) {
        const k = part.getX(i);
        if (!stood.has(k)) { const at = k < 0 ? one.identity() : hull[0].userData.standing(k, one); const m = new THREE.Matrix4().multiplyMatrices(frame, whole).multiply(hull[0].matrixWorld).multiply(at ?? one.identity()); stood.set(k, [m, new THREE.Matrix3().getNormalMatrix(m)]); }
        const [m, turned] = stood.get(k), color = paints[slot.getX(i)], name = SLOTS[slot.getX(i)];
        position.push(...v.fromBufferAttribute(p, i).applyMatrix4(m).toArray());
        normal.push(...v.fromBufferAttribute(n, i).applyMatrix3(turned).normalize().toArray());
        const shade = name === 'lamp' ? 1 : lit?.getX(i) ?? 1;
        paint.push(color.r * shade, color.g * shade, color.b * shade, name === 'lamp' ? 0.9 : 0);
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

/** What is built: plates, streaks and wear by noise, `air` (GLSL: `vec3 hazed(vec3, vec3)` and `vec3 lightOn(vec3 paint, float sun, vec3 face)`) the place's own; `stain` (GLSL on `c`) its wear (drawn smaller by `size`), `lamps` the light its lamps throw, `vec3 lampOn(vec3 at, vec3 face)`; `kinds` (GLSL on `lit`) what parts of a `glow` below 0 are: windows, glass, mirrors. */
const RUST = 'c = mix(c, c * vec3(0.5, 0.36, 0.3) + vec3(0.07, 0.025, 0.01), smoothstep(0.5, 0.68, streak * 0.6 + wear * 0.5) * 0.75);', NO_LAMPS = 'vec3 lampOn(vec3 at, vec3 f) { return vec3(0.0); }';
export const builtPaint = (air, uniforms, dust, { stain = RUST, lamps = NO_LAMPS, shadow = SHADOW, size = 1, kinds = '' } = {}) => new THREE.ShaderMaterial({
  uniforms: { uNoise, ...uniforms },
  vertexShader: `attribute vec4 aPaint; varying vec4 vPaint; varying vec3 vOwn, vOwnFace; ${STAND.replace('void main() {', 'void main() { vPaint = aPaint; vOwn = position; vOwnFace = normal;')}`,
  fragmentShader: /* glsl */ `
varying vec4 vPaint; varying vec3 vAt, vFace, vOwn, vOwnFace; // its plates and wear lie in its own ways, so that what moves keeps them
${PARS}
${shadow}
${air}
${lamps}
void main() {
  vec3 f = normalize(vFace), c = vPaint.rgb;
  vec3 o = normalize(vOwnFace), p = vOwn * ${size.toFixed(4)}; vec2 on = abs(o.y) > 0.7 ? p.xz : vec2(dot(p, normalize(vec3(o.z, 0.0, -o.x) + 1e-4)), p.y);
  vec2 cell = on / vec2(5.2, 3.4), line = abs(fract(cell) - 0.5), w = fwidth(cell) * 1.2;
  float seam = max(smoothstep(0.5 - w.x - 0.02, 0.5, line.x), smoothstep(0.5 - w.y - 0.02, 0.5, line.y)) * smoothstep(0.35, 0.05, max(w.x, w.y)), plate = n3(vec3(floor(cell), 3.0));
  float wear = fbm(p * 0.21), streak = fbm(vec3(p.xz * 0.9, p.y * 0.09)), up = smoothstep(0.35, 0.9, o.y);
  c *= 0.72 + 0.34 * plate + 0.3 * (wear - 0.5);
  ${stain}
  c *= 1.0 - 0.45 * seam; ${dust ? `c = mix(c, vec3(${dust.join(',')}), up * smoothstep(0.35, 0.6, wear) * 0.8);` : ''}
  float sun = max(dot(f, uSunWay), 0.0);
  if (sun > 0.0) sun *= sunAt(vAt + f * 0.8);
  vec3 lit = held(hazed(lightOn(c, sun, f) + c * lampOn(vAt, f), vAt));
  ${kinds}
  gl_FragColor = vec4(vPaint.a > 0.0 ? vPaint.rgb * vPaint.a : lit, 1.0);
  ${OUT}
}`,
});

// The walk is made at half the width and height; here it is laid over the frame, each pixel taking from those of its four neighbours that lie as far off as itself, for what is built to keep its edges.
const LAID = /* glsl */ `
varying vec2 vUv; uniform sampler2D uLow, uSeen;
float away(vec2 at) { return 60000.0 / (60000.0 - texture2D(uSeen, at).r * 59999.0); }
void main() {
  vec2 size = vec2(textureSize(uLow, 0)), q = vUv * size - 0.5, i = floor(q), f = q - i;
  float own = away(vUv), all = 0.0;
  vec4 c = vec4(0.0);
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(float(k & 1), float(k >> 1)), at = (i + o + 0.5) / size, b = mix(1.0 - f, f, o);
    float w = (b.x * b.y + 0.001) / (0.01 + abs(log(away(at) / own)));
    c += texture2D(uLow, at) * w; all += w;
  }
  gl_FragColor = c / all;
  ${OUT.replace('#include <colorspace_fragment>', '')}
  gl_FragColor.a = c.a / all;
}`;
const plane = new THREE.PlaneGeometry(2, 2), flat = (z) => `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, ${z}, 1.0); }`;
/**
 * Gas in a box: its shape and light worked out once into a volume of `side` cubed (`bake`, a fragment shader with `uLayer`), then walked
 * each frame by `walk` (`uGas`, `uSeen` the depth of what is built, `uBack`, `uEye`), and laid over the frame.
 */
export function gasWalk({ bake, walk, side, uniforms }) {
  const volume = new THREE.WebGL3DRenderTarget(side, side, side, { depthBuffer: false });
  Object.assign(volume.texture, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); // three drops these from a 3D target's options: as bytes, all that is outside the gas would read as its edge
  const seen = new THREE.WebGLRenderTarget(1600, 900, { depthTexture: new THREE.DepthTexture(1600, 900, THREE.FloatType) }), back = { value: new THREE.Matrix4() }, eye = { value: new THREE.Vector3() };
  const low = new THREE.WebGLRenderTarget(800, 450, { type: THREE.HalfFloatType, depthBuffer: false }), walked = new THREE.Scene(), step = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    vertexShader: flat('0.0'), fragmentShader: walk, uniforms: { uNoise, ...uniforms, uGas: { value: volume.texture }, uSeen: { value: seen.depthTexture }, uBack: back, uEye: eye },
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  }));
  step.frustumCulled = false;
  walked.add(step);
  const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({
    vertexShader: flat('0.95'), fragmentShader: LAID, uniforms: { uLow: { value: low.texture }, uSeen: { value: seen.depthTexture } },
    depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendEquation: THREE.AddEquation,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 50;
  return {
    mesh,
    bake(renderer) {
      const was = renderer.getRenderTarget(), layer = { value: 0 }, scene = new THREE.Scene(), lens = new THREE.Camera();
      const drawn = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: flat('0.0'), fragmentShader: bake, uniforms: { uNoise, ...uniforms, uLayer: layer }, depthTest: false }));
      drawn.frustumCulled = false;
      scene.add(drawn);
      for (let i = 0; i < side; i++) { layer.value = (i + 0.5) / side; renderer.setRenderTarget(volume, i); renderer.render(scene, lens); }
      renderer.setRenderTarget(was);
    },
    /** Before each frame: the depth of `solids`, and the walk. */
    update(camera, renderer, solids) {
      back.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      eye.value.copy(camera.position);
      const was = renderer.getRenderTarget(), scene = new THREE.Scene(), homes = solids.map((o) => o.parent);
      scene.overrideMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
      scene.add(...solids);
      renderer.setRenderTarget(seen);
      renderer.clear();
      renderer.render(scene, camera);
      if (mesh.visible) { renderer.setRenderTarget(low); renderer.render(walked, camera); }
      renderer.setRenderTarget(was);
      solids.forEach((o, i) => homes[i].add(o));
    },
  };
}

const WAY = 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', BEHIND = WAY.replace('modelViewMatrix * vec4(position, 1.0)', 'vec4(mat3(viewMatrix) * position, 1.0)').replace(/; }$/, '; gl_Position = gl_Position.xyww; }');
/**
 * A sky painted once by `fragment` (of `vDir`) into a cube map: `mesh` (drawn last, behind all), its `texture`, and `bake(renderer)`. In each
 * frame `turn` (GLSL) may move the way `d`, and `after` the color `c`; what they read is declared by `pars` and given by `wear(uniforms)`.
 */
export function paintedSky(fragment, uniforms = {}, { turn = '', after = '', pars = 'uniform samplerCube uSky;', face = 1280 } = {}) {
  const round = new THREE.SphereGeometry(40000, 48, 24);
  const map = createCubeBake(round, { vertexShader: WAY, fragmentShader: fragment, uniforms: { uNoise, ...uniforms } }, null, { face, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mesh = new THREE.Mesh(round, new THREE.ShaderMaterial({ vertexShader: BEHIND, fragmentShader: `varying vec3 vDir; ${pars}\nvoid main() { vec3 d = normalize(vDir); ${turn} vec3 c = textureLod(uSky, d, 0.0).rgb; ${after} gl_FragColor = vec4(c, 1.0); ${OUT} }`, uniforms: { uSky: { value: map.texture } }, side: THREE.BackSide, depthWrite: false }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 100;
  return { mesh, texture: map.texture, bake: (renderer) => map.bake(renderer), wear(worn) { Object.assign(mesh.material.uniforms, worn); return mesh; }, dispose() { map.dispose(); round.dispose(); mesh.material.dispose(); } };
}
