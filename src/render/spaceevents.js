// A space event as you see it (sim/spaceevents.js): the solar flare, a river of burning gas with an edge that reads from
// far off and clear space beside it. Its gas is a few steps through the sandstorm's noise (storm.js), thickest at its
// skin, so you see out from inside; streaks run along it, placed in their vertex shader. A ship burning in it trails
// flame, and round yours the shield shimmers while it holds.
//
// Everything it needs is made with the sector and drawn once, dark, as the sector is made ready (see warmup.js), so
// nothing is built or compiled as it comes. In a sector with no event there is nothing; before and after it, nothing is
// drawn or worked out.
import * as THREE from 'three';
import { FLARE, burnsAt, shows } from '../sim/spaceevents.js';
import { stormNoise } from './storm.js';
import { glowTexture } from './textures.js';

const STREAKS = { high: 1100, low: 400 };
const FAINT = 0.09;        // what its course shows of it, foretold
const SHOWING = 2.5;       // seconds it takes to show
const BURNING = 5, LICKS = 6; // the ships seen to trail flame at once, and the puffs of each one's
const SHELL = 1.3;         // the shimmer's radius, of your ship's
const OWN = 0.45;         // of a ship's flame, on yours: you fly behind it
const LET_GO = 0.35;       // seconds the shimmer takes to go once you are out

const GAS_VERTEX = /* glsl */ `
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
// uFrom along uDir for uLength, uRadius round it: uFront how far it is lit, uFaint what shows of the rest. Its light goes
// over what is behind it, dimmed by its haze: premultiplied, so one pass does both.
const GAS_FRAGMENT = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
uniform vec3 uFrom, uDir;
uniform float uRadius, uLength, uFront, uFaint, uOn, uRun, uSteps;
varying vec3 vW;
const vec3 DIM = vec3(0.75, 0.15, 0.015), LIT = vec3(1.0, 0.5, 0.13);
void main() {
  vec3 o = cameraPosition - uFrom, d = normalize(vW - cameraPosition);
  float da = dot(d, uDir), oa = dot(o, uDir);
  vec3 dp = d - uDir * da, op = o - uDir * oa;
  float R = uRadius * 1.08, A = max(dot(dp, dp), 1e-5), B = dot(op, dp), C = dot(op, op) - R * R, h = B * B - A * C;
  if (h <= 0.0) discard;
  h = sqrt(h);
  float t = max((-B - h) / A, 1.0), end = min((-B + h) / A, 2600.0);
  if (abs(da) > 1e-5) {
    float s0 = -oa / da, s1 = (uLength - oa) / da;
    t = max(t, min(s0, s1));
    end = min(end, max(s0, s1));
  }
  if (end <= t) discard;
  float clear = 1.0, stride = (end - t) / uSteps;
  vec3 glow = vec3(0.0), side = normalize(cross(uDir, vec3(0.31, 0.9, 0.17))), over = cross(uDir, side);
  t += stride * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 16; i++) {
    if (float(i) >= uSteps || clear < 0.05) break;
    vec3 p = o + d * t;
    float a = dot(p, uDir);
    vec3 q = p - uDir * a;
    float n = textureLod(uNoise, vec3(dot(q, side) / 210.0, dot(q, over) / 210.0, (a - uRun) / 1500.0), 0.0).r;
    float x = length(q) / uRadius + (n - 0.45) * 0.16;
    float skin = smoothstep(1.02, 0.95, x) * (0.2 + 0.8 * smoothstep(0.4, 0.92, x)), thread = smoothstep(0.28, 0.75, n);
    float on = mix(uFaint, 1.0, smoothstep(uFront, uFront - 160.0, a)) * uOn;
    float k = skin * (0.22 + 1.1 * thread) * on * smoothstep(0.0, 60.0, a) * (1.0 - smoothstep(uLength - 90.0, uLength, a));
    float cover = 1.0 - exp(-k * stride * 0.0105);
    glow += clear * cover * mix(DIM, LIT, clamp(thread * 0.9 + smoothstep(uFront - 320.0, uFront, a) * step(a, uFront) * 0.6, 0.0, 1.0));
    clear *= 1.0 - cover * 0.75;
    t += stride;
  }
  gl_FragColor = vec4(glow, 1.0 - clear);
  if (gl_FragColor.a < 0.003 && dot(glow, vec3(1.0)) < 0.003) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const STREAK_VERTEX = /* glsl */ `
