// "Communion": once in the duel's last place, the stars turn out to be eyes. A rough film; nothing here is in the game
// (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Communion").
//
//   npm run round -- docs/mockups/starwake-duel/communion.js <out folder> [--stills | --film]
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { NOISE_GLSL } from '../../../src/render/glsl.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { chase, flown, way } from '../starwake-boss/attackscenes.js';
import { TAU, clamp, ease, hash, mix } from '../starwake-boss/blocks.js';
import { COLD, FX, add, burst, lerp, put, sub, unit } from '../starwake-boss/fx.js';
import { filmOf, heading, lit, on, pictureOf, setOf } from '../starwake-boss/scenes.js';
import { dark, old, trail } from './endscenes.js';
import { GOLD, MODELS as OWN } from './models.js';
import { WHITE, fire, poseOf, range, starwake, up01 } from './scenes.js';

// ---- When it happens: `v`, the vision's own seconds, runs on from scene to scene ----
const BREATH = 6, SHOWN = [3.2, 9.5], WAKES = [6.2, 4.2], GREAT = [13.4, 4]; // the flesh comes up from black; the eyes open, over so long; the last and greatest
const breath = (v) => 0.5 - 0.5 * Math.cos((v / BREATH) * TAU);
/** Where the greatest eye lies, how far it reaches (radians), and the two ways across it. */
const E = unit([0.05, 0.13, -1]), EX = unit([-E[2], 0, E[0]]), EY = [EX[1] * E[2] - EX[2] * E[1], EX[2] * E[0] - EX[0] * E[2], EX[0] * E[1] - EX[1] * E[0]].map((x) => -x), MOON = 0.33;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], vec = (v) => `vec3(${v.map((x) => x.toFixed(5)).join(', ')})`;
/** The two strips the first hits tear, clear of the greatest eye: the great circle each lies along, how far off it, how wide. */
const STRIPS = [[unit([0.55, 0.83, 0.1]), -0.44, 0.17], [unit([0.72, 0.62, -0.1]), 0.66, 0.18]];

/** What both the wall and the eyes are cut by: over 0 it is torn away here. `tear`: how far each strip is open. */
const TORN = `${NOISE_GLSL}
  uniform vec3 tear; uniform float time;
  float strip(vec3 d, vec3 n, float off, float wide, float k, float jag) { if (k <= 0.0) return -1.0; vec3 u = normalize(cross(n, vec3(0.3, 0.1, 1.0))), v = cross(n, u); float across = dot(d, n) - off, along = atan(dot(d, v), dot(d, u));
    float strand = smoothstep(0.72 + 0.26 * k, 1.0, 1.0 - abs(snoise(vec3(along * 11.0 + across * 2.5, across * 2.2, off * 30.0)))) * smoothstep(1.0, 0.8, k);
    return wide * k * (1.0 + 0.5 * jag) - abs(across + 0.12 * jag) - 0.02 * (1.0 - k) - strand * wide * 1.6; }
  float torn(vec3 d) {
    float jag = snoise(d * 4.0) * 0.55 + snoise(d * vec3(8.0, 15.0, 8.0)) * 0.32 + snoise(d * 34.0) * 0.07;
    float s = -1.0; ${STRIPS.map(([n, off, wide], i) => `s = max(s, strip(d, ${vec(n)}, ${off.toFixed(3)}, ${wide.toFixed(3)}, tear.${'xyz'[i]}, jag));`).join(' ')}
    return s;
  }`;

/** Laid over what is there by its own alpha, its light already in it: light alone where that is 0. */
const OVER = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true };

// ---- The wall: the Bloom from within ----
const WALL = {
  name: 'wall', origin: true, unit: 1,
  pieces: { all: { object() {
    const uniforms = { shown: { value: 0 }, air: { value: 0 }, time: { value: 0 }, tear: { value: new THREE.Vector3() }, mist: { value: 0 }, eaten: { value: 0 }, toward: { value: new THREE.Vector3() }, lamps: { value: 0 }, great: { value: 0 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(2560, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, toneMapped: false, uniforms, ...OVER,
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `${TORN} uniform float shown, air, lamps, great, mist, eaten; uniform vec3 toward; varying vec3 vD;
        const vec3 E = ${vec(E)}, EX = ${vec(EX)}, EY = ${vec(EY)};
        float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        // Round the greatest eye: how far from it, and which way.
        vec2 round_(vec3 d) { vec3 w = normalize(d + 0.09 * vec3(snoise(d * 1.4), snoise(d * 1.4 + 11.0), snoise(d * 1.4 + 23.0)) + 0.025 * vec3(snoise(d * 4.0 + 5.0), snoise(d * 4.0 + 17.0), 0.0)); return vec2(acos(clamp(dot(w, E), -1.0, 1.0)) * (1.0 - 0.02 * air), atan(dot(w, EY), dot(w, EX))); }
        float lobe(float x) { return pow(abs(sin(x)), 0.62); }
        // Its folds: great arches round the eye that go up and over you, thinner folds across them, and skin.
        float high(vec3 d) { vec2 q = round_(d); float a = lobe(q.x * 6.8), across = lobe(q.y * 9.0 + 1.6 * snoise(d * 1.8 + 3.0) + q.x * 2.0);
          return a * (0.95 + 0.12 * air) + 0.33 * across * smoothstep(0.25, 0.8, q.x) * a + 0.10 * snoise(vec3(q.x * 26.0, q.y * 3.0, 2.0)) * a + 0.022 * fbm(d * 24.0, 2); }
        void main() {
          vec3 d = normalize(vD); float s = torn(d); vec3 lit = mix(vec3(0.20, 0.105, 0.045), vec3(0.62, 0.43, 0.21), pow(max(0.0, dot(d, toward)), 14.0)) * mist * (0.35 + 0.65 * pow(max(0.0, dot(d, toward)), 5.0)) * (1.0 + 0.22 * snoise(d * 2.0 + vec3(0.0, time * 0.05, 5.0))); // (most about you, less to the edges)
          if (s > 0.0 || shown <= 0.0 || eaten >= 1.0) { gl_FragColor = vec4(lit, 0.0); return; }
          vec3 t1 = normalize(cross(d, vec3(0.03, 1.0, 0.02))), t2 = cross(d, t1); float e = 0.0035, h = high(d), hx = high(normalize(d + t1 * e)) - h, hy = high(normalize(d + t2 * e)) - h;
          vec3 n = normalize(-d - (t1 * hx + t2 * hy) / e * 0.16);
          vec2 q = round_(d); float deep = smoothstep(0.15, 1.05, h), over = 0.5 + 0.5 * d.y;
          float key = max(0.0, dot(n, normalize(vec3(-0.45, 0.8, 0.5)))), from = max(0.0, dot(n, normalize(E * 0.9 - d * 0.35))), rim = pow(1.0 - max(0.0, dot(n, -d)), 2.0);
          vec3 flesh = mix(vec3(0.010, 0.004, 0.015), vec3(0.070, 0.026, 0.068), deep); float gloss = pow(max(0.0, dot(reflect(d, n), normalize(vec3(-0.3, 0.75, 0.55)))), 14.0);
          vec3 c = flesh * (0.06 + 0.85 * key * key + 0.30 * rim) + vec3(0.085, 0.055, 0.070) * gloss * deep + vec3(0.07, 0.045, 0.018) * from * from * deep * (0.10 + 0.7 * great) * exp(-q.x * 1.3);
          c += vec3(0.034, 0.006, 0.013) * (1.0 - deep) * (0.3 + 0.7 * air); // (warm in its creases, more as it breathes in)
          c *= 0.62 + 0.38 * smoothstep(-1.0, 0.5, snoise(d * 0.9 + 60.0)) + 0.12 * air;
          // Everybody it took in: rows of small lights along the arches, like a ship's windows.
          float row = floor(q.x * 74.0), mid = (row + 0.5) / 74.0, n1 = floor(480.0 * sin(mid)) + 3.0, cell = q.y / 6.28318 * n1, c1 = floor(cell); vec2 f = vec2(fract(cell) - 0.5, fract(q.x * 74.0) - 0.5);
          float street = smoothstep(0.0, 0.4, snoise(vec3(row * 1.7, q.y * 2.2, 4.0))) * smoothstep(0.75, 0.35, h) , who = h2(vec2(row, c1));
          float pane = smoothstep(0.26, 0.16, abs(f.x)) * smoothstep(0.17, 0.09, abs(f.y)) * step(0.45, who) * street * step(h2(vec2(c1, row + 7.0)), lamps) * smoothstep(0.42, 0.62, q.x);
          c += vec3(1.0, 0.50, 0.18) * pane * (0.35 + 0.65 * h2(vec2(c1 + 3.0, row))) * (0.8 + 0.2 * air) * 0.62;
          c += vec3(0.030, 0.014, 0.024) * smoothstep(-0.2, 0.9, fbm(d * 1.6 + vec3(0.0, time * 0.015, 9.0), 3)) * (0.7 + 0.3 * air); // (its air, thick far off)
          c = c * shown + (tear.x > 0.0 ? vec3(0.62, 0.20, 0.22) * (exp(s * 200.0) * 0.55 + exp(s * 24.0) * 0.12) : vec3(0.0));
          // The light eats it from its creases out.
          float left = min(1.0, shown * 3.0) * (1.0 - smoothstep(-0.25, 0.25, eaten * 1.5 - 0.25 - 0.75 * deep)); gl_FragColor = vec4(c * left + lit, left); }` }));
    m.frustumCulled = false; m.renderOrder = -0.45; m.userData.dark = true; return m;
  } } },
  pose({ v = 0, shown = 1, tear = [0, 0, 0], mist = 0, eaten = 0, great = 0, toward = E }, { all }) { const u = all.children[0].material.uniforms; u.shown.value = shown; u.air.value = breath(v); u.time.value = v; u.tear.value.set(...tear); u.mist.value = mist; u.eaten.value = eaten; u.toward.value.set(...toward); u.lamps.value = up01(v, 7.5, 9); u.great.value = great; },
};

