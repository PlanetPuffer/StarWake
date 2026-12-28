// Communion's many and its light (sim/starwakecommunion.js): some hundred and thirty of the Starwake, all drifting one slow way to the
// great eye, none leaving a wake, so that the one that does is the real one. They are only seen: a shot goes through them,
// and one left behind comes in again far off on the other side. A strip torn out of the sky takes those before it along.
// And the light: from every eye still there a beam through your ship and out on the other side, a star with you at its heart. Of beams that
// cross the brightest alone is drawn, never their sum, so thousands meet and it does not go white. One draw each, and only while there is something of it.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { starwakeFoePalette } from '../gen/palettes.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { COMMUNION, HEART } from '../sim/starwakecommunion.js';
import { get, kitScale, specOf, use } from './kitbuild.js';
import { hurtOf } from './damagelook.js';
import { hurtHull, paintsOf, shipMaterial, woundsOf } from './kitship.js';
import { eyesNow } from './starwakesky.js';

/** `count` of them within `far` of you, none nearer than `near`; they come over so long before the real one does, and are small for the last stretch (`edge`) of the way off. */
const MANY = Object.freeze({ count: 130, far: 390, near: 80, edge: 90, comes: 2.2 }), SEEN = Math.cos(1.05), CLOSE = 60; // …of which only those before you are drawn, or so close by the eye
const BEAMS = 1000, EYE = 1235, PAST = 760, CUTS = 40; // …how far off the eyes are, how far a beam goes on behind you, and its pieces, close together near you

const beamsMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  vertexShader: /* glsl */ `
attribute vec4 aFrom; // the eye's way, and its size
attribute vec2 aHow;  // how bright, whether it is the great one's
uniform vec3 uYou, uEye;
uniform vec4 uStrip[2];
uniform vec2 uOpen;
uniform float uBeam, uFew;
varying vec3 vAt;
varying float vK;
void main() { // along it: -1 at the eye, 0 at you, 1 far out behind you
  float u = position.y, s = sign(u) * u * u * u * u;
  vec3 a = uEye + aFrom.xyz * ${EYE.toFixed(1)} - uYou, way = normalize(a), w = uYou + (u < 0.0 ? a * -s : -way * s * ${PAST.toFixed(1)});
  vec3 p = (viewMatrix * vec4(w, 1.0)).xyz, across = cross((viewMatrix * vec4(way, 0.0)).xyz, p);
  across /= max(length(across), 1e-4);
  float far = length(w - uYou), wide = 0.05 + aFrom.w * mix(1.6, 13.0, smoothstep(0.0, 800.0, far)) + aFrom.w * 13.0 * smoothstep(0.0, 1.0, abs(s)), least = length(p) * 0.0014;
  float gone = max(uOpen.x * step(abs(dot(aFrom.xyz, uStrip[0].xyz) - uStrip[0].w), 0.19), uOpen.y * step(abs(dot(aFrom.xyz, uStrip[1].xyz) - uStrip[1].w), 0.19));
  vAt = vec3(position.x, far, u);
  wide *= mix(1.0, 0.42, uFew);
  vK = aHow.x * mix(1.0, 0.25 + 0.6 * step(0.93, fract(aFrom.w * 5171.0)), uFew) * smoothstep(0.0, 1.0, uBeam * 1.35 - 0.35 * fract(aFrom.w * 900.0)) * min(1.0, wide / least) * (1.0 - gone);
  gl_Position = vK <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * vec4(p + across * position.x * clamp(wide, least, length(p) * 0.009), 1.0);
}`,
  fragmentShader: /* glsl */ `
varying vec3 vAt;
varying float vK;
void main() {
  float x = vAt.x, core = exp(-x * x * 5.0) * (1.0 - x * x), near = exp(-vAt.y / 150.0), eye = vAt.z < 0.0 ? smoothstep(450.0, 1220.0, vAt.y) : 0.0;
  float light = (0.16 + 0.84 * near) * (vAt.z > 0.0 ? smoothstep(${PAST.toFixed(1)}, 250.0, vAt.y) * 0.85 : 1.0) + 0.25 * eye;
  vec3 c = mix(mix(vec3(1.0, 0.64, 0.27), vec3(1.0, 0.86, 0.60), near), vec3(0.34, 0.60, 0.13), eye);
  gl_FragColor = vec4(c * core * light * vK * 0.95, 0.0);
}` });

