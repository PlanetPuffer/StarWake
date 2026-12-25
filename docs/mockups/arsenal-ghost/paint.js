// How a warship of this mockup is painted, and how it moves: one material and one draw for a whole hull, doors and all.
// Each corner carries its colour, its finish, how open it is to the sky, and what it does (fittings.js createTags): a
// lid's hinge, a missile's rise, what stands only while its bank does. The same shader chars it where it is hurt, tears
// it in two when it breaks, and draws the Ghost's veil. Lengths here are the world's.
import * as THREE from 'three';
import { SLOTS } from '../../../src/gen/shipkit/kit.js';

export const WOUNDS = 10, BANKS = 12, BARE = 4;
/** Each paint's roughness, metalness, how strongly the panel lines show on it, and how easily its edges wear (as render/kitship.js). */
const FINISH = { body: [0.62, 0.1, 1, 1], accent: [0.6, 0.1, 1, 1], patch: [0.66, 0.12, 1, 1], dark: [0.55, 0.45, 0.7, 0.7], metal: [0.42, 0.6, 0.5, 0.4], glass: [0.12, 0.2, 0, 0], soot: [0.9, 0, 0, 0], fire: [1, 0, 0, 0], lamp: [1, 0, 0, 0], flesh: [0.55, 0.05, 0.3, 0.6], vein: [1, 0, 0, 0] };
/** What burns of itself: an engine's fire, a lamp, a window or a veil mast's rib. */
const GLOW = { fire: 1, lamp: 2, vein: 3, glass: -1 };

/** Bake kit geometry `g` in `paints`, `scale` world units to one of the kit's, with what `tags` say each piece does. */
export function bake(g, paints, scale, tags) {
  const n = g.attributes.position.count, out = new THREE.BufferGeometry(), old = g.attributes;
  const make = (name, size) => { const a = new Float32Array(n * size); out.setAttribute(name, new THREE.BufferAttribute(a, size)); return a; };
  const color = make('color', 3), finish = make('finish', 4), glow = make('glow', 1), tag = make('tag', 4), hinge = make('hinge', 3), axis = make('axis', 3);
  for (let i = 0; i < n; i++) {
    const s = SLOTS[old.slot.getX(i)], t = tags[Math.round(old.round.getX(i))];
    paints[s].toArray(color, 3 * i);
    finish.set(FINISH[s], 4 * i);
    glow[i] = GLOW[s] ?? 0;
    tag.set(t ? [t.bank, t.when, t.kind, t.delay] : [-1, 0, 0, 0], 4 * i);
    if (t?.hinge) hinge.set(t.hinge.map((v) => v * scale), 3 * i);
    if (t?.axis) axis.set(t.kind === 4 ? t.axis.map((v) => v * scale) : t.axis, 3 * i);
  }
  out.setAttribute('position', new THREE.BufferAttribute(old.position.array.map((v) => v * scale), 3));
  for (const k of ['normal', 'uv', 'lit']) out.setAttribute(k, old[k]);
  out.setAttribute('edge', new THREE.BufferAttribute(old.edge.array.map((v) => v * scale), 3));
  return out;
}

