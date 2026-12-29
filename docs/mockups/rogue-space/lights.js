// The lights: the shore's sunrise and its night, the space's sky. All colours in linear light.
// `sun`: [where it stands, its colour, how strong]; `air`: the far off's own colour, `sunAir` the same toward the sun; `ships`: what the sky and the ground give your ship; `cloud`: air.js cloudAt.
// `gain`: all of a light is turned down by it and the picture brought up again as much, so that only a lamp, and no wall in the sun, is bright enough to glow (highframe.js BLOOM_THRESHOLD).
import * as THREE from 'three';
import { U, paintSky } from './air.js';

export const LIGHTS = {
  /** The Breaking Shore, just after sunrise: the sun low over the sea, gold on the hulls; rose round it, clear blue and lilac behind; the wet sand a mirror, the moon still up. */
  early: { gain: 0.42, sun: [[0.82, 0.27, -0.5], [1, 0.7, 0.47], 5.7], high: [0.06, 0.13, 0.53], mid: [0.32, 0.35, 0.9], edge: [1.05, 0.57, 0.6], glow: [1.25, 0.66, 0.3], air: [0.52, 0.48, 0.86], sunAir: [1.15, 0.66, 0.56], lit: [1.5, 0.92, 0.82], dark: [0.44, 0.4, 0.72], cloud: [0.41, 2300, 700, 2300],
    upper: [0.34, 0.41, 0.66], under: [0.4, 0.32, 0.3], haze: 1 / 15000, shallow: [0.1, 0.48, 0.58], deep_: [0.02, 0.13, 0.34], sand: [0.72, 0.62, 0.55], mirror: 1, moon: [[-0.75, 0.42, 0.3], 0.07, [0.5, 0.48, 0.62]], ships: [0xd6dcff, 0xd0a898, 1.7] },
  /** Night: clear and deep blue, a high moon, warm lamps. */
  night: { gain: 1, sun: [[0.55, 0.62, -0.3], [0.55, 0.72, 1], 0.9], disc: false, high: [0.006, 0.02, 0.075], mid: [0.012, 0.045, 0.14], edge: [0.035, 0.1, 0.22], glow: [0.03, 0.06, 0.12], upper: [0.05, 0.09, 0.2], under: [0.03, 0.05, 0.09], haze: 1 / 15000, lamps: 1.15, stars: 1, shallow: [0.004, 0.06, 0.09], deep_: [0.004, 0.035, 0.1], sand: [0.6, 0.58, 0.54], moon: [[-0.62, 0.36, -0.62], 0.05, [1.1, 1.2, 1.4]], ships: [0x7f9fdc, 0x3a4860, 0.8] },
  /** Space: over the Breaking Shore's own world, its day side below. */
  world: { gain: 0.5, deep: 2, sun: [[0.6, 0.5, 0.62], [1, 0.98, 0.96], 4.4], high: [0.006, 0.014, 0.045], mid: [0.03, 0.05, 0.15], edge: [0.2, 0.26, 0.55], glow: [0.6, 0.75, 1], upper: [0.1, 0.13, 0.22], under: [0.24, 0.42, 0.68], haze: 1 / 7000, lamps: 1, stars: 1, ships: [0xb8c8ec, 0x6fa4e8, 1.0] },
};
let set = null;
/** Light `name` set on the stage, its sky painted; the shadows are the caller's to draw again. */
export function setLight(name, renderer, sun, hemi) {
  if (set === name) return false;
  set = name; const l = LIGHTS[name], [way, colour, k] = l.sun;
  U.uSunWay.value.set(...way).normalize(); sun.color.setRGB(...colour); sun.intensity = k * l.gain; U.uSunTone.value.setRGB(...(l.disc === false ? [0, 0, 0] : colour)).multiplyScalar(l.gain); renderer.toneMappingExposure = 1 / l.gain;
  U.uUpper.value.setRGB(...l.upper).multiplyScalar(l.gain); U.uUnder.value.setRGB(...l.under).multiplyScalar(l.gain); U.uAir.value.setRGB(...(l.air ?? l.edge)).multiplyScalar(l.gain); U.uHaze.value.set(l.haze, l.deep ? 0 : 1, 0); U.uShare.value = l.deep ? 0.75 : l.stars ? 0.9 : 0.36; U.uLamps.value = (l.lamps ?? 0.16) * (l.gain + 0.1); U.uStars.value = l.stars ?? 0; U.uSunAir.value.setRGB(...(l.sunAir ?? l.air ?? l.edge)).multiplyScalar(l.gain); U.uMirror.value = l.mirror ?? 0;
  if (l.shallow) { U.uShallow.value.setRGB(...l.shallow); U.uDeep.value.setRGB(...l.deep_); U.uSand.value.setRGB(...l.sand); }
  const [o, size, tone] = l.moon ?? [[0, 1, 0], 0, [1, 1, 1]], m = new THREE.Vector3(...o).normalize(); U.uMoon.value.set(m.x, m.y, m.z, size); U.uMoonTone.value.setRGB(...tone);
  hemi.color.set(l.ships[0]); hemi.groundColor.set(l.ships[1]); hemi.intensity = l.ships[2] * l.gain;
  paintSky(renderer, l);
  return true;
}
