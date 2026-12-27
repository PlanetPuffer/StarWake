// The gas giant in the scene, in place of a planet's surface (see surface.js createSurfaceWorld, whose shape this has): its
// sky, with the pale sun, one moon and the ring of haze at the edge; the sea of cloud (cloudsea.js); the storms far off
// that light it from inside; and the bolt that harms (lightning.js), which the sim's hazards place.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { sunDirection } from '../surface.js';
import { NOISE_GLSL } from '../glsl.js';
import { FIXED_DT } from '../../platform/loop.js';
import { BOLTS, createCloudSea } from './cloudsea.js';
import { createLightning } from './lightning.js';
import { createGasWorks } from './works.js';

const SKY_RADIUS = 6000;
const FOG = [700, 5200];   // the haze over what is solid, near and far
const WIND = 11;           // units a second the billows stream; the loose cloud goes the other way, faster
const MOON = { size: 0.075, up: 0.3, aside: 1.35 }; // half its width (as a sine), how high it stands, and how far round from the sun

const SKY_VERTEX = 'varying vec3 vDir;\nvoid main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const SKY = /* glsl */ `
varying vec3 vDir;
uniform vec3 uZenith, uHorizon, uSun, uSunDir, uMoon;
uniform float uTime;
${NOISE_GLSL}
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, 0.0, 1.0), s = dot(d, uSunDir);
  vec3 c = mix(uZenith, uHorizon, pow(max(1.0 - up, 0.0), 3.4));
  // The ring of haze at the edge, brightest under the sun; and combed streaks high up, faint.
  c += uHorizon * 0.16 * exp(-abs(d.y - 0.02) * 26.0) * (0.5 + 1.2 * max(s, 0.0) * max(s, 0.0));
  float bands = snoise(vec3(d.x * 1.3 + uTime * 0.0006, d.y * 9.0, d.z * 1.3)) * 0.6 + snoise(vec3(d.x * 3.1, d.y * 21.0, d.z * 3.1 - uTime * 0.001)) * 0.4;
  c *= 1.0 + 0.1 * bands * smoothstep(0.03, 0.2, d.y) * (1.0 - 0.7 * up);
  float m = dot(d, uMoon);
  if (m > ${Math.sqrt(1 - (MOON.size * 1.05) ** 2).toFixed(6)}) {
    vec3 l = (d - uMoon * m) / ${MOON.size.toFixed(4)};
    float r2 = dot(l, l), disc = 1.0 - smoothstep(0.985, 1.0, r2);
    vec3 n = normalize(l - uMoon * sqrt(max(0.0, 1.0 - r2)));
    float seas = snoise(n * 2.3 + 4.0) * 0.5 + snoise(n * 5.7) * 0.25 + snoise(n * 13.0) * 0.12;
    float lit = smoothstep(-0.05, 0.5, dot(n, uSunDir));
    c = mix(c, c * 0.82 + vec3(0.62, 0.57, 0.5) * lit * (0.62 + 0.3 * seas) * 0.85, disc);
  }
  c += uSun * (0.16 * pow(max(s, 0.0), 14.0) + 0.35 * pow(max(s, 0.0), 160.0) + 3.2 * smoothstep(0.99925, 0.9996, s));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const lit = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

const DEEP = -45; // how far under the level the cloud glows where a bolt that harms is to stand
/**
 * The storms: where each stands and when it next flashes, `run(time, bolts, eye, facing, strike, glow)` writing what they give now into the
 * sea's `bolts`; the first place is the bolt's that harms, `strike` (`{ x, z }`, the sim's), while it has any `glow`.
 */
