// How a kit ship is painted and lit: one material for the whole hull, its colours looked up by each triangle's paint
// (kit.js SLOTS), and one mesh for all its flames and the glow round its nozzles. Two draw calls a ship.
import * as THREE from 'three';
import { FLAME, flameStretch } from '../../../src/render/flames.js';
import { createRng } from '../../../src/core/rng.js';
import { PARTS, SLOTS } from './kit.js';

/** Each paint's roughness and metalness, how strongly the panel lines show on it, and how easily its edges wear. */
const FINISH = { body: [0.64, 0.05, 1, 1], accent: [0.58, 0.08, 1, 1], patch: [0.68, 0.08, 1, 1], dark: [0.55, 0.45, 0.6, 0.8], metal: [0.5, 0.5, 0.5, 0.4], glass: [0.12, 0.2, 0, 0], soot: [0.9, 0, 0, 0], fire: [1, 0, 0, 0], lamp: [1, 0, 0, 0], flesh: [0.42, 0, 0, 0], vein: [1, 0, 0, 0] };
const WOUNDS = 3; // as render/damagelook.js

/** The colours of `palette` (gen/palettes.js wornPalette) by paint; `night`: a ship painted mostly in the side's dark. */
export function paintsOf(palette, { night = false } = {}) {
  const c = (hex) => new THREE.Color(hex), dark = c(palette.dark).lerp(c(0x59616c), 0.3), engine = c(palette.engine ?? palette.glow);
  const body = night ? c(palette.dark).lerp(c(palette.body), 0.09).lerp(c(0x5c636c), 0.55) : c(palette.body);
  return { body, accent: c(palette.accent).multiplyScalar(night ? 0.7 : 1), patch: night ? body.clone().multiplyScalar(1.45) : c(palette.patch), dark, metal: dark.clone().lerp(c(0x9aa3ae), 0.45), glass: c(0x0a1118), soot: c(0x07080a), fire: engine.clone().lerp(c(0xffffff), 0.12), lamp: engine, flesh: c(0x4a2a5e), vein: c(0x46b8a4) };
}

let panels = null;
/** Clean panels, a hair apart in tone, split again and again, with thin joints, hatches and fasteners. Shared by every ship. */
function panelMap() {
  if (panels) return panels;
  const size = 1024, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), r = createRng(17), line = (a) => { x.strokeStyle = `rgba(30,34,42,${a})`; };
  const cut = (l, t, w, h, depth) => {
    if (depth > 0 && (w > 210 || h > 300)) {
      const k = Math.round((r.range(0.36, 0.64) * (h > w ? h : w)) / 8) * 8, down = h > w * r.range(1, 2.4);
      if (down) { const q = Math.min(h - 24, k); cut(l, t, w, q, depth - 1); cut(l, t + q, w, h - q, depth - 1); } else { const q = Math.min(w - 24, k); cut(l, t, q, h, depth - 1); cut(l + q, t, w - q, h, depth - 1); }
      return;
    }
    const tone = Math.round(r.range(226, 252));
    x.fillStyle = `rgb(${tone},${tone},${tone})`;
    x.fillRect(l, t, w, h);
    line(0.5); x.lineWidth = 2.2; x.strokeRect(l, t, w, h);
    x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(l + 3, t + h - 3); x.lineTo(l + 3, t + 3); x.lineTo(l + w - 3, t + 3); x.stroke();
    if (w > 70 && h > 70 && r.chance(0.34)) { const hw = Math.min(64, w * 0.45), hh = Math.min(44, h * 0.35); line(0.4); x.lineWidth = 2; x.strokeRect(l + w * 0.25, t + h * 0.3, hw, hh); x.fillStyle = 'rgba(30,34,42,0.08)'; x.fillRect(l + w * 0.25, t + h * 0.3, hw, hh); }
    else if (w > 60 && h > 60 && r.chance(0.4)) { x.fillStyle = 'rgba(30,34,42,0.42)'; for (let k = 10; k < w - 8; k += 16) x.fillRect(l + k, t + 7, 3, 3); }
    else if (w > 80 && h > 50 && r.chance(0.25)) { line(0.4); x.lineWidth = 3; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(l + 16, t + 16 + k * 8); x.lineTo(l + Math.min(w - 12, 62), t + 16 + k * 8); x.stroke(); } }
  };
  cut(0, 0, size, size, 9);
  panels = new THREE.CanvasTexture(c);
  panels.wrapS = panels.wrapT = THREE.RepeatWrapping;
  panels.repeat.set(0.24, 0.24);
  panels.anisotropy = 8;
  panels.colorSpace = THREE.SRGBColorSpace;
  return panels;
}

