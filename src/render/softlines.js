// Lines of light with soft edges, for one that runs to you or on past your eye, where the tubes of lines.js show their flat sides: each a
// strip turned to face you, bright along its middle and nothing at its edge. As wide as it is told in the world, or a hairline, as
// wide on your screen however near it comes. One draw call, and none while there is no line.
import { AdditiveBlending, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';

// Both are the shader's own words, and tests/softlines.test.js reckons with them as they stand.
/** Half its width, `s` of the way along: from `wide.x` to `wide.y`, or `wide.z` of half your screen's height where that is more (`pixel`: half the height you see at a depth of one). */
export const HALF = 'max(mix(wide.x, wide.y, s), wide.z * depth * pixel)';
/** How much of its light is left there: it thins away nearer your eye (`eye` off it) than `near`, and over the last `tail` of its `reach`. */
export const LEFT = 'min(1.0, eye * eye / max(near * near, 1e-6)) * smoothstep(0.0, 1.0, (1.0 - s) * reach / max(tail, 1e-3))';

const CUT = '-0.3'; // the strip ends this far before your eye: what lies behind you has no place on the screen
const VERTEX = `attribute vec3 aFrom, aTo, aTone; attribute vec4 aWide; attribute vec2 aEnds;
varying vec3 vP; varying float vS;
flat varying vec3 vSide, vTone; flat varying vec4 vWide, vEnds;
void main() {
  vec3 a = (modelViewMatrix * vec4(aFrom, 1.0)).xyz, b = (modelViewMatrix * vec4(aTo, 1.0)).xyz, n = cross(a, b);
  float size = length(n), start = 0.0, stop = 1.0, pixel = 1.0 / projectionMatrix[1][1];
  if (size < 1e-4 || (a.z > ${CUT} && b.z > ${CUT})) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // behind you, or you look straight along it
  if (a.z > ${CUT}) start = (${CUT} - a.z) / (b.z - a.z);
  if (b.z > ${CUT}) stop = (${CUT} - a.z) / (b.z - a.z);
  float s = mix(start, stop, position.x), depth = -mix(a.z, b.z, s);
  vec4 wide = aWide;
  vSide = n / size; // across the line and across your sight of it
  vP = mix(a, b, s) + vSide * position.y * ${HALF};
  vS = s; vTone = aTone; vWide = aWide; vEnds = vec4(aEnds, distance(a, b), pixel);
  gl_Position = projectionMatrix * vec4(vP, 1.0);
}`;
const FRAGMENT = `uniform float uTime;
varying vec3 vP; varying float vS;
flat varying vec3 vSide, vTone; flat varying vec4 vWide, vEnds;
void main() {
  float s = vS, depth = -vP.z, eye = length(vP), pixel = vEnds.w, near = vWide.w, tail = vEnds.x, reach = vEnds.z;
  vec4 wide = vWide;
  float off = min(1.0, abs(dot(vP, vSide)) / max(${HALF}, 1e-5)), soft = 1.0 - off * off;
  float runs = 1.0 - vEnds.y * (0.5 + 0.5 * sin(s * reach * 0.045 - uTime * 21.0)); // light running out along it
  gl_FragColor = vec4(vTone * soft * soft * runs * ${LEFT}, 1.0);
}`;

/** A pool of up to `max` of them under `scene`, by `name`: begin(), add() each, end(time). */
export function createSoftLines(scene, max, name) {
  const strip = new InstancedBufferGeometry(), parts = { aFrom: 3, aTo: 3, aTone: 3, aWide: 4, aEnds: 2 };
  strip.setAttribute('position', new Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  strip.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [key, of] of Object.entries(parts)) strip.setAttribute(key, parts[key] = new InstancedBufferAttribute(new Float32Array(max * of), of).setUsage(DynamicDrawUsage));
  const { aFrom, aTo, aTone, aWide, aEnds } = parts, all = Object.values(parts), uTime = { value: 0 };
  const mesh = new Mesh(strip, new ShaderMaterial({ uniforms: { uTime }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide }));
  Object.assign(mesh, { name, frustumCulled: false, visible: false });
  scene.add(mesh);
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    /**
     * One from `from` to `to` in `color`, `strong` times: half as wide as `wide` at `from` and `tip` at `to`, and never under `hair` of half the
     * screen's height; gone toward your eye within `near`, and toward `to` over its last `tail`; `runs`: how much its light ripples, out along it.
     */
    add(from, to, color, strong, { wide = 0, tip = wide, hair = 0, near = 0, tail = 0, runs = 0 }) {
      if (n >= max || strong <= 0) return;
      const i = n * 3, j = n * 4, k = n++ * 2, f = aFrom.array, t = aTo.array, c = aTone.array, w = aWide.array, e = aEnds.array; // (set by hand: a call for each makes its numbers on the heap)
      f[i] = from.x; f[i + 1] = from.y; f[i + 2] = from.z;
      t[i] = to.x; t[i + 1] = to.y; t[i + 2] = to.z;
      c[i] = color.r * strong; c[i + 1] = color.g * strong; c[i + 2] = color.b * strong;
      w[j] = wide; w[j + 1] = tip; w[j + 2] = hair; w[j + 3] = near;
      e[k] = tail; e[k + 1] = runs;
    },
    end(time) {
      strip.instanceCount = n;
      mesh.visible = n > 0;
      uTime.value = time % 1000;
      if (n > 0) for (const part of all) part.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      strip.dispose();
      mesh.material.dispose();
    },
  };
}
