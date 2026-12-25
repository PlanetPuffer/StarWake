// The dead ship drawn (see src/sim/deadship.js): its hull (deadshiphull.js), and its light (deadshiplight.js), which is
// worked out once, for it and the sun hold still: no lamp in here is a light of the scene's. The hull is made in steps with
// the rest of the sector (see buildView), its light as you drop in.
import * as THREE from 'three';
import { drawPiece, lampsOf } from './deadshiphull.js';
import { createLight, createSight, createSunMap, firstLight } from './deadshiplight.js';
import { createWreckInsideView } from './wreckinside.js';

/** The colours of what `aLight` holds: the sky's, by its share, over the least any face has, so that nothing in there is black; the pale lamps'; the amber mark's. */
const SKY = [0.56, 0.68, 0.84], LEAST = 0.23, OPEN = 0.4, PALE = [0.8, 0.92, 1.04], AMBER = [2.6, 1.25, 0.34];
/** How much of its paint shows through the oldest grime, and how much more where there is none. */
const CLEAN = [0.6, 0.52];
/** Past this far from a piece its fine parts are too thin to see. */
const FINE_FAR = 650;

/** Its light is worked out as you drop in, for this many ms a frame: about as long as the drop. */
const LIGHTING = 3;

/** The hull's paint: three's own light where the sun reaches (`map`, see createSunMap), and what `aLight` holds everywhere. */
function hullMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25, side: THREE.DoubleSide });
  const vec = (c) => `vec3(${c.map((v) => v.toFixed(3)).join(', ')})`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, map.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLight;\nvarying vec4 vLit;\nvarying vec3 vSunAt;\nuniform mat4 uSunMatrix;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = aLight;\nvSunAt = (uSunMatrix * vec4(position + normal * 0.6, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLit;\nvarying vec3 vSunAt;\nuniform sampler2DShadow uSunMap;\nuniform vec2 uSunTexel;')
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= ${CLEAN[0].toFixed(2)} + ${CLEAN[1].toFixed(2)} * vLit.w;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * (${vec(SKY)} * (${LEAST.toFixed(3)} + ${OPEN.toFixed(3)} * smoothstep(0.0, 0.8, vLit.x)) + ${vec(PALE)} * vLit.y + ${vec(AMBER)} * vLit.z);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        float sunny = 0.25 * (texture(uSunMap, vSunAt + vec3(-0.4, -0.9, 0.0) * vec3(uSunTexel, 1.0)) + texture(uSunMap, vSunAt + vec3(0.9, -0.4, 0.0) * vec3(uSunTexel, 1.0))
          + texture(uSunMap, vSunAt + vec3(0.4, 0.9, 0.0) * vec3(uSunTexel, 1.0)) + texture(uSunMap, vSunAt + vec3(-0.9, 0.4, 0.0) * vec3(uSunTexel, 1.0)));
        reflectedLight.directDiffuse *= sunny;
        reflectedLight.directSpecular *= sunny;
        reflectedLight.indirectDiffuse *= 0.3 + 0.7 * smoothstep(0.0, 0.6, vLit.x);`);
  };
  return m;
}

/**
 * The view of dead ship `ship` (the sim's) under `root`, the sun at `star` (a sector's plan's): `build(gfx)`, a generator, makes it;
 * `sync(camera, quality, time)` each frame, which first finishes its light; `dispose()` what its geometries and materials do not
 * take with them. `now()` is the clock that work is held to.
 */
export function createDeadShipView(ship, root, star, now = () => performance.now()) {
  const { plan, flight } = ship, object = new THREE.Group(), pieces = [];
  object.name = 'dead ship';
  object.position.copy(flight.position);
  object.quaternion.copy(flight.quaternion);
  object.updateMatrixWorld();
  const sun = new THREE.Vector3(...star.pos).normalize().applyQuaternion(flight.quaternion.clone().invert());
  let forget = null, map = null, lighting = null, inside = null; // the last two: what is left of its light to work out, and its guns and crates
  return {
    *build(gfx) {
      const sight = createSight(plan.solids), lamps = lampsOf(plan);
      map = createSunMap(plan.solids, sun);
      const material = hullMaterial(map), geometries = [];
      for (let i = 0; i < plan.pieces.length; i++) {
        const { hull, fine } = yield* drawPiece(plan, i, sight, lamps), group = new THREE.Group();
        const put = function* (kit) {
          const g = kit.geometry();
          yield;
          firstLight(g, plan.pieces[i].center);
          g.deleteAttribute('aGlow');
          geometries.push(g);
          const mesh = new THREE.Mesh(g, material);
          group.add(mesh);
          return mesh;
        };
        yield* put(hull);
        const piece = { fine: yield* put(fine), centre: plan.pieces[i].center.clone().applyMatrix4(object.matrixWorld) };
        const glass = hull.lamps();
        if (glass) {
          glass.material.toneMapped = true; // on Low as on High, or its amber would clip to yellow
          group.add(glass);
        }
        object.add(group);
        pieces.push(piece);
        yield;
      }
      forget = gfx.bake((renderer) => map.draw(renderer, geometries));
      root.add(object);
      inside = createWreckInsideView(ship, root);
      lighting = (function* () {
        const light = createLight(sight, sun, lamps, plan.seed);
        yield;
        for (const g of geometries) yield* light.light(g);
      })();
    },
    sync(camera, quality, time) {
      for (const until = now() + LIGHTING; lighting && now() < until;) if (lighting.next().done) lighting = null;
      for (const { fine, centre } of pieces) fine.visible = quality !== 'low' && camera.position.distanceTo(centre) < FINE_FAR;
      inside?.sync(time, camera);
    },
    dispose() {
      forget?.();
      map?.dispose();
      inside?.dispose();
    },
  };
}
