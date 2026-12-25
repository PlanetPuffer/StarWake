// The film: an emplacement of the redrawn defences at work on the desert, cut into four shots. The guns turn and lift
// after a ship that flies over them; the battery opens its lids and fires; the beam tower charges and strikes while the
// radar turns behind it; the whole place from the air.
import * as THREE from 'three';
import { drawFrame, flyTo, gfx, surface } from '../planet-fights/stage.js';
import { newSky, oldClouds } from '../planet-fights/air.js';
import { flare, streak } from '../planet-fights/fx.js';
import { flak as burst, flash, missile, tracer } from '../planet-fights/acts.js';
import { model, today } from './model.js';
import { WORKS } from './works.js';

export const SECONDS = 14;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SPOT = [-980, 280], ease = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const LAY = [ // what stands where (x, z from the middle), and the way it faces
  ['flak', -13, 0], ['quad', 25, -12], ['pointdef', -40, -14], ['battery', 14, -56, -0.7], ['beamtower', -44, -62], ['radar', -70, -92], ['mortar', 66, -44, 0.5], ['generator', -6, -112], ['bowl', 62, -112],
  ['tank', -34, -118], ['tank', -44, -108], ['bunker', 38, -84], ['wall', -78, -40, 1.57], ['wall', -78, -72, 1.57], ['wall', 92, -50, 1.57], ['wall', 92, -82, 1.57], ['wall', -20, -140], ['wall', 14, -140], ['silo', 34, -128], ['mast', -96, -112],
];
const GUN = { flak: { every: 0.26, muzzles: [[-0.3, 0], [0.3, 0]], long: 2.6, from: 0.7, till: 4.7 }, quad: { every: 0.2, muzzles: [[-0.71, 0.165], [0.71, -0.165], [-0.71, -0.165], [0.71, 0.165]], long: 2, from: 0.9, till: 4.7 }, pointdef: { every: 0.09, muzzles: [[0, 0.08]], long: 2.72, from: 1.6, till: 3.6 } };
const TURN = 2.7, LIFT = 1.9; // how fast a gun turns and lifts, a second (radians)

let S = null;
function open() {
  const s = surface({ biome: 'desert', seed: 9 }), all = [], fx = new THREE.Group();
  s.extra.clear(); oldClouds(s, false); s.extra.add(newSky(s), fx); s.yours.visible = false;
  s.view.poseOf(s.sim.player).traverse((o) => o.layers.set(0));
  const ground = (x, z) => s.terrain.surfaceAt(SPOT[0] + x, SPOT[1] + z), at = (x, y, z) => V(SPOT[0] + x, ground(x, z) + y, SPOT[1] + z);
  for (const [id, x, z, turn = 0] of LAY) {
    const m = model(id, 'hegemony', id in WORKS ? 1 : today(id, { grow: id === 'generator' || id === 'bowl' ? 1.6 : 1.15 }).s);
    m.group.position.copy(at(x, 0, z)); m.group.rotation.y = turn; s.extra.add(m.group);
    all.push({ id, m, turn, yaw: 0, pitch: 0.65, next: GUN[id]?.from ?? 0, n: 0, fired: -9 });
  }
  return { s, all, fx, at, shots: [], base: ground(0, 0) };
}
/** Where the ship is at `t`: over the guns from the left in the first shot, round the place in the last. */
function ship(t) {
  const { base } = S, mid = V(SPOT[0], base, SPOT[1]);
  if (t < 5.2) return mid.add(V(-128 + 50 * t, 43 - 5 * Math.sin(t * 0.9), -20 + 3 * t));
  if (t < 11.2) return mid.add(V(150 + 30 * Math.sin(t), 120, -180));
  const u = t - 11.2; return mid.add(V(-104 + 66 * u, 34 - 2 * u, -66 + 6 * u));
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), to = (a, b, most) => a + Math.max(-most, Math.min(most, b - a));
const _v = V();
/** Where (x, y, z) of its lifting part is, and which way its guns look. */
const mouth = (m, x, y, z) => { const o = m.parts.lift.slide; o.updateWorldMatrix(true, false); return { p: V(x, y, z).applyMatrix4(o.matrixWorld), d: V(0, 0, -1).transformDirection(o.matrixWorld) }; };

/** The missile the battery holds: the body, nose and four fins of the one in its cradle. */
function rocket() {
  const g = new THREE.Group(), steel = () => new THREE.MeshLambertMaterial({ color: 0x8a9099, emissive: 0x3c4046, flatShading: true }), nose = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.72, 1.9, 7), new THREE.MeshLambertMaterial({ color: 0xba6426, emissive: 0x5a2c0c, flatShading: true }));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 5.4, 7), steel()));
  nose.position.y = 3.65; g.add(nose);
  for (let i = 0; i < 2; i++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.25, 1.7, 4).scale(1, 1, 0.09), steel()); f.position.y = -1.9; f.rotation.y = (i * Math.PI) / 2; g.add(f); }
  g.scale.setScalar(0.8);
  return g;
}

