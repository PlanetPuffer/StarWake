// Drafts only (see index.js): what a place under one painted sky is set up with. The sky baked once, two sun pictures, and
// makers of painted ground, repeated things and soft sheets that all share them.
import * as THREE from 'three';
import { createCubeBake } from '../cubebake.js';
import { uNoise } from '../roguenoise.js';
import { OUT, PARS, sunPicture } from './kit.js';

export const AT = 'attribute vec4 aOn; varying vec3 vAt, vFace; varying vec4 vOn; void main() { vOn = aOn; vAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
/** One of many: `vOn` its own number, the turn about it, how far under its middle, and `aPart` of its shape. */
export const SET = 'attribute float aPart; varying vec3 vAt, vFace; varying vec4 vOn; void main() { mat3 m = mat3(instanceMatrix); vec3 o = instanceMatrix[3].xyz; vAt = (instanceMatrix * vec4(position, 1.0)).xyz; vFace = normalize(m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])))); vOn = vec4(fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5453), atan(normal.x, normal.z) / 6.2832, o.y - vAt.y, aPart); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }';
const PUFF = 'varying vec2 vOn; varying vec3 vAt; varying float vSeed, vNear; void main() { vec3 o = instanceMatrix[3].xyz; vec2 s = vec2(instanceMatrix[0][0], instanceMatrix[1][1]); vOn = position.xy * 2.0; vSeed = fract(o.x * 0.137 + o.y * 0.071 + o.z * 0.093); vec4 p = viewMatrix * vec4(o, 1.0); vNear = smoothstep(1.2, 3.2, -p.z / s.x); p.xy += position.xy * s * 2.0; vAt = o + vec3(0.0, position.y * s.y * 2.0, 0.0); gl_Position = projectionMatrix * p; }';

/** `sky` (GLSL main of `vDir`), `sun` its way, `near` and `wide` the sun pictures' [middle, half]. */
export function stage({ sky: painted, sun, near: [nearAt, nearHalf], wide: [wideAt, wideHalf] }) {
  const uTime = { value: 0 }, ball = new THREE.SphereGeometry(1000, 48, 24);
  const sky = createCubeBake(ball, { vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: painted, uniforms: { uNoise, uSunWay: { value: sun }, uSky: { value: null }, uTime } }, null, { face: 2048, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const near = sunPicture(sun, nearAt, nearHalf), wide = sunPicture(sun, wideAt, wideHalf, 'Wide');
  const uniforms = { uNoise, uSky: { value: sky.texture }, uSunWay: { value: sun }, uTime, ...near.uniforms, ...wide.uniforms };
  const dome = new THREE.Mesh(ball, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms, vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0)).xyww; }', fragmentShader: `varying vec3 vDir; uniform samplerCube uSky; void main() { gl_FragColor = vec4(textureLod(uSky, normalize(vDir), 0.0).rgb, 1.0); ${OUT} }` }));
  dome.renderOrder = 100;
  const paint = (fragmentShader, vertexShader = AT, more = {}, side = THREE.FrontSide) => new THREE.ShaderMaterial({ uniforms: { ...uniforms, ...more }, vertexShader, fragmentShader, side });
  return {
    uniforms, dome, paint,
    /** `shape` at each matrix of `list`. */
    many(shape, list, fragmentShader, more, side) { const m = new THREE.InstancedMesh(shape, paint(fragmentShader, SET, more, side), list.length); list.forEach((t, i) => m.setMatrixAt(i, t)); return m; },
    /** Soft sheets that face you, each [x, y, z, half its width, half its height]; `color` is GLSL that sets `c` and `a` from `n` (noise), `d` (0 middle, 1 edge), `vAt`, `vOn`, `vSeed`. */
    soft(list, air, color) {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: PUFF, fragmentShader: `varying vec2 vOn; varying vec3 vAt; varying float vSeed, vNear;\n${PARS}\n${air}\nvoid main() { float d = length(vOn), n = fbm(vec3(vOn * 1.1 + vSeed * 9.0, uTime * 0.04 + vSeed * 7.0)) * 0.65 + 0.35 * fbm(vec3(vOn * 3.6 + 3.0, vSeed * 7.0 - uTime * 0.07)), a = smoothstep(1.0, 0.2, d + 1.3 * (0.5 - n)) * smoothstep(1.0, 0.8, d); vec3 c; ${color} gl_FragColor = vec4(held(c), clamp(a, 0.0, 1.0) * vNear); ${OUT} }` }), list.length);
      list.forEach(([x, y, z, w, h], i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(w, h, 1).setPosition(x, y, z))); m.renderOrder = 120; return m;
    },
    /** What index.js asks of a place: `object`, `sun`, `bake`, `update`. */
    place(object, casts, far) { object.add(dome); object.traverse((o) => { o.frustumCulled = false; }); return { object, sun, bake(renderer) { sky.bake(renderer); near.draw(renderer, casts); wide.draw(renderer, far); }, update(time) { uTime.value = time; } }; },
  };
}
/** Shapes merged with `aPart` each its own number, flat faces. */
export function parts(...list) {
  const position = [], part = []; for (const [g, k] of list) { const p = (g.index ? g.toNonIndexed() : g).attributes.position; position.push(...p.array); for (let i = 0; i < p.count; i++) part.push(k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1)); g.computeVertexNormals(); return g;
}
