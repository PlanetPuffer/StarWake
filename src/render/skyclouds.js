// A planet's clouds: 14 to 46 of them (half on Low) with flat bases, torn tops and a lit side, drifting on its wind. All
// are one draw off one sheet (see skybake.js). Each is a picture turned to the camera while it is seen from the side, and
// as it comes overhead, or far below, gives way to a second one that lies flat. They stay where they are in the world,
// but the field of them is wrapped round the camera, so there is no edge to it; the far ones are lost in the sky's own
// colour, and one the camera comes up to thins away while the haze closes in (see `mist`), so none is ever a flat card.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { TILE_GLSL } from './skybake.js';

/** How far from the camera the field of clouds reaches each way; the last of it is thinned to nothing. */
export const REACH = 2700;
const NEAR = [60, 320]; // a cloud's face thins to nothing as the camera comes this near it…
const WIND_SPEED = 6;
const LIGHT = 0.8;      // the brightest a cloud is lit, under what the bloom takes for a lamp

/**
 * Per biome: the kind of cloud, how many, how high their feet are over the mean ground, how wide they are, how tall and
 * how deep for their width, how thick the high cloud over them is, and how much of the light under them they show.
 */
export const CLOUDS = Object.freeze({
  rocky: { kind: 'bank', count: 30, foot: [390, 600], wide: [800, 1500], tall: 0.36, deep: 0.62, opacity: 0.96, high: 0.5 },
  ice: { kind: 'bank', count: 28, foot: [370, 560], wide: [800, 1500], tall: 0.32, deep: 0.62, opacity: 0.94, high: 0.6 },
  desert: { kind: 'streak', count: 20, foot: [470, 680], wide: [1000, 1800], tall: 0.32, deep: 0.5, opacity: 0.95, high: 0.5 },
  forest: { kind: 'heap', count: 34, foot: [400, 580], wide: [620, 1350], tall: 0.44, deep: 0.8, opacity: 0.96, high: 0.55 },
  lava: { kind: 'heap', count: 46, foot: [370, 520], wide: [480, 980], tall: 0.46, deep: 0.9, opacity: 0.93, high: 0.25 },
  ocean: { kind: 'heap', count: 40, foot: [350, 440], wide: [520, 1300], tall: 0.5, deep: 0.9, opacity: 0.97, high: 0.45 },
  base: { kind: 'heap', count: 40, foot: [350, 440], wide: [520, 1300], tall: 0.5, deep: 0.9, opacity: 0.97, high: 0.45 },
  city: { kind: 'bank', count: 36, foot: [470, 640], wide: [900, 1600], tall: 0.34, deep: 0.66, opacity: 0.95, high: 0.3 },
  alien: { kind: 'veil', count: 26, foot: [380, 620], wide: [900, 1700], tall: 0.46, deep: 0.5, opacity: 1, high: 0.3 },
});
const ORDER = -2; // when they are drawn: over the sea and the far war, under all smoke (-1, see effects.js) and what else is see-through, which is nearly always nearer
/** The render order of what stands on `terrain`'s ground, lower than its clouds and see-through, for a camera `up`: over their feet no cloud is behind it, under them none is before it. */
export const standingOrder = (terrain, up) => (up > terrain.mean + CLOUDS[terrain.plan.biome].foot[0] ? ORDER - 0.5 : 0);
/** The share of its clouds Low quality draws. */
export const LOW_SHARE = 0.5;

// Lit, in the shade and lit from under (none unless named), for the wild biomes whose ground gives their clouds a colour.
const TONES = {
  rocky: [0xe6e9ee, 0x7d8796],
  ice: [0xf2f6fa, 0x9dacc2],
  desert: [0xf4e2c8, 0xb0947f],
  forest: [0xf6f3ea, 0x8f9fae],
  lava: [0x6a4a40, 0x2a1a16, 0xc8501c],
  ocean: [0xffffff, 0x8499b0],
  base: [0xffffff, 0x8499b0],
};
const WHITE = new THREE.Color(0xffffff);
const STREETS = new THREE.Color(0x6a4a50); // a city's lamps on the cloud over it, at dusk
const TEAL = new THREE.Color(0x4aa890), VIOLET = new THREE.Color(0x9a62b8); // what an alien veil's threads end in: the ground's own glow, or over green its flesh

/**
 * The colours of the clouds over `biome` under `sky` ({ zenith, horizon } as Colors, as drawn): `lit`, `shade` and
 * `under`, the last with how much of it shows (`glow`). A city's and an alien world's are
 * their sky's own.
 */