attribute vec4 aAt; // along, out, round, and a share of its own
uniform vec3 uFrom, uDir;
uniform float uRadius, uLength, uFront, uFaint, uOn, uRun;
varying vec2 vUv;
varying float vGlow;
const float SPAN = 1800.0, LONG = 60.0; // they fill this much of it round the camera
void main() {
  vec3 side = normalize(cross(uDir, vec3(0.31, 0.9, 0.17))), over = cross(uDir, side);
  float c = clamp(dot(cameraPosition - uFrom, uDir), 0.0, uLength);
  float a = mod(aAt.x * SPAN + uRun * (0.8 + 0.5 * aAt.w) - c + SPAN * 0.5, SPAN) - SPAN * 0.5 + c;
  float r = uRadius * sqrt(mix(0.35, 0.97, aAt.y)), g = aAt.z * 6.2832 + a * 0.0006;
  vec3 p = uFrom + uDir * a + (side * cos(g) + over * sin(g)) * r;
  float off = distance(p, cameraPosition);
  vGlow = uOn * mix(uFaint, 1.0, step(a, uFront)) * step(0.0, a) * step(a, uLength) * smoothstep(6.0, 30.0, off) * smoothstep(SPAN * 0.5, SPAN * 0.3, abs(a - c)) * (0.35 + 0.65 * aAt.w);
  p += uDir * LONG * position.y * (0.6 + 0.8 * aAt.w) + normalize(cross(uDir, p - cameraPosition)) * max(0.7, off * 0.0016) * position.x;
  vUv = uv;
  gl_Position = vGlow <= 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const STREAK_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vGlow;
void main() {
  float a = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * (1.0 - abs(vUv.x * 2.0 - 1.0));
  gl_FragColor = vec4(vec3(1.0, 0.68, 0.34) * a * vGlow, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Your shield in the fire: ripples torn back over it from where the fire comes (uWind), brightest at its rim.
const SHIMMER_VERTEX = /* glsl */ `
varying vec3 vN, vP, vV;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = position;
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const SHIMMER_FRAGMENT = /* glsl */ `
uniform vec3 uWind;
uniform float uTime, uOn;
varying vec3 vN, vP, vV;
void main() {
  float a = dot(vP, uWind), rim = pow(1.0 - clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.0);
  float wave = sin(a * 9.0 - uTime * 21.0 + 2.2 * sin(vP.x * 5.0 + uTime * 3.1) + 2.2 * sin(vP.y * 6.0 - uTime * 2.3));
  float ripple = pow(max(0.0, 0.5 + 0.5 * wave), 3.0), facing = 0.45 + 0.55 * smoothstep(0.6, -0.8, a);
  vec3 tone = mix(vec3(0.3, 0.62, 1.0), vec3(1.0, 0.72, 0.42), ripple * facing);
  gl_FragColor = vec4(tone * (0.1 + 0.9 * ripple) * (0.12 + rim) * facing * uOn, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Quads to be scattered through the river and blown along it: `count` of them. */
function streakGeometry(count) {
  const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1), at = new Float32Array(count * 4);
  g.index = quad.index;
  for (const k of ['position', 'uv']) g.setAttribute(k, quad.attributes[k]);
  for (let i = 0; i < at.length; i++) {
    const v = Math.sin((i + 1) * 78.233) * 43758.5453;
    at[i] = v - Math.floor(v);
  }
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4));
  return g;
}

const ALONG = new THREE.Vector3(0, 0, 1);
const ease = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);

/** The flare drawn under `root`: `update(time, quality)` each frame it is there. */
function createFlare(sim, root, poseOf) {
  const group = new THREE.Group();
  group.name = 'flare';
  root.add(group);
  const u = {
    uNoise: { value: stormNoise() }, uFrom: { value: new THREE.Vector3() }, uDir: { value: ALONG.clone() }, uRadius: { value: FLARE.radius },
    uLength: { value: 1 }, uFront: { value: 0 }, uFaint: { value: 0 }, uOn: { value: 0 }, uRun: { value: 0 }, uSteps: { value: 16 },
  };
  const mesh = (geometry, material, order) => {
    const m = new THREE.Mesh(geometry, material);
    m.frustumCulled = false; // it is all round you, and its corners say nothing of where it is
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const added = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const gas = mesh(new THREE.BoxGeometry(FLARE.radius * 2.3, FLARE.radius * 2.3, 1), new THREE.ShaderMaterial({
    vertexShader: GAS_VERTEX, fragmentShader: GAS_FRAGMENT, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }), 2);
  const streaks = mesh(streakGeometry(STREAKS.high), new THREE.ShaderMaterial({ vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT, uniforms: u, side: THREE.DoubleSide, ...added }), 3);
  const shimmer = { uWind: { value: new THREE.Vector3() }, uTime: { value: 0 }, uOn: { value: 0 } };
  const shell = mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ vertexShader: SHIMMER_VERTEX, fragmentShader: SHIMMER_FRAGMENT, uniforms: shimmer, ...added }), 4);
  const flames = Array.from({ length: BURNING * LICKS }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffc27a, opacity: 0, fog: false, ...added }));
    s.renderOrder = 4;
    group.add(s);
    return s;
  });
  let lit = 0, before = null;

  /** Flame trailing from `ship`, in the `k`th of the pool's places; `share` of its light. */
  function trail(ship, k, e, time, share = 1) {
    const { position } = poseOf(ship), size = Math.min(26, 9 + 2.2 * ship.radius);
    for (let i = 0; i < LICKS; i++) {
      const s = flames[k * LICKS + i];
      s.visible = true;
      s.position.copy(position).addScaledVector(e.dir, i * size * 0.21 - 1 + Math.sin(time * 31 + i * 2) * 1.2);
      s.scale.setScalar(size * (1 - i * 0.11));
      s.material.opacity = (0.9 - i * 0.13) * share;
    }
  }

  function burnShips(e, time) {
    const { player } = sim;
    let k = 0;
    if (player.alive && player.dmg.shield <= 0 && burnsAt(e, player.flight.position)) trail(player, k++, e, time, OWN); // your hull, once the shield is gone
    for (const ships of [sim.enemies, sim.wing, sim.freighters]) {
      for (const s of ships) if (k < BURNING && s.alive && !s.mount && burnsAt(e, s.flight.position)) trail(s, k++, e, time);
    }
    for (let i = k * LICKS; i < flames.length; i++) flames[i].visible = false;
  }

  /** Your shield's shimmer. */
  function shimmerOn(e, time, dt) {
    const { player } = sim;
    lit = player.alive && player.dmg.shield > 0 && burnsAt(e, player.flight.position) ? 1 : Math.max(0, lit - dt / LET_GO);
    shell.visible = lit > 0;
    if (!shell.visible) return;
    shell.position.copy(poseOf(player).position);
    shell.scale.setScalar(player.radius * SHELL);
    shimmer.uWind.value.copy(e.dir);
    shimmer.uTime.value = time;
    shimmer.uOn.value = lit;
  }

  return {
    group,
    update(time, quality) {
      const e = sim.space, on = e.phase === 'on';
      u.uSteps.value = quality === 'low' ? 8 : 16;
      streaks.geometry.instanceCount = STREAKS[quality] ?? STREAKS.high;
      u.uFrom.value.copy(e.from);
      u.uDir.value.copy(e.dir);
      u.uLength.value = e.length;
      u.uFront.value = e.front;
      u.uFaint.value = on ? FAINT : FAINT * ease(0, SHOWING, e.t) * (0.85 + 0.15 * Math.sin(time * 5));
      u.uOn.value = on ? 1 - ease(FLARE.last - FLARE.fade, FLARE.last, e.t) : 1;
      const dt = before === null ? 0 : Math.max(0, time - before);
      before = time;
      u.uRun.value += dt * FLARE.speed * (on ? 1 : 0.5);
      gas.scale.z = e.length;
      gas.position.copy(e.from).addScaledVector(e.dir, e.length / 2);
      gas.quaternion.setFromUnitVectors(ALONG, e.dir);
      burnShips(e, time);
      shimmerOn(e, time, dt);
    },
  };
}

/** What `sim`'s space event looks like, under `root`: `update(time, quality)` each frame. `poseOf(ship)` is where a ship is drawn. */
export function createSpaceEvents(sim, root, poseOf) {
  let flare = sim.space ? createFlare(sim, root, poseOf) : null, made = false;
  return {
    update(time, quality) {
      if (!sim.space) return;
      flare ??= createFlare(sim, root, poseOf); // one called by a debug key
      flare.group.visible = shows(sim.space) || !made; // drawn once as the sector is made ready, dark
      made = true;
      if (shows(sim.space)) flare.update(time, quality);
    },
  };
}
