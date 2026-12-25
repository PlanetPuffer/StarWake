// The chosen Ironmaw at its work, for the film: a saw spun up, let go of, flown out and caught; then the bow open, the
// furnace brightening, and what it swallowed thrown out molten. `attack.set(t)` stands everything at second `t`.
import * as THREE from 'three';
import { drawn } from './build.js';
import { SAW, hub, pivot, sawArm, sawBlade } from './chosen.js';

export const LONG = 16;
const UNIT = 10, MAW = new THREE.Vector3(0, 0, -72), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const clamp = (v) => Math.min(1, Math.max(0, v));
const span = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const rnd = (i, s = 0) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
const world = (p) => new THREE.Vector3(...p).multiplyScalar(UNIT);

/** A soft round glow, its middle white. */
function soft() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [[0, 1], [0.25, 0.7], [0.6, 0.18], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
/** Molten metal's colour as it cools: white gold, orange, a dull red. */
function cooling(out, k) {
  const at = [[0, 1.5, 0.95, 0.3], [0.25, 1.3, 0.42, 0.03], [0.6, 0.8, 0.13, 0.01], [1, 0.14, 0.015, 0.005]];
  let i = 0;
  while (i < at.length - 2 && k > at[i + 1][0]) i++;
  const f = clamp((k - at[i][0]) / (at[i + 1][0] - at[i][0]));
  return out.setRGB(...[1, 2, 3].map((c) => at[i][c] + (at[i + 1][c] - at[i][c]) * f));
}
const glowing = (o = {}) => ({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, ...o });

/** `group`: the ship's; `ship(open)`: its hull without saws and arms, as geometry; `paint(kitGeometry)`, `material`. */
export function createAttack({ group, ship, paint, material }) {
  const part = (draw) => { const m = new THREE.Mesh(paint(drawn('v2', 0, { only: draw }).geo), material); m.frustumCulled = false; return m; };
  const hull = new THREE.Mesh(ship(0), material);
  hull.frustumCulled = false;
  group.add(hull);
  const blade = part((k) => sawBlade(k, [0, 0, 0]));
  const sides = [1, -1].map((s) => {
    const at = world(pivot(s)), arm = new THREE.Group(), grips = [1, 0.5, 0].map((g) => part((k) => sawArm(k, s, g)));
    arm.position.copy(at);
    for (const m of grips) { m.position.copy(at).negate(); arm.add(m); }
    group.add(arm);
    const disc = s > 0 ? blade : new THREE.Mesh(blade.geometry, material);
    disc.frustumCulled = false;
    group.add(disc);
    return { s, at, arm, grips, disc };
  });
  /** Where saw `side`'s hub is with its arm swung `a`, and the turn that takes. */
  const seat = (side, a) => {
    const q = new THREE.Quaternion().setFromAxisAngle(Y, -side.s * SAW.swing * a);
    const dock = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Y, side.s * SAW.toe));
    return { pos: world(hub(side.s)).sub(side.at).applyQuaternion(q).add(side.at), q, dock };
  };

  const sprite = soft();
  const glow = (color, size) => { const m = new THREE.Sprite(new THREE.SpriteMaterial(glowing({ map: sprite, color }))); m.scale.setScalar(size); m.visible = false; group.add(m); return m; };
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(glowing()), 90);
  const molten = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(glowing()), 560);
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x6d655c, roughness: 1, flatShading: true }), 46);
  for (const m of [sparks, molten, rocks]) { m.frustumCulled = false; group.add(m); }
  const heart = glow(0xff7a1e, 60), jet = Array.from({ length: 44 }, () => glow(0xff5a08, 20)), wake = Array.from({ length: 20 }, () => glow(0x9fb4d8, 9));
  const light = new THREE.PointLight(0xff6a18, 0, 220, 1);
  light.position.set(0, 0, -75);
  group.add(light);

  // The flight: out ahead and wide of the bow, round in front of where you stand, and home from outboard.
  const home = seat(sides[0], 1).pos;
  const path = new THREE.CatmullRomCurve3([home, ...[[115, 8, -40], [132, 14, -130], [112, 4, -205], [66, -10, -238], [46, -8, -190], [76, 8, -110], [118, 10, -5], [108, 2, 30]].map((p) => new THREE.Vector3(...p)), home], false, 'centripetal');
  const flat = new THREE.Quaternion().setFromUnitVectors(X, new THREE.Vector3(0.35, 0.86, -0.36).normalize());
  const along = (u) => path.getPointAt(clamp(u));

  // The spit: it leaves the dock forward, then loops high and wide and falls back, as off a sun: each loop a braid of
  // fine strands with clots running along it.
  const ARCS = [[[0, 40, -120], [30, 135, -110], [70, -5, -190], 0], [[60, 20, -110], [185, 70, -100], [120, -25, -200], 0.15], [[-20, 30, -130], [-95, 85, -150], [10, -20, -215], 0.3], [[30, -30, -120], [115, -95, -110], [145, 0, -235], 0.45], [[0, 45, -140], [95, 90, -195], [125, -15, -285], 0.6]];
  const SIDES = 5, LONGWAYS = 90;
  const arcs = ARCS.flatMap(([a, b, c, wait], n) => Array.from({ length: 4 }, (_, strand) => {
    const path3 = new THREE.CubicBezierCurve3(MAW.clone(), ...[a, b, c].map((p) => new THREE.Vector3(...p).add(MAW)));
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
      const u = i / 23, turn = u * 14 + strand * 1.7 + n, spread = 9 * Math.sin(Math.PI * u) * (strand ? 1 : 0.3);
      return path3.getPointAt(u).add(new THREE.Vector3(Math.cos(turn), Math.sin(turn), Math.sin(turn * 0.7)).multiplyScalar(spread + 3 * (rnd(i, n * 7 + strand) - 0.5)));
    }));
    const thick = strand ? 0.6 : 1.4, g = new THREE.TubeGeometry(curve, LONGWAYS, thick, SIDES), p = g.attributes.position, color = new Float32Array(p.count * 3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { // ragged: it swells and thins along its length
      const ring = Math.floor(i / (SIDES + 1)), mid = curve.getPointAt(ring / LONGWAYS);
      v.fromBufferAttribute(p, i).sub(mid).multiplyScalar((0.3 + 1.6 * rnd(Math.floor(ring / 3), n + strand) ** 2) * (1.5 - ring / LONGWAYS)).add(mid);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial(glowing({ vertexColors: true, side: THREE.DoubleSide })));
    m.frustumCulled = false;
    group.add(m);
    return { m, curve, wait: wait + strand * 0.03, color, strand };
  }));
  const clots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial(glowing()), 200);
  clots.frustumCulled = false;
  group.add(clots);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
  const put = (mesh, i, pos, q, size, color) => { mesh.setMatrixAt(i, M.compose(pos, q, size)); if (color) mesh.setColorAt(i, color); };
  const none = new THREE.Vector3();

  function set(t) {
    // The bow: shut, open for the pull, the spit, then slammed.
    const open = Math.round((t < 9.2 ? 0 : t < 10.4 ? smooth(span(t, 9.2, 10.4)) : 1 - span(t, 14.5, 14.72)) * 24) / 24;
    hull.geometry = ship(open);

    // The saws. Its right one is thrown: spun up, swung out, let go, flown, caught, swung home.
    const spin = (s) => 1.2 * t + (s > 0 ? 34 * Math.max(0, Math.min(t, 8) - 1.2) ** 2 / (2 * 1.4) * (t < 2.6 ? 1 : 0) + (t >= 2.6 ? 34 * 0.7 + 34 * (Math.min(t, 8) - 2.6) + 34 * 0.6 * (1 - (1 - span(t, 8, 9.4)) ** 2) : 0) : 0);
    const armed = smooth(span(t, 2.5, 3.2)) - smooth(span(t, 8.35, 9.2)) + (t > 8 && t < 8.35 ? 0.16 * Math.sin(Math.PI * span(t, 8, 8.35)) : 0);
    const grip = t < 3.2 ? 1 : t < 8 ? 1 - span(t, 3.2, 3.36) : span(t, 8, 8.1);
    const flying = t >= 3.2 && t < 8, u = span(t, 3.2, 8);
    for (const side of sides) {
      const a = side.s > 0 ? armed : 0, g = side.s > 0 ? grip : 1, { pos, q, dock } = seat(side, a);
      side.arm.quaternion.copy(q);
      side.grips.forEach((m, i) => { m.visible = i === (g > 0.75 ? 0 : g > 0.25 ? 1 : 2); });
      const axis = new THREE.Quaternion().setFromAxisAngle(X, spin(side.s));
      if (side.s > 0 && flying) {
        const v = 0.55 * u + 0.45 * smooth(u), lay = smooth(clamp(Math.min(u / 0.14, (1 - u) / 0.16)));
        side.disc.position.copy(along(v));
        side.disc.quaternion.copy(dock).slerp(flat, lay).multiply(axis);
      } else { side.disc.position.copy(pos); side.disc.quaternion.copy(dock).multiply(axis); }
    }
    // Its wake: a faint trail behind the flying blade, so its curve can be read.
    wake.forEach((w, i) => {
      const v = 0.55 * u + 0.45 * smooth(u) - 0.004 * (i + 2);
      w.visible = flying && v > 0.01;
      if (!w.visible) return;
      w.position.copy(along(v));
      w.material.opacity = 0.085 * (1 - i / wake.length);
      w.scale.setScalar(16 - i * 0.55);
    });
    // Sparks: off the rim as it spins up, at the jaws as they let go and catch.
    const at = seat(sides[0], armed).pos;
    for (let i = 0; i < 90; i++) {
      const rim = i < 50, born = rim ? 1.6 + rnd(i, 1) * 1.6 : i < 70 ? 3.2 : 8, age = t - born, life = rim ? 0.35 : 0.5;
      if (age < 0 || age > life) { put(sparks, i, none, Q.identity(), none.clone(), C.set(0)); continue; }
      const a = rnd(i, 2) * Math.PI * 2;
      const from = rim ? at.clone().add(new THREE.Vector3(0, Math.sin(a) * 30, Math.cos(a) * 30)) : at.clone();
      const v = rim ? new THREE.Vector3((rnd(i, 3) - 0.3) * 30, Math.cos(a) * 80, -Math.sin(a) * 80) : new THREE.Vector3(rnd(i, 3) - 0.5, rnd(i, 4) - 0.5, rnd(i, 5) - 0.5).multiplyScalar(110);
      P.copy(from).addScaledVector(v, age);
      Q.setFromUnitVectors(Y, v.normalize());
      put(sparks, i, P, Q, S.set(0.5, 7 * (1 - age / life), 0.5), cooling(C, age / life * 0.5));
    }
    // The pull: broken rock drawn into the dock.
    for (let i = 0; i < 46; i++) {
      const born = 9.4 + rnd(i, 11) * 1.6, k = (t - born) / 1.1;
      if (k < 0 || k > 1) { put(rocks, i, none, Q.identity(), none.clone()); continue; }
      const from = new THREE.Vector3((rnd(i, 12) - 0.5) * 240, (rnd(i, 13) - 0.5) * 130, -210 - rnd(i, 14) * 130);
      P.copy(from).lerp(MAW, k * k).addScaledVector(new THREE.Vector3((rnd(i, 15) - 0.5) * 20, 0, 0), Math.sin(Math.PI * k));
      Q.setFromEuler(new THREE.Euler(k * 7 * rnd(i, 16), k * 5, k * 3));
      put(rocks, i, P, Q, S.setScalar((4 + 9 * rnd(i, 17)) * (1 - 0.6 * k)));
    }
    // The furnace brightens, then throws.
    const charge = smooth(span(t, 11, 12.3)) * (1 - smooth(span(t, 13.9, 14.6))), beat = 1 + 0.12 * Math.sin(t * 34) * charge;
    heart.visible = charge > 0.02;
    heart.position.copy(MAW);
    heart.scale.setScalar(18 + 30 * charge * beat);
    heart.material.color.setRGB(1.1 * charge, 0.36 * charge, 0.05 * charge);
    light.intensity = 55 * open + 80 * charge;
    const flung = (arc) => clamp((t - 12.2 - arc.wait) / 2.1);
    for (const arc of arcs) {
      const k = flung(arc), head = clamp(k * 1.8), tail = clamp(k * 1.6 - 0.62), per = SIDES * 6;
      arc.m.visible = k > 0 && k < 1;
      if (!arc.m.visible) continue;
      arc.m.geometry.setDrawRange(Math.floor(tail * LONGWAYS) * per, Math.max(0, Math.floor(head * LONGWAYS) - Math.floor(tail * LONGWAYS)) * per);
      for (let i = 0; i < arc.color.length / 3; i++) { const u2 = Math.floor(i / (SIDES + 1)) / LONGWAYS; cooling(C, clamp(0.12 + k * 0.55 + (head - u2) * 0.6)).multiplyScalar(arc.strand ? 0.75 : 0.95).toArray(arc.color, i * 3); }
      arc.m.geometry.attributes.color.needsUpdate = true;
    }
    for (let i = 0; i < 200; i++) {
      const arc = arcs[(i % ARCS.length) * 4], k = flung(arc), u2 = clamp(k * 1.8) - rnd(i, 31) * 0.7;
      if (k <= 0 || k >= 1 || u2 <= 0.02) { put(clots, i, none, Q.identity(), none.clone(), C.set(0)); continue; }
      P.copy(arc.curve.getPointAt(u2)).add(new THREE.Vector3(rnd(i, 32) - 0.5, rnd(i, 33) - 0.5 - 1.4 * rnd(i, 35) * k, rnd(i, 34) - 0.5).multiplyScalar(34 * k + 6));
      put(clots, i, P, Q.identity(), S.setScalar((0.6 + 2.6 * rnd(i, 36) ** 3) * (1 - k * 0.6)), cooling(C, clamp(k * 0.8 + 0.1)));
    }
    for (let i = 0; i < 560; i++) {
      const born = 12.25 + rnd(i, 21) ** 1.3 * 1.5, age = t - born, life = 0.9 + rnd(i, 22) * 0.9;
      if (age < 0 || age > life) { put(molten, i, none, Q.identity(), none.clone(), C.set(0)); continue; }
      const wide = rnd(i, 26) < 0.75 ? 0.14 : 0.45;
      const v = new THREE.Vector3((rnd(i, 23) - 0.5) * wide, (rnd(i, 24) - 0.5) * wide, -1).normalize().multiplyScalar(170 + 150 * rnd(i, 27));
      // Out of the mouth straight, then bent round toward you.
      P.copy(MAW).addScaledVector(v, age);
      P.x += 115 * age * age + 6 * Math.sin(age * 5 + i);
      P.y += 6 * Math.cos(age * 4 + i * 1.7);
      v.x += 230 * age;
      Q.setFromUnitVectors(Y, v.normalize());
      const size = (0.45 + 2.2 * rnd(i, 28) ** 4) * (1 - 0.5 * age / life);
      put(molten, i, P, Q, S.set(size, size * 3.6, size), cooling(C, age / life));
    }
    jet.forEach((j, i) => {
      const born = 12.2 + (i / jet.length) * 1.5, age = t - born;
      j.visible = age > 0 && age < 1;
      if (!j.visible) return;
      j.position.copy(MAW).add(new THREE.Vector3(115 * age * age + Math.sin(i * 2.1) * 26 * age, Math.cos(i * 1.3) * 22 * age, -240 * age));
      j.scale.setScalar(12 + 40 * age);
      cooling(j.material.color, age).multiplyScalar(0.09 * (1 - age));
    });
    for (const m of [sparks, molten, rocks, clots]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    material.userData.u.uWindow.value = open > 0.02 ? 0.6 + 0.9 * charge * beat : 0;
    material.userData.u.uFire.value = 1.15 + 0.9 * charge;
    return { open, charge };
  }
  return { set };
}
