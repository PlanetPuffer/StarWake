// The film: a siege walker crosses the sand, plants, charges and fires; its legs go, it kneels, its heart is hit. Twelve seconds.
import { THREE, drawFrame, flyTo, gfx, surface } from './stage.js';
import { newSky, oldClouds } from './air.js';
import { bolt, flare, plume, shade, streak } from './fx.js';
import { UNIT, walker } from './walkers.js';

export const SECONDS = 12;
const SPOT = [160, 1060], YAW = 2.1 + Math.PI - 1.15, ease = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const WALK = 24, STOP = 4.6, FIRE = 6.5, HITS = [[7.9, 1], [8.5, 3], [9.0, 5]], CORE = 11.35;
let film = null;
function start() {
  const s = surface({ biome: 'desert', seed: 8 });
  s.extra.clear(); oldClouds(s, false);
  const w = walker('siege', s.terrain), sky = newSky(s), live = new THREE.Group();
  s.extra.add(w.group, sky, live);
  film = { s, w, live, smokes: [], burnt: new Set(), t: 0 };
}
/** One frame further on; its picture. */
export function next(rate) {
  if (!film) start();
  const { s, w, live } = film, t = film.t, T = s.terrain, fx = s.view.effects;
  film.t += 1 / rate;
  live.clear();
  const fwd = new THREE.Vector3(-Math.sin(YAW), 0, -Math.cos(YAW));
  const far = Math.min(t, STOP) - Math.max(0, Math.min(t, STOP) - (STOP - 0.9)) ** 2 / 1.8, walked = (far * WALK) / UNIT, at = [SPOT[0] + fwd.x * (walked * UNIT - 8), SPOT[1] + fwd.z * (walked * UNIT - 8)];
  live.add(shade(T, at, 120, 0.6));
  const kneel = 0.1 * ease(4.4, 5.2, t) + 0.16 * ease(8.5, 8.9, t) + 0.74 * ease(9.1, 10.1, t) ** 1.6, charge = ease(5.0, FIRE, t) * Number(t < FIRE), since = t - FIRE;
  const broken = Object.fromEntries(HITS.map(([h, i]) => [i, ease(h, h + 0.9, t)]));
  // You: in from far off, round its side, then up and over its back.
  const phi = 2.05 + 0.5 * ease(0, 12, t) + 0.1 * Math.sin(t * 0.5), R = 430 - 200 * ease(0, 9, t) - 40 * ease(9, 12, t), up = 62 + 14 * Math.sin(t * 0.7) + 62 * ease(8.8, 11, t);
  const you = new THREE.Vector3(SPOT[0] + Math.sin(phi) * R, 0, SPOT[1] + Math.cos(phi) * R); you.y = T.surfaceAt(you.x, you.z) + up; you.y = film.y = film.y === undefined ? you.y : film.y + (you.y - film.y) * 0.08;
  w.pose({ at, yaw: YAW, walked, settle: ease(STOP - 0.5, STOP + 0.2, t), kneel, broken, open: ease(10.1, 10.8, t), pitch: 0.22 - 0.17 * ease(4.6, 5.8, t) - 0.12 * ease(9.2, 10, t), traverse: 0.55 * ease(4.6, 6.0, t), recoil: since > 0 ? Math.exp(-since * 2.2) * Math.min(1, since * 20) : 0, glow: 0.35 + 2.2 * charge + (t > 10 ? 0.9 + 0.3 * Math.sin(t * 14) : 0) });
  const muzzle = new THREE.Vector3(0, 0, -15.6).applyMatrix4(w.parts.gun.matrixWorld), dir = new THREE.Vector3(0, 0, -1).transformDirection(w.parts.gun.matrixWorld), heart = w.parts.heart.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 12, 0));
  if (charge > 0) { // its tell: light gathering in the bore, and a thin line where the shell will go
    live.add(flare(muzzle, 10 + 40 * charge ** 2, 0xff7a30, 0.5 + charge));
    live.add(streak(muzzle, muzzle.clone().addScaledVector(dir, 900), 0.16, 0xff5030, 0.5 + charge));
  }
  if (since >= 0 && since < 1.4) {
    const p = muzzle.clone().addScaledVector(dir, since * 620), g = T.surfaceAt(p.x, p.z);
    if (since < 0.12) live.add(flare(muzzle, 120, 0xffb060, 1.6 * (1 - since * 6)));
    if (!film.landed) { if (p.y > g) live.add(streak(p.clone().addScaledVector(dir, -34), p, 1.8, 0xff7a30, 2)); else { film.landed = true; p.y = g + 3; fx.explosion(p, 5); film.smokes.push([plume(p, { high: 120, wide: 26, color: 0x6a5238, seed: 4, opacity: 0.8 }), t]); } }
    if (since < 1 / rate + 1e-6) { fx.explosion(muzzle, 3.4); film.smokes.push([plume(muzzle, { high: 40, wide: 22, n: 14, color: 0x9a8f84, seed: 9, opacity: 0.5 }), t, 2.4]); }
  }
  // Your guns, on one knee after another, then on its heart.
  const aim = t < 7.95 ? 1 : t < 8.55 ? 3 : t < 9.05 ? 5 : null, mark = t > 10.7 ? heart : aim === null ? null : w.knees[aim].clone().multiplyScalar(UNIT);
  const look = new THREE.Vector3(at[0], T.surfaceAt(...at) + 66 - 34 * ease(9, 10.5, t), at[1]);
  if (mark && t > 7.1 && t < CORE + 0.25) {
    for (let i = 0; i < 4; i++) for (const x of [-2.2, 2.2]) { const u = ((t * 2.6 + i / 4) % 1), a = you.clone().add(new THREE.Vector3(x, 0, 0).applyQuaternion(s.yours.quaternion)), v = mark.clone().sub(a), l = v.length(); live.add(bolt(a.addScaledVector(v.normalize(), 8 + u * (l - 14)), v, { long: 7, r: 0.22, color: 0x50c8ff })); }
    if (Math.floor(t * 12) !== Math.floor((t - 1 / rate) * 12)) fx.hullHit(mark.clone().addScaledVector(you.clone().sub(mark).normalize(), 7));
  }
  for (const [h, i] of HITS) if (t >= h && !film.burnt.has(i)) { film.burnt.add(i); const p = w.knees[i].clone().multiplyScalar(UNIT); fx.explosion(p, 3); }
  for (const i of film.burnt) if (i >= 0) { const p = w.knees[i].clone().multiplyScalar(UNIT), q = plume(p, { high: 110, wide: 12, n: 20, color: 0x1c1a18, fire: 0xff7a30, seed: i + 1, opacity: 0.8 }); q.userData.at(t * 0.16, Math.min(1, (t - 7.9) * 1.2)); live.add(q); }
  if (t > 9.95 && !film.burnt.has(-1)) { film.burnt.add(-1); for (let i = 0; i < 6; i++) { const a = i * 1.05, x = at[0] + Math.cos(a) * 60, z = at[1] + Math.sin(a) * 60; film.smokes.push([plume(new THREE.Vector3(x, T.surfaceAt(x, z), z), { high: 26, wide: 40, n: 12, color: 0xc09468, seed: i + 20, opacity: 0.7 }), t, 2.6]); } }
  if (t > CORE && !film.burnt.has(-2)) { film.burnt.add(-2); fx.explosion(heart, 9); }
  if (t > CORE) live.add(flare(heart, 200, 0xffb060, 1.6 * Math.exp(-(t - CORE) * 4)));
  for (const [q, from, life = 99] of film.smokes) { const age = t - from; if (age > life) continue; q.userData.at(age * 0.13, Math.min(1, 1.2 * (1 - age / life) + (life > 50 ? 1 : 0))); live.add(q); }
  const a = flyTo(s, you, look, { roll: 0.16 * Math.sin(t * 0.7 + 0.6), speed: 0.8 });
  drawFrame(s, a, { dt: 1 / rate, settle: t === 0 ? 90 : 0 });
  gfx.render();
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