// ---- The eyes, which were the stars ----
/** Each: where it lies, how far it reaches, how it is turned, its own number, and when in the wave it opens (from low before you, up and over). */
const EYES = (() => {
  const eyes = [{ d: E, r: MOON, tilt: 0.05, own: 0.5, order: 0, great: true }], cells = new Map();
  const sizes = (i) => (i < 12 ? mix(0.07, 0.125, hash(i, 1)) : i < 90 ? mix(0.03, 0.065, hash(i, 1) ** 1.5) : i < 1100 ? mix(0.013, 0.028, hash(i, 1) ** 1.6) : mix(0.0055, 0.012, hash(i, 1)));
  const shoal = ([x, y, z]) => clamp(0.5 + 0.5 * (Math.sin(x * 5.1 + 2.2 * Math.sin(y * 4.3)) + Math.sin(y * 6.1 + 1.9 * Math.sin(z * 3.7)) + Math.sin(z * 5.3 + 2.1 * Math.sin(x * 4.9))) / 1.6);
  const near = ([x, y, z]) => [x, y, z].map((q) => Math.floor(q / 0.4));
  for (let i = 1; i < 16000 && eyes.length < 3600; i++) {
    const r = sizes(eyes.length - 1), y = 2 * hash(i, 11) - 1, a = hash(i, 13) * TAU, q = Math.sqrt(1 - y * y), d = [Math.cos(a) * q, y, Math.sin(a) * q], [cx, cy, cz] = near(d);
    let free = Math.acos(clamp(dot(d, E), -1, 1)) > MOON * 1.12 + r;
    for (let x = cx - 1; free && x <= cx + 1; x++) for (let y = cy - 1; free && y <= cy + 1; y++) for (let z = cz - 1; free && z <= cz + 1; z++) free = !(cells.get(`${x},${y},${z}`) ?? []).some((o) => Math.hypot(...sub(o.d, d)) < (o.r + r) * 0.98);
    if (!free || r < 0.03 && hash(i, 27) > 0.25 + 1.1 * shoal(d)) continue;
    const eye = { d, r, own: hash(i, 17), tilt: 0.5 * (hash(i, 19) - 0.5), order: clamp((1 - dot(d, unit([0.25, -0.35, -1]))) / 1.5) * 0.75 + 0.25 * hash(i, 23), shut: r < 0.05 && hash(i, 29) < 0.16 };
    // Turned as the folds run: across the way to the greatest eye.
    const east = unit([-d[2], 0, d[0]]), north = [d[1] * east[2] - d[2] * east[1], d[2] * east[0] - d[0] * east[2], d[0] * east[1] - d[1] * east[0]], to = sub(E, d); eye.tilt += Math.atan2(dot(to, north), dot(to, east)) + Math.PI / 2; eye.east = east; eye.north = north;
    const key = `${cx},${cy},${cz}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(eye); eyes.push(eye);
  }
  Object.assign(eyes[0], { east: unit([-E[2], 0, E[0]]), north: EY });
  return eyes;
})();
/** The stars that blink before anything is wrong: where, and when (the duel's seconds). */
const starBy = (d) => EYES.reduce((best, e, i) => (!e.great && e.r > 0.011 && e.r < 0.03 && Math.hypot(...sub(e.d, d)) < Math.hypot(...sub(EYES[best].d, d)) ? i : best), 1), HINT = starBy(unit([0.32, 0.36, -1])), LAST = starBy(unit([-0.36, 0.42, -1]));
/** How far shut a slow blink begun at `at` holds it, `long` seconds in all. */
const blink = (v, at, long = 0.55) => { const u = (v - at) / long; return u <= 0 || u >= 1 ? 0 : Math.sin(Math.PI * u) ** 0.6; };
const LIDS = {
  name: 'eyes', origin: true, unit: 1,
  pieces: { all: { object() {
    const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(2, 2), n = EYES.length, uniforms = { shown: { value: 0 }, air: { value: 0 }, time: { value: 0 }, tear: { value: new THREE.Vector3() }, beam: { value: 0 } };
    g.index = quad.index; g.setAttribute('position', quad.attributes.position);
    const give = (name, size, f) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(EYES.flatMap(f)), size));
    give('place', 3, (e) => e.d); give('shape', 4, (e) => [e.r, e.tilt, e.own, e.great ? 1 : 0]); give('east', 3, (e) => e.east); give('look', 4, () => [0, 0, 0, 1]); give('move', 2, () => [0, 0]);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms,
      vertexShader: `attribute vec3 place, east; attribute vec4 shape, look; attribute vec2 move; varying vec2 vP; varying vec4 vLook, vShape; varying vec3 vD; uniform float air;
        void main() { vec3 north = cross(east, place) * -1.0; north = dot(north, vec3(0.0, 1.0, 0.0)) < 0.0 ? -north : north; float c = cos(shape.y), s = sin(shape.y); vec3 x = east * c + north * s, y = north * c - east * s; if (shape.w > 0.5) { x = east; y = north; }
          vP = position.xy * 1.25; vLook = look; vShape = shape; float wide = max(shape.x, 0.0062) * (1.0 + 0.02 * air); vec3 d = place + (x * vP.x + y * vP.y) * wide + east * move.x + north * move.y; vD = d; gl_Position = projectionMatrix * modelViewMatrix * vec4(d * 2540.0, 1.0); }`,
      fragmentShader: `${TORN} uniform float shown, air, beam; varying vec2 vP; varying vec4 vLook, vShape; varying vec3 vD;
        void main() {
          vec2 p = vP; if (vShape.w > 0.5) { p.y += 0.075 * snoise(vec3(p.x * 1.5, 0.4, 7.0)) + 0.018 * snoise(vec3(p * 5.0, 3.0)) + 0.09 * p.x; p.x += 0.10 * (1.0 - p.x * p.x) * 0.9; } float open = vLook.x, own = vShape.z, great = vShape.w, px = fwidth(p.x), s = torn(normalize(vD)), fleshy = s > 0.0 ? 0.0 : shown;
          vec4 c = vec4(0.0);
          if (fleshy > 0.0) {
            float r = length(p * vec2(1.0, 1.25)), ax = min(1.0, abs(p.x)), arch = pow(max(0.0, 1.0 - pow(ax, 2.1)), 0.9);
            float up = (0.07 + 0.55 * open) * arch - 0.07, low = -(0.42 * open) * arch - 0.07 * arch * 0.6, seam = -0.03 * arch;
            if (great > 0.5) up -= 0.05 * open * abs(sin(p.x * 7.0 + 1.0)) * arch; up = mix(seam, up, smoothstep(0.0, 0.12, open)); low = mix(seam, low, smoothstep(0.0, 0.12, open));
            float hole = min(up - p.y, p.y - low), soft = max(px * 1.2, 0.006), into = smoothstep(0.0, soft, hole) * step(ax, 0.995) * smoothstep(0.0, 0.03, open);
            // The lids: folds that follow the slit, pale along their lips.
            float off = p.y > (up + low) * 0.5 ? p.y - up : low - p.y, folds = abs(sin(sqrt(max(off, 0.0)) * 13.0 + own * 3.0)), dome = sqrt(max(0.0, 1.0 - r * r * 0.8));
            float light = (0.35 + 0.65 * smoothstep(-0.7, 0.9, p.y * 0.8 + dome * 0.6 - 0.35 * folds)) * (0.55 + 0.45 * folds);
            vec3 lid = mix(vec3(0.010, 0.004, 0.014), vec3(0.075, 0.029, 0.066), light * light) * (0.9 + 0.15 * snoise(vec3(p * 4.0, own * 40.0)));
            lid = mix(lid, vec3(0.17, 0.115, 0.115) * (0.4 + 0.6 * light), smoothstep(mix(0.06, 0.016, great), 0.0, abs(off - mix(0.03, 0.010, great))) * mix(0.7, 0.5, great));
            if (great > 0.5) { float w1 = off * 34.0 + 2.2 * snoise(vec3(p * 2.2, 3.0)) + 0.6 * snoise(vec3(p * 9.0, 5.0)); lid = mix(lid, mix(vec3(0.006, 0.002, 0.009), vec3(0.080, 0.034, 0.072), pow(abs(sin(w1)), 0.7) * light) * 1.1, smoothstep(0.05, 0.12, off)); }
            lid *= 0.35 + 0.65 * smoothstep(0.0, 0.06, off + (1.0 - into) * 0.02);
            float body = smoothstep(1.0, mix(0.62, 0.42, great), r);
            // The eye: black and wet, the Bloom's green round a heart of gold.
            vec2 g = p - vLook.yz; float q = length(g) / mix(mix(0.36, 0.70, fract(own * 13.0)), 0.80, great), turn = atan(g.y, g.x), fib = snoise(vec3(cos(turn) * 6.0, sin(turn) * 6.0, q * 1.2 + own * 30.0)), fine = snoise(vec3(cos(turn) * 19.0, sin(turn) * 19.0, q * 2.0 + own * 9.0));
            vec3 wet = vec3(0.010, 0.006, 0.014) + vec3(0.05, 0.014, 0.03) * smoothstep(0.3, 1.0, ax);
            float iris = smoothstep(1.0, mix(0.90, 0.55, great), q), heart = smoothstep(0.36, 0.20, q + 0.03 * fib), ring = smoothstep(0.30, 0.42, q + 0.05 * fine);
            heart *= mix(1.0, 0.25, step(0.72, fract(own * 5.0))); heart = mix(heart, smoothstep(0.34, 0.10, q), great); ring = mix(ring, smoothstep(0.16, 0.40, q + 0.03 * fine), great);
            vec3 green = mix(vec3(0.115, 0.215, 0.030), vec3(0.012, 0.060, 0.022), smoothstep(0.32, 0.9, q)) * (0.55 + 0.42 * fib + 0.42 * fine) * (0.8 + 0.2 * air);
            green += vec3(0.26, 0.19, 0.03) * smoothstep(0.66, 0.34, q) * ring * (0.55 + 0.6 * fine); green *= mix(1.0, 0.55 + 0.45 * smoothstep(0.75, 0.3, q), great);
            vec3 gold = vec3(0.95, 0.52, 0.14) * (0.65 + 0.35 * smoothstep(0.3, 0.0, q)) * (0.85 + 0.15 * air);
            if (great > 0.5) { // near to, the greatest one's heart is small lights, thousands: everybody it took in
              vec2 k = g * 54.0, i = floor(k), f = fract(k) - 0.5; float who = fract(sin(dot(i, vec2(12.9898, 78.233))) * 43758.5453); f += 0.62 * (vec2(who, fract(who * 57.0)) - 0.5);
              gold = vec3(0.050, 0.020, 0.006) * smoothstep(0.4, 0.0, q) + vec3(1.0, 0.56, 0.18) * exp(-dot(f, f) * 60.0) * step(q * 2.2 - 0.05, who) * (0.25 + 1.3 * fract(who * 91.0)) * (0.8 + 0.2 * sin(time * 0.8 + who * 40.0)); heart = smoothstep(0.44, 0.33, q + 0.05 * fib); ring = max(ring, 0.1); green *= smoothstep(0.34, 0.62, q); }
            green *= mix(mix(0.35, 1.15, fract(own * 23.0)), 0.62, great); green = mix(green, green.grr * vec3(0.9, 0.8, 0.5), 0.55 * step(0.8, fract(own * 31.0)) * (1.0 - great)); vec3 eye = vec3(0.012, 0.006, 0.012) * great + mix(wet, mix(green * ring, gold, heart), iris) * mix(0.25, 1.0, smoothstep(0.0, 0.24, up - p.y)) * mix(0.5, 1.0, smoothstep(0.0, 0.08, p.y - low));
            eye += (vec3(0.07, 0.13, 0.02) * iris + vec3(1.0, 0.68, 0.30) * smoothstep(0.6, 0.0, q)) * beam * mix(0.8, 0.5, great);
            c = vec4(mix(lid * (0.85 + 0.15 * air), eye, into), mix(body, 1.0, into) * smoothstep(0.1, 0.75, fleshy)); c.rgb *= mix(smoothstep(0.0, 1.0, fleshy), 1.0, into);
          }
          // The star it was: a glint on the wet slit, and then on the eye itself.
          vec2 at = vec2((own - 0.5) * 0.5, mix(-0.02, 0.17, open)); vec2 w = (p - at) / px; float slit = smoothstep(0.1, 0.7, fleshy) * (1.0 - open); w.x /= 1.0 + slit * 2.6; w /= sqrt(max(1.0, vLook.w));
          float star = exp(-dot(w, w) / (great > 0.5 ? 14.0 : mix(1.6, 5.0, smoothstep(0.006, 0.03, vShape.x)))) * vLook.w * mix(1.0, 0.32, slit) * mix(1.0, 0.30, open);
          c.rgb = c.rgb * c.a + mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.93, 0.85), fleshy) * star * max(mix(0.2, 1.3, pow(fract(own * 7.0), 1.6)), 0.5 * step(1.5, vLook.w)); c.a = max(c.a, 0.0);
          gl_FragColor = c; }`, ...OVER }));
    m.frustumCulled = false; m.renderOrder = -0.4; m.userData.dark = true; return m;
  } } },
  /** `wide`: seconds since all of them were called, to turn to you and open wide, the greatest last; `beam`: how far their light is up. `v` as the wall's; `you`: where you have moved to, across and up, some time ago less now (they follow late); `hints`: [star, second it blinks]. */
  pose({ v = 0, shown = 1, tear = [0, 0, 0], eaten = 0, beam = 0, you = [0, 0], hints = [], low = 0.72, wide: called = null }, { all }) {
    const m = all.children[0], u = m.material.uniforms, look = m.geometry.attributes.look, move = m.geometry.attributes.move;
    u.shown.value = shown * (1 - eaten); u.air.value = breath(v); u.time.value = v; u.tear.value.set(...tear); u.beam.value = beam;
    EYES.forEach((e, i) => {
      const own = e.own, opens = e.great ? GREAT[0] : WAKES[0] + WAKES[1] * e.order, long = e.great ? GREAT[1] : 1.1 + 1.3 * hash(i, 31) + e.r * 14, far = e.great ? low : 0.28 + 0.72 * hash(i, 37);
      let open = e.shut ? 0 : ease((v - opens) / long) * far;
      if (!e.great) open *= 1 - blink((v - opens - long) % (9 + 14 * own), 5 * own + 2, 0.7);
      const turned = ease((v - opens - long * 0.45 - 0.7 * hash(i, 41)) / (e.great ? 2.2 : 1.3)), a = hash(i, 43) * TAU, wide = e.great ? [-0.3, -0.1] : [Math.cos(a) * 0.34, Math.sin(a) * 0.14];
      const come = called === null ? 0 : e.great ? ease((called - 0.75) / 0.9) : ease((called - 0.3 * hash(i, 63)) / 0.55); open = mix(open, e.great ? 0.95 : 1, come);
      let star = e.great ? 0 : 1; // (its slit has none: it is found last)
      if (v < 6) star *= 1 - blink(v, 1.6 + 3.4 * hash(i, 47), 0.6) * (hash(i, 53) < 0.35 ? 1 : 0);
      for (const [j, at] of hints) if (j === i) star *= 2.4 * (1 - blink(v, at, 0.9));
      look.setXYZW(i, open, (1 - come) * (wide[0] * (1 - turned) + (you[0] + (e.great ? 0 : 0.16 * (hash(i, 57) - 0.5))) * turned), (1 - come) * (wide[1] * (1 - turned) + (you[1] + (e.great ? 0 : 0.10 * (hash(i, 59) - 0.5))) * turned), star);
      const stray = 0.022 * ease(v / 3) * (1 - ease((v - 2.6) / 3.4)); move.setXY(i, Math.sin(v * (0.5 + own) + own * 40) * stray, Math.cos(v * (0.4 + 0.8 * own) + own * 70) * stray * (v > 0 ? 1 : 0));
    });
    look.needsUpdate = move.needsUpdate = true;
  },
};

// ---- Their light ----
/** From every eye still there a beam through you and out on the other side. The brighter of two that cross is drawn, never both together: thousands meet and it does not go white. */
const BEAMS = {
  name: 'beams', origin: true, unit: 1,
  pieces: { all: { object() {
    const list = EYES.map((e, i) => ({ ...e, i })).filter(({ d, i }) => i < 1500 && !STRIPS.some(([n, off, wide]) => Math.abs(dot(d, n) - off) < wide * 1.1)), g = new THREE.InstancedBufferGeometry(), strip = new THREE.PlaneGeometry(2, 2, 2, 40), uniforms = { k: { value: 0 }, at: { value: new THREE.Vector3() }, time: { value: 0 } };
    g.index = strip.index; g.setAttribute('position', strip.attributes.position); g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((e) => e.d)), 3));
    // Few of them strong and most of them threads.
    g.setAttribute('own', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(({ i, r, great, own }) => [great ? 1 : i < 90 ? 0.55 + 0.45 * own : 0.05 + 0.5 * hash(i, 65) ** 5, great ? 0.05 : r, great ? 1 : 0])), 3)); g.instanceCount = list.length;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: `attribute vec3 place, own; uniform vec3 at; uniform float k; varying vec3 vAt; varying float vK, vThin;
        void main() { // along it: -1 at the eye, 0 at you, 1 far out behind you; its points close together near you
          float u = position.y, s = sign(u) * u * u * u * u, ends = u < 0.0 ? 2530.0 : 1500.0; vec3 a = place * 2530.0 - at, w = at + (u < 0.0 ? a * -s : -normalize(a) * s * ends), way = normalize(a);
          vec3 p = (modelViewMatrix * vec4(w, 1.0)).xyz, dir = normalize((modelViewMatrix * vec4(way, 0.0)).xyz), across = cross(dir, p); across /= max(length(across), 1e-4);
          float far = length(w - at), wide = 0.05 + own.y * mix(1.6, 26.0, smoothstep(0.0, 1600.0, far)) + own.y * 26.0 * smoothstep(0.0, 1.0, abs(s)), least = length(p) * 0.0014; vThin = min(1.0, wide / least); wide = clamp(wide, least, length(p) * 0.009);
          vAt = vec3(position.x, far, u); vK = own.x * smoothstep(0.0, 1.0, k * 1.35 - 0.35 * fract(own.y * 900.0)); gl_Position = projectionMatrix * vec4(p + across * position.x * wide, 1.0); }`,
      fragmentShader: `uniform float k, time; varying vec3 vAt; varying float vK, vThin;
        void main() { float x = abs(vAt.x), core = exp(-x * x * 5.0) * (1.0 - x * x), near = exp(-vAt.y / 230.0), eye = vAt.z < 0.0 ? smoothstep(900.0, 2500.0, vAt.y) : 0.0;
          float light = (0.16 + 0.84 * near) * (vAt.z > 0.0 ? smoothstep(1500.0, 500.0, vAt.y) * 0.85 : 1.0) + 0.25 * eye; vec3 c = mix(mix(vec3(1.0, 0.64, 0.27), vec3(1.0, 0.86, 0.60), near), vec3(0.34, 0.60, 0.13), eye);
          gl_FragColor = vec4(c * core * light * vK * vThin * 0.95, 0.0); }` }));
    m.frustumCulled = false; m.renderOrder = 2; m.userData.dark = true; return m;
  } } },
  pose({ k = 0, at = [0, 0, 0], v = 0 }, { all }) { const m = all.children[0], u = m.material.uniforms; m.visible = k > 0; u.k.value = k; u.at.value.set(...at); u.time.value = v; },
};
/** You against the light: your ship's shape laid over it, `k` dark, its edges lit. */
const SHADE = {
  name: 'shade', origin: true, unit: 1,
  pieces: { all: { object() {
    const o = wayfarer(), look = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, toneMapped: false, uniforms: { k: { value: 0 } },
      vertexShader: `varying vec3 vP; void main() { vec4 p = vec4(position, 1.0);
        #ifdef USE_INSTANCING
        p = instanceMatrix * p;
        #endif
        p = modelViewMatrix * p; vP = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: 'uniform float k; varying vec3 vP; void main() { float f = pow(1.0 - abs(dot(normalize(cross(dFdx(vP), dFdy(vP))), normalize(vP))), 4.0); gl_FragColor = vec4(mix(vec3(0.016, 0.010, 0.014), vec3(0.34, 0.20, 0.08), f), k); }' });
    o.traverse((m) => { const own = [m.material].flat()[0]; if (m.isMesh && !own.transparent && !own.isShaderMaterial) { m.material = Array.isArray(m.material) ? m.material.map(() => look) : look; m.onBeforeRender = () => {}; m.renderOrder = 6; } else if (own || m.isLight) m.visible = false; });  o.userData.look = look; return o;
  } } },
  pose({ k = 0 }, { all }) { all.children[0].visible = k > 0; all.children[0].userData.look.uniforms.k.value = k; },
};

