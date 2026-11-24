// A city's buildings on screen: a chunk's towers, slab blocks and civic domes merged into one flat-shaded,
// vertex-coloured geometry, each built from its own fields and placed as its spheres are (see gen/city.js). A tower
// and a dome are drawn inside their spheres, so what is seen is what the sim meets; a slab block's flat walls and roof
// stand out of its grid of spheres by up to half its depth's radius (see tests/render-pure.test.js). They wear their
// own material: the surface's fog, and windows drawn per pixel on every facade, a share of them lit.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from './props.js';
import { NECK } from '../gen/formations.js';

/** The shapes that are buildings, drawn here rather than as scenery (render/props.js). */
export const BUILDING_SHAPES = new Set(['tower', 'block', 'dome']);
const SIDES = 16;         // a tower's tier is a cylinder of this many sides
const DOME_SIDES = 20;
const SEGMENT = 8;        // a slab block's long sides are cut every this many units, its ends round
/** The concrete and glass a building is clad in, one per building. */
const CLADDING = [0x9a9c9e, 0x7c8590, 0xb0a898, 0x5e6670, 0x8a9aa8, 0xa49a8c];
const ROOF = 0.8;         // a roof is this share of its building's colour

const SHOULDER = Math.sqrt(1 - NECK * NECK); // a tier's wall stops this share of its radius over its top sphere's centre
const CAP = Math.asin(NECK);                    // …where its roof, a cap of that sphere, begins

/**
 * A tower: per tier, a wall as wide as its chain of spheres is at its narrowest, from down in the roof of the tier
 * under it, and a roof that is the cap of its top sphere, so the whole tier stands inside its spheres.
 */
function towerParts(p) {
  let h = 0, under = 0; // where this tier starts, and how far down the roof under it reaches
  return p.tiers.flatMap(([r, th]) => {
    const top = p.y + h + th - r; // its top sphere's centre
    const from = p.y + h - under, to = top + SHOULDER * r;
    const wall = new THREE.CylinderGeometry(NECK * r, NECK * r, to - from, SIDES, 1).translate(p.x, (from + to) / 2, p.z);
    const roof = new THREE.SphereGeometry(r, SIDES, 3, 0, Math.PI * 2, 0, CAP).translate(p.x, top, p.z);
    h += th;
    under = (1 - SHOULDER) * r;
    return [wall, roof];
  });
}

