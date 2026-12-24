// The Hive-ark drawn (see gen/hiveplan.js): what capital.js draws of a design's own, for a living one. Its hull is
// hiveship.js's: the old warships' plates, and the grown ones with their own grain; its lights; its grown parts when it
// wears them as your capital; the iris before the light in its throat; and its maw's breath in its finisher. Show only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BREATH, columnState } from '../sim/finisher.js';
import { HEART } from '../gen/hiveplan.js';
import { MAW_Z, MOUTH_Y } from '../gen/hivehull.js';
import { planHivePart } from '../gen/hiveparts.js';
import { createRng } from '../core/rng.js';
import { SEAT, createMount } from '../sim/boss.js';
import { partGeometries } from './partgeometry.js';
import { SKIN_PARS } from './flesh.js';
import { grid, mix, painted, shade } from './hivekit.js';
import { PAINT } from './hivefittings.js';
import { hiveSteps } from './hiveship.js';
import { inOneGo } from '../core/steps.js';

/** The ship drawn once at each quality; every mesh of it takes copies. */
const drawn = new Map();
/** Draw it at `quality`, if it is not drawn yet, in steps (see core/steps.js). */
function* prepare(quality) {
  const high = quality !== 'low';
  if (!drawn.has(high)) drawn.set(high, yield* hiveSteps(high));
}
function shapeOf(quality) {
  inOneGo(prepare(quality));
  return drawn.get(quality !== 'low');
}
const copies = (pieces) => pieces.map((g) => g.clone());

/** The hull `piece` as it drifts broken off: its old plates and what grew on it, its lights gone. */
export const hulkPieces = (piece, quality) => {
  const { old, grown } = shapeOf(quality);
  return copies([...old, ...grown].filter((g) => g.userData.piece === piece));
};

/** Its grown parts' seeds, so the ark beside you looks alike every time (a raid's takes its own draws: see the sim). */
const GROWN_SEED = 0x61726b;
const GROWN_GLOW = 0.6; // its grown parts' lights, of their colour

/**
 * The ark without its parts (your capital: nothing on it breaks, see sim/hivehome.js) still wears them: its sacs,
 * spitters, bladders, glands and knots where the raid's stand, at rest in its hull's own geometry, so they cost no draw.
 * `{ hull, lights }`, painted geometries in the ship's frame; spitter `i`'s head and gullet are coded `code(i)` for the
 * hull's shader to turn (see pointguns.js).
 */
function grown(plan, code) {
  const rng = createRng(GROWN_SEED), hull = [], lights = [];
  const paint = plan.partColors, matrix = new THREE.Matrix4(), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let spitter = 0;
  for (const spec of plan.partMounts) {
    const part = planHivePart(rng.fork(`${spec.kind} ${hull.length}`), spec.kind);
    const mount = createMount(null, spec);
    at.copy(mount.offset).addScaledVector(mount.normal, part.radius * SEAT[spec.kind]);
    matrix.compose(at, mount.rest, one);
    const turns = spec.kind === 'pdturret' ? code(spitter++) : 0;
    for (const p of part.parts) {
      const color = p.material === 'chitin' ? paint.horn : paint[p.material] ?? paint.body;
      const lit = p.material === 'glow' && p.pivot === undefined;
      for (const g of partGeometries(p)) {
        g.applyMatrix4(matrix);
        const piece = painted(g, lit ? new THREE.Color(color).multiplyScalar(GROWN_GLOW) : color);
        if (lit) lights.push(piece);
        else {
          if (turns && p.pivot !== undefined) piece.setAttribute('aGun', new THREE.BufferAttribute(new Float32Array(piece.attributes.position.count).fill(turns), 1));
          hull.push(piece);
        }
      }
    }
  }
  return { hull, lights };
}

export const HIVE_DETAIL = {
  prepare,
  grown,
  markings: () => [], // its old paint is its plates' own
  structure: (plan, quality) => copies(shapeOf(quality).old),
  /** What grew on it: a mesh of its own, for its grain (see growthMaterial). */
  growth: (plan, quality) => copies(shapeOf(quality).grown),
  lights: (plan, sides) => copies(shapeOf(sides > 24 ? 'high' : 'low').lights),
  /** A marker each on its upper prow and its starboard one. */
  lamps: () => [[0, 168, -350], [150, -88, -420]],
};