export function cloudTones(biome, sky, dusk = 0) {
  const mixed = (k, by) => sky.horizon.clone().lerp(sky.zenith, k).multiplyScalar(by);
  if (biome === 'city') return { lit: mixed(0.2, 1.3 + 0.7 * dusk), shade: mixed(0.45, 0.8 + 0.3 * dusk), under: sky.horizon.clone().lerp(STREETS, 0.35 * dusk).multiplyScalar(1.1 + 0.9 * dusk), glow: 0.3 + 0.4 * dusk };
  if (biome === 'alien') return { lit: sky.horizon.clone().lerp(WHITE, 0.22).multiplyScalar(1.6), shade: mixed(0.2, 1.2), under: (sky.horizon.g > sky.horizon.r ? VIOLET : TEAL).clone(), glow: 0.7 };
  const [lit, shade, under] = TONES[biome].map((c) => new THREE.Color(c).multiplyScalar(LIGHT));
  return { lit, shade, under: under ?? shade, glow: under ? 0.75 : 0 };
}

const VERTEX = /* glsl */ `
attribute float aFlat;
attribute vec4 aAt;   // its foot, and its width
attribute vec4 aLook; // which of the sheet's four, which way it faces (1 or -1), its turn from above, its height
uniform vec3 uSunDir;
uniform float uDeep, uReach;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vShare; // how much of it is there, how far it is lit from the right, and (lying flat) whether it is seen from below
${TILE_GLSL}
void main() {
  vec3 to = aAt.xyz + vec3(0.0, aLook.w * 0.4, 0.0) - cameraPosition;
  float far = length(to), steep = abs(to.y) / far;
  float share = aFlat > 0.5 ? smoothstep(0.3, 0.62, steep) : 1.0 - smoothstep(0.42, 0.74, steep);
  share *= 1.0 - smoothstep(0.76, 1.0, length(to.xz) / uReach);
  vec2 p = position.xy;
  vec3 at, across;
  if (aFlat > 0.5) {
    float c = cos(aLook.z), s = sin(aLook.z);
    across = vec3(c, 0.0, s) * aLook.y;
    at = aAt.xyz + vec3(0.0, aLook.w * 0.3, 0.0) + (across * p.x + vec3(-s, 0.0, c) * p.y * uDeep) * aAt.w;
    vUv = flatTile(p + 0.5, aLook.x);
  } else {
    vec3 dir = to / far;
    across = normalize(vec3(-dir.z, 0.0, dir.x));
    at = aAt.xyz + across * p.x * aAt.w * aLook.y + cross(across, dir) * (p.y + 0.38) * aLook.w;
    across *= aLook.y;
    vUv = sideTile(p + 0.5, aLook.x);
  }
  vShare = vec3(share, 0.5 + 0.5 * dot(uSunDir, across), aFlat * smoothstep(-0.1, 0.1, to.y / far));
  vWorld = at;
  gl_Position = share > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

/** The clear sky's colour the way `d` (see surface.js's sky), for what is far enough to be lost in it. */
export const SKY_GLSL = /* glsl */ `
uniform vec3 uZenith, uHorizon;
vec3 skyAt(vec3 d) { return mix(uHorizon, uZenith, pow(max(d.y, 0.0), 0.55)); }`;

const FRAGMENT = /* glsl */ `
uniform sampler2D uSheet;
uniform vec3 uLit, uShade, uUnder, uSunDir, uSun;
uniform float uGlow, uOpacity, uClear, uReach;
varying vec2 vUv;
varying vec3 vWorld;
varying vec3 vShare;
${SKY_GLSL}
void main() {
  vec4 t = texture2D(uSheet, vUv);
  vec3 to = vWorld - cameraPosition;
  float far = length(to);
  vec3 dir = to / far;
  float light = mix(mix(t.r, t.g, vShare.y), t.b * 0.75, vShare.z);
  light = mix(light, 1.0, 0.6 * smoothstep(0.02, 0.4, -dir.y)); // from above, their tops
  vec3 c = mix(uShade, uLit, light);
  c = mix(c, uUnder, mix(t.b, 0.7, vShare.z) * uGlow * (1.0 - 0.6 * light));
  c += uSun * 0.3 * pow(max(dot(dir, uSunDir), 0.0), 10.0) * (1.0 - t.a * 0.75); // its thin edges toward the sun
  c = mix(c, skyAt(dir), 0.8 * smoothstep(500.0, uReach, far));
  gl_FragColor = vec4(c, t.a * vShare.x * uOpacity * uClear * smoothstep(${NEAR.map((v) => v.toFixed(1)).join(', ')}, far));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Two quads on one another, the second (aFlat) the one that lies flat. */
function cards(count) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), p = quad.attributes.position.array;
  g.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...p], 3));
  g.setAttribute('aFlat', new THREE.Float32BufferAttribute([0, 0, 0, 0, 1, 1, 1, 1], 1));
  g.setIndex([...quad.index.array, ...[...quad.index.array].map((i) => i + 4)]);
  for (const name of ['aAt', 'aLook']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = count;
  quad.dispose();
  return g;
}

