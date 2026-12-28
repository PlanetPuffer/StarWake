// Cairn from space, in an attack fought over it (sim/basespace.js): its plateau far below with the wall, the town, the strip and the tower, its
// lights; a plume of smoke for each thing broken; the flash and the ring in the clouds where a cruiser's shot comes down; and the light a
// Vigil burns down at it. Six draws at most, all made ready ahead: nothing is built in the fight.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { CAIRN_WAY } from '../gen/homesystem.js';

const WIDE = 46, HIGH = 7;          // units: its plateau, seen from some 700 off, and how high that stands
const PLUMES = 12, PUFFS = 9;       // plumes at most, and puffs in each
const STRIKE = 2.4;                 // s a strike's ring goes out over
const MARKS = 3;                    // strikes seen at once
const PAINT = { land: 0x6f7a4a, cliff: 0x6d5a48, town: 0xd9cfbe, wall: 0xf3e9da, roof: 0xc98a5e, tower: 0xfff3e0, strip: 0x3b4046 };

/** `geometry` in one colour. */
function painted(geometry, hex) {
  const c = new THREE.Color(hex), n = geometry.attributes.position.count, colors = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) c.toArray(colors, 3 * i);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  return geometry.index ? geometry.toNonIndexed() : geometry;
}
const box = (x, z, w, h, d, hex, turn = 0, up = HIGH) => painted(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, up + h / 2, z), hex);

/** The town on its plateau, one mesh, up along +Y. */
function townGeometry(r) {
  const parts = [
    painted(new THREE.CylinderGeometry(WIDE, WIDE * 1.25, HIGH, 22, 1).translate(0, HIGH / 2, 0), PAINT.cliff), painted(new THREE.CylinderGeometry(WIDE * 0.98, WIDE * 0.98, 0.6, 22).translate(0, HIGH, 0), PAINT.land),
    painted(new THREE.CylinderGeometry(27, 27, 0.5, 26).translate(0, HIGH + 0.5, 0), PAINT.town), painted(new THREE.TorusGeometry(27.5, 1.1, 5, 34).rotateX(Math.PI / 2).translate(0, HIGH + 1, 0), PAINT.wall),
    box(34, 22, 46, 0.6, 5, PAINT.strip, -0.2), painted(new THREE.CylinderGeometry(0.9, 2.4, 17, 8).translate(0, HIGH + 8.5, 0), PAINT.tower), painted(new THREE.CylinderGeometry(3, 1.4, 2.2, 10).translate(0, HIGH + 15, 0), PAINT.tower),
  ];
  for (let i = 0; i < 64; i++) {
    const a = r.range(0, 2 * Math.PI), d = r.range(6, 25), h = r.range(1.2, 4.2) * (1.3 - d / 30);
    parts.push(box(Math.cos(a) * d, Math.sin(a) * d, r.range(1.6, 3.4), Math.max(0.8, h), r.range(1.6, 3.4), r.chance(0.35) ? PAINT.roof : PAINT.town, a));
  }
  return mergeGeometries(parts);
}

const smokeVertex = `
  attribute vec3 iAt; attribute vec3 iLook; // where its plume stands; its age's start (0 to 1), its seed, how strong it burns
  uniform float uTime; varying vec2 vUv; varying vec3 vLook;
  void main() {
    float age = fract(uTime * 0.11 + iLook.x), s = iLook.y * 6.28;
    vec3 p = iAt + vec3(age * age * 26.0 + sin(s + age * 5.0) * 2.0 * age, age * 40.0, cos(s) * 5.0 * age);
    vec4 at = modelViewMatrix * vec4(p, 1.0);
    at.xy += position.xy * mix(3.0, 15.0, sqrt(age)) * step(0.01, iLook.z);
    vUv = position.xy; vLook = vec3(age, iLook.y, iLook.z);
    gl_Position = projectionMatrix * at;
  }`;
const smokeFragment = `
  varying vec2 vUv; varying vec3 vLook;
  void main() {
    float d = length(vUv), soft = smoothstep(1.0, 0.15, d + 0.18 * sin(vUv.x * 7.0 + vLook.y * 40.0) * sin(vUv.y * 6.0));
    float hot = smoothstep(0.22, 0.0, vLook.x);
    vec3 c = mix(vec3(0.10, 0.09, 0.09), vec3(2.6, 0.9, 0.22), hot);
    gl_FragColor = vec4(c, soft * mix(0.62, 0.95, hot) * smoothstep(1.0, 0.45, vLook.x));
  }`;
