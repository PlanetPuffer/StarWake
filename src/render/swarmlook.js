// How the Swarm's machines are painted and lit (their shapes: gen/warships/swarm.js; who draws them: droneswarmview.js).
// Hundreds of them share one material and one mesh of lights. A hull gives off a share of its own paint and shows a pale
// edge, so one between you and the sun is still steel and not a black hole. Each drone carries four numbers (`light`): how
// far its gun is lit, a white signal passing over it, how hard its engines burn, and whether it has power at all.
// The lights are what is read from afar: a small pale one at every engine, never smaller than a pixel or so, drawn over
// what is behind it and not only added to it, so they show against a bright sky as against a black one; and at a lit gun
// a hot one that outshines them all, its engines burning the same colour, so it reads from behind too.
import * as THREE from 'three';
import { SLOTS } from '../gen/shipkit/kit.js';
import { COMMAND_POD, DRONE_GUN, DRONE_PIECES, DRONE_POD, SWARM_PAINT, SWARM_PAINTS } from '../gen/warships/swarm.js';
import { panelMap } from './kitship.js';

export const WRECK_LIFE = 1.5; // a drone's pieces are gone after so long (s)
const FINISH = { body: [0.56, 0.18, 1], accent: [0.55, 0.12, 1], patch: [0.6, 0.18, 1], dark: [0.5, 0.45, 0.6], metal: [0.38, 0.6, 0.4], soot: [0.9, 0, 0] }; // roughness, metalness, how much its panel lines show
const FILL = [0.24, 0.52], RIM = 0x9fb4cc;      // the share of its paint a hull gives off, close by (its own light and shade model it there) and from afar; and the light along its edge
const TELL = 0xff7a22, SIGNAL = 0xeaf4ff;
const slot = (name) => SLOTS.indexOf(name), color = (hex) => new THREE.Color(hex), glsl = (hex) => { const c = color(hex); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(4)).join(', ')})`; };

/** The paints of a Swarm flown by `side` (nobody's if it is neither navy's). */
export const swarmPaints = (side) => ({ ...SWARM_PAINT, ...SWARM_PAINTS[side] });

const VERTEX = `
attribute float slot, lit, round; attribute vec3 edge;
#ifdef USE_INSTANCING
attribute vec4 light; attribute vec2 broken; // …and one that has broken up: for how long, and its own number, 0 to 1
#else
uniform vec4 light;
#endif
uniform vec3 uPaint[${SLOTS.length}]; uniform vec3 uFinish[${SLOTS.length}]; uniform vec3 uPiece[${DRONE_PIECES.length}];
varying vec3 vPaint, vFinish, vEdge; varying vec4 vLight; varying float vLit, vKind, vNose, vBurnt;
vec3 spun(vec3 v, vec3 axis, float a) { return v * cos(a) + cross(axis, v) * sin(a) + axis * dot(axis, v) * (1.0 - cos(a)); }
void main() {
  int k = int(slot + 0.5);
  vPaint = uPaint[k]; vFinish = uFinish[k]; vEdge = edge; vLit = lit; vLight = light; vBurnt = 0.0; vNose = position.z;
  vKind = k == ${slot('lamp')} ? 1.0 : k == ${slot('fire')} ? 2.0 : k == ${slot('vein')} ? 3.0 : 0.0;
  vec3 movedAt = position, movedNormal = normal;
#ifdef USE_INSTANCING
  if (broken.x > 0.0) {
    int p = int(round + 0.5);
    float n = float(p), t = broken.x, s = broken.y * 6.28318;
    vec3 way = normalize(vec3(sin(s * 7.0 + n * 2.1), cos(s * 5.0 + n * 3.7), sin(s * 11.0 + n * 1.3))), mid = uPiece[p];
    float a = t * (2.5 + 5.0 * fract(broken.y * 13.0 + n * 0.37)), left = 1.0 - smoothstep(${(WRECK_LIFE * 0.6).toFixed(2)}, ${WRECK_LIFE.toFixed(2)}, t);
    movedAt = spun((position - mid) * left, way, a) + mid + (normalize(mid + way * 0.7) * 5.0 + way * 1.5) * (1.0 - exp(-1.6 * t));
    movedNormal = spun(normal, way, a);
    vBurnt = 1.0; vLight = vec4(0.0, 0.0, 0.0, 0.5);
    vNose = (0.75 - 0.75 * t) * (p == 1 ? smoothstep(-1.4, -0.8, position.z) : p > 1 ? smoothstep(0.95, 0.5, length(position.xy)) : 0.0); // how hot its torn end still is
  }
#endif`;
const FRAGMENT = `
uniform float uLantern; uniform float uIdle; uniform vec3 uTell; uniform vec3 uBrace;
varying vec3 vPaint, vFinish, vEdge; varying vec4 vLight; varying float vLit, vKind, vNose, vBurnt;
void main() {`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', `
      float side = min(vEdge.x, min(vEdge.y, vEdge.z)), rubbed = 1.0 - smoothstep(0.012, 0.03, side); // bare along its edges
      vec3 paint = mix(vPaint * mix(vec3(1.0), texture2D(map, vMapUv).rgb, vFinish.z), vPaint * 1.35 + 0.05, 0.6 * rubbed) * (1.0 - 0.5 * vBurnt);
      diffuseColor.rgb = vKind > 0.5 ? vec3(0.0) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      if (vKind > 2.5) totalEmissiveRadiance += vPaint * uLantern * (0.5 + 0.5 * facing);
      else if (vKind > 1.5) totalEmissiveRadiance += mix(mix(vPaint, vec3(1.0), 0.6 * vLit * vLit), uTell * 1.2, vLight.x) * (0.15 + 0.85 * vLit) * (0.25 + 1.1 * vLight.z) * vLight.w;
      else if (vKind > 0.5) totalEmissiveRadiance += uTell * (0.05 * vLight.w + 3.2 * vLight.x);
      else {
        totalEmissiveRadiance += paint * mix(${FILL[0]}, ${FILL[1]}, smoothstep(25.0, 160.0, length(vViewPosition))) * mix(vLit, 1.0, 0.25) * (0.45 + 0.55 * facing) * (0.4 + 0.6 * vLight.w)
          + ${glsl(RIM)} * 0.32 * pow(saturate(1.0 - facing), 2.5) * vLight.w;
        totalEmissiveRadiance += ${glsl(SIGNAL)} * 0.5 * vLight.y * vLight.w * (0.3 + 0.7 * facing);
        totalEmissiveRadiance += uTell * 0.55 * max(0.0, vLight.x - uIdle) * smoothstep(0.4, -2.2, vNose) * vLit; // its gun's light on its own shoulders
        totalEmissiveRadiance += vec3(2.4, 0.6, 0.08) * vBurnt * pow(max(0.0, vNose), 3.0);
        if (uBrace.g > 0.0) totalEmissiveRadiance += uBrace * (0.05 + rubbed) * vFinish.z; // as any boss's hull braces
      }`)
    .replace('#include <aomap_fragment>', 'if (vKind < 0.5) { reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.3 + 0.7 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit; }');
}

/** The hulls' material in `paints`: `u` its own uniforms (a command drone's: `light`, `uLantern`, `uBrace`); its gun lights in `tell`, which light the barrel only past `idle`. */
export function hullMaterial(paints, tell = TELL, idle = 0) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap() });
  m.userData.u = {
    uPaint: { value: SLOTS.map((s) => color(paints[s] ?? paints.body)) }, uFinish: { value: SLOTS.map((s) => new THREE.Vector3(...(FINISH[s] ?? [1, 0, 0]))) },
    uPiece: { value: DRONE_PIECES.map((p) => new THREE.Vector3(...p)) }, light: { value: new THREE.Vector4(0, 0, 0.3, 1) }, uLantern: { value: 0 }, uTell: { value: color(tell) }, uIdle: { value: idle }, uBrace: { value: new THREE.Color(0, 0, 0) },
  };
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => 'swarm hull';
  return m;
}

const GLOW = 0, STREAK = 1, HOT = 2, CORE = 3;
/** Lights as flat squares that face you: `[kind, at, size, long]` each. */
function lightsOf(lights) {
  const at = [], centre = [], kind = [], index = [];
  lights.forEach(([what, [x, y, z], size, long = 0], n) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { at.push(a, b, 0); centre.push(x, y, z); kind.push(what, size, long); }
    index.push(4 * n, 4 * n + 1, 4 * n + 2, 4 * n, 4 * n + 2, 4 * n + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('centre', new THREE.Float32BufferAttribute(centre, 3));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
  g.setIndex(index);
  return g;
}
const pods = ({ x, y, z, r }, wide, long) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => [[STREAK, [a * x, b * y, z - 0.1], r * 0.9, long], [GLOW, [a * x, b * y, z], r * wide]]);
/** A drone's lights: its four engines and its gun, `gun` across as it fires. */
export const droneLights = (gun = 1.7) => lightsOf([...pods(DRONE_POD, 2.4, 6), [HOT, [0, 0, -DRONE_GUN], gun]]);
/** A command drone's: its engines, and its lantern. */
export const commandLights = () => lightsOf([...pods(COMMAND_POD, 1.7, 11), [CORE, [0, 0, 0], 5.2]]);

/** Every machine's lights, its engines' in `tone`, its guns' in `tell`, which show only as they are lit past `idle`. `uPixel`: the world's units to a pixel, one unit off (see `pixelAt`). */
export function lightsMaterial(tone, tell = TELL, idle = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { uTone: { value: color(tone).lerp(color(0xffffff), 0.35) }, uTell: { value: color(tell) }, uPixel: { value: 0.002 }, uLantern: { value: 0 }, light: { value: new THREE.Vector4(0, 0, 0.3, 1) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 centre, kind; uniform float uPixel, uLantern; uniform vec3 uTone, uTell;
      #ifdef USE_INSTANCING
      attribute vec4 light;
      #else
      uniform vec4 light;
      #endif
      varying vec2 vAt; varying vec4 vTone; varying float vStreak;
      void main() {
        #ifdef USE_INSTANCING
        mat4 stand = modelViewMatrix * instanceMatrix;
        #else
        mat4 stand = modelViewMatrix;
        #endif
        vec4 c = stand * vec4(centre, 1.0);
        float unit = length(stand[0].xyz), pixel = uPixel * max(1.0, -c.z), size = kind.y * unit;
        vAt = position.xy; vStreak = 0.0;
        vec3 white = ${glsl(SIGNAL)}, tone = mix(uTone, uTell * 1.2, light.x);
        float near = smoothstep(6.0, 60.0, -c.z); // a hundred of them going by your cockpit must not blind you
        if (kind.x < 0.5) { // an engine's light: a point from afar, a small halo close by, white and wider as an order passes
          float least = pixel * (1.25 + 0.9 * light.y), r = size * (0.75 + 0.35 * light.z + 0.7 * max(light.x, light.y)), far = smoothstep(0.12, 0.8, least / r);
          r = max(r, least);
          c.xy += position.xy * r;
          c.z += unit * mix(0.2, 3.0, min(1.0, 2.5 * far)); // from afar its own hull does not hide it
          vTone = vec4(mix(tone, white, light.y) * mix(0.55 + 0.35 * light.z + 1.5 * light.y, 1.0 + 1.7 * light.y, far), 0.55 + 0.35 * far) * light.w * mix(0.35, 1.0, near);
        } else if (kind.x < 1.5) { // its flame, as long as it flies fast
          vec3 back = normalize(stand[2].xyz), side = cross(back, normalize(c.xyz));
          float slant = length(side), t = position.y * 0.5 + 0.5, burn = light.z * light.z;
          c.xyz += back * t * unit * kind.z * burn + side / max(slant, 0.05) * position.x * max(kind.y * unit * (1.0 - 0.6 * t), pixel * 0.6);
          vStreak = 1.0; vAt = vec2(position.x, t);
          vTone = vec4(tone * (0.5 + 0.5 * light.z), 0.35) * light.w * smoothstep(0.05, 0.3, burn) * min(1.0, slant * 3.0) * mix(0.12, 0.8, near);
        } else if (kind.x < 2.5) { // its gun lighting: the brightest thing on it
          float tell = max(0.0, light.x - ${idle.toFixed(3)}) * ${(1 / (1 - idle)).toFixed(3)}, r = max(size * (0.25 + 0.75 * tell), pixel * (1.0 + 2.6 * tell));
          c.xy += position.xy * r;
          c.z += unit * 1.2;
          vTone = vec4(mix(uTell, vec3(1.0, 0.75, 0.45), 0.35 * tell) * 2.6, 0.95) * smoothstep(0.0, 0.35, tell);
        } else { // a command drone's lantern
          c.xy += position.xy * max(size * (0.55 + 0.45 * uLantern), pixel * 3.0);
          c.z += unit * 2.0;
          vTone = vec4(white * 1.15, 0.7) * uLantern;
        }
        gl_Position = vTone.a > 0.0 ? projectionMatrix * c : vec4(0.0);
      }`,
    fragmentShader: `varying vec2 vAt; varying vec4 vTone; varying float vStreak;
      void main() {
        float a = vStreak > 0.5 ? (1.0 - vAt.x * vAt.x) * pow(clamp(1.0 - vAt.y, 0.0, 1.0), 1.6) : pow(max(0.0, 1.0 - length(vAt)), 2.1) * 1.15;
        gl_FragColor = vTone * a;
      }`,
  });
}

/** The world's units to a pixel, one unit off, through `camera` on a screen `height` pixels high. */
export const pixelAt = (camera, height) => (2 * Math.tan((camera.fov * Math.PI) / 360)) / height;
/** What of a hull is a light, for its wreck to be dark there (wreckage.js cutMesh): the colour of triangle `t` into `out`. */
export const wreckPaint = (geometry, paints) => (t, out) => {
  const name = SLOTS[geometry.attributes.slot.getX(3 * t)];
  out.setHex(name === 'lamp' || name === 'fire' || name === 'vein' ? 0x20242a : paints[name] ?? paints.body);
  return true;
};
