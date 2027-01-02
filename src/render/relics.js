// The landmarks drawn with the ship kit (gen/relics.js, gen/shipkit/relics.js), the sea's needles of rock and the lava behind
// a dam. A relic is one mesh in the kit ships' own material, weathered and unlit but for the city's three, its shapes built once and kept; the
// needles' rock, or the dam's lava, is one more.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { UNIT } from '../gen/relickit.js';
import { rockAt } from '../gen/relics.js';
import { SPILL, flowAt, flowEdge } from '../gen/relicsland.js';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { createRng } from '../core/rng.js';
import { inOneGo } from '../core/steps.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { RELIC_SHAPES } from '../gen/shipkit/relics.js';
import { radialFog } from './fog.js';
import { paintsOf, shipMaterial } from './kitship.js';
import { LOOKS } from './palettes.js';

/**
 * Who built it, worn down: muted, and never so dark that its shaded side loses its detail (`fill`: the share of its paint it gives off); `own`
 * colours in place of the kit's for paints that show no panels; `grown`: nobody built it, so it has the lines of its growth for panels.
 */
const WORN = {
  ring: { body: 0xaeb0ac, accent: 0x586782, patch: 0xd0ccbe, dark: 0x3d4450, fill: 0.2 },     // pale stone and slate blue
  walker: { body: 0x6b6a5e, accent: 0x9c8146, patch: 0x8d8878, dark: 0x3c3a36, fill: 0.34 },  // soot olive, hazard yellow, bleached by the sun
  warship: { body: 0x6e7270, accent: 0x75564a, patch: 0x918c7e, dark: 0x3e4242, fill: 0.34 }, // grey, dull rust under the waterline
  needles: { body: 0x6e7270, accent: 0x9c8146, patch: 0x918c7e, dark: 0x3e4242, fill: 0.34 },
  dish: { body: 0xa9aaa4, accent: 0x8a6a48, patch: 0xc2bfb2, dark: 0x565a5c, fill: 0.3 },       // chalked white gone grey, dull ochre
  digger: { body: 0x9a8a5c, accent: 0x7c5a42, patch: 0xaaa48e, dark: 0x4c4e4e, fill: 0.32 },    // a faded works yellow, rust
  icebound: { body: 0xa39c8c, accent: 0x7c5148, patch: 0xb8b2a4, dark: 0x4c5358, fill: 0.26, own: { bar: 0xc6d3de } },  // a cream house, a dull red hull, snow
  drill: { body: 0x84909a, accent: 0x9a6c48, patch: 0xa8b0b4, dark: 0x4a5158, fill: 0.26, own: { bar: 0xc6d3de } },     // blue-grey, dull orange, snow
  foundry: { body: 0x7a6e66, accent: 0x6e4a3a, patch: 0x908478, dark: 0x4c4644, fill: 0.4 },    // sooted brick, rust
  elder: { body: 0x6e5a48, accent: 0x9a7c54, patch: 0x86705a, dark: 0x4a3c30, fill: 0.34, grown: true, own: { bar: 0x5f7a34, flesh: 0x3c5628, vein: 0xffd890 } }, // old bark, sawn planks, leaf dark and light, lamplight
  dam: { body: 0x8a8178, accent: 0x6a5548, patch: 0x7c736b, dark: 0x4e4a48, fill: 0.36 },       // old concrete
  shell: { body: 0xa89a90, accent: 0x6c5262, patch: 0xcabfb0, dark: 0x453a48, fill: 0.34, grown: true, own: { bar: 0xdccfc0, flesh: 0x74707e } }, // bone, bands of dull plum, grey nacre inside
  swallowed: { body: 0x8a9096, accent: 0x8c6048, patch: 0xaaaca6, dark: 0x454a52, fill: 0.4, own: { flesh: 0x56385e, bar: 0x365a4c, vein: 0x6f9a86 } }, // old grey steel, rust; the growth plum and green
  stalk: { body: 0x7a8a72, accent: 0x9c829c, patch: 0xb4bca2, dark: 0x635a6c, fill: 0.42, grown: true, own: { bar: 0xc6bca8, flesh: 0x5a4c60, vein: 0x9cc0a8 } }, // grey green, bells of dusty mauve
};

