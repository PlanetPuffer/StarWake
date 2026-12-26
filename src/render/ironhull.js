// A capital ship's plate as the bosses' (warship.js): the ship kit's drawing of it as painted pieces for the capital's own hull
// mesh (capital.js), which goes on burning, darkening by section and turning its guns; and over that mesh's material the
// panel lines, worn edges, dirt and soot that the bosses wear (worn.js). The kit's paints and folds ride on each corner.
import * as THREE from 'three';
import { UNIT } from '../gen/capitals/loft.js';
import { SLOTS } from '../gen/shipkit/kit.js';
import { panelMap } from './kitship.js';
import { FINISH } from './warship.js';
import { WORN_FRAGMENT, WORN_PASS, WORN_VERTEX, wearUniforms } from './worn.js';

/** How a design's plate is dressed unless its plan's `plating` says: its panels so many times finer than a small ship's, and so much of its paints' panel lines (`lines`) and wear on it. */
const PLATING = { fine: 2.3, lines: 1, wear: 1 };
const OPEN = 90;    // an edge this far off is none
/** Which of the attributes below hold shares in bytes. */
export const ironNormalized = (name) => name === 'aFinish';

/** `plan`'s paints by the kit's names. */
export const ironPaints = (plan) => Object.fromEntries(SLOTS.map((s) => [s, new THREE.Color(plan.paints[s] ?? plan.paints.body)]));

/**
 * What a kit geometry `g` tells the plate's shader of each corner, as arrays by attribute: its place on the panel map, how far
 * its triangle's worn edges are, how open it is to the light, its finish (roughness, metalness, panel lines, wear) and the soot
 * that reaches it. `plating`: how its plate is dressed (see PLATING).
 */
export function ironAttributes(g, plating = PLATING) {
  const { uv, slot, edge, lit, sootBy } = g.attributes, n = slot.count, aFinish = new Uint8Array(4 * n);
  const finish = SLOTS.map((s) => { const [rough, metal, lines = 0, wear = 0] = FINISH[s] ?? [1, 0]; return [rough, metal, Math.min(1, lines) * plating.lines, wear * plating.wear].map((v) => Math.round(255 * v)); });
  for (let v = 0; v < n; v++) aFinish.set(finish[slot.getX(v)], 4 * v);
  return { uv: uv.array.map((v) => v * plating.fine), aEdge: edge.array, aLit: lit.array, aFinish, sootBy: sootBy?.array ?? new Int8Array(4 * n).fill(-1) };
}
const SIZES = { uv: 2, aEdge: 3, aLit: 1, aFinish: 4, sootBy: 4 };

/** `g`, a plain painted piece in the ship's frame, with the same: as plate, no edge of it worn. */
export function asIron(g) {
  const n = g.attributes.position.count, [rough, metal] = FINISH.patch;
  const own = { uv: new Float32Array(2 * n), aEdge: new Float32Array(3 * n).fill(OPEN), aLit: new Float32Array(n).fill(1), aFinish: new Uint8Array(4 * n), sootBy: new Int8Array(4 * n).fill(-1) };
  for (let v = 0; v < n; v++) own.aFinish.set([255 * rough, 255 * metal, 0, 0], 4 * v);
  for (const [name, array] of Object.entries(own)) if (!g.attributes[name]) g.setAttribute(name, new THREE.BufferAttribute(array, SIZES[name], ironNormalized(name)));
  return g;
}

