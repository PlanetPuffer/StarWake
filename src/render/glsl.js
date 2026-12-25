// Shared GLSL: 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT) and fbm, whole or in parts; and a cheap value noise.
export const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
// Octaves from..to - 1 of an fbm of p, summed: with fbmNorm, an fbm in parts.
float octaves(vec3 p, int from, int to) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 8; i++) {
    if (i >= to) break;
    if (i >= from) sum += amp * snoise(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    amp *= 0.5;
  }
  return sum;
}
float fbmNorm(int count) { return 1.0 / (1.0 - exp2(-float(count))); }
float fbm(vec3 p, int count) { return octaves(p, 0, count) * fbmNorm(count); }
`;

/** The value noise a ship's paint wears and burns by: `noise3`, 0 to 1, far cheaper than the simplex above. */
export const WEAR_GLSL = `float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }`;

/**
 * A hard-used hull, on top of its paint: how worn it is (`worn`, 0 to 1) is the one number a ship gives. Plates a little
 * apart in tone, their edges rubbed pale, scratches and grime run aft, and soot where `soot` says: xyz a place and w its
 * size, over 0 an engine's or a gun's mouth, under 0 a vent with its streak aft (0 none). `at` the point, `edge` how far
 * the nearest sharp edge is, `panel` the panel map's tone there. `aftMarks` is kitship.js wearMap stretched aft (r grime,
 * g scratches, b patches), `fine` the same laid small (b): its mip levels are what fades each mark into plain paint
 * before it is finer than a pixel, so none shimmers and none costs a noise.
 */
export const HARD_GLSL = `
vec3 hardUse(vec3 paint, vec3 base, vec3 at, float edge, float panel, vec4 soot, vec4 aftMarks, float fine, float worn) {
  float side = 1.0 - smoothstep(0.55, 0.85, abs(normalize(cross(dFdx(at), dFdy(at))).z)); // faces fore and aft take no streaks
  paint *= max(0.3, 1.0 + worn * ((panel - 0.86) * 1.7 + (aftMarks.b - 0.5) * 0.22)); // plate by plate, and in broad patches
  paint *= 1.0 - 0.4 * worn * aftMarks.r * side;
  paint = mix(paint, base * 1.8 + 0.05, 0.38 * worn * aftMarks.g * side);
  float wide = 0.02 + 0.3 * smoothstep(0.5, 0.8, fine), px = fwidth(edge) + 1e-4;
  float chip = (1.0 - smoothstep(wide - px, wide + px, edge)) * min(1.0, wide / px);
  paint = mix(paint, base * 1.45 + 0.03, 0.5 * worn * chip);
  if (soot.w != 0.0) {
    float r = abs(soot.w);
    vec3 from = at - soot.xyz;
    if (soot.w > 0.0) {
      float d = length(from * vec3(1.0, 1.0, 0.55)) / r + (fine - 0.5) * 0.7;
      paint = mix(paint, vec3(0.085, 0.05, 0.034), 0.55 * worn * (1.0 - smoothstep(0.8, 1.8, d))); // browned by the heat
      paint = mix(paint, vec3(0.012, 0.011, 0.01), 0.9 * worn * (1.0 - smoothstep(0.45, 1.25, d)));
    } else {
      float aft = from.z / (r * 7.0), across = length(from.xy) / (r * (0.7 + max(aft, 0.0)));
      float streak = step(0.0, aft) * (1.0 - smoothstep(0.1, 1.0, aft)) * (1.0 - smoothstep(0.4, 1.0, across));
      paint = mix(paint, vec3(0.014, 0.012, 0.01), worn * streak * min(0.85, 0.4 + 1.1 * aftMarks.r + 0.3 * fine));
    }
  }
  return paint;
}`;