export function film(t, dt) {
  if (!S || t === 0) S = open();
  const { s, all, fx, at, shots } = S, p = ship(t), next = ship(t + 0.05), aim = flyTo(s, p, next.clone().add(_v.subVectors(next, p).multiplyScalar(20)), { roll: t < 5.2 ? -0.25 : -0.4, boost: false });
  fx.traverse((o) => { if (o.material) o.material.dispose(); }); fx.clear();
  const c = t - 5.2, b = t - 8.4; // the battery's shot, the tower's
  for (const g of all) {
    const { id, m } = g, gun = GUN[id];
    if (gun || id === 'beamtower' || id === 'mortar' || id === 'battery') {
      const hinge = m.group.position.clone().add(V(0, 1.7 * m.s, 0)), d = p.clone().sub(hinge);
      let yaw = Math.atan2(-d.x, -d.z) - g.turn, pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
      if (id === 'mortar') pitch = 1.0 + 0.12 * Math.sin(t * 1.4);
      if (id === 'battery') { yaw = 0; pitch = 0.45 + 0.3 * ease(c / 0.9); }
      if (id === 'beamtower') { hinge.y += 7 * m.s; pitch = Math.min(pitch, 1.1); }
      g.yaw += to(0, wrap(yaw - g.yaw), TURN * dt); g.pitch = to(g.pitch, Math.min(1.5, Math.max(0.05, pitch)), LIFT * dt);
    }
    const state = { yaw: g.yaw, pitch: g.pitch, time: t, glow: 0.8 + 0.12 * Math.sin(t * 2.2), kick: Math.max(0, 1 - (t - g.fired) / 0.22) };
    if (id === 'radar') state.yaw = t * 0.8;
    if (id === 'battery') { state.lids = [0, 1, 2].map((i) => (c - 0.5 - i * 0.22) / 0.4); state.charge = c > 0.3 && c < 2.6 ? ease((c - 0.3) / 0.9) : 0; state.kick = 0; }
    if (id === 'beamtower') state.charge = b < 0 ? 0 : b < 1.6 ? b / 1.6 : Math.max(0, 1 - (b - 2.1) / 0.3);
    if (id === 'mortar') { const u = (t - 11.3) % 1.7; state.charge = t > 11.3 ? (u < 0.7 ? u / 0.7 : 0) : 0; state.kick = t > 11.3 && u > 0.7 ? Math.max(0, 1 - (u - 0.7) / 0.3) : 0; }
    m.set(state);
    if (gun && ((t > gun.from && t < gun.till) || t > 11.6) && t >= g.next) { // a round leaves
      const [x, y] = gun.muzzles[g.n++ % gun.muzzles.length], o = mouth(m, x, y, -gun.long);
      shots.push({ ...o, t, small: id === 'pointdef', far: p.distanceTo(o.p) }); g.fired = t; g.next = t + gun.every;
    }
    if (id === 'battery') for (let i = 0; i < 3; i++) { const u = (c - 1.45 - i * 0.28) / 1.9; if (u <= 0 || c > 3.2) continue; const o = mouth(m, [-0.78, 0, 0.78][i], 0, -1.7), way = o.p.clone().addScaledVector(o.d, 130); const round = missile(o.p, way, way.clone().add(V(40 - i * 30, 90, -60)), Math.min(1, u * u * 0.9 + u * 0.1), { wide: 3.4 }); round.traverse((q) => { if (q.geometry?.type === 'CylinderGeometry' && q.geometry.parameters.height === 7) { const r = rocket(); r.position.copy(q.position); r.quaternion.copy(q.quaternion); fx.add(r); } if (['CylinderGeometry', 'ConeGeometry'].includes(q.geometry?.type)) q.visible = false; }); fx.add(round); if (u < 0.12) fx.add(flare(o.p, 30, 0xffa050, 0.9)); }
    if (id === 'beamtower' && b > 1.62 && b < 2.2) { const o = mouth(m, 0, 0, -1.2); fx.add(streak(o.p, o.p.clone().addScaledVector(o.d, 420), 0.22, 0xff7a24, 0.8), flare(o.p, 18, 0xffa040, 0.6)); }
    if (id === 'mortar' && state.kick > 0) { const o = mouth(m, 0, 0, -2.1), u = 1 - state.kick; fx.add(flash(o, 20 * state.kick)); fx.add(flare(o.p.clone().addScaledVector(o.d, 60 * u), 6, 0xff7a30, 1)); }
  }
  for (const q of shots) {
    const age = t - q.t, go = q.p.clone().addScaledVector(q.d, 330 * age);
    if (age < 0.06) fx.add(flash(q, q.small ? 5 : 11));
    if (330 * age < q.far) fx.add(tracer(go.clone().addScaledVector(q.d, -7), go, q.small ? 0.12 : 0.24, 0xff8a40));
    else if (!q.small && age - q.far / 330 < 0.45) fx.add(burst(q.p.clone().addScaledVector(q.d, q.far + 6), 15, q.t * 7, (age - q.far / 330) / 0.45));
  }
  const camera = t < 5.2 ? { eye: at(13 - 6 * t / 5, 8, 33), aim: at(2, 0, -14).setY(S.base + 20), fov: 66 }
    : t < 8.4 ? { eye: at(45 - 1.5 * c, 11, -61 + 2 * c), aim: at(15, 10 + 4 * ease(c - 1.2), -57), fov: 48 }
      : t < 11.2 ? { eye: at(-29 - 1.5 * b, 11, -42), aim: at(-47, 9.5, -65), fov: 46 }
        : { eye: at(-6 + 5 * (t - 11.2), 46 - 4 * (t - 11.2), 58 - 8 * (t - 11.2)), aim: at(4, 4, -54), fov: 52 };
  drawFrame(s, aim, { dt, camera });
  gfx.render();
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
