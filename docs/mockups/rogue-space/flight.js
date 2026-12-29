// The film: past the rogues at work and through a thick drift, down into the planet's air, along the row of hulls, through
// the cut one and out over the water. Everything is of the time alone.
import * as THREE from 'three';
import { inSpace, onShore } from './way.js';

/** When the space ends and the shore begins; `CLOUD`: how long the white between them lasts either side. */
export const FPS = 60, SECONDS = 34.8, DOWN = 13.6, CLOUD = 0.75;
/** The light each part is in: the first choice. */
export const CHOICE = { space: 'world', shore: 'windy' };
export const ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export const pilotAt = (t) => (t < DOWN ? inSpace(t) : onShore(t - DOWN));
export const boosting = (t) => t > 11.9 && t < DOWN + 1.2;
/** Your ship at time `t`: { place, at, to, roll, boost, fov, white }. */
export function flight(t) {
  const way = t < DOWN ? inSpace : onShore, s = t < DOWN ? t : t - DOWN, p = way(s), ahead = way(s + 0.55), before = way(s - 0.3).sub(way(s - 0.4)).normalize(), after = way(s + 0.45).sub(way(s + 0.35)).normalize();
  return { place: t < DOWN ? 'space' : 'shore', light: t < DOWN ? CHOICE.space : CHOICE.shore, at: p, to: ahead, roll: Math.max(-0.95, Math.min(0.95, (before.x * after.z - before.z * after.x) * -2.6)), boost: boosting(t) ? 1 : 0, fov: 70 + 9 * (ease(11.9, 12.7, t) - ease(DOWN + 0.8, DOWN + 2, t)), white: Math.max(0, 1 - Math.abs(t - DOWN) / CLOUD) };
}
