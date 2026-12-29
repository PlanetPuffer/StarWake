// What of a prison barge's fight goes about by itself (docs/superpowers/specs/2026-12-29-prison-barge-design.md): the riot plate each ship of
// her line has before it, and those dropped (sim/bargeriot.js); her fire drums, in their rack, rolling and at rest, and the fires they
// burn with (sim/bargefuel.js). Three draw calls at the most, and none of one that has nothing to show. bargeview.js places them each frame.
import { Color, CustomBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { BARGE } from '../gen/warships/barge.js';
import { RACK, UNIT } from '../gen/warships/bargelayout.js';
import { PLATE_UNIT, fireDrum, riotPlate } from '../gen/warships/bargesmall.js';
import { createKit } from '../gen/shipkit/kit.js';
import { FIRE_DRUMS } from '../sim/bargefuel.js';
import { DROPS, PLATE, plateStands } from '../sim/bargeriot.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { shipMaterial } from './kitship.js';

const PLATES = 24, DRUMS = 2 * RACK.holds; // the most of each: a line's plates standing and dropped; a rackful and those out
const ROUND = 1.42 * UNIT; // half as thick as a drum is
const paints = Object.fromEntries(Object.entries({ flesh: 0, bar: 0, heat: 0, skin: 0, fibre: 0, ...BARGE.look.paints }).map(([slot, hex]) => [slot, new Color(hex)]));

/** The fires: each a round of flame turned to your eye, white at its heart, torn and dark at its rim, rising in tongues; thin where you are in it. Laid over the picture as much as added to it. */
const VERTEX = /* glsl */ `
attribute vec4 aAt; attribute vec2 aLook; // where, how wide; its seed, how strong
varying vec2 vP; varying vec2 vLook;
void main() {
  vec3 at = (modelViewMatrix * vec4(aAt.xyz, 1.0)).xyz;
  vP = position.xy * 2.0; vLook = vec2(aLook.x, aLook.y * smoothstep(0.15, 1.1, length(at) / max(aAt.w, 1.0)) );
  gl_Position = projectionMatrix * vec4(at + vec3(vP * aAt.w * 1.35 + vec2(0.0, 0.22 * aAt.w), 0.0), 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform float uTime; varying vec2 vP; varying vec2 vLook;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float lump(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float s = vLook.x * 17.0, r = length(vP);
  if (r > 1.0) discard;
  vec2 q = vP * 2.4 + vec2(s, s * 1.7 - uTime * 1.5);
  float w = lump(q + 1.6 * lump(q * 0.8 + uTime * 0.5)), n = 0.62 * w + 0.38 * lump(q * 2.6 - vec2(0.0, uTime * 1.9));
  float body = 1.0 - r + (n - 0.5) * 1.05 - 0.12 * vP.y, flame = smoothstep(0.12, 0.62, body), heart = smoothstep(0.5, 1.0, body);
  vec3 tone = mix(vec3(0.3, 0.04, 0.006), vec3(0.95, 0.3, 0.04), flame); tone = mix(tone, vec3(1.25, 0.72, 0.24), heart);
  float cover = smoothstep(0.02, 0.3, body) * vLook.y;
  gl_FragColor = vec4(tone * cover * (0.35 + 0.85 * flame), cover * 0.85);
}`;

const _m = new Matrix4(), _q = new Quaternion(), _turn = new Quaternion(), _s = new Vector3(), _a = new Vector3(), _ahead = new Vector3(), ACROSS = new Vector3(1, 0, 0), ONTO = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);