/** Clean panels, a hair apart in tone, split again and again (render/kitship.js panelMap, which is the game's). */
let panels = null;
function panelMap() {
  if (panels) return panels;
  const size = 1024, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = c.height = size;
  let seed = 23;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, range = (a, b) => a + (b - a) * rnd();
  const line = (a) => { x.strokeStyle = `rgba(30,34,42,${a})`; };
  const cut = (l, t, w, h, depth) => {
    if (depth > 0 && (w > 190 || h > 260)) {
      const down = h > w * range(1, 2.4), k = Math.round((range(0.36, 0.64) * (down ? h : w)) / 8) * 8;
      if (down) { cut(l, t, w, k, depth - 1); cut(l, t + k, w, h - k, depth - 1); } else { cut(l, t, k, h, depth - 1); cut(l + k, t, w - k, h, depth - 1); }
      return;
    }
    const tone = Math.round(range(208, 252));
    x.fillStyle = `rgb(${tone},${tone},${tone})`;
    x.fillRect(l, t, w, h);
    line(0.55); x.lineWidth = 2.4; x.strokeRect(l, t, w, h);
    if (w > 60 && h > 60 && rnd() < 0.4) { x.fillStyle = 'rgba(30,34,42,0.4)'; for (let k = 10; k < w - 8; k += 16) x.fillRect(l + k, t + 7, 4, 4); }
    if (w > 70 && h > 70 && rnd() < 0.35) { line(0.4); x.lineWidth = 2; x.strokeRect(l + w * 0.25, t + h * 0.3, w * 0.4, h * 0.3); }
  };
  cut(0, 0, size, size, 9);
  panels = new THREE.CanvasTexture(c);
  panels.wrapS = panels.wrapT = THREE.RepeatWrapping;
  panels.repeat.set(0.24, 0.24);
  panels.anisotropy = 8;
  panels.colorSpace = THREE.SRGBColorSpace;
  return panels;
}

