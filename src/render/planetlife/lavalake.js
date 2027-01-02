// What stirs in the lakes of lava. Fountains: for some seconds at a time a broad low heap of it boils up and throws clots that turn over, crust as they cool and fall
// back, all inside the lake. Beasts: a plated back breaks the surface, goes along and sinks. The land's own geysers, which burn, are columns 180 high on dry ground.
// The lake is a flat face that hides all under it, so what comes up comes from there and none is seen to come or go.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { radialFog } from '../fog.js';
import { REST, afloat, createHomes, createSlots } from './land.js';
import { crowd, letGo, living, slowNoise } from './living.js';
import { lavaBeast } from './worldbodies.js';

/** One in a square of `apart` at most, `near` you; how high it throws and how far out; seconds from one time to the next, and how long it lasts; how far from a target's ground; how wide the lake must be round it, how deep, and how clear of all that stands in it. */
export const FOUNTAINS = Object.freeze({ apart: 520, near: 2, high: [27, 39], wide: [15, 19], every: [15, 24], lasts: 8, off: 150, room: 30, deep: 2.5, clear: 10 });
/** The beast: how long; seconds from one to the next; how far off it comes; how far from a target's ground; how fast it goes, for how long, how much of that it takes to come up or go down; how far under it comes from, how low it lies there (less than nothing: over it); the lake it needs, to either side and in depth. */
export const PLATED = Object.freeze({ long: [23, 29], every: [14, 24], far: [90, 330], off: 150, speed: 4.5, lasts: 13, rise: 3.2, under: 9, lie: -0.9, room: 13, deep: 1.5 });
const SEEN = { reach: 900, fade: 160 }, EACH = 150, SWELLS = 8, FALL = 15; // clots a fountain, how many of them are the heap at its foot; how fast they fall
const TRIES = 4, AGAIN = 0.5, HIGH = 450, FOES = 220, STEP = 9;
const smooth = (t) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };
const HOT = 'vec3 hot(float h) { return mix(vec3(0.42, 0.045, 0.008), mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.62, 0.2), smoothstep(0.55, 1.0, h)), smoothstep(0.05, 0.6, h)); }'; // (brightest under the bloom's threshold)

/** Seconds since the fountain of `home` last began. */
export const boiling = ({ every, luck }, time) => (((time + luck * every) % every) + every) % every;

const GOB_VERTEX = /* glsl */ `
attribute vec4 aGob; uniform vec4 uAt[${FOUNTAINS.near}], uHow[${FOUNTAINS.near}]; varying vec3 vOn; varying vec2 vHeat; varying float vRim; // whose it is, its turn, two numbers of its own; its foot and size; seconds since it began, how high and how wide it throws
#include <fog_pars_vertex>
float own(float n) { return fract(sin(n * 91.17) * 43758.5453); }
float push(float t) { return smoothstep(0.0, 1.4, t) * smoothstep(0.0, 3.0, ${FOUNTAINS.lasts.toFixed(1)} - t); }
void main() {
  vec4 at = uAt[int(aGob.x + 0.5)], how = uHow[int(aGob.x + 0.5)]; float t = how.x, size, heat; vec3 p, go = vec3(0.0, 1.0, 0.0);
  if (aGob.y < 0.0) { // the heap at its foot: slow swells that rise and sink one after another
    float a = -aGob.y * 2.4, k = push(t), beat = 0.5 + 0.5 * sin(t * (1.6 + aGob.z) + aGob.w * 9.0);
    size = (3.6 + 2.6 * aGob.z) * k * (0.8 + 0.25 * beat); p = vec3(cos(a), 0.0, sin(a)) * (aGob.y < -1.5 ? 5.0 : 0.0) + vec3(0.0, size * (0.35 * beat - 0.45), 0.0); heat = 0.8 + 0.2 * beat;
  } else {
    float up = sqrt(2.0 * ${FALL.toFixed(1)} * how.y) * (0.5 + 0.5 * aGob.z), flight = 2.0 * up / ${FALL.toFixed(1)} + 0.35, turn = floor(t / flight - aGob.y), thrown = (turn + aGob.y) * flight, age = t - thrown, k = push(thrown);
    float a = own(aGob.w + turn * 0.37) * 6.2832, out1 = how.z / flight * sqrt(own(aGob.z * 3.0 + turn * 0.71)) * (1.25 - 0.45 * aGob.z), s = sqrt(k);
    vec3 dir = vec3(cos(a), 0.0, sin(a)); go = dir * out1 * s + vec3(0.0, up * s - ${FALL.toFixed(1)} * age, 0.0); p = dir * (2.5 + out1 * s * age) + vec3(0.0, up * s * age - 0.5 * ${FALL.toFixed(1)} * age * age - 0.6, 0.0);
    size = k > 0.02 ? mix(0.36, 1.7, pow(max(aGob.w, 0.0), 4.0)) * (1.0 - 0.3 * age / flight) : 0.0; heat = 1.0 - (0.45 + 0.42 * own(aGob.w * 5.0 + turn * 0.23)) * smoothstep(0.04, 0.55, age / flight); // some are black before they turn over
  }
  vec3 n = position * (1.0 + 0.3 * sin(position.zxy * 3.4 + aGob.w * 40.0).x) * vec3(0.8, 1.0, 1.1), f = normalize(go), side = normalize(cross(f, vec3(0.31, 0.12, 0.94))), top = cross(side, f); float quick = aGob.y < 0.0 ? 1.0 : 1.0 + 0.085 * length(go);
  vec3 local = side * n.x + top * n.z + f * n.y * quick * (n.y < 0.0 ? 1.35 : 0.9); vOn = position * (0.5 + size * 0.5) + aGob.w * 7.0; vHeat = vec2(heat, size);
  vec3 stands = at.xyz + (p + local * size) * at.w; vRim = dot(normalize(side * n.x + top * n.z + f * n.y / quick), normalize(cameraPosition - stands));
  vec4 mvPosition = viewMatrix * vec4(stands, 1.0); gl_Position = size > 0.0 && at.w > 0.0 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`;
