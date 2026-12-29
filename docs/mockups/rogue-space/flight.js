// The film's flight: down through the smoke, low along the shore, in at the nave's end and out of its broken side, round over
// the water as night comes, and a fight with rogue ships among the ribs. Everything is of the time alone.
import * as THREE from 'three';
import { U } from './look.js';
import { flare, rogue } from './ships.js';

export const FPS = 60, SECONDS = 33;
const mix = (a, b, t) => a + (b - a) * t, ease = (a, b, t) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const HOURS = { uHigh: [[0.075, 0.062, 0.06], [0.013, 0.015, 0.024]], uLowSky: [[0.34, 0.17, 0.085], [0.1, 0.057, 0.045]], uGlow: [[1.7, 0.66, 0.2], [0.12, 0.05, 0.03]], uSunTone: [[1.5, 0.62, 0.2], [0, 0, 0]], uUpper: [[0.42, 0.31, 0.25], [0.2, 0.21, 0.27]], uUnder: [[0.19, 0.13, 0.1], [0.06, 0.052, 0.055]] };
/** The hour set: 0 the low brown sun, 1 night by torches and slag. */
export function hour(n, sun) {
  for (const [k, [a, b]] of Object.entries(HOURS)) { const v = a.map((x, i) => mix(x, b[i], n)); U[k].value.setRGB(...v); }
  U.uSpace.value = 0; U.uShare.value = 0.92; U.uNight.value = n; U.uLamps.value = mix(0.6, 1.0, n); U.uHaze.value.set(mix(1 / 1050, 1 / 1500, n), 1 / 420, mix(0.0008, 0.0015, n)); U.uSunWay.value.y = mix(0.075, -0.05, ease(0, 0.7, n)); U.uSunWay.value.normalize();
  sun.color.setRGB(1, 0.5, 0.2); sun.intensity = 5.2 * (1 - ease(0, 0.6, n)) + 0.5 * n; if (n > 0.8) sun.color.setRGB(0.5, 0.6, 0.9);
}
/** Time and place: [t, x, y, z]. */
const WAY = [[-1, 560, 640, 2250], [0, 545, 590, 2110], [2.2, 500, 420, 1800], [4.4, 452, 205, 1500], [6.4, 410, 66, 1225], [8.2, 398, 46, 960], [9.8, 402, 54, 725], [11, 318, 74, 540], [12.1, 160, 84, 400], [13.2, 52, 82, 290], [14.6, 36, 84, 130], [16, 38, 90, -20], [17, 74, 92, -108], [18, 180, 86, -168], [19.4, 372, 72, -290], [20.8, 478, 84, -520], [22, 486, 98, -790], [23.1, 440, 96, -1000], [24.2, 318, 92, -1106], [25.6, 120, 90, -1130], [27, -86, 108, -1126], [28.2, -238, 172, -1100], [29.4, -355, 240, -990], [30.7, -392, 300, -790], [32, -340, 306, -560], [33.2, -245, 288, -350], [34.5, -120, 260, -140]];
const spline = (k) => (t) => { let i = 1; while (i < WAY.length - 3 && WAY[i + 1][0] < t) i++; const [p0, p1, p2, p3] = [WAY[i - 1], WAY[i], WAY[i + 1], WAY[i + 2]], h = p2[0] - p1[0], u = (t - p1[0]) / h, m1 = ((p2[k] - p0[k]) / (p2[0] - p0[0])) * h, m2 = ((p3[k] - p1[k]) / (p3[0] - p1[0])) * h, a = u * u, b = a * u; return (2 * b - 3 * a + 1) * p1[k] + (b - 2 * a + u) * m1 + (-2 * b + 3 * a) * p2[k] + (b - a) * m2; };
const X = [1, 2, 3].map(spline), at = (t) => new THREE.Vector3(...X.map((f) => f(t)));
/** The rogues: which, how far before (or behind) you on your own way in seconds, off to the side and up, when seen, and when it dies. */
const FOES = [
  { role: 'strafer', from: 19.6, to: 24.9, dies: 24.0, lead: 0.55, side: 9, up: 5, wag: 1.1 }, { role: 'dart', from: 20.2, to: 27.4, dies: 26.6, lead: 0.46, side: -9, up: 8, wag: 1.7 }, { role: 'dart', from: 20.6, to: 27.8, dies: 25.5, lead: 0.6, side: 11, up: -4, wag: 1.4 },
  { role: 'gunboat', from: 21.5, to: 28.6, dies: 28.1, lead: 0.72, side: -8, up: 15, wag: 0.5 }, { role: 'strafer', from: 23.5, to: 33, dies: null, lead: 0.6, side: 15, up: 12, wag: 0.8 }, { role: 'dart', from: 9, to: 14.4, dies: null, lead: 1.2, side: 12, up: 18, wag: 0.8 }, { role: 'dart', from: 9.3, to: 14.6, dies: null, lead: 1.4, side: 24, up: 24, wag: 0.8 },
];
const FIRE = [[20.9, 21.7], [22.3, 23.0], [23.3, 24.05], [24.7, 25.5], [25.9, 26.6], [27.0, 28.1]];
/** What happens, for the sound: [time, what, where]. */
export function happenings() {
  const list = [];
  for (const [a, b] of FIRE) for (let t = a; t < b; t += 0.12) list.push([t, 'fire']);
  for (const f of FOES) { if (f.dies) list.push([f.dies, 'burst', foeAt(f, f.dies), f.role]); if (f.from > 15) for (let t = f.from + 1.1; t < (f.dies ?? 31) - 0.2; t += 0.62) list.push([t, 'theirs', foeAt(f, t)]); }
  return list.sort((a, b) => a[0] - b[0]);
}
const frameAt = (t) => { const p = at(t), d = at(t + 0.05).sub(at(t - 0.05)).normalize(), r = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(); return { p, d, r, u: new THREE.Vector3().crossVectors(r, d) }; };
function foeAt(f, t) { const { p, r, u } = frameAt(Math.min(34, t + f.lead)); return p.addScaledVector(r, f.side * (0.35 + 0.65 * Math.sin(t * f.wag + f.lead * 9))).addScaledVector(u, f.up * (0.5 + 0.5 * Math.sin(t * f.wag * 1.3 + f.side))); }
export { at as pilotAt };