/** Shared by the hull and its depth pass: a corner moved as its bank stands, or put away. */
const MOVE = `
attribute vec4 tag; attribute vec3 hinge, axis; uniform vec4 uBank[${BANKS}]; // open 0 to 1, gone, how hot its light, the share of it fired
varying float vHot;
vec3 about(vec3 v, vec3 k, float a) { return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
void act(inout vec3 p, inout vec3 n) {
  vHot = 1.0;
  if (tag.x < -0.5) return;
  vec4 b = uBank[int(tag.x + 0.5)];
  if ((tag.y > 0.5 && tag.y < 1.5 && b.y > 0.5) || (tag.y > 1.5 && b.y < 0.5)) { p = vec3(0.0); return; }
  float open = smoothstep(0.0, 1.0, clamp(b.x * 1.9 - tag.w * 0.9, 0.0, 1.0));
  if (tag.z > 0.5 && tag.z < 1.5) { p = about(p - hinge, axis, open * 1.95) + hinge; n = about(n, axis, open * 1.95); }
  else if (tag.z > 1.5 && tag.z < 2.5) { p += axis * 6.5 * open; if (tag.w < b.w) p = vec3(0.0); }
  else if (tag.z > 2.5 && tag.z < 3.5) vHot = b.z * open;
  else if (tag.z > 3.5) p += axis * open;
}`;
const VERTEX = `
attribute vec4 finish; attribute vec3 edge; attribute float lit, glow;${MOVE}
varying vec4 vFinish; varying vec3 vEdge, vAt; varying float vLit, vGlow;
void main() { vFinish = finish; vEdge = edge; vAt = position; vLit = lit; vGlow = glow; vec3 movedAt = position, movedNormal = normal; act(movedAt, movedNormal);`;
const NOISE = `
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
uniform vec4 uKeep;
/** How far inside this piece's torn ends a point is: only what stands between uKeep's two z's is of it. */
float torn(vec3 at) { float r = (noise3(at * 0.09) - 0.5) * 26.0 + (floor(noise3(at * vec3(0.3, 0.3, 0.05)) * 5.0) - 2.0) * 3.4; return min(at.z + r - uKeep.x, uKeep.y - at.z - r); }`;
const FRAGMENT = `
uniform float uFill, uFire, uLamp, uWindow, uTime, uDead; uniform vec3 uRim; uniform vec4 uWound[${WOUNDS}];
uniform vec4 uVeil, uBare[${BARE}]; // the veil: how far aft it has come (z), how it stands (0 none, 1 whole), how near you are, how much of its last glimmer is put out; what stays bare of it (x, z, radius)
varying vec4 vFinish; varying vec3 vEdge, vAt; varying float vLit, vGlow, vHot;${NOISE}
void main() {
  float tear = torn(vAt);
  if (tear < 0.0) discard;
  float veil = 0.0, seam = 0.0;
  if (uVeil.y > 0.0) {
    vec3 cell = floor(vAt / vec3(5.0, 4.0, 7.0)); // it takes the hull a panel at a time
    float ragged = hash3(cell + 3.0) * 15.0, d = uVeil.x - (cell.z + 0.5) * 7.0 - ragged;
    veil = smoothstep(0.0, 4.0, d);
    seam = exp(-abs(d - 1.0) * 0.3);
    for (int i = 0; i < ${BARE}; i++) if (uBare[i].w > 0.0) { float b = distance(vAt * vec3(1.0, 0.6, 1.0), uBare[i].xyz) - uBare[i].w - (ragged - 12.0) * 0.5; veil *= smoothstep(-2.0, 3.0, b); seam = max(seam, exp(-abs(b) * 0.3)); }
    veil *= uVeil.y; seam *= uVeil.y;
  }`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', 'vec3 panel = texture2D(map, vMapUv).rgb;')
    .replace('#include <color_fragment>', `
      vec3 paint = vColor * mix(vec3(1.0), panel, vFinish.z);
      paint *= 1.0 - 0.14 * smoothstep(0.35, 0.8, noise3(vAt * vec3(0.05, 0.05, 0.012))) * vFinish.w; // long streaks of wear, run aft
      float worn = min(vEdge.x, min(vEdge.y, vEdge.z)), rub = noise3(vAt * 0.5) * 0.6 + noise3(vAt * 1.7) * 0.4;
      worn = vFinish.w * (1.0 - smoothstep(0.03, 0.08 + 0.34 * smoothstep(0.45, 0.78, rub), worn));
      float pale = dot(vColor, vec3(0.3, 0.6, 0.1));
      paint = mix(paint, mix(vColor * 1.6 + 0.05, vColor * 0.5 + 0.02, smoothstep(0.35, 0.6, pale)), worn * 0.75);
      float bare = 0.0, ember = 0.0, burnt = 0.0;
      if (vGlow < 0.5) {
        float rough = noise3(vAt * 0.16) * 0.6 + noise3(vAt * 0.55) * 0.4, near = 1e3;
        for (int i = 0; i < ${WOUNDS}; i++) if (uWound[i].w > 0.0) near = min(near, distance(vAt, uWound[i].xyz) - uWound[i].w);
        near += (rough - 0.5) * 16.0;
        burnt = max(1.0 - smoothstep(-2.0, 12.0, near), 1.0 - smoothstep(0.0, 26.0, tear + (rough - 0.5) * 20.0));
        bare = 1.0 - smoothstep(-5.0, -4.0, near);
        float cut = 1.0 - smoothstep(0.0, 2.2, tear);
        paint = mix(paint, vec3(0.02, 0.018, 0.017), 0.88 * burnt);
        vec3 rib = abs(fract(vAt * vec3(0.27, 0.27, 0.19)) - 0.5);
        float frame = smoothstep(0.38, 0.41, max(rib.y, rib.z));
        paint = mix(paint, mix(vec3(0.008), vec3(0.13, 0.12, 0.115), frame), bare);
        ember = max((1.0 - smoothstep(0.0, 1.1, abs(near + 4.4))) * smoothstep(0.42, 0.7, noise3(vAt * 0.4)), cut * smoothstep(0.3, 0.7, noise3(vAt * 0.35 + 3.0)));
        ember += 0.35 * bare * (1.0 - frame) * smoothstep(0.55, 0.8, noise3(vAt * 0.12 + vec3(0.0, 0.0, uTime * 0.3)));
      }
      if (!gl_FrontFacing && (uKeep.x > -900.0 || uKeep.y < 900.0)) paint = vec3(0.02, 0.018, 0.017) * (0.5 + noise3(vAt * 0.2));
      paint = mix(paint, vec3(dot(paint, vec3(0.3, 0.6, 0.1))) * 0.55, uDead);
      diffuseColor.rgb = vGlow > 0.5 ? vec3(0.0) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFinish.x, 0.95, burnt);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vFinish.y, 0.6, worn * (1.0 - burnt));')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += vec3(1.5, 0.42, 0.06) * ember * (0.75 + 0.25 * sin(uTime * 3.0 + vAt.x * 0.2));
      if (vGlow > 2.5) totalEmissiveRadiance += vColor * uWindow * (1.0 - uDead);
      else if (vGlow > 1.5) totalEmissiveRadiance += vColor * uLamp * vHot + vec3(0.012);
      else if (vGlow > 0.5) totalEmissiveRadiance += mix(vColor, vec3(1.0), 0.5 * vLit * vLit) * (0.04 + 0.96 * vLit * vLit) * uFire;
      else if (vGlow < -0.5) {
        vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        totalEmissiveRadiance += mix(vec3(0.008, 0.012, 0.018), vec3(0.05, 0.075, 0.095), smoothstep(-0.1, 0.75, back.y)) * (0.4 + 0.8 * pow(max(0.0, 1.0 - facing), 2.0));
      } else totalEmissiveRadiance += paint * uFill * mix(vLit, 1.0, 0.25) * (0.4 + 0.6 * facing) + uRim * pow(max(0.0, 1.0 - facing), 2.5) * (1.0 - burnt);`)
    .replace('#include <aomap_fragment>', 'if (vGlow < 0.5) { reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.3 + 0.7 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit; }')
    .replace('#include <opaque_fragment>', `
      if (uVeil.y > 0.0) { // under the veil: only its edges, a little of the star sliding over it, and the closer you are the more of it
        float rim = pow(max(0.0, 1.0 - facing), 3.0), glint = smoothstep(0.72, 0.8, noise3(vAt * vec3(0.06, 0.06, 0.02) + vec3(0.0, 0.0, uTime * 0.5)));
        vec3 shade = vec3(0.50, 0.58, 0.72) * (rim * (0.26 + 0.5 * uVeil.z) + 0.035 * glint + 0.03 * uVeil.z) + vec3(0.5, 0.56, 0.85) * 0.3 * seam;
        float thin = clamp(0.05 + 0.42 * rim + 0.25 * uVeil.z, 0.0, 0.6) * (1.0 - uVeil.w);
        outgoingLight = mix(outgoingLight + vec3(0.5, 0.56, 0.85) * 0.22 * seam, shade / max(thin, 0.05), veil);
        diffuseColor.a = mix(1.0, thin, veil);
      }
      #include <opaque_fragment>`);
}