// ---- Its plates on your ship ----
const wayfarer = () => buildShipMesh(planShip(createRng(3), 'wayfarer', null, null), wornPalette(createRng(3), 'compact'));
/** Small plates of the Bloom lapped over your wings and at last your glass, from the tips in; `k` how far they have come, `burn` how they glow as they go. */
const GROWN = {
  name: 'grown', origin: true, unit: 1,
  pieces: { all: { object() {
    const ship = wayfarer(); ship.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), g = new THREE.Group(), box = new THREE.Box3().setFromObject(ship), spots = [], step = 0.19;
    for (let x = box.min.x; x <= box.max.x; x += step) for (let z = box.min.z; z <= box.max.z; z += step * 1.15) {
      const i = spots.length, px = x + (hash(Math.round(x * 50), Math.round(z * 50)) - 0.5) * 0.16, pz = z + (hash(Math.round(z * 50), Math.round(x * 50) + 3) - 0.5) * 0.16;
      ray.set(new THREE.Vector3(px, box.max.y + 5, pz), new THREE.Vector3(0, -1, 0)); const hit = ray.intersectObject(ship, true).find((h) => h.object.isMesh && h.face); if (!hit) continue;
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld); if (n.y < 0.35) continue; n.lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();
      spots.push({ at: hit.point.clone().addScaledVector(n, 0.03), n, when: 1 - Math.abs(px) / Math.max(box.max.x, 0.1), own: hash(i, 61), i });
    }
    // One plate: a thin scale, a keel along its back, its point behind and lifted over the next; dark, pale along its keel and its lip.
    const s = new THREE.BufferGeometry(), at = [], color = [], index = [], dim = new THREE.Color(0x24102a), bone = new THREE.Color(0x7a5a72), c = new THREE.Color(), A = 14, B = 9;
    for (let j = 0; j <= A; j++) for (let i = 0; i <= B; i++) { const z = j / A, x = (i / B) * 2 - 1, wide = 0.46 * Math.sin(Math.PI * Math.min(1, z * 0.92 + 0.2) ** 1.25) ** 0.8, lift = 0.02 + 0.13 * z; at.push(x * wide, lift + 0.09 * (1 - Math.abs(x)) ** 1.5 * (1 - 0.6 * z) - 0.05 * x * x, z * 1.5 - 0.6); c.copy(dim).lerp(bone, clamp(0.12 + 0.75 * clamp((Math.abs(x) - 0.72) * 5) + 0.55 * clamp(1 - Math.abs(x) * 7) + 0.5 * clamp((z - 0.8) * 5))); color.push(c.r, c.g, c.b); if (j < A && i < B) { const q = j * (B + 1) + i; index.push(q, q + B + 1, q + 1, q + 1, q + B + 1, q + B + 2); } }
    s.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); s.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); s.setIndex(index); s.computeVertexNormals();
    const m = new THREE.InstancedMesh(s, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide, emissive: 0x1c0a16 }), spots.length); m.frustumCulled = false; m.userData.spots = spots; g.add(m);
    const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.03, 0.045).translate(0, 0.2, 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.75, 0.25), toneMapped: false }), spots.length); lamps.frustumCulled = false; g.add(lamps); return g;
  } } },
  pose({ k = 0, burn = 0 }, { all }) {
    all.children[0].children[0].material.emissive.setRGB(0.012 + 1.1 * burn, 0.004 + 0.62 * burn, 0.009 + 0.2 * burn);
    const [m, lamps] = all.children[0].children, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
    m.userData.spots.forEach(({ at, n, when, own }, i) => { const big = ease((k * 1.35 - when * 0.95 - 0.2 * own) / 0.2) * (0.40 + 0.24 * own); Q.setFromUnitVectors(UP, n).multiply(T.setFromAxisAngle(UP, (own - 0.5) * 0.45 + 0.35 * Math.sign(at.x))); M.compose(at, Q, new THREE.Vector3(big, big * (0.8 + 0.5 * own), big)); m.setMatrixAt(i, M); const lamp = hash(i, 67) < 0.16 ? 1 : 0; lamps.setMatrixAt(i, M.compose(at, Q, new THREE.Vector3(1, 1, 1).multiplyScalar(lamp * ease(big * 3 - 0.6)))); });
    m.instanceMatrix.needsUpdate = lamps.instanceMatrix.needsUpdate = true;
  },
};

