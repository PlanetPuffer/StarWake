// The second drawings at work: the two rocket carriers move, stand, fan and fire side by side; the two repair rigs close
// on a hurt gun each and mend it, five seconds for the whole of it, its scars closing and one charge of five going out.
import * as THREE from 'three';
import { drawFrame, flyTo, gfx } from '../planet-fights/stage.js';
import { flare, plume, puffs, shade } from '../planet-fights/fx.js';
import { model, today } from '../ground-look/model.js';
import { sled, split } from './carriers.js';
import { hand, tender } from './menders.js';
import { clamp, ease } from './defences.js';
import { from, rocket, sparks } from './work.js';
import { rig } from './rig.js';

export const SECOND = { sled, split, tender, hand };
export const SECOND_SECONDS = 13.8;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const CLOSER = 4, SCARS = [[1.05, 1.35, -0.35, 5], [-0.55, 1.75, -0.8, 4], [-1.0, 1.2, 0.5, 5], [0.45, 1.95, 0.5, 4], [0.9, 0.45, -1.35, 5], [-1.5, 0.45, 0.3, 4]];
/** A flak gun that can be hurt: `hurt` 1 to 0 opens and closes the warships' own scars (paint.js) in its plates, and its barrels hang. */
export function hurtGun() {
  const m = model('flak', 'hegemony', today('flak').s), u = new Set(), smoke = plume(V(0, 6, 0), { high: 36, wide: 5, wind: [0.3, -0.1], n: 16 });
  // The scars are as coarse as a warship's plates; drawn over a gun four times its size they come out its own.
  m.group.traverse((o) => { if (o.isMesh) { o.geometry = o.geometry.clone().scale(CLOSER, CLOSER, CLOSER); o.scale.divideScalar(CLOSER); u.add(o.material.userData.u); } });
  const group = new THREE.Group(); group.add(m.group, smoke);
  return { group, set({ hurt = 1, yaw = 0, time = 0 }) {
    m.set({ yaw, pitch: 0.66 - 0.72 * ease(hurt * 2.5 - 0.2), glow: 1 - hurt });
    for (const q of u) { q.uTime.value = time; SCARS.forEach(([x, y, z, w], i) => { const h = clamp(hurt * 1.5 - 0.1 * i), k = 1 + 1.3 * (1 - h); q.uWound.value[i].set(x * k * 3 * CLOSER, (y + 1.6 * (1 - h)) * 3 * CLOSER, z * k * 3 * CLOSER, h > 0.01 ? w : 0); }); }
    smoke.visible = hurt > 0.04; smoke.userData.at((time * 0.5) % 1, Math.min(0.85, hurt * 1.2));
  } };
}
/** The light a floating machine stands on, and the dust it lifts; `k` how hard its pads push. */
export function lift(fx, m, k, t = 0) {
  if (k < 0.03) return;
  const pads = m.def === sled ? [[4.65, -2.75], [-4.65, -2.75], [4.65, 2.75], [-4.65, 2.75]].map(([x, z]) => [x, 0.6, z]) : [0.98, 2.2, 4.08, 5.3].map((a) => [Math.sin(a) * 7.3, 0.8, -Math.cos(a) * 7.3]);
  pads.forEach((q, i) => {
    const p = from(m, 'hull', ...q).p, low = m.group.position.y + 0.7;
    fx.add(flare(p, 5.5 + 0.4 * Math.sin(t * 23 + i), 0xffcf8a, 0.55 * k), flare(V(p.x, (p.y + low) / 2, p.z), 7, 0xffb868, 0.3 * k));
    for (let j = 0; j < 4; j++) { const v = (t * 0.9 + j / 4 + i * 0.13) % 1, a = j * 1.7 + i * 2.1, d = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffs(), transparent: true, depthWrite: false, opacity: 0.26 * k * (1 - v), color: 0xc9a27c, rotation: a + v })); d.position.set(p.x + Math.cos(a) * (2 + 6 * v), low + 0.8 + v, p.z + Math.sin(a) * (2 + 6 * v)); d.scale.setScalar(3 + 5 * v); fx.add(d); }
  });
}
/** Its twelve rockets, the first `age` seconds out. */
export function salvo(fx, m, age, far = 150) {
  const [cells, y, z] = m.def.muzzle;
  for (let i = 0; i < 12; i++) {
    const r = [1, 0, 2][i % 3], [a0, b0] = cells[Math.floor(i / 3)], u = age - i * 0.09; if (u <= 0) continue;
    const o = from(m, `rack${r}`, a0, y + b0, r === 1 && m.def.mid ? m.def.mid : z), t = Math.min(1, u / 1.7), a = o.p, b = a.clone().addScaledVector(o.d, far * 0.6), c = a.clone().addScaledVector(o.d, far * 1.25).add(V(0, -far * 0.12, 0));
    if (t < 1) rocket(fx, (v) => a.clone().multiplyScalar((1 - v) ** 2).addScaledVector(b, 2 * v * (1 - v)).addScaledVector(c, v * v), 0.02 + 0.98 * t ** 1.4);
    if (u < 0.14) fx.add(flare(a, 9, 0xff9040, 0.6));
  }
}
/** Its torches lit. */
export const torches = (fx, m, t) => { for (let i = 0; i < m.def.arms; i++) sparks(fx, from(m, `fore${i}`, 0, 0, -m.def.long - 0.2).p, t + i * 0.37, 0.62); };

