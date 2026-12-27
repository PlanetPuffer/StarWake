// The warp gate: a bright cyan ring with a faint shimmering disc inside, hidden until the sector's last wave is
// cleared. The ring lies in its local XY plane, so its local +Z is the gate's normal. A fleet battle lost opens a warp
// hole in its place: the same ring in violet, without its struts, its disc deeper and throbbing faster. With the
// story's first chapter done (sim/litgate.js) a warm light runs once round the ring as it opens, and leaves each strut it passes warm.
import * as THREE from 'three';

const COLOR = new THREE.Color(0x6ff3ff);
const HOLE_COLOR = new THREE.Color(0xb46cff);
const DEAD = new THREE.Color(0x3d454d);
const RING = 30;       // the drawn ring at scale 1; show() scales it to the gate's radius
const TUBE = 1.6;
const SPOKES = 6;      // short struts around the ring, so its turning reads from any angle
const Z = new THREE.Vector3(0, 0, 1);
const WARM = new THREE.Color(1, 0.36, 0.05); // the first beacon's light, deep enough to tell from the ring's own
const ROUND = 2.2;                          // seconds it takes to go round
const TAU = Math.PI * 2, AFTER = 1.3;       // the turns its tail is wholly gone after

/** The ring's material: its colour, with the warm light `uRound` turns round it from the top (under 0 there is none, and past 1 only its tail is left). */
function ringMaterial(uRound) {
  const material = new THREE.MeshBasicMaterial({ color: COLOR.clone().multiplyScalar(2.5), toneMapped: false, fog: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uRound, uWarm: { value: WARM } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = position.xy;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRound; uniform vec3 uWarm; varying vec2 vOn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (uRound >= 0.0) {
        float past = uRound - fract(atan(vOn.x, vOn.y) / 6.2831853); // clockwise from the top: the turns since it went by
        diffuseColor.rgb = mix(diffuseColor.rgb, uWarm * 1.9, smoothstep(-0.02, 0.0, past) * (1.0 - smoothstep(0.04, ${(AFTER - 1).toFixed(2)}, past)));
      }`);
  };
  return material;
}

export function createGate() {
  const object = new THREE.Group();
  const round = { value: -1 }, ring = new THREE.Mesh(new THREE.TorusGeometry(RING, TUBE, 16, 96), ringMaterial(round));
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(RING - TUBE, 64),
    new THREE.MeshBasicMaterial({
      color: COLOR.clone().multiplyScalar(0.6), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false, // fog tints additive glows into haze
    }),
  );
  const spokes = new THREE.Group();
  const spoke = new THREE.BoxGeometry(TUBE * 1.4, 6, TUBE * 2.2);
  for (let i = 0; i < SPOKES; i++) {
    const a = (i / SPOKES) * Math.PI * 2;
    const m = new THREE.Mesh(spoke, new THREE.MeshBasicMaterial({ color: COLOR.clone().multiplyScalar(1.4), toneMapped: false, fog: false }));
    m.position.set(Math.cos(a) * (RING + TUBE), Math.sin(a) * (RING + TUBE), 0);
    m.rotation.z = a - Math.PI / 2;
    spokes.add(m);
  }
  object.add(ring, disc, spokes);
  object.visible = false;

  let hole = false, from = null; // when the light set off round it, or null with none
  let unseen = null; // drawn once too small to see, before it is ever shown (see ready): whether that drawing is still to come, or null
  ring.frustumCulled = false;    // or that drawing would leave it out
  const paintSpokes = (color, bright) => { for (const m of spokes.children) m.material.color.copy(color).multiplyScalar(bright); };
  /** The struts the light has gone by, warm from now on. */
  function warmSpokes() {
    for (let i = 0; i < SPOKES; i++) {
      const m = spokes.children[i], a = Math.PI / 2 - (i / SPOKES) * TAU - spokes.rotation.z, at = a / TAU - Math.floor(a / TAU); // clockwise from the top, as the ring's
      if (at < round.value) m.material.color.copy(WARM).multiplyScalar(1.7);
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
    object,
    /** Its sector is being made ready behind another's picture (see warmup.js): the next drawing is that one's, so that it opens without a frame lost. */
    ready() {
      if (object.visible) return; // one that stands dead is drawn as it is
      unseen = object.visible = true;
      object.scale.setScalar(1e-6);
    },
    /** A gate that stands dead at `gate` ({ pos, normal }): its ring and struts dark, nothing in it. */
    stand(gate) {
      ring.material.color.copy(DEAD);
      paintSpokes(DEAD, 1);
      disc.visible = false;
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
      paintSpokes(COLOR, 1.4);
      spokes.visible = !hole;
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
      spokes.rotation.z = time * 0.4;
      disc.material.opacity = hole ? 0.3 + 0.12 * Math.sin(time * 5) : 0.12 + 0.06 * Math.sin(time * 2.2);
      if (from === null || round.value === AFTER) return;
      round.value = Math.min(AFTER, (time - from) / ROUND);
      warmSpokes();
    },
  };
}