// ---- Your display, as the game draws it ----
const W = 1280, H = 720, INK = '#e6edf7', MUTE = '#8fa2b8', PLATE = 'rgba(7,12,20,.72)', FACE = '"Chakra Petch", "Avenir Next", system-ui', MONO = '"IBM Plex Mono", Menlo, monospace';
const CREW = ['PATIENCE', 'KEPT', 'HOME', 'WREN', 'ASH', 'MARGIT', 'ODELL', 'IONA', 'TOVE', 'BRAM', 'SAUL', 'EDITH'];
function drawHud(g, { on: shown = 1, warm = 0, vitals = [42, 71, 88], boss = 0.5, goal = 'THE LAST DUEL', target = null, foe = [0.2, -0.5], foes = 1, crew = 0, log = [], v = 0, words = null }) {
  g.clearRect(0, 0, W, H); g.globalAlpha = shown; g.textBaseline = 'alphabetic';
  const text = (s, x, y, size, color, { align = 'left', face = FACE, weight = 600, a = 1 } = {}) => { g.globalAlpha = shown * a; g.font = `${weight} ${size}px ${face}`; g.textAlign = align; g.fillStyle = color; g.fillText(s, x, y); g.globalAlpha = shown; };
  /** One word goes softly as the other comes. */
  const turn = (a, b, u, ...rest) => { const o = rest[4] ?? {}; const { a: own = 1 } = o; text(u < 0.5 ? a : b, ...rest.slice(0, 4), { ...o, a: own * Math.min(1, 2.5 * Math.abs(1 - 2 * u)) }); };
  const w = (i) => clamp(warm * 6 - i), box = (x, y, bw, bh, c = PLATE) => { g.fillStyle = c; g.fillRect(x, y, bw, bh); };
  // The goal, and its bar.
  box(20, 20, 212, 44); text('PAST THE LAST BEACON', 30, 36, 11, MUTE, { face: MONO, weight: 500 }); turn(goal, 'HOME', w(4), 30, 57, 18, '#9fe2ff');
  box(452, 18, 376, 38); turn('THE STARWAKE', 'WAYFARER', w(3), 464, 35, 13, w(3) > 0.5 ? '#9fe2ff' : '#ff8074', { weight: 700 }); g.fillStyle = 'rgba(163,180,198,.22)'; g.fillRect(464, 42, 352, 6); g.fillStyle = w(3) > 0.5 ? '#e8b878' : '#ff5547'; g.fillRect(464, 42, 352 * boss, 6);
  // Shield, hull and boost: the figures are always true.
  box(426, 606, 428, 46, 'rgba(6,10,17,.93)');
  const bar = (x, y, bw, bh, u, c) => { g.fillStyle = 'rgba(163,180,198,.22)'; g.fillRect(x, y, bw, bh); g.fillStyle = c; g.fillRect(x, y, bw * u, bh); };
  turn('SHIELD', 'HELD', w(1), 436, 626, 12, '#c3d0df'); bar(486, 614, 88, 13, vitals[0] / 115, '#5fb2ff'); text(`${vitals[0]}`, 616, 628, 19, INK, { align: 'right', face: MONO, weight: 700 });
  turn('HULL', 'WARM', w(0), 640, 626, 12, w(0) > 0.5 ? '#ffd9a0' : '#c3d0df'); bar(686, 614, 108, 13, vitals[1] / 90, '#ffb24a'); text(`${vitals[1]}`, 844, 628, 19, INK, { align: 'right', face: MONO, weight: 700 });
  turn('BOOST', 'KEPT', w(2), 436, 646, 12, '#c3d0df'); bar(486, 638, 308, 6, vitals[2] / 100, '#c4a2ff'); text(`${vitals[2]}`, 844, 646, 13, INK, { align: 'right', face: MONO, weight: 700 });
  const tile = (x, key, name, to) => { box(x, 658, 60, 46); g.strokeStyle = 'rgba(159,226,255,.55)'; g.lineWidth = 1.5; g.strokeRect(x + 0.5, 658.5, 59, 45); box(x + 4, 662, 15, 15, INK); text(key, x + 11.5, 674, 12, '#07101c', { align: 'center', face: MONO, weight: 700 }); turn(name, to, w(5), x + 30, 697, 11, INK, { align: 'center' }); };
  tile(574, '1', 'SEEKER', 'STAY'); tile(646, 'Q', 'CLOAK', 'REST');
  // The radar. Its one mark is your enemy; then friends come, each with a name.
  const X = 84, Y = 640, R = 56; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fillStyle = PLATE; g.fill(); g.strokeStyle = 'rgba(163,180,198,.7)'; g.lineWidth = 1.5; g.stroke(); g.beginPath(); g.arc(X, Y, R / 2, 0, TAU); g.strokeStyle = 'rgba(159,226,255,.2)'; g.stroke();
  g.fillStyle = '#9fe2ff'; g.beginPath(); g.moveTo(X, Y - 6); g.lineTo(X + 4, Y + 5); g.lineTo(X, Y + 2); g.lineTo(X - 4, Y + 5); g.fill();
  const dot = (x, y, c, a = 1) => { g.globalAlpha = shown * a; g.fillStyle = c; g.beginPath(); g.arc(x, y, 3.4, 0, TAU); g.fill(); g.globalAlpha = shown; };
  if (foes) { g.save(); g.translate(X + foe[0] * R, Y + foe[1] * R); g.rotate(Math.PI / 4); g.fillStyle = '#ff5547'; g.fillRect(-4, -4, 8, 8); g.restore(); }
  for (let i = 0; i < 46; i++) { const a = clamp(crew * 50 - i); if (a <= 0) continue; const q = hash(i, 71) * TAU + v * 0.03, r = R * (0.18 + 0.76 * Math.sqrt(hash(i, 73))); dot(X + Math.cos(q) * r, Y + Math.sin(q) * r, '#7cb2ff', a * 0.95); }
  CREW.slice(0, 8).forEach((name, i) => { const a = clamp(crew * 10 - i); if (a <= 0) return; const y = 592 + i * 14.5; dot(160, y - 4, '#7cb2ff', a); text(name, 170, y, 12.5, '#a9ccff', { a, face: MONO }); });
  // What is said: over the radar.
  log.forEach(({ name, text: line, color = '#7cb2ff', k = 1 }, i) => { if (k <= 0) return; const y = 562 - (log.length - 1 - i) * 27; g.globalAlpha = shown * k; g.font = `600 16px ${FACE}`; const nw = name ? g.measureText(name).width + 10 : 0; g.font = `500 16px ${FACE}`; const lw = g.measureText(line).width; g.fillStyle = PLATE; g.fillRect(24, y - 17, nw + lw + 22, 24); g.fillStyle = color; g.fillRect(24, y - 17, 3, 24); if (name) text(name, 35, y, 16, color, { a: k }); text(line, 35 + nw, y, 16, INK, { a: k, weight: 500 }); });
  // The sight and what it is on.
  g.strokeStyle = '#9fe2ff'; g.globalAlpha = shown * 0.8; g.lineWidth = 1.5; g.beginPath(); for (const [a, b, c, d] of [[-13, 0, -5, 0], [5, 0, 13, 0], [0, -13, 0, -5], [0, 5, 0, 13]]) { g.moveTo(640 + a, 330 + b); g.lineTo(640 + c, 330 + d); } g.stroke(); g.beginPath(); g.arc(640, 352, 8, 0, TAU); g.stroke();
  if (target) { const [x, y, size, a = 1] = target; g.globalAlpha = shown * a; g.strokeStyle = w(3) > 0.5 ? '#9fe2ff' : '#ff8074'; g.strokeRect(x - size, y - size, size * 2, size * 2); turn('THE STARWAKE', 'WAYFARER', w(3), x, y + size + 17, 13, w(3) > 0.5 ? '#9fe2ff' : '#ff8074', { align: 'center', a }); }
  g.globalAlpha = 1;
  if (words) { g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 8; const [head, line] = words; g.textAlign = 'right'; g.fillStyle = '#fff'; g.globalAlpha = 1; if (head) { g.font = '700 30px system-ui'; g.fillText(head, 1254, 662); } if (line) { g.font = '500 22px system-ui'; g.fillText(line, 1254, 693); } g.shadowBlur = 0; }
}
const HUD = {
  name: 'display', origin: true, unit: 1,
  pieces: { all: { object() {
    const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: map } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { vec4 c = texture2D(map, vUv); gl_FragColor = vec4(c.rgb * 0.66, c.a); }' }));
    m.frustumCulled = false; m.renderOrder = 999; m.userData.dark = true; return m;
  } } },
  pose(state, { all }) { const map = all.children[0].material.uniforms.map.value, g = map.image.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); drawHud(g, state); map.needsUpdate = true; },
};
/** Where on the display the point `p` is seen, in the shot `cam`. */
const seen = (p, { eye, look, up = [0, 1, 0], fov = 60 }) => { const c = new THREE.PerspectiveCamera(fov, W / H, 1, 9000); c.position.fromArray(eye); c.up.fromArray(up); c.lookAt(...look); c.updateMatrixWorld(true); const q = new THREE.Vector3(...p).project(c); return [(q.x * 0.5 + 0.5) * W, (0.5 - q.y * 0.5) * H, q.z < 1]; };