/** What a city's wear, from its palette (palettes.js): its downtown's walls, its windows' light. */
const mixed = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const civic = (look, body) => ({ body, accent: mixed(look.accents[0], look.roof, 0.6), patch: look.clad.residential[2], dark: mixed(look.roof, 0x3c4046, 0.55), glow: look.window, fill: 0.16, lamp: 1.3 });
const CIVIC = { arcology: (look) => civic(look, look.clad.downtown[0]), bowl: (look) => civic(look, look.clad.downtown[1]), split: (look) => civic(look, look.clad.downtown[0]) };

const shapes = new Map(); // by name, kept: every planet's are the same
function* shapeSteps(name) {
  if (!shapes.has(name)) {
    const k = createKit();
    RELIC_SHAPES[name](k);
    yield;
    shapes.set(name, yield* k.finishSteps());
  }
  return shapes.get(name);
}
/** The shapes of `relic` made ready, in steps (see core/steps.js): createRelic makes what is not. */
export function* readyRelic({ pieces }) { for (const { shape } of pieces) { yield* shapeSteps(shape); yield; } }

const _m = new THREE.Matrix4();
/** All of `relic`'s shapes where they stand, as one geometry in the kit's units. */
export function relicGeometry({ pieces }) {
  const parts = pieces.map(({ shape, at, turn: [a, b, c] }) => inOneGo(shapeSteps(shape)).clone().applyMatrix4(_m.set(...a, at[0] / UNIT, ...b, at[1] / UNIT, ...c, at[2] / UNIT, 0, 0, 0, 1)));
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

const AWAY = 16, ALONG = 64; // the lava's faces from its middle out to its edge, and round it
const CRUST = [0x48413e, 0x5a4f49].map((hex) => new THREE.Color(hex));
/** The lava behind a dam and the run of it down the dam's face, as one geometry in the world: its crust's colour, and how `hot` it is (1: all alight). */
export function flowGeometry(flow) {
  const { turn, x, y, z } = flow, place = new THREE.Matrix4().set(...turn[0], x, ...turn[1], y, ...turn[2], z, 0, 0, 0, 1), tone = new THREE.Color();
  const sheet = (across, down, at) => {
    const geo = new THREE.PlaneGeometry(1, 1, across, down), { position } = geo.attributes, colors = new Float32Array(position.count * 3), hots = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      const { pos, hot, pale } = at((i % (across + 1)) / across, Math.floor(i / (across + 1)));
      position.setXYZ(i, ...pos);
      tone.copy(CRUST[0]).lerp(CRUST[1], pale).toArray(colors, i * 3);
      hots[i] = hot;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('hot', new THREE.BufferAttribute(hots, 1));
    geo.deleteAttribute('uv');
    geo.computeVertexNormals();
    return geo.applyMatrix4(place);
  };
  const pool = sheet(ALONG, AWAY + 1, (k, row) => {
    const [u, v] = flowEdge(-k * Math.PI * 2).map((q) => q * Math.min(1, row / AWAY)), { high } = flowAt(flow, u, v);
    return { pos: [u, row > AWAY ? flow.foot - y : high, v], hot: Math.min(0.6, 0.45 - v / 260), pale: Math.min(1, high / 110) };
  });
  const run = sheet(6, SPILL.line.length - 1, (k, row) => {
    const [v, up] = SPILL.line[row], u = (0.5 - k) * 2;
    return { pos: [u * SPILL.half * (1 + 0.08 * Math.sin(row * 2.3)), up - 3 * u * u * (row < 4 ? 1 : 0), v + 2 * u * u * (row < 4 ? 0 : 1)], hot: 1, pale: 0 };
  });
  const merged = mergeGeometries([pool, run]);
  pool.dispose();
  run.dispose();
  return merged;
}

let growth = null;
/** The lines of growth across what grew, in place of a hull's panels: fine and uneven, with a darker one now and then, on blotches. */
function growthMap() {
  if (growth) return growth;
  const size = 512, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), r = createRng(29);
  x.fillStyle = 'rgb(228,226,224)';
  x.fillRect(0, 0, size, size);
  for (let i = 0; i < 260; i++) { // blotches, those over an edge drawn again at the other
    const [px, py, w, dark] = [r.range(0, size), r.range(0, size), r.range(14, 60), r.chance(0.5)], h = w * r.range(0.3, 0.8);
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) {
      if (px + dx < -w || px + dx > size + w || py + dy < -w || py + dy > size + w) continue;
      x.fillStyle = dark ? 'rgba(96,88,100,0.10)' : 'rgba(255,255,255,0.12)';
      x.beginPath(); x.ellipse(px + dx, py + dy, w, h, 0, 0, Math.PI * 2); x.fill();
    }
  }
  for (let y = 0; y < size; y += r.range(5, 13)) {
    const deep = r.chance(0.2), a = r.range(1, 3), turns = r.int(1, 3), from = r.range(0, 6);
    x.strokeStyle = `rgba(52,44,56,${deep ? 0.42 : r.range(0.1, 0.24)})`;
    x.lineWidth = deep ? 2.4 : r.range(0.8, 1.8);
    x.beginPath();
    for (let q = 0; q <= 32; q++) x.lineTo((q / 32) * size, y + a * Math.sin(from + (q / 32) * Math.PI * 2 * turns));
    x.stroke();
  }
  growth = new THREE.CanvasTexture(c);
  growth.wrapS = growth.wrapT = THREE.RepeatWrapping;
  growth.repeat.set(0.24, 0.24);
  growth.anisotropy = 8;
  growth.colorSpace = THREE.SRGBColorSpace;
  return growth;
}

