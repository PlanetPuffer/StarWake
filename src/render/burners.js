// The burners' fire (see sim/landingforce.js): a jet of flame from each mouth of a standing burner's head (shipkit/burners.js `flame`), down to the living
// ground ahead of it and along it, and which way that head is turned. The ground they burn is the ground's own shader (see grounddetail.js).
import * as THREE from 'three';
import { GROUND } from '../gen/shipkit/ground.js';
import { FIRE_LOOK, fireGrain } from './firelook.js';

const MOUTHS = 2; // the most a burner has
/** A jet: its `puffs` of fire, each `lasts` s from the mouth to the smoke it ends as, and its `sparks`; a puff is half as wide as the mouth times `spread` of
 * the jet's length more at its end, and at least this many times as long as wide (`drawn`), or as its way since the one before it and this much of the jet's length (`least`). */
export const JET = Object.freeze({ puffs: 15, sparks: 7, lasts: 0.62, spread: 0.07, drawn: 1.9, least: 0.1 });
const AFAR = 1e3; // as far below as the ground counts
const TURN = 0.7, LAY = 1.5, EASE = 3; // the head's turning: at most this fast (radians a second), this fast for each radian it is off, easing to it so
const SWEEP = 0.45, SWAY = 0.5; // with no nest left it swings to and fro: how fast at most, and how often

const ROAR_REACH = 420; // a burner's fire is heard from this near it

/** How loud the nearest standing burner's fire is at `position`, 0 to 1. */
export function burnerRoar(sim, position) {
  let loud = 0;
  for (const e of sim.enemies) {
    if (e.alive && e.role === 'burner') loud = Math.max(loud, 1 - e.flight.position.distanceTo(position) / ROAR_REACH);
  }
  return loud * loud;
}

const turned = new WeakMap(); // each burner's head: its yaw, how fast that changes, and the nest it burns
/** Which way `ship`'s head is turned, 0 straight ahead, as its fire is. */
export const burnerYaw = (ship) => turned.get(ship)?.yaw ?? 0;

const _to = new THREE.Vector3(), _back = new THREE.Quaternion();
/** The living nest nearest burner `e`: the one its fire, which spreads evenly round it, has been burning longest or reaches next. */
function nestFor(e, enemies) {
  let best = null, near = Infinity;
  for (const nest of enemies) {
    if (!nest.nest || !nest.alive) continue;
    const a = nest.flight.position, b = e.flight.position, d = Math.hypot(a.x - b.x, a.z - b.z) - nest.plan.radius;
    if (d < near) [best, near] = [nest, d];
  }
  return best;
}
/** Turns burner `e`'s head on by `dt`, at `time`. */
function turnHead(e, enemies, time, dt) {
  let head = turned.get(e);
  if (!head) turned.set(e, head = { yaw: 0, rate: 0, nest: null });
  if (!head.nest?.alive) head.nest = nestFor(e, enemies);
  let rate = SWEEP * Math.cos(time * SWAY + e.id);
  if (head.nest) {
    _to.copy(head.nest.flight.position).sub(e.flight.position).applyQuaternion(_back.copy(e.flight.quaternion).invert());
    const off = Math.atan2(-_to.x, -_to.z) - head.yaw;
    rate = THREE.MathUtils.clamp(Math.atan2(Math.sin(off), Math.cos(off)) * LAY, -TURN, TURN); // (the short way round)
  }
  head.rate += (rate - head.rate) * Math.min(1, EASE * dt);
  head.yaw += head.rate * dt;
  return head.yaw;
}

const f = (n) => n.toFixed(4);
/** Each puff a soft round turned to your eye and drawn out along its way, oldest first so that the young, hot ones lie over them: down the jet, along the ground where
 * that is met, up as smoke. An instance is a jet: its matrix is its mouth, half as wide as that, its length along z. */
