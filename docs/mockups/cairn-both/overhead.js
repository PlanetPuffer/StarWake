// A rough of what an attack in space and on the ground at once shows from the ground (the home planet's design, §14): their cruiser standing over
// Cairn, the marker it lets down over what it aims at, and its shot coming down through the clouds. For pictures and a film alone: nothing of the
// game reads it. The cruiser is the game's own model.
import * as THREE from 'three';
import { UNIT } from '../../../src/gen/cruiserplan.js';
import { createCruiser } from '../../../src/render/cruiser.js';

/** How the cruiser stands in the sky: `far` units from the tower, `high` radians over level, drawn `times` its size, so that it is known by its shape. */
export const STANDS = Object.freeze({ far: 2250, high: 0.52, times: 4.4 });
const LOOKS = {
  bombard: { light: 0xffa040, hot: 0xff6a18, muzzle: [0, 3.5, -183], flies: 1.7, day: 0x9db4c6 },
  vigil: { light: 0x9fdcff, hot: 0x58b8ff, muzzle: [0, -44, -46], flies: 0.25, burns: 1.7, day: 0xb4c6d4 },
};
export const REACH = 30; // units: what its shot breaks about its mark
const glsl = (body) => `varying vec2 vUv; varying vec3 vAt; uniform float uT; uniform float uTime; uniform vec3 uColor;\n${body}`;
const vertex = 'varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const facing = 'uniform float uWide; varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = position; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uWide; gl_Position = projectionMatrix * at; }';

/** Their marker: a small machine that hangs over what it lights, its lamp down. Hegemony's a dark six-sided drum in a claw of plates, the Compact's a pale lens in a broken ring. */
function markerShape(design, look) {
  const g = new THREE.Group(), std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.35, fog: false, ...o });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(look.light).multiplyScalar(2.2), fog: false });
  const add = (geo, mat, at = [0, 0, 0], turn = [0, 0, 0]) => { const m = new THREE.Mesh(geo, mat); m.position.set(...at); m.rotation.set(...turn); g.add(m); return m; };
  const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
  const plate = (pts, thick) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: thick, bevelEnabled: true, bevelSize: 0.18, bevelThickness: 0.18, bevelSegments: 1 }).translate(0, 0, -thick / 2);
  if (design === 'bombard') {
    const dark = std(0x4a5058), steel = std(0x7d848c), bronze = std(0x9a7040);
    add(lathe([[0, 7], [2.2, 6.8], [3.1, 5.4], [3.1, 4.6], [4.4, 3.8], [4.4, -0.6], [3.6, -1.6], [3.6, -2.6], [2.6, -3.4], [0, -3.4]], 6), dark);
    add(lathe([[4.5, 2.4], [4.9, 2.2], [4.9, 1.2], [4.5, 1]], 6), glow);
    add(lathe([[2.7, -3.2], [3.4, -4.6], [2.9, -5.4], [2.2, -4.4]], 12), steel);
    add(new THREE.SphereGeometry(2.1, 12, 8), glow, [0, -4.2, 0]);
    for (let i = 0; i < 3; i++) {
      const arm = new THREE.Group();
      arm.rotation.y = (i / 3) * Math.PI * 2;
      const a = new THREE.Mesh(plate([[3.8, 3.4], [8.2, 5.8], [9.6, 4.6], [8.8, 0.4], [6.8, -5.6], [6, -6.2], [6.4, 0.6], [4, 0.2]], 1.5), bronze);
      const b = new THREE.Mesh(plate([[7.4, 4.8], [9.2, 5], [8.9, 3.4], [7.6, 2.6]], 2.3), steel);
      arm.add(a, b);
      g.add(arm);
    }
  } else {
    const pale = std(0xd9d3c2, { metalness: 0.1 }), blue = std(0x2b68b0), dark = std(0x343a44);
    add(lathe([[0, 5.4], [1.4, 5], [2.4, 3.4], [2.9, 1], [2.7, -1.2], [1.9, -2.4], [0, -2.4]], 18), pale);
    add(lathe([[1.8, -2.2], [2.9, -3], [2.5, -4], [1.7, -3.4]], 18), dark);
    add(new THREE.SphereGeometry(1.9, 14, 10), glow, [0, -3, 0]);
    for (let i = 0; i < 3; i++) {
      const at = (i / 3) * Math.PI * 2;
      add(new THREE.TorusGeometry(7.4, 0.95, 6, 14, 1.55), pale, [0, 1.2, 0], [Math.PI / 2, 0, at]);
      add(new THREE.TorusGeometry(8.3, 0.3, 5, 14, 1.3), glow, [0, 1.2, 0], [Math.PI / 2, 0, at + 0.12]);
      const arm = new THREE.Group();
      arm.rotation.y = -at - 0.78;
      arm.add(new THREE.Mesh(plate([[2.4, 2.2], [6.8, 1.8], [6.8, 0.6], [2.6, 0]], 0.9), blue));
      g.add(arm);
    }
  }
  return g;
}