// ---- The scenes ----
/** The wall and its eyes at `v`, over the true dark. */
const vision = (things, v, more = {}) => { dark(things); const state = { v, shown: ease((v - SHOWN[0]) / (SHOWN[1] - SHOWN[0])), great: ease((v - GREAT[0]) / GREAT[1]), ...more }; things.push({ model: 'wall', at: [0, 0, 0], state }, { model: 'eyes', at: [0, 0, 0], state }); };
/** You: `warm` how far your engine's light has taken up its breath and its colour, `k` its plates on you. */
const WARMTH = [0x7fc4ff, 0xffc890].map((h) => new THREE.Color(h)), me = (things, fx, path, t, { v = 0, warm = 0, k = 0, speed = 0.8, dim = 1, cam = null, burn = 0, shade = 0 } = {}) => {
  const o = flown((q) => add(path(q), [0, 0, -60 * q]), t); o.at = path(t); o.roll *= 0.6; if (cam) Object.assign(o, heading(sub(cam.look, cam.eye), o.roll)); things.push(o); lit(fx, o, WARMTH[0].clone().lerp(WARMTH[1], warm).getHex(), dim * (1 - 0.9 * shade) * mix(speed, 0.62 + 0.5 * breath(v), warm)); if (k > 0) things.push({ model: 'grown', at: o.at, yaw: o.yaw, pitch: o.pitch, roll: o.roll, state: { k, burn } }); if (shade > 0) things.push({ model: 'shade', at: o.at, yaw: o.yaw, pitch: o.pitch, roll: o.roll, state: { k: shade } }); return o;
};
/** Motes in the air, slow and warm, `k` of them lit. */
const motes = (fx, c, v, k = 1) => { for (let i = 0; i < 150; i++) put(fx, 'ember', [c.map((q, j) => q + ((((hash(i, j + 80) * 260 - q + v * 3 * (hash(i, j + 90) - 0.35)) % 260) + 260) % 260) - 130), 0.12 + 0.3 * hash(i, 84), i % 5 ? 0xd8a070 : 0xa8d060, 0.5 * k * (0.6 + 0.4 * Math.sin(v + i))]); };
const quiet = (a, b, t, soft = 0.7) => ease((t - a) / soft) * (1 - ease((t - b) / soft)), says = (words, t, from = 0.3) => (words && t > from ? words : null);