/** Every paint of a `kind` (in `look`, a city's), by name. */
function colours(kind, look) {
  const { own = {}, glow = 0, ...palette } = CIVIC[kind]?.(look) ?? WORN[kind], paints = paintsOf({ ...palette, glow });
  for (const [name, hex] of Object.entries(own)) paints[name] = new THREE.Color(hex);
  return paints;
}

const relicMaterial = (kind, look) => fieldMaterial(colours(kind, look), CIVIC[kind]?.(look) ?? WORN[kind]);

/** The kit ships' material in `paints` in the ground's fog, its engines out: `fill` the share of its paint it gives off, `lamp` its lamps' light, `grown` as WORN says. */
export function fieldMaterial(paints, { fill, grown = false, lamp = 0 }) {
  const moves = createMoves([]);
  moves.set(restState());
  const material = shipMaterial(paints, { moves, rim: 0x8a8f98 }), painted = material.onBeforeCompile, { u } = material.userData;
  u.uFill.value = fill;
  u.uFire.value = 0;
  u.uLamp.value = lamp;
  u.uVein.value = 0.8; // no brighter than its shaded side: nothing that grew glows
  if (grown) {
    material.map = growthMap();
    for (const finish of u.uFinish.value) finish.set(0.78, 0, 1, 0); // no metal in it nor paint to wear off, and its lines on every part
  }
  const { onBeforeCompile: fogged } = radialFog(material);
  material.onBeforeCompile = function (shader) { painted.call(this, shader); fogged(shader); };
  material.customProgramCacheKey = () => 'relic';
  return material;
}

