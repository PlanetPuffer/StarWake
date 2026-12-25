// A space event as you see it (sim/spaceevents.js), a stretch of gas with an edge that reads from far off and clear space
// beside it: a few steps through the sandstorm's noise (storm.js), thickest at its skin, so you see out from inside;
// streaks run along it, placed in their vertex shader. The solar flare is a river of fire: a ship burning in it trails
// flame, and round yours the shield shimmers while it holds. The comet is a lump of dirty ice in a pale glow, its trail
// widening behind it.
//
// Everything it needs is made with the sector and drawn once, dark, as the sector is made ready (see warmup.js), so
// nothing is built or compiled as it comes. In a sector with no event there is nothing; before and after it, nothing is
// drawn or worked out.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createNoise3D, fbm3 } from '../core/noise.js';
import { createRng } from '../core/rng.js';
import { FIXED_DT } from '../platform/loop.js';
import { COMET, FLARE, burnsAt, halfWidth, shows } from '../sim/spaceevents.js';
import { stormNoise } from './storm.js';
import { glowTexture } from './textures.js';

/** How each one's gas and streaks are drawn: its dark and its light, how thick it is and how much it hides, the streaks' light, length, width and number. */
const LOOKS = {
  flare: { dim: [0.75, 0.15, 0.015], lit: [1.0, 0.5, 0.13], thick: 0.0105, haze: 0.75, taper: 90, spark: [1.0, 0.68, 0.34], span: 1800, long: 60, wide: 0.7, streaks: { high: 1100, low: 400 } },
  comet: { dim: [0.07, 0.16, 0.22], lit: [0.4, 0.6, 0.7], thick: 0.0065, haze: 0.5, taper: 500, spark: [0.6, 0.76, 0.85], span: 1100, long: 34, wide: 0.45, streaks: { high: 800, low: 200 } },
};
const TRAIL_RUN = 190;     // units a second the comet's trail streams back from it
const GLOW = 7;            // the glow round the lump, of its radius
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
// uFrom along uDir for uLength, uRadius round it at its two ends: uFront how far it is lit, uFaint what shows of the rest. Its light goes
// over what is behind it, dimmed by its haze: premultiplied, so one pass does both.
const GAS_FRAGMENT = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
uniform vec3 uFrom, uDir, uDim, uLit;
uniform vec2 uRadius;
uniform float uLength, uFront, uFaint, uOn, uRun, uSteps, uThick, uHaze, uTaper;
varying vec3 vW;
void main() {
  vec3 o = cameraPosition - uFrom, d = normalize(vW - cameraPosition);
  float da = dot(d, uDir), oa = dot(o, uDir);
  vec3 dp = d - uDir * da, op = o - uDir * oa;
  float R = max(uRadius.x, uRadius.y) * 1.08, A = max(dot(dp, dp), 1e-5), B = dot(op, dp), C = dot(op, op) - R * R, h = B * B - A * C;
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
    float x = length(q) / mix(uRadius.x, uRadius.y, a / uLength) + (n - 0.45) * 0.16;
    float skin = smoothstep(1.02, 0.95, x) * (0.2 + 0.8 * smoothstep(0.4, 0.92, x)), thread = smoothstep(0.28, 0.75, n);
    float on = mix(uFaint, 1.0, smoothstep(uFront, uFront - 160.0, a)) * uOn;
    float k = skin * (0.22 + 1.1 * thread) * on * smoothstep(0.0, 60.0, a) * (1.0 - smoothstep(uLength - uTaper, uLength, a));
    float cover = 1.0 - exp(-k * stride * uThick);
    glow += clear * cover * mix(uDim, uLit, clamp(thread * 0.9 + smoothstep(uFront - 320.0, uFront, a) * step(a, uFront) * 0.6, 0.0, 1.0));
    clear *= 1.0 - cover * uHaze;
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
uniform vec2 uRadius;
uniform float uLength, uFront, uFaint, uOn, uRun, uSpan, uLong, uWide; // they fill uSpan of it round the camera
varying vec2 vUv;
varying float vGlow;
void main() {
  vec3 side = normalize(cross(uDir, vec3(0.31, 0.9, 0.17))), over = cross(uDir, side);
  float c = clamp(dot(cameraPosition - uFrom, uDir), 0.0, uLength);
  float a = mod(aAt.x * uSpan + uRun * (0.8 + 0.5 * aAt.w) - c + uSpan * 0.5, uSpan) - uSpan * 0.5 + c;
  float r = mix(uRadius.x, uRadius.y, clamp(a / uLength, 0.0, 1.0)) * sqrt(mix(0.35, 0.97, aAt.y)), g = aAt.z * 6.2832 + a * 0.0006;
  vec3 p = uFrom + uDir * a + (side * cos(g) + over * sin(g)) * r;
  float off = distance(p, cameraPosition);
  vGlow = uOn * mix(uFaint, 1.0, step(a, uFront)) * step(0.0, a) * step(a, uLength) * smoothstep(6.0, 30.0, off) * smoothstep(uSpan * 0.5, uSpan * 0.3, abs(a - c)) * (0.35 + 0.65 * aAt.w);
  p += uDir * uLong * position.y * (0.6 + 0.8 * aAt.w) + normalize(cross(uDir, p - cameraPosition)) * max(uWide, off * 0.0016) * position.x;
  vUv = uv;
  gl_Position = vGlow <= 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const STREAK_FRAGMENT = /* glsl */ `
uniform vec3 uSpark;
varying vec2 vUv;
varying float vGlow;
void main() {
  float a = smoothstep(0.0, 0.5, vUv.y) * smoothstep(1.0, 0.8, vUv.y) * (1.0 - abs(vUv.x * 2.0 - 1.0));
  gl_FragColor = vec4(uSpark * a * vGlow, 1.0);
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

/** Quads to be scattered through the gas and blown along it: `count` of them. */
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

const ADDED = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

/** `material` over `geometry` in `group`, drawn `order`th and wherever you look: what is all round you has corners that say nothing of where it is. */
function addMesh(group, geometry, material, order) {
  const m = new THREE.Mesh(geometry, material);
  m.frustumCulled = false;
  m.renderOrder = order;
  group.add(m);
  return m;
}

/** A soft round light in `group`. */
function addGlow(group, color, opacity) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, opacity, fog: false, ...ADDED }));
  s.renderOrder = 4;
  group.add(s);
  return s;
}

/** The gas and streaks of a `kind` of event in `group`: `u` their uniforms, `lay(from, e, quality)` puts them where event `e` is, from `from`. */
function createGas(group, kind) {
  const look = LOOKS[kind], wide = Math.max(halfWidth({ kind }, 0), halfWidth({ kind }, 1));
  const color = ([r, g, b]) => ({ value: new THREE.Vector3(r, g, b) });
  const u = {
    uNoise: { value: stormNoise() }, uFrom: { value: new THREE.Vector3() }, uDir: { value: ALONG.clone() }, uRadius: { value: new THREE.Vector2(halfWidth({ kind }, 0), halfWidth({ kind }, 1)) },
    uLength: { value: 1 }, uFront: { value: 0 }, uFaint: { value: 0 }, uOn: { value: 0 }, uRun: { value: 0 }, uSteps: { value: 16 },
    uDim: color(look.dim), uLit: color(look.lit), uThick: { value: look.thick }, uHaze: { value: look.haze }, uTaper: { value: look.taper },
    uSpark: color(look.spark), uSpan: { value: look.span }, uLong: { value: look.long }, uWide: { value: look.wide },
  };
  const gas = addMesh(group, new THREE.BoxGeometry(wide * 2.3, wide * 2.3, 1), new THREE.ShaderMaterial({
    vertexShader: GAS_VERTEX, fragmentShader: GAS_FRAGMENT, uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }), 2);
  const streaks = addMesh(group, streakGeometry(look.streaks.high), new THREE.ShaderMaterial({ vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT, uniforms: u, side: THREE.DoubleSide, ...ADDED }), 3);
  return {
    u,
    lay(from, { dir, length }, quality) {
      u.uSteps.value = quality === 'low' ? 8 : 16;
      streaks.geometry.instanceCount = look.streaks[quality] ?? look.streaks.high;
      u.uFrom.value.copy(from);
      u.uDir.value.copy(dir);
      u.uLength.value = length;
      gas.scale.z = length;
      gas.position.copy(from).addScaledVector(dir, length / 2);
      gas.quaternion.setFromUnitVectors(ALONG, dir);
    },
  };
}

/** The flare drawn under `root`: `update(time, quality)` each frame it is there. */
function createFlare(sim, root, poseOf) {
  const group = new THREE.Group();
  group.name = 'flare';
  root.add(group);
  const { u, lay } = createGas(group, 'flare');
  const shimmer = { uWind: { value: new THREE.Vector3() }, uTime: { value: 0 }, uOn: { value: 0 } };
  const shell = addMesh(group, new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ vertexShader: SHIMMER_VERTEX, fragmentShader: SHIMMER_FRAGMENT, uniforms: shimmer, ...ADDED }), 4);
  const flames = Array.from({ length: BURNING * LICKS }, () => addGlow(group, 0xffc27a, 0));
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
      for (const s of ships) if (k < BURNING && s.alive && !s.mount && !s.hidden && burnsAt(e, s.flight.position)) trail(s, k++, e, time);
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
      lay(e.from, e, quality);
      u.uFront.value = e.front;
      u.uFaint.value = on ? FAINT : FAINT * ease(0, SHOWING, e.t) * (0.85 + 0.15 * Math.sin(time * 5));
      u.uOn.value = on ? 1 - ease(FLARE.last - FLARE.fade, FLARE.last, e.t) : 1;
      const dt = before === null ? 0 : Math.max(0, time - before);
      before = time;
      u.uRun.value += dt * FLARE.speed * (on ? 1 : 0.5);
      burnShips(e, time);
      shimmerOn(e, time, dt);
    },
  };
}

/** The comet's lump, about 1 in radius: craggy, its ice pale where it is bare and dark where dust lies on it. */
function lumpGeometry(seed) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 16).deleteAttribute('uv').deleteAttribute('normal')), noise = createNoise3D(createRng(seed)), pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const { x, y, z } = v.fromBufferAttribute(pos, i).normalize();
    const big = fbm3(noise, x * 1.4, y * 1.4, z * 1.4, { octaves: 2 }), crag = 1 - Math.abs(fbm3(noise, x * 2.4 + 7, y * 2.4, z * 2.4, { octaves: 3 })) * 2;
    v.multiplyScalar(0.95 + big * 0.36 + crag * 0.07);
    pos.setXYZ(i, v.x * 1.12, v.y * 0.88, v.z);
    const ice = 0.07 + 0.36 * ease(0, 0.16, fbm3(noise, x * 2 + 20, y * 2, z * 2, { octaves: 4 }));
    colors.set([ice * 0.86, ice * 0.95, ice], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

/** The comet drawn under `root`: `update(time, quality, alpha)` each frame it is there, `alpha` of the way through the sim's step. */
function createComet(sim, root) {
  const group = new THREE.Group();
  group.name = 'comet';
  root.add(group);
  const { u, lay } = createGas(group, 'comet');
  const ice = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: 0xa9c4d6, emissiveIntensity: 0.75, transparent: true, opacity: 0 });
  ice.onBeforeCompile = (shader) => { // its own glow lights the ice, not the dust, so it is a comet under any star
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;');
  };
  const lump = addMesh(group, lumpGeometry(sim.seed), ice, 0);
  lump.name = 'lump';
  lump.scale.setScalar(COMET.radius);
  const glow = addGlow(group, 0xbcd4e4, 0), from = new THREE.Vector3();
  glow.scale.setScalar(COMET.radius * GLOW);
  return {
    group,
    update(time, quality, alpha) {
      const e = sim.space, on = e.phase === 'warn' ? ease(0, SHOWING, e.t) : 1; // it comes up out of the dark
      lump.position.copy(e.from).addScaledVector(e.rock.velocity, (alpha - 1) * FIXED_DT);
      lump.rotation.set(time * 0.13, time * 0.09, 0);
      lump.material.opacity = on;
      glow.position.copy(lump.position);
      glow.material.opacity = 0.8 * on;
      lay(from.copy(lump.position).addScaledVector(e.dir, COMET.radius * 0.4), e, quality);
      u.uFront.value = 2 * e.length; // all of it lit
      u.uOn.value = on;
      u.uRun.value = time * TRAIL_RUN;
    },
  };
}

/**
 * What `sim`'s space event looks like, under `root`: `update(time, quality, alpha)` each frame, `alpha` of the way
 * through the sim's step (as it was, when left out). `poseOf(ship)` is where a ship is drawn.
 */
export function createSpaceEvents(sim, root, poseOf) {
  const create = () => (sim.space.kind === 'flare' ? createFlare(sim, root, poseOf) : createComet(sim, root));
  let drawn = sim.space ? create() : null, made = false, part = 1;
  return {
    update(time, quality, alpha = part) {
      part = alpha;
      if (!sim.space) return;
      drawn ??= create(); // one called by a debug key
      drawn.group.visible = shows(sim.space) || !made; // drawn once as the sector is made ready, dark
      made = true;
      if (shows(sim.space)) drawn.update(time, quality, alpha);
    },
  };
}