const GOB_FRAGMENT = /* glsl */ `
uniform sampler2D uSlow; varying vec3 vOn; varying vec2 vHeat; varying float vRim;
#include <fog_pars_fragment>
${HOT}
void main() { // hottest where you look into it, cooler at its rim; its skin breaks into dark crust as it cools
  float n = 0.6 * texture2D(uSlow, vOn.xy * 0.13 + vOn.z * 0.09).g + 0.4 * texture2D(uSlow, vOn.zy * 0.31 + 0.4).g, h = vHeat.x - 0.5 * pow(1.0 - clamp(vRim, 0.0, 1.0), 1.6) + 0.5 * (n - 0.5), crust = 1.0 - smoothstep(0.26, 0.42, h);
  gl_FragColor = vec4(mix(hot(clamp(h, 0.0, 1.0)), vec3(0.05, 0.02, 0.015), crust * 0.92), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const STIR_VERTEX = /* glsl */ `
attribute vec4 aAt, aHow; varying vec2 vOn; varying vec3 vOwn;
#include <fog_pars_vertex>
void main() { vOn = position.xz; vOwn = aHow.xyz; vec4 mvPosition = viewMatrix * vec4(aAt.xyz + position * aAt.w, 1.0); gl_Position = aHow.x > 0.01 ? projectionMatrix * mvPosition : vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`;
const STIR_FRAGMENT = /* glsl */ `
uniform sampler2D uSlow; uniform float uLifeTime; varying vec2 vOn; varying vec3 vOwn;
#include <fog_pars_fragment>
${HOT}
void main() {
  float r = length(vOn), a = texture2D(uSlow, vOn * 0.55 + vOwn.y - uLifeTime * 0.004).g, b = texture2D(uSlow, vOn * 1.3 - vOwn.y).g, d = r + 0.22 * (a - 0.5), ring = 0.5 + 0.5 * sin(d * vOwn.z - uLifeTime * 2.2), plate = smoothstep(0.46, 0.6, 0.6 * b + 0.4 * a) * smoothstep(0.2, 0.55, d);
  float solid = vOwn.x * (1.0 - smoothstep(0.55, 0.98, d)); vec3 c = mix(hot(clamp(1.02 - 0.75 * d + 0.3 * (ring - 0.5), 0.0, 1.0)), vec3(0.09, 0.02, 0.01), plate * (0.6 + 0.3 * ring));
  gl_FragColor = vec4(c, solid);
  if (gl_FragColor.a < 0.01) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const shaded = (shared, vertexShader, fragmentShader, more, uniforms = {}) => radialFog(new THREE.ShaderMaterial({ vertexShader, fragmentShader, fog: true, ...more, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uLifeTime: shared.uLifeTime, uSlow: { value: slowNoise() }, ...uniforms } }));
/** Where the lake is stirred: rings of the hot under it, going out, and its crust broken and pushed aside. `count` in one draw. */
function createStirs(shared, count) {
  const disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), g = new THREE.InstancedBufferGeometry();
  g.index = disc.index;
  g.setAttribute('position', disc.attributes.position);
  const told = crowd(g, count), material = shaded(shared, STIR_VERTEX, STIR_FRAGMENT, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2; // under all smoke
  return { mesh, set(i, x, y, z, wide, solid, luck, rings) { told.set(i, x, y, z, wide, 1, 0, 0, 0, solid, luck, rings, 0); }, send: told.send, dispose() { g.dispose(); disc.dispose(); letGo(material); } };
}

export function createFountains({ terrain, seed, shared, fought, barsNear, takes }) {
  const { near, lasts } = FOUNTAINS, { level } = terrain.plan.liquid, group = new THREE.Group(), ball = new THREE.IcosahedronGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), gobs = new Float32Array(near * EACH * 4), r = createRng(0x1a7a).fork('clots');
  for (let k = 0; k < near * EACH; k++) gobs.set([Math.floor(k / EACH), k % EACH < SWELLS ? -1 - (k % EACH) : r.next(), r.next(), r.next()], k * 4);
  g.setAttribute('position', ball.attributes.position);
  g.setAttribute('aGob', new THREE.InstancedBufferAttribute(gobs, 4));
  g.instanceCount = near * EACH;
  const uAt = { value: Array.from({ length: near }, () => new THREE.Vector4()) }, uHow = { value: Array.from({ length: near }, () => new THREE.Vector4()) };
  const material = shaded(shared, GOB_VERTEX, GOB_FRAGMENT, {}, { uAt, uHow }), clots = new THREE.Mesh(g, material), stirs = createStirs(shared, near);
  clots.frustumCulled = false;
  group.name = 'fountains';
  group.add(clots, stirs.mesh);
  /** Whether nothing solid stands in the lake, or hangs low over it, where a fountain at (x, z) would throw. */
  const clearOf = (x, z) => barsNear(x, z, FOUNTAINS.room + FOUNTAINS.clear, FOUNTAINS.high[1] + 6, true).every((b) => !(b.to > level) || b.from > level || Math.hypot(b.x - x, b.z - z) > b.r + FOUNTAINS.wide[1] + FOUNTAINS.clear);
  const homes = createHomes(terrain, seed, 'fountains', {
    cell: FOUNTAINS.apart, round: 24, tries: 14, fought: (x, z) => fought(x, z, FOUNTAINS.off, true), likely: (x, z, y, rough) => (y < level - FOUNTAINS.deep && clearOf(x, z) ? y + rough * 0.2 : null),
    *settle({ x, z, rng }) {
      const { room, deep } = FOUNTAINS;
      yield 17;
      if (!afloat(terrain, x, z, { wide: room / 2, deep, bars: [] }) || !afloat(terrain, x, z, { wide: room, deep: 0, bars: [] })) return null;
      return { x, z, y: level, high: rng.range(...FOUNTAINS.high), wide: rng.range(...FOUNTAINS.wide), every: rng.range(...FOUNTAINS.every), luck: rng.next(), bars: [{ x, z, r: room }] }; // (a home is tried at 78 from its square's edge at the nearest: all of it is inside)
    },
  });
  takes(homes);
  const shown = new Array(near).fill(null), clear = (i) => { uAt.value[i].w = 0; stirs.set(i, 0, 0, 0, 0, 0, 0, 0); };
  group.userData.shown = shown; // (for the films)
  const slots = createSlots(homes, near, SEEN, (i, home) => { shown[i] = home; }, (i) => { shown[i] = null; clear(i); });
  return {
    object: group, shown,
    update(dt, ship, budget) {
      slots.follow(dt, ship, budget);
      let any = false;
      shown.forEach((f, i) => {
        const t = f ? boiling(f, shared.uLifeTime.value) : Infinity, big = slots.size[i];
        if (t > lasts + 4 || big <= 0) return void clear(i);
        any = true;
        uAt.value[i].set(f.x, level, f.z, big);
        uHow.value[i].set(t, f.high, f.wide, 0);
        const on = smooth(t / 1.4) * smooth((lasts + 4 - t) / 4);
        stirs.set(i, f.x, level + 0.12, f.z, (f.wide + 9) * big, on, f.luck, 26);
      });
      clots.visible = stirs.mesh.visible = any;
      if (any) stirs.send();
    },
    dispose() { ball.dispose(); g.dispose(); letGo(material); stirs.dispose(); },
  };
}