/** Drawn in `group` for the duel in `sim`, `sky` its sky (starwakesky.js): `update(dt, you, camera)` each frame, `you` where your ship is drawn; `dispose()`. */
export function createStarwakeMany(sim, group, sky) {
  const c = sim.starwake.road.communion, { foe } = sim.starwake, { plan } = foe, palette = starwakeFoePalette(), built = get(specOf(plan), false), scale = kitScale(plan), rng = createRng(52).fork('the many');
  use(built);
  const ships = new THREE.InstancedMesh(built.geometry, shipMaterial(paintsOf(palette), { fill: palette.fill, rim: palette.rim, moves: createMoves(built.parts), wounds: woundsOf(built.geometry, createRng(plan.look ?? 0)) }), MANY.count);
  const heart = new THREE.Vector3().fromArray(HEART), side = new THREE.Vector3(-heart.z, 0, heart.x).normalize(), rises = new THREE.Vector3().crossVectors(side, heart);
  const list = Array.from({ length: MANY.count }, () => ({ at: new THREE.Vector3(), turn: new THREE.Quaternion(), pace: rng.range(0.5, 1.3), when: rng.next(), sways: rng.range(0, 7), gone: 0, size: 0 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), d = new THREE.Vector3(), one = new THREE.Vector3(), basis = new THREE.Matrix4(), up = new THREE.Vector3(), ahead = new THREE.Vector3();
  let stood = false;
  /** All about you, none before another or near it, each turned to the great eye, a little off it, and leaning as it likes. */
  function stand(you) {
    list.forEach((s, i) => {
      for (let tries = 0; tries < 60; tries++) {
        const z = rng.range(-1, 1), a = rng.range(0, 2 * Math.PI), r = Math.sqrt(1 - z * z);
        d.set(Math.cos(a) * r, z * 0.75, Math.sin(a) * r).normalize();
        s.at.copy(d).multiplyScalar(MANY.far * Math.max(0.36, rng.next() ** 0.42)).add(you);
        if (list.every((o, k) => k >= i || o.at.distanceTo(s.at) > 55)) break;
      }
      d.copy(heart).addScaledVector(side, rng.range(-0.3, 0.3)).addScaledVector(rises, rng.range(-0.18, 0.18)).negate().normalize();
      up.copy(rises).applyAxisAngle(d, rng.range(-0.5, 0.5));
      one.crossVectors(up, d).normalize();
      s.turn.setFromRotationMatrix(basis.makeBasis(one, up.crossVectors(d, one), d));
      s.gone = s.size = 0;
    });
  }
  const list_ = eyesNow().slice(0, BEAMS), strip = new THREE.InstancedBufferGeometry(), at = [], index = [], bright = createRng(65);
  for (let k = 0; k <= CUTS; k++) at.push(-1, (2 * k) / CUTS - 1, 0, 1, (2 * k) / CUTS - 1, 0);
  for (let k = 0; k < CUTS; k++) index.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 2, 2 * k + 1, 2 * k + 3);
  strip.setIndex(index);
  strip.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  strip.setAttribute('aFrom', new THREE.InstancedBufferAttribute(new Float32Array(list_.flatMap((e, i) => [...e.d.toArray(), i === 0 ? 0.05 : e.r])), 4));
  strip.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(list_.flatMap((e, i) => [i === 0 ? 1 : i < 90 ? 0.55 + 0.45 * e.own : 0.05 + 0.5 * bright.next() ** 5, i === 0 ? 1 : 0])), 2)); // few of them strong, and most of them threads
  strip.instanceCount = list_.length;
  const uniforms = { uYou: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uBeam: { value: 0 }, uFew: { value: 0 }, uStrip: sky.strips.uStrip, uOpen: sky.strips.uOpen };
  const beams = new THREE.Mesh(strip, beamsMaterial(uniforms));
  ships.frustumCulled = beams.frustumCulled = ships.visible = beams.visible = false;
  beams.renderOrder = 2;
  group.add(ships, beams);
  return {
    ships, beams,
    update(dt, you, camera) {
      beams.visible = sky.look.beam > 0;
      uniforms.uBeam.value = sky.look.beam;
      uniforms.uFew.value = sky.look.few;
      uniforms.uYou.value.copy(you);
      uniforms.uEye.value.copy(camera.position);
      const since = c.mode === 'turn' ? c.t - COMMUNION.turn + MANY.comes : c.mode === 'many' ? c.t + MANY.comes : c.mode === 'light' ? Infinity : -1;
      ships.visible = since > 0 && !(c.mode === 'light' && c.t > 1.6);
      if (!ships.visible) { stood = false; return; }
      if (!stood) stand(you);
      hurtHull(ships.material.userData.u, hurtOf(foe.dmg.hull / foe.dmg.hullMax)); // as torn as the real one: that tells nobody which it is
      stood = true;
      camera.getWorldDirection(ahead);
      let drawn = 0;
      for (const s of list) {
        s.at.addScaledVector(heart, COMMUNION.drift * s.pace * dt);
        d.copy(s.at).sub(you);
        const off = d.length();
        if (off > MANY.far) s.at.copy(you).addScaledVector(d, -0.985 * (MANY.far / off)); // left behind, it comes in again on the other side
        else if (off < MANY.near) s.at.addScaledVector(d, ((MANY.near - off) / Math.max(off, 1)) * Math.min(1, 3 * dt));
        d.copy(s.at).sub(camera.position);
        const from = d.length();
        d.normalize();
        if (c.mode === 'light' ? c.t > 0.1 + 0.9 * s.when : c.torn(d) && c.v - c.lastHit > 0.3) s.gone = Math.min(1, s.gone + dt / 0.6);
        const comes = THREE.MathUtils.smoothstep(since, 1.4 * s.when, 1.4 * s.when + 0.8), far = 1 - THREE.MathUtils.smoothstep(Math.min(off, MANY.far), MANY.far - MANY.edge, MANY.far);
        s.size = comes * far * (1 - s.gone);
        if (s.size < 1e-3 || (d.dot(ahead) < SEEN && from > CLOSE)) continue;
        q.setFromAxisAngle(heart, 0.07 * Math.sin(c.v * 0.9 + s.sways)).multiply(s.turn);
        ships.setMatrixAt(drawn++, m.compose(s.at, q, one.setScalar(scale * s.size)));
      }
      ships.count = drawn;
      ships.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      group.remove(ships, beams);
      ships.material.dispose();
      ships.dispose();
      strip.dispose();
      beams.material.dispose();
      use(built, -1);
    },
  };
}
