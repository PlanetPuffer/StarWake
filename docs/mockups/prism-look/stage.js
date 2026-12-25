// The page the Prism's pictures are taken in: the Ironmaw's stage (the whole game, its sector's light), with the three
// ships on it, their mirrors, and `prisms` to stand them or play the film.
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';
import { PAINTS, S, UNIT, at, faced, scene, still } from '../ironmaw-look/stage.js';
import { HINGE, clamp, guard, lancer, mirrors, splinter } from './ships.js';
import { createFight } from './film.js';

/** Silver armour: it carries the sky round with it (a dark below, a bright band at the level, the star), and can glow. */
function silver(sun) {
  return new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun }, uCharge: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; varying vec3 vL; void main() { vL = position; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSun; uniform float uCharge; varying vec3 vN; varying vec3 vP; varying vec3 vL;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP), r = reflect(-v, n);
        // What it mirrors: a dark below, a paler sky above, one sharp bright line between, and the star.
        float h = r.y + 0.25 * r.x + (vL.y - 4.0) * 0.006;
        float across = 0.5 + 0.5 * sin(vL.x * 0.05 + vL.z * 0.05 + r.x * 3.0);
        vec3 c = mix(vec3(0.045, 0.055, 0.085), vec3(0.30, 0.36, 0.46), smoothstep(-0.12, 0.10, h));
        c = mix(c, vec3(0.13, 0.16, 0.23), smoothstep(0.22, 0.75, h));
        c += vec3(0.50, 0.53, 0.58) * exp(-pow((h - 0.02) * 9.0, 2.0));
        c += vec3(0.16, 0.18, 0.22) * pow(across, 3.0) + vec3(0.9, 0.85, 0.75) * pow(max(dot(r, uSun), 0.0), 60.0) * 0.22;
        vec3 cell = floor(r * 34.0);
        c += vec3(0.9) * step(0.985, fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453));
        c += vec3(0.09, 0.035, 0.07) * smoothstep(0.1, 0.9, sin(r.x * 4.0 + r.y * 3.0) * sin(r.z * 3.0 - r.y * 2.0));
        float gleam = fract((vL.x + vL.z + vL.y * 0.9) / 75.0);
        c += vec3(0.34, 0.37, 0.42) * (smoothstep(0.0, 0.015, gleam) - smoothstep(0.11, 0.125, gleam) + smoothstep(0.17, 0.18, gleam) - smoothstep(0.205, 0.215, gleam));
        c += uCharge * vec3(0.55, 0.9, 1.6) * (0.7 + 0.5 * across);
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
  const hull = new THREE.Mesh(geo, material);
  hull.frustumCulled = false;
  group.add(hull);
  if (engines.length) {
    const flame = flameMesh(flamesOf(engines), 0xffb060, 150 / UNIT, 30 / UNIT, still);
    flame.scale.setScalar(UNIT);
    flame.userData.set(0.45);
    group.add(flame);
  }
  if (name === 'lancer') {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * UNIT, 0.17 * UNIT, 11.6 * UNIT, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.85, 1.15), toneMapped: false }));
    core.rotation.x = Math.PI / 2;
    core.position.z = -13.8 * UNIT;
    group.add(core);
  }
  if (name === 'guard') {
    for (const g of mirrors()) { const m = new THREE.Mesh(g.clone().scale(UNIT, UNIT, UNIT), mirror); m.frustumCulled = false; group.add(m); }
    // Its yoke's two halves, each on its hinge: `open(u)` swings them up off the Lancer.
    const hinges = [1, -1].map((s) => {
      const hinge = new THREE.Group(), mesh = new THREE.Mesh(baked(`clamp${s}`, (k) => clamp(k, s)).geo, material);
      hinge.position.set(s * HINGE[0] * UNIT, HINGE[1] * UNIT, 0);
      mesh.position.copy(hinge.position).negate();
      mesh.frustumCulled = false;
      hinge.add(mesh);
      group.add(hinge);
      return [hinge, s];
    });
    group.userData.open = (u) => { for (const [hinge, s] of hinges) hinge.rotation.z = -s * 2.1 * u; };
  }
  return group;
}

/** The three and their locks at the stage's middle. Returns the group they stand in and each of them. */
function cast() {
  S.ships.prism?.removeFromParent();
  const group = new THREE.Group(), material = hullMaterial({ fill: 0.46, rim: 0x39475a, window: 0 });
  material.userData.u.uLamp.value = 0.6;
  material.userData.u.uFire.value = 1.15;
  const sun = new THREE.Vector3(...starwake.sim.plan.star.pos).applyQuaternion(S.turn.clone()).normalize(), mirror = silver(sun);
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
  /** Only `names` shown, each turned `yaw` about its own middle and set there. */
  only(names, yaw = 0, middle = 0) {
    const { parts } = S.prism;
    for (const [name, g] of Object.entries(parts)) {
      g.visible = names.includes(name);
      g.userData.open?.(0);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      g.quaternion.copy(q);
      g.position.set(0, 0, -middle * UNIT).applyQuaternion(q);
    }
  },
  /** The three set `y` down, as they stand. */
  drop(y) { S.ships.prism.position.copy(at([0, y, 0])); },
  triangles: () => Object.fromEntries([...made].map(([k, v]) => [k, v.triangles])),
};
