// The light over the base at each hour: the sun's and the moonlight's way, colour and power, the sky's colours, the clouds', how far the
// stars are out and the windows lit, how an enemy is drawn to stand out in it. By day it is the plan's own to the number; night is moonlight, never
// darkness: a pilot sees as far in it.
import * as THREE from 'three';
import { HOME, sunAt, turnAt } from '../../gen/homesystem.js';

const { smoothstep, clamp } = THREE.MathUtils, DEG = Math.PI / 180, rgb = (...v) => new THREE.Color().setRGB(...v);
/** By how high the sun stands (degrees), from day to night: the colours are light, not screen, and `key` is the sun's. */
const KEYS = [
  { at: 24, horizon: null, mid: rgb(0.15, 0.24, 0.54), top: rgb(0.04, 0.09, 0.32), high: rgb(0.6, 0.55, 0.64), lit: rgb(0.8, 0.69, 0.61), dark: rgb(0.3, 0.29, 0.47), mist: rgb(1, 0.95, 0.95), sky: null, hemi: 0.75, ambient: 0.1, key: null, glow: rgb(0, 0, 0) },
  { at: 7, horizon: rgb(0.5, 0.37, 0.42), mid: rgb(0.18, 0.21, 0.46), top: rgb(0.04, 0.08, 0.28), high: rgb(0.72, 0.48, 0.42), lit: rgb(0.95, 0.62, 0.4), dark: rgb(0.3, 0.22, 0.36), mist: rgb(1, 0.78, 0.66), sky: rgb(0.62, 0.62, 0.95), hemi: 0.8, ambient: 0.11, key: rgb(1, 0.66, 0.38), glow: rgb(0.4, 0.2, 0.06) },
  { at: -2, horizon: rgb(0.36, 0.18, 0.24), mid: rgb(0.13, 0.1, 0.29), top: rgb(0.025, 0.04, 0.17), high: rgb(0.55, 0.24, 0.22), lit: rgb(0.72, 0.32, 0.24), dark: rgb(0.16, 0.1, 0.21), mist: rgb(0.7, 0.42, 0.42), sky: rgb(0.66, 0.52, 0.86), hemi: 0.92, ambient: 0.14, key: rgb(1, 0.42, 0.2), glow: rgb(0.62, 0.24, 0.05) },
  { at: -9, horizon: rgb(0.13, 0.12, 0.23), mid: rgb(0.05, 0.055, 0.17), top: rgb(0.012, 0.02, 0.09), high: rgb(0.16, 0.11, 0.18), lit: rgb(0.24, 0.18, 0.28), dark: rgb(0.075, 0.07, 0.15), mist: rgb(0.3, 0.28, 0.4), sky: rgb(0.5, 0.52, 0.95), hemi: 0.72, ambient: 0.12, key: rgb(1, 0.42, 0.2), glow: rgb(0.22, 0.08, 0.03) },
  { at: -18, horizon: rgb(0.092, 0.135, 0.265), mid: rgb(0.02, 0.034, 0.1), top: rgb(0.006, 0.011, 0.045), high: rgb(0.075, 0.1, 0.18), lit: rgb(0.16, 0.215, 0.37), dark: rgb(0.06, 0.088, 0.18), mist: rgb(0.24, 0.32, 0.5), sky: rgb(0.34, 0.48, 1), hemi: 0.6, ambient: 0.1, key: rgb(0.5, 0.66, 1), glow: rgb(0, 0, 0) },
];
const COLOURS = ['horizon', 'mid', 'top', 'high', 'lit', 'dark', 'mist', 'sky', 'key', 'glow'];
/** Moonlight: from the giant's side, but from higher than it stands, or it would lie flat along the ground. */
const MOON = new THREE.Vector3(HOME.giant.way[0], 0, HOME.giant.way[2]).setLength(Math.cos(36 * DEG)).setY(Math.sin(36 * DEG)), MOONLIGHT = 0.7, SUNLIGHT = 1.7, WHITE = new THREE.Color(1, 1, 1);

/** The light of the hours over a base whose day has `day`: { horizon, zenith, sky, key }, the colours of its air, its open sky and its sun, and `clouds`, its clouds' ({ lit, shade, under }, see skyclouds.js cloudTones). */
export function createHours(day) {
  const keys = KEYS.map((k) => ({ ...k, ...(k.at === 24 ? { horizon: day.horizon, sky: day.sky, key: day.key } : {}) })), [noon] = keys;
  const way = [0, 0, 0], light = { turn: 0, sun: new THREE.Vector3(), way: new THREE.Vector3(), power: 0, hemi: 0, ambient: 0, stars: 0, lamps: 0, up: 0, foes: { dark: 0, pale: 0 }, zenith: new THREE.Color(), smoke: new THREE.Color(), cloud: new THREE.Color(), clouds: { lit: new THREE.Color(), shade: new THREE.Color(), under: new THREE.Color(), glow: 0 } };
  for (const c of COLOURS) light[c] = new THREE.Color();
  /** `out` as much of `of` as is left of the noon's `name`. */
  const left = (out, of, name) => { const now = light[name], then = noon[name]; return out.setRGB((of.r * now.r) / then.r, (of.g * now.g) / then.g, (of.b * now.b) / then.b); };
  return {
    /** The light at `hour`; the same object each time. */
    at(hour) {
      light.sun.fromArray(sunAt(hour, way)); light.turn = turnAt(hour);
      const high = Math.asin(clamp(light.sun.y, -1, 1)) / DEG; let i = 0; while (i < keys.length - 2 && keys[i + 1].at > high) i++;
      const a = keys[i], b = keys[i + 1], k = smoothstep(a.at - high, 0, a.at - b.at);
      for (const c of COLOURS) light[c].copy(a[c]).lerp(b[c], k);
      light.hemi = a.hemi + (b.hemi - a.hemi) * k; light.ambient = a.ambient + (b.ambient - a.ambient) * k;
      const moon = high < -2; light.way.copy(moon ? MOON : light.sun); // the sun's own, or by night the moon's
      light.up = smoothstep(high, -2, 3); // the sun's own disc
      light.power = moon ? MOONLIGHT * smoothstep(-high, 3, 14) : SUNLIGHT * smoothstep(high, -1, 9); if (moon) light.key.copy(keys.at(-1).key);
      light.stars = smoothstep(-high, 5, 15); light.lamps = 1 - smoothstep(high, -3, 9);
      light.foes.dark = 1 - smoothstep(high, 5, 22); light.foes.pale = 1 - smoothstep(high, -8, 1); // the first from when the sun gets low: its haze takes as much from a dark hull as the night does
      left(light.zenith, day.zenith, 'top'); left(light.clouds.lit, day.clouds.lit, 'lit'); left(light.clouds.shade, day.clouds.shade, 'dark'); left(light.clouds.under, day.clouds.under, 'dark');
      left(light.smoke, WHITE, 'lit').lerp(WHITE, 0.12); left(light.cloud, WHITE, 'horizon');
      return light;
    },
  };
}
