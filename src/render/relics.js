// The landmarks drawn with the ship kit (gen/relics.js, gen/shipkit/relics.js) and the sea's needles of rock. A relic is one
// mesh in the kit ships' own material, weathered and unlit, its shapes built once and kept; the needles' rock is one more.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { UNIT, rockAt } from '../gen/relics.js';
import { createKit } from '../gen/shipkit/kit.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { RELIC_SHAPES } from '../gen/shipkit/relics.js';
import { radialFog } from './fog.js';
import { paintsOf, shipMaterial } from './kitship.js';

/** Who built it, worn down: muted, and never so dark that its shaded side loses its detail (`fill`: the share of its paint it gives off). */
const WORN = {
  ring: { body: 0xaeb0ac, accent: 0x586782, patch: 0xd0ccbe, dark: 0x3d4450, fill: 0.2 },     // pale stone and slate blue
  walker: { body: 0x6b6a5e, accent: 0x9c8146, patch: 0x8d8878, dark: 0x3c3a36, fill: 0.34 },  // soot olive, hazard yellow, bleached by the sun
  warship: { body: 0x6e7270, accent: 0x75564a, patch: 0x918c7e, dark: 0x3e4242, fill: 0.34 }, // grey, dull rust under the waterline
  needles: { body: 0x6e7270, accent: 0x9c8146, patch: 0x918c7e, dark: 0x3e4242, fill: 0.34 },
};

const shapes = new Map(); // by name, kept: every planet's are the same
function shapeOf(name) {
  if (!shapes.has(name)) {
    const k = createKit();
    RELIC_SHAPES[name](k);
    shapes.set(name, k.finish());
  }
  return shapes.get(name);
}

