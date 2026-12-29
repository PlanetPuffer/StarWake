// Rubble: every great rock in its own loose cloud of broken pieces, and the pieces a rock throws out as it breaks. Each
// is placed off a small texture that says where its cloud's rock is and when it broke (pieces.js draws them).
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { createPieces } from './pieces.js';

const GREAT = 9;             // a rock over this radius has a cloud…
const CLOUD = [24, 2.6, 130]; // …of this many pieces, so many more for each unit of its radius, up to this many
const REACH = [1.1, 1.3];    // it goes out from this many of its radii, by so many more
const FLAT = 0.72;           // …and is flatter by this along the rock's axis
const FAR = 520;             // no piece is drawn farther off
const BURSTS = 12, THROWN = 44; // rocks broken at once with pieces still flying, and how many each throws
const LEAST = 1.5;           // a smaller rock goes to dust
const WHOLE = 1e9;           // when a rock that has not broken broke
/** Where a piece of a cloud lies, in its rock's radii: thick near it, thinner out, round its waist. */
function inCloud(rng, axis, out) {
  const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  out.set(s * Math.cos(a), z, s * Math.sin(a)).multiplyScalar(REACH[0] + REACH[1] * rng.range(0, 1) ** 1.8);
  out.addScaledVector(axis, -FLAT * out.dot(axis));
  if (out.length() < REACH[0]) out.setLength(REACH[0] + 0.3 * rng.range(0, 1));
  return out;
}

const PARS = 'attribute vec4 aAt; attribute float aRock; uniform sampler2D uRocks; uniform float uClouds;'; // its place from its rock's middle in that rock's radii, and its size; which rock
const PLACE = /* glsl */ `
vec4 rock = texelFetch(uRocks, ivec2(int(aRock), 0), 0);
float age = uTime - texelFetch(uRocks, ivec2(int(aRock), 1), 0).x, on = max(age, 0.0);
p = rock.xyz + aAt.xyz * rock.w; size = aAt.w; spin += 5.0 * (1.0 - exp(-on)) * (aOwn.x - 0.5);
if (aRock < uClouds) { // a cloud, that drifts apart once its rock has gone
  p += normalize(aAt.xyz) * rock.w * (0.35 + 0.8 * aOwn.y) * (1.0 - exp(-0.45 * on));
  size *= smoothstep(11.0, 5.0, on * (0.7 + 0.6 * aOwn.z));
} else { // thrown out as it broke
  p += normalize(aAt.xyz) * (6.0 + rock.w * 1.3) * (0.25 + 1.5 * aOwn.y * aOwn.y) * (1.0 - exp(-0.9 * on));
  size *= pow(max(rock.w, 0.0), 0.7) * step(0.0, age) * smoothstep(6.5, 2.2, on * (0.7 + 0.6 * aOwn.z));
}`;

/** The rubble of `sim`'s rocks: `object`, and the texture that places it, `rocks`; `burst(rock)` as one breaks, `update(time)` each frame. */
export function createRubble(sim) {
  const rng = createRng(sim.seed).fork('rubble'), v = new THREE.Vector3(), axis = new THREE.Vector3();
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
  const data = new Float32Array(wide * 2 * 4), rocks = new THREE.DataTexture(data, wide, 2, THREE.RGBAFormat, THREE.FloatType);
  const stand = (a, i) => data.set([a.pos.x, a.pos.y, a.pos.z, a.radius], i * 4), stood = great.map((a) => a.pos.clone());
  great.forEach(stand);
  for (let i = 0; i < wide; i++) data[(wide + i) * 4] = WHOLE;
  rocks.needsUpdate = true;
  const pieces = createPieces(rockOf.length, sim.plan.material, rng, {
    attributes: { aAt: [at, 4], aRock: [rockOf, 1] }, uniforms: { uRocks: { value: rocks }, uClouds: { value: great.length } }, pars: PARS, place: PLACE, far: FAR,
  });
  pieces.object.name = 'rubble';

  let next = 0, now = 0;
  return {
    object: pieces.object, rocks,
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
      now = time;
      for (let i = 0; i < great.length; i++) { // (an Ironmaw's intake drags rocks: their rubble goes along)
        if (!great[i].alive || stood[i].equals(great[i].pos)) continue;
        stood[i].copy(great[i].pos);
        stand(great[i], i);
        rocks.needsUpdate = true;
      }
      pieces.update(time, sim.player.flight.position);
    },
    dispose() { pieces.dispose(); rocks.dispose(); },
  };
}
