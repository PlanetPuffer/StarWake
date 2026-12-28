// The story's first beacon in the sky of its own sector (the story design, "The great moment, in 1"): the tower, its
// lights, which climb it ring by ring, and the columns of light, its own from edge to edge and those of the beacons far
// down the road that answer it. Three draws: the tower's, its lights' and its columns'. It is only looked at; what the
// sim knows of it is sim/beacon.js's mission.
import * as THREE from 'three';
import { BEACON_RINGS } from '../gen/beaconplan.js';
import { createKit } from '../gen/shipkit/kit.js';
import { drawBeacon, drawBeaconLights } from '../gen/shipkit/beacon.js';
import { tenderPalette } from '../gen/palettes.js';
import { litShare } from '../sim/beacon.js';
import { assembleKitShip } from './kitship.js';
import { restState } from '../gen/shipkit/motion.js';
import { WOUNDS } from '../gen/shipkit/spots.js';

/** The beacons' own colour: a warm white, as the recordings' amber is, and no side's. */
const GLOW = new THREE.Color(1, 0.77, 0.47), HEART = new THREE.Color(1, 0.95, 0.86);
/**
 * The columns: its own, then the two that answer from down the road. `ahead` and `aside` is where each stands, from the
 * tower along the road and to its right; `high` half its length; `wide` the light round it; `after` the seconds from the
 * beacon's firing to its own.
 */
const COLUMNS = [
  { ahead: 0, aside: 0, high: 4200, wide: 46, after: 0 },
  { ahead: 7200, aside: -2400, high: 3400, wide: 125, after: 2.6 },
  { ahead: 8800, aside: 4300, high: 3000, wide: 120, after: 4.4 },
];
const FLARE = 7; // how much wider they are as they fire
const RISE = 0.7, FLASH = 1.6; // seconds a column takes to reach its ends, and the flare round it to die down

const lightsMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uLit: { value: 0 }, uTime: { value: 0 }, uGlow: { value: GLOW }, uHeart: { value: HEART } },
  vertexShader: `attribute float round; varying float vRing;
    void main() { vRing = round; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uLit, uTime; uniform vec3 uGlow, uHeart; varying float vRing;
    void main() {
      float on = clamp(uLit - vRing + 1.0, 0.0, 1.0);
      float fresh = on * (1.0 - clamp(uLit - vRing, 0.0, 1.0)) * step(0.001, on); // the ring being lit burns whiter, and stirs
      vec3 c = mix(vec3(0.045, 0.04, 0.035), mix(uGlow * 2.1, uHeart * (2.7 + 0.5 * sin(uTime * 19.0)), fresh), on);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  toneMapped: false,
});

/** The COLUMNS, one instance each: a strip that turns to the camera about its own upright. */
function columnsMesh() {
  const strip = new THREE.PlaneGeometry(2, 2, 1, 24), g = new THREE.InstancedBufferGeometry();
  g.index = strip.index;
  g.setAttribute('position', strip.attributes.position);
  g.instanceCount = COLUMNS.length;
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(COLUMNS.flatMap((c) => [c.high, c.wide, c.after])), 3));
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(COLUMNS.flatMap((c) => [c.aside, 0, -c.ahead])), 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { uFired: { value: 0 }, uTime: { value: 0 }, uGlow: { value: GLOW }, uHeart: { value: HEART } },
    vertexShader: `attribute vec3 aSize, aAt; uniform float uFired; varying vec2 vAt; varying float vSince;
      void main() {
        vSince = uFired - aSize.z;
        float up = 1.0 - pow(1.0 - clamp(vSince / ${RISE.toFixed(2)}, 0.0, 1.0), 3.0), flare = exp(-max(0.0, vSince) * 3.0 / ${FLASH.toFixed(2)});
        vAt = position.xy;
        vec3 foot = (modelMatrix * vec4(aAt, 1.0)).xyz, to = cameraPosition - foot;
        vec2 side = normalize(vec2(to.z, -to.x) + 1e-5);
        float wide = aSize.y * (1.0 + ${FLARE.toFixed(1)} * flare) * position.x;
        gl_Position = vSince < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(foot + vec3(side.x * wide, position.y * aSize.x * up, side.y * wide), 1.0);
      }`,
    fragmentShader: `uniform float uTime; uniform vec3 uGlow, uHeart; varying vec2 vAt; varying float vSince;
      void main() {
        float flare = exp(-max(0.0, vSince) * 3.0 / ${FLASH.toFixed(2)}), x = abs(vAt.x) * (1.0 + ${FLARE.toFixed(1)} * flare), ends = 1.0 - smoothstep(0.55, 1.0, abs(vAt.y));
        float heart = 1.0 - smoothstep(0.03, 0.09, x), body = exp(-x * x * 26.0), haze = exp(-abs(vAt.x) * 3.2) - 0.04;
          vec3 c = uHeart * heart * 1.25 + uGlow * (body * (0.42 + 0.03 * sin(uTime * 2.3)) + max(0.0, haze) * (0.06 + 0.5 * flare));
        gl_FragColor = vec4(c * ends, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false; // its ends are nowhere near its middle
  mesh.visible = false;
  return mesh;
}

let shapes = null;
/** The tower's and its lights' shapes, `{ tower, lights }`, made in steps with the first view of its sector and kept for the next try at it. */
export function* beaconShapes() {
  if (shapes) return shapes;
  const kit = createKit(), lamps = createKit();
  drawBeacon(kit);
  yield;
  const tower = kit.finish();
  yield;
  drawBeaconLights(lamps);
  const lights = lamps.finish();
  return (shapes = { tower: { geometry: tower, flames: null, parts: kit.parts }, lights });
}
/** The same, at once. */
export function beaconShapesNow() {
  const making = beaconShapes();
  let step = making.next();
  while (!step.done) step = making.next();
  return step.value;
}

/** The last beacon of the road stands dark in the open, with no tender's lamps by it: its edges pale and its plates lifted `fill` times, so it is seen as you arrive. */
const AFAR = { rim: 0x9cc4e6, fill: 3 };

/** The beacon, dead until `set` says else, seen from `afar` or not. Its `object` is stood where the tower's middle is, its berth to +z: `stand(foot, dir)`, `dir` the way the road runs on. */
function createBeaconModel(afar) {
  beaconShapesNow();
  const object = new THREE.Group(), wounds = Array.from({ length: WOUNDS }, () => new THREE.Vector3());
  const tower = assembleKitShip(shapes.tower, { palette: { ...tenderPalette(), rim: afar ? AFAR.rim : null }, radius: 1, flame: 0, wounds });
  tower.pose(restState(), 0, 0);
  if (afar) tower.hull.material.userData.u.uFill.value *= AFAR.fill;
  const lights = new THREE.Mesh(shapes.lights, lightsMaterial()), columns = columnsMesh();
  object.name = 'first beacon';
  object.add(tower.object, lights, columns);
  return {
    object,
    stand(foot, dir) {
      object.position.copy(foot);
      object.rotation.y = Math.atan2(-dir.x, -dir.z);
    },
    /** `lit`: how far up the tower its lights stand, 0 to 1; `fired`: the seconds since it fired, or null. */
    set(lit, fired, time) {
      const u = lights.material.uniforms, c = columns.material.uniforms;
      u.uLit.value = fired === null ? lit * BEACON_RINGS : BEACON_RINGS + 1;
      u.uTime.value = c.uTime.value = time;
      columns.visible = fired !== null;
      c.uFired.value = fired ?? 0;
    },
    /** Off the scene for good: its shapes are kept. */
    dispose() {
      object.removeFromParent();
      columns.geometry.dispose();
      for (const mesh of [tower.hull, lights, columns]) mesh.material.dispose();
    },
  };
}

const BRIGHT = 0.7, BRIGHT_TIME = 1.4; // as it fires the whole picture is this much brighter, gone this long after

/** The first beacon's sector, or the last watch's (sim/lastwatch.js): its beacon in `root`, and its `gate` standing dead beside it until it opens. */
export function createFirstBeacon(sim, root, gate) {
  const m = sim.mission, beacon = createBeaconModel(m.kind === 'lastwatch');
  beacon.stand(m.place.foot, m.route.dir);
  gate.stand(m.place.gate);
  root.add(beacon.object);
  let unseen = false; // drawn once with its columns asked for and nowhere, before it is seen (see ready)
  let from = null; // when it fired, by the view's clock: the sim's stops as the gate opens, and the others answer after
  return {
    /** The sector is being made ready behind another's picture (see warmup.js): the next drawing is that one's. */
    ready() { unseen = true; },
    dispose: beacon.dispose,
    /** Drawn at `time`; returns how bright the whole picture is for it, 1 but for the moment it fires. */
    update(time) {
      if (m.fired !== null) from ??= time - m.fired;
      const since = from === null ? null : time - from;
      beacon.set(litShare(m), since ?? (unseen ? -1 : null), time);
      unseen = false;
      return since === null || since > BRIGHT_TIME ? 1 : 1 + BRIGHT * (1 - since / BRIGHT_TIME) ** 2;
    },
  };
}