function createStorms(seed) {
  const r = createRng(seed).fork('gas storms');
  const all = Array.from({ length: BOLTS }, () => ({ at: 0, x: 0, y: 0, z: 0, power: 0, beats: [0, 0, 0] }));
  return (time, bolts, eye, facing, strike, glow) => {
    for (let i = 0; i < BOLTS; i++) {
      const b = all[i];
      let t = time - b.at;
      if (t > 1.6) { // the next: somewhere else, deep in the sea, mostly far off and mostly the way you look
        const a = facing + (r.chance(0.7) ? r.range(-0.8, 0.8) : r.range(-Math.PI, Math.PI)), d = i === 0 ? r.range(750, 1300) : r.range(1300, 2900);
        b.at = time + r.range(0.3, 3);
        b.x = eye.x + Math.sin(a) * d; b.z = eye.z + Math.cos(a) * d; b.y = r.range(-120, -20) + (i ? r.range(0, 140) : 0);
        b.power = r.range(0.9, 1.9) * (i ? 1.5 : 1);
        b.beats[0] = r.range(0.15, 0.3); b.beats[1] = b.beats[0] + r.range(0.09, 0.2); b.beats[2] = b.beats[1] + r.range(0.16, 0.5);
        t = time - b.at;
      }
      let k = 0;
      if (t > 0) { // a dull glow that swells, then two or three strokes of light
        k = 0.22 * Math.max(0, Math.sin(Math.min(1, t / 1.4) * Math.PI));
        for (const beat of b.beats) if (t > beat) k += Math.exp((beat - t) * 6);
      }
      bolts[i].set(b.x, b.y, b.z, b.power * k);
    }
    if (glow > 0) bolts[0].set(strike.x, DEEP, strike.z, glow);
  };
}

/** The gas giant of `sim` (whose `terrain` is one: see gen/terrain.js) under `root`, drawn by `gfx`. */
export function createGasWorld(sim, root, scene, gfx) {
  const { terrain: { plan, mean } } = sim, r = createRng(plan.seed).fork('gas look');
  const zenith = lit(plan.sky.zenith, 0.4), horizon = lit(plan.sky.horizon, 0.6), sunDir = sunDirection(plan), sunColor = new THREE.Color(0xffe9cb);
  scene.fog = new THREE.Fog(horizon, ...FOG);
  const moon = new THREE.Vector3(Math.sin(plan.sunAzimuth + MOON.aside), MOON.up, Math.cos(plan.sunAzimuth + MOON.aside)).normalize();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: SKY_VERTEX, fragmentShader: SKY,
    uniforms: { uZenith: { value: zenith }, uHorizon: { value: horizon }, uSun: { value: sunColor }, uSunDir: { value: sunDir }, uMoon: { value: moon }, uTime: { value: 0 } },
  }));
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  root.add(sky);

  const sun = new THREE.DirectionalLight(sunColor, 2.0);
  sun.position.copy(sunDir).multiplyScalar(1000);
  root.add(sun, sun.target, new THREE.HemisphereLight(0xcdb6a6, 0x8a6246, 0.95), new THREE.AmbientLight(0xffffff, 0.1));

  const [umber, , cream] = plan.ground;
  const sea = createCloudSea({
    level: mean, sunDir, seed: [r.int(1, 4000), r.int(1, 40)], fog: 3300,
    wind: new THREE.Vector2(Math.cos(plan.wind) * WIND, Math.sin(plan.wind) * WIND),
    tones: { sun: sunColor.clone().multiplyScalar(1.3), sky: lit(0xb79a8c, 0.4), deep: lit(0xb8a08a, 0.5), umber: new THREE.Color(umber), cream: new THREE.Color(cream), haze: horizon },
  });
  root.add(sea.object);
  const forget = gfx.bake(sea.bake);
  const works = createGasWorks(plan.seed, mean, sim.afloat, { sea, lit: new THREE.Color(cream).multiplyScalar(0.95), dark: new THREE.Color(umber).multiplyScalar(1.1), wind: new THREE.Vector2(Math.cos(plan.wind), Math.sin(plan.wind)) });
  root.add(works.object);
  const storms = createStorms(plan.seed), ahead = new THREE.Vector3();
  const lightning = sim.hazards ? createLightning(sim.hazards, mean) : null; // none over a bare one
  if (lightning) root.add(lightning.object);
  return {
    sky, sun,
    /** Before the scene is drawn, however it comes to be drawn: paused, turned, warmed or measured (see outofsight.js). */
    before(renderer, camera) { if (sea.object.visible) sea.draw(renderer, camera, gfx.quality); },
    update(time, camera, quality, dust, alpha = 1) {
      sky.position.copy(camera.position);
      sky.material.uniforms.uTime.value = time;
      works.update(sim.time - (1 - alpha) * FIXED_DT); // where the sim has them, between its steps as the ships are drawn
      lightning?.update(time);
      camera.getWorldDirection(ahead);
      storms(time, sea.bolts, camera.position, Math.atan2(ahead.x, ahead.z), sim.hazards?.bolt, lightning?.glow ?? 0);
      sea.update(time);
    },
    dispose() {
      forget();
      sea.dispose();
      works.dispose();
      scene.fog = null;
    },
  };
}