/** What moves a point on moving part `part` (kit.js `move`): its own turn, then the turn of what it rides on. Three vectors a part. */
const MOVES = `
attribute float part;
uniform vec4 uAt[${PARTS}]; uniform vec4 uTurn[${PARTS}]; uniform vec4 uSlide[${PARTS}]; // its hinge and what it rides on; its turn; its slide and flare
attribute float round; uniform float uStock[4]; // the rounds each rack holds
vec3 turned(vec3 v, vec4 q) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void carry(inout vec3 p, inout vec3 n) {
  int k = int(part + 0.5 * sign(part));
  for (int i = 0; i < 4 && k >= 0; i++) {
    if (uAt[k].w < -1.5) { p = uAt[k].xyz; return; } // it has come off: nothing is left to draw of it
    p -= uAt[k].xyz; p.xy *= 1.0 + uSlide[k].w * max(0.0, p.z); p = turned(p + uSlide[k].xyz, uTurn[k]) + uAt[k].xyz;
    n = turned(n, uTurn[k]); k = int(uAt[k].w + 0.5 * sign(uAt[k].w));
  }
}`;

const VERTEX = `
attribute float slot; attribute vec3 edge; attribute float lit;${MOVES}
uniform vec3 uPaint[${SLOTS.length}]; uniform vec4 uFinish[${SLOTS.length}];
varying vec3 vPaint; varying vec4 vFinish; varying vec3 vEdge; varying float vLit; varying float vFire; varying vec3 vAt;
void main() {
  int k = int(slot + 0.5);
  vPaint = uPaint[k]; vFinish = uFinish[k]; vEdge = edge; vLit = lit; vAt = position;
  vFire = k == ${SLOTS.indexOf('fire')} ? 1.0 : k == ${SLOTS.indexOf('lamp')} ? 2.0 : k == ${SLOTS.indexOf('vein')} ? 3.0 : k == ${SLOTS.indexOf('glass')} ? -1.0 : 0.0;
  vec3 movedAt = position, movedNormal = normal;
  if (part > -0.5) carry(movedAt, movedNormal);
  if (round > 0.5) { float r = round - 1.0, s = floor(r / 16.0); if (r - 16.0 * s > uStock[int(s)] - 0.5) movedAt = vec3(0.0); }`;
