// The one paint of the rogues' great pieces and small ones, in their space (rogueview.js) and on their shore (shore/): worn
// plates, faded and rusted, a hull's skin another colour under its waterline; and how a kind is cut and stood: each is one
// instanced draw, the same from any distance, so that nothing comes in as you near it (`gpuframe --nearing` looks for that).
// It is lit here and by nothing of the scene's: a light of the scene's that casts would have every ship's program compiled again.
import * as THREE from 'three';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { panelMap } from './kitship.js';
import { HELD_GLSL, VOLUME_GLSL, uNoise } from './roguenoise.js';

/** What `aPaint.w` says: its ship's paint, a patch near it, and (added) a hull's skin; on the shore also a washed wall, a window, a fire and cloth, whose number is in `aPaint.x`. */
export const KIND = Object.freeze({ plain: 0, own: 1, patch: 2, hull: 4, wall: 8, window: 9, fire: 10, cloth: 11 });

const VERTEX = /* glsl */ `
attribute vec4 aPaint, aTint;
attribute vec2 aFit;
uniform mat4 uSunMatrix;
varying vec3 vPaint, vOwn, vWay, vAt, vFace, vSunAt;
varying vec4 vFin; // whether it is worn paint, whether a hull's skin, the grain, the waterline
varying float vSeed;
#ifdef SHORE
varying float vKind, vNumber;
#endif
void main() {
  float hull = step(${(KIND.hull - 0.5).toFixed(1)}, aPaint.w) * step(aPaint.w, ${(KIND.wall - 0.5).toFixed(1)}), kind = aPaint.w - ${KIND.hull.toFixed(1)} * hull;
  vPaint = kind > 1.5 ? mix(aPaint.rgb, aTint.rgb, 0.62) : kind > 0.5 ? aTint.rgb : aPaint.rgb;
  vFin = vec4(step(0.5, kind), hull, aFit);
  vSeed = aTint.w;
#ifdef SHORE
  vKind = aPaint.w;
  vNumber = aPaint.x;
#endif
  vOwn = position;
  vWay = normal;
  vec4 at = instanceMatrix * vec4(position, 1.0);
  vAt = at.xyz;
  vFace = normalize(mat3(instanceMatrix) * normal);
  vSunAt = (uSunMatrix * vec4(vAt + vFace * 1.6, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
const fragment = (light) => /* glsl */ `
#ifdef SHORE
#define SUNNED all(greaterThan(vSunAt, vec3(0.0))) && all(lessThan(vSunAt, vec3(1.0)))
#else
#define SUNNED uFine > 0.5
#endif
precision highp sampler2DShadow;
varying vec3 vPaint, vOwn, vWay, vAt, vFace, vSunAt;
varying vec4 vFin;
varying float vSeed;
uniform sampler2D uPanels;
uniform sampler2DShadow uSunMap;
uniform vec2 uSunTexel;
uniform vec3 uSunWay;
uniform float uFine;
${VOLUME_GLSL}
${HELD_GLSL}
${light}
vec3 keel(float h) { return h < 0.6 ? vec3(0.42, 0.075, 0.06) : h < 0.8 ? vec3(0.04, 0.27, 0.23) : vec3(0.05, 0.09, 0.2); }
#ifdef SHORE
varying float vKind, vNumber;
uniform float uTime;
float pick(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
vec3 washed(float h) { return h < 0.2 ? vec3(0.72, 0.72, 0.7) : h < 0.36 ? vec3(0.1, 0.42, 0.66) : h < 0.48 ? vec3(0.72, 0.17, 0.12) : h < 0.64 ? vec3(0.12, 0.55, 0.42) : h < 0.75 ? vec3(0.72, 0.3, 0.36) : h < 0.87 ? vec3(0.05, 0.16, 0.45) : vec3(0.55, 0.64, 0.7); }
vec3 cloth(float h) { return h < 0.2 ? vec3(0.72, 0.06, 0.05) : h < 0.38 ? vec3(0.03, 0.24, 0.62) : h < 0.54 ? vec3(0.02, 0.45, 0.38) : h < 0.68 ? vec3(0.8, 0.8, 0.78) : h < 0.82 ? vec3(0.75, 0.16, 0.34) : h < 0.92 ? vec3(0.86, 0.42, 0.05) : vec3(0.28, 0.12, 0.48); }
#endif
void main() {
  vec3 own = vOwn + vSeed * 370.0, face = normalize(vFace) * (gl_FrontFacing ? 1.0 : -1.0), w = abs(vWay), g = own / vFin.z, dx = dFdx(g), dy = dFdy(g);
  bool x = w.x > w.y && w.x > w.z, y = !x && w.y > w.z;
  float panel = textureGrad(uPanels, x ? g.zy : y ? g.zx : g.xy, x ? dx.zy : y ? dx.zx : dx.xy, x ? dy.zy : y ? dy.zx : dy.xy).g;
  float away = distance(vAt, cameraPosition), close = uFine * smoothstep(1000.0, 650.0, away), big = fbm(g * 2.2), fine = 0.47, run = 0.5;
  if (close > 0.0) { // too small to see from far off
    fine = mix(fine, fbmAt(own * 0.9, max(0.0, log2(away / 90.0))), close);
    run = mix(run, n3(vec3(own.x * 0.5, vAt.y * 0.035, own.z * 0.5)), close);
  }
  run *= 1.0 - 0.7 * abs(face.y);
  vec3 paint = vPaint;
#ifdef SHORE
  bool wall = vKind > 7.5 && vKind < 8.5;
  if (wall) paint = washed(pick(vec3(vSeed * 91.0, vNumber, 3.0)));
#endif
  if (vFin.y > 0.5 && vFin.x > 0.5) paint = vOwn.y < vFin.w ? keel(fract(vSeed * 71.3)) : vOwn.y < vFin.w * 0.68 ? vec3(0.76) : paint;
  paint = mix(paint, vec3(dot(paint, vec3(0.34)) + 0.12), mix(0.4, 1.0, vFin.x) * (0.1 + 0.32 * smoothstep(0.35, 0.65, big))); // faded by the sun
  paint *= mix(1.0, panel, 0.7) * (0.86 + 0.26 * big);
  float rust = smoothstep(0.58, 0.76, big * 0.66 + run * 0.24 + fine * 0.2 + (1.0 - panel) * 0.3);
#ifdef SHORE
  if (vFin.z < 20.0) rust *= 0.4; // a home's walls are looked after
#endif
  paint = mix(paint, mix(vec3(0.16, 0.075, 0.05), vec3(0.36, 0.17, 0.11), fine * 1.2), rust * 0.62);
  paint *= mix(1.0, 0.72, smoothstep(0.6, 0.85, run) * (1.0 - abs(face.y)));
#ifdef SHORE
  if (vKind > 10.5) { // cloth
    float h = pick(vec3(vNumber, vSeed * 53.0, 7.0));
    paint = cloth(h);
    if (fract(h * 17.0) < 0.5) paint = mix(paint, vec3(0.78), step(0.5, fract((vOwn.x + vOwn.z * 0.2) / 5.0)));
    paint *= 0.86 + 0.28 * fine;
  }
#endif
  float sunny = max(0.0, dot(face, uSunWay));
  if (SUNNED && sunny > 0.0) sunny *= 0.25 * (texture(uSunMap, vSunAt + vec3(vec2(-0.4, -0.9) * uSunTexel, 0.0)) + texture(uSunMap, vSunAt + vec3(vec2(0.9, -0.4) * uSunTexel, 0.0))
    + texture(uSunMap, vSunAt + vec3(vec2(0.4, 0.9) * uSunTexel, 0.0)) + texture(uSunMap, vSunAt + vec3(vec2(-0.9, 0.4) * uSunTexel, 0.0)));
  vec3 lit = lightOn(paint, sunny, vAt, face);
#ifdef SHORE
  if (vKind > 8.5 && vKind < 9.5) { // a window: most still lit so early
    float on = pick(vec3(vNumber, vSeed * 91.7, 3.0));
    lit = lightOn(vec3(0.05, 0.08, 0.11), sunny, vAt, face) + step(0.35, on) * mix(vec3(1.0, 0.5, 0.2), vec3(1.0, 0.78, 0.5), fract(on * 29.0)) * (0.12 + 0.4 * fract(on * 13.0));
  }
  vec3 fire = vKind > 9.5 && vKind < 10.5 ? vec3(1.0, 0.3, 0.06) * (1.1 + 0.8 * n3(own * 0.6 + uTime * 0.7)) : vec3(0.0);
#endif
  lit = held(hazed(lit, vAt));
#ifdef SHORE
  lit += fire;
#endif
  gl_FragColor = vec4(lit, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * The paint: `light`, GLSL, gives `vec3 lightOn(vec3 paint, float sunny, vec3 at, vec3 face)` and `vec3 hazed(vec3 lit, vec3 at)`;
 * `uniforms` hold what that reads, createSunMap's and `uSunWay`, `uFine`; `shore`: it has the shore's own kinds too, and wants `uTime`.
 */
export const roguePaint = (light, uniforms, { shore = false } = {}) => new THREE.ShaderMaterial({
  vertexShader: VERTEX, fragmentShader: fragment(light), side: THREE.DoubleSide, defines: shore ? { SHORE: '' } : {},
  uniforms: { uNoise, uPanels: { value: panelMap() }, ...uniforms },
});

const shapes = new Map(); // by kind, cut once a page: every sector's are the same
/** What the kit drew of a kind (a row of LITTER's or SHORE_KINDS'), in world units, as the paint above reads it. */
function* cut({ draw, unit, paints, skin, walls = false }) {
  const k = createKit(), color = new THREE.Color();
  draw(k);
  yield;
  const drawn = yield* k.finishSteps({ shade: false }), { slot, position, normal, round } = drawn.attributes, paint = new Float32Array(slot.count * 4);
  const by = SLOTS.map((name) => {
    const own = name === 'accent', patch = skin && name === 'patch';
    return [...color.set(paints[name] ?? 0xffffff).toArray(), (own ? KIND.own : patch ? KIND.patch : KIND.plain) + (skin && (own || patch) ? KIND.hull : 0)];
  });
  const others = SLOTS.map((name) => (walls && (name === 'body' || name === 'patch') ? KIND.wall : { lamp: KIND.window, fire: KIND.fire, fibre: KIND.cloth }[name]));
  for (let i = 0; i < slot.count; i++) {
    const s = slot.array[i], other = others[s];
    if (other === undefined) paint.set(by[s], i * 4);
    else paint.set([other === KIND.wall ? (SLOTS[s] === 'patch' ? 1 : 0) : round?.array[i] ?? 0, 0, 0, other], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4));
  g.scale(unit, unit, unit);
  g.computeBoundingSphere();
  return g;
}
/** Every shape of `kinds` (by name) cut, in steps, if it is not yet. */
export function* cutShapes(kinds) {
  for (const [name, spec] of Object.entries(kinds)) {
    if (shapes.has(name)) continue;
    shapes.set(name, yield* cut(spec));
    yield;
  }
}
export const shapeOf = (name) => shapes.get(name);

const _eye = new THREE.Matrix4(), _cone = new THREE.Frustum(), nearer = (a, b) => a.off - b.off;
/**
 * `stood` (by kind of `specs`, a list of `{ matrix, tint, ball }`, the tint's fourth its seed) under `material`, made in steps:
 * `object`; `kinds`, `[{ list, mesh }]`; `casts(which)` those that throw a shadow, to be drawn; `update(camera, gone)` puts in
 * what is in sight and not `gone(o)`, the nearest first, so that what they hide is not painted; `dispose()`.
 */
export function* standKinds(stood, specs, material, title) {
  const object = new THREE.Group(), kinds = [];
  object.name = title;
  for (const [name, list] of stood) {
    if (!list.length) continue;
    const g = new THREE.BufferGeometry(), { grain, line } = specs[name], fit = new Float32Array(list.length * 2);
    for (const [key, attribute] of Object.entries(shapes.get(name).attributes)) g.setAttribute(key, attribute);
    for (let i = 0; i < list.length; i++) fit.set([grain, line], i * 2);
    g.setAttribute('aTint', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aFit', new THREE.InstancedBufferAttribute(fit, 2));
    const mesh = new THREE.InstancedMesh(g, material, list.length);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = `${title} ${name}`;
    mesh.frustumCulled = mesh.matrixAutoUpdate = false;
    object.add(mesh);
    kinds.push({ list, mesh });
    yield;
  }
  const put = (mesh, o) => {
    const i = mesh.count++;
    mesh.instanceMatrix.array.set(o.matrix.elements, i * 16);
    mesh.geometry.attributes.aTint.array.set(o.tint, i * 4);
  };
  return {
    object, kinds,
    casts(which) {
      return kinds.flatMap(({ list, mesh }) => {
        const cast = new THREE.InstancedMesh(mesh.geometry, material, list.length);
        cast.count = 0;
        for (const o of list) if (which(o)) cast.setMatrixAt(cast.count++, o.matrix);
        return cast.count ? [cast] : [];
      });
    },
    update(camera, gone = null) {
      _cone.setFromProjectionMatrix(_eye.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for (const { list, mesh } of kinds) {
        mesh.count = 0;
        for (const o of list) o.off = o.ball.center.distanceTo(camera.position) - o.ball.radius;
        list.sort(nearer);
        for (const o of list) if (!gone?.(o) && _cone.intersectsSphere(o.ball)) put(mesh, o);
        mesh.visible = mesh.count > 0;
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.geometry.attributes.aTint.needsUpdate = true;
      }
    },
    dispose() {
      material.dispose();
      for (const mesh of object.children) { mesh.geometry.dispose(); mesh.dispose(); }
    },
  };
}