/** The grown plates' grain: long fibres that run aft, and wear. */
const GRAIN = `
  {
    float near = 1.0 - smoothstep( 0.35, 1.3, length( fwidth( vShipAt ) ) );
    float broad = hiveNoise( vShipAt * vec3( 0.05, 0.05, 0.03 ) ), fibre = hiveNoise( vShipAt * vec3( 0.34, 0.34, 0.03 ) + broad * 2.0 );
    diffuseColor.rgb *= ( 0.82 + 0.36 * broad ) * mix( 1.0, 0.86 + 0.28 * fibre, near );
  }`;

/** The grown plates' material over `material` (a painted hull's, see capital.js, which dulls a dead section): at high quality, their grain. */
export function growthMaterial(material, quality) {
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

// --- The iris --------------------------------------------------------------------------------------------------------

/** Its blades slide this far out into the ring's wall as it opens, over this long (s). */
const IRIS_SLIDE = 31, IRIS_TIME = 1.2;

/** One blade of the iris before the light, the one at `a` round the throat's axis: a cap of the ring's hole, its inner edge straight, its face and its back. */
function blade(a) {
  const at = (angle, r, dz) => [Math.cos(angle) * r, MOUTH_Y + Math.sin(angle) * r, MAW_Z + dz];
  const T = [Math.cos(a) * 9, Math.sin(a) * 9], w = [Math.sin(a), -Math.cos(a)];
  const rows = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, long = mix(-45, 45, t), dz = 20 + 8 * t + (i ? 0 : 1), p = [T[0] + w[0] * long, MOUTH_Y + T[1] + w[1] * long, MAW_Z + dz], q = at(a + mix(1.42, -1.42, t), 47, 31);
    return [p, [mix(p[0], q[0], 0.1), mix(p[1], q[1], 0.1), p[2] - 0.6], q];
  });
  return [grid(rows, (i, j) => (j === 0 ? shade(PAINT.lip, 0.9) : shade(PAINT.plate, 0.8 - 0.3 * j)), true, 0.3), grid(rows, () => shade(PAINT.root, 0.5), false, 0.3)];
}

/**
 * The iris: three blades shut before its heart, in one mesh of `material`. `step(open, dt)`: they slide into the ring
 * while `open`, and back while not. The sim does not know them: they hold and stop nothing.
 */
export function createIris(material) {
  const ways = [0, 1, 2].map((k) => Math.PI / 6 + (k / 3) * Math.PI * 2), blades = ways.map((a) => blade(a));
  const geometry = mergeGeometries(blades.flat());
  const shut = Float32Array.from(geometry.attributes.position.array);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'iris';
  let share = 0;
  return {
    mesh,
    get open() { return share; },
    step(open, dt) {
      const next = Math.min(1, Math.max(0, share + ((open ? 1 : -1) * dt) / IRIS_TIME));
      if (next === share) return;
      share = next;
      const position = geometry.attributes.position, ease = share * share * (3 - 2 * share) * IRIS_SLIDE;
      let v = 0;
      blades.forEach((of, k) => {
        const x = Math.cos(ways[k]) * ease, y = Math.sin(ways[k]) * ease;
        for (const g of of) for (let i = 0; i < g.attributes.position.count; i++, v++) position.setXY(v, shut[3 * v] + x, shut[3 * v + 1] + y);
      });
      position.needsUpdate = true;
    },
  };
}

// --- What moves ------------------------------------------------------------------------------------------------------

/** The maw's breath, seen: a cone of murk out of its mouth, faint as it gathers. `set(time)` by the finisher's clock (null: none). */
export function createBreath(color) {
  const geometry = new THREE.CylinderGeometry(BREATH.radius * 0.55, BREATH.radius, BREATH.long, 20, 1, true).rotateX(Math.PI / 2);
  geometry.translate(HEART[0], HEART[1], BREATH.lips - BREATH.long / 2);
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); // its near side only: from inside it, nothing
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'breath';
  mesh.visible = false;
  return {
    mesh,
    set(time) {
      const state = time === null ? null : columnState(0, time);
      mesh.visible = state !== null;
      material.opacity = state === 'fire' ? 0.11 : state === 'glow' ? 0.03 : 0;
    },
  };
}
