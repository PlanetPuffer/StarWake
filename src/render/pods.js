// Escape pods off a dying capital ship (the living capitals design, §4 *Crippled* and *Falling*): a few from one
// crippled, a stream off both flanks of one whose core lies exposed until it splits, each flying on by itself after it
// has. One instanced draw for every ship of the sector, hidden while no pod is out; a pod is written once, as it goes,
// and flown by the GPU from then on. Show only (§5.1): they are in no list the HUD, the radar or a gun reads, a shot
// passes through them, and they slide out of your way.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAPITAL_PLANS } from '../gen/capitalplan.js';
import { hullGap, hullOf, hullPoint } from '../sim/boss.js';
import { scatter } from './capitallife.js';

/** The most out at once, by quality. */
export const MAX_PODS = Object.freeze({ high: 40, low: 15 });
/** A pod flies this long (s), the last of it fading from sight, at this speed (u/s) after a kick of this far (units). */
export const POD_LIFE = 8;
export const POD_SPEED = 30;
const POD_KICK = 16, POD_FADE = 1;
/** One crippled sends off so many, this far apart (s). */
export const CRIPPLED_PODS = 6;
const CRIPPLED_EVERY = 1.3;
/** So many hatches a flank, along its length: each keeps sending, so they stream off it in lines. */
const HATCHES_A_FLANK = 4;
/** They keep this far from your ship, and none is drawn this near the camera. */
export const POD_CLEAR = 25, POD_NEAR = 12;
/** Past this far off a pod is drawn bigger, so the stream still reads. */
const POD_FAR = 200;

/** Its drive's flame is this long: the streak that tells it from far off. */
const POD_FLAME = 9;

/** How far a pod is from its hatch, `t` s out. */
export const podWay = (t) => POD_SPEED * t + POD_KICK * (1 - Math.exp(-2.5 * t));

const HATCHES = new WeakMap(); // a plan's, found once
/**
 * Where `plan`'s pods leave it, port and starboard in turn: `{ pos, way }` in its frame, each on its hull with the
 * whole of a pod's way out clear of it.
 */