export function createBargeWave(group) {
  /** `draw` of the kit as one mesh of up to `most`. */
  const many = (draw, most, name) => {
    const k = createKit();
    draw(k);
    const mesh = new InstancedMesh(k.finish(), shipMaterial(paints, { moves: createMoves(k.parts), fill: 0.4 }), most);
    Object.assign(mesh, { name, frustumCulled: false, visible: false, count: 0 });
    group.add(mesh);
    return mesh;
  };
  const plates = many(riotPlate, PLATES, 'barge plates'), drums = many(fireDrum, DRUMS, 'barge drums');
  const quad = new PlaneGeometry(1, 1), at = new InstancedBufferAttribute(new Float32Array(4 * DRUMS), 4), look = new InstancedBufferAttribute(new Float32Array(2 * DRUMS), 2);
  quad.setAttribute('aAt', at).setAttribute('aLook', look);
  const uTime = { value: 0 }, fires = new InstancedMesh(quad, new ShaderMaterial({ uniforms: { uTime }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor }), DRUMS);
  Object.assign(fires, { name: 'barge fires', frustumCulled: false, visible: false, count: 0 });
  group.add(fires);
  const all = [plates, drums, fires];
  let np = 0, nd = 0, nf = 0;
  const putPlate = (pos, q, size) => { if (np < PLATES) plates.setMatrixAt(np++, _m.compose(pos, q, _s.setScalar(PLATE_UNIT * size))); };
  /** A drum on its side, `rolled` radians round, in `q`'s frame. */
  const putDrum = (pos, q, rolled) => { if (nd < DRUMS) drums.setMatrixAt(nd++, _m.compose(pos, _turn.copy(q).multiply(_q.setFromAxisAngle(ACROSS, rolled)).multiply(ONTO), _s.setScalar(UNIT))); };
  const putFire = (pos, wide, seed, strong) => { if (nf < DRUMS) { at.setXYZW(nf, pos.x, pos.y, pos.z, wide); look.setXY(nf++, seed, strong); } };
  return {
    /** All of `barge`'s: she stands (`here`) or is gone, what she leaves fading, `left` of it (1 to 0), `after` seconds since. `poseOf` as in bargeview.js; soft light into `light`. */
    sync(barge, here, left, after, time, poseOf, light) {
      np = nd = nf = 0;
      if (barge) {
        const { line, fuel } = barge.ai;
        for (const s of line.ships) {
          if (!s.alive || !plateStands(s)) continue;
          const { position, quaternion } = poseOf(s);
          _ahead.set(0, 0, -1).applyQuaternion(quaternion);
          putPlate(_a.copy(position).addScaledVector(_ahead, PLATE.ahead), quaternion, 1);
          if (s.riot.rang > 0) rings(_a, quaternion, s.riot.rang, light);
        }
        for (const d of line.dropped) if (d.t + after < DROPS) putPlate(_a.copy(d.pos).addScaledVector(d.vel, after), _turn.copy(d.turn).multiply(_q.setFromAxisAngle(_ahead.set(Math.sin(d.salt), 0.4, Math.cos(d.salt)).normalize(), (d.t + after) * (d.broke ? 5 : 2.2))), Math.min(1, 3 * (1 - (d.t + after) / DROPS)));
        if (here) {
          const { position, quaternion } = poseOf(barge), { x, y, first, apart, house: [, door] } = RACK;
          for (let i = 0; i < fuel.left; i++) { // each rolls up as one goes, and the next in rolls out of the house
            const z = first - (i + fuel.shift) * apart;
            putDrum(_a.set(x, y, z).multiplyScalar(UNIT).applyQuaternion(quaternion).add(position), quaternion, (z * UNIT) / ROUND);
          }
          if (fuel.left < RACK.holds && fuel.fills > 0) {
            const z = door - 1.6 + (first - fuel.left * apart - door + 1.6) * fuel.fills;
            putDrum(_a.set(x, y, z).multiplyScalar(UNIT).applyQuaternion(quaternion).add(position), quaternion, (z * UNIT) / ROUND);
          }
        }
        if (left > 0) fuel.out.forEach((d) => {
          const slow = Math.min(1, d.t / FIRE_DRUMS.rolls), gone = d.from.distanceTo(d.to) * (1 - (1 - slow) ** 2);
          _turn.setFromUnitVectors(ACROSS, _ahead.copy(d.to).sub(d.from).cross(light.up).normalize());
          if (left > 0.4) putDrum(d.pos, _q.copy(_turn), gone / ROUND / 2);
          putFire(d.pos, Math.max(13, d.wide) * (0.5 + 0.5 * left), d.serial % 7 + d.from.x % 1, left);
        });
      }
      uTime.value = time % 1000;
      for (const [mesh, n] of [[plates, np], [drums, nd], [fires, nf]]) {
        mesh.count = n;
        mesh.visible = n > 0;
        if (n > 0 && mesh !== fires) mesh.instanceMatrix.needsUpdate = true;
      }
      if (nf > 0) at.needsUpdate = look.needsUpdate = true;
    },
    dispose() {
      for (const mesh of all) { group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); mesh.dispose(); }
    },
  };
}

const _side = new Vector3(), _foot = new Vector3(), _head = new Vector3(), HIT = new Color(1.6, 0.9, 0.4), RING = { wide: 6, near: 10, tail: 5 };
/** The light off a plate that has just been struck. */
function rings(at, q, strong, light) {
  _side.set(0, 1, 0).applyQuaternion(q);
  light.add(_foot.copy(at).addScaledVector(_side, -PLATE.tall), _head.copy(at).addScaledVector(_side, PLATE.tall), HIT, 0.5 * strong * strong, RING);
}
