// The fights of the film: the rogues you meet (flight.js FOES), your shots and theirs, and what is left of one shot down.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { FOES, firing, foeAt, pilotAt } from './flight.js';
import { flare, rogue } from './ships.js';

const EVERY = 0.075, UP = new THREE.Vector3(0, 1, 0);
export function fight() {
  const group = new THREE.Group(), foes = FOES.map((f) => {
    const ship = rogue(f.role, f.seed, 3, 0x26272d, 0.15), r = createRng(f.seed), flash = flare(1, 0xffb070, 3), ball = flare(1, 0xff5a20, 1.6), bits = Array.from({ length: 46 }, () => ({ v: new THREE.Vector3(r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)).normalize().multiplyScalar(r.range(10, 60)), l: r.range(0.5, 1.4), hot: r.chance(0.6) }));
    const burn = flare(3.2, 0xff8030, 2.4); burn.position.set(0, 0, 4.4); ship.add(burn); group.add(ship, flash, ball); return { f, ship, flash, ball, bits };
  });
  /** All of it at time `t` of the film; the streaks of light it needs go into `out`. */
  function set(t, out) {
    for (const { f, ship, flash, ball, bits } of foes) {
      const alive = t >= f.from && t < (f.shot ?? f.to), since = f.shot ? t - f.shot : -1; ship.visible = alive; flash.visible = ball.visible = since >= 0 && since < 0.8;
      if (alive) { const p = foeAt(f, t), q = foeAt(f, t + 0.06), a = foeAt(f, t + 0.3).sub(foeAt(f, t + 0.24)), b = q.clone().sub(p), lean = THREE.MathUtils.clamp((b.x * a.z - b.z * a.x) * -0.35, -1, 1); ship.position.copy(p); ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, q, UP)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), lean)); }
      if (since >= 0 && since < 1.5) {
        const p = foeAt(f, f.shot), go = foeAt(f, f.shot).sub(foeAt(f, f.shot - 0.1)).multiplyScalar(4); p.addScaledVector(go, since * 0.6); flash.position.copy(p); ball.position.copy(p); flash.scale.setScalar(30 * Math.max(0.01, 1 - since * 2.6)); ball.scale.setScalar(14 + 46 * Math.min(1, since * 2.4) * Math.max(0, 1 - since / 0.8)); ball.material.opacity = Math.max(0, 1 - since / 0.8);
        for (const s of bits) { if (since > s.l) continue; const w = (x) => p.clone().addScaledVector(s.v, x * (1 - 0.3 * x)); out.push({ a: w(since), b: w(since + 0.07), r: s.hot ? 0.3 : 0.18, color: s.hot ? 0xff9a40 : 0xffe2b8, k: 3 * (1 - since / s.l) }); }
      }
      // Its own fire: short bursts, ahead of you, then past you.
      if (f.fires) for (let n = Math.ceil((t - 0.7) / 0.16); n * 0.16 <= t; n++) { const s = n * 0.16; if (s < f.fires || s > (f.shot ?? f.to) - 0.8 || n % 7 > 3) continue; const a = foeAt(f, s), b = pilotAt(s + 0.6).add(new THREE.Vector3(6 * Math.sin(n * 2.1), 3 + 3 * Math.cos(n * 1.3), 0)), u = (t - s) / 0.6; if (u < 0.8) out.push({ a: a.clone().lerp(b, u), b: a.clone().lerp(b, u + 0.05), r: 0.24, color: 0xff6a30, k: 2.6 }); }
    }
    // Yours: two at a time, at where it will be.
    for (let n = Math.ceil((t - 0.3) / EVERY); n * EVERY <= t; n++) {
      const s = n * EVERY, f = firing(s); if (!f) continue;
      const near = s + 0.26 > f.shot - 0.3, from = pilotAt(s), way = pilotAt(s + 0.1).sub(from).normalize(), side = new THREE.Vector3().crossVectors(way, UP).normalize(), a = from.addScaledVector(side, n % 2 ? 1.6 : -1.6).addScaledVector(way, 3), b = foeAt(f, s + 0.26).add(new THREE.Vector3(Math.sin(n * 3.1), Math.cos(n * 2.3), 0).multiplyScalar(near ? 1 : 5)), u = (t - s) / 0.26, long = 9 / a.distanceTo(b);
      out.push({ a: a.clone().lerp(b, u), b: a.clone().lerp(b, u + long), r: 0.14, color: 0x7fe0ff, k: 4 });
    }
  }
  return { group, set };
}
