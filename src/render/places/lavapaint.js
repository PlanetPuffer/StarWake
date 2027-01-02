// What the lava country is painted with (see lava.js): its sky, baked once, and the shaders of its ground, its columns of basalt, its
// lava and its falls. They share one air and one light: the sun's, cold and low through a gap under the ash, and the fire's from below.
import { OUT, PARS, SHADOW_TWO } from './kit.js';

/** Of `vDir`: a roof of ash lit red from under it on the fire's side, a clear cold strip at the horizon, and far off the great volcano under its own smoke. */
export const SKY = /* glsl */ `
varying vec3 vDir;
uniform vec4 uMood; // how red the ash is, how green the strip, how high the ash begins, where in the noise it is
uniform vec2 uFire; // the way the most fire lies
uniform vec4 uPeak; // the volcano: its way (x, z), how high it stands, whether it is there
${PARS}
float many(vec3 p) { return fbm(p) * 0.72 + 0.28 * fbm(p * 4.3 + 3.0); }
float ash(vec3 d) { vec2 q = d.xz / (max(d.y, 0.0) + 0.16); vec3 p = vec3(q * 0.62 + uMood.w, 1.0 + uMood.w); p.xy += 0.9 * (vec2(fbm(p * 0.9 + 2.0), fbm(p * 0.9 + 6.0)) - 0.5); return many(p); }
void main() {
  vec3 d = normalize(vDir); vec2 way = normalize(d.xz + 1e-5); float s = max(dot(d, uSunWay), 0.0), up = max(d.y, 0.0), by = max(0.5 + 0.5 * dot(way, normalize(uSunWay.xz)), 0.0), by2 = by * by;
  vec3 pale = mix(vec3(0.27, 0.38, 0.47), vec3(0.34, 0.44, 0.38), uMood.y), deep = mix(vec3(0.05, 0.16, 0.27), vec3(0.07, 0.21, 0.25), uMood.y);
  vec3 c = mix(mix(deep, pale, by2), mix(vec3(0.035, 0.12, 0.2), vec3(0.2, 0.42, 0.46), by2), smoothstep(0.0, 0.2, up));
  float bars = many(vec3(d.x * 1.8, d.y * 21.0, d.z * 1.8) + uMood.w); c = mix(c, mix(vec3(0.1, 0.1, 0.15), vec3(0.75, 0.55, 0.42), by2), smoothstep(0.53, 0.68, bars) * smoothstep(0.015, 0.06, up) * 0.75);
  float a = ash(d), e = 0.035, slope = (ash(normalize(d + vec3(0.0, e, 0.0))) - a) / e, edge = uMood.z + 0.045 * (many(vec3(d.xz * 2.1, 4.0 + uMood.w)) - 0.5) + 0.03 * (a - 0.5), roof = smoothstep(edge - 0.02, edge + 0.035, up + 0.06 * (a - 0.5));
  float fire = 0.25 + 0.75 * smoothstep(-0.4, 0.9, dot(way, uFire)), lit = smoothstep(0.44, 0.66, a + 0.05 * slope) * (0.3 + 0.7 * smoothstep(0.75, 0.16, up));
  vec3 under = mix(vec3(0.026, 0.022, 0.036), vec3(0.09, 0.075, 0.108), smoothstep(0.4, 0.66, a)) + vec3(0.14, 0.17, 0.19) * by2 * by * smoothstep(0.6, 0.2, up) * smoothstep(0.4, 0.7, a);
  vec3 red = mix(vec3(0.3, 0.07, 0.11), vec3(0.42, 0.08, 0.05), uMood.x), hot = mix(vec3(0.72, 0.22, 0.17), vec3(0.95, 0.34, 0.1), uMood.x);
  under += lit * mix(vec3(0.07, 0.025, 0.045), mix(red, hot, smoothstep(0.58, 0.74, a)), fire) * (1.0 - 0.45 * by);
  c = mix(c, under, roof);
  // the mountain, its streams, and its smoke, leaning with the wind, with lightning in it
  float turn = atan(way.x * uPeak.y - way.y * uPeak.x, dot(way, uPeak.xy)), top = uPeak.z, wide = abs(turn);
  if (uPeak.w > 0.5 && wide < 1.2) {
    float h = (d.y - top) / 0.5, lean = turn + 0.34 * h * h + 0.05 * (fbm(vec3(h * 5.0, 2.0, 1.0)) - 0.5), w = 0.03 + 0.3 * h * h + 0.12 * max(h, 0.0);
    if (h > -0.03 && h < 1.3) {
      float puff = many(vec3(lean * 6.0, h * 6.0, 3.0 + uMood.w)), body = smoothstep(w, w * 0.62, abs(lean) + w * 0.9 * (puff - 0.5)) * smoothstep(-0.03, 0.0, h) * smoothstep(1.25, 0.5, h);
      c = mix(c, mix(vec3(0.03, 0.026, 0.04), vec3(0.2, 0.22, 0.26), smoothstep(0.35, 0.7, puff)) + vec3(1.5, 0.42, 0.09) * exp(-max(h, 0.0) * 9.0) * (0.25 + 1.3 * smoothstep(0.4, 0.68, puff)), body);
      float bolt = abs(lean - 0.03 - 0.06 * (n3(vec3(h * 26.0, 1.0, 7.0)) - 0.5) - 0.03 * (n3(vec3(h * 74.0, 4.0, 7.0)) - 0.5));
      c += vec3(0.75, 0.8, 1.0) * (smoothstep(0.0028, 0.0008, bolt) * 1.6 + 0.16 * smoothstep(0.05, 0.0, bolt)) * smoothstep(0.1, 0.13, h) * smoothstep(0.52, 0.46, h);
    }
    float side = top * exp(-max(wide - 0.018, 0.0) * 6.5) + 0.012 * (fbm(vec3(turn * 30.0, 3.0, uMood.w)) - 0.5), rock = smoothstep(side + 0.002, side - 0.002, d.y);
    float down = clamp(1.0 - d.y / max(top, 0.01), 0.0, 1.0), run = smoothstep(0.03, 0.006, abs(fract(turn / (0.02 + 0.09 * down) * 0.7 + 0.35 * (fbm(vec3(d.y * 30.0, 5.0, turn * 8.0)) - 0.5)) - 0.5)) * smoothstep(0.75, 0.1, down) * smoothstep(0.16, 0.05, wide);
    c = mix(c, mix(vec3(0.045, 0.045, 0.062), deep * 0.6, 0.35 + 0.5 * down) + vec3(1.3, 0.36, 0.07) * (run + 0.9 * smoothstep(0.1, 0.0, down)), rock);
  }
  c += vec3(0.8, 0.95, 0.85) * (1.0 - 0.9 * roof) * (0.1 * pow(max(s, 0.0), 12.0) + 0.6 * pow(max(s, 0.0), 400.0)) + vec3(0.7, 0.75, 0.62) * roof * 0.12 * pow(max(s, 0.0), 9.0);
  c = mix(c, vec3(0.07, 0.085, 0.11), smoothstep(0.0, -0.05, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;

/** `span`: how far across the country the picture of its fire (uGlow) lies. With LOW defined (for the coolest machines) the same things are drawn of fewer looks at noise, sun and smoke. */
/** Its air and light, for the land and for what is built on it. */
export const AIR = (span) => /* glsl */ `${SHADOW_TWO}
uniform sampler2D uGlow, uPlates;
#ifdef LOW
const int WALK = 2;
#else
const int WALK = 4;
#endif
float fireAt(vec2 p) { return texture2D(uGlow, p / ${span.toFixed(1)} + 0.5).r; }
vec3 hazed(vec3 lit, vec3 at) {
  vec3 w = at - cameraPosition; float l = length(w); w /= l;
  vec3 air = textureLod(uSky, normalize(vec3(w.x, 0.05 + max(w.y, 0.0) * 0.5, w.z)), 5.0).rgb * 0.7 + vec3(0.02, 0.006, 0.004), c = mix(lit, air, (1.0 - exp(-max(l - 500.0, 0.0) / 4300.0)) * 0.9);
  // the smoke that hangs over the fire, lit by it
  float far = min(l, 2400.0), sum = 0.0; for (int i = 0; i < WALK; i++) { vec3 p = cameraPosition + w * far * (float(i) + 0.5) / float(WALK); sum += fireAt(p.xz) * exp(-max(p.y, 0.0) / 105.0); }
  float dusk = sum * far / float(WALK) / 1500.0; return c * (1.0 - 0.35 * min(dusk, 1.0)) + vec3(0.2, 0.05, 0.025) * min(dusk, 1.2);
}
vec3 fireOn(vec3 at, vec3 f) { float y = max(at.y - 12.0, 0.0), g = fireAt(at.xz + f.xz * (30.0 + 0.5 * y)) * 0.65 + 0.35 * fireAt(at.xz + f.xz * 140.0); return vec3(1.0, 0.3, 0.07) * g * max(0.62 - 0.5 * f.y, 0.0) * (exp(-y / 62.0) * 2.8 + 0.7 * exp(-y / 260.0)); }
vec3 lightOn(vec3 c, float sun, vec3 f) { return c * (vec3(2.1, 2.1, 1.95) * sun + mix(vec3(0.15, 0.13, 0.16), vec3(0.34, 0.42, 0.52), f.y * 0.5 + 0.5)); }
`;
const head = (span) => /* glsl */ `varying vec3 vAt, vFace; varying vec4 vOn;
${PARS}
${AIR(span)}
vec3 heat(float t) { return mix(mix(vec3(0.0), vec3(0.42, 0.035, 0.008), smoothstep(0.02, 0.35, t)), mix(vec3(0.78, 0.17, 0.014), vec3(1.25, 0.56, 0.1), smoothstep(0.68, 1.0, t)), smoothstep(0.3, 0.72, t)); }
// plates, off their picture of 16 each way: how near the crack between two (0 on it), and two numbers of the plate's own
vec3 plates(vec2 p) { return texture2D(uPlates, p / 16.0).rgb; }
`;

/**
 * The ground: old crust in plates with the fire's glow in its cracks, ash and cinders on what is high, flows of dark glass (`uGlass`: how wide
 * they wind through the noise, none at 0, and where in it), and cliffs too far off for columns of their own. What is small goes out of it with the way off,
 * before it is finer than a point of the screen. `vOn` is all 0 on the land; on what lies on it (lavaplain.js): loose cinders, how rusty, how hot.
 * `holed`: a tube, whose roof is open where `vOn.w` is over 2 (a unit from the middle of a hole to its edge), its bed (5) under it, `vOn.z` how near a hole.
 */
export const LAND = (span, holed = false, torn = false) => /* glsl */ `uniform vec3 uGlass;${torn ? ' varying vec3 vTone;' : ''}
${head(span)}
void main() {
  vec2 p = vAt.xz; float l = distance(vAt, cameraPosition), mid = fbm(vAt * 0.018), broad = fbm(vec3(p * 0.0042, 3.0)), near = smoothstep(900.0, 200.0, l), off = smoothstep(500.0, 2600.0, l), fine = mix(fbm(vAt * 0.17), 0.48, off), g = fireAt(p);
  vec3 plain = normalize(vFace);${holed ? /* glsl */ `
  if (vOn.w > 3.5) { // the bed: dull skin on slow lava, brightest along its middle
    vec3 k = plates(p * 0.3 + 0.9 * vec2(mid, fine)); float t = vOn.z * (0.2 + 0.36 * smoothstep(0.3, 0.02, k.x) * smoothstep(0.3, 0.6, fbm(vAt * 0.12)) + 0.5 * (fbm(vAt * 0.3) - 0.45)) * (1.0 - 0.45 * vOn.y * vOn.y);
    gl_FragColor = vec4(heat(t) * 0.85 * exp(-l / 5200.0), 1.0); ${OUT} return;
  }
  float hole = vOn.w - 2.0 + 0.5 * (fbm(vAt * 0.33) - 0.5) + 0.22 * (n3(vAt * 1.1) - 0.5); if (hole > 0.0) discard;
  if (!gl_FrontFacing) plain = -plain;` : ''}
  vec3 f = plain; float steep = smoothstep(0.84, 0.62, f.y + 0.16 * (mid - 0.5)), crusted = (1.0 - steep) * (1.0 - vOn.x) * smoothstep(0.37, 0.45, broad + 0.1 * (mid - 0.5) + 0.35 * g), glass = 0.0;
  if (uGlass.x > 0.0) glass = smoothstep(0.0, 0.01, uGlass.x * smoothstep(0.44, 0.56, fbm(vec3(p * 0.0021 + uGlass.zy, 2.0))) - abs(fbm(vec3(p * 0.0034 + uGlass.yz, 5.0)) + 0.05 * (mid - 0.5) + 0.02 * (fine - 0.5) - 0.5)) * (1.0 - steep) * (1.0 - vOn.x);
  vec3 a = plates(p * 0.03 + 0.5 * vec2(mid, fine)), b = plates(p * 0.11 + 7.0); a.yz = mix(a.yz, vec2(0.5), 0.75 * off); b.yz = mix(b.yz, vec2(0.5), off); a.x = mix(a.x, 0.3, 0.6 * off); float crack = smoothstep(0.13, 0.02, a.x), small = smoothstep(0.12, 0.02, b.x) * near;
#ifdef LOW
  small = 0.0; vec3 rough = vec3(fine, 0.5, 0.96 - fine); float grit = fine;
#else
  vec3 rough = vec3(fine, 0.5, mix(fbm(vAt * 0.17 + 9.0), 0.48, off)); float grit = fbm(vec3(p * 0.06, vAt.y * 0.002));
#endif
  crack *= 1.0 - 0.75 * glass; small *= 1.0 - glass; float split = crusted + 0.8 * steep * (1.0 - vOn.x); // (a rock face is jointed as the crust is)
  f = normalize(plain + split * (0.42 * vec3(a.y - 0.5, 0.0, a.z - 0.5) + 0.16 * vec3(b.y - 0.5, 0.0, b.z - 0.5)) + (0.35 + 0.5 * (1.0 - crusted)) * (rough - 0.48));
  if (vOn.x > 0.9) { float n = smoothstep(260.0, 40.0, l); f = normalize(f + n * 0.7 * (vec3(n3(vAt * 1.7), 0.5, n3(vAt * 1.7 + 19.0)) - 0.5) + n * 0.4 * (vec3(n3(vAt * 4.1), 0.5, n3(vAt * 4.1 + 7.0)) - 0.5)); } // grains
  float rope = sin(dot(p, vec2(0.2, 0.13)) + 30.0 * mid + 9.0 * broad); if (glass > 0.0) f = normalize(mix(f, plain + 0.05 * vec3(a.y - 0.5, 0.0, a.z - 0.5) + 0.3 * smoothstep(450.0, 80.0, l) * rope * vec3(mid - 0.2, 0.0, broad - 0.2), glass)); // wrinkled as it ran
  vec3 cinder = mix(vec3(0.04, 0.035, 0.042), vec3(0.15, 0.128, 0.127), smoothstep(0.28, 0.72, mid * 0.6 + 0.4 * broad)) * (0.6 + 0.8 * fine), crust = mix(vec3(0.035, 0.035, 0.046), vec3(0.125, 0.12, 0.135), 0.65 * a.y + 0.35 * b.z) * (0.7 + 0.6 * fine);
  vec3 c = mix(mix(cinder * (1.0 - 0.45 * vOn.x), vec3(0.11, 0.046, 0.032) * (0.35 + 1.3 * fine), vOn.y), crust, crusted); c = mix(c, mix(vec3(0.07, 0.072, 0.09), vec3(0.24, 0.235, 0.25), grit), steep);
  c = mix(c, mix(vec3(0.24, 0.15, 0.045), vec3(0.22, 0.2, 0.17), fine), 0.3 * smoothstep(0.64, 0.72, fbm(vec3(p * 0.021, 8.0)) + 0.1 * (fine - 0.5)) * (1.0 - steep)); // sulphur
  c = mix(c, vec3(0.017, 0.018, 0.026) * (0.7 + 0.6 * fine), glass);
${torn ? '  c = c * (1.0 - vOn.x) + vTone * 0.27 * (0.5 + fine);\n' : ''}  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.02, 0.1, dot(plain, uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + plain * 3.0);
  vec3 e = normalize(vAt - cameraPosition), back = reflect(e, f); back.y = abs(back.y); float rim = pow(1.0 - clamp(dot(f, -e), 0.0, 1.0), 4.0);
  vec3 lit = lightOn(c, sun, f) + c * fireOn(vAt, f) * 2.4 + crusted * textureLod(uSky, back, 3.0).rgb * (0.05 + 0.35 * rim) * (0.3 + b.y) * (1.0 - glass);
  if (glass > 0.0) lit += glass * (textureLod(uSky, back, 2.0).rgb * (0.1 + 0.42 * rim) + vec3(0.95, 1.0, 0.9) * 0.22 * sun * pow(max(dot(back, uSunWay), 0.0), 24.0));
  lit *= 1.0 - split * 0.62 * max(crack, small * 0.5);
  float warm = smoothstep(0.02, 0.32, g + 0.5 * (broad - 0.47) + 0.3 * (mid - 0.47)), bank = smoothstep(17.0, 11.0, vAt.y + 6.0 * (fine - 0.5));
  vec3 burn = heat(crusted * warm * (crack * 1.1 + small * 0.5 * smoothstep(0.45, 0.6, mid))) + heat(0.75 * bank) * bank * 0.8 + ${holed ? /* glsl */ `vec3(1.0, 0.27, 0.05) * vOn.z * (gl_FrontFacing ? 0.16 * smoothstep(-0.16, -0.01, hole) : 0.3 * (0.5 + fine))` : 'heat(vOn.z * (0.55 + 0.9 * fine)) * vOn.z'}; // (a broken roof is lit from under)
  gl_FragColor = vec4(held(hazed(lit, vAt)) + burn * exp(-l / 5200.0), 1.0); ${OUT}
}`;

/** The columns and the scree at their feet (uLoose 1): cool grey sides in blocks, pale worn tops. */
export const PIPE = (span) => /* glsl */ `uniform float uLoose;
${head(span)}
void main() {
  vec3 plain = normalize(vFace), e = normalize(vAt - cameraPosition); float l = distance(vAt, cameraPosition), top = smoothstep(0.5, 0.9, plain.y), id = vOn.x, near = smoothstep(900.0, 150.0, l), fine = fbm(vAt * 0.23), side = (1.0 - top) * (1.0 - uLoose);
  float y = vAt.y / (26.0 + 44.0 * id) + id * 13.0 + 0.06 * sin(vOn.y * 6.28 + id * 9.0), j = abs(fract(y) - 0.5), w = fwidth(y), joint = smoothstep(0.43 - w, 0.49, j) * smoothstep(0.5, 0.12, w) * side, block = n3(vec3(floor(y), id * 31.0, 3.0));
#ifdef LOW
  vec3 f = normalize(plain + 0.5 * vec3(fine - 0.48, 0.0, 0.48 - fine));
#else
  vec3 f = normalize(plain + 0.5 * (vec3(fine, fbm(vAt * 0.23 + 5.0), fbm(vAt * 0.23 + 9.0)) - 0.48));
#endif
  vec3 c = mix(vec3(0.075, 0.08, 0.1), vec3(0.225, 0.222, 0.24), smoothstep(0.1, 0.9, 0.5 * id + 0.35 * block + 0.15)) * (0.65 + 0.7 * fine) * (0.65 + 0.7 * smoothstep(0.3, 0.7, fbm(vec3(vAt.xz * 0.012, vAt.y * 0.02) + 6.0)));
  c = mix(c, mix(vec3(0.085, 0.085, 0.1), vec3(0.2, 0.195, 0.2), fine), top * 0.85 * (1.0 - 0.6 * uLoose)) * (1.0 - 0.45 * joint);
  c = mix(c, vec3(0.3, 0.22, 0.07) * (0.5 + 0.8 * fine), smoothstep(0.64, 0.74, fbm(vAt * 0.016 + 11.0) + 0.3 * (fine - 0.5)) * (0.2 + 0.4 * top));
  c *= 1.0 - 0.45 * side * smoothstep(0.0, 1.0, vOn.w); // darker down between them
  float sun = max(dot(f, uSunWay), 0.0) * smoothstep(-0.02, 0.1, dot(plain, uSunWay)); if (sun > 0.0) sun *= sunAt(vAt + plain * 2.0);
  vec3 back = reflect(e, f); back.y = abs(back.y); float rim = pow(1.0 - clamp(dot(f, -e), 0.0, 1.0), 4.0);
  vec3 lit = lightOn(c, sun, f) + c * fireOn(vAt, f) * 2.5 + textureLod(uSky, back, 3.0).rgb * (0.04 + 0.25 * rim);
  float foot = smoothstep(10.0, 0.0, vAt.y - 12.0 + 7.0 * (fine - 0.5)) * smoothstep(0.35, 0.8, fireAt(vAt.xz)) * (1.0 - top);
  gl_FragColor = vec4(held(hazed(lit, vAt)) + heat(foot * 0.7) * foot * 0.8, 1.0); ${OUT}
}`;

/** The lava: cooled plates drifting on it, closest together far from a shore, none where a fall comes down (`uFeet`: where, how wide). */
export const LAVA = (span) => /* glsl */ `${head(span)}
uniform vec4 uFeet[6]; uniform vec2 uDrift;
void main() {
  vec2 p = vAt.xz, q = p - uDrift * uTime; float l = distance(vAt, cameraPosition), shore = texture2D(uGlow, p / ${span.toFixed(1)} + 0.5).g, feet = 0.0;
  for (int i = 0; i < 6; i++) feet = max(feet, uFeet[i].w * exp(-distance(p, uFeet[i].xy) / max(uFeet[i].z, 1.0)));
  vec2 bend = vec2(fbm(vec3(q * 0.008, 1.0)), fbm(vec3(q * 0.008, 5.0))) - 0.5; float off = smoothstep(700.0, 3200.0, l), ripple = mix(fbm(vec3(q * 0.09, 0.02 * uTime)), 0.48, off), big = fbm(vec3(q * 0.0028, 9.0));
  float hot = clamp(0.02 + 1.7 * (big - 0.45) + 0.55 * shore + 1.3 * feet, 0.0, 1.0);
  vec3 a = plates(q * 0.018 + 2.0 * bend), b = plates(q * 0.075 + 3.0 * bend + 3.0); float gap = mix(0.09, 0.52, hot), crust = smoothstep(gap - 0.3 * off, gap + 0.07 + 0.3 * off, a.x + 0.16 * (ripple - 0.5)), crumbs = smoothstep(0.2 + 0.5 * hot, 0.3 + 0.5 * hot, b.x) * step(0.45, b.y) * (1.0 - feet) * (1.0 - off), edge = exp(-max(a.x - gap, 0.0) * 9.0);
  crust = max(crust, crumbs) * smoothstep(0.85, 0.5, feet);
  vec3 f = normalize(vec3(0.5 * (ripple - 0.5) + 0.2 * (a.y - 0.5), 1.0, 0.5 * (fbm(vec3(q * 0.09, 7.0)) - 0.5) + 0.2 * (a.z - 0.5))), e = normalize(vAt - cameraPosition), back = reflect(e, f); back.y = abs(back.y);
  float sun = max(dot(f, uSunWay), 0.0); if (crust > 0.01) sun *= sunAt(vAt + vec3(0.0, 2.0, 0.0)); float rim = pow(1.0 - clamp(dot(f, -e), 0.0, 1.0), 4.0);
  vec3 skin = lightOn(mix(vec3(0.05, 0.046, 0.055), vec3(0.15, 0.14, 0.15), a.y * 0.5 + ripple * 0.5), sun, f) + textureLod(uSky, back, 3.0).rgb * (0.05 + 0.4 * rim) * (0.4 + ripple) + heat(edge * 0.42 + 0.2 * smoothstep(0.12, 0.02, b.x)) * 0.7;
  vec3 melt = heat(0.46 + 0.5 * hot - 0.16 * smoothstep(500.0, 3500.0, l) + 0.55 * (ripple - 0.5) + 0.25 * smoothstep(0.0, gap, gap - a.x)) * (0.85 + 0.3 * feet);
  float far = exp(-l / 2800.0); gl_FragColor = vec4(mix(mix(hazed(melt, vAt), melt, far), held(hazed(skin, vAt)), crust), 1.0); ${OUT}
}`;

/** A fall: strands of it running down, darker clots among them, ragged at its edges. `vOn`: across (0 to 1), how far along, how far down (0 at the lip, 1 at the foot), how wide. */
export const FALL = (span) => /* glsl */ `${head(span)}
void main() {
  float u = vOn.x, x = u * vOn.w, run = vOn.y - 26.0 * uTime, side = abs(u - 0.5) * 2.0, strand = fbm(vec3(x * 0.16, run * 0.012, 2.0)), broad = fbm(vec3(x * 0.045, run * 0.006, 6.0));
  float whole = strand * 0.55 + broad * 0.45 - 0.5, thick = 1.02 - side + 1.5 * whole - 0.14 * vOn.z - 1.4 * smoothstep(-0.3, -1.0, vOn.z); if (thick < 0.05) discard;
  float clot = smoothstep(0.52, 0.66, fbm(vec3(x * 0.07, run * 0.02, 11.0))) * smoothstep(0.0, 0.5, vOn.z), t = 0.9 + 0.7 * whole - 0.12 * vOn.z - 0.3 * smoothstep(0.35, 0.05, thick);
  vec3 c = heat(t * (1.0 - 0.6 * clot)) * (0.6 + 0.4 * smoothstep(0.05, 0.3, thick)); gl_FragColor = vec4(mix(c, hazed(c, vAt), 0.5), 1.0); ${OUT}
}`;
