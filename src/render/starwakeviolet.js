// You, again (sim/starwakeagain.js), as it is drawn: your own ship in violet light on your way behind you, that way violet as far
// as it has come; then the light that gathers patch by patch into the ship it will be; and a breath of that light about the real one,
// so that it reads as violet a fight's length off. Two draws: the hull, and one of strips for its trail, its halo and what gathers.
import * as THREE from 'three';
import { violetPalette } from '../gen/palettes.js';
import { AGAIN } from '../sim/starwakeagain.js';
import { get, kitScale, specOf, use } from './kitbuild.js';
import { paintsOf } from './kitship.js';
import { SLOTS } from '../gen/shipkit/kit.js';

const WAY = 40, MOTES = 64; // how many stretches of your way are drawn, and how many streaks of light run in as it gathers
const [TRAIL, HALO] = [0, 1]; // the kinds of strip
/** How wide its halo is, in ships; how far off the light runs in from; how long the ship still shines once it is one (s), and how long a light it then trails. */
export const VIOLET = Object.freeze({ halo: 1, from: 24, shines: 0.9, trails: 34 });

/** The hull in its own paint and shade, lit of itself and brightest at its edges: nothing of it so bright that it would bloom. An instance's red is how much of it stands yet, its green how bright its edges are. */
const hullMaterial = (paints = paintsOf(violetPalette())) => new THREE.ShaderMaterial({
  fog: false, toneMapped: false,
  uniforms: { uPaint: { value: SLOTS.map((s) => paints[s]) } },
  vertexShader: `attribute float slot; attribute float lit; uniform vec3 uPaint[${SLOTS.length}]; varying vec3 vN, vE, vPaint, vAt; varying float vLit, vFire; varying vec2 vHow;
void main() { int k = int(slot + 0.5); vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = mat3(modelViewMatrix) * mat3(instanceMatrix) * normal; vE = -p.xyz; vPaint = uPaint[k]; vLit = lit; vAt = position; vHow = instanceColor.rg;
  vFire = k == ${SLOTS.indexOf('fire')} || k == ${SLOTS.indexOf('lamp')} ? 1.0 : 0.0; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 vN, vE, vPaint, vAt; varying float vLit, vFire; varying vec2 vHow;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float cloud(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  float left = vHow.r * 1.08 - (0.6 * cloud(vAt * 1.4) + 0.4 * cloud(vAt * 4.0)); // it comes and goes patch by patch
  if (left < 0.0) discard;
  float face = abs(dot(normalize(vN), normalize(vE))), rim = 1.0 - face, shade = 0.35 + 0.65 * clamp(vLit, 0.0, 1.0);
  vec3 c = (vPaint + vec3(0.05, 0.015, 0.11)) * (0.42 + 0.5 * face) * shade + vec3(0.62, 0.3, 1.25) * pow(rim, 2.2) * vHow.g + vPaint * vFire * 0.8;
  gl_FragColor = vec4(c + vec3(0.8, 0.4, 1.5) * (1.0 - smoothstep(0.0, 0.07, left)) * step(vHow.r, 0.999), 1.0);
}`,
});
/** A strip that faces you from `aFrom` to `aTo` (and half its width), as bright as `aHow` at either end; or a halo about `aFrom`, `aTo.w` its radius. */
const stripMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide,
  vertexShader: `attribute vec3 aFrom; attribute vec4 aTo; attribute vec3 aHow; varying vec2 vP; varying float vK, vKind, vNear;
void main() { vP = position.xy; vKind = aHow.z; vK = mix(aHow.x, aHow.y, position.x); vec4 p;
  if (aHow.z > 0.5) { vP.x = 2.0 * position.x - 1.0; p = viewMatrix * vec4(aFrom, 1.0); vNear = smoothstep(4.0, 30.0, -p.z); p.xy += vP * aTo.w; }
  else { vec3 at = mix(aFrom, aTo.xyz, position.x), eye = cameraPosition - at; vNear = smoothstep(6.0, 60.0, length(eye)); p = viewMatrix * vec4(at + normalize(cross(aTo.xyz - aFrom, eye) + vec3(1e-5)) * position.y * min(aTo.w, 0.03 * length(eye)), 1.0); }
  gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec2 vP; varying float vK, vKind, vNear;
void main() {
  if (vKind > 0.5) { float r = length(vP); if (r > 1.0) discard; gl_FragColor = vec4(vec3(0.42, 0.13, 1.0) * vK * vNear * (1.0 - r) * (1.0 - r), 1.0); return; }
  float y = vP.y * vP.y; gl_FragColor = vec4(mix(vec3(0.36, 0.1, 1.0), vec3(0.72, 0.46, 1.1), exp(-y * 14.0)) * exp(-y * 5.0) * (1.0 - y) * vK * vNear, 1.0);
}`,
});

