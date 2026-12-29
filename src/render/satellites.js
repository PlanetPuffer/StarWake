// Derelict satellites (their drawings: gen/shipkit/deadsatellites.js): each kind a sector has is one InstancedMesh, and their slow-blinking
// white lights one more. Every part sits inside the unit sphere, the sim's collision sphere before instance scaling, so what you see is
// what you hit. Instances follow the sim's derelicts (the rocks with a `satellite` design) and vanish once broken. The one
// that holds a recording (sim/voyage.js) has a slow amber light in place of its white one, one mesh more where there is one.
import * as THREE from 'three';
import { SATELLITE_DESIGNS } from '../gen/satellites.js';
import { DEAD_PAINTS, LIGHTS, SHARDS, UNIT, drawDeadSatellite } from '../gen/shipkit/deadsatellites.js';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { shipMaterial } from './kitship.js';

const CLEAN = new THREE.Color(0xffffff), SCORCH = new THREE.Color(0x4a413c); // a corona's derelicts are burnt nearly black
export const BLINK_EVERY = 2.4, BLINK_ON = 0.25; // seconds: each light flashes this briefly once a cycle…
export const BLINK_STAGGER = 0.37; // …each derelict's this much later than the one before
const FILL = 0.18;                         // the share of its paint a derelict gives off, so its shaded side can be made out
const LIGHT_SIZE = 0.09;                  // in the satellite's radius
const AMBER = 0xffb24a;                   // the HUD's --hull, which its bracket wears
const AMBER_EVERY = 3.6, AMBER_ON = 1.8;  // seconds: it swells and dies away over the second, once every first
const AMBER_SIZE = 0.13, AMBER_GLOW = 6;  // its light in the satellite's radius, and its glow in the light's
const AMBER_LEAST = 0.035;                 // its glow is never less than this much of its distance across, so it is seen from afar

/** How bright the amber light is at `time`, 0 to 1. */
export const amberAt = (time) => {
  const t = (time % AMBER_EVERY) / AMBER_ON;
  return t < 1 ? Math.sin(Math.PI * t) ** 2 : 0;
};