/** `g`, a plain block in the ship's frame, as a plate of its own: panel lines laid flat on each face, worn along its edges. A new geometry. */
export function asPlate(g) {
  const out = g.toNonIndexed(), { position: p, normal } = out.attributes, n = p.count, finish = FINISH.body.map((v) => 255 * v), at = [0, 1, 2].map(() => new THREE.Vector3());
  const uv = new Float32Array(2 * n), aEdge = new Float32Array(3 * n), aFinish = new Uint8Array(4 * n);
  for (let v = 0; v < n; v += 3) {
    const [x, y, z] = [0, 1, 2].map((c) => Math.abs(normal.getComponent(v, c))), across = x > Math.max(y, z) ? [2, 1] : y > z ? [0, 2] : [0, 1];
    at.forEach((a, i) => { a.fromBufferAttribute(p, v + i); aFinish.set(finish, 4 * (v + i)); uv.set(across.map((c) => (a.getComponent(c) / UNIT) * PLATING.fine), 2 * (v + i)); });
    const sides = at.map((_, i) => at[(i + 1) % 3].distanceTo(at[(i + 2) % 3])), area = sides[0] * sides[1] * sides[2] / Math.max(...sides); // a face's half: twice its area
    // A corner tells how far off the side across from it is; the longest is the face's own diagonal, no edge of it.
    sides.forEach((side, i) => { for (let k = 0; k < 3; k++) aEdge[3 * (v + k) + i] = side === Math.max(...sides) ? OPEN : k === i ? area / side : 0; });
  }
  for (const [name, array, size] of [['uv', uv, 2], ['aEdge', aEdge, 3], ['aFinish', aFinish, 4]]) out.setAttribute(name, new THREE.BufferAttribute(array, size, ironNormalized(name)));
  out.setIndex(Array.from({ length: n }, (_, i) => i));
  return asIron(out);
}

/**
 * The triangles of kit geometry `g` whose paint `takes(slot, corner)`, `unit` of the world's lengths to its one, as a piece of
 * the hull's mesh painted by `paint(slot, lit, corner)` (a colour); `plate`: with what the plate's shader reads, dressed as it says (true: as PLATING). Its
 * `userData.from` holds the corner of `g` each of its corners was.
 */
export function pieceOf(g, unit, takes, paint, plate) {
  const { position, normal, slot, lit } = g.attributes, at = [];
  for (let v = 0; v < position.count; v += 3) if (takes(SLOTS[slot.getX(v)], v)) at.push(v, v + 1, v + 2);
  const color = new Float32Array(3 * position.count), out = new THREE.BufferGeometry();
  for (const v of at) paint(SLOTS[slot.getX(v)], lit.getX(v), v).toArray(color, 3 * v);
  const all = { position: [position.array, 3], normal: [normal.array, 3], color: [color, 3] };
  if (plate) for (const [name, array] of Object.entries(ironAttributes(g, plate === true ? PLATING : plate))) all[name] = [array, SIZES[name]];
  for (const [name, [from, size]] of Object.entries(all)) {
    const array = new from.constructor(at.length * size), k = name === 'position' || name === 'aEdge' ? unit : 1;
    at.forEach((v, i) => { for (let c = 0; c < size; c++) array[i * size + c] = from[v * size + c] * k; });
    out.setAttribute(name, new THREE.BufferAttribute(array, size, ironNormalized(name)));
  }
  out.userData.from = at;
  out.setIndex(at.map((_, i) => i)); // as a capital's other pieces are, to merge with them
  return out;
}

/** `material` (a capital hull's, painted: see capital.js) as worn plate, its soot from `sources` (worn.js wearSteps). */
export function ironMaterial(material, sources) {
  const paint = material.onBeforeCompile, worn = wearUniforms(sources, 1);
  material.map = panelMap();
  material.metalness = material.roughness = 1; // each paint has its own
  material.onBeforeCompile = function ironPlates(shader) {
    paint.call(this, shader);
    Object.assign(shader.uniforms, worn);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aEdge;\nattribute float aLit;\nattribute vec4 aFinish;\nvarying vec3 vEdge, vPlateAt;\nvarying float vLit;\nvarying vec4 vFinish;\n${WORN_VERTEX}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n  vEdge = aEdge;\n  vPlateAt = position;\n  vLit = aLit;\n  vFinish = aFinish;\n  ${WORN_PASS}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vEdge, vPlateAt;\nvarying float vLit;\nvarying vec4 vFinish;\n${WORN_FRAGMENT}`)
      .replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 panel = texture2D( map, vMapUv ).rgb, own = diffuseColor.rgb;
    diffuseColor.rgb = hardUse( own * mix( vec3( 1.0 ), panel, vFinish.z ), own, vPlateAt, vEdge, panel.g, wearSample( vPlateAt ), vFinish.w );
  }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
      .replace('uFill * (', 'uFill * mix( vLit, 1.0, 0.5 ) * (')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.3 + 0.7 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit;');
  };
  material.customProgramCacheKey = () => 'ironplates';
  return material;
}