// ---------- the film ----------

const SPOT = [-980, 280], CUT = 5.7, A = { sled: [-17, 6], split: [15, 6] }, B = { tender: [-19, -60], hand: [17, -52] };
let S = null;
function open(bare) {
  const s = bare({ biome: 'desert', seed: 9 }, true), fx = new THREE.Group(), y = (x, z) => s.terrain.surfaceAt(SPOT[0] + x, SPOT[1] + z), at = (x, h, z) => V(SPOT[0] + x, y(x, z) + h, SPOT[1] + z), m = {};
  for (const [k, d] of Object.entries(SECOND)) { m[k] = rig(d, d.side ?? 'hegemony', 2); s.extra.add(m[k].group); }
  const guns = [B.tender, [B.hand[0], B.hand[1] + 2 * hand.gun[1]]].map(([x, z]) => { const g = hurtGun(); g.group.position.copy(at(x, 0, z)); s.extra.add(g.group, shade(s.terrain, [SPOT[0] + x, SPOT[1] + z], 12, 0.35)); return g; });
  s.extra.add(fx);
  return { s, fx, at, m, guns };
}
const stood = (o, p, yaw = 0) => { o.position.copy(p); o.rotation.y = yaw; };
export function second(t, dt, bare) {
  if (!S || t === 0) S = open(bare);
  const { s, fx, at, m, guns } = S, first = t < CUT, bob = Math.sin(t * 2.6);
  fx.traverse((o) => { if (o.isSprite) o.material.dispose(); }); fx.clear();
  for (const [k, on] of [['sled', first], ['split', first], ['tender', !first], ['hand', !first]]) m[k].group.visible = on;
  guns.forEach((g, i) => g.set({ hurt: first ? 1 : 1 - clamp((t - CUT - 2) / 5), yaw: i ? -0.4 : 0.12, time: t }));
  if (first) {
    const go = 24 * (1 - ease((t + 0.35) / 1.75)), set = t < 5 ? clamp((t - 1.1) / 1.35) : 1 - clamp((t - 5) / 1.2), lit = clamp((t - 2.5) / 0.8), fired = t - 3.4, charge = fired < 0 ? lit : Math.max(0, 1 - fired / 1.1), kick = fired > 0 && fired < 1.1 ? 0.5 + 0.5 * Math.sin(fired * 70) : 0;
    stood(m.sled.group, at(A.sled[0], 0, A.sled[1] + go), 0.12); stood(m.split.group, at(A.split[0], 0, A.split[1] + go), -0.06);
    m.sled.set({ set, yaw: -0.1, pitch: 0.7, charge, kick, bob, tilt: -0.05 * clamp(go / 8) }); m.split.set({ drive: (24 - go) / 2, set, yaw: 0.08, pitch: 0.7, charge, kick });
    lift(fx, m.sled, 1 - ease(set * 2.6), t);
    if (fired > 0) { salvo(fx, m.sled, fired); salvo(fx, m.split, fired - 0.12); }
  } else {
    const u = t - CUT, go = 20 * (1 - ease(u / 1.35)), weld = u > 2.0 && u < 7.0 ? 1 : 0, done = clamp((u - 2.0) / 5), r = u < 7 ? clamp((u - 1.0) / 1.0) : 1 - clamp((u - 7.05) / 1.1), left = 5 - done;
    stood(m.tender.group, at(B.tender[0], 0, B.tender[1] + go)); stood(m.hand.group, at(B.hand[0], 0, B.hand[1] + go));
    m.tender.set({ reach: r, weld, left, bob, time: t, tilt: -0.05 * clamp(go / 8) }); m.hand.set({ drive: (20 - go) / 2, reach: r, weld, left, time: t });
    lift(fx, m.tender, 0.75, t);
    if (weld) for (const k of ['tender', 'hand']) torches(fx, m[k], t);
  }
  const p = at(-50 + 9 * t, 70, -190), aim = flyTo(s, p, p.clone().add(V(200, 0, 0)), { roll: 0.2 }), u = first ? t : t - CUT;
  const camera = first ? { eye: at(4 + 2.4 * u, 26, 56 - 2.6 * u), aim: at(-1, 4 + 7 * ease((t - 3.2) / 1.2), 1), fov: 46 }
    : { eye: at(-2 + 47 * Math.sin(0.09 * u - 0.55), 27 - 0.7 * u, -61 + 47 * Math.cos(0.09 * u - 0.55)), aim: at(-1, 3, -61), fov: 48 };
  drawFrame(s, aim, { dt, camera });
  gfx.render();
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
