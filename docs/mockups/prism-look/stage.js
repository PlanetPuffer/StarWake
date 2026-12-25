// The page the Prism's pictures are taken in: the Ironmaw's stage (the whole game, its sector's light), with the three
// ships on it, their mirrors, and `prisms` to stand them or play the film.
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';
import { PAINTS, S, UNIT, at, faced, scene, still } from '../ironmaw-look/stage.js';
import { PIVOT, SIDE, guard, lancer, lock, mirrors, splinter } from './ships.js';
import { createFight } from './film.js';

/** Polished steel: it carries a dim, sharp picture of the sky round it (the dark, the nebula, the stars, the star's own
 *  light and the lance's), which slides over it as it turns. It gives no light of its own. */
function steel(sun) {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun }, uLance: { value: 0 }, uFrom: { value: new THREE.Vector3() } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun; uniform float uLance; uniform vec3 uFrom; varying vec3 vN; varying vec3 vP;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float noise(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP), r = reflect(-v, n);
        float cloud = noise(r * 2.2) * 0.7 + noise(r * 6.0) * 0.3;
        float h = r.y + 0.16 * (noise(r * 2.3 + 5.0) - 0.5);
        vec3 c = mix(vec3(0.030, 0.036, 0.055), vec3(0.23, 0.28, 0.36), smoothstep(-0.05, 0.02, h));
        c = mix(c, vec3(0.055, 0.07, 0.11), smoothstep(0.08, 0.6, h));
        c += vec3(0.34, 0.37, 0.42) * exp(-pow((h - 0.015) * 26.0, 2.0));
        c += vec3(0.085, 0.032, 0.066) * smoothstep(0.45, 0.80, cloud);
        c += vec3(1.0) * smoothstep(0.86, 0.93, noise(r * 90.0));
        c += vec3(1.0, 0.93, 0.82) * pow(max(dot(r, uSun), 0.0), 14.0) * 0.55 + vec3(0.07, 0.08, 0.095) * max(dot(n, uSun), 0.0);
        float toLance = max(dot(r, normalize(uFrom - vP)), 0.0);
        c += uLance * vec3(0.55, 0.8, 1.15) * (pow(toLance, 9.0) * 0.8 + 0.05);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

const made = new Map();
/** A drawing of the kit's, baked: its geometry, engines and triangles. */
function baked(key, draw) {
  if (!made.has(key)) {
    const k = createKit();
    draw(k);
    made.set(key, { geo: bake(k.finish({ shade: true }), PAINTS, UNIT), engines: k.engines.map((e) => [...e.slice(0, 5), -1]), triangles: k.size() });
  }
  return made.get(key);
}
const SHIPS = { lancer, guard, splinter };

/** One of the three as a group, in the places it takes when locked. */
function build(name, material, mirror) {
  const group = new THREE.Group(), { geo, engines } = baked(name, SHIPS[name]);
  const add = (g, m = material) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh); return mesh; };
  add(geo);
  if (engines.length) {
    const flame = flameMesh(flamesOf(engines), 0xffb060, 150 / UNIT, 30 / UNIT, still);
    flame.scale.setScalar(UNIT);
    flame.userData.set(0.45);
    group.add(flame);
  }
  if (name === 'lancer') {
    const core = add(new THREE.CylinderGeometry(0.17 * UNIT, 0.17 * UNIT, 11.6 * UNIT, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.85, 1.15), toneMapped: false }));
    core.rotation.x = Math.PI / 2;
    core.position.z = -13.8 * UNIT;
  }
  if (name === 'guard') {
    const { plates, edges } = mirrors(), edge = new THREE.MeshBasicMaterial({ color: 0x9aa8ba });
    for (const g of plates) add(g.clone().scale(UNIT, UNIT, UNIT), mirror);
    for (const [a, b] of edges) {
      const d = b.clone().sub(a).multiplyScalar(UNIT), bar = add(new THREE.BoxGeometry(0.55, d.length(), 0.55), edge);
      bar.position.copy(a).multiplyScalar(UNIT).addScaledVector(d, 0.5);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    }
  }
  if (SIDE[name]) { // its locks: `open(u)` draws them home into it
    const held = add(baked(`lock-${name}`, (k) => lock(k, SIDE[name])).geo);
    group.userData.open = (u) => { held.position.x = SIDE[name] * 2.3 * UNIT * u; held.visible = u < 0.99; };
  }
  return group;
}

/** The three at the stage's middle. Returns the group they stand in and each of them. */
function cast() {
  S.ships.prism?.removeFromParent();
  const group = new THREE.Group(), material = hullMaterial({ fill: 0.46, rim: 0x39475a, window: 0 });
  material.userData.u.uLamp.value = 0.6;
  material.userData.u.uFire.value = 1.15;
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos).applyQuaternion(S.turn.clone()).normalize(), mirror = steel(sun);
  const parts = {};
  for (const name of ['lancer', 'guard', 'splinter']) group.add((parts[name] = build(name, material, mirror)));
  group.position.copy(at([0, 0, 0]));
  group.quaternion.copy(faced(0));
  S.ships.prism = group;
  scene().add(group);
  return { group, parts, material, mirror };
}

window.prisms = {
  cast() { S.prism = cast(); S.fight = createFight(S.prism); },
  /** The film at second `t`. */
  play: (t) => S.fight.set(t),
  /** Only `names` shown: all three locked, or one alone about its own middle, its locks drawn home. */
  only(names) {
    for (const [name, g] of Object.entries(S.prism.parts)) {
      g.visible = names.includes(name);
      g.quaternion.identity();
      g.position.set(0, 0, 0);
      if (names.length === 1) g.position.set(...PIVOT[name]).multiplyScalar(-UNIT);
      g.userData.open?.(names.length === 1 ? 1 : 0);
    }
  },
  /** The three set `y` down, as they stand. */
  drop(y) { S.ships.prism.position.copy(at([0, y, 0])); },
  triangles: () => Object.fromEntries([...made].map(([k, v]) => [k, v.triangles])),
};