const _m = new THREE.Matrix4();
/** All of `relic`'s shapes where they stand, as one geometry in the kit's units. */
export function relicGeometry({ pieces }) {
  const parts = pieces.map(({ shape, at, turn: [a, b, c] }) => shapeOf(shape).clone().applyMatrix4(_m.set(...a, at[0] / UNIT, ...b, at[1] / UNIT, ...c, at[2] / UNIT, 0, 0, 0, 1)));
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

const AROUND = 40, UP = 40, UNDER = 3; // a stack's faces round it, up it, and on down to the floor
const ROCK = [0x5d5a55, 0x8f887a, 0x2f3d3a, 0x55643c].map((hex) => new THREE.Color(hex)); // its two greys, wet at the water, and moss
/** The rock of `stacks` as one geometry in the world, coloured. */
export function rockGeometry(stacks) {
  const tone = new THREE.Color(), parts = stacks.map((stack) => {
    const rows = UP + UNDER, geo = new THREE.PlaneGeometry(1, 1, AROUND, rows), { position } = geo.attributes, colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      const row = rows - Math.floor(i / (AROUND + 1)), a = -((i % (AROUND + 1)) / AROUND) * Math.PI * 2;
      const { pos, crag, t } = rockAt(stack, a, row < UNDER ? (row - UNDER) / UNDER : (row - UNDER) / UP), high = pos[1] - stack.y;
      position.setXYZ(i, ...pos);
      tone.copy(ROCK[0]).lerp(ROCK[1], 0.5 + 0.5 * Math.sin(high * 0.11 + crag * 9)).multiplyScalar(0.7 + crag * 0.6);
      if (t > 0.8 || (crag > 0.6 && t > 0.3)) tone.lerp(ROCK[3], 0.55);
      if (high < 9) tone.lerp(ROCK[2], Math.min(1, (9 - high) / 6));
      tone.toArray(colors, i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.deleteAttribute('uv');
    // The seam's two edges are one line of rock: shaded alike, so it does not show.
    geo.computeVertexNormals();
    const { normal } = geo.attributes, n = new THREE.Vector3(), m = new THREE.Vector3();
    for (let q = 0; q < position.count; q += AROUND + 1) {
      n.fromBufferAttribute(normal, q).add(m.fromBufferAttribute(normal, q + AROUND)).normalize();
      normal.setXYZ(q, ...n.toArray());
      normal.setXYZ(q + AROUND, ...n.toArray());
    }
    // Its top, closed.
    const cap = new THREE.CircleGeometry(1, AROUND), top = cap.attributes.position, green = new Float32Array(top.count * 3);
    const rim = Array.from({ length: AROUND + 1 }, (_, i) => rockAt(stack, (i / AROUND) * Math.PI * 2, 1).pos), mid = [0, 1, 2].map((c) => rim.reduce((s, p) => s + p[c], 0) / rim.length + (c === 1 ? stack.w * 0.06 : 0));
    for (let i = 0; i < top.count; i++) { top.setXYZ(i, ...(i ? rim[AROUND + 1 - i] : mid)); ROCK[3].toArray(green, i * 3); }
    cap.setAttribute('color', new THREE.BufferAttribute(green, 3));
    cap.deleteAttribute('uv');
    cap.computeVertexNormals();
    return mergeGeometries([geo, cap]);
  });
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/** The kit ships' material in the ground's fog. */
function relicMaterial(kind) {
  const { fill, ...palette } = WORN[kind], moves = createMoves([]);
  moves.set(restState());
  const material = shipMaterial(paintsOf({ ...palette, glow: 0 }), { moves, rim: 0x8a8f98 }), painted = material.onBeforeCompile, { u } = material.userData;
  u.uFill.value = fill;
  u.uFire.value = u.uLamp.value = 0;
  const { onBeforeCompile: fogged } = radialFog(material);
  material.onBeforeCompile = function (shader) { painted.call(this, shader); fogged(shader); };
  material.customProgramCacheKey = () => 'relic';
  return material;
}

const ROCK_FILL = 0.3; // the share of its colour the rock gives off, so its shaded side is stone and not a hole in the sky
const ROCK_PARS = `
varying vec3 vRock;
float rockHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rockNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rockHash(i), rockHash(i + vec3(1,0,0)), f.x), mix(rockHash(i + vec3(0,1,0)), rockHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(rockHash(i + vec3(0,0,1)), rockHash(i + vec3(1,0,1)), f.x), mix(rockHash(i + vec3(0,1,1)), rockHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {`;
/** The needles' rock, in the ground's fog: ledges and cracks finer than its shape, laid on it by the shader and gone with distance. */
function rockMaterial() {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), { onBeforeCompile: fogged } = material;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vRock;\nvoid main() {\n  vRock = position;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', ROCK_PARS)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ledge = rockNoise(vRock * vec3(0.09, 0.3, 0.09)), grit = rockNoise(vRock * vec3(0.45, 0.9, 0.45)), close = 1.0 - smoothstep(250.0, 900.0, length(vViewPosition));
        diffuseColor.rgb *= 1.0 + close * (0.7 * (ledge - 0.5) + 0.45 * (grit - 0.5)) - close * 0.3 * (1.0 - smoothstep(0.0, 0.07, abs(ledge - 0.42)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { // the same ledges and grit, felt by the light
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), rx = cross(py, normal), ry = cross(normal, px);
          float high = close * (5.0 * ledge + 1.4 * grit), det = dot(px, rx);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * rx + dFdy(high) * ry));
        }`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${ROCK_FILL};`);
  };
  material.customProgramCacheKey = () => 'relic rock';
  return material;
}

/** Landmark `landmark` (one with a `relic`) as an object to put in the scene, and `dispose()`. */
export function createRelic({ kind, relic }) {
  const object = new THREE.Group(), hull = new THREE.Mesh(relicGeometry(relic), relicMaterial(kind));
  hull.scale.setScalar(UNIT);
  object.add(hull);
  if (relic.stacks.length) object.add(new THREE.Mesh(rockGeometry(relic.stacks), rockMaterial()));
  for (const { geometry } of object.children) geometry.computeBoundingSphere();
  return { object, dispose() { for (const { geometry, material } of object.children) { geometry.dispose(); material.dispose(); } } };
}