const LAVA_GLOW = 'vec3(1.0, 0.1, 0.01)'; // the lava lake's own colour (surface.js), as light
const ROCK_FILL = 0.3; // the share of its colour the rock gives off, so its shaded side is stone and not a hole in the sky
const NOISE = `
varying vec3 vRock;
float rockHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rockNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rockHash(i), rockHash(i + vec3(1,0,0)), f.x), mix(rockHash(i + vec3(0,1,0)), rockHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(rockHash(i + vec3(0,0,1)), rockHash(i + vec3(1,0,1)), f.x), mix(rockHash(i + vec3(0,1,1)), rockHash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
/** The light feels a surface `high` (GLSL, world units) proud of its own. */
const felt = (high) => `#include <normal_fragment_maps>
        {
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), rx = cross(py, normal), ry = cross(normal, px);
          float high = ${high}, det = dot(px, rx);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(high) * rx + dFdy(high) * ry));
        }`;
/** The needles' rock, in the ground's fog: ledges and cracks finer than its shape, laid on it by the shader and gone with distance. */
function rockMaterial() {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), { onBeforeCompile: fogged } = material;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec3 vRock;\nvoid main() {\n  vRock = position;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${NOISE}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ledge = rockNoise(vRock * vec3(0.09, 0.3, 0.09)), grit = rockNoise(vRock * vec3(0.45, 0.9, 0.45)), close = 1.0 - smoothstep(250.0, 900.0, length(vViewPosition));
        diffuseColor.rgb *= 1.0 + close * (0.7 * (ledge - 0.5) + 0.45 * (grit - 0.5)) - close * 0.3 * (1.0 - smoothstep(0.0, 0.07, abs(ledge - 0.42)));`)
      .replace('#include <normal_fragment_maps>', felt('close * (5.0 * ledge + 1.4 * grit)')) // the same ledges and grit
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${ROCK_FILL};`);
  };
  material.customProgramCacheKey = () => 'relic rock';
  return material;
}

/** The lava behind a dam, in the ground's fog: a crust with the fire showing in its cracks, wider the hotter it is. */
function flowMaterial() {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true })), { onBeforeCompile: fogged } = material;
  material.onBeforeCompile = (shader) => {
    fogged(shader);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float hot; varying float vHot; varying vec3 vRock;\nvoid main() {\n  vRock = position; vHot = hot;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying float vHot;${NOISE}\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wide = rockNoise(vRock * 0.035), fine = rockNoise(vRock * 0.11 + 9.0), seam = min(abs(wide - 0.5), 0.55 * abs(fine - 0.5) + 0.02);
        // A crack no wider than a pixel is drawn a pixel wide and as much dimmer, so far ones glow softly and do not flicker.
        float heat = max(vHot, 0.24), open = 0.055 * heat * heat + 0.6 * smoothstep(0.7, 1.0, vHot), drawn = max(open, fwidth(seam) * 1.5);
        float fire = (1.0 - smoothstep(drawn * 0.35, drawn, seam)) * open / drawn, close = 1.0 - smoothstep(250.0, 900.0, length(vViewPosition));
        // Its skin is wrinkled across the way it came, more the further back.
        float rope = abs(sin(vHot * 34.0 + wide * 9.0)) * (1.0 - smoothstep(0.1, 0.6, vHot));
        diffuseColor.rgb *= (0.45 + 0.6 * fine + 0.35 * rope + 0.4 * close * (rockNoise(vRock * 0.5) - 0.3)) * (1.0 - fire);`)
      .replace('#include <normal_fragment_maps>', felt('close * (1.0 - fire) * (7.0 * wide + 3.5 * fine + 5.0 * rope)'))
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * ${ROCK_FILL} + ${LAVA_GLOW} * fire * (0.55 + 0.45 * fine);`);
  };
  material.customProgramCacheKey = () => 'relic flow';
  return material;
}

/** Landmark `landmark` (one with a `relic`) as an object to put in the scene, a city's in `look`: `paint(look)` repaints that, and `dispose()`. */
export function createRelic({ kind, relic }, look = LOOKS[0]) {
  const object = new THREE.Group(), hull = new THREE.Mesh(relicGeometry(relic), relicMaterial(kind, look));
  hull.scale.setScalar(UNIT);
  object.add(hull);
  if (relic.stacks.length) object.add(new THREE.Mesh(rockGeometry(relic.stacks), rockMaterial()));
  if (relic.flow) object.add(new THREE.Mesh(flowGeometry(relic.flow), flowMaterial()));
  for (const { geometry } of object.children) geometry.computeBoundingSphere();
  return {
    object,
    paint(next) { const paints = colours(kind, next); hull.material.userData.u.uPaint.value = SLOTS.map((slot) => paints[slot]); },
    dispose() { for (const { geometry, material } of object.children) { geometry.dispose(); material.dispose(); } },
  };
}