/** The material: `fill` the share of its own paint it gives off, `rim` the light along its edge. Its dials are `userData.u`. */
export function warshipMaterial({ fill = 0.16, rim = 0x12161c, window = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap(), vertexColors: true, side: THREE.DoubleSide });
  m.forceSinglePass = true;
  const four = (n) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });
  m.userData.u = {
    uFill: { value: fill }, uFire: { value: 1.1 }, uLamp: { value: 1.0 }, uWindow: { value: window }, uTime: { value: 0 }, uDead: { value: 0 },
    uRim: { value: new THREE.Color(rim) }, uWound: four(WOUNDS), uKeep: { value: new THREE.Vector4(-1e3, 1e3, 0, 0) }, uBank: four(BANKS), uVeil: { value: new THREE.Vector4() }, uBare: four(BARE),
  };
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => 'warship';
  return m;
}

/** The Ghost's depth alone, drawn before it, so a hull you see through shows its own outside and not its inside. */
export function depthOnly(u) {
  const m = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, transparent: true });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uBank: u.uBank, uKeep: u.uKeep });
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${MOVE}
varying vec3 vAt;
void main() { vAt = position; vec3 movedAt = position, movedNormal = normal; act(movedAt, movedNormal);`).replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `varying vec3 vAt; ${NOISE}\nvoid main() { if (torn(vAt) < 0.0) discard;`);
  };
  return m;
}