/** A slab block: a stadium as deep as its spheres, as long as their row, standing its height. */
function blockParts(p) {
  const r = p.depth / 2, half = p.size - r;
  const outline = new THREE.Shape().moveTo(-half, -r).lineTo(half, -r);
  outline.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  outline.lineTo(-half, r);
  outline.absarc(-half, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  const geo = new THREE.ExtrudeGeometry(outline, { depth: p.height, steps: 1, bevelEnabled: false, curveSegments: Math.max(3, Math.round(r / SEGMENT) + 2) })
    .rotateX(-Math.PI / 2);
  return [geo.rotateY(-p.yaw).translate(p.x, p.y, p.z)];
}

/** A civic dome: the cap of its one sphere over its foot. */
function domeParts(p) {
  const open = Math.acos((p.size - p.height) / p.size);
  return [new THREE.SphereGeometry(p.size, DOME_SIDES, 8, 0, Math.PI * 2, 0, open).translate(p.x, p.y + p.height - p.size, p.z)];
}

const PARTS = { tower: towerParts, block: blockParts, dome: domeParts };

/**
 * One chunk's buildings (`props`, every one of BUILDING_SHAPES) as a single flat-shaded geometry with position,
 * normal and colour (null for none): each building clad in one colour by where it stands, its roofs darker.
 */
export function buildingsGeometry(props) {
  if (props.length === 0) return null;
  const c = new THREE.Color();
  const parts = props.flatMap((p) => {
    const clad = new THREE.Color(CLADDING[Math.floor(hash(p.x, p.y, p.z) * CLADDING.length)]);
    return PARTS[p.shape](p).map((g) => {
      const geo = g.index ? g.toNonIndexed() : g;
      geo.deleteAttribute('uv');
      geo.computeVertexNormals();
      const nor = geo.attributes.normal, col = new Float32Array(nor.count * 3);
      for (let i = 0; i < nor.count; i++) {
        c.copy(clad).multiplyScalar(nor.getY(i) > 0.9 && p.shape !== 'dome' ? ROOF : 1);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    });
  });
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

const WINDOW_VERTEX_PARS = /* glsl */ `
varying vec3 vBuildingPos;
varying vec3 vBuildingNormal;
`;
const WINDOW_VERTEX = /* glsl */ `
vBuildingPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vBuildingNormal = mat3(modelMatrix) * objectNormal;
`;
const WINDOW_FRAGMENT_PARS = /* glsl */ `
varying vec3 vBuildingPos;
varying vec3 vBuildingNormal;
uniform vec3 uWindow;  // a window's bay (along the facade) and floor (up), and the share of them lit
vec3 windowGlow = vec3(0.0);

float whash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

// A facade's windows over colour base at world point p with normal n: dark glass panes in a grid of bays and floors,
// a share of them lit (into windowGlow); where a pixel covers more than half a window they blur to their average.
vec3 windows(vec3 base, vec3 p, vec3 n) {
  float footprint = length(fwidth(p)); // before any branch: derivatives inside one are undefined
  float facade = 1.0 - smoothstep(0.25, 0.45, abs(n.y));
  vec2 along = normalize(vec2(-n.z, n.x) + vec2(1e-5, 0.0));
  vec2 cell = vec2(dot(p.xz, along) / uWindow.x, p.y / uWindow.y);
  vec2 f = fract(cell);
  float pane = step(0.18, f.x) * step(f.x, 0.82) * step(0.3, f.y) * step(f.y, 0.85);
  float lit = step(1.0 - uWindow.z, whash(vec3(floor(cell), floor(dot(n.xz, vec2(3.0, 7.0))))));
  float sharp = 1.0 - smoothstep(0.5, 1.0, footprint / min(uWindow.x, uWindow.y));
  float glass = mix(0.35, pane, sharp) * facade;
  windowGlow = vec3(1.0, 0.78, 0.46) * 0.6 * facade * mix(0.35 * uWindow.z, pane * lit, sharp);
  return mix(base, base * 0.45 + vec3(0.03, 0.05, 0.08), glass * 0.75);
}
`;

/** `source` with `anchor` replaced by `text`; throws when the anchor is missing, so a three upgrade fails loudly. */
function patch(source, anchor, text) {
  if (!source.includes(anchor)) throw new Error(`missing shader anchor ${anchor}`);
  return source.replace(anchor, text);
}

/** The window grid: a bay's width, a floor's height, and the share lit. */
export const WINDOWS = Object.freeze({ bay: 3, floor: 4, lit: 0.45 });

/** `material` (a MeshLambertMaterial, after any patch it has: the radial fog's) with the windows drawn on its facades. */
export function withWindows(material) {
  const before = material.onBeforeCompile, beforeKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => `${beforeKey}\nwindows`;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.uWindow = { value: new THREE.Vector3(WINDOWS.bay, WINDOWS.floor, WINDOWS.lit) };
    let v = patch(shader.vertexShader, 'void main() {', `${WINDOW_VERTEX_PARS}\nvoid main() {`);
    v = patch(v, '#include <project_vertex>', `#include <project_vertex>\n${WINDOW_VERTEX}`);
    shader.vertexShader = v;
    let f = patch(shader.fragmentShader, 'void main() {', `${WINDOW_FRAGMENT_PARS}\nvoid main() {`);
    f = patch(f, '#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = windows(diffuseColor.rgb, vBuildingPos, normalize(vBuildingNormal));');
    f = patch(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += windowGlow;');
    shader.fragmentShader = f;
  };
  return material;
}