// Where the many stand, and the real one's way among them (seconds of the last part, both its scenes).
const MANY = (() => { const all = []; for (let i = 0; all.length < 34 && i < 900; i++) { const a = mix(-1.25, 1.25, hash(i, 101)), h = mix(-0.42, 0.62, hash(i, 103)), far = mix(62, 210, hash(i, 105) ** 1.3), at = [Math.sin(a) * Math.cos(h) * far, Math.sin(h) * far + 6, -Math.cos(a) * Math.cos(h) * far]; if (all.some((o) => Math.acos(clamp(dot(unit(o.at), unit(at)), -1, 1)) < 0.17) || Math.abs(a) < 0.1 && far < 150) continue; all.push({ at, way: hash(i, 107) * TAU, bend: (hash(i, 109) - 0.5) * 0.3 }); } return all; })();
const REAL = way([[-3, [-330, 60, -250]], [0, [-205, 52, -205]], [1.6, [-140, 34, -172]], [3.2, [-78, 40, -150]], [5, [-10, 28, -142]], [6.4, [46, 8, -138]], [8, [98, 34, -150]], [9.2, [72, 72, -165]], [10.4, [14, 78, -165]], [11.6, [-30, 48, -150]], [12.6, [-24, 20, -150]], [14, [40, 10, -190]], [16, [160, 40, -260]]]);
const HITS = [6.3, 8.7, 11.1], tears = (c) => [ease((c - HITS[0]) / 1.3), ease((c - HITS[1]) / 1.3), 0];
/** Is the copy at `d` (its number `i`) gone at `c`: with its strip, or one by one at the third hit. */
const gone = (d, c, i) => STRIPS.some(([n, off, wide], j) => c > HITS[j] + 0.35 && Math.abs(dot(d, n) - off) < wide * 1.05) || c > HITS[2] + 0.1 + 0.9 * hash(i, 111);
/** The light, by its own seconds `l` from its first (LIGHT, in `many`'s): it comes up, holds, grows over the wall and eats it, and thins away. Each way once, and slowly. */
const LIGHT = 12.6, beamsAt = (l) => ease(l / 2.5) * (1 - ease((l - 5.2) / 1.9)), mistAt = (l) => (0.22 * ease(l / 2.5) + 0.78 * ease((l - 3.2) / 2)) * (1 - ease((l - 5.3) / 2.3)), eatenAt = (l) => ease((l - 3.5) / 1.8), shadeAt = (l) => 0.94 * ease((l - 0.2) / 1.6) * (1 - ease((l - 5.5) / 1.5));
/** All of it at `l`: the vision in the light, the beams through `at`. */
const inLight = (things, v, l, at, more = {}) => { vision(things, v, { tear: [1, 1, 0], beam: beamsAt(l), mist: mistAt(l), eaten: eatenAt(l), wide: l + LIGHT - HITS[2] - 0.3, ...more }); things.push({ model: 'beams', at: [0, 0, 0], state: { k: beamsAt(l), at, v } }); };
/** The plates' last sparks, leaving you with the light. */
const ashes = (fx, o, l) => { for (let i = 0; i < 90; i++) { const age = l - 2.5 - 2.6 * hash(i, 121); if (age < 0 || age > 1.8) continue; const a = hash(i, 123) * TAU, u = hash(i, 125) * 2 - 1, q = Math.sqrt(1 - u * u); put(fx, 'ember', [add(on(o, [(hash(i, 127) - 0.5) * 9, 0.3, (hash(i, 129) - 0.5) * 6]), [Math.cos(a) * q, u, Math.sin(a) * q], 5 * age), 0.16 * (1 - age / 1.8), 0xffc070, 1.4 * (1 - age / 1.8)]); } };