/** Drawn in `group`, for the ship `plan`: `update(dt, again, you, twin)` each frame, `again` the sim's, `you` your flight, `twin` where your violet self is drawn once it is real (null: none flies); `dispose()`. */
export function createViolet(group, plan) {
  const built = get(specOf(plan), false), scale = new THREE.Vector3().setScalar(kitScale(plan)), tint = new THREE.Color(), m = new THREE.Matrix4(), p = new THREE.Vector3(), d = new THREE.Vector3();
  use(built);
  if (!built.geometry.boundingBox) built.geometry.computeBoundingBox();
  const { min, max } = built.geometry.boundingBox, half = 0.5 * (max.x - min.x) * scale.x; // half as wide as the ship
  const hull = new THREE.InstancedMesh(built.geometry, hullMaterial(), 1);
  hull.setColorAt(0, tint);
  const geometry = new THREE.InstancedBufferGeometry(), of = {};
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  for (const [name, size] of [['aFrom', 3], ['aTo', 4], ['aHow', 3]]) geometry.setAttribute(name, of[name] = new THREE.InstancedBufferAttribute(new Float32Array((MOTES + 3) * size), size).setUsage(THREE.DynamicDrawUsage));
  const strips = new THREE.Mesh(geometry, stripMaterial());
  for (const mesh of [hull, strips]) { mesh.frustumCulled = mesh.visible = false; group.add(mesh); }
  let n = 0, real = null, shone = 0;
  const strip = (from, to, wide, near, far, kind = TRAIL) => { of.aFrom.setXYZ(n, from.x, from.y, from.z); of.aTo.setXYZW(n, to.x, to.y, to.z, wide); of.aHow.setXYZ(n++, near, far, kind); };
  const halo = (at, bright) => strip(at, at, half * VIOLET.halo, bright, bright, HALO);

  /** Its trail: your way from it back to where it began; as it takes aim it has left your way, and it is behind it. */
  function trail(g, you) {
    if (g.mode === 'commits') { strip(g.position, d.copy(g.velocity).multiplyScalar(-0.45).add(g.position), 1.7, 0.95 * g.on, 0); return; }
    const from = g.gap, to = g.mode === 'leaves' ? 0 : AGAIN.behind[g.chase] * 1.05;
    g.behind(from, you, p);
    for (let k = 0; k < WAY; k++) {
      g.behind(from + ((to - from) * (k + 1)) / WAY, you, d);
      strip(p, d, 1.7, 0.95 * (1 - 0.85 * (k / WAY)) * g.on, 0.95 * (1 - 0.85 * ((k + 1) / WAY)) * g.on);
      p.copy(d);
    }
  }
  /** The light running in to where the ship will be: each streak from its own side, the last of them as it is whole. */
  function motes(g) {
    for (let k = 0; k < MOTES; k++) {
      const u = (g.on - (0.45 * ((k * 7) % MOTES)) / MOTES) / 0.55, y = 1 - (2 * k + 1) / MOTES, r = Math.sqrt(1 - y * y);
      if (u <= 0 || u >= 1) continue;
      d.set(r * Math.cos(k * 2.4), 0.6 * y, r * Math.sin(k * 2.4));
      const at = 1 - u * u;
      strip(p.copy(d).multiplyScalar(VIOLET.from * at).add(g.position), d.multiplyScalar(VIOLET.from * Math.min(1, at + 0.45 * u)).add(g.position), 0.32, 1.3 * u, 0);
    }
  }
  return {
    hull, strips, half,
    update(dt, g, you, twin) {
      n = 0;
      hull.visible = g.busy && g.on > 0;
      if (hull.visible) {
        hull.setMatrixAt(0, m.compose(g.position, g.quaternion, scale));
        hull.setColorAt(0, tint.setRGB(g.on, g.mode === 'commits' ? 1.25 : 1, 0));
        hull.instanceMatrix.needsUpdate = hull.instanceColor.needsUpdate = true;
        if (g.mode === 'gathers') motes(g); else trail(g, you);
        halo(g.position, (g.mode === 'commits' ? 0.6 : 0.45) * g.on);
      }
      if (twin !== real) [real, shone] = [twin, 0];
      if (twin) {
        shone += dt;
        halo(twin.position, 0.45 + 0.5 * Math.max(0, 1 - shone / VIOLET.shines));
        d.set(0, 0, 1).applyQuaternion(twin.quaternion); // (behind it)
        strip(p.copy(twin.position).addScaledVector(d, 0.6 * half), d.multiplyScalar(VIOLET.trails * Math.min(1, shone / VIOLET.shines)).add(p), 1.4, 0.9, 0);
      }
      strips.visible = n > 0;
      geometry.instanceCount = n;
      if (n > 0) for (const a of Object.values(of)) a.needsUpdate = true;
    },
    dispose() {
      group.remove(hull, strips);
      hull.material.dispose();
      hull.dispose();
      geometry.dispose();
      strips.material.dispose();
      use(built, -1);
    },
  };
}