const VERTEX = /* glsl */ `${FIRE_LOOK}
attribute float aSlot; attribute vec3 aFloor; attribute vec2 aHead; // which puff (from ${JET.puffs} on: sparks); the ground below the jet, from its mouth's height: at the mouth, and by how far along and its square; its seed, how fast it turns
uniform vec2 uBeat; uniform float uTime; // the puffs let out so far, and the part of the next
varying vec2 vP; varying vec4 vLook; varying float vHigh; // where in the puff; its seed, its age (0 to 1, a spark's 2), how strong, how far it is torn; how high over the ground, in its widths
float along(float age) { return 1.12 * (1.0 - pow(max(0.0, 1.0 - age), 1.7)); }
float ground(float s) { s = min(s, 1.0); return aFloor.x + (aFloor.y + aFloor.z * s) * s; }
/** That far down the jet, no lower than \`lift\` over the ground. */
vec3 way(vec3 jet, float s, float lift, float soft) {
  vec3 p = jet * s;
  float low = ground(s) + lift, d = p.y - low;
  p.y = low + 0.5 * (d + sqrt(d * d + soft * soft));
  return p;
}
void main() {
  vec3 jet = instanceMatrix[2].xyz, side = normalize(vec3(jet.z, 1e-4, -jet.x));
  float mouth = length(instanceMatrix[0].xyz), reach = length(jet);
  float back = ${f(JET.puffs - 1)} - aSlot, age = (back + uBeat.y) / ${f(JET.puffs)}, id = mod(uBeat.x - back, 4096.0);
  bool spark = back < 0.0;
  if (spark) { float t = uTime * 1.3 + back * 0.37; age = fract(t); id = mod(floor(t), 512.0) - back * 7.0; }
  vec3 by = vec3(rnd(vec2(id, aHead.x)), rnd(vec2(id, aHead.x + 3.1)), rnd(vec2(id, aHead.x + 7.7)));
  float wide = (mouth + ${f(JET.spread)} * reach * pow(max(0.0, age), 0.8)) * mix(1.0, 0.7 + 0.6 * by.x, min(1.0, age * 4.0));
  float tail = along(max(0.0, age - ${f(1 / JET.puffs)})), span = 0.5 * (along(age) - tail); // (the youngest hangs on the mouth until the next one leaves)
  float drawn = max(${f(JET.drawn)} * wide, (span + ${f(JET.least)}) * reach);
  float s = (tail + span) * mix(1.0, 0.78 + 0.34 * by.y, age) + ${f(JET.least / 2)};
  float lift = 0.7 * wide, straight = jet.y * s;
  float met = smoothstep(-1.0, 1.5, (ground(s) + lift - straight) / wide); // it runs along the ground
  if (spark) { wide = 0.11 * mouth * (1.2 - age); drawn = 5.0 * wide; s *= 1.12; }
  vec3 p = way(jet, s, lift, mouth), to = normalize(way(jet, s + 0.04, lift, mouth) - way(jet, s - 0.04, lift, mouth));
  float broad = mouth + ${f(JET.spread)} * reach * age, stray = spark ? 2.6 : 0.5 + 0.7 * met;
  p += side * ((by.z - 0.5) * 2.0 * stray + 0.35 * sin(id * 0.8)) * broad * age; // (the last one: a wave running down it)
  p.y += (spark ? (by.x * 7.0 - 8.0 * age * age * by.y) * broad * age : 0.6 * broad * age * age * (0.4 + by.x) + (by.y - 0.5) * broad * age * (1.0 - met));
  p -= cross(vec3(0.0, 1.0, 0.0), jet) * s * aHead.y * age * ${f(JET.lasts)}; // where its head was turned when it left
  vec3 at = (modelViewMatrix * vec4(instanceMatrix[3].xyz + p, 1.0)).xyz, eye = normalize(at), t = mat3(modelViewMatrix) * to;
  t -= dot(t, eye) * eye;
  float seen = length(t); // 1 from its side, 0 from its end
  vec3 x = seen > 0.02 ? t / seen : normalize(cross(eye, vec3(0.0, 1.0, 0.0))), y = cross(eye, x);
  vec3 off = x * position.x * mix(wide, drawn, seen) + y * position.y * wide;
  vP = position.xy;
  vHigh = (p.y - ground(s) + dot(off, mat3(modelViewMatrix) * vec3(0.0, 1.0, 0.0))) / wide;
  vLook = vec4(id * 3.7 + aHead.x, spark ? 2.0 : age, (spark ? 1.0 - age : 1.0 - smoothstep(0.8, 1.0, age)) * smoothstep(0.3, 2.0, length(at) / wide), mix(0.6, 1.7, min(1.0, age * 2.2)));
  gl_Position = projectionMatrix * vec4(at + off, 1.0);
  vec4 before = projectionMatrix * vec4(at + off - eye * wide * 1.3 * smoothstep(0.1, 0.4, age), 1.0);
  gl_Position.z = before.z / before.w * gl_Position.w; // (so that no fold of the ground cuts it with a hard edge)
}`;
const FRAGMENT = /* glsl */ `${FIRE_LOOK}
uniform sampler2D uGrain; uniform float uTime; varying vec2 vP; varying vec4 vLook; varying float vHigh;
void main() {
  float r = length(vP), age = vLook.y;
  if (r > 1.0) discard;
  if (age > 1.5) { gl_FragColor = vec4(vec3(2.2, 0.95, 0.25) * (1.0 - r) * vLook.z, 0.0); return; }
  vec2 q = vec2(vP.x * 1.05 - age * 3.0, vP.y * 2.1) + vec2(vLook.x, vLook.x * 1.7); // (tongues: longer than they are wide)
  float n = 0.5 + 1.7 * (0.6 * texture2D(uGrain, q * 0.25).r + 0.4 * texture2D(uGrain, q * 0.4 + vec2(-uTime * 0.33, uTime * 0.17)).g - 0.47);
  float body = 1.0 - r + (n - 0.5) * vLook.w, flame = smoothstep(0.1, 0.6, body), heart = smoothstep(0.35, 0.95, body) * (1.0 - smoothstep(0.03, 0.36, age));
  float cover = smoothstep(0.0, 0.5, body) * vLook.z * smoothstep(0.0, 0.5, vHigh), smoke = smoothstep(0.55, 0.9, age + 0.25 * (0.5 - n));
  vec3 tone = mix(fireTone(flame, heart), vec3(1.7, 1.25, 0.65), heart * smoothstep(0.15, 0.02, age)) * mix(vec3(1.0), vec3(0.8, 0.4, 0.35), smoothstep(0.3, 0.75, age));
  tone = mix(tone * (0.35 + 0.85 * flame), vec3(0.1, 0.085, 0.085), smoke);
  gl_FragColor = vec4(tone * cover, cover * mix(0.7, 0.4, smoke)) * mix(0.9, 0.6, smoke);
}`;

