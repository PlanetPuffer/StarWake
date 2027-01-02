// A thrown decoy: a beacon (gen/shipkit/smallcraft.js) that folds its four vanes out as it leaves you and turns slowly, its lamp
// strobing twice a second in the ally colour, bright enough to be what the eye goes to. It fades out over its last DECOY_FADE
// seconds. A Shed's husk (the creature expansion, PR 4c) is a decoy too, drawn in the beacon's place as your old skin: a hollow
// shell of the Bloom's flesh, a lattice of violet over a faint green glow, tumbling slowly as it drifts, fading out the same way.
import * as THREE from 'three';
import { ALLY_COLOR } from '../gen/palettes.js';
import { createKit } from '../gen/shipkit/kit.js';
import { SMALL_UNIT, drawBeacon } from '../gen/shipkit/smallcraft.js';
import { assembleKitShip } from './kitship.js';
import { glowTexture } from './textures.js';

export const DECOY_FADE = 0.5; // seconds: the beacon fades out over its last this many
const STROBE_HZ = 2;           // flashes a second
const UNFOLD = 0.6;            // seconds its vanes take to fold out
const LAMP = [0, 0, -0.4];     // where its lamp is
const HALO = 5.4, CORE = 2.2;  // how wide the light round its lamp is, and the white heart of it
/** Its colours: your ship's pale grey and blue, its lamps a lighter blue. */
const PAINT = Object.freeze({ finish: 'clean', glare: 0.45, fill: 0.3, rim: ALLY_COLOR, body: 0xa2adba, accent: 0x2f6fc4, patch: 0xc9d2dc, dark: 0x3c4654, glow: 0x7db4ff });
const WHITE = new THREE.Color(0xffffff);
const HUSK_SIZE = 3.2;         // the husk, about your ship's size
const HUSK_SKIN = 0x8a6a9c;    // its lattice: the Bloom's mauve, lightened to read against space
const HUSK_GLOW = 0x3f7a64;    // and the glow inside it: its teal green

/** The beacon's opacity with `left` seconds to run: whole, then fading out over the last DECOY_FADE. */
export const decoyAlpha = (left) => Math.max(0, Math.min(1, left / DECOY_FADE));

/** Its lamp's brightness at `time`: a sharp flash STROBE_HZ times a second over a steady 0.35 glow. */
export function decoyStrobe(time) {
  const phase = (time * STROBE_HZ) % 1;
  return 0.35 + 0.65 * Math.exp(-phase * 9);
}

/** How far its vanes are out (0 to 1) `age` seconds after it was thrown. */
export const decoyOpen = (age) => THREE.MathUtils.smoothstep(age, 0, UNFOLD);

/** The beacon (or a husk), hidden while no decoy is out. */
export function createDecoy() {
  const object = new THREE.Group();
  object.name = 'decoy';
  object.visible = false;
  const color = new THREE.Color(ALLY_COLOR);
  const unfogged = { transparent: true, toneMapped: false, fog: false }; // fog would tint additive light into haze
  const k = createKit();
  drawBeacon(k);
  const ship = assembleKitShip({ geometry: k.finish(), flames: null, parts: k.parts }, { palette: PAINT, radius: 1 }), hull = ship.hull.material;
  hull.transparent = true;
  ship.object.scale.setScalar(SMALL_UNIT);
  const light = (wide) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ ...unfogged, map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(wide);
    s.position.fromArray(LAMP);
    return s;
  };
  const halo = light(HALO), core = light(CORE), beacon = new THREE.Group();
  beacon.name = 'beacon';
  beacon.add(ship.object, halo, core);
  const husk = new THREE.Group();
  husk.name = 'husk';
  const skin = new THREE.Mesh(new THREE.IcosahedronGeometry(HUSK_SIZE, 1), new THREE.MeshBasicMaterial({ ...unfogged, color: HUSK_SKIN, wireframe: true }));
  const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(HUSK_SIZE * 0.85, 1), new THREE.MeshBasicMaterial({
    ...unfogged, color: HUSK_GLOW, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  husk.add(skin, glow);
  object.add(beacon, husk);
  const state = { act: 0 }; // how far its vanes are out
  let drawn = null, thrown = 0; // the decoy it draws, and when that was first seen

  return {
    object,
    /** `decoy` is `sim.decoy` (null while none is out): a husk (`decoy.husk`) or the beacon. */
    sync(decoy, time) {
      object.visible = decoy !== null;
      if (!decoy) return;
      if (decoy !== drawn) { drawn = decoy; thrown = time; }
      const a = decoyAlpha(decoy.left);
      object.position.copy(decoy.flight.position);
      beacon.visible = !decoy.husk;
      husk.visible = decoy.husk === true;
      if (decoy.husk) {
        husk.rotation.set(time * 0.3, time * 0.5, time * 0.2);
        skin.material.opacity = 0.8 * a;
        glow.material.opacity = 0.25 * a;
        return;
      }
      const flash = decoyStrobe(time);
      state.act = decoyOpen(time - thrown);
      ship.pose(state, 0, 0);
      beacon.rotation.set(0.5 + 0.4 * Math.sin(time * 0.9), time * 0.7, time * 1.3);
      hull.opacity = a;
      hull.userData.u.uLamp.value = 1 + 3 * flash;
      halo.material.color.copy(color).multiplyScalar(1.6 * flash);
      core.material.color.copy(color).lerp(WHITE, 0.5).multiplyScalar(2.5 * flash);
      halo.material.opacity = core.material.opacity = a;
    },
  };
}
