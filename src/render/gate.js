// The warp gate: a ring of cyan light with a faint shimmering disc inside, in the inner edge of an armoured ring with six
// coils (gen/shipkit/gatering.js), hidden until the sector's last wave is cleared. The ring lies in its local XY plane, so its
// local +Z is the gate's normal. A fleet battle lost opens a warp hole in its place: the light alone, in violet, no built ring
// round it, its disc deeper and throbbing faster. With the story's first chapter done (sim/litgate.js) a warm light runs once
// round the ring as it opens, and leaves each coil's lamp it passes warm.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COILS, LAMP_AT, PAINTS, RING, drawGateRing } from '../gen/shipkit/gatering.js';
import { createKit } from '../gen/shipkit/kit.js';
import { assembleKitShip } from './kitship.js';

const COLOR = new THREE.Color(0x6ff3ff);
const HOLE_COLOR = new THREE.Color(0xb46cff);
const DEAD = new THREE.Color(0x3d454d);
const TUBE = 0.6;                          // how thick its light is close by, clear of its armour…
const FAR = [110, 340], FAR_TUBE = 2.85, HOLE_TUBE = 2.7;    // …and by how much thicker from so far off to so far: a gate is found by its light; a warp hole's, with no armour to be clear of, is as thick from everywhere
const LAMP = [1.5, 2.5, 1.5];               // a coil's lamp
const TURNS = 0.1;                          // radians a second the built ring turns
const Z = new THREE.Vector3(0, 0, 1);
const WARM = new THREE.Color(1, 0.36, 0.05); // the first beacon's light, deep enough to tell from the ring's own
const ROUND = 2.2;                          // seconds it takes to go round
const TAU = Math.PI * 2, AFTER = 1.3;       // the turns its tail is wholly gone after

