// Rubble: every great rock in its own loose cloud of broken pieces, and the pieces a rock throws out as it breaks. One
// instanced mesh, placed in its vertex shader off a small texture that says where each cloud's rock is and when it broke.
// A piece shrinks to nothing as your ship comes to it, so none is flown through.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { grain } from './stones.js';

const GREAT = 9;             // a rock over this radius has a cloud…
const CLOUD = [24, 2.6, 130]; // …of this many pieces, so many more for each unit of its radius, up to this many
const REACH = [1.1, 1.3];    // it goes out from this many of its radii, by so many more
const FLAT = 0.72;           // …and is flatter by this along the rock's axis
const FAR = 520;             // no piece is drawn farther off
const BURSTS = 12, THROWN = 44; // rocks broken at once with pieces still flying, and how many each throws
const LEAST = 1.5;           // a smaller rock goes to dust
const WHOLE = 1e9;           // when a rock that has not broken broke
/** A piece's two colours in each stuff: crust, and heart. */
const TONES = {
  rock: [[0.34, 0.30, 0.26], [0.50, 0.33, 0.20]], ice: [[0.75, 0.86, 0.92], [0.30, 0.52, 0.66]],
  metal: [[0.30, 0.26, 0.24], [0.62, 0.62, 0.64]], carbon: [[0.15, 0.145, 0.15], [0.28, 0.25, 0.22]],
};

/** A piece's shape: a shard, a ball of twenty faces with its corners pulled out of true and one side of it sheared off. */
function chip() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), out = 0.62 + 0.46 * Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 43758.5 % 1);
    const cut = Math.min(1, 0.34 / Math.max(0.6 * x + 0.8 * y, 0.05)); // (the same for each corner wherever it is met)
    p.setXYZ(i, x * out * cut * 1.15, y * out * cut * 0.8, z * out * cut);
  }
  g.deleteAttribute('uv');
  return g;
}

/** Where a piece of a cloud lies, in its rock's radii: thick near it, thinner out, round its waist. */
function inCloud(rng, axis, out) {
  const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  out.set(s * Math.cos(a), z, s * Math.sin(a)).multiplyScalar(REACH[0] + REACH[1] * rng.range(0, 1) ** 1.8);
  out.addScaledVector(axis, -FLAT * out.dot(axis));
  if (out.length() < REACH[0]) out.setLength(REACH[0] + 0.3 * rng.range(0, 1));
  return out;
}

const PLACED = /* glsl */ `
attribute vec4 aAt, aOwn; attribute float aRock; // its place from its rock's middle in that rock's radii, and its size; numbers of its own; which rock
uniform sampler2D uRocks; uniform float uTime, uClouds; uniform vec3 uShip; varying vec4 vPiece; varying float vHeart, vShade;
mat3 turnBy(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1.0 - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }`;
const PLACE = /* glsl */ `
vec4 rock = texelFetch(uRocks, ivec2(int(aRock), 0), 0);
float age = uTime - texelFetch(uRocks, ivec2(int(aRock), 1), 0).x, on = max(age, 0.0), size = aAt.w;
vec3 p = rock.xyz + aAt.xyz * rock.w;
if (aRock < uClouds) { // a cloud, that drifts apart once its rock has gone
  p += normalize(aAt.xyz) * rock.w * (0.35 + 0.8 * aOwn.y) * (1.0 - exp(-0.45 * on));
  size *= smoothstep(11.0, 5.0, on * (0.7 + 0.6 * aOwn.z));
} else { // thrown out as it broke
  p += normalize(aAt.xyz) * (6.0 + rock.w * 1.3) * (0.25 + 1.5 * aOwn.y * aOwn.y) * (1.0 - exp(-0.9 * on));
  size *= pow(rock.w, 0.7) * step(0.0, age) * smoothstep(6.5, 2.2, on * (0.7 + 0.6 * aOwn.z));
}
float off = distance(p, cameraPosition);
size *= smoothstep(${FAR}.0, ${(FAR * 0.6).toFixed(1)}, off) * smoothstep(5.0 + size * 2.0, 15.0 + size * 3.0, distance(p, uShip)) * smoothstep(4.0, 12.0, off);
vec3 transformed = p + turnBy(normalize(aOwn.xyz - 0.5), aOwn.w * 40.0 + (uTime + 5.0 * (1.0 - exp(-on))) * (aOwn.x - 0.5) * 1.6) * (position * vec3(1.0, 0.6 + 0.7 * aOwn.y, 0.7 + 0.5 * aOwn.z) * size);`;