/**
 * The clouds over the surface of `terrain`, off `sheet` (a createCloudSheet's texture), under the light of `sky`, the
 * uniforms of the surface's sky (its colours, its sun and the way to it are shared, so a city's next palette and a wall
 * of dust reach them by themselves). `mesh` goes in the scene; `paint(tones)` sets their colours (see cloudTones);
 * `update(time, camera, quality, dust)` moves them, thinned away by `dust`, and returns how deep in one the camera is, 0
 * to 1.
 */
export function createSkyClouds(terrain, sheet, sky) {
  const { plan, mean } = terrain, spec = CLOUDS[plan.biome], r = createRng(plan.seed).fork('sky clouds');
  const along = [Math.cos(plan.wind), Math.sin(plan.wind)];
  // Spread evenly: one to a cell of a grid over the field, anywhere in it, the cells in a shuffled order so that Low's
  // half of them is as even.
  const side = Math.ceil(Math.sqrt(spec.count)), cells = Array.from({ length: side * side }, (_, i) => i);
  for (let i = cells.length - 1; i > 0; i--) { const j = r.int(0, i); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const all = Array.from({ length: spec.count }, (_, i) => {
    const wide = r.range(...spec.wide), cell = 2 * REACH / side;
    return {
      x: ((cells[i] % side) + r.next()) * cell, z: (Math.floor(cells[i] / side) + r.next()) * cell, y: mean + r.range(...spec.foot),
      wide, tall: wide * spec.tall * r.range(0.85, 1.15), tile: i % 4, facing: r.chance(0.5) ? 1 : -1,
      turn: spec.kind === 'heap' ? r.range(0, Math.PI * 2) : plan.wind + r.range(-0.25, 0.25), // the long ones lie along the wind
      at: new THREE.Vector3(), far: 0,
    };
  });
  const few = all.slice(0, Math.round(all.length * LOW_SHARE)), order = { high: all.slice(), low: few };
  const geometry = cards(all.length), { aAt, aLook } = geometry.attributes;
  const u = {
    uSheet: { value: sheet }, uLit: { value: new THREE.Color() }, uShade: { value: new THREE.Color() }, uUnder: { value: new THREE.Color() }, uGlow: { value: 0 },
    uSun: sky.uSun, uSunDir: sky.uSunDir, uZenith: sky.uZenith, uHorizon: sky.uHorizon,
    uOpacity: { value: spec.opacity }, uClear: { value: 1 }, uReach: { value: REACH }, uDeep: { value: spec.deep },
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: u, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  mesh.name = 'sky clouds';
  mesh.frustumCulled = false; // it is all round the camera
  mesh.renderOrder = ORDER;
  const wrap = (v) => v - 2 * REACH * Math.floor((v + REACH) / (2 * REACH));

  return {
    mesh,
    paint(tones) {
      u.uLit.value.copy(tones.lit);
      u.uShade.value.copy(tones.shade);
      u.uUnder.value.copy(tones.under);
      u.uGlow.value = tones.glow;
    },
    update(time, camera, quality, dust = 0) {
      const eye = camera.position, some = order[quality] ?? order.high;
      let mist = 0;
      for (const c of some) {
        c.at.set(eye.x + wrap(c.x + along[0] * WIND_SPEED * time - eye.x), c.y, eye.z + wrap(c.z + along[1] * WIND_SPEED * time - eye.z));
        const dx = c.at.x - eye.x, dz = c.at.z - eye.z, dy = c.y + c.tall * 0.3 - eye.y;
        c.far = dx * dx + dy * dy + dz * dz;
        const out = Math.hypot(Math.hypot(dx, dz) / (c.wide * 0.36), dy / (c.tall * 0.42)); // 1 at its edge
        mist = Math.max(mist, 1 - THREE.MathUtils.smoothstep(out, 0.45, 1.1));
      }
      for (let i = 1; i < some.length; i++) { // farthest first; hardly out of order from one frame to the next
        const c = some[i];
        let j = i - 1;
        for (; j >= 0 && some[j].far < c.far; j--) some[j + 1] = some[j];
        some[j + 1] = c;
      }
      for (let i = 0; i < some.length; i++) {
        const c = some[i];
        aAt.setXYZW(i, c.at.x, c.at.y, c.at.z, c.wide);
        aLook.setXYZW(i, c.tile, c.facing, c.turn, c.tall);
      }
      aAt.needsUpdate = aLook.needsUpdate = true;
      geometry.instanceCount = some.length;
      u.uClear.value = 1 - dust;
      mesh.visible = dust < 1;
      return mist * (1 - dust) * spec.opacity;
    },
    dispose() {
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}