/** The ring's material: its colour, with the warm light `uRound` turns round it from the top (under 0 there is none, and past 1 only its tail is left), and at least `uThick` times as thick as drawn. */
function ringMaterial(uRound, uThick) {
  const material = new THREE.MeshBasicMaterial({ color: COLOR.clone().multiplyScalar(2.5), toneMapped: false, fog: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uRound, uThick, uWarm: { value: WARM } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uThick; varying vec2 vOn;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vOn = position.xy;
      float grown = mix(uThick, ${FAR_TUBE.toFixed(2)}, smoothstep(${FAR[0].toFixed(1)}, ${FAR[1].toFixed(1)}, length((modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz)));
      vec3 line = vec3(normalize(position.xy) * ${RING.toFixed(1)}, 0.0);
      transformed = line + (position - line) * grown;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRound; uniform vec3 uWarm; varying vec2 vOn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (uRound >= 0.0) {
        float past = uRound - fract(atan(vOn.x, vOn.y) / 6.2831853); // clockwise from the top: the turns since it went by
        diffuseColor.rgb = mix(diffuseColor.rgb, uWarm * 1.9, smoothstep(-0.02, 0.0, past) * (1.0 - smoothstep(0.04, ${(AFTER - 1).toFixed(2)}, past)));
      }`);
  };
  return material;
}

const PALETTE = { ...PAINTS, finish: 'worn', glare: 0.3, fill: 0.42 }; // lit a little of itself: its light falls on it, and it reads on a dark sky

let built = null; // the built ring's geometry, made once for the page: a view that lets it go frees only what the GPU holds of it
/** The built ring made ready, a slice at a time: a sixth of it drawn and finished, and laid round six times, which is six times as quick. */
export function* gateShapes() {
  if (built) return;
  const kit = createKit();
  drawGateRing(kit, 1);
  yield;
  const sixth = yield* kit.finishSteps();
  yield;
  built ??= mergeGeometries(Array.from({ length: COILS }, (_, i) => sixth.clone().rotateZ((i / COILS) * TAU)));
}
function ringGeometry() {
  for (const _ of gateShapes());
  return built;
}

export function createGate() {
  const object = new THREE.Group();
  const round = { value: -1 }, thick = { value: 1 }, ring = new THREE.Mesh(new THREE.TorusGeometry(RING, TUBE, 16, 96), ringMaterial(round, thick));
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(RING - TUBE, 64),
    new THREE.MeshBasicMaterial({
      color: COLOR.clone().multiplyScalar(0.6), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false, // fog tints additive glows into haze
    }),
  );
  const frame = assembleKitShip({ geometry: ringGeometry(), flames: null, parts: [] }, { palette: PALETTE, radius: LAMP_AT, flame: 0 }).object;
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(...LAMP), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), COILS), color = new THREE.Color(), stood = new THREE.Matrix4();
  for (let i = 0; i < COILS; i++) lamps.setMatrixAt(i, stood.makeRotationZ((i / COILS) * TAU - Math.PI / 2).setPosition(Math.cos((i / COILS) * TAU) * LAMP_AT, Math.sin((i / COILS) * TAU) * LAMP_AT, 0));
  frame.add(lamps);
  object.add(ring, disc, frame);
  object.visible = false;

  let hole = false, from = null; // when the light set off round it, or null with none
  let unseen = null; // drawn once too small to see, before it is ever shown (see ready): whether that drawing is still to come, or null
  const lit = (i, of, bright) => { lamps.setColorAt(i, color.copy(of).multiplyScalar(bright)); lamps.instanceColor.needsUpdate = true; };
  const light = (of, bright) => { for (let i = 0; i < COILS; i++) lit(i, of, bright); };
  light(COLOR, 1.4); // their colours are there from the start, so the first gate changes no shader
  /** The coils the light has gone by, their lamps warm from now on. */
  function warm() {
    for (let i = 0; i < COILS; i++) {
      const a = Math.PI / 2 - (i / COILS) * TAU - frame.rotation.z, at = a / TAU - Math.floor(a / TAU); // clockwise from the top, as the ring's
      if (at < round.value) lit(i, WARM, 1.7);
    }
  }
  /** Set where `gate` is, and as big. */
  function place(gate) {
    object.position.copy(gate.pos);
    object.quaternion.setFromUnitVectors(Z, gate.normal);
    object.scale.setScalar((gate.radius ?? RING) / RING);
    object.visible = true;
    unseen = null;
  }
  return {
    object, lamps,
    /** Its sector is being made ready behind another's picture (see warmup.js): the next drawing is that one's, so that it opens without a frame lost. */
    ready() {
      if (object.visible) return; // one that stands dead is drawn as it is
      unseen = object.visible = true;
      object.scale.setScalar(1e-6);
    },
    /** A gate that stands dead at `gate` ({ pos, normal }): its light and lamps dark, nothing in it. */
    stand(gate) {
      ring.material.color.copy(DEAD);
      light(DEAD, 1);
      disc.visible = false;
      frame.visible = true;
      place(gate);
    },
    /** How many turns round it its light is, to AFTER; under 0 with none. */
    get round() { return round.value; },
    /** Open the gate at `time`: `gate` is the sim's `{ pos, normal, radius, hole, lit }`. */
    show(gate, time = 0) {
      from = gate.lit ? time : null;
      round.value = gate.lit ? 0 : -1;
      hole = gate.hole === true;
      const color = hole ? HOLE_COLOR : COLOR;
      ring.material.color.copy(color).multiplyScalar(2.5);
      disc.material.color.copy(color).multiplyScalar(hole ? 0.9 : 0.6);
      light(COLOR, 1.4);
      frame.visible = !hole;
      thick.value = hole ? HOLE_TUBE : 1;
      disc.visible = true;
      place(gate);
    },
    update(time) {
      if (unseen !== null) {
        object.visible = unseen;
        unseen = unseen ? false : null;
        return;
      }
      if (!object.visible || !disc.visible) return;
      frame.rotation.z = time * TURNS;
      disc.material.opacity = hole ? 0.3 + 0.12 * Math.sin(time * 5) : 0.12 + 0.06 * Math.sin(time * 2.2);
      if (from === null || round.value === AFTER) return;
      round.value = Math.min(AFTER, (time - from) / ROUND);
      warm();
    },
    /** What its lamps hold beside their shape and paint, which go with the view's. */
    dispose() { lamps.dispose(); },
  };
}
