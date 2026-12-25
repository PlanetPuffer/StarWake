// The Maelstrom's beams: dark energy. A near-black violet body, round, its rim brightening and fading out softly,
// streaks and two forks of violet lightning running out along it. Each is worked out from how near the eye's ray passes
// the beam's axis, so it is round from anywhere and needs no outline; one passing close by the camera thins to a veil.
// It lies over what is behind it rather than adding to it, so fifteen crossing do not white out. Widths are the world's.
import * as THREE from 'three';

const NOISE = `
float h2(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n2(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }`;
const VERT = `uniform float uHalf; varying vec3 vP, vA, vD; varying float vLen;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vP = mv.xyz; vec3 along = mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0);
  vD = normalize(along); vLen = 2.0 * uHalf * length(along); vA = (modelViewMatrix * vec4(0.0, -uHalf, 0.0, 1.0)).xyz; gl_Position = projectionMatrix * mv; }`;
/** From the eye's ray: `s` how far out along the beam, `r` how far off its axis in half widths, `x` the side of it. */
const FRAG = `uniform float uTime, uWidth, uSwell, uSeed; varying vec3 vP, vA, vD; varying float vLen; ${NOISE}
void main() {
  vec3 rd = normalize(vP), w0 = -vA; float b = dot(rd, vD), d = dot(rd, w0), e = dot(vD, w0), den = max(1.0 - b * b, 1e-5);
  float s = clamp((e - b * d) / den, 0.0, vLen); vec3 q = vA + vD * s; vec3 off = rd * max(dot(rd, q), 0.0) - q;
  float width = uWidth * mix(0.6, 1.0, uSwell) * mix(0.55, 1.0, smoothstep(0.0, 55.0, s)); // it leaves the ball narrow
  float r = length(off) / max(width, 1e-3), x = dot(off, normalize(cross(vD, w0))) / max(width, 1e-3);
  float near = mix(0.16, 1.0, smoothstep(40.0, 260.0, length(q))); // a veil where it passes the camera
  vec3 col; float a;
  float round_ = sqrt(max(0.0, 1.0 - min(r * r, 1.0))), inside = 1.0 - smoothstep(0.7, 1.1, r);
  float flow = s + uSeed * 137.0;
  float streak = smoothstep(0.55, 0.9, n2(vec2(x * 5.0 + uSeed, flow * 0.012 - uTime * 7.0)) * 0.65 + n2(vec2(x * 11.0 + 7.0, flow * 0.03 - uTime * 13.0)) * 0.45);
  float arc = 0.0, beat = floor(uTime * 12.0);
  for (int k = 0; k < 2; k++) { // two thin forks of lightning wandering across it, in stretches
    float o = float(k) * 17.0 + uSeed * 5.0;
    float path = (n2(vec2(flow * 0.028 - uTime * 7.0, o + beat)) - 0.5) * 2.0 + (n2(vec2(flow * 0.13 - uTime * 22.0, o + 3.0)) - 0.5) * 0.6;
    float on = smoothstep(0.52, 0.72, n2(vec2(flow * 0.011 - uTime * 5.0, o)));
    arc = max(arc, on * (smoothstep(0.075, 0.0, abs(x - path)) + 0.35 * smoothstep(0.28, 0.0, abs(x - path))) * inside);
  }
  float rim = smoothstep(0.4, 0.9, r) * (1.0 - smoothstep(0.9, 1.3, r));
  col = mix(vec3(0.012, 0.0, 0.035), vec3(0.08, 0.025, 0.2), 1.0 - round_);
  col = mix(col, vec3(0.36, 0.16, 0.82), rim);
  col += streak * inside * vec3(0.18, 0.06, 0.46);
  col = mix(col, vec3(0.56, 0.34, 0.97), min(arc, 1.0));
  a = max((1.0 - smoothstep(0.78, 1.3, r)) * mix(0.9, 0.72, smoothstep(0.5, 1.0, r)), min(arc, 1.0) * 0.9);
  a *= near * uSwell; // it goes by fading, never thinned to a line, which would read as a warning
  if (a < 0.004) discard;
  gl_FragColor = vec4(col * a, a);
}`;
const material = () => new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uWidth: { value: 7 }, uSwell: { value: 1 }, uHalf: { value: 1 }, uSeed: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG,
  side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});
/** The small flare where a beam leaves the ball. */
const flare = () => new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN, vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float uSwell; varying vec3 vN, vV; void main() { float n = abs(dot(normalize(vN), normalize(vV)));
  float a = pow(n, 2.5) * uSwell; vec3 col = mix(vec3(0.34, 0.14, 0.8), vec3(0.74, 0.64, 0.92), 0.35 * pow(n, 9.0));
  gl_FragColor = vec4(col * a, a * 0.85); }`,
  uniforms: { uSwell: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

const BALL_OF = new THREE.SphereGeometry(1, 20, 14);
/**
 * A beam from `from` the way `dir` (a unit vector), `long`, hitting `half` wide either side, all in the units
 * of the group it is added to (`unit` of the world's to one of them). `swell` 0 to 1: how far it has come in, or is left.
 */
export function beam(from, dir, { long, unit, half = 3.5, swell = 1, time = 0 }) {
  const group = new THREE.Group(), d = new THREE.Vector3(...dir), mat = material(), over = 1.45 * (half / unit);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(over, over, long, 12, 1, false), mat);
  body.position.set(...from).addScaledVector(d, long / 2);
  body.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  Object.assign(mat.uniforms.uTime, { value: time });
  mat.uniforms.uWidth.value = half;
  mat.uniforms.uSwell.value = swell;
  mat.uniforms.uHalf.value = long / 2;
  mat.uniforms.uSeed.value = Math.abs(dir[0] * 7.3 + dir[1] * 13.1 + dir[2] * 3.7) % 1;
  const root = new THREE.Mesh(BALL_OF, flare());
  root.material.uniforms.uSwell.value = swell;
  root.position.set(...from);
  root.scale.setScalar((1.2 * half) / unit);
  for (const m of [body, root]) { m.frustumCulled = false; group.add(m); }
  return group;
}