export function hatches(plan) {
  if (HATCHES.has(plan)) return HATCHES.get(plan);
  const hull = hullOf(plan), ship = { hull, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  const flank = (side) => {
    const out = [], p = new THREE.Vector3();
    for (let n = 0, z = hull.min.z + 40; z < hull.max.z - 40; z += 34, n++) {
      const y = (scatter(n + 7) - 0.5) * 44 - 6;
      p.set(side * (hull.max.x + 20), y, z);
      for (let k = 0, gap = hullGap(ship, p); k < 24 && gap > 0.05 && side * p.x > 0; k++, gap = hullGap(ship, p)) p.x -= side * gap; // in to its flank
      if (side * p.x <= 20) continue;
      const pos = p.clone().setX(p.x + side * 0.6), way = new THREE.Vector3(side, (scatter(n + 31) - 0.5) * 0.3, (scatter(n + 53) - 0.35) * 0.3).normalize();
      let clear = true;
      for (let d = 4; d < hull.reach && clear; d += 3) clear = hullGap(ship, p.copy(pos).addScaledVector(way, d)) > 3;
      if (clear) out.push({ pos, way });
    }
    return out;
  };
  const flanks = [flank(-1), flank(1)], list = [];
  for (const i of [0, 2, 1, 3]) for (const [k, all] of flanks.entries()) list.push(all[Math.floor(((i + 0.35 + 0.3 * k) * all.length) / HATCHES_A_FLANK)]);
  HATCHES.set(plan, list);
  return list;
}

/** A pod's hull from nose to tail, each ring `[z, half its width, half its height]`: the lifeboat's (gen/shipkit/smallcraft.js), as it is from far off. */
const RINGS = [[-1.95, 0.35, 0.28], [-1.6, 0.66, 0.52], [-1.1, 0.88, 0.78], [-0.3, 0.98, 0.91], [0.95, 0.98, 0.91], [1.5, 0.75, 0.7]], SIDES = 10;
const TAIL = 1.75; // its drive's mouth

/** A pod seen from far off, its nose along -z: the lifeboat's round hull, its window, its orange band, its dark tail, its drive's long flame and its blinking lamp. `aGlow`: 0 the sun lights it, 1 its flame, 2 its lamp. */
export function podGeometry() {
  const c = new THREE.Color();
  const part = (g, color, glow) => {
    g = g.index ? g.toNonIndexed() : g;
    g.deleteAttribute('uv');
    const n = g.attributes.position.count, colors = new Float32Array(3 * n);
    for (let i = 0; i < n; i++) c.set(color).toArray(colors, 3 * i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
    return g;
  };
  /** The hull between rings `a` and `b`, `out` past it, over the sides `from` up to `to`. */
  const band = ([z0, w0, h0], [z1, w1, h1], color, out = 0, from = 0, to = SIDES) => {
    const at = [], p = (z, w, h, i) => [Math.sin((i / SIDES) * 2 * Math.PI) * (w + out), Math.cos((i / SIDES) * 2 * Math.PI) * (h + out), z];
    for (let i = from; i < to; i++) { const a = p(z0, w0, h0, i), b = p(z0, w0, h0, i + 1), d = p(z1, w1, h1, i), e = p(z1, w1, h1, i + 1); at.push(...a, ...d, ...b, ...b, ...d, ...e); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    return part(g, color, 0);
  };
  const [nose, brow, cheek, fore, aft, stern] = RINGS, shut = (ring) => [ring[0], 0, 0];
  return mergeGeometries([
    band(shut(nose), nose, 0x3d434b), band(nose, brow, 0x3d434b), band(brow, cheek, 0xdcd6c8), band(cheek, fore, 0xdcd6c8), band(fore, aft, 0xdcd6c8), band(aft, stern, 0x3d434b), band(stern, shut(stern), 0x3d434b),
    band(brow, cheek, 0x0a1118, 0.05, -2, 2), // its window
    band([-0.05, 0.98, 0.91], [0.57, 0.98, 0.91], 0xd07a26, 0.03),
    part(new THREE.CylinderGeometry(0.35, 0.45, 0.3, 8).rotateX(Math.PI / 2).translate(0, 0, TAIL - 0.15), 0x3a3d42, 0),
    part(new THREE.ConeGeometry(0.5, POD_FLAME, 6).rotateX(Math.PI / 2).translate(0, 0, TAIL + POD_FLAME / 2), 0xffdcae, 1),
    part(new THREE.OctahedronGeometry(0.2).translate(0, 1.1, 0.27), 0xffb347, 2),
  ]);
}

const vertexShader = `
attribute vec3 aFrom, aWay;
attribute vec2 aBorn; // when it left, and a number of its own
attribute float aGlow;
uniform float uTime;
uniform vec3 uYou, uSun;
varying vec3 vPod;
#include <common>
#include <fog_pars_vertex>
void main() {
  float t = uTime - aBorn.x, size = 0.0;
  vec3 at = aFrom;
  if ( t > 0.0 && t < ${POD_LIFE.toFixed(1)} ) {
    vec3 nose = normalize( aWay );
    at += aWay * t + nose * ${POD_KICK.toFixed(1)} * ( 1.0 - exp( -2.5 * t ) );
    vec3 off = at - uYou;
    float gap = max( length( off ), 0.01 );
    at += off / gap * max( 0.0, ${POD_CLEAR.toFixed(1)} - gap ); // out of your way
    float eye = distance( at, cameraPosition );
    size = smoothstep( 0.0, 0.25, t ) * ( 1.0 - smoothstep( ${(POD_LIFE - POD_FADE).toFixed(1)}, ${POD_LIFE.toFixed(1)}, t ) ) * step( ${POD_NEAR.toFixed(1)}, eye ) * clamp( eye / ${POD_FAR.toFixed(1)}, 1.0, 4.0 );
    vec3 back = -nose, side = normalize( cross( vec3( 0.0, 1.0, 0.0 ), back ) ), up = cross( back, side );
    float roll = aBorn.y * 6.283 + t * ( aBorn.y - 0.5 );
    vec3 s = side * cos( roll ) + up * sin( roll ), u = up * cos( roll ) - side * sin( roll );
    vec3 p = position;
    if ( aGlow > 0.5 && aGlow < 1.5 ) p.z = ${TAIL.toFixed(2)} + ( p.z - ${TAIL.toFixed(2)} ) * ( 0.8 + 0.3 * sin( uTime * 31.0 + aBorn.y * 40.0 ) );
    at += ( s * p.x + u * p.y + back * p.z ) * size;
    vec3 n = s * normal.x + u * normal.y + back * normal.z;
    vPod = color * ( 0.3 + 0.9 * max( dot( n, uSun ), 0.0 ) );
  }
  if ( aGlow > 0.5 ) vPod = color * ( aGlow < 1.5 ? 2.4 * ( 1.0 - 0.8 * smoothstep( ${TAIL.toFixed(2)}, ${(TAIL + 6.9).toFixed(2)}, position.z ) ) : 2.6 * step( fract( uTime * 0.8 + aBorn.y ), 0.18 ) + 0.1 );
  vec4 mvPosition = viewMatrix * vec4( at, 1.0 );
  gl_Position = size > 0.0 ? projectionMatrix * mvPosition : vec4( 2.0, 2.0, 2.0, 1.0 );
  #include <fog_vertex>
}`;
const fragmentShader = `
varying vec3 vPod;
#include <common>
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4( vPod, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** The pods of `sim`'s capital ships, under `root` (see the header): `step(quality)` each frame, `out` how many fly, `dispose()`. */
export function createPods(sim, root) {
  const max = MAX_PODS.high, body = podGeometry(), geometry = new THREE.InstancedBufferGeometry();
  for (const name of ['position', 'normal', 'color', 'aGlow']) geometry.setAttribute(name, body.attributes[name]);
  const from = new THREE.InstancedBufferAttribute(new Float32Array(3 * max), 3), way = new THREE.InstancedBufferAttribute(new Float32Array(3 * max), 3);
  const born = new THREE.InstancedBufferAttribute(new Float32Array(2 * max).fill(-1e6), 2);
  geometry.setAttribute('aFrom', from);
  geometry.setAttribute('aWay', way);
  geometry.setAttribute('aBorn', born);
  geometry.instanceCount = max;
  const sun = new THREE.Vector3(...(sim.plan?.star?.pos ?? [0, 1, 0])).normalize();
  const material = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uYou: { value: new THREE.Vector3() }, uSun: { value: sun } },
    vertexShader, fragmentShader, vertexColors: true, fog: true, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'pods';
  mesh.frustumCulled = false; // the GPU flies them
  mesh.visible = false;
  root.add(mesh);

  for (const plan of Object.values(CAPITAL_PLANS)) if (!plan.living) hatches(plan); // found as the view is built, not as a ship falls
  const ships = new Map(); // a capital's id → { due (when its next goes), falling, sent (since crippled), n (all told) }
  const _at = new THREE.Vector3(), _way = new THREE.Vector3();
  let time = 0, last = -Infinity;

  /** `cap`'s `n`th pod away at `at`. False when all are out. */
  function launch(cap, n, at, limit) {
    let i = 0;
    for (let k = 1; k < limit; k++) if (born.getX(k) < born.getX(i)) i = k; // the longest gone
    if (at - born.getX(i) < POD_LIFE - 1e-6) return false;
    const list = hatches(cap.plan), hatch = list[n % list.length];
    hullPoint(cap, hatch.pos, _at);
    _way.copy(hatch.way).applyQuaternion(cap.flight.quaternion).multiplyScalar(POD_SPEED);
    from.setXYZ(i, _at.x, _at.y, _at.z);
    way.setXYZ(i, _way.x, _way.y, _way.z);
    born.setXY(i, at, scatter(n + 17));
    from.needsUpdate = way.needsUpdate = born.needsUpdate = true;
    last = at;
    return true;
  }

  return {
    mesh,
    /** How many are out. */
    get out() {
      let n = 0;
      for (let i = 0; i < max; i++) if (time - born.getX(i) < POD_LIFE) n++;
      return n;
    },
    step(quality) {
      time = sim.time;
      const limit = MAX_PODS[quality] ?? max, every = POD_LIFE / limit;
      for (const cap of sim.capitals) {
        if (cap.plan.living) continue; // nobody aboard to get away
        const falling = Boolean(cap.core || cap.breakup);
        if (!falling && !cap.crippled) continue;
        let s = ships.get(cap.id);
        if (!s) ships.set(cap.id, s = { due: time + 0.6, falling, sent: 0, n: 0 });
        if (!falling && s.sent >= CRIPPLED_PODS) continue;
        if (falling && !s.falling) s.due = time + every; // the stream starts here, however long since the few
        s.falling = falling;
        s.due = Math.max(s.due, time - POD_LIFE); // however long the last frame took
        for (; s.due <= time && (falling || s.sent < CRIPPLED_PODS); s.due += falling ? every : CRIPPLED_EVERY) {
          if (launch(cap, s.n, s.due, limit)) s.n++;
          if (!falling) s.sent++;
        }
      }
      mesh.visible = time - last < POD_LIFE;
      if (!mesh.visible) return;
      material.uniforms.uTime.value = time;
      if (sim.player) material.uniforms.uYou.value.copy(sim.player.flight.position);
    },
    dispose() {
      root.remove(mesh);
      geometry.dispose();
      body.dispose();
      material.dispose();
    },
  };
}
