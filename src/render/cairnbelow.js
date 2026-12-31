// Cairn from space, in an attack fought over it (sim/basespace.js): the land and the city far below (cairnground.js), and what is done to them. A
// cruiser's shot that lands is a flash and a ring out through the cloud; a dropship that gets past burns down through the air to its own small
// blast; each breaks one thing, and from there a column of smoke stands for the rest of the fight, a fire at its foot, till at eight the place
// is plainly burning. And the light a Vigil gathers in the lens under its keel, and burns down. All of it is made ready ahead: nothing is
// built in the fight.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { CAIRN_WAY } from '../gen/homesystem.js';
import { BLOOM_PAINT } from '../gen/palettes.js';
import { CAIRN_UP, OVER } from '../sim/basespace.js';
import { TOP, createCairnGround } from './cairnground.js';

const PLUMES = 14, PUFFS = 16;      // columns at most, and puffs in each
const RISES = 0.075;                // of its way up a puff goes in a second
const STRIKE = 2.6, FLASH = 1.1;    // s a strike's ring goes out over, and its flash lasts
const MARKS = 4;                    // strikes, and dropships on their way down, seen at once
const DOWN = 3.2;                   // s a dropship that got past takes to the ground
const ABLAZE = 8;                   // things broken, for the whole place to burn

