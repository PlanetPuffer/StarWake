// The gate beacon in the sky of a sector (the story design, "The great moment, in 1" and Part 4): the tower, its lights,
// which climb it ring by ring, and the columns of light. The first one's, in its own sector: its own from edge to edge,
// and those of the beacons far down the road that answer it. And the one beside every warp gate, dead until the first is
// lit, then lighting as the gate opens, its one column short and soon low. Three draws each: the tower's, its lights'
// and its columns'. It is only looked at; what the sim knows of it is sim/beacon.js's mission, and `lit`.
import * as THREE from 'three';
import { BEACON_RINGS, BEACON_TALL } from '../gen/beaconplan.js';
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
 * The first beacon's columns: its own, then the two that answer from down the road. `ahead` and `aside` is where each
 * stands, from the tower along the road and to its right; `high` half its length; `wide` the light round it; `after` the
 * seconds from the beacon's firing to its own. `flare` is how much wider they are as they fire, `burn` how bright after it, `lights` how bright the tower's own are.
 */
const FIRST = {
  flare: 7, burn: 1, lights: 1, columns: [
    { ahead: 0, aside: 0, high: 4200, wide: 46, after: 0 },
    { ahead: 7200, aside: -2400, high: 3400, wide: 125, after: 2.6 },
    { ahead: 8800, aside: 4300, high: 3000, wide: 120, after: 4.4 },
  ],
};
/** The column of the beacon beside any other gate: a sixth as long, thin, and soon a low light the stars show through. */
const ROAD = { flare: 2.5, burn: 0.35, lights: 0.45, columns: [{ ahead: 0, aside: 0, high: 700, wide: 22, after: 0 }] };
const RISE = 0.7, FLASH = 1.6; // seconds a column takes to reach its ends, and the flare round it to die down