/** The flames of `sim`'s burners (at most `burners` standing at once), in `root`: one draw while any stands, none otherwise. */
export function createBurnerFlames(sim, root, burners) {
  const most = burners * MOUTHS, quads = JET.puffs + JET.sparks;
  const geometry = new THREE.BufferGeometry(), corner = new Float32Array(quads * 12), slot = new Float32Array(quads * 4), index = [];
  for (let i = 0; i < quads; i++) {
    corner.set([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], i * 12);
    slot.fill(i, i * 4, i * 4 + 4);
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const ground = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3), head = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2);
  geometry.setAttribute('position', new THREE.BufferAttribute(corner, 3)).setAttribute('aSlot', new THREE.BufferAttribute(slot, 1)).setAttribute('aFloor', ground).setAttribute('aHead', head).setIndex(index);
  const uniforms = { uTime: { value: 0 }, uBeat: { value: new THREE.Vector2() }, uGrain: { value: fireGrain() } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const flames = new THREE.InstancedMesh(geometry, material, most);
  Object.assign(flames, { name: 'burner flames', frustumCulled: false, count: 0 }); // (they stand all over the ground)
  root.add(flames);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3();
  const FORWARD = new THREE.Vector3(0, 0, 1);
  /** How far the ground is under the mouth's height, `s` down the jet of `long`: negative below it. */
  const below = (s, long) => (sim.terrain ? Math.max(-AFAR, sim.terrain.surfaceAt(_p.x + _d.x * long * s, _p.z + _d.z * long * s) - _p.y) : -AFAR);
  let last = null;
  return {
    update(time) {
      const dt = last === null ? 0 : THREE.MathUtils.clamp(time - last, 0, 0.1), beat = time / JET.lasts * JET.puffs;
      last = time;
      uniforms.uTime.value = time;
      uniforms.uBeat.value.set(Math.floor(beat) % 4096, beat - Math.floor(beat));
      let n = 0;
      for (const e of sim.enemies) {
        if (!e.alive || e.role !== 'burner') continue;
        const { position, quaternion } = e.flight, { foot, reach, flame } = GROUND[e.plan.design], scale = e.plan.radius / reach;
        const yaw = turnHead(e, sim.enemies, time, dt), sin = Math.sin(yaw), cos = Math.cos(yaw), wide = flame.wide / 2 * scale, long = flame.long * scale;
        _d.set(-sin * Math.cos(flame.dips), -Math.sin(flame.dips), -cos * Math.cos(flame.dips)).applyQuaternion(quaternion);
        _q.setFromUnitVectors(FORWARD, _d);
        for (let k = 0; k < flame.mouths.length; k++) {
          const [x, y, far] = flame.mouths[k], z = far - flame.turnsAt;
          _p.set(x * cos + z * sin, y - foot, flame.turnsAt + z * cos - x * sin).multiplyScalar(scale).applyQuaternion(quaternion).add(position);
          const near = below(0, long), mid = below(0.5, long), end = below(1, long); // the curve through the three
          ground.setXYZ(n, near, 4 * mid - 3 * near - end, 2 * (near + end) - 4 * mid);
          head.setXY(n, e.id % 97 + k * 0.5, turned.get(e).rate);
          flames.setMatrixAt(n++, _m.compose(_p, _q, _s.set(wide, wide, long)));
        }
      }
      flames.count = n;
      flames.visible = n > 0;
      if (n > 0) flames.instanceMatrix.needsUpdate = ground.needsUpdate = head.needsUpdate = true;
    },
    dispose() {
      flames.dispose();
      geometry.dispose();
      material.dispose();
      uniforms.uGrain.value.dispose();
    },
  };
}
