// The page the final pictures are taken in: the mockup's own (../stage.js), with the final ships on it as the game's
// warship renderer draws them, and the bosses beside them: `ships.warship(name, pos, rot, key, scale)`, `ships.lay(key, …)`.
import '../stage.js';
import * as THREE from 'three';
import { SLOTS } from '../../../../src/gen/shipkit/kit.js';
import { CARRIERS } from '../../../../src/gen/warships/carrier.js';
import { DREADNOUGHTS } from '../../../../src/gen/warships/dreadnought.js';
import { MAELSTROM } from '../../../../src/gen/warships/maelstrom.js';
import { STORMFORT } from '../../../../src/gen/warships/stormfort.js';
import { createWarship } from '../../../../src/render/warship.js';
import { DESIGNS, lampsOf } from './designs.js';

const ALL = { ...DESIGNS, dreadnought: DREADNOUGHTS[3], carrier: CARRIERS[3], maelstrom: MAELSTROM, stormfort: STORMFORT };

/** The light of the ship's own bays and furnace on its plate, baked at every corner (`bask`) and added to what its material gives. */
function bask(ship, design) {
  const { position, normal } = ship.hull.geometry.attributes, lamps = lampsOf(design), n = position.count, out = new Uint8Array(3 * n), col = lamps.map((l) => new THREE.Color(l.color));
  for (let v = 0; v < n; v++) {
    const x = position.getX(v), y = position.getY(v), z = position.getZ(v), sum = [0, 0, 0];
    lamps.forEach((l, i) => {
      const dx = l.at[0] - x, dy = l.at[1] - y, dz = l.at[2] - z, d = Math.hypot(dx, dy, dz);
      if (d > l.reach) return;
      const faces = Math.max(0, (dx * normal.getX(v) + dy * normal.getY(v) + dz * normal.getZ(v)) / (d + 0.3)), s = l.k * faces * (1 - d / l.reach) ** 2;
      sum[0] += col[i].r * s; sum[1] += col[i].g * s; sum[2] += col[i].b * s;
    });
    for (let c = 0; c < 3; c++) out[3 * v + c] = Math.min(255, 255 * sum[c] / 2);
  }
  ship.hull.geometry.setAttribute('bask', new THREE.BufferAttribute(out, 3, true));
  const m = ship.hull.material, was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (shader) {
    was.call(this, shader);
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec3 bask; varying vec3 vBask;\nvoid main() {\n  vBask = bask;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'varying vec3 vBask;\nvoid main() {').replace('#include <aomap_fragment>', 'if (vGlow < 0.5) totalEmissiveRadiance += vBask * 2.0 * (0.12 + paint);\n#include <aomap_fragment>');
  };
  m.customProgramCacheKey = () => `${key.call(m)} bask`;
  m.userData.u.uGlow.value[SLOTS.indexOf('heat')] = 2;
}

/** Warship `name` at `pos` turned by `rot` in the stage's frame, `scale` times its size: its triangles. */
function warship(name, pos = [0, 0, 0], rot = [0, 0, 0], key = name, scale = 1) {
  const { S } = ships, design = ALL[name];
  if (!S.ships[key]) {
    const ship = createWarship(design), group = new THREE.Group();
    if (design.parts) bask(ship, design);
    group.add(ship.object);
    ship.hull.frustumCulled = false;
    group.userData = { ship, u: ship.hull.material.userData.u, flame: ship.flame, triangles: ship.hull.geometry.attributes.position.count / 3 };
    S.ships[key] = group;
  }
  const g = S.ships[key];
  g.position.copy(ships.at(pos));
  g.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')));
  g.scale.setScalar(scale);
  starwake.gfx.scene.add(g);
  g.userData.ship.update(0);
  return g.userData.triangles;
}
/** Its main batteries laid: `lay(gun)` in as text of a function of a fitting's name giving { yaw, pitch }. */
function lay(key, guns) { const { ship } = ships.S.ships[key].userData; for (const [name, g] of Object.entries(ship.fittings)) Object.assign(g, guns[name] ?? guns.all ?? {}); ship.pose(); }
/** Warship `key` broken into the pieces its design falls into: piece `i` stands off by `off[i]` and turned by `turn[i]` ([x, y, z] radians), both in the ship's own frame. */
function breakUp(key, off, turn) {
  const g = ships.S.ships[key];
  return g.userData.ship.breakUp().map(({ object, at, radius }, i) => {
    g.add(object);
    object.position.copy(at).add(new THREE.Vector3(...off[i]));
    object.rotation.set(...turn[i]);
    return { at: at.toArray(), radius };
  });
}
Object.assign(window.ships, { warship, lay, breakUp });
