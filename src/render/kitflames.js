// A kit ship's flames and the glow round its nozzles: one mesh, whatever its engines, on the hull's own moving parts.
// How long they burn is flames.js's rule.
import * as THREE from 'three';
import { FLAME, flameStretch } from './flames.js';
import { MOVES } from './kitmoves.js';

/** `engines` ([x, y, z, half width, half height]) as one flame geometry: for each a soft cone, a hot one inside it, and a glow at its mouth. */
export function flamesOf(engines, { fine = true } = {}) {
  const seg = fine ? 14 : 8, at = [], centre = [], size = [], part = [], index = [];
  for (const [x, y, z, w, h, on] of engines) {
    const vertex = (px, py, pz, kind) => { at.push(px, py, pz); centre.push(x, y, z); size.push(w, h, kind); part.push(on); return at.length / 3 - 1; };
    for (const kind of fine ? [0, 1] : [0]) {
      const zs = [0, 0.12, 0.3, 0.6, 1], rows = zs.map((t) => Array.from({ length: seg + 1 }, (_, i) => vertex(Math.sin((2 * Math.PI * i) / seg), Math.cos((2 * Math.PI * i) / seg), t, kind)));
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) index.push(rows[i][j], rows[i][j + 1], rows[i + 1][j], rows[i + 1][j], rows[i][j + 1], rows[i + 1][j + 1]);
    }
    const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => vertex(a, b, 0, 2));
    index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('centre', new THREE.Float32BufferAttribute(centre, 3));
  g.setAttribute('size', new THREE.Float32BufferAttribute(size, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  return g;
}

const share = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

/** The flames' mesh, burning `color`: `set(length, steady)` with flames.js flameLength's numbers (the glow and the fire down the throat are no brighter than at `steady`, the speed's own, so gaining speed does not hide what is ahead); `base` the engine's drawn size (flames.js flameBase). Its uniform `uHalo` widens and brightens the glow alone, for a ship far off. */
export function flameMesh(geometry, color, radius, base, moves) {
  const u = { ...moves.uniforms, uTone: { value: new THREE.Color(color) }, uLong: { value: 1 }, uGlow: { value: 1 }, uHalo: { value: 1 }, uBoost: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 centre, size;${MOVES}
       uniform float uLong, uBoost, uHalo; varying float vAlong, vKind, vFace, vSoft, vShow; varying vec2 vAt;
      void main() {
        vKind = size.z; vAlong = position.z; vAt = position.xy; vSoft = 0.0; vShow = 1.0;
        if (size.z > 1.5) { // the glow: a square that faces you, a little wider than the mouth
          vec3 mid = centre, none = vec3(0.0); if (part > -0.5) if (!carry(mid, none)) { gl_Position = vec4(0.0); return; } // gone with its engine
          vec4 c = modelViewMatrix * vec4(mid, 1.0); vFace = 1.0;
          c.xy += position.xy * (size.xy * 0.55 + 0.45 * max(size.x, size.y)) * (1.5 + 0.35 * uBoost) * uHalo;
          c.z += max(size.x, size.y) * 0.8;
          gl_Position = projectionMatrix * c; return;
        }
        float t = position.z, hot = size.z, r = mix(0.9, 0.6, hot) * (1.0 + 0.16 * sin(3.14159 * min(1.0, t * 2.6))) * pow(max(0.0, 1.0 - t), 0.75);
        // A wide, flat flame draws in as it runs, further on a boost, and thins the more toward its edges; a short one of
        // those reads as a pane hung under the ship, so it fades out as it is drawn in.
        float flat_ = 1.0 - min(size.x, size.y) / max(size.x, size.y);
        float slim = 1.0 - flat_ * (0.35 + 0.5 * uBoost) * t;
        vSoft = flat_; vShow = mix(1.0, smoothstep(0.6, 2.6, uLong / max(size.x, size.y)) * (1.0 + 0.5 * uBoost), flat_);
        vec2 wide = size.x > size.y ? vec2(size.x * slim, size.y) : vec2(size.x, size.y * slim);
        vec3 p = centre + vec3(position.xy * wide * r, t * uLong * mix(1.0, 0.55, hot));
        vec3 n = vec3(position.xy, 0.0); if (part > -0.5) { // a flat flame thins toward its edges as a round one does; with its bell
          carry(p, n); }
        n = normalize(normalMatrix * n); vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vFace = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uTone; uniform float uGlow, uHalo; varying float vAlong, vKind, vFace, vSoft, vShow; varying vec2 vAt;
      void main() {
        if (vKind > 1.5) { float d = length(vAt); float a = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(uTone * a * 0.17 * uGlow * uHalo, 1.0); return; }
        float fade = pow(max(0.0, 1.0 - vAlong), 1.7) * smoothstep(0.0, 0.05, vAlong + 0.02), body = pow(clamp(vFace, 0.0, 1.0), 2.0 + vSoft); // clamped: at a triangle's edge it can be read a hair below 0
        vec3 c = vKind > 0.5 ? mix(uTone, vec3(1.0), 0.5) * 0.36 : uTone * 0.3;
        gl_FragColor = vec4(c * body * fade * uGlow * vShow, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = 'flame';
  mesh.userData.set = (length, steady = length) => {
    const held = Math.min(length, steady), up = share(held, FLAME.least, FLAME.top), boost = share(held, FLAME.top, FLAME.boost);
    u.uLong.value = base * length * flameStretch(radius);
    u.uGlow.value = 0.45 + 0.55 * up + 0.25 * boost;
    u.uBoost.value = share(length, FLAME.top, FLAME.boost); // the flame's shape is its drawn length's
    return 0.35 + 0.65 * up + 0.3 * boost; // how bright the fire down the throat burns
  };
  return mesh;
}
