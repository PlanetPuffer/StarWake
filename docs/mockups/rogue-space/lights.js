// The lights to choose from: the shore's three hours and its night, the space's two skies. All colours in linear light.
// `sun`: [where it stands, its colour, how strong]; `air`: the far off's own colour; `ships`: what the sky and the ground give your ship; `cloud`: air.js cloudAt.
// `gain`: all of a light is turned down by it and the picture brought up again as much, so that only a lamp, and no wall in the sun, is bright enough to glow (highframe.js BLOOM_THRESHOLD).
import * as THREE from 'three';
import { U, paintSky } from './air.js';

export const LIGHTS = {
  /** A clear bright morning. */
  morning: { gain: 0.4, sun: [[0.62, 0.62, 0.48], [1, 0.96, 0.9], 4.4], high: [0.045, 0.2, 0.62], mid: [0.2, 0.5, 0.95], edge: [0.66, 0.84, 0.98], glow: [0.9, 0.85, 0.75], air: [0.42, 0.64, 0.9], lit: [1.25, 1.25, 1.25], dark: [0.5, 0.62, 0.82], cloud: [0.36, 1500, 700, 2100],
    upper: [0.31, 0.44, 0.66], under: [0.33, 0.32, 0.3], haze: 1 / 15000, shallow: [0.03, 0.56, 0.55], deep_: [0.004, 0.13, 0.33], sand: [0.72, 0.665, 0.57], ships: [0xcfe4ff, 0xb9ad98, 1.6] },
  /** A fresh windy day: tall clouds, their shadows going over. */
  windy: { gain: 0.38, sun: [[0.5, 0.78, 0.2], [1, 0.98, 0.95], 4.8], high: [0.03, 0.15, 0.5], mid: [0.14, 0.4, 0.82], edge: [0.6, 0.78, 0.92], glow: [0.8, 0.82, 0.85], air: [0.36, 0.56, 0.78], lit: [1.3, 1.3, 1.3], dark: [0.3, 0.4, 0.57], cloud: [0.41, 1000, 1900, 1900],
    upper: [0.36, 0.47, 0.65], under: [0.34, 0.35, 0.34], haze: 1 / 17000, shade: 0.72, shallow: [0.02, 0.42, 0.33], deep_: [0.004, 0.1, 0.19], sand: [0.68, 0.64, 0.56], ships: [0xcfe0f4, 0xb0a898, 1.6] },
  /** Just after sunrise: a rose and lilac sky, the wet sand a mirror, the moon still up. */
  early: { gain: 0.42, sun: [[0.72, 0.36, 0.42], [1, 0.86, 0.84], 4.2], high: [0.06, 0.12, 0.5], mid: [0.3, 0.33, 0.85], edge: [1.0, 0.56, 0.68], glow: [1, 0.72, 0.72], air: [0.62, 0.5, 0.82], lit: [1.35, 0.82, 0.9], dark: [0.4, 0.34, 0.7], cloud: [0.41, 2300, 700, 2300],
    upper: [0.4, 0.37, 0.62], under: [0.36, 0.29, 0.34], haze: 1 / 14000, shallow: [0.12, 0.44, 0.58], deep_: [0.04, 0.12, 0.34], sand: [0.7, 0.62, 0.6], mirror: 1, moon: [[-0.75, 0.42, -0.5], 0.085, [0.5, 0.48, 0.62]], ships: [0xdcd4ff, 0xc4a8a8, 1.6] },
  /** Night: clear and deep blue, a high moon, warm lamps. */
  night: { gain: 1, sun: [[0.55, 0.62, -0.3], [0.55, 0.72, 1], 0.9], disc: false, high: [0.006, 0.02, 0.075], mid: [0.012, 0.045, 0.14], edge: [0.035, 0.1, 0.22], glow: [0.03, 0.06, 0.12], upper: [0.05, 0.09, 0.2], under: [0.03, 0.05, 0.09], haze: 1 / 15000, lamps: 1.15, stars: 1, shallow: [0.004, 0.06, 0.09], deep_: [0.004, 0.035, 0.1], sand: [0.6, 0.58, 0.54], moon: [[-0.62, 0.36, -0.62], 0.05, [1.1, 1.2, 1.4]], ships: [0x7f9fdc, 0x3a4860, 0.8] },
  /** Space, a: deep blue and teal gas all round. */
  teal: { gain: 0.5, deep: 1, sun: [[0.72, 0.42, 0.55], [1, 0.98, 0.96], 4.4], high: [0.006, 0.024, 0.062], mid: [0.012, 0.13, 0.2], edge: [0.12, 0.5, 0.5], glow: [0.5, 0.8, 1], upper: [0.13, 0.2, 0.3], under: [0.07, 0.19, 0.25], haze: 1 / 9000, lamps: 1, stars: 1, ships: [0xb8d4f0, 0x3f7f96, 0.9] },
  /** Space, b: over the Breaking Shore's own world, its day side below. */
  world: { gain: 0.5, deep: 2, sun: [[0.6, 0.5, 0.62], [1, 0.98, 0.96], 4.4], high: [0.006, 0.014, 0.045], mid: [0.03, 0.05, 0.15], edge: [0.2, 0.26, 0.55], glow: [0.6, 0.75, 1], upper: [0.1, 0.13, 0.22], under: [0.24, 0.42, 0.68], haze: 1 / 12000, lamps: 1, stars: 1, ships: [0xb8c8ec, 0x6fa4e8, 1.0] },
};
let set = null;
/** Light `name` set on the stage, its sky painted; the shadows are the caller's to draw again. */
export function setLight(name, renderer, sun, hemi) {
  if (set === name) return false;
  set = name; const l = LIGHTS[name], [way, colour, k] = l.sun;
  U.uSunWay.value.set(...way).normalize(); sun.color.setRGB(...colour); sun.intensity = k * l.gain; U.uSunTone.value.setRGB(...(l.disc === false ? [0, 0, 0] : colour)).multiplyScalar(l.gain); renderer.toneMappingExposure = 1 / l.gain;
  U.uUpper.value.setRGB(...l.upper).multiplyScalar(l.gain); U.uUnder.value.setRGB(...l.under).multiplyScalar(l.gain); U.uAir.value.setRGB(...(l.air ?? l.edge)).multiplyScalar(l.gain); U.uHaze.value.set(l.haze, l.deep ? 0 : 1, 0); U.uShare.value = l.deep ? 0.75 : l.stars ? 0.9 : 0.36; U.uLamps.value = (l.lamps ?? 0.16) * (l.gain + 0.1); U.uStars.value = l.stars ?? 0; U.uShade.value = l.shade ?? 0; U.uMirror.value = l.mirror ?? 0;
  if (l.shallow) { U.uShallow.value.setRGB(...l.shallow); U.uDeep.value.setRGB(...l.deep_); U.uSand.value.setRGB(...l.sand); }
  const [o, size, tone] = l.moon ?? [[0, 1, 0], 0, [1, 1, 1]], m = new THREE.Vector3(...o).normalize(); U.uMoon.value.set(m.x, m.y, m.z, size); U.uMoonTone.value.setRGB(...tone);
  hemi.color.set(l.ships[0]); hemi.groundColor.set(l.ships[1]); hemi.intensity = l.ships[2] * l.gain;
  paintSky(renderer, l);
  return true;
}