export function createFlight(scene) {
  const foes = FOES.map((f, i) => { const o = rogue(f.role, i + 1, f.role === 'gunboat' ? 1.8 : 2.1); o.visible = false; scene.add(o); return { ...f, o }; }), bursts = foes.filter((f) => f.dies).map((f) => { const g = new THREE.Group(), core = flare(1, 0xfff0c8, 3), ball = flare(1, 0xff7a24, 1), lobes = [0, 1, 2, 3, 4].map((i) => flare(1, i % 2 ? 0xff5a18 : 0xffa040, 1.1)); g.add(core, ball, ...lobes); g.visible = false; g.position.copy(foeAt(f, f.dies)); scene.add(g); return { f, g, core, ball, lobes, bits: Array.from({ length: 46 }, (_, i) => { const y = 1 - (2 * i + 1) / 46, a = i * 2.4, w = Math.sqrt(1 - y * y); return new THREE.Vector3(Math.cos(a) * w, y, Math.sin(a) * w).multiplyScalar((f.role === 'gunboat' ? 80 : 52) * (0.35 + 0.65 * (Math.abs(Math.sin(i * 12.9) * 43758.5) % 1))); }) }; });
  return {
    hide() { for (const f of foes) f.o.visible = false; for (const b of bursts) b.g.visible = false; },
    at(t) {
      const { p, d } = frameAt(t), ahead = at(t + 0.55), bits = [], before = at(t - 0.3).sub(at(t - 0.4)).normalize(), after = at(t + 0.45).sub(at(t + 0.35)).normalize(), bank = Math.max(-1.05, Math.min(1.05, (before.x * after.z - before.z * after.x) * -2.6));
      for (const f of foes) {
        f.o.visible = t > f.from && t < (f.dies ?? f.to); if (!f.o.visible) continue;
        const q = foeAt(f, t), v = foeAt(f, t + 0.06).sub(q).normalize(), w = foeAt(f, t + 0.35).sub(foeAt(f, t + 0.29)).normalize(); f.o.position.copy(q); f.o.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(q, q.clone().add(v), new THREE.Vector3(0, 1, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.max(-1, Math.min(1, (v.x * w.z - v.z * w.x) * -7))));
        if (f.from > 15) for (let s = f.from + 1.1; s < (f.dies ?? 31) - 0.2; s += 0.62) for (const k of [0, 0.09]) { const age = t - s - k; if (age < 0 || age > 0.9) continue; const a = foeAt(f, s + k), b = at(s + k + 0.5).add(new THREE.Vector3(Math.sin(s * 9) * 9, 4 + Math.cos(s * 7) * 6, Math.cos(s * 5) * 7)), way = b.sub(a).normalize(), from = a.addScaledVector(way, age * 260); if (from.distanceTo(p) > 26) bits.push({ a: from.clone(), b: from.clone().addScaledVector(way, 9), r: 0.3, color: 0xff6a30, k: 2.6 }); }
      }
      for (const [from, to] of FIRE) for (let s = from; s < to; s += 0.12) { const age = t - s; if (age < 0 || age > 0.5) continue; const w = frameAt(s), mark = foes.filter((f) => f.from < s && (f.dies ?? 99) > s - 0.05 && f.from > 15).sort((a, b) => (a.dies ?? 99) - (b.dies ?? 99))[0], to_ = mark ? foeAt(mark, Math.min(mark.dies ?? 99, s + 0.22)) : w.p.clone().addScaledVector(w.d, 200), side = Math.round((s - from) / 0.12) % 2 ? 1 : -1, a = w.p.clone().addScaledVector(w.r, side * 1.5), way = to_.sub(a).normalize(); const q = a.addScaledVector(way, 3 + age * 620); bits.push({ a: q.clone(), b: q.clone().addScaledVector(way, 10), r: 0.13, color: 0x9fe0ff, k: 2.6 }); }
      for (const b of bursts) { const age = t - b.f.dies; b.g.visible = age >= 0 && age < 1.6; if (!b.g.visible) continue; const near = ease(14, 75, b.g.position.distanceTo(p)), big = b.f.role === 'gunboat' ? 1.5 : 1; b.core.scale.setScalar(big * 34 * Math.max(0.01, 1 - age * 3.4)); b.ball.scale.setScalar(big * (16 + 44 * (1 - Math.exp(-age * 4)))); b.ball.material.opacity = near * Math.max(0, 1 - age / 1.1) ** 1.5; b.lobes.forEach((l, i) => { l.position.copy(b.bits[i]).multiplyScalar(0.34 * (1 - Math.exp(-age * 3))); l.scale.setScalar(big * (8 + 20 * (1 - Math.exp(-age * 5))) * (0.8 + 0.12 * i)); l.material.opacity = near * Math.max(0, 1 - age / (0.7 + 0.14 * i)) ** 1.3; }); for (const v of b.bits) { const q = b.g.position.clone().addScaledVector(v, (1 - Math.exp(-age * 2.4)) / 2.4 * 2.2).add(new THREE.Vector3(0, -9 * age * age, 0)); if (q.distanceTo(p) > 20) bits.push({ a: q, b: q.clone().addScaledVector(v, 0.13 * Math.exp(-age * 1.6)), r: 0.15 * big, color: age < 0.3 ? 0xffb060 : 0xff6a20, k: 2.6 * Math.max(0, 1 - age / 1.5) }); } }
      return { at: p, to: ahead.distanceTo(p) > 1 ? ahead : p.clone().add(d), roll: bank, night: ease(13.5, 21.5, t), bits, boost: t > 17.6 && t < 19.4 ? 1 : 0, fov: 70 + 9 * (ease(17.6, 18.2, t) - ease(19.2, 20, t)) };
    },
  };
}