const FRAGMENT = `
uniform float uFill, uFire, uLamp, uWear, uHurt; uniform vec3 uRim, uWound[${WOUNDS}];
varying vec3 vPaint; varying vec4 vFinish; varying vec3 vEdge; varying float vLit; varying float vFire; varying vec3 vAt;
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main() {`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', `
      vec3 panel = texture2D(map, vMapUv).rgb;
      float worn = min(vEdge.x, min(vEdge.y, vEdge.z)), rub = noise3(vAt * 5.0) * 0.6 + noise3(vAt * 17.0) * 0.4;
      worn = uWear * vFinish.w * (1.0 - smoothstep(0.003, 0.006 + 0.045 * smoothstep(0.5, 0.78, rub), worn));
      vec3 paint = vPaint * mix(vec3(1.0), panel, vFinish.z);
      float pale = dot(vPaint, vec3(0.3, 0.6, 0.1));
      paint = mix(paint, mix(vPaint * 1.5 + 0.06, vPaint * 0.5 + 0.02, smoothstep(0.35, 0.6, pale)), worn * 0.75);
      // Its hurts, in steps: soot spreads from its wounds, then the plates there are gone and the frame shows, embers at the edge.
      float bare = 0.0, ember = 0.0;
      if (uHurt > 0.5 && vFinish.w > 0.5) {
        float ragged = noise3(vAt * 4.0) * 0.5 + noise3(vAt * 11.0) * 0.3, near = 9.0;
        for (int i = 0; i < ${WOUNDS}; i++) if (float(i) < uHurt) near = min(near, distance(vAt, uWound[i]) - (0.16 + 0.08 * uHurt * uHurt) * (1.0 - 0.15 * float(i)));
        near = (near + ragged * 0.42 - 0.16);
        float burnt = 1.0 - smoothstep(0.0, 0.3 + 0.15 * uHurt, near);
        burnt = max(burnt, 0.8 * smoothstep(0.66 - 0.09 * uHurt, 0.76 - 0.08 * uHurt, noise3(vAt * 1.7 + 7.0) * 0.8 + noise3(vAt * 7.0) * 0.2)); // and scorches all over it
        paint = mix(paint, vec3(0.018, 0.016, 0.015), 0.88 * burnt);
        bare = uHurt > 1.5 ? 1.0 - smoothstep(-0.03, 0.0, near + 0.06) : 0.0;
        vec3 rib = abs(fract(vAt * vec3(2.3, 2.3, 2.6)) - 0.5);
        float frame = smoothstep(0.42, 0.45, max(rib.x, rib.z));
        paint = mix(paint, mix(vec3(0.012, 0.01, 0.009) + 0.05 * noise3(vAt * 14.0) * vec3(1.0, 0.8, 0.65), vec3(0.11, 0.1, 0.1), frame * smoothstep(0.3, 0.5, noise3(vAt * 3.3 + 3.0))), bare);
        ember = uHurt > 2.5 ? (1.0 - smoothstep(0.0, 0.02, abs(near + 0.055))) * smoothstep(0.42, 0.75, noise3(vAt * 9.0)) : 0.0;
      }
      diffuseColor.rgb = vFire > 0.5 ? vec3(0.0) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vFinish.y, 0.7, worn);')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += vec3(0.75, 0.24, 0.05) * ember;
      if (vFire > 2.5) totalEmissiveRadiance += vPaint * 0.42 * (0.35 + 0.65 * facing);
      else if (vFire > 1.5) totalEmissiveRadiance += vPaint * 0.75 * uLamp;
      else if (vFire > 0.5) totalEmissiveRadiance += mix(vPaint, vec3(1.0), 0.65 * vLit * vLit) * (0.05 + 0.95 * vLit * vLit) * uFire;
      else if (vFire < -0.5) { // glass shows the sky it faces: a pale band over a dark one
        vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        totalEmissiveRadiance += mix(vec3(0.012, 0.02, 0.032), vec3(0.16, 0.25, 0.33), smoothstep(-0.1, 0.75, back.y)) * (0.45 + 0.8 * pow(1.0 - facing, 2.0));
      }
      else totalEmissiveRadiance += paint * uFill * vLit * (0.4 + 0.6 * facing) + uRim * pow(1.0 - facing, 2.5);`)
    .replace('#include <aomap_fragment>', 'if (vFire < 0.5) { reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.35 + 0.65 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit; }');
}

const SKYLIGHT = 0xa3a8b0, luma = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const FILL = 0.12; // the share of its paint a hull gives off, so one flown at the sun still reads
/** The one material of a ship in `paints`. */
export function shipMaterial(paints, { rim = null, moves, wounds = Array.from({ length: WOUNDS }, () => new THREE.Vector3()) } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap() });
  m.userData.u = {
    uPaint: { value: SLOTS.map((s) => paints[s]) }, uFinish: { value: SLOTS.map((s) => new THREE.Vector4(...FINISH[s])) },
    ...moves.uniforms,
    uFill: { value: FILL }, uFire: { value: 1 }, uLamp: { value: 1 }, uWear: { value: 1 }, uHurt: { value: 0 }, uWound: { value: wounds }, uRim: { value: rim === null ? new THREE.Color(SKYLIGHT).multiplyScalar(luma(paints.body) < 0.12 ? 0.1 : 0.03) : new THREE.Color(rim).multiplyScalar(0.35) }, // a dark hull shows its edge against a dark sky
  };
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => 'ship-kit';
  return m;
}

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

/** The flames' mesh, burning `color`: `set(length)` with flames.js flameLength's number; `base` the engine's drawn size (flames.js flameBase). Its uniform `uHalo` widens and brightens the glow alone, for a ship far off. */
export function flameMesh(geometry, color, radius, base, moves) {
  const u = { ...moves.uniforms, uTone: { value: new THREE.Color(color) }, uLong: { value: 1 }, uGlow: { value: 1 }, uHalo: { value: 1 }, uBoost: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 centre, size;${MOVES}
       uniform float uLong, uBoost, uHalo; varying float vAlong, vKind, vFace; varying vec2 vAt;
      void main() {
        vKind = size.z; vAlong = position.z; vAt = position.xy;
        if (size.z > 1.5) { // the glow: a square that faces you, a little wider than the mouth
          vec3 mid = centre, none = vec3(0.0); if (part > -0.5) carry(mid, none); vec4 c = modelViewMatrix * vec4(mid, 1.0); vFace = 1.0;
          c.xy += position.xy * (size.xy * 0.55 + 0.45 * max(size.x, size.y)) * (1.5 + 0.35 * uBoost) * uHalo;
          c.z += max(size.x, size.y) * 0.8;
          gl_Position = projectionMatrix * c; return;
        }
        float t = position.z, hot = size.z, r = mix(0.9, 0.6, hot) * (1.0 + 0.16 * sin(3.14159 * min(1.0, t * 2.6))) * pow(1.0 - t, 0.75);
        float slim = mix(1.0, min(size.x, size.y) / max(size.x, size.y), 0.35 * t); // a wide flame draws in as it runs
        vec2 wide = size.x > size.y ? vec2(size.x * slim, size.y) : vec2(size.x, size.y * slim);
        vec3 p = centre + vec3(position.xy * wide * r, t * uLong * mix(1.0, 0.55, hot));
        vec3 n = vec3(position.xy, 0.0); if (part > -0.5) { // a flat flame thins toward its edges as a round one does; it moves with its bell, as if the bell did not flare
          carry(p, n); }
        n = normalize(normalMatrix * n); vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vFace = abs(dot(n, normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uTone; uniform float uGlow, uHalo; varying float vAlong, vKind, vFace; varying vec2 vAt;
      void main() {
        if (vKind > 1.5) { float d = length(vAt); float a = pow(max(0.0, 1.0 - d), 2.2); gl_FragColor = vec4(uTone * a * 0.17 * uGlow * uHalo, 1.0); return; }
        float fade = pow(1.0 - vAlong, 1.7) * smoothstep(0.0, 0.05, vAlong + 0.02), body = vFace * vFace;
        vec3 c = vKind > 0.5 ? mix(uTone, vec3(1.0), 0.5) * 0.36 : uTone * 0.3;
        gl_FragColor = vec4(c * body * fade * uGlow, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = 'flame';
  mesh.userData.set = (length) => {
    const up = share(length, FLAME.least, FLAME.top), boost = share(length, FLAME.top, FLAME.boost);
    u.uLong.value = base * length * flameStretch(radius);
    u.uGlow.value = 0.45 + 0.55 * up + 0.25 * boost;
    u.uBoost.value = boost;
    return 0.35 + 0.65 * up + 0.3 * boost; // how bright the fire down the throat burns
  };
  return mesh;
}

/** `rng`'s pick of `count` painted plates of `geometry`, a broad one the likelier, that `faces(normal)` allows and stand `apart` from each other and off the seats in `clear` (arsenal.js), either side: the middle of each. */
export function spotsOn(geometry, rng, { count, faces, apart, clear = [] }) {
  const { position: p, normal: n, slot } = geometry.attributes, open = [], out = [];
  const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()), middle = (v) => [0, 1, 2].reduce((sum, i) => sum.add(a.fromBufferAttribute(p, v + i)), new THREE.Vector3()).divideScalar(3);
  const seated = (at) => clear.some(({ at: [x, , z], u }) => Math.hypot(Math.abs(at.x) - Math.abs(x), at.z - z) < 0.85 * u);
  for (let v = 0; v < p.count; v += 3) {
    if (slot.getX(v) > 2.5 || !faces(a.fromBufferAttribute(n, v)) || seated(middle(v))) continue;
    const area = b.fromBufferAttribute(p, v + 1).sub(a.fromBufferAttribute(p, v)).cross(c.fromBufferAttribute(p, v + 2).sub(a)).length();
    for (let i = Math.min(20, Math.floor(area * 16)); i > 0; i--) open.push(v); // none on a sliver, such as a fin's edge
  }
  for (let tries = 0; out.length < count; tries++) {
    const v = rng.pick(open), at = middle(v);
    if (tries > 60 || out.every((o) => o.distanceTo(at) > apart)) out.push(at);
  }
  return out;
}

/** Where a ship of `geometry` is wounded: on plates that face up or aft, so the hurt is seen as it is flown. */
export const woundsOf = (geometry, rng) => spotsOn(geometry, rng, { count: WOUNDS, apart: 1.3, faces: (n) => n.y * 0.45 + n.z * 0.9 >= 0.4 });
