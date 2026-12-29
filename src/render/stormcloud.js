// The cloud of a Storm Fort's Thunderhead, drawn (docs/superpowers/specs/2026-12-25-storm-fort-design.md, §8; its rules: sim/stormcloud.js):
// one layer, a globe seen from its far side, whose shader walks a few steps through the gas along each line of sight, clear
// in its eye and lit from inside by each strike. It lies behind all that flies in it, so it hides the stars and
// never a ship, a way laid or the fort. Its billows are a small block of noise made once.
import * as THREE from 'three';
import { THUNDER, cloudThick, cloudWide } from '../sim/stormcloud.js';

const FLASHES = 5;     // so many lights in it at once: strikes, and the last of them the glow that wanders deep in it
const STEPS = 9;       // places looked at along a line of sight
const ROLLS = 1.3;     // …which moves on this often (s)
const NOISE = 32;      // the block of noise is this many a side, and repeats
const BILLOW = 760;    // …every so many units
const SHOWN = 1.32;    // it is drawn out to this much of its size, which its edge billows in from
const OVER = 1.02;     // the globe is this much wider still: its flat faces would cut it

const vertexShader = /* glsl */`
varying vec3 vAt;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const fragmentShader = /* glsl */`
precision highp sampler3D;
uniform sampler3D uNoise; uniform vec3 uMiddle; uniform float uWide, uEye, uThick, uTime; uniform vec4 uFlash[${FLASHES}]; uniform float uGlow;
varying vec3 vAt;
/** Where a line from a (its middle at 0) along d enters and leaves a ball r across its half. */
vec2 ball(vec3 a, vec3 d, float r) { float b = dot(a, d), h = b * b - dot(a, a) + r * r; if (h < 0.0) return vec2(1.0, -1.0); h = sqrt(h); return vec2(-b - h, -b + h); }
void main() {
  vec3 a = cameraPosition - uMiddle, d = normalize(vAt - cameraPosition);
  vec2 c = ball(a, d, uWide), e = ball(a, d, uEye * 0.86);
  float from = max(c.x, 0.0), to = c.y;
  if (to <= from) discard;
  if (e.y > e.x && e.x <= 0.0) from = max(from, e.y); // you look out of its eye
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), span = (to - from) / ${STEPS}.0, clear = 1.0;
  vec3 drift = vec3(0.010, 0.003, -0.008) * uTime, light = vec3(0.0);
  for (int i = 0; i < ${STEPS}; i++) {
    vec3 p = a + d * (from + span * (float(i) + 0.45 + 0.1 * dither)), q = p / ${BILLOW}.0;
    float r = length(p), low = texture(uNoise, q * 0.42 + 0.3).r;
    if (r > uWide * (1.06 - 0.42 * low)) continue;
    float big = texture(uNoise, q + drift).r, small = texture(uNoise, q * 2.9 - drift * 1.6 + big * 0.3).r, n = big * 0.66 + small * 0.34;
    float edge = smoothstep(1.06, 0.80, r / uWide + 0.42 * low) * smoothstep(uEye * 0.86, uEye * 1.15, r + (n - 0.5) * 80.0);
    float take = 1.0 - exp(-edge * (0.10 + smoothstep(0.40, 0.66, n)) * uThick * min(span, 220.0) * 0.02);
    float up = clamp((n - texture(uNoise, q + drift + vec3(0.03, 0.075, 0.02)).r) * 1.6 + 0.42, 0.0, 1.0); // its billows stand out: pale on top, dark under
    float glow = uGlow;
    for (int k = 0; k < ${FLASHES}; k++) { vec3 o = p - uFlash[k].xyz; glow += uFlash[k].w / (1.0 + dot(o, o) * 0.00006); }
    light += clear * take * (mix(vec3(0.010, 0.013, 0.021), vec3(0.088, 0.105, 0.146), up * up) + vec3(0.50, 0.66, 1.0) * glow * (0.16 + 0.84 * up));
    clear *= 1.0 - take;
    if (clear < 0.02) break;
  }
  gl_FragColor = vec4(light, 1.0 - clear);
}`;

/** Soft noise that repeats, from 0 to 1, as bytes. */
function noiseBlock() {
  const n = NOISE, out = new Uint8Array(n ** 3), layers = [[4, 0.55], [8, 0.3], [16, 0.15]];
  const at = (x, y, z, m) => { let h = Math.imul((x % m) + 57 * (y % m) + 3203 * (z % m) + m * 977, 0x27d4eb2d); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); return ((h ^ (h >>> 13)) >>> 0) / 0x100000000; };
  const mix = (a, b, u) => a + (b - a) * u, soft = (u) => u * u * (3 - 2 * u);
  for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let sum = 0;
    for (const [m, share] of layers) {
      const k = m / n, X = Math.floor(x * k), Y = Math.floor(y * k), Z = Math.floor(z * k), u = soft(x * k - X), v = soft(y * k - Y), w = soft(z * k - Z);
      const row = (j, i) => mix(at(X, Y + j, Z + i, m), at(X + 1, Y + j, Z + i, m), u);
      sum += share * mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
    }
    out[x + n * (y + n * z)] = 255 * Math.min(1, Math.max(0, (sum - 0.5) * 1.7 + 0.5));
  }
  return out;
}

/** A Storm Fort's cloud, under `scene`; `calm()`: whether flashes are to be reduced. */
export function createStormCloud(scene, { calm }) {
  let mesh = null; // made as the first Thunderhead comes
  let left = null; // how thick it was, and since when, once its fort is gone from under it
  const flashes = Array.from({ length: FLASHES }, () => new THREE.Vector4());

  /** Strike `x` lights it so much where it is, from `boss`'s middle; the great one, that comes out of the fort, there. */
  const lights = (flash, { flight: { position: o } }, x, light) => (x.great ? flash.set(0, 0, 0, light) : flash.set(x.at.x - o.x, x.at.y - o.y, x.at.z - o.z, light));

  function build() {
    const noise = new THREE.Data3DTexture(noiseBlock(), NOISE, NOISE, NOISE);
    Object.assign(noise, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, unpackAlignment: 1, needsUpdate: true });
    mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), new THREE.ShaderMaterial({
      vertexShader, fragmentShader, side: THREE.BackSide, transparent: true, premultipliedAlpha: true, depthWrite: false,
      uniforms: { uNoise: { value: noise }, uMiddle: { value: new THREE.Vector3() }, uWide: { value: 1 }, uEye: { value: 1 }, uThick: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 0 }, uFlash: { value: flashes } },
    }));
    mesh.name = 'stormcloud';
    mesh.renderOrder = -1; // behind every other light
    scene.add(mesh);
  }

  return {
    /** The cloud of `boss` (null: no Storm Fort) for this frame, at `time`, `lag` seconds before the sim's last step. */
    sync(boss, time, lag) {
      const s = boss?.ai.thunder ?? null;
      if (!s) { // the fort dead in its Thunderhead: it clears where it hangs
        if (!mesh?.visible) return;
        const u = mesh.material.uniforms;
        left ??= { thick: u.uThick.value, since: time };
        u.uThick.value = left.thick * Math.max(0, 1 - (time - left.since) / THUNDER.clears);
        u.uTime.value = time;
        u.uGlow.value = 0;
        for (const f of flashes) f.w = 0;
        mesh.visible = u.uThick.value > 0 && time >= left.since;
        return;
      }
      left = null;
      if (!mesh) build();
      const u = mesh.material.uniforms, wide = cloudWide(s);
      mesh.visible = true;
      mesh.position.copy(boss.flight.position);
      mesh.scale.setScalar(wide * SHOWN * OVER);
      u.uMiddle.value.copy(boss.flight.position);
      u.uWide.value = wide * SHOWN;
      u.uEye.value = THUNDER.eye * Math.min(1, s.t / 1.5);
      u.uThick.value = cloudThick(s);
      u.uTime.value = time;
      u.uGlow.value = 0;
      let k = 0;
      for (const f of flashes) f.w = 0;
      if (s.ended === null) { // light rolls about deep in it, softly, and lands nowhere
        const n = Math.floor(s.t / ROLLS), u = s.t / ROLLS - n, a = n * 2.4 + s.serial;
        flashes[FLASHES - 1].set(Math.sin(a) * 640, 260 * Math.sin(n * 1.7), Math.cos(a) * 640, 0.42 * Math.sin(Math.PI * u) ** 2);
      }
      for (const x of s.strikes) {
        const t = x.t - lag;
        if (t >= 0) {
          const light = Math.max(0, 1 - t / x.fades) ** 1.5 * (calm() ? 0.45 * Math.min(1, t / 0.14) : 1);
          if (x.great) u.uGlow.value += 0.45 * light;
          if (k < FLASHES - 1) lights(flashes[k++], boss, x, (x.great ? 1.1 : 1.05) * light);
        } else if (k < FLASHES - 1) lights(flashes[k++], boss, x, 0.12 * (1 + t / x.tell) ** 2);
      }
    },
    dispose() {
      if (!mesh) return;
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.uniforms.uNoise.value.dispose();
      mesh.material.dispose();
    },
  };
}
