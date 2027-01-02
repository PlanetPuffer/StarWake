// What each weapon of a battle on the ground looks like as it fires, flies and lands (the ground war design, §10): one row a weapon, told apart from 150 up with
// the sound off. A row is found by the `arm` of its shot (sim/warexchange.js ARMS and `rakes`, sim/groundwar.js): a new weapon that fires bolts needs a row here and its name there.
import * as THREE from 'three';

/** Each navy's light. */
export const NAVY = Object.freeze({ compact: new THREE.Color(0x3d9bff), hegemony: new THREE.Color(0xff7a1c) });
/**
 * `round`: how wide, high and long it flies, `bright` how bright; `flash`: how large the light at the muzzle, and how long (s); `kick`: puffs of dust blown up before it; `earth`: how large it throws up the ground where it lands, against a shell of the
 * drawn war (wararound.js); `soot`: the puffs of smoke that leave the muzzle with it.
 * `tracer` is what goes at whoever flies: it can hit you, and is the brightest and largest of them.
 */
export const SHOTS = Object.freeze({
  cannon: { round: [1.6, 1.6, 7.5], bright: 3.4, flash: [7.5, 0.08], kick: 7, earth: 0.42, soot: 3 },
  light: { round: [0.75, 0.75, 6], bright: 1.7, flash: [2, 0.05], kick: 0, earth: 0, soot: 0 },
  rattle: { round: [1.1, 1.1, 2.8], bright: 2.2, flash: [3.2, 0.05], kick: 0, earth: 0, soot: 0 },
  tracer: { round: [1.7, 1.7, 13], bright: 3.4, flash: [3.2, 0.05], kick: 0, earth: 0, soot: 0 },
});
/** A siege gun's shell: the one great shot. `glow`: the light it is, `ember` what it leaves behind it, every `apart`, for `burns` (s); `earth` as above, `ring` how much further than its blast its ring runs. */
export const GREAT = Object.freeze({ glow: 13, ember: 2.6, apart: 5, burns: 1, earth: 2.1, ring: 1.6 });
/**
 * A rocket rack's salvo: twelve small quick rockets, one after another, and small bursts walking over the ground. `puff`: the smoke each leaves, and the flame in it, every `apart`; `flash`: how large the
 * light where one comes down, and how long (s), `soot`: the puffs of smoke it leaves; `earth` as above, by one in `every`: there is room for
 * so many fans of it at once (warline.js SHELLS), and a great shell's is not to be cut short.
 */
export const RIPPLE = Object.freeze({ puff: [0.6, 0.7], apart: 3.6, flash: [12, 0.2], soot: 4, earth: 0.42, every: 3 });
const HOT = new THREE.Color(2.3, 2, 1.6);

/** The flash and smoke of one shot, by its event `ev` (`arm`, `side`, `pos`, `dir`, and how large it is `drawn`), through `effects`. */
export function flashes(effects, { arm, side, pos, dir, drawn }) {
  const { flash: [wide, lasts], soot } = SHOTS[arm], size = wide * drawn;
  effects.flame(pos, HOT, size, lasts);
  if (!soot) return;
  effects.flame(pos, NAVY[side], size * 1.5, lasts * 1.6);
  for (let k = 0; k < soot; k++) effects.soot(_at.copy(pos).addScaledVector(dir, 2.5 * k * drawn), 2.4 * drawn, 0.9);
}
/** A rack's rocket comes down at `pos`: small, and gone at once, for the next is right behind it. */
export function rippleLands(effects, pos) {
  effects.flame(pos, HOT, ...RIPPLE.flash);
  effects.sparks(pos, false);
  for (let k = 0; k < RIPPLE.soot; k++) effects.soot(pos, 3.2, 1.2);
}
const _at = new THREE.Vector3();
