// The chosen Ironmaw at its work, for the film: a saw spun up, let go of, flown out and caught; then the bow open, the
// furnace brightening, and what it swallowed thrown out molten. `attack.set(t)` stands everything at second `t`.
import * as THREE from 'three';
import { drawn } from './build.js';
import { SAW, hub, pivot, sawArm, sawBlade, sawEdges } from './chosen.js';

export const LONG = 16;
const UNIT = 10, MAW = new THREE.Vector3(0, 0, -72), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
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
  const blade = part((k) => sawBlade(k, [0, 0, 0], { edges: false }));
  // The cutting edges: dull steel until the cutter spins up, then running hot.
  const edge = part((k) => sawEdges(k, [0, 0, 0])).geometry;
  const hot = [0, 1].map(() => new THREE.MeshStandardMaterial({ color: 0x6d737c, metalness: 0.4, roughness: 0.5, emissive: 0x000000 }));
  const sides = [1, -1].map((s) => {
    const at = world(pivot(s)), arm = new THREE.Group(), grips = [1, 0.5, 0].map((g) => part((k) => sawArm(k, s, g)));
    arm.position.copy(at);
    for (const m of grips) { m.position.copy(at).negate(); arm.add(m); }
    group.add(arm);
    const disc = s > 0 ? blade : new THREE.Mesh(blade.geometry, material);
    disc.frustumCulled = false;
    disc.add(new THREE.Mesh(edge, hot[s > 0 ? 0 : 1]));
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
  const rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x6d655c, roughness: 1, flatShading: true }), 46);
  for (const m of [sparks, rocks]) { m.frustumCulled = false; group.add(m); }
  const heart = glow(0xff7a1e, 60), wake = Array.from({ length: 20 }, () => glow(0x9fb4d8, 9));
  const light = new THREE.PointLight(0xff6a18, 0, 220, 1);
  light.position.set(0, 0, -75);
  group.add(light);

  // The flight: out ahead and wide of the bow, round in front of where you stand, and home from outboard.
  const home = seat(sides[0], 1).pos;
  const path = new THREE.CatmullRomCurve3([home, ...[[115, 8, -40], [132, 14, -130], [112, 4, -205], [66, -10, -238], [46, -8, -190], [76, 8, -110], [118, 10, -5], [108, 2, 30]].map((p) => new THREE.Vector3(...p)), home], false, 'centripetal');
  const flat = new THREE.Quaternion().setFromUnitVectors(X, new THREE.Vector3(0.35, 0.86, -0.36).normalize());
  const along = (u) => path.getPointAt(clamp(u));

  // The spit: one heavy burst. A white-hot core leaves the dock and breaks into ragged gobs that cool from white to
  // orange to dark red; three broad arcs of the same leap high, fall back as off a sun; a little spray.
  const lump = (seed) => {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3();
    const crust = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const bump = 0.55 + 0.5 * rnd(Math.round(v.x * 40) + 97 * Math.round(v.y * 40) + 991 * Math.round(v.z * 40), seed) + 0.25 * Math.sin(5 * v.x + seed) * Math.cos(4 * v.y);
      p.setXYZ(i, v.x * bump, v.y * bump, v.z * bump);
      crust.fill(Math.min(1.5, Math.max(0.35, 1.9 - 1.25 * bump)), i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(crust, 3));
    return g;
  };
  const LUMPS = 4, PER = 200;
  const gobs = Array.from({ length: LUMPS }, (_, n) => {
    const m = new THREE.InstancedMesh(lump(n + 1), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }), PER);
    m.frustumCulled = false;
    group.add(m);
    return m;
  });
  const flare = Array.from({ length: 90 }, () => glow(0xff5a0a, 40));
  const ARCS = [[[0, 40, -110], [35, 125, -115], [75, 0, -185], 12.55], [[30, 25, -125], [95, 90, -140], [85, -30, -215], 12.75], [[15, -35, -125], [55, -90, -150], [90, -15, -245], 12.95]]
    .map(([a, b, c, born]) => ({ born, curve: new THREE.CubicBezierCurve3(MAW.clone(), ...[a, b, c].map((p) => new THREE.Vector3(...p).add(MAW))) }));
  /** White hot, orange, then a dull dark red that still shows against space. */
  const molt = (out, k) => {
    const at = [[0, 1.5, 1.2, 0.65], [0.16, 1.35, 0.6, 0.06], [0.4, 0.95, 0.19, 0.01], [0.7, 0.42, 0.035, 0.005], [1, 0.16, 0.01, 0.004]];
    let i = 0;
    while (i < at.length - 2 && k > at[i + 1][0]) i++;
    const f = clamp((k - at[i][0]) / (at[i + 1][0] - at[i][0]));
    return out.setRGB(...[1, 2, 3].map((c) => at[i][c] + (at[i + 1][c] - at[i][c]) * f));
  };
  /** Every gob there is at second `t`: where, how big, how far cooled, and which way it is going. */
  function burst(t, each) {
    for (let i = 0; i < 280; i++) { // the core, then the gobs it breaks into
      const born = 12.25 + 1.35 * (i / 280), age = t - born, life = 1.25 + 0.8 * rnd(i, 22);
      if (age < 0 || age > life) continue;
      const big = rnd(i, 21) ** 3, wide = 0.05 + 0.34 * rnd(i, 26) ** 2, speed = 130 + 120 * rnd(i, 27);
      const p = MAW.clone().addScaledVector(new THREE.Vector3((rnd(i, 23) - 0.5) * wide, (rnd(i, 24) - 0.5) * wide, -1).normalize(), speed * age);
      p.x += 70 * age * age; // bent round toward you
      p.x += (rnd(i, 28) - 0.5) * 16; p.y += (rnd(i, 29) - 0.5) * 16;
      const near = clamp(1 - age / 0.3), way = p.clone().sub(MAW).add(new THREE.Vector3(70 * age * age, 0, 0)).normalize();
      each(p, (3.2 + 10 * big) * (1 - 0.45 * age / life) * (1 + 0.35 * near), clamp((age / life) * 1.15 - 0.12 * (1 - big)), i, way);
    }
    ARCS.forEach((arc, n) => {
      const k = (t - arc.born) / 2.0;
      if (k <= 0 || k >= 1) return;
      const head = clamp(k * 1.7), tail = clamp(k * 1.5 - 0.5);
      for (let i = 0; i < 110; i++) {
        const u = tail + (head - tail) * ((i + rnd(i, n + 41) * 0.8) / 110), j = 280 + n * 110 + i;
        const p = arc.curve.getPointAt(clamp(u)), loose = 6 + 30 * (head - u) * k;
        p.x += (rnd(j, 42) - 0.5) * loose; p.y += (rnd(j, 43) - 0.5) * loose - 26 * (head - u) * k * k; p.z += (rnd(j, 44) - 0.5) * loose;
        const swell = 0.25 + 1.15 * rnd(Math.floor(u * 9), n) ** 1.5 + 0.7 * rnd(j, 45) ** 4;
        each(p, 8.4 * swell * (1.2 - 0.6 * u) * (1 - 0.35 * k), clamp(k * 0.7 + (head - u) * 0.75), j, arc.curve.getTangentAt(clamp(u)));
      }
    });
    for (let i = 0; i < 90; i++) { // a little spray
      const born = 12.3 + 1.3 * rnd(i, 51), age = t - born, life = 0.7 + 0.6 * rnd(i, 52);
      if (age < 0 || age > life) continue;
      const p = MAW.clone().addScaledVector(new THREE.Vector3(rnd(i, 53) - 0.5, rnd(i, 54) - 0.5, -0.8).normalize(), 190 * age);
      p.x += 60 * age * age;
      each(p, 1 + 1.4 * rnd(i, 55), clamp(age / life), 610 + i, p.clone().sub(MAW).normalize());
    }
  }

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
    // The thrown one's edges run hot from spin-up until a while after it is home.
    const heat = smooth(span(t, 1.4, 3.0)) * (1 - smooth(span(t, 8.1, 9.8)));
    hot[0].emissive.setRGB(1.35 * heat, 0.27 * heat * heat, 0.01 * heat);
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
      const from = rim ? at.clone().add(new THREE.Vector3(0, Math.sin(a) * 22, Math.cos(a) * 22)) : at.clone();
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
      put(rocks, i, P, Q, S.setScalar((7 + 14 * rnd(i, 17)) * (1 - 0.6 * k)));
    }
    // The furnace brightens, then throws.
    const charge = smooth(span(t, 11, 12.3)) * (1 - smooth(span(t, 13.9, 14.6))), beat = 1 + 0.12 * Math.sin(t * 34) * charge;
    heart.visible = charge > 0.02;
    heart.position.copy(MAW);
    heart.scale.setScalar(18 + 30 * charge * beat);
    heart.material.color.setRGB(0.75 * charge, 0.22 * charge, 0.03 * charge);
    light.intensity = 55 * open + 80 * charge;
    const used = [0, 0, 0, 0];
    let glows = 0;
    burst(t, (p, size, k, i, way) => {
      const n = i % LUMPS;
      if (used[n] >= PER) return;
      // Drawn out along its flight, rolling as it goes.
      Q.setFromUnitVectors(Z, way).multiply(new THREE.Quaternion().setFromAxisAngle(Z, i * 2.3 + t * (1 + rnd(i, 61) * 3)));
      put(gobs[n], used[n]++, p, Q, S.set(size * 0.85, size * (0.6 + 0.4 * rnd(i, 62)), size * 2.1), molt(C, k));
      if (i % 7 === 0 && k < 0.55 && glows < flare.length) {
        const g = flare[glows++];
        g.visible = true;
        g.position.copy(p);
        g.scale.setScalar(size * 3.6);
        molt(g.material.color, k).multiplyScalar(0.055 * (1 - k));
      }
    });
    gobs.forEach((m, n) => { m.count = used[n]; });
    for (let i = glows; i < flare.length; i++) flare[i].visible = false;
    for (const m of [sparks, rocks, ...gobs]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    material.userData.u.uWindow.value = open > 0.02 ? 0.6 + 0.9 * charge * beat : 0;
    material.userData.u.uFire.value = 1.15 + 0.9 * charge;
    return { open, charge };
  }
  return { set };
}
