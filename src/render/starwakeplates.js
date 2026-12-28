// Communion's hold on your ship (the boss design, "Communion"): the Bloom's plates come in over your wings from the tips to
// the glass, a few small lights among them, and its light burns them off again, the tips first. They lie on whatever hull
// you fly, laid once for each; one draw, and only while there are any.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

/** `count` of them, each so large against the ship (`size`), from a share `glass` of the way out to the tips; so many carry a light. They come `from` … `to` (s since the sky began to open), and burn off over `burns` of the light. */
const PLATES = Object.freeze({ count: 760, size: Object.freeze([0.055, 0.115]), glass: 0.13, lit: 0.07, from: 10.6, to: 15.5, burns: Object.freeze([2.2, 5.6]) });
const smooth = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

/** One: a leaf with a ridge, its root at 0 and its tip along x, its back along z. */
function leaf() {
  const rim = [[-0.35, 0], [-0.1, 0.42], [0.4, 0.46], [0.8, 0.24], [1.1, 0], [0.8, -0.24], [0.4, -0.46], [-0.1, -0.42]], at = [];
  const ridge = [[-0.1, 0, 0.16], [0.7, 0, 0.12]], add = (...ps) => { for (const [x, y, z = -0.05] of ps) at.push(x, y, z); };
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length], [r, s] = [a, b].map(([x]) => ridge[x > 0.3 ? 1 : 0]);
    add(a, r, b);
    if (r !== s) add(r, s, b);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

/** Where they lie on `mesh`: `{ at (matrices in its own space), out (0 at the tips … 1 by the glass) }`, the same for the same hull. */
export function layPlates(mesh) {
  let hull = null;
  mesh.updateWorldMatrix(true, true);
  mesh.traverse((o) => { if (o.isMesh && o.geometry.attributes.position && (!hull || o.geometry.attributes.position.count > hull.geometry.attributes.position.count)) hull = o; });
  const { position, normal } = hull.geometry.attributes, { index } = hull.geometry, n = (index ? index.count : position.count) / 3, corner = (k) => (index ? index.getX(k) : k);
  const into = mesh.matrixWorld.clone().invert().multiply(hull.matrixWorld), rng = createRng(47).fork('plates');
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), basis = new THREE.Matrix4(), sums = new Float64Array(n);
  const of = (v, k) => v.fromBufferAttribute(position, corner(k)).applyMatrix4(into);
  let sum = 0, wide = 0, long = 0;
  for (let i = 0; i < n; i++) {
    of(a, 3 * i); of(b, 3 * i + 1); of(c, 3 * i + 2);
    wide = Math.max(wide, Math.abs(a.x));
    long = Math.max(long, Math.abs(a.z));
    sums[i] = sum += b.sub(a).cross(c.sub(a)).length();
  }
  const at = [], out = [], room = Math.max(wide, 0.5 * long);
  for (let tries = 0; tries < 12000 && at.length < PLATES.count; tries++) {
    const want = rng.range(0, sum);
    let lo = 0, hi = n - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (sums[mid] < want) lo = mid + 1; else hi = mid; }
    of(a, 3 * lo); of(b, 3 * lo + 1); of(c, 3 * lo + 2);
    let u = rng.next(), v = rng.next();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    b.sub(a);
    c.sub(a);
    if (normal) up.fromBufferAttribute(normal, corner(3 * lo)).transformDirection(into);
    else up.crossVectors(b, c).normalize();
    a.addScaledVector(b, u).addScaledVector(c, v);
    const far = Math.abs(a.x) / wide;
    if (far < PLATES.glass || up.y < -0.6) continue; // what you never see goes bare
    way.set(Math.sign(a.x), 0, 0.35 + rng.range(-0.5, 0.5)); // out to the tip, and a little back
    way.addScaledVector(up, -way.dot(up));
    if (way.lengthSq() < 0.05) way.set(0, 0, 1).addScaledVector(up, -up.z);
    way.normalize().addScaledVector(up, 0.13).normalize(); // its tip a little proud of the hull
    side.crossVectors(up, way).normalize();
    up.crossVectors(way, side);
    at.push(basis.makeBasis(way, side, up).scale(b.setScalar(room * rng.range(...PLATES.size))).setPosition(a).clone());
    out.push(Math.min(1, Math.max(0, 1 - (far - PLATES.glass) / (1 - PLATES.glass) + rng.range(-0.08, 0.08))));
  }
  return { at, out };
}

const plateMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms, side: THREE.DoubleSide,
  vertexShader: /* glsl */ `
attribute vec2 aOwn; // how far in from the tip, and a number of its own
uniform float uGrown, uBurnt;
varying vec3 vN, vAt;
varying vec2 vOwn;
varying float vHot;
void main() {
  float burn = smoothstep(0.0, 1.0, (uBurnt * 1.4 - aOwn.x) / 0.4), k = smoothstep(0.0, 1.0, (uGrown * 1.25 - aOwn.x) / 0.25) * (1.0 - burn);
  vHot = burn;
  vOwn = vec2(aOwn.y, position.x);
  vN = normalMatrix * mat3(instanceMatrix) * normal;
  vec4 p = modelViewMatrix * instanceMatrix * vec4(position * k, 1.0);
  vAt = p.xyz;
  gl_Position = k <= 0.001 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;
}`,
  fragmentShader: /* glsl */ `
uniform float uAir, uDark;
uniform vec3 uKey;
varying vec3 vN, vAt;
varying vec2 vOwn;
varying float vHot;
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0), eye = normalize(-vAt);
  float key = max(0.0, dot(n, uKey)), rim = pow(max(0.00001, 1.0 - max(0.0, dot(n, eye))), 2.5), gloss = pow(max(0.00001, dot(reflect(-eye, n), uKey)), 22.0);
  vec3 c = mix(vec3(0.022, 0.007, 0.026), vec3(0.082, 0.024, 0.072), key) * (0.35 + 0.9 * key) * (0.8 + 0.4 * fract(vOwn.x * 17.0)) + vec3(0.055, 0.016, 0.036) * rim + vec3(0.20, 0.14, 0.18) * gloss;
  float across = (vOwn.y - 0.42) * 7.0, lit = step(${(1 - PLATES.lit).toFixed(3)}, vOwn.x) * exp(-across * across);
  c = c * (1.0 - uDark) + vec3(1.0, 0.50, 0.16) * lit * (0.7 + 0.5 * uAir) + vec3(1.3, 0.80, 0.36) * vHot * (1.0 - vHot) * 3.0;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` });

/** Drawn in `group`: `ready(mesh)` lays them on `mesh`, your ship as drawn, before they are seen; `update(mesh, c, look, camera, less)` each frame, `c` Communion (sim/starwakecommunion.js), `look` its sky's (starwakesky.js), with `less` none of them; `dispose()`. */
export function createStarwakePlates(group) {
  const uniforms = { uGrown: { value: 0 }, uBurnt: { value: 0 }, uAir: { value: 0 }, uDark: { value: 0 }, uKey: { value: new THREE.Vector3() } }, geometry = leaf(), own = new THREE.InstancedBufferAttribute(new Float32Array(2 * PLATES.count), 2);
  geometry.setAttribute('aOwn', own);
  const plates = new THREE.InstancedMesh(geometry, plateMaterial(uniforms), PLATES.count), rng = createRng(48);
  let on = null; // the hull they lie on
  plates.frustumCulled = plates.visible = plates.matrixAutoUpdate = false;
  plates.count = 0;
  group.add(plates);
  function ready(mesh) {
    if (!mesh || on === mesh) return;
    on = mesh;
    const { at, out } = layPlates(mesh);
    at.forEach((m, i) => { plates.setMatrixAt(i, m); own.setXY(i, out[i], rng.next()); });
    plates.count = at.length;
    plates.instanceMatrix.needsUpdate = own.needsUpdate = true;
  }
  return {
    plates, ready,
    update(mesh, c, look, camera, less = false) {
      const held = c.mode === 'turn' || c.mode === 'many' || c.mode === 'light', [from, to] = PLATES.burns;
      uniforms.uGrown.value = held && !less ? smooth((c.v - PLATES.from) / (PLATES.to - PLATES.from)) : 0;
      uniforms.uBurnt.value = c.mode === 'light' ? smooth((c.t - from) / (to - from)) : 0;
      plates.visible = Boolean(mesh?.visible) && uniforms.uGrown.value > 0 && uniforms.uBurnt.value < 1;
      if (!plates.visible) return;
      ready(mesh);
      mesh.updateWorldMatrix(true, false);
      plates.matrix.copy(mesh.matrixWorld);
      uniforms.uAir.value = look.air;
      uniforms.uDark.value = look.dark * 0.9;
      uniforms.uKey.value.set(-0.45, 0.8, 0.5).normalize().transformDirection(camera.matrixWorldInverse);
    },
    dispose() {
      group.remove(plates);
      geometry.dispose();
      plates.material.dispose();
      plates.dispose();
    },
  };
}