/** All of it in `scene`: `design` the cruiser, `round` the way it stands from the tower (radians), `level` the ground's height there, `night`. */
export function createOverhead(scene, design, { round = 0.6, level = 200, night = false } = {}) {
  const look = LOOKS[design], group = new THREE.Group(), UP = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3();
  scene.add(group);
  // Far off, a hull takes the sky's colour; by night its own lamps carry it.
  const haze = new THREE.Color(night ? 0x2a3850 : look.day), own = design === 'vigil' ? { body: 0xe4decd, accent: 0x2b68b0, patch: 0xaaa595, dark: 0x343a44, metal: 0x8b929b } : { body: 0x646b74, accent: 0x9a7040, patch: 0x4b5058, dark: 0x26292e, metal: 0x80868d };
  const paints = Object.fromEntries(Object.entries(own).map(([k, hex]) => [k, new THREE.Color(hex).lerp(haze, night ? 0.18 : 0.3).getHex()]));
  const c = createCruiser(design === 'vigil' ? 'lensed' : design, { paints }), { object } = c;
  object.scale.setScalar(UNIT * STANDS.times);
  object.position.set(Math.sin(round) * Math.cos(STANDS.high) * STANDS.far, level + Math.sin(STANDS.high) * STANDS.far, Math.cos(round) * Math.cos(STANDS.high) * STANDS.far);
  c.u.uFill.value += design === 'vigil' ? 0.22 : 0.16;
  if (night) { c.u.uWindow.value = 2; c.u.uLamp.value = 2.6; c.u.uFire.value = 2; c.u.uFill.value *= 1.4; }
  object.traverse((m) => { if (m.isMesh) { m.material.fog = false; m.renderOrder = -0.5; m.frustumCulled = false; } });
  group.add(object);
  const light = (fragment, o = {}) => new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(look.light) }, uWide: { value: 1 } }, vertexShader: vertex, fragmentShader: glsl(fragment), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o });
  const mesh = (geo, mat, order = 1) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.visible = false; m.renderOrder = order; group.add(m); return m; };
  const quad = new THREE.PlaneGeometry(2, 2);

  // Its gun gathering: rays that run in, and a heart that grows; and the lit ring its shot opens in the cloud.
  const gathers = mesh(quad, light('void main() { vec2 v = vUv * 2.0 - 1.0; float d = length(v), a = atan(v.y, v.x), run = fract(d * 1.3 + uTime * 1.4 + 0.37 * floor(a * 3.8197)); float ray = pow(abs(sin(a * 12.0)), 10.0) * smoothstep(0.55, 1.0, run) * smoothstep(0.05, 0.3, d); float k = ray * 0.8 * uT + exp(-d * d * mix(150.0, 18.0, uT)) * (0.6 + 3.4 * uT) + exp(-d * 6.0) * 0.6 * uT; gl_FragColor = vec4(uColor * k * smoothstep(1.0, 0.7, d), 1.0); }', { vertexShader: facing }));
  gathers.material.uniforms.uWide.value = design === 'vigil' ? 300 : 210;
  const hole = mesh(quad, light('void main() { vec2 v = vUv * 2.0 - 1.0; float d = length(v), a = atan(v.y, v.x); float r = 0.25 + 0.65 * pow(uT, 0.5) + 0.03 * sin(a * 7.0) + 0.02 * sin(a * 13.0 + 2.0); float k = smoothstep(0.22, 0.0, abs(d - r)) * (1.0 - uT) + exp(-d * d * 14.0) * pow(1.0 - uT, 2.0) * 1.6; gl_FragColor = vec4(uColor * k, 1.0); }', { vertexShader: facing }));
  hole.material.uniforms.uWide.value = 330;

  // The marker, the light it throws, and the ring on the ground that closes in as the shot comes near.
  const marker = markerShape(design, look), cone = mesh(new THREE.CylinderGeometry(0.06, 1, 1, 40, 1, true).translate(0, -0.5, 0), light('void main() { float lines = 0.55 + 0.45 * sin(vUv.y * 60.0 + uTime * 9.0), edge = 0.35 + 0.65 * pow(abs(sin(vUv.x * 6.283 * 3.0 + uTime * 0.7)), 6.0); gl_FragColor = vec4(uColor * lines * edge * (0.22 + 0.42 * uT) * (0.35 + 0.65 * vUv.y), 1.0); }'));
  marker.visible = false;
  group.add(marker);
  const ring = mesh(quad.clone().rotateX(-Math.PI / 2), light('void main() { vec2 v = (vUv * 2.0 - 1.0) * 2.0; float d = length(v), a = atan(v.y, v.x); float still = smoothstep(0.05, 0.02, abs(d - 0.98)); float tick = step(0.86, fract((a / 6.2832) * 12.0 + 0.07)) * step(0.80, d) * step(d, 0.98); float near = mix(1.9, 0.98, uT), closes = smoothstep(0.05, 0.015, abs(d - near)) * step(0.25, fract((a / 6.2832) * 4.0 - uTime * 0.12)); float fill = step(d, 0.98) * (0.10 + 0.16 * uT * (0.5 + 0.5 * sin(uTime * (6.0 + 14.0 * uT)))); gl_FragColor = vec4(uColor * (still * 0.8 + tick * 0.7 + closes * 1.0 + fill * 0.6), 1.0); }', { depthTest: false }), 2);

  // The shot: the Bombard's shell with its tail of fire, or the Vigil's light; and what comes of it.
  const tail = mesh(new THREE.CylinderGeometry(1, 0.05, 1, 16, 1, true).translate(0, 0.5, 0).rotateX(Math.PI), light('void main() { float k = pow(1.0 - vUv.y, 1.0); float lick = 0.7 + 0.3 * sin(vUv.y * 40.0 - uTime * 50.0); gl_FragColor = vec4(mix(uColor, vec3(1.0, 0.9, 0.7), 0.3) * vUv.y * vUv.y * lick * 1.1, 1.0); }'));
  const head = mesh(quad, light('void main() { float d = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(uColor * (exp(-d * d * 30.0) * 6.0 + exp(-d * 5.0) * 1.1) * smoothstep(1.0, 0.7, d), 1.0); }', { vertexShader: facing }));
  head.material.uniforms.uWide.value = 62;
  const beam = mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0), light('void main() { float s = 0.8 + 0.2 * sin(vUv.y * 900.0 + uTime * 60.0); gl_FragColor = vec4(mix(uColor, vec3(1.0), 0.4) * 1.2 * s * uT, 1.0); }'));
  const halo = mesh(new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0), light('void main() { gl_FragColor = vec4(uColor * 0.16 * uT, 1.0); }'));
  const flash = mesh(quad, light('void main() { float d = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(uColor * (exp(-d * d * 60.0) * 3.2 + exp(-d * 6.0) * 0.55) * pow(1.0 - uT, 1.5) * smoothstep(1.0, 0.7, d), 1.0); }', { vertexShader: facing }), 3);
  const shock = mesh(quad.clone().rotateX(-Math.PI / 2), light('void main() { float d = length(vUv * 2.0 - 1.0); float r = pow(uT, 0.55) * 0.92; float k = smoothstep(0.09, 0.0, abs(d - r)) * (1.0 - uT) + step(d, r) * 0.03 * (1.0 - uT); gl_FragColor = vec4(uColor * k * 0.7, 1.0); }', { depthTest: false }), 2);
  shock.scale.setScalar(260);
  // Earth and stone thrown up, and smoke that stays.
  const DIRT = 60, dirt = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xa08a72, roughness: 0.9, fog: false }), DIRT), flung = Array.from({ length: DIRT }, (_, i) => { const a = i * 2.39996, s = 0.35 + ((i * 0.618) % 1) * 0.9; return { v: new THREE.Vector3(Math.cos(a) * 22 * s, 18 + 34 * ((i * 0.377) % 1), Math.sin(a) * 22 * s), size: 0.4 + 1.7 * ((i * 0.733) % 1) ** 2 }; });
  dirt.frustumCulled = false; dirt.visible = false;
  group.add(dirt);
  const puffs = Array.from({ length: 16 }, (_, i) => { const m = mesh(quad, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uWide: { value: 1 }, uColor: { value: new THREE.Color(night ? 0x14161c : 0x4a4440) } }, vertexShader: facing, transparent: true, depthWrite: false, fragmentShader: glsl(`void main() { vec2 v = vUv * 2.0 - 1.0; float d = length(v) + 0.16 * sin(v.x * 6.0 + ${i}.0) * sin(v.y * 5.0 - ${i}.0) + 0.07 * sin(v.x * 13.0); float hot = smoothstep(0.16, 0.0, uT); gl_FragColor = vec4(mix(uColor * (1.0 + 0.5 * v.y), vec3(2.6, 0.9, 0.2), hot), smoothstep(1.0, 0.25, d) * 0.8 * smoothstep(1.0, 0.5, uT)); }`) }), 1); return { m, i }; });
  const from = new THREE.Vector3(), to = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3();
  let time = 0;
  const lay = (m, a, b, wide) => { way.copy(b).sub(a); m.position.copy(a); m.scale.set(wide, way.length(), wide); m.quaternion.setFromUnitVectors(UP, way.normalize()); };

  return {
    group, cruiser: c, marker, get muzzle() { return from; },
    /** How long its shot takes to the ground, s. */
    flies: look.flies,
    /**
     * It at `t` s from its landing on `at` ([x, y, z]; under 0 before it): the light gathers from -12, the marker is over its mark from then till the shot. `hangs`: how high the marker is.
     * `spoiled` (s since the marker was shot down, or null): its light goes out and nothing falls.
     */
    show(t, at, { hangs = 95, spoiled = null } = {}) {
      time += 1 / 60;
      to.set(...at);
      const lies = way.copy(to).sub(object.position).normalize(), lean = design === 'vigil' ? new THREE.Vector3(lies.x, 0, lies.z).normalize() : lies.clone();
      object.quaternion.setFromRotationMatrix(m4.lookAt(object.position, object.position.clone().add(lean), UP));
      // It lies across the sky, known by its side; the Bombard, whose whole length is its gun, swings on to its mark for a shot, till you look up its barrel.
      object.rotateOnWorldAxis(UP, design === 'vigil' ? 1.2 : 1.35 - 1.1 * THREE.MathUtils.smoothstep(t, -10, -2.5) * (1 - THREE.MathUtils.smoothstep(t, 2, 9)));
      object.position.y += 0.02 * Math.sin(time * 0.5);
      object.updateMatrixWorld(true);
      from.set(...look.muzzle).multiplyScalar(1 / UNIT).applyMatrix4(object.matrixWorld);
      const out = spoiled !== null, gather = out ? Math.max(0, 1 - spoiled * 2.5) * Math.min(1, (t + 12) / 12) : t < 0 ? THREE.MathUtils.clamp((t + 12) / 10, 0, 1) : Math.max(0, 1 - t * 0.8);
      c.state.charge = gather;
      c.pose();
      c.u.uTime.value = time;
      gathers.visible = gather > 0.02;
      gathers.position.copy(from);
      gathers.material.uniforms.uT.value = gather;
      const lit = t > -12 && t < 0.05 && !out, near = THREE.MathUtils.clamp((t + 10) / 10, 0, 1);
      marker.visible = t > -14 && t < 0.05 && (!out || spoiled < 0.05);
      const come = THREE.MathUtils.smoothstep(t, -14, -11);
      marker.position.set(to.x, to.y + hangs + (1 - come) * 320 + 1.5 * Math.sin(time * 2), to.z);
      marker.rotation.y = time * 0.8;
      marker.scale.setScalar(1.5);
      cone.visible = ring.visible = lit && come > 0.85;
      cone.position.copy(marker.position).y -= 6;
      cone.scale.set(REACH, hangs - 5, REACH);
      ring.position.copy(to).y += 1.2;
      ring.scale.setScalar(REACH * 2);
      for (const m of [cone, ring]) m.material.uniforms.uT.value = near;
      const falls = -t / look.flies, flying = !out && design === 'bombard' && falls > 0 && falls < 1;
      tail.visible = head.visible = flying;
      if (flying) {
        head.position.copy(to).lerp(from, falls);
        lay(tail, head.position, from, 10);
        tail.scale.y = Math.min(tail.scale.y, 620);
        tail.quaternion.setFromUnitVectors(UP, way.copy(from).sub(to).normalize());
        tail.scale.z = 10;
      }
      hole.visible = !out && t > -look.flies && t < 1.6;
      hole.position.copy(to).lerp(from, 0.8);
      hole.material.uniforms.uT.value = THREE.MathUtils.clamp((t + look.flies) / (look.flies + 1.6), 0, 1);
      const burns = design === 'vigil' && !out && t > -look.flies && t < look.burns;
      beam.visible = halo.visible = burns;
      if (burns) {
        const u = Math.min(1, (t + look.flies) / look.flies) * THREE.MathUtils.clamp((look.burns - t) / 0.4, 0, 1);
        lay(beam, to, from, 4.5 + 0.8 * Math.sin(time * 40)); lay(halo, to, from, 15 + 2 * Math.sin(time * 33));
        beam.material.uniforms.uT.value = halo.material.uniforms.uT.value = u;
      }
      const hit = !out && t >= 0;
      flash.visible = hit && t < 1.5;
      flash.position.copy(to).y += 12;
      flash.material.uniforms.uT.value = Math.min(1, t / 1.5);
      flash.material.uniforms.uWide.value = design === 'vigil' ? 105 : 150;
      shock.visible = hit && t < 2.4;
      shock.position.copy(to).y += 3;
      shock.material.uniforms.uT.value = Math.min(1, Math.max(0, t / 2.4));
      dirt.visible = hit && t < 2.4;
      if (dirt.visible) {
        flung.forEach(({ v, size }, i) => { m4.compose(way.copy(v).multiplyScalar(t).add(to).setY(Math.max(to.y - 4, to.y + v.y * t - 20 * t * t)), q.setFromAxisAngle(UP, i + t * 5), s3.setScalar(size)); dirt.setMatrixAt(i, m4); });
        dirt.instanceMatrix.needsUpdate = true;
      }
      for (const { m, i } of puffs) {
        const age = (t * 0.16 + i / puffs.length) % 1;
        m.visible = hit && t * 0.16 > age - 0.02;
        m.position.set(to.x + 34 * age * age + 3 * Math.sin(i * 2.4), to.y + 4 + 105 * age ** 0.8, to.z + 3 * Math.cos(i * 2.4));
        m.material.uniforms.uT.value = age;
        m.material.uniforms.uWide.value = 6 + 24 * age ** 0.7;
      }
      for (const m of group.children) if (m.material?.uniforms?.uTime && m !== object) m.material.uniforms.uTime.value = time;
    },
    dispose() { scene.remove(group); },
  };
}
