// What a war has made of each kind of planet (the ground war design, §3c): the colours of its torn ground (surface.js `tear`), the dust and the clods its shells throw up (wararound.js), and
// what lies round its great pits: plates of the sea's ice, of lava's crust, of rock. A desert and a forest have the ground's own steep tone, darkened; on these three that is no earth at all.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STRIP } from '../gen/battlefield.js';

/**
 * By kind of ground: `dust` thrown up by shells and tracks, and drifting in banks. And for those with a look of their own: `earth`, the torn ground from its `low` tone to its `high`, what was `turned` lately, `worn` by tracks, and a pit's floor (`black`), `own` how much of the planet's own pale ground is in the first two;
 * `clod`, what flies out of a shell's hole, `embers`, the share of it that is molten, `molten`, the light at the bottom of its great pits, or null; `plates`, what lies round those: `hues`, how many `round` a pit, how `tall` for its width, and how far it `stands` up. `bare`: nothing grows where the ground is torn.
 */
export const WAR_LANDS = Object.freeze({
  desert: Object.freeze({ dust: 0x8f6a4c }),
  forest: Object.freeze({ dust: 0x6a6052 }),
  rocky: Object.freeze({
    dust: 0xa3978a, clod: 0x4a4038, embers: 0, bare: true,
    earth: Object.freeze({ low: 0x74726e, high: 0xc2bdb2, turned: 0xd2cabb, worn: 0x5c5853, black: 0x2c2a29, own: 0.18, molten: null }),
    plates: Object.freeze({ hues: [0xa9a49a, 0x8e8a82, 0xc0baae], round: [8, 17], tall: 0.8, stands: 0.5 }),
  }),
  ice: Object.freeze({
    dust: 0xc4d4e0, clod: 0x6f8898, embers: 0, bare: true,
    earth: Object.freeze({ low: 0x7490a8, high: 0xd2e6f4, turned: 0xa4c4d8, worn: 0x48647c, black: 0x0e3450, own: 0.2, molten: null }),
    plates: Object.freeze({ hues: [0x9fd0ea, 0xc6e4f2, 0x6fb0d6], round: [5, 11], tall: 0.3, stands: 1.05 }),
  }),
  lava: Object.freeze({
    dust: 0x8a827e, clod: 0x1c1817, embers: 0.2, bare: true,
    earth: Object.freeze({ low: 0x62676c, high: 0xb2b6ba, turned: 0x2d2827, worn: 0x3d3836, black: 0x171313, own: 0, molten: 0xe0480e }),
    plates: Object.freeze({ hues: [0x2a2424, 0x3b3332, 0x1e1a1a], round: [4, 9], tall: 0.24, stands: 0.75 }),
  }),
});

/** The torn ground's colours on a surface planned as `plan`, `{ low, high, turned, worn, black, molten }`, or null where it is the ground's own steep tone. */
export function warEarth(plan) {
  const earth = WAR_LANDS[plan.biome]?.earth;
  if (!earth) return null;
  const of = (hex) => new THREE.Color(hex), [low, high] = plan.ground.map(of);
  return { low: of(earth.low).lerp(low, earth.own), high: of(earth.high).lerp(high, earth.own), turned: of(earth.turned), worn: of(earth.worn), black: of(earth.black), molten: earth.molten === null ? null : of(earth.molten) };
}

const GREAT = 11, AT = [0.7, 0.96]; // pits so wide have plates round them, so far from their middle (of their own size: nobody drives within one)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _lean = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** One plate, 1 across and `tall`: five or six uneven corners, its lower face smaller. */
function plate(r, hue, tall) {
  const n = r.pick([5, 6]), c = new THREE.Color(hue).multiplyScalar(r.range(0.82, 1.14)), pos = [], col = [];
  const rim = Array.from({ length: n }, (_, i) => { const a = ((i + r.range(-0.3, 0.3)) / n) * 2 * Math.PI, d = r.range(0.38, 0.6); return [Math.cos(a) * d, Math.sin(a) * d]; });
  const face = (points, shade) => { for (const p of points) { pos.push(...p); col.push(c.r * shade, c.g * shade, c.b * shade); } };
  rim.forEach(([x, z], i) => {
    const [u, w] = rim[(i + 1) % n], h = tall / 2, a = [x, h, z], b = [u, h, w], d = [x * 0.8, -h, z * 0.8], e = [u * 0.8, -h, w * 0.8];
    face([[0, h * 1.15, 0], b, a], 1.1);
    face([a, b, e, a, e, d], 0.72);
    face([[0, -h, 0], d, e], 0.6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** The plates round the great pits of `field` as one geometry, no two pits alike, `ground(x, z)` its height; or null where the kind of ground has none. */
export function platesOn(field, biome, ground, r) {
  const plates = WAR_LANDS[biome]?.plates, all = [];
  if (!plates) return null;
  for (const pit of field.pits) {
    if (pit.r < GREAT || Math.abs(pit.v) > STRIP.half + STRIP.wide) continue;
    const from = r.range(0, 2 * Math.PI), over = r.range(1.6, 5); // on the side its shell threw them
    for (let i = 0, n = Math.round(r.range(...plates.round)); i < n; i++) {
      const a = from + r.range(-0.5, 0.5) * over, d = pit.r * r.range(...AT), u = pit.u + Math.cos(a) * d, v = pit.v + Math.sin(a) * d, x = field.at.x(u, v), z = field.at.z(u, v), wide = pit.r * r.range(0.16, 0.42);
      const outX = x - field.at.x(pit.u, pit.v), outZ = z - field.at.z(pit.u, pit.v), g = plate(r, r.pick(plates.hues), plates.tall * r.range(0.7, 1.3));
      _q.setFromAxisAngle(UP, r.range(0, 6.28));
      _lean.setFromAxisAngle(_axis.set(outZ, 0, -outX).normalize(), -plates.stands * r.range(0.35, 1.25)); // heaved up, its outer edge down
      all.push(g.applyMatrix4(_m.compose(_p.set(x, ground(x, z) + wide * 0.16, z), _lean.multiply(_q), _s.set(wide, wide, wide * r.range(0.7, 1.4)))));
    }
  }
  const g = all.length ? mergeGeometries(all) : null;
  for (const one of all) one.dispose();
  return g;
}