/** The rubble of `sim`'s rocks: `object`, and the texture that places it, `rocks`; `burst(rock)` as one breaks, `update(time)` each frame. */
export function createRubble(sim) {
  const stuff = sim.plan.material, rng = createRng(sim.seed).fork('rubble'), v = new THREE.Vector3(), axis = new THREE.Vector3();
  const great = sim.asteroids.filter((a) => a.alive && a.satellite === null && a.radius > GREAT), cloudOf = new Map(great.map((a, i) => [a, i]));
  const at = [], rockOf = [], wide = great.length + BURSTS;
  great.forEach((a, i) => {
    axis.fromArray(a.axis);
    for (let k = Math.min(CLOUD[2], Math.round(CLOUD[0] + a.radius * CLOUD[1])); k > 0; k--) {
      at.push(...inCloud(rng, axis, v), 0.3 + 2.6 * rng.range(0, 1) ** 6 + a.radius * 0.016);
      rockOf.push(i);
    }
  });
  for (let i = 0; i < BURSTS * THROWN; i++) {
    const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
    at.push(...v.set(s * Math.cos(a), z, s * Math.sin(a)).multiplyScalar(rng.range(0.25, 0.8)), 0.1 + 0.42 * rng.range(0, 1) ** 4);
    rockOf.push(great.length + Math.floor(i / THROWN));
  }
  const n = rockOf.length, geometry = new THREE.InstancedBufferGeometry().copy(chip());
  geometry.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  geometry.setAttribute('aOwn', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, () => rng.range(0, 1)), 4));
  geometry.setAttribute('aRock', new THREE.InstancedBufferAttribute(new Float32Array(rockOf), 1));
  geometry.instanceCount = n;

  const data = new Float32Array(wide * 2 * 4), rocks = new THREE.DataTexture(data, wide, 2, THREE.RGBAFormat, THREE.FloatType);
  great.forEach((a, i) => data.set([a.pos.x, a.pos.y, a.pos.z, a.radius], i * 4));
  for (let i = 0; i < wide; i++) data[(wide + i) * 4] = WHOLE;
  rocks.needsUpdate = true;
  const u = { uRocks: { value: rocks }, uGrain: { value: grain.texture }, uTime: { value: 0 }, uClouds: { value: great.length }, uShip: { value: new THREE.Vector3() } };

  const cold = stuff === 'ice', [crust, heart] = TONES[stuff].map((c) => `vec3(${c.join()})`);
  const material = new THREE.MeshStandardMaterial({ flatShading: true, roughness: cold ? 0.62 : stuff === 'metal' ? 0.5 : 0.9, metalness: stuff === 'metal' ? 0.6 : 0 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PLACED}`)
      .replace('#include <begin_vertex>', `${PLACE}\n vPiece = vec4(position, size); vHeart = aOwn.z; vShade = 0.65 + 0.7 * aOwn.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying vec4 vPiece; varying float vHeart, vShade;')
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 face = normalize(cross(dFdx(vPiece.xyz), dFdy(vPiece.xyz))), along = normalize(cross(face, vec3(0.31, 0.83, 0.47))); // broken on some of its faces, on most of them or none
        float bare = step(1.0 - 1.7 * vHeart, dot(face, normalize(vec3(0.6, 0.5, 0.62)))), rough_ = texture2D(uGrain, vec2(dot(vPiece.xyz, along), dot(vPiece.xyz, cross(face, along))) * vPiece.w * 0.14 + vHeart).z;
        vec3 tone_ = mix(${crust}, ${heart}, bare) * vShade * (0.45 + 1.1 * rough_);
        diffuseColor.rgb = tone_;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += tone_ * ${cold ? 'vec3(0.07, 0.10, 0.13)' : 'vec3(0.03)'};`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color = mix(directLight.color, vec3(dot(directLight.color, vec3(0.3, 0.5, 0.2))), 0.6);'));
  };
  material.customProgramCacheKey = () => `rubble ${stuff}`;
  const object = new THREE.Mesh(geometry, material);
  object.name = 'rubble';
  object.frustumCulled = false;

  let next = 0, now = 0;
  return {
    object, rocks,
    /** `rock` has broken: it throws pieces of its own stone out, and the cloud it had drifts apart. */
    burst(rock) {
      const cloud = cloudOf.get(rock);
      if (cloud !== undefined) data[(wide + cloud) * 4] = now;
      if (rock.radius >= LEAST) {
        const slot = great.length + next;
        next = (next + 1) % BURSTS;
        data.set([rock.pos.x, rock.pos.y, rock.pos.z, rock.radius], slot * 4);
        data[(wide + slot) * 4] = now;
      }
      rocks.needsUpdate = true;
    },
    update(time) {
      now = u.uTime.value = time;
      u.uShip.value.copy(sim.player.flight.position);
    },
    dispose() { geometry.dispose(); material.dispose(); rocks.dispose(); },
  };
}
