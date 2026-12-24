// What the mock build puts in the place of src/render/hiveark.js: the game's own ark module with another ship's hull.
// See build.mjs. A mockup: the build this design leads to replaces the module itself.
import * as THREE from 'three';
import { HIVE_DETAIL as TODAY, breathing, createBreath, lipsPieces, fleshPieces, tendrilMaterial } from '../../../src/render/hiveark.js?today';
import { SKIN_PARS } from '../../../src/render/flesh.js';
import { painted } from '../../../src/render/hivewreck.js';
import { kit } from './fittings.js';
import { draw } from './ark.js';

export { breathing, createBreath, lipsPieces, fleshPieces, tendrilMaterial };
globalThis.arkThree = THREE;

const built = new Map();
const shapeOf = (quality) => {
  if (!built.has(quality)) { const k = kit(); draw(k, quality === 'high', ARK_STATE === 'improved'); built.set(quality, k.by); }
  return built.get(quality);
};
/** How far its pieces have come apart in the picture of it breaking up: along x, y, z, and turned about each. */
const APART = { over: [10, 96, -20, 0.1, -0.05, 0.08], starboard: [92, -52, -34, -0.06, 0.1, -0.05], port: [-84, -40, 30, 0.05, -0.12, 0.1], core: [0, 0, 0, 0.02, 0.03, 0.04] };
const only = (g) => { // position, normal and colour alone, indexed, to merge
  const out = g.clone(), way = ARK_STATE === 'parting' && APART[g.userData.piece];
  for (const name of Object.keys(out.attributes)) if (!['position', 'normal', 'color'].includes(name)) out.deleteAttribute(name);
  if (!out.index) out.setIndex([...Array(out.attributes.position.count).keys()]);
  return way ? out.rotateX(way[3]).rotateY(way[4]).rotateZ(way[5]).translate(way[0], way[1], way[2]) : out;
};

export const HIVE_DETAIL = {
  ...TODAY,
  structure: (plan, quality) => shapeOf(quality).old.map(only),
  growth: (plan, quality) => shapeOf(quality).grown.map(only),
  lights: (plan, sides) => shapeOf(sides > 24 ? 'high' : 'low').lights.map(only),
  lamps: () => [[0, 168, -350], [150, -88, -420]],
  windows() {},
};

/** The grown plates' grain: long fibres that run aft, and wear; no pores, no wrinkles, nothing that breathes. */
const GRAIN = `
  {
    float near = 1.0 - smoothstep( 0.35, 1.3, length( fwidth( vShipAt ) ) );
    float broad = hiveNoise( vShipAt * vec3( 0.05, 0.05, 0.03 ) ), fibre = hiveNoise( vShipAt * vec3( 0.34, 0.34, 0.03 ) + broad * 2.0 );
    diffuseColor.rgb *= ( 0.82 + 0.36 * broad ) * mix( 1.0, 0.86 + 0.28 * fibre, near );
  }`;
export function fleshMaterial(material, uniform, quality) {
  const paint = material.onBeforeCompile, fine = quality === 'high';
  material.roughness = 0.5;
  material.onBeforeCompile = function arkPlates(shader) {
    paint.call(this, shader);
    if (!fine) return;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SKIN_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${GRAIN}`);
  };
  material.customProgramCacheKey = () => `arkplates-${quality}`;
  return material;
}

/** Nothing trails or sways from it: one speck, for the mesh the game makes of them. */
export function buildTendrils() {
  const g = painted(new THREE.TetrahedronGeometry(0.01), 0);
  g.setAttribute('aAlong', new THREE.BufferAttribute(new Float32Array(3 * g.attributes.position.count), 3));
  return [g];
}
