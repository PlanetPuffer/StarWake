// What a railgun's slug leaves along its way (slugline.js; the destroyers' design, §5, H1): a thin line of burning metal, white-hot, that cools to orange and breaks up
// from the muzzle on into embers, which drift apart, never further off the line than it harms, and go dark as its harm ends. Every bit is soft all round, and
// no wider on your screen near you than it is a little way off. One draw call for all the lines there are, none while there are none: each ember's own numbers
// lie in the graphics card and only the lines' ends and ages are sent, so a frame costs next to nothing.
import { AdditiveBlending, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';

/** How many embers one line has. */
export const EMBERS = 1200;
const EACH = EMBERS + 1; // (the line itself first)
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const num = (x) => x.toFixed(4);

const shared = ({ lasts, wide, slug }) => `
#define LASTS ${num(lasts)}
#define WIDE ${num(wide)}
#define SLUG ${num(slug)}
flat varying vec4 vKind; // the line: 0, its age, its reach, the pixel; an ember: 1, half its length in its own width, how hot, how bright
varying vec3 vP; varying vec2 vAt;
flat varying vec3 vSide;
/** Seconds since the metal \`x\` down the line began to go: the muzzle's first. */
float since(float x, float age) { return age - min(0.9, x * 0.0011); }
/** Hot metal: white, then orange, then a dull red, as \`h\` goes from 1 to 0. */
vec3 metal(float h) { return mix(mix(vec3(0.5, 0.06, 0.01), vec3(1.0, 0.36, 0.07), smoothstep(0.0, 0.45, h)), vec3(1.0, 0.86, 0.66), smoothstep(0.55, 1.0, h)); }`;

const vertex = (lanes) => `uniform vec3 uFrom[${lanes}], uTo[${lanes}]; uniform float uAge[${lanes}], uTime;
attribute vec4 aWhere, aLife; attribute vec2 aIs; // on (units), turn, off, out; drift, how long, when it lights, when it is out; which line, how bright (below 0: the line)
void main() {
  int k = int(aIs.x + 0.5);
  vec3 from = uFrom[k], to = uTo[k], dir = to - from;
  float age = uAge[k], reach = length(dir), pixel = 1.0 / projectionMatrix[1][1];
  dir /= reach;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vSide = vec3(0.0); vP = vec3(0.0); vAt = vec2(0.0); vKind = vec4(0.0);
  if (aIs.y < 0.0) {
    vec3 a = (modelViewMatrix * vec4(from, 1.0)).xyz, b = (modelViewMatrix * vec4(to, 1.0)).xyz, n = cross(a, b);
    float size = length(n), start = 0.0, stop = 1.0;
    if (size < 1e-4 || (a.z > -0.3 && b.z > -0.3)) return;
    if (a.z > -0.3) start = (-0.3 - a.z) / (b.z - a.z);
    if (b.z > -0.3) stop = (-0.3 - a.z) / (b.z - a.z);
    float s = mix(start, stop, position.x), depth = -mix(a.z, b.z, s);
    vSide = n / size;
    vAt = vec2(s * reach, position.y * max(WIDE, 0.014 * depth * pixel));
    vP = mix(a, b, s) + vSide * vAt.y;
    vKind = vec4(0.0, age, reach, pixel);
    gl_Position = projectionMatrix * vec4(vP, 1.0);
    return;
  }
  float on = aWhere.x + aLife.x * age, late = min(0.9, aWhere.x * 0.0011), born = aLife.z + late;
  if (on > reach || age <= born || age >= aLife.w) return;
  float old = age - born, turn = aWhere.y + 0.5 * old, off = min(WIDE * 0.94, aWhere.z + aWhere.w * (1.0 - exp(-1.1 * old)));
  vec3 u = normalize(abs(dir.y) > 0.99 ? vec3(1.0, 0.0, 0.0) : cross(vec3(0.0, 1.0, 0.0), dir)), v = cross(dir, u);
  vec3 c = (modelViewMatrix * vec4(from + dir * on + (u * cos(turn) + v * sin(turn)) * off, 1.0)).xyz;
  float depth = -c.z;
  if (depth < 0.5) return;
  float left = (aLife.w - age) / (aLife.w - born), own = 0.55 + 0.75 * fract(aWhere.y * 3.7), r = own * clamp(0.3, 0.0062 * depth * pixel, 0.0125 * depth * pixel); // (a light's edge, its heart a third of that)
  vec3 way = (modelViewMatrix * vec4(dir, 0.0)).xyz;
  vec2 flat2 = way.xy - c.xy * (way.z / c.z); // (as it lies across your sight)
  float shown = length(flat2), part = min(0.5 * aLife.y * (0.3 + 0.7 * left) * shown, 2.2 * r);
  float tilt = (fract(aWhere.y * 5.3) - 0.5) * (0.5 + 0.9 * old);
  flat2 = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * (shown > 1e-4 ? flat2 / shown : vec2(1.0, 0.0));
  float x = mix(-1.0, 1.0, position.x) * (part + r), y = position.y * r;
  vP = c + vec3(flat2 * x + vec2(-flat2.y, flat2.x) * y, 0.0);
  vAt = vec2(x, y) / r;
  float lit = smoothstep(0.0, 0.1, old) * smoothstep(0.0, 0.3, left) * smoothstep(1.0, 9.0, depth) * min(1.0, 0.7 / r); // (far off they lie close: no brighter together for it)
  vKind = vec4(1.0, part / r, left, aIs.y * lit * (0.8 + 0.2 * sin(uTime * (9.0 + 9.0 * fract(aWhere.y * 7.0)) + aWhere.y * 9.0)));
  gl_Position = projectionMatrix * vec4(vP, 1.0);
}`;

const FRAGMENT = `
float rough(float x) { float i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 12.9898) * 43758.5453), fract(sin((i + 1.0) * 12.9898) * 43758.5453), f); }
void main() {
  if (vKind.x > 0.5) {
    float d = length(vec2(vAt.x / (1.0 + vKind.y), vAt.y)); // (a spark, pointed at both its ends)
    if (d >= 1.0) discard;
    float soft = (1.0 - d * d) * (1.0 - d * d), heart = smoothstep(0.7, 0.0, d);
    gl_FragColor = vec4(metal(vKind.z) * vKind.w * (0.55 * soft * soft + 1.5 * heart), 1.0);
    return;
  }
  float x = vAt.x, age = vKind.y, reach = vKind.z, eye = length(vP), depth = -vP.z, gone = since(x, age);
  if (x > reach * age / SLUG) discard;
  float fine = 1.0 - smoothstep(1.0, 5.0, fwidth(x)), heat = 1.0 - smoothstep(0.0, 1.6, gone);
  float metalled = mix(0.5, rough(x * 0.31), 0.4 * fine) * 0.55 + rough(x * 0.07 + 31.0) * 0.45; // where there is more of it, and it holds longer
  float eaten = 0.95 * smoothstep(0.1, 3.3, gone), holds = smoothstep(eaten - 0.22, eaten + 0.1, metalled) * (1.0 - smoothstep(2.4, 3.0, gone));
  float sways = (rough(x * 0.045 + 7.0) - 0.5) * 1.5 * max(0.0, gone), off = abs(vAt.y - clamp(sways, -1.4, 1.4));
  float thin = clamp(0.2, 0.0022 * depth * vKind.w, 0.0075 * depth * vKind.w);
  float q = off / thin, core = exp(-q * q) , glow = exp(-off / (3.2 * thin));
  float edge = 1.0 - min(1.0, abs(vAt.y) / max(WIDE, 0.014 * depth * vKind.w));
  float haze = edge * edge * 0.1 * smoothstep(10.0, 90.0, eye) * (1.0 - smoothstep(0.6, LASTS, age)); // the air round it, as wide as it harms
  float ends = smoothstep(0.0, 6.0, x) * smoothstep(0.0, 90.0, reach - x) * smoothstep(1.0, 12.0, eye);
  gl_FragColor = vec4(metal(heat) * ends * (holds * edge * (1.25 * core + 0.16 * glow) * (0.5 + 0.5 * heat) + haze), 1.0);
}`;

/** Every line under `root`, `lanes` at once at the most, each alight `lasts` s, `wide` half across, its slug down it in `slug` s. Each frame `begin()`, `add(from, to, age)` for each, `end(time)`. */
export function createBurningLines(root, { lanes, lasts, wide, slug, reach }) {
  const strip = new InstancedBufferGeometry(), where = [], life = [], is = [];
  for (let k = 0; k < lanes; k++) {
    where.push(0, 0, 0, 0); life.push(0, 0, 0, 0); is.push(k, -1);
    for (let i = 0; i < EMBERS; i++) {
      const on = ((i + rnd(i, 1)) / EMBERS) ** 1.4 * reach, // (closer together by the muzzle, where you look at it from the side)
        near = Math.max(0, 1 - on / 800); // (the muzzle's are out first)
      where.push(on, rnd(i, 2) * Math.PI * 2, 0.1 + 0.4 * rnd(i, 3), wide * (0.15 + 0.85 * rnd(i, 4)));
      life.push(1 + 5 * rnd(i, 5), 0.3 + 1.7 * rnd(i, 6) ** 2, 0.05 + 1.5 * rnd(i, 7), lasts - 0.05 - (0.15 + 0.6 * near) * rnd(i, 8));
      is.push(k, 0.35 + 0.9 * rnd(i, 10) ** 2);
    }
  }
  strip.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  strip.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, list, of] of [['aWhere', where, 4], ['aLife', life, 4], ['aIs', is, 2]]) strip.setAttribute(name, new InstancedBufferAttribute(new Float32Array(list), of));
  const points = () => ({ value: Array.from({ length: lanes }, () => new Vector3()) });
  const uniforms = { uFrom: points(), uTo: points(), uAge: { value: new Float32Array(lanes) }, uTime: { value: 0 } }, own = shared({ lasts, wide, slug });
  const mesh = new Mesh(strip, new ShaderMaterial({ uniforms, vertexShader: own + vertex(lanes), fragmentShader: own + FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2 }));
  Object.assign(mesh, { name: 'burning lines', frustumCulled: false, visible: false });
  root.add(mesh);
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(from, to, age) {
      if (n >= lanes) return;
      uniforms.uFrom.value[n].copy(from);
      uniforms.uTo.value[n].copy(to);
      uniforms.uAge.value[n++] = age;
    },
    end(time) {
      strip.instanceCount = n * EACH;
      mesh.visible = n > 0;
      uniforms.uTime.value = time % 1000;
    },
    dispose() { root.remove(mesh); strip.dispose(); mesh.material.dispose(); },
  };
}