const ringVertex = 'varying vec2 vUv; void main() { vUv = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const ringFragment = `
  uniform float uT; uniform vec3 uColor; varying vec2 vUv;
  void main() {
    float d = length(vUv), out_ = pow(uT, 0.55), ring = smoothstep(0.10, 0.0, abs(d - out_ * 0.92)) * (1.0 - uT);
    float core = exp(-d * d * mix(20.0, 90.0, uT)) * pow(1.0 - uT, 2.0) * 3.0;
    gl_FragColor = vec4(uColor * (ring * 1.3 + core), 1.0);
  }`;

/** Cairn below, under `root`, for `sim`'s fight over it; its blasts through `effects`. `handle(ev)` its events, `sync(dt, time)` each frame. */
export function createCairnBelow(sim, root, effects) {
  const fight = sim.baseFight, r = createRng(7).fork('cairn below'), up = new THREE.Vector3(...CAIRN_WAY).negate();
  const group = new THREE.Group();
  group.name = 'cairn below';
  group.position.copy(fight.town.flight.position).addScaledVector(up, -HIGH);
  group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
  root.add(group);
  const town = new THREE.Mesh(townGeometry(r), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x2a2118 }));
  // Its lights: windows, the wall's lamps, the strip's, the tower's top.
  const lamps = [], tints = [], lamp = (x, y, z, hex) => { lamps.push(x, y, z); tints.push(...new THREE.Color(hex).toArray()); };
  for (let i = 0; i < 90; i++) { const a = r.range(0, 2 * Math.PI), d = r.range(4, 25); lamp(Math.cos(a) * d, HIGH + r.range(1.5, 4), Math.sin(a) * d, r.chance(0.7) ? 0xffc27a : 0xbfe0ff); }
  for (let i = 0; i < 28; i++) lamp(Math.cos(i * 0.2244) * 27.5, HIGH + 2.6, Math.sin(i * 0.2244) * 27.5, 0xffe2b0);
  for (let i = 0; i < 12; i++) lamp(13 + i * 3.8, HIGH + 1, 17.6 + i * 0.77, 0x8fd0ff);
  for (let i = 0; i < 6; i++) lamp(0, HIGH + 16.5, 0, 0xfff0d0);
  const points = new THREE.BufferGeometry();
  points.setAttribute('position', new THREE.Float32BufferAttribute(lamps, 3));
  points.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  const lights = new THREE.Points(points, new THREE.PointsMaterial({ size: 2.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));

  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  const iAt = new THREE.InstancedBufferAttribute(new Float32Array(PLUMES * PUFFS * 3), 3), iLook = new THREE.InstancedBufferAttribute(new Float32Array(PLUMES * PUFFS * 3), 3);
  quad.setAttribute('iAt', iAt);
  quad.setAttribute('iLook', iLook);
  for (let p = 0; p < PLUMES; p++) {
    const a = r.range(0, 2 * Math.PI), d = r.range(5, 28);
    for (let k = 0; k < PUFFS; k++) {
      iAt.setXYZ(p * PUFFS + k, Math.cos(a) * d + r.range(-1, 1), HIGH + 1, Math.sin(a) * d + r.range(-1, 1));
      iLook.setXYZ(p * PUFFS + k, k / PUFFS + r.range(0, 0.06), r.next(), 1);
    }
  }
  quad.instanceCount = 0;
  const smoke = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: smokeVertex, fragmentShader: smokeFragment, transparent: true, depthWrite: false }));
  smoke.frustumCulled = false;

  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const rings = Array.from({ length: MARKS }, () => {
    const m = new THREE.Mesh(flat, new THREE.ShaderMaterial({ uniforms: { uT: { value: 1 }, uColor: { value: new THREE.Color() } }, vertexShader: ringVertex, fragmentShader: ringFragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.visible = false;
    m.position.y = HIGH + 14;
    return m;
  });
  group.add(town, lights, smoke, ...rings);

  // The Vigil's light: gathering in its lens, then down at Cairn.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0);
  const beam = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  beam.visible = glow.visible = false;
  beam.frustumCulled = false;
  root.add(beam, glow);
  const _way = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let next = 0;

  /** A blast on Cairn: its ring goes `wide` out over the clouds, in `hex`. */
  function strike(wide, hex) {
    const m = rings[next++ % MARKS];
    m.material.uniforms.uT.value = 0;
    m.material.uniforms.uColor.value.setHex(hex);
    m.scale.setScalar(wide);
    m.visible = true;
  }

  return {
    group,
    handle(ev) {
      if (ev.type === 'baseStruck') {
        strike(170, ev.design === 'vigil' ? 0xa8dcff : 0xffb070);
        effects.explosion(ev.pos, 9);
      } else if (ev.type === 'dropshipPast') strike(70, 0xffa050);
      else if (ev.type === 'towerDown') {
        strike(320, 0xffc890);
        effects.explosion(ev.pos, 14);
      }
    },
    sync(dt, time) {
      smoke.material.uniforms.uTime.value = time;
      quad.instanceCount = Math.min(PLUMES, fight.broken.length) * PUFFS;
      smoke.visible = quad.instanceCount > 0;
      for (const m of rings) if (m.visible && (m.material.uniforms.uT.value += dt / STRIKE) >= 1) m.visible = false;
      const c = fight.cruiser, v = c?.volley?.burns ? c.volley : null, shell = v?.shells[0];
      glow.visible = Boolean(v) && shell.state !== 'done';
      beam.visible = glow.visible && shell.state === 'away';
      if (!glow.visible) return;
      glow.position.copy(shell.from);
      glow.scale.setScalar(beam.visible ? 9 : 2 + 7 * Math.min(1, v.t / shell.at) + 0.8 * Math.sin(time * 30));
      if (!beam.visible) return;
      _way.copy(shell.to).sub(shell.from);
      beam.position.copy(shell.from);
      beam.scale.set(2.6 + 0.5 * Math.sin(time * 40), _way.length(), 2.6 + 0.5 * Math.sin(time * 40));
      beam.quaternion.setFromUnitVectors(UP, _way.normalize());
    },
    dispose() {
      root.remove(group, beam, glow);
      group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
      for (const m of [beam, glow]) { m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
