// The page the Prism's pictures are taken in: the Ironmaw's stage (the whole game, its sector's light), with the three
// ships on it, their mirrors, and `prisms` to stand them or play the film.
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { flameMesh, flamesOf } from '../../../src/render/kitflames.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';
import { PAINTS, S, UNIT, at, faced, scene, still } from '../ironmaw-look/stage.js';
import { HINGE, POD, RADIATOR, pod, radiator, strut, tower, clamp, guard, lancer, mirrors, splinter } from './ships.js';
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
        vec3 c = mix(vec3(0.030, 0.036, 0.055), vec3(0.44, 0.48, 0.55), smoothstep(-0.05, 0.02, h));
        c = mix(c, vec3(0.10, 0.115, 0.14), smoothstep(0.08, 0.6, h));
        c += vec3(0.22, 0.24, 0.28) * exp(-pow((h - 0.015) * 26.0, 2.0));
        c += vec3(0.035, 0.032, 0.045) * smoothstep(0.45, 0.80, cloud);
        c += vec3(0.45) * smoothstep(0.93, 0.97, noise(r * 140.0));
        c += vec3(1.0, 0.93, 0.82) * pow(max(dot(r, uSun), 0.0), 22.0) * 0.28 + vec3(0.07, 0.08, 0.095) * max(dot(n, uSun), 0.0);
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
    made.set(key, { geo: bake(k.finish({ shade: true }), PLATE, UNIT), engines: k.engines.map((e) => [...e.slice(0, 5), -1]), triangles: k.size() });
  }
  return made.get(key);
}
const SHIPS = { lancer, guard, splinter };
/** The stage's paints, its pale ones brought near the hull's own tone. */
const PLATE = { ...PAINTS, body: new THREE.Color(0x8d96a1), patch: new THREE.Color(0x7d8691), metal: new THREE.Color(0x838b95) };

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
  if (name === 'lancer') {
    // Folded away while locked: `unfold(u)` swings the radiators out on their hinges, runs the engine pods out of the
    // flank bays on their struts and lifts the bridge out of the hull.
    const part = (key, draw) => { const m = new THREE.Mesh(baked(key, draw).geo, material); m.frustumCulled = false; return m; };
    const sides = [1, -1].map((s) => {
      const hinge = new THREE.Group(), panel = part(`radiator${s}`, (k) => radiator(k, s));
      hinge.position.set(s * RADIATOR.x * UNIT, RADIATOR.y * UNIT, 0);
      panel.position.copy(hinge.position).negate();
      hinge.add(panel);
      const nacelle = new THREE.Group(), arm = part('strut', strut), flame = flameMesh(flamesOf(baked('pod', pod).engines), 0xffb060, 150 / UNIT, 30 / UNIT, still);
      flame.scale.setScalar(UNIT);
      flame.userData.set(0.45);
      nacelle.add(part('pod', pod), flame);
      group.add(hinge, nacelle, arm);
      return { s, hinge, nacelle, arm };
    });
    const bridge = part('tower', tower);
    group.add(bridge);
    group.userData.unfold = (u) => {
      const stage = (a, b) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); };
      for (const { s, hinge, nacelle, arm } of sides) {
        hinge.rotation.z = -s * 1.75 * stage(0, 0.55);
        const out = stage(0.2, 0.8), x = POD.stowed + (POD.out - POD.stowed) * out;
        nacelle.visible = arm.visible = out > 0;
        nacelle.position.set(s * x * UNIT, POD.y * UNIT, 0);
        arm.position.set(s * 1.5 * UNIT, POD.y * UNIT, 0);
        arm.scale.set(s * Math.max(0.01, x - 1.5), 1, 1);
      }
      const up = stage(0.45, 1);
      bridge.visible = up > 0;
      bridge.position.y = -2.4 * (1 - up) * UNIT;
    };
    group.userData.unfold(0);
  }
  if (name === 'guard') {
    const { plates, edges } = mirrors(), edge = new THREE.MeshBasicMaterial({ color: 0x485261 });
    for (const g of plates) { const m = new THREE.Mesh(g.clone().scale(UNIT, UNIT, UNIT), mirror); m.frustumCulled = false; group.add(m); }
    for (const [a, b] of edges) {
      const d = b.clone().sub(a).multiplyScalar(UNIT), bar = new THREE.Mesh(new THREE.BoxGeometry(0.5, d.length(), 0.5), edge);
      bar.position.copy(a).multiplyScalar(UNIT).addScaledVector(d, 0.5);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      group.add(bar);
    }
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
  /** Only `names` shown, each turned `yaw` about its own middle and set there. */
  only(names, yaw = 0, middle = 0) {
    const { parts } = S.prism;
    for (const [name, g] of Object.entries(parts)) {
      g.visible = names.includes(name);
      g.userData.open?.(0);
      g.userData.unfold?.(names.length === 1 ? 1 : 0);
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      g.quaternion.copy(q);
      g.position.set(0, 0, -middle * UNIT).applyQuaternion(q);
    }
  },
  /** The three set `y` down, as they stand. */
  drop(y) { S.ships.prism.position.copy(at([0, y, 0])); },
  triangles: () => Object.fromEntries([...made].map(([k, v]) => [k, v.triangles])),
};