const lightsMaterial = (bright) => new THREE.ShaderMaterial({
  uniforms: { uBright: { value: bright }, uLit: { value: 0 }, uTime: { value: 0 }, uGlow: { value: GLOW }, uHeart: { value: HEART } },
  vertexShader: `attribute float round; varying float vRing;
    void main() { vRing = round; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform float uLit, uTime, uBright; uniform vec3 uGlow, uHeart; varying float vRing;
    void main() {
      float on = clamp(uLit - vRing + 1.0, 0.0, 1.0);
      float fresh = on * (1.0 - clamp(uLit - vRing, 0.0, 1.0)) * step(0.001, on); // the ring being lit burns whiter, and stirs
      vec3 c = mix(vec3(0.045, 0.04, 0.035), uBright * mix(uGlow * 2.1, uHeart * (2.7 + 0.5 * sin(uTime * 19.0)), fresh), on);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  toneMapped: false,
});

/** The `columns` (FIRST, ROAD), one instance each: a strip that turns to the camera about its own upright. */
function columnsMesh({ columns, flare, burn }) {
  const strip = new THREE.PlaneGeometry(2, 2, 1, 24), g = new THREE.InstancedBufferGeometry();
  g.index = strip.index;
  g.setAttribute('position', strip.attributes.position);
  g.instanceCount = columns.length;
  g.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(columns.flatMap((c) => [c.high, c.wide, c.after])), 3));
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(columns.flatMap((c) => [c.aside, 0, -c.ahead])), 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { uFired: { value: 0 }, uFlare: { value: flare }, uBurn: { value: burn }, uTime: { value: 0 }, uGlow: { value: GLOW }, uHeart: { value: HEART } },
    vertexShader: `attribute vec3 aSize, aAt; uniform float uFired, uFlare; varying vec2 vAt; varying float vSince;
      void main() {
        vSince = uFired - aSize.z;
        float up = 1.0 - pow(1.0 - clamp(vSince / ${RISE.toFixed(2)}, 0.0, 1.0), 3.0), flare = exp(-max(0.0, vSince) * 3.0 / ${FLASH.toFixed(2)});
        vAt = position.xy;
        vec3 foot = (modelMatrix * vec4(aAt, 1.0)).xyz, to = cameraPosition - foot;
        vec2 side = normalize(vec2(to.z, -to.x) + 1e-5);
        float wide = aSize.y * (1.0 + uFlare * flare) * position.x;
        gl_Position = vSince < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(foot + vec3(side.x * wide, position.y * aSize.x * up, side.y * wide), 1.0);
      }`,
    fragmentShader: `uniform float uTime, uFlare, uBurn; uniform vec3 uGlow, uHeart; varying vec2 vAt; varying float vSince;
      void main() {
        float flare = exp(-max(0.0, vSince) * 3.0 / ${FLASH.toFixed(2)}), x = abs(vAt.x) * (1.0 + uFlare * flare), ends = 1.0 - smoothstep(0.55, 1.0, abs(vAt.y));
        float heart = 1.0 - smoothstep(0.03, 0.09, x), body = exp(-x * x * 26.0), haze = exp(-abs(vAt.x) * 3.2) - 0.04;
          vec3 c = uHeart * heart * 1.25 + uGlow * (body * (0.42 + 0.03 * sin(uTime * 2.3)) + max(0.0, haze) * (0.06 + 0.5 * flare));
        gl_FragColor = vec4(c * ends * mix(uBurn, 1.0, flare), 1.0);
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
/**
 * The tower's and its lights' shapes, the same for every beacon and kept from sector to sector: made once in steps, with
 * the page's first view, which is your base behind the title.
 */
export function* beaconShapes() {
  if (shapes) return;
  const kit = createKit(), lamps = createKit();
  drawBeacon(kit);
  yield;
  const tower = kit.finish();
  yield;
  drawBeaconLights(lamps);
  const lights = lamps.finish();
  shapes = { tower: { geometry: tower, flames: null, parts: kit.parts }, lights };
}

/** A gate beacon with `look`'s columns (FIRST, ROAD), dead until `set` says else. Its `object` is stood where the tower's middle is, its berth to +z: `stand(foot, dir)`, `dir` the way the road runs on. */
export function createGateBeacon(look = FIRST) {
  for (const _ of beaconShapes());
  const object = new THREE.Group(), wounds = Array.from({ length: WOUNDS }, () => new THREE.Vector3());
  const tower = assembleKitShip(shapes.tower, { palette: { ...tenderPalette(), rim: null }, radius: 1, flame: 0, wounds });
  tower.pose(restState(), 0, 0);
  const lights = new THREE.Mesh(shapes.lights, lightsMaterial(look.lights)), columns = columnsMesh(look);
  object.name = 'gate beacon';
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
    /** Off the scene for good: its shapes are kept for the next, wherever that is being made ready. */
    dispose() {
      object.removeFromParent();
      columns.geometry.dispose();
      for (const mesh of [tower.hull, lights, columns]) mesh.material.dispose();
    },
  };
}

const BRIGHT = 0.7, BRIGHT_TIME = 1.4; // as it fires the whole picture is this much brighter, gone this long after

/** The first beacon's sector: its beacon in `root`, and its `gate` standing dead beside it until it opens. */
export function createFirstBeacon(sim, root, gate) {
  const m = sim.mission, beacon = createGateBeacon();
  beacon.stand(m.place.foot, m.route.dir);
  gate.stand(m.place.gate);
  root.add(beacon.object);
  let unseen = false; // drawn once with its columns asked for and nowhere, before it is seen (see ready)
  let from = null; // when it fired, by the view's clock: the sim's stops as the gate opens, and the others answer after
  return {
    /** The sector is being made ready behind another's picture (see warmup.js): the next drawing is that one's. */
    ready() { unseen = true; },
    /** Its gate opens: it stood beside it all along. */
    open() {},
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

/** The tower's middle is this far to one side of its gate's: the whole of it then stands in the room any gate is found with (world.js gateRoom). */
export const BESIDE = 62;
const CLIMB = 0.7; // seconds its lights take up the tower as the gate opens, before it fires
const _across = new THREE.Vector3(), _spot = new THREE.Vector3();

/** Where the beacon of `gate` stands in `sim`'s sector, into `out`: to its left as you come at it, or its right where that is clearer of rocks and of the ground. */
export function besideGate(gate, sim, out = new THREE.Vector3()) {
  _across.set(-gate.normal.z, 0, gate.normal.x); // your left, the gate facing you
  if (_across.lengthSq() < 1e-6) _across.set(1, 0, 0);
  _across.setLength(BESIDE);
  let best = -Infinity;
  for (const hand of [1, -1]) {
    _spot.copy(gate.pos).addScaledVector(_across, hand);
    let room = sim.terrain ? Math.min(BESIDE, _spot.y - sim.terrain.surfaceAt(_spot.x, _spot.z) - BEACON_TALL / 2) : BESIDE;
    for (const some of [sim.asteroids, sim.hulks]) for (const a of some) if (a.alive !== false) room = Math.min(room, a.pos.distanceTo(_spot) - a.radius);
    if (room > best) {
      best = room;
      out.copy(_spot);
    }
  }
  return out;
}

/**
 * The beacon beside a sector's warp gate, in `root`: it comes with the gate, dead, or with `sim.lit` lighting from the foot
 * up and firing. All of it is made with the view and drawn once, dark, as the sector is made ready (`ready`, see warmup.js), so
 * the gate opens without a frame lost. None beside a warp hole or a jump trap's tear: those are not the road's.
 */
export function createRoadBeacon(sim, root) {
  const beacon = createGateBeacon(ROAD), { object } = beacon, on = new THREE.Vector3();
  root.add(object);
  let from = null, unseen = false;
  object.visible = false;
  return {
    /** The sector is being made ready behind another's picture: the next drawing is that one's. */
    ready() { unseen = true; },
    /** `ev`, the sim's `gateOpen`, at `time`. */
    open({ hole, snare }, time) {
      if (hole || snare) return;
      beacon.stand(besideGate(sim.gate, sim), on.copy(sim.gate.normal).negate());
      from = time;
    },
    /** Drawn at `time`; the picture is no brighter for it. */
    update(time) {
      object.visible = from !== null || unseen;
      if (from === null) {
        if (unseen) beacon.set(0, sim.lit ? -1 : null, time); // its column before it fires: asked for, and nowhere
        unseen = false;
      } else {
        const since = time - from;
        beacon.set(sim.lit ? Math.min(1, since / CLIMB) : 0, sim.lit && since >= CLIMB ? since - CLIMB : null, time);
      }
      return 1;
    },
    dispose: beacon.dispose,
  };
}
