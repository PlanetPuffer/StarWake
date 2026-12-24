// The film of the pieces, by the rule tried in the sim: a gunboat under your guns loses its left engine and from then on
// turns at half its rate, no slower along its line, then its forward turret, whose turn to fire stays silent.
import * as THREE from 'three';
import { restState } from '../../../src/gen/shipkit/motion.js';

export const SECONDS = 9;
const ENGINE_OFF = 3.0, TURRET_OFF = 6.1; // your fire is on each for the 1.75 s before
const clamp01 = (v) => Math.min(1, Math.max(0, v)), ease = (v) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
const hash = (n) => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };

function softDot() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = 64;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 8; i++) r.addColorStop(i / 8, `rgba(255,255,255,${((1 - i / 8) ** 2.4).toFixed(3)})`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** The film's scene in `group`: `at(t)` stands it at `t` seconds. `make` is look.js `redrawn`. */
export function createFilm({ group, camera, make, pieceOf }) {
  const ship = make('gunboat', { side: 'compact' }), { moves, geometry, parts, material } = ship.userData, map = softDot();
  const root = new THREE.Group();
  root.add(ship);
  group.add(root);
  // The two pieces, each its own body once it is off, in the paint of a ship that stands still.
  const still = make('gunboat', { side: 'compact' }).userData.material;
  const piece = (name, off, drift, spin) => {
    const k = parts.findIndex((p) => p.name === name), mesh = new THREE.Mesh(pieceOf(geometry, parts, k), still), middle = new THREE.Vector3();
    mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox.getCenter(middle);
    mesh.geometry.translate(...middle.toArray().map((v) => -v));
    mesh.frustumCulled = false;
    root.add(mesh);
    return { name, off, drift, spin, mesh, from: new THREE.Vector3(...parts[k].at).add(middle) };
  };
  const pieces = [piece('engine-left', ENGINE_OFF, [-3.4, -0.9, 3.2], [0.7, 1.3, 1.9]), piece('turret0', TURRET_OFF, [-0.9, 3.6, 1.8], [2.4, 0.8, 1.5])];
  const sprites = Array.from({ length: 150 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.visible = false; group.add(s); return s; });
  const bolt = (color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.7), new THREE.MeshBasicMaterial({ color })); m.visible = false; group.add(m); return m; };
  const mine = Array.from({ length: 12 }, () => bolt(new THREE.Color(0.7, 2.2, 3.2))), theirs = Array.from({ length: 2 }, () => bolt(new THREE.Color(3.4, 0.5, 0.35)));
  let used = 0;
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _to = new THREE.Vector3(), _eye = new THREE.Vector3();
  function puff(at, size, color, alpha, glow) {
    const s = sprites[used++];
    if (!s) return;
    s.visible = true;
    s.position.copy(at);
    s.scale.setScalar(size);
    s.material.color.set(color);
    s.material.opacity = alpha;
    s.material.blending = glow ? THREE.AdditiveBlending : THREE.NormalBlending;
  }
  const state = restState();
  function stand(t) { // where the ship is, how it lies
    const since = t - ENGINE_OFF, limp = ease(since / 0.9), knock = since > 0 ? clamp01(1 - since / 1.4) : 0;
    const swing = Math.sin(1.7 * Math.min(t, ENGINE_OFF) + 0.85 * Math.max(0, since)); // it weaves as it fights: at half the rate once the engine is gone
    root.position.set(0.8 * swing, Math.sin(t * 0.8) * 0.25 - limp * 0.4, 0);
    root.rotation.set(0.03 * Math.sin(t * 1.1), 0.3 * swing + knock * 0.25 * Math.sin(since * 5), -0.2 * swing + limp * (0.1 + 0.03 * Math.sin(t * 3.1)), 'YXZ');
    root.updateMatrixWorld(true);
  }
  function hits(t, n, { off, from }) { // your bolts, onto the piece until it breaks
    mine.forEach((m, i) => {
      if (i % 2 !== n) return;
      const every = 0.9, flight = 0.24, first = off - 1.75, age = (((t - first - (i / mine.length) * every) % every) + every) % every, start = t - age;
      if (start < first || start + flight > off + 0.02 || age > flight + 0.2) return;
      _to.copy(from);
      _to.x += (hash(i) - 0.5) * 0.7;
      _to.y += (hash(i + 9) - 0.5) * 0.5;
      root.localToWorld(_to);
      _a.copy(camera.position);
      _a.x += i % 4 < 2 ? 1.4 : -1.4;
      _a.y -= 1.5;
      m.visible = age < flight;
      if (m.visible) { m.position.lerpVectors(_a, _to, age / flight); m.lookAt(_to); return; }
      const f = (age - flight) / 0.2;
      puff(_to, 1.3 + f * 1.6, 0xbfe6ff, 0.8 * (1 - f), true);
      for (let j = 0; j < 3; j++) puff(_b.set(hash(i * 7 + j) - 0.5, hash(i * 5 + j) - 0.2, hash(i * 3 + j) - 0.2).multiplyScalar(5 * f).add(_to), 0.2, 0xffd9a0, 1 - f, true);
    });
  }
  function burst(t, { off, from }, big) { // its flash, its sparks
    const f = (t - off) / 0.55, g = (t - off) / 1.3;
    if (f < 0) return;
    root.localToWorld(_to.copy(from));
    if (f < 1) { puff(_to, big * (1 + 1.6 * f), 0xffb060, 0.95 * (1 - f), true); puff(_to, big * 0.6 * (1 + f), 0xffffff, (1 - f) ** 2, true); }
    if (g < 1) for (let j = 0; j < 16; j++) puff(_b.set(hash(j + off) - 0.5, hash(j * 3 + off) - 0.5, hash(j * 5 + off) - 0.35).normalize().multiplyScalar(big * (0.8 + 2.4 * hash(j * 11)) * (1 - (1 - g) ** 2)).add(_to), 0.24 * (1 - g) + 0.05, 0xffa850, 1 - g, true);
  }
  function guns(t) { // each gun takes its turn; a lost gun's turn stays silent
    root.worldToLocal(_eye.copy(camera.position));
    for (const [n, at] of [[0, [0, 1.32, -2.1]], [1, [0, 1.36, -0.27]], [2, [0, -1.32, -0.4]]]) {
      const live = n !== 0 || t < TURRET_OFF, shot = (t * 1.35 + n / 3) % 1;
      _b.copy(_eye).sub(_a.set(...at));
      Object.assign(state.turrets[n], { yaw: Math.atan2(-_b.x, -_b.z) + 0.1 * Math.sin(t + n), pitch: n === 2 ? 0 : Math.atan2(_b.y, Math.hypot(_b.x, _b.z)), kick: live && n < 2 ? clamp01(1 - shot * 5) : 0 });
      if (!live || n === 2) continue; // the belly gun is hidden from you by its own hull
      const m = theirs[n];
      m.visible = shot < 0.32;
      root.localToWorld(_to.set(...at));
      _b.copy(camera.position);
      _b.x += n ? 5 : -5;
      _b.y += 1.8;
      const dir = _b.sub(_to).normalize();
      if (shot < 0.1) puff(_a.copy(_to).addScaledVector(dir, 1.4), 0.9, 0xff6a50, 1 - shot * 10, true);
      m.position.copy(_to).addScaledVector(dir, 1.6 + shot * 80);
      m.lookAt(_a.copy(m.position).add(dir));
    }
  }
  return {
    at(t) {
      used = 0;
      for (const o of [...sprites, ...mine, ...theirs]) o.visible = false;
      const swing = ease(t / SECONDS), limp = ease((t - ENGINE_OFF) / 0.9);
      camera.position.set(-16.5 + 8 * swing, 7 + 2.6 * swing, 20.5 - 0.5 * swing);
      camera.up.set(0, 1, 0);
      camera.fov = 42;
      camera.lookAt(-0.6, 0.2, 0.6);
      stand(t);
      Object.assign(state, { speed: 0.85, yaw: 0.6 * limp, act: 0.5 + 0.5 * Math.sin(t * 2) ** 2 });
      guns(t);
      material.userData.u.uHurt.value = 0.55 * clamp01((t - 1.4) / 1.6) + 0.3 * clamp01((t - 5) / 1.2);
      for (const p of pieces) moves.hide(p.name, t >= p.off);
      ship.userData.pose(state, 1.5 + limp * 0.25 * Math.sin(t * 23) * Math.sin(t * 7));
      for (const p of pieces) {
        const age = t - p.off, along = (s) => _b.set(...p.drift).multiplyScalar(s).add(p.from);
        p.mesh.visible = age >= 0;
        if (age < 0) continue;
        p.mesh.position.copy(along(age));
        p.mesh.rotation.set(...p.spin.map((v) => v * age));
        for (let j = 0; j < 9 && age >= j * 0.09; j++) puff(root.localToWorld(along(age - j * 0.09)), 0.5 + j * 0.14, j < 2 ? 0xff9440 : 0x7a7470, (j < 2 ? 0.5 : 0.3) * (1 - j / 10), j < 2);
        for (let j = 0; j < 15; j++) { // the ship smokes where the piece was
          const life = (t * 0.75 + j / 15) % 1;
          if (t - life / 0.75 < p.off) continue;
          root.localToWorld(_b.copy(p.from));
          _b.x += (hash(j) - 0.5) * 0.8 * life;
          _b.y += 0.9 * life + (hash(j + 4) - 0.5) * 0.5;
          _b.z += 9 * life;
          puff(_b, (life < 0.08 ? 0.5 : 0.9) + 3 * life, life < 0.08 ? 0xff8a3c : 0x7a7470, 0.5 * (1 - life), life < 0.08);
        }
      }
      pieces.forEach((p, n) => { hits(t, n, p); burst(t, p, n ? 2.4 : 3.4); });
    },
  };
}