const smokeVertex = /* glsl */ `
attribute vec3 iAt; attribute vec3 iLook; attribute float iBorn; // where its column stands; where in its rise it starts (0 to 1), its seed, how large; when the column began
uniform float uTime; varying vec2 vUv; varying vec3 vLook;
void main() {
  float up = uTime * ${RISES} + iLook.x, age = fract(up), s = iLook.y * 6.28, there = step(age / ${RISES}, uTime - iBorn);
  vec3 p = iAt + vec3(age * age * 44.0 + sin(s + age * 5.0) * 2.5 * age, pow(max(age, 0.0), 0.8) * 78.0 * iLook.z, cos(s) * 6.0 * age);
  vec4 at = modelViewMatrix * vec4(p, 1.0);
  at.xy += position.xy * mix(3.0, 17.0, pow(max(age, 0.0), 0.6)) * iLook.z * there;
  vUv = position.xy; vLook = vec3(age, iLook.y, iLook.z);
  gl_Position = projectionMatrix * at;
}`;
const smokeFragment = /* glsl */ `
uniform float uDay; varying vec2 vUv; varying vec3 vLook;
void main() {
  float a = vLook.y * 40.0, d = length(vUv) + 0.16 * sin(vUv.x * 6.0 + a) * sin(vUv.y * 5.0 - a) + 0.07 * sin(vUv.x * 13.0 - a);
  float soft = smoothstep(1.0, 0.25, d), hot = smoothstep(0.13, 0.0, vLook.x);
  vec3 smoke = mix(vec3(0.045, 0.04, 0.04), vec3(0.15, 0.14, 0.14), smoothstep(0.1, 0.9, vLook.x)) * (0.3 + 0.7 * uDay) * (1.0 + 0.5 * vUv.y);
  gl_FragColor = vec4(mix(smoke, vec3(3.4, 1.05, 0.2), hot), soft * mix(0.82, 0.95, hot) * smoothstep(1.0, 0.55, vLook.x));
}`;
const ringVertex = 'varying vec2 vUv; void main() { vUv = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const ringFragment = /* glsl */ `
uniform float uT; uniform vec3 uColor; varying vec2 vUv;
void main() {
  float d = length(vUv), ring = smoothstep(0.10, 0.0, abs(d - pow(max(uT, 0.0), 0.55) * 0.92)) * (1.0 - uT);
  gl_FragColor = vec4(uColor * ring * 1.3, 1.0);
}`;
/** A light that always faces you, uWide units across from its middle; `burst`: how it is spread, of the point v (-1 to 1) and the time. */
const facing = (burst) => ({
  vertexShader: 'uniform float uWide; varying vec2 v; void main() { v = position.xy; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uWide; gl_Position = projectionMatrix * at; }',
  fragmentShader: `uniform vec3 uColor; uniform float uT; uniform float uTime; varying vec2 v;\nvoid main() { float d = length(v), a = atan(v.y, v.x), k = 0.0; ${burst} gl_FragColor = vec4(uColor * k * smoothstep(1.0, 0.7, d), 1.0); }`,
});
const FLARE = facing('k = (exp(-d * d * 26.0) * 5.0 + exp(-d * 5.0) * 0.9) * pow(max(1.0 - uT, 0.0), 1.6);'); // uT: how far it has gone out
const BLAZE = facing('k = exp(-d * d * 5.0) * uT * (0.85 + 0.15 * sin(uTime * 9.0) * sin(uTime * 5.3));'); // uT: how much of the place burns
const GATHERS = facing(/* glsl */ `// uT: how much of its light it has: rays that run in to the lens, and the lens itself
  float run = fract(d * 1.3 + uTime * 1.4 + 0.37 * floor(a * 3.8197)), ray = pow(max(abs(sin(a * 12.0)), 0.0), 10.0) * smoothstep(0.55, 1.0, run) * smoothstep(0.05, 0.3, d);
  k = ray * 0.9 * uT + exp(-d * d * mix(160.0, 26.0, uT)) * (0.8 + 3.0 * uT) + exp(-d * 6.0) * 0.45 * uT;`);

/** Cairn below, under `root`, for `sim`'s fight over it; its blasts through `effects`. `handle(ev)` its events, `sync(dt, time)` each frame. */
export function createCairnBelow(sim, root, effects) {
  const fight = sim.baseFight, r = createRng(7).fork('cairn below'), up = new THREE.Vector3(...CAIRN_WAY).negate(), middle = new THREE.Vector3(...OVER.middle);
  const sun = new THREE.Vector3(...sim.plan.star.pos).sub(middle).normalize(), day = THREE.MathUtils.smoothstep(up.dot(sun), -0.15, 0.6);
  const group = new THREE.Group(), UP = new THREE.Vector3(0, 1, 0), _way = new THREE.Vector3();
  const bloom = fight.by === 'bloom';
  group.name = 'cairn below';
  group.position.copy(fight.town.flight.position).addScaledVector(up, -CAIRN_UP);
  group.quaternion.setFromUnitVectors(UP, up);
  root.add(group);
  group.updateMatrixWorld(true);
  const ground = createCairnGround(group, { up, sun, radius: OVER.radius, r });

  const quad = new THREE.InstancedBufferGeometry(), face = new THREE.PlaneGeometry(2, 2), many = PLUMES * PUFFS;
  quad.setAttribute('position', face.attributes.position);
  quad.setIndex(face.index);
  const iAt = new THREE.InstancedBufferAttribute(new Float32Array(many * 3), 3), iLook = new THREE.InstancedBufferAttribute(new Float32Array(many * 3), 3), iBorn = new THREE.InstancedBufferAttribute(new Float32Array(many), 1);
  quad.setAttribute('iAt', iAt);
  quad.setAttribute('iLook', iLook);
  quad.setAttribute('iBorn', iBorn);
  const feet = Array.from({ length: PLUMES }, (_, p) => { // round the city by the golden angle, so that each stands apart from the last
    const a = 0.7 + p * 2.39996, d = 13 + 17 * ((p * 0.618) % 1);
    return new THREE.Vector3(Math.cos(a) * d, TOP + 2, Math.sin(a) * d);
  });
  feet.forEach((at, p) => {
    const large = r.range(0.85, 1.15);
    for (let k = 0; k < PUFFS; k++) {
      iAt.setXYZ(p * PUFFS + k, at.x + r.range(-1, 1), at.y, at.z + r.range(-1, 1));
      iLook.setXYZ(p * PUFFS + k, k / PUFFS + r.range(0, 0.04), r.next(), large);
    }
  });
  quad.instanceCount = 0;
  const time = { value: 0 };
  const smoke = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: { uTime: time, uDay: { value: day } }, vertexShader: smokeVertex, fragmentShader: smokeFragment, transparent: true, depthWrite: false }));
  smoke.frustumCulled = false;
  group.add(smoke);

  const light = (shaders, uniforms) => new THREE.ShaderMaterial({ ...shaders, uniforms: { uT: { value: 1 }, uTime: time, uColor: { value: new THREE.Color() }, ...uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flare = (shaders, wide, hex, parent) => {
    const m = new THREE.Mesh(face, light(shaders, { uWide: { value: wide } }));
    m.material.uniforms.uColor.value.setHex(hex);
    m.frustumCulled = false;
    m.visible = false;
    parent.add(m);
    return m;
  };
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const strikes = Array.from({ length: MARKS }, () => {
    const ring = new THREE.Mesh(flat, light({ vertexShader: ringVertex, fragmentShader: ringFragment }));
    ring.visible = false;
    group.add(ring);
    return { ring, flash: flare(FLARE, 1, 0, group), t: Infinity };
  });
  const blaze = flare(BLAZE, 74, 0xff7a28, group);
  blaze.position.y = TOP + 10;

  // A dropship on its way down, or a pod of the Bloom's in its own light: a head of fire, and its tail, drawn from the head back.
  const tail = new THREE.ConeGeometry(1, 1, 10, 1, true).translate(0, 0.5, 0), fades = new Float32Array(3 * tail.attributes.position.count);
  for (let i = 0; i < tail.attributes.position.count; i++) if (tail.attributes.position.getY(i) < 0.5) fades.set(bloom ? [0.62, 1.5, 0.16] : [1.6, 0.62, 0.2], 3 * i);
  tail.setAttribute('color', new THREE.BufferAttribute(fades, 3));
  const burning = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const falls = Array.from({ length: MARKS }, () => {
    const m = new THREE.Mesh(tail, burning), head = flare(FLARE, 11, bloom ? BLOOM_PAINT.fire : 0xffa860, group);
    m.visible = false;
    m.frustumCulled = false;
    head.material.uniforms.uT.value = 0.35;
    group.add(m);
    return { m, head, t: Infinity, from: new THREE.Vector3(), to: new THREE.Vector3() };
  });

  // The Vigil's light: gathering in its lens, then down at Cairn.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0);
  const beam = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const glow = flare(GATHERS, 58, 0x9fdcff, root);
  beam.visible = false;
  beam.frustumCulled = false;
  root.add(beam);
  let next = 0, fell = 0, plumes = 0;

  /** A blast at `at` on Cairn: its flash `bright` units across, its ring `wide` out over the cloud, in `hex`. */
  function strike(at, bright, wide, hex) {
    const s = strikes[next++ % MARKS];
    s.t = 0;
    s.ring.material.uniforms.uColor.value.setHex(hex);
    s.flash.material.uniforms.uColor.value.setHex(hex);
    s.flash.material.uniforms.uWide.value = bright;
    s.flash.position.copy(at).setY(at.y + 6);
    s.ring.position.set(at.x, TOP + 12, at.z);
    s.ring.scale.setScalar(wide);
  }
  /** How much has broken in the whole attack, on its ground too (baseboth.js). */
  const brokenIn = () => (fight.before ?? 0) + fight.broken.length;
  /** Where the column of what broke last stands. */
  const footOfLast = () => feet[Math.max(0, brokenIn() - 1) % PLUMES];

  return {
    group,
    /** The columns of smoke that stand. */
    get plumes() { return plumes; },
    handle(ev) {
      if (ev.type === 'baseStruck') {
        strike(footOfLast(), 105, 175, ev.design === 'vigil' ? 0xa8dcff : 0xffb070);
        effects.explosion(ev.pos, 9);
      } else if (ev.type === 'dropshipPast') {
        const f = falls[fell++ % MARKS];
        f.t = 0;
        group.worldToLocal(f.from.copy(ev.pos));
        f.to.copy(footOfLast());
      } else if (ev.type === 'towerDown') {
        strike(feet[0], 190, 330, 0xffc890);
        effects.explosion(ev.pos, 14);
      }
    },
    sync(dt, now) {
      time.value = now;
      ground.sync(now);
      let falling = 0;
      for (const f of falls) {
        const on = f.t < DOWN;
        f.m.visible = f.head.visible = on;
        if (!on) continue;
        f.t += dt;
        if (f.t >= DOWN) {
          strike(f.to, 46, 74, bloom ? BLOOM_PAINT.fire : 0xffa050);
          continue;
        }
        falling++;
        const s = f.t / DOWN;
        f.head.position.copy(f.from).lerp(f.to, s * (0.6 + 0.4 * s));
        f.m.position.copy(f.head.position);
        _way.copy(f.from).sub(f.to).normalize();
        f.m.quaternion.setFromUnitVectors(UP, _way);
        f.m.scale.set(2.2, Math.min(58, 6 + 90 * s), 2.2);
      }
      const stand = Math.min(PLUMES, brokenIn() - falling);
      for (; plumes < stand; plumes++) {
        for (let k = 0; k < PUFFS; k++) iBorn.setX(plumes * PUFFS + k, now);
        iBorn.needsUpdate = true;
      }
      quad.instanceCount = plumes * PUFFS;
      smoke.visible = blaze.visible = plumes > 0;
      blaze.material.uniforms.uT.value = 0.5 * Math.min(1, plumes / ABLAZE) ** 2;
      for (const s of strikes) {
        s.t += dt;
        s.ring.visible = s.t < STRIKE;
        s.flash.visible = s.t < FLASH;
        s.ring.material.uniforms.uT.value = s.t / STRIKE;
        s.flash.material.uniforms.uT.value = Math.min(1, s.t / FLASH);
      }
      const v = fight.cruiser?.volley?.burns ? fight.cruiser.volley : null, shell = v?.shells[0];
      glow.visible = Boolean(v) && shell.state !== 'done';
      beam.visible = glow.visible && shell.state === 'away';
      if (!glow.visible) return;
      glow.position.copy(shell.from);
      glow.material.uniforms.uT.value = beam.visible ? 1 : Math.min(1, v.t / shell.at);
      if (!beam.visible) return;
      _way.copy(shell.to).sub(shell.from);
      beam.position.copy(shell.from);
      beam.scale.set(2.6 + 0.5 * Math.sin(now * 40), _way.length(), 2.6 + 0.5 * Math.sin(now * 40));
      beam.quaternion.setFromUnitVectors(UP, _way.normalize());
    },
    dispose() {
      root.remove(group, beam, glow);
      for (const o of [group, beam, glow]) o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    },
  };
}
