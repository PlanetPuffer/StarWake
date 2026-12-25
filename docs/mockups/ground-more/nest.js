// The nest's film: spitters after a ship, an egg sac and two hives sending their young, the crawlers on the move with a
// spitter riding the last, and the whole place from the air.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { pickPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { drawFrame, flyTo, gfx } from '../planet-fights/stage.js';
import { flare, streak } from '../planet-fights/fx.js';
import { BLOOM } from './bloom.js';
import { rig, today } from './rig.js';

export const NEST_SECONDS = 13;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), SPOT = [40, 40], clamp = (v) => Math.min(1, Math.max(0, v)), ease = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), to = (a, b, most) => a + Math.max(-most, Math.min(most, b - a));
const LAY = [ // what stands where (x, z from the middle), and the way it faces
  ['spitter', -13, 14], ['spitter', 20, 13], ['spitter', -50, -4], ['eggsac', 8, -58], ['tallhive', -44, -78], ['hive', 58, -84], ['pod', 30, -46], ['pod', 40, -40], ['pod', 36, -54], ['spire', -78, -54, 0.4], ['spire', 96, -40, 2.4], ['pod', -26, -52], ['spire', 26, -110, 1.2],
];
const CUTS = [4.6, 8.0, 10.9], ROW = -22; // the crawlers' road, z from the middle
const SPIT = 190; // how fast a gob flies
let S = null;
function open(bare) {
  const s = bare({ biome: 'alien', seed: 3 }, true), all = [], fx = new THREE.Group(), ground = (x, z) => s.terrain.surfaceAt(SPOT[0] + x, SPOT[1] + z), at = (x, y, z) => V(SPOT[0] + x, ground(x, z) + y, SPOT[1] + z);
  s.extra.add(fx);
  const add = (id, x, z, turn = 0) => { const def = BLOOM[id], m = rig(def, 'bloom', def.world ? 1 : today(id, def, id === 'spitter' ? 1.15 : 1.6).s); m.group.position.copy(at(x, 0, z)); m.group.rotation.y = turn; s.extra.add(m.group); if (!def.world && id !== 'spitter') m.group.position.y = Math.min(...[0, 1, 2, 3, 4, 5].map((i) => at(x + 15 * Math.sin(i), 0, z + 15 * Math.cos(i)).y), m.group.position.y); const g = { id, m, x, z, yaw: 0.6, pitch: 0.6, next: 1.0 + 0.33 * all.length, fired: -9, turn }; all.push(g); return g; };
  for (const l of LAY) add(...l);
  const herd = ['crawler', 'laden', 'crawler'].map((id, i) => { const g = add(id, -40 + 32 * i, ROW, -Math.PI / 2); g.herd = i; return g; });
  const rider = add('spitter', 0, 0); rider.on = herd[0]; // it rides the last
  const spores = Array.from({ length: 9 }, (_, i) => { const mesh = buildShipMesh(planShip(createRng(i + 1), 'spore', null, null, 2.4), pickPalette(createRng(2), 'raider', 'spore')); mesh.visible = false; s.extra.add(mesh); return mesh; });
  return { s, all, fx, at, ground, herd, spores, shots: [], base: ground(0, 0) };
}
function ship(t) {
  const mid = V(SPOT[0], S.base, SPOT[1]);
  if (t < CUTS[0]) return mid.add(V(-120 + 52 * t, 46 - 5 * Math.sin(t), -34 + 3 * t));
  if (t < CUTS[2]) return mid.add(V(150, 130, -190));
  const u = t - CUTS[2]; return mid.add(V(-96 + 78 * u, 40 - 3 * u, -40 + 6 * u));
}
/** A gob of acid: a bright drop that wobbles, its tail behind it. */
function gob(fx, p, d, seed, t) {
  const q = 1 + 0.2 * Math.sin(t * 40 + seed), m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 1), new THREE.MeshBasicMaterial({ color: 0xa8f03c }));
  m.position.copy(p); m.scale.set(q, 1 / q, 1.7); m.lookAt(p.clone().add(d)); fx.add(m, flare(p, 5.5, 0x7ad020, 0.55), streak(p.clone().addScaledVector(d, -8), p, 0.32, 0x7ad020, 0.7));
}
function splash(fx, p, u, seed) {
  for (let i = 0; i < 12; i++) { const a = (i * 2.4 + seed), y = ((i * 0.618 + seed) % 1) * 2 - 1, r = Math.sqrt(1 - y * y), d = V(Math.cos(a) * r, y, Math.sin(a) * r), m = new THREE.Mesh(new THREE.IcosahedronGeometry((0.35 + 1.1 * ((i * 0.37 + seed * 0.3) % 1)) * (1 - u) + 0.05, 0), new THREE.MeshBasicMaterial({ color: 0x9be23a, transparent: true, opacity: 1 - u * 0.7 })); m.position.copy(p).addScaledVector(d, (1 + 12 * ((i * 0.73) % 1)) * Math.sqrt(u)); m.scale.set(1, 1, 2.2); m.lookAt(p); fx.add(m); }
  fx.add(flare(p, 26 * (0.5 + u), 0x7ad020, 0.7 * (1 - u)));
}
export function nest(t, dt, bare) {
  if (!S || t === 0) S = open(bare);
  const { s, all, fx, at, ground, herd, spores, shots } = S, p = ship(t), next = ship(t + 0.05), aim = flyTo(s, p, next.clone().add(V().subVectors(next, p).multiplyScalar(20)), { roll: -0.25 });
  fx.traverse((o) => { if (o.material) { o.material.dispose(); o.geometry?.dispose?.(); } }); fx.clear();
  const b = t - CUTS[0], c = t - CUTS[1];
  herd.forEach((g) => { // they walk along the road, each pitched and rolled to the ground under it
    const x = -62 + 30 * g.herd + 9 * Math.max(0, t - 5), z = ROW + 1.5 * Math.sin(x / 16), pos = at(x, 0, z), f = at(x + 6, 0, ROW + 1.5 * Math.sin((x + 6) / 16)).sub(at(x - 6, 0, ROW + 1.5 * Math.sin((x - 6) / 16))).normalize(), side = at(x, 0, z + 4).sub(at(x, 0, z - 4)).normalize(), up = side.clone().cross(f).normalize();
    g.m.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.clone().cross(up).normalize(), up, f.clone().negate())); g.m.group.position.copy(pos);
    g.m.set({ walk: (9 * Math.max(0, t - 5)) / g.m.s + g.herd * 0.7, time: t + g.herd });
  });
  for (const g of all) {
    if (g.herd !== undefined) continue;
    const { id, m } = g;
    if (g.on) { const o = g.on.m.group; o.updateMatrixWorld(true); m.group.position.copy(o.localToWorld(V(0, 2.85, 0.9))); m.group.quaternion.copy(o.quaternion); m.group.updateMatrixWorld(true); }
    if (id === 'spitter') {
      const hinge = m.group.localToWorld(V(0, 3, 0)), d = m.group.worldToLocal(p.clone()).sub(m.group.worldToLocal(hinge.clone()));
      g.yaw += to(0, wrap(Math.atan2(-d.x, -d.z) - g.yaw), 2.7 * dt); g.pitch = to(g.pitch, Math.min(1.5, Math.max(0.2, Math.atan2(d.y, Math.hypot(d.x, d.z)))), 1.9 * dt);
      const fights = (t > 0.6 && t < 4.4 && !g.on) || t > CUTS[2] + 0.2, wait = g.next - t, wind = fights ? ease(1 - wait / 0.5) : 0, kick = clamp(1 - (t - g.fired) / 0.25);
      m.set({ yaw: g.yaw, pitch: g.pitch, charge: Math.max(wind * 0.9, kick * 0.7), open: Math.max(wind, kick), kick, time: t + g.x });
      if (fights && wait <= 0) { const o = m.parts.lift; o.updateWorldMatrix(true, false); const from = V(0, 0, -2.4).applyMatrix4(o.matrixWorld), dir = V(0, 0, -1).transformDirection(o.matrixWorld); shots.push({ p: from, d: dir, t, far: p.distanceTo(from) + 4 }); g.fired = t; g.next = t + 1.0; } else if (!fights) g.next = Math.max(g.next, t + 0.5);
      if (kick > 0.4) { const o = m.parts.lift; o.updateWorldMatrix(true, false); fx.add(flare(V(0, 0, -2).applyMatrix4(o.matrixWorld), 9 * kick, 0x9be23a, 0.8)); }
    } else {
      const at0 = { eggsac: 0.9, tallhive: 1.5, hive: 1.9 }[id], u = b - (at0 ?? 0), send = at0 === undefined || t > CUTS[1] + 0.5 ? 0 : u < 0 ? ease((u + 1.1) / 1.1) : 1 - ease((u - 1.3) / 0.7);
      m.set({ time: t + g.x * 0.1, send });
    }
  }
  spores.forEach((mesh, i) => { // three from each, up out of the mouth and away
    const g = all.find((q) => q.id === ['eggsac', 'tallhive', 'hive'][Math.floor(i / 3)]), u = b - ({ eggsac: 0.9, tallhive: 1.5, hive: 1.9 }[g.id]) - (i % 3) * 0.3;
    mesh.visible = u > 0 && b < CUTS[1] - CUTS[0] && b > 0; if (!mesh.visible) return;
    const top = g.m.group.position.clone().add(V(0, { eggsac: 3.4, tallhive: 6.2, hive: 4.3 }[g.id] * g.m.s, 0)), a = i * 2.2;
    mesh.position.copy(top).add(V(Math.sin(a) * 9 * u, 17 * u - 2 * u * u, Math.cos(a) * 7 * u + 6 * u)); mesh.rotation.set(u * 2, i + u, 0);
    fx.add(flare(mesh.position, 6, 0xff8a40, 0.5)); if (u < 0.5) fx.add(flare(top, 20 * (1 - u * 2), 0xff8a40, 0.6));
  });
  shots.forEach((q, i) => { const age = t - q.t, far = SPIT * age; if (far < q.far) gob(fx, q.p.clone().addScaledVector(q.d, far), q.d, i, t); else if ((far - q.far) / SPIT < 0.45) splash(fx, q.p.clone().addScaledVector(q.d, q.far), (far - q.far) / SPIT / 0.45, i); });
  const cx = -30 + 9 * Math.max(0, t - 5);
  const camera = t < CUTS[0] ? { eye: at(4 - 1.2 * t, 5.5, 38), aim: at(-1, 0, -14).setY(S.base + 15), fov: 60 }
    : t < CUTS[1] ? { eye: at(10 - 3 * b, 27, 2 - 2 * b), aim: at(6, 17, -66), fov: 60 }
      : t < CUTS[2] ? { eye: at(cx + 16 - 2 * c, 10, ROW + 25), aim: at(cx + 6 - 2 * c, 5, ROW), fov: 62 }
        : { eye: at(-8 + 8 * (t - CUTS[2]), 44, 62 - 8 * (t - CUTS[2])), aim: at(6, 2, -50), fov: 56 };
  drawFrame(s, aim, { dt, camera });
  gfx.render();
  return gfx.renderer.domElement.toDataURL('image/jpeg', 0.92);
}