/** The amber light of a recording's satellite: a bright point in a soft round glow, facing `camera`. */
function createAmberLight() {
  const material = new THREE.ShaderMaterial({
    uniforms: { shade: { value: new THREE.Color(AMBER) }, on: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 shade; uniform float on; varying vec2 vAt;
      void main() {
        float r = length(vAt), glow = pow(max(0.0, 1.0 - r), 2.5), point = smoothstep(0.24, 0.14, r);
        gl_FragColor = vec4(shade * (glow * 0.7 + point * 1.6) * on, 1.0);
      }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.frustumCulled = false;
  return {
    mesh,
    show(at, radius, time, camera) {
      const on = amberAt(time);
      mesh.visible = on > 0;
      material.uniforms.on.value = on;
      mesh.position.copy(at);
      mesh.quaternion.copy(camera.quaternion);
      mesh.scale.setScalar(Math.max(radius * AMBER_SIZE * AMBER_GLOW, AMBER_LEAST * at.distanceTo(camera.position)));
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}

const paints = Object.fromEntries(Object.entries(DEAD_PAINTS).map(([name, hex]) => [name, new THREE.Color(hex)])), still = createMoves([]);
still.set(restState());
const geometries = new Map(); // by design, kept: every sector's are the same
/** Design `design`'s one geometry, UNIT to its radius. */
export function satelliteGeometry(design) {
  if (!geometries.has(design)) {
    const k = createKit();
    drawDeadSatellite(k, design);
    geometries.set(design, k.finish());
  }
  return geometries.get(design);
}

const _turn = new THREE.Quaternion(), _axis = new THREE.Vector3();
/** How derelict `rock` stands at `time`, into `q`. */
const turnOf = (rock, time, q) => q.setFromAxisAngle(_axis.fromArray(rock.axis), rock.spin * time + rock.index);

/** Whether the derelicts of `sim` are burnt. */
export const scorchedIn = (sim) => sim.plan.environment === 'corona';

/** Derelict `rock` as it stands at `time`, by itself (`scorched`: a corona's), and the `cells` it comes apart in: for its pieces to fly off it (wreckage.js `burst`). */
export function brokenSatellite(rock, time, scorched) {
  const geometry = satelliteGeometry(rock.satellite), { slot } = geometry.attributes, scale = rock.radius / UNIT, root = new THREE.Group();
  const hull = new THREE.Mesh(geometry);
  hull.userData.paintOf = (t, out) => out.copy(paints[SLOTS[slot.getX(t * 3)]]).multiply(scorched ? SCORCH : CLEAN);
  hull.scale.setScalar(scale);
  root.add(hull);
  root.position.copy(rock.pos);
  turnOf(rock, time, root.quaternion);
  return { root, cells: SHARDS[rock.satellite].map((at) => { const seed = new THREE.Vector3(...at).multiplyScalar(rock.radius); return { seed, center: seed }; }) };
}

/** The derelicts of `sim`, made in steps, a kind at a time: `object` for the scene, `update(time, camera)` each frame. */
export function* buildSatellites(sim) {
  const group = new THREE.Group();
  const derelicts = sim.asteroids.filter((a) => a.satellite !== null); // they keep their slots: no piece ever takes one
  const scorched = scorchedIn(sim);
  const material = shipMaterial(paints, { moves: still, fill: FILL });
  const designs = [];
  for (const design of SATELLITE_DESIGNS) {
    const mine = derelicts.filter((a) => a.satellite === design);
    if (!mine.length) continue;
    const mesh = new THREE.InstancedMesh(satelliteGeometry(design), material, mine.length);
    mesh.frustumCulled = false;
    for (let i = 0; i < mine.length; i++) mesh.setColorAt(i, scorched ? SCORCH : CLEAN);
    group.add(mesh);
    designs.push({ mesh, light: new THREE.Vector3(...LIGHTS[design]).multiplyScalar(UNIT), mine });
    yield;
  }
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }), Math.max(1, derelicts.length));
  lights.count = derelicts.length;
  lights.frustumCulled = false;
  group.add(lights);
  const amber = sim.voyage?.amber ? createAmberLight() : null;
  if (amber) group.add(amber.mesh);
  const m = new THREE.Matrix4(), q = _turn, s = new THREE.Vector3(), at = new THREE.Vector3();
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    object: group,
    update(time, camera) {
      let k = 0;
      for (const { mesh, light, mine } of designs) {
        mine.forEach((a, i) => {
          const n = k++;
          if (!a.alive) {
            mesh.setMatrixAt(i, hidden);
            lights.setMatrixAt(n, hidden);
            if (amber && a === sim.voyage.amber) amber.mesh.visible = false;
            return;
          }
          turnOf(a, time, q);
          s.setScalar(a.radius / UNIT);
          m.compose(a.pos, q, s);
          mesh.setMatrixAt(i, m);
          const on = (time + a.index * BLINK_STAGGER) % BLINK_EVERY < BLINK_ON;
          at.copy(light).applyMatrix4(m);
          if (amber && a === sim.voyage.amber) {
            amber.show(at, a.radius, time, camera);
            lights.setMatrixAt(n, hidden);
            return;
          }
          lights.setMatrixAt(n, on ? m.compose(at, q, s.setScalar(a.radius * LIGHT_SIZE)) : hidden);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
      lights.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const { mesh } of designs) mesh.dispose();
      lights.geometry.dispose();
      lights.material.dispose();
      lights.dispose();
      amber?.dispose();
      material.dispose();
    },
  };
}

/** `buildSatellites` in one go. */
export function createSatellites(sim) {
  const steps = buildSatellites(sim);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}
