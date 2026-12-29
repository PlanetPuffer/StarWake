// The film: past the gangs at work, under the crane, after two of them through the rings of a ship come apart, down into
// the planet's air, along the row of hulls at sunrise, through the open one, out to the sun and round. All of the time alone.
import * as THREE from 'three';
import { inSpace, onShore } from './way.js';

/** When the space ends and the shore begins; `CLOUD`: how long the white between them lasts either side. */
export const FPS = 60, SECONDS = 48, DOWN = 21.6, CLOUD = 0.75;
/** The light each part is in. */
export const CHOICE = { space: 'world', shore: 'early' };
export const ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
export const pilotAt = (t) => (t < DOWN ? inSpace(t) : onShore(t - DOWN));
export const boosting = (t) => t > 19.6 && t < DOWN + 1.2;
/** Your ship at time `t`: { place, at, to, roll, boost, fov, white }. */
export function flight(t) {
  const way = t < DOWN ? inSpace : onShore, s = t < DOWN ? t : t - DOWN, p = way(s), ahead = way(s + 0.55), before = way(s - 0.3).sub(way(s - 0.4)).normalize(), after = way(s + 0.45).sub(way(s + 0.35)).normalize();
  return { place: t < DOWN ? 'space' : 'shore', light: t < DOWN ? CHOICE.space : CHOICE.shore, at: p, to: ahead, roll: Math.max(-0.95, Math.min(0.95, (before.x * after.z - before.z * after.x) * -2.6)), boost: boosting(t) ? 1 : 0, fov: 70 + 9 * (ease(19.6, 20.4, t) - ease(DOWN + 0.8, DOWN + 2, t)), white: Math.max(0, 1 - Math.abs(t - DOWN) / CLOUD) };
}

/**
 * The rogues you meet: `from` to `to`, `lead` seconds ahead of you on your own way (two numbers: at its first and last
 * moment, so one comes at you or draws off), `off` how far beside it, `shot`: when it is shot down; it fires from `fires`.
 */
export const FOES = [
  { role: 'reaver', seed: 51, from: 8.6, to: 13.1, lead: [2.2, 0.95], off: [9, 5], shot: 12.9 }, { role: 'strafer', seed: 52, from: 9, to: 18.2, lead: [2.5, 0.85], off: [-6, 3], shot: 17.9 },
  { role: 'reaver', seed: 53, from: 23.2, to: 26.4, lead: [4.2, -0.4], off: [15, 9], fires: 24.2 }, { role: 'reaver', seed: 54, from: 23.6, to: 27.1, lead: [4.6, -0.4], off: [-17, 5], shot: 26.1, fires: 24.6 },
  { role: 'strafer', seed: 55, from: 36.8, to: 41.6, lead: [1.9, 0.95], off: [7, 5], shot: 41.3 }, { role: 'gunboat', seed: 56, from: 37.4, to: 47.9, lead: [2.4, 1.15], off: [-11, 8], shot: 44.6 },
];
const inPlace = (t, place) => (place === 'space' ? inSpace(t) : onShore(t - DOWN));
/** Where foe `f` is at `t`, on the way of the place it is met in, weaving. */
export function foeAt(f, t) {
  const k = (t - f.from) / (f.to - f.from), place = f.from < DOWN ? 'space' : 'shore', s = t + f.lead[0] + (f.lead[1] - f.lead[0]) * k, p = inPlace(s, place), way = inPlace(s + 0.1, place).sub(inPlace(s - 0.1, place)).normalize(), side = new THREE.Vector3().crossVectors(way, new THREE.Vector3(0, 1, 0)).normalize();
  return p.addScaledVector(side, f.off[0] + 5 * Math.sin(t * 2.3 + f.seed)).addScaledVector(new THREE.Vector3(0, 1, 0), f.off[1] + 3 * Math.sin(t * 1.7 + f.seed * 2));
}
/** When your guns fire: in the second and a half before each one that is shot down, and at those that are only driven off. */
export const firing = (t) => FOES.find((f) => f.shot && t > f.shot - 1.5 && t < f.shot);