const PLACE = /* glsl */ `mat3 turn = standing(); vec3 local = position; local.x += 0.16 * limb.x * limb.x * sin(aWay.w); vSeam = limb.w;
  vec3 objectNormal = turn * normal; vec3 transformed = aAt.xyz + turn * local * aAt.w; vOver = transformed.y - aHow.x;`;
const GLOW = 'float wet = 1.0 - smoothstep(0.1, 1.9, vOver); totalEmissiveRadiance += vec3(1.0, 0.2, 0.02) * (0.8 * wet * wet + vSeam * (0.16 + 0.05 * sin(uLifeTime * 1.7))); diffuseColor.rgb *= 1.0 - 0.6 * wet;'; // lava runs off it
export function createLavaBeast({ terrain, seed, shared, fill, fought, barsNear, takenNear, foesFly }) {
  const { level } = terrain.plan.liquid, geometry = lavaBeast(), told = crowd(geometry, 1), material = living(shared, { name: 'lava beast', fill, both: 'varying float vSeam, vOver;', place: PLACE, glow: GLOW }), mesh = new THREE.Mesh(geometry, material), stirs = createStirs(shared, 1), group = new THREE.Group(), rng = createRng(seed).fork('lava beast');
  mesh.frustumCulled = false;
  group.name = 'lava beast';
  group.add(mesh, stirs.mesh);
  const half = (PLATED.speed * PLATED.lasts + PLATED.long[1]) / 2;
  let now = null, next = 4, seeking = null;
  /** Whether all of its way through (x, z) along `dir` is open lake. A generator that yields as it reads the land. */
  function* clear(x, z, dir) {
    const kept = () => fought(x, z, PLATED.off, true) || foesFly({ x, z }, FOES), reach = half + PLATED.room;
    if (kept()) return false;
    const bars = barsNear(x, z, reach, 12, true), c = Math.cos(dir), s = Math.sin(dir);
    for (const p of yield* takenNear(x, z, reach)) if (Math.hypot(p.x - x, p.z - z) < p.r + reach) return false;
    for (let d = 0; d <= half; d += STEP) for (const e of d ? [-d, d] : [0]) { // (from the middle out: most ways end at a near shore)
      yield 9;
      if (!afloat(terrain, x + c * e, z + s * e, { wide: PLATED.room, deep: PLATED.deep, bars })) return false;
    }
    return !kept();
  }
  /** The next to come up, before you to one side or the other and going across your way. */
  function* call(ship) {
    for (let t = 0; t < TRIES; t++) {
      const ahead = Math.atan2(ship.vz, ship.vx) + rng.range(-0.8, 0.8), far = rng.range(...PLATED.far), x = ship.x + ship.vx * 1.5 + Math.cos(ahead) * far, z = ship.z + ship.vz * 1.5 + Math.sin(ahead) * far, dir = rng.range(0, 2 * Math.PI);
      yield 1;
      if (terrain.heightAt(x, z) > level - PLATED.deep || !(yield* clear(x, z, dir))) continue;
      now = { x, z, dir, long: rng.range(...PLATED.long), luck: rng.next(), t: 0 };
      return true;
    }
    return false;
  }
  function go(dt) {
    const { x, z, dir, long, luck } = now, c = Math.cos(dir), s = Math.sin(dir), t = (now.t += dt), d = PLATED.speed * (t - PLATED.lasts / 2);
    const up = Math.min(smooth(t / PLATED.rise), smooth((PLATED.lasts - t) / PLATED.rise)), climb = (t < PLATED.lasts / 2 ? 1 : -1) * 1.5 * up * (1 - up), y = level - PLATED.under + (PLATED.under - PLATED.lie) * up + 0.3 * up * Math.sin(t * 1.3 + luck * 6);
    Object.assign(now, { px: x + c * d, py: y, pz: z + s * d, share: up });
    told.set(0, now.px, y, now.pz, long, c, climb, s, t * 1.8, level, 0, 0, 0);
    told.send();
    stirs.set(0, now.px, level + 0.12, now.pz, long * 0.62, 0.9 * smooth(up * 1.5), luck, 22);
    stirs.send();
    return t < PLATED.lasts;
  }
  const part = {
    object: group,
    get beast() { return now; },
    update(dt, ship, budget) {
      if (!now && !seeking && (next -= dt) < 0) { next = AGAIN; if (ship.y - level < HIGH) seeking = call({ ...ship }); }
      while (seeking && budget.left > 0) {
        const step = seeking.next();
        if (step.done) { seeking = null; if (step.value) next = rng.range(...PLATED.every); }
        if (step.done || step.value === REST) break;
        budget.left -= step.value;
      }
      if (now && !go(dt)) now = null;
      mesh.visible = stirs.mesh.visible = Boolean(now);
    },
    dispose() { geometry.dispose(); letGo(material); stirs.dispose(); },
  };
  group.userData.part = part; // (for the films)
  return part;
}