const DUEL = way([[-2, [-120, 30, -110]], [0, [-62, 26, -120]], [1.5, [-2, 22, -112]], [3, [44, 34, -120]], [4.4, [30, 52, -170]], [6, [-20, 60, -230]]]), STRAIGHT = (q) => [1.5 * Math.sin(q * 0.7), -2 + Math.sin(q * 0.9), -9 * q];
const SCENES = {
  /** The duel as it is. High on the right a star shuts and opens; someone speaks, and there is nobody. */
  duel(t, things, fx) {
    dark(things); things.push({ model: 'eyes', at: [0, 0, 0], state: { v: t - 60, shown: 0, hints: [[HINT, -58.1]] } }); old(fx); const pose = (q) => poseOf(DUEL, q), o = me(things, fx, STRAIGHT, t);
    starwake(things, fx, pose(t), { gun: 4, tornL: 6, tornR: 6 }); trail(fx, pose, t, -2, { k: 0.9 }); fire(fx, () => o, t, { t0: 0.2, n: 6, gap: 0.16, speed: 420, wide: 0.6, long: 12, hex: 0xb8ffb0, at: (q) => DUEL(q + 0.3), guns: [[-1.6, 0, -4], [1.6, 0, -4]], reach: 230, flash: 0, k: 0.8 });
    const cam = { ...chase(STRAIGHT, t, { far: 26, up: 8, to: [30, 70, -400], w: 0.8, lean: 0 }), fov: 60 }, [x, y] = seen(DUEL(t), cam);
    things.push({ model: 'display', at: [0, 0, 0], state: { v: t, target: [x, y, 26], foe: [clamp((x - 640) / 900, -0.6, 0.6), -0.45], log: [{ name: 'WREN', text: 'Right beside you.', k: ease((t - 2.1) / 0.35) }], words: says(['Communion', 'A star blinks. A friend speaks, and nobody is there'], t, 0) } }); return cam;
  },
  /** The turn: twelve seconds, slow. It has stopped firing and hangs there; behind it the sky is not sky. */
  turn(t, things, fx) {
    const v = t; vision(things, v); const away = way([[0, [30, 40, -190]], [5, [10, 34, -330]], [9, [0, 30, -700]], [13, [0, 30, -1500]]]), o = away(t);
    if (t < 9) starwake(things, fx, { at: o, yaw: Math.PI, pitch: -0.1, roll: 0 }, { gun: 4, tornL: 6, tornR: 6, burn: 0.7 * (1 - ease((t - 1) / 3)), speed: 0.1 });
    const over = ease((t - 5.2) / 2.6) * (1 - ease((t - 9.2) / 2.4)), side = 0.9 * ease((t - 5.2) / 3) * (1 - ease((t - 9.2) / 2.4));
    const cam = { ...chase(STRAIGHT, t, { far: 26, up: 8, to: [30 - 160 * side, 70 + 330 * over, -400], w: 0.8, lean: 0 }), fov: 60 }, [x, y] = seen(o, cam); me(things, fx, STRAIGHT, t, { v, cam }); motes(fx, STRAIGHT(t), v, ease((t - 5) / 5));
    things.push({ model: 'display', at: [0, 0, 0], state: { v, target: [x, y, 22, 1 - ease((t - 3) / 2)], foe: [0.05, -0.5], foes: t < 5 ? 1 : 0, log: [{ name: 'WREN', text: 'Right beside you.', k: 1 - ease((t - 1.5) / 1) }] } }); return cam;
  },
  /** From behind and far off, once: how small you are. The greatest eye was the one line across the sky. */
  small(t, things, fx) {
    const v = 12.8 + t; vision(things, v); const at = (q) => [0, -34, -110 - 5 * q]; me(things, fx, at, t, { v, speed: 1 }); put(fx, 'glow', [add(at(t), [0, 0, 6]), 11, COLD, 0.6]);
    things.push({ model: 'display', at: [0, 0, 0], state: { on: 0, words: says(['', 'You have been inside it all along'], t, 0.4) } });
    return { eye: [mix(-30, -20, t / 6), -58, 130 - 6 * t], look: add([0, 0, 0], E, 1500), fov: 50 };
  },
  /** Your display takes up its words. The figures do not lie. */
  taken(t, things, fx) {
    const v = 19 + t; vision(things, v, { you: [0.05 * Math.sin(t), -0.05] }); me(things, fx, STRAIGHT, t, { v, warm: ease(t / 3.5), k: 0.32 * ease((t - 1) / 5) }); motes(fx, STRAIGHT(t), v);
    const cam = { ...chase(STRAIGHT, t, { far: 26, up: 8, to: add([0, 0, 0], E, 900), w: 0.85, lean: 0 }), fov: 60 };
    things.push({ model: 'display', at: [0, 0, 0], state: { v, foes: 0, warm: clamp((t - 0.5) / 3.6), crew: clamp((t - 0.8) / 4.4), log: [{ name: 'KEPT', text: 'It is like being held.', k: ease((t - 1.6) / 0.8) }, { name: '', text: 'EVERYBODY IS HERE.', color: '#e8b878', k: ease((t - 3.2) / 0.9) }], words: says(['', 'Every figure stays true. Only the words change'], t, 0.2) } }); return cam;
  },
  /** Near: its plates come in along your wings, to the glass. */
  plates(t, things, fx) {
    const v = 25.5 + t, at = (q) => [0, 0, -3 * q]; vision(things, v, { you: [0.05, -0.05] }); me(things, fx, at, t, { v, warm: 1, k: 0.32 + 0.68 * ease(t / 3.1), dim: 0.3 }); motes(fx, at(t), v);
    things.push({ model: 'display', at: [0, 0, 0], state: { on: 0 } }); return { eye: [mix(8.6, 7, t / 4), 6, mix(4.8, 3.2, t / 4) - 3 * t], look: [-0.7, 0.5, -1.6 - 3 * t], fov: 56 };
  },
  /** Dozens of it, all flying alike; one leaves a wake. Then two hits, and what each tears away; and the third, at which every eye turns. `c`: the seconds of both. */
  many(t, things, fx, c = t) {
    const v = 30 + c, low = 0.42, warm = 1 - 0.5 * ease((c - HITS[0]) / 5), tear = tears(c), l = c - LIGHT, at = STRAIGHT(c * 0.4), turned = ease((c - HITS[2] - 0.3) / 1.6); inLight(things, v, l, at, { tear, low, wide: c > HITS[2] + 0.3 ? c - HITS[2] - 0.3 : null, you: [0.1 * Math.sin(c * 0.8 - 0.6), -0.05] });
    for (const [i, m] of MANY.entries()) { const to = unit(add(sub(add([0, 0, 0], E, 1400), m.at), [Math.cos(m.way), 0.4 * Math.sin(m.way * 3), 0], 300)), at = add(m.at, to, 7 * c); if (!gone(unit(at), c, i)) starwake(things, fx, { at, ...heading(to, m.bend * 1.2 + 0.06 * Math.sin(c * 0.9 + m.way)) }, { gun: 4, tornL: 6, tornR: 6, burn: 0.1, speed: 0.1 }); }
    const pose = (q) => poseOf(REAL, q, 900), going = 1 - ease((c - HITS[2] - 0.2) / 1.5); if (going > 0) { starwake(things, fx, pose(c), { gun: 4, tornL: 6, tornR: 6, burn: 0.3 * going, speed: 0.3 }); trail(fx, pose, c, -3, { k: 2.6 * going, n: 150 }); }
    const aim = lerp(REAL(c - 0.35), [10, 40, -300], 0.45).map((x, j) => mix(x, E[j] * 900, turned)), cam = { ...chase(STRAIGHT, c * 0.4, { far: 26, up: 8, to: aim, w: 0.75, lean: 0 }), fov: 64 }, [x, y] = seen(REAL(c), cam), found = quiet(HITS[0] - 1.1, HITS[2] + 0.4, c, 0.3);
    const o = me(things, fx, STRAIGHT, c * 0.4, { v, cam, warm, dim: mix(1, 0.8, warm), shade: shadeAt(l), k: mix(1, 0.6, up01(c, HITS[0], 4)) }); if (warm > 0) motes(fx, STRAIGHT(c * 0.4), v, warm);
    for (const at of HITS) { fire(fx, () => o, c, { t0: at - 0.95, n: 6, gap: 0.13, speed: 480, wide: 0.7, long: 14, hex: 0xb8ffb0, at: (q) => REAL(q + 0.31), guns: [[-1.6, 0, -4], [1.6, 0, -4]], reach: 150, flash: 0, k: 0.8 }); burst(fx, REAL(at), c - at, 16, 3, GOLD, 0.9); }
    things.push({ model: 'display', at: [0, 0, 0], state: { v, on: 1 - 0.75 * ease(l / 1.2), foes: 0, warm: 1 - 0.5 * up01(c, HITS[0], 3.6), crew: 1 - 0.6 * up01(c, HITS[1], 1.6), boss: 0.5 - 0.02 * HITS.filter((h) => c > h).length, target: found > 0 ? [x, y, 24, found] : null, log: [{ name: 'HOME', text: 'I kept your place.', k: quiet(0.6, HITS[0], c) }], words: c < 5 ? says(['', 'Many of them. Only the real one leaves a wake'], c, 0.2) : c < HITS[2] ? says(['', 'Two hits. Each tears a strip of it away'], c, 5.2) : says(['', 'At the third, every eye turns to you'], c, HITS[2] + 0.3) } }); return cam;
  },
  tear(t, things, fx) { return SCENES.many(t, things, fx, 5 + t); },
  /** From further off, the star of it whole: you its heart. */
  star(t, things, fx) {
    const l = 2.5 + t, v = 30 + LIGHT + l, at = [0, -6, -40]; const a = 0.5 + 0.05 * t, eye = add(at, [Math.sin(a) * 66, 24, Math.cos(a) * 66]); inLight(things, v, l, at, { toward: unit(sub(at, eye)) }); const o = me(things, fx, () => at, t, { v, warm: 0.5, dim: 0.35, k: 0.6 * (1 - ease((l - 2.8) / 2.6)), burn: ease((l - 2.4) / 1.4), shade: shadeAt(l) }); ashes(fx, o, l); put(fx, 'glow', [add(at, E, 14), 40, 0xffc070, 0.3 * beamsAt(l)]);
    things.push({ model: 'display', at: [0, 0, 0], state: { on: 0, words: says(['', 'Their light goes through your ship'], t, 0.2) } }); return { eye, look: at, fov: 58 };
  },
  /** The light thins, and it is the real sky, each star where an eye was. Your ship is your own. One last star, high on the left. */
  back(t, things, fx) {
    const l = 5.2 + t, v = 30 + LIGHT + l, line = (q) => DUEL(q - 1.4), pose = (q) => poseOf(line, q), clear = ease((l - 6.1) / 1.6);     const cam = { ...chase(STRAIGHT, t, { far: 26, up: 8, to: lerp(add([0, 0, 0], E, 400), [-30, 80, -400], ease((t - 1) / 3)), w: 0.8, lean: 0 }), fov: 60 }, [x, y] = seen(line(t), cam), o = me(things, fx, STRAIGHT, t, { v, cam, warm: 0.5 * (1 - ease(t / 2)), k: 0.12 * (1 - ease(t / 1.2)), burn: 1, shade: shadeAt(l) }); ashes(fx, o, l); inLight(things, v, l, STRAIGHT(t), { hints: [[LAST, 30 + LIGHT + 5.2 + 3.7]], toward: unit(sub(STRAIGHT(t), cam.eye)) });
    if (t > 1.2) { starwake(things, fx, pose(t), { gun: 4, tornL: 6, tornR: 6, burn: clear }); trail(fx, pose, t, 1.2, { k: 0.9 * clear }); }
    things.push({ model: 'display', at: [0, 0, 0], state: { v: t, on: mix(0.25, 1, ease((t - 0.8) / 1.6)), boss: 0.44, foes: t > 2 ? 1 : 0, target: [x, y, 24, clear], foe: [0.15, -0.45], words: says(['', 'And it is only sky again'], t, 2) } }); return cam;
  },
};

export const MODELS = [setOf(SCENES), FX, ...OWN, WALL, LIDS, BEAMS, SHADE, GROWN, HUD];
const PARTS = [['duel', 3.8], ['turn', 12.4], ['small', 5.4], ['taken', 5.8], ['plates', 3.2], ['many', 5], ['tear', 10.1], ['star', 2.9], ['back', 5.4]];
export const ROUND = {
  place: 'space', sky: ['blue', 2.1],
  rows: [['tear', 3.2], ['tear', 6.9], ['tear', 8.2], ['tear', 9.9], ['star', 0.5], ['star', 2.3], ['back', 0.2], ['back', 2]].map(([scene, at], i, all) => (i % 2 ? null : { height: 392, shots: [[scene, at], all[i + 1]].map(([s, q]) => ({ label: '', ...pictureOf(SCENES, s, q, 60) })) })).filter(Boolean),
  scenes: PARTS.map(([scene, seconds]) => filmOf(SCENES, scene, { fov: 60, seconds })),
};
