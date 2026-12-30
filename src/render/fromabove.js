// What comes down from orbit on the ground, as the ground sees it: the marker that hangs over what it will hit, the light under that and the ring on the ground that a second one closes on, the shot itself, a shell with a
// tail of fire or a light that stands on its mark, and the flash, the ring of earth and the smoke where it lands. Their cruiser over Cairn (cruiserabove.js) and their satellite over a planet (satbelow.js) both draw with it. All
// of it is made with the view and stands in it from the first, too small to be seen.
import * as THREE from 'three';
import { LAMP_AT, DRAW_MARKER, MARKER_PAINTS, MARKER_UNIT } from '../gen/shipkit/marker.js';
import { createKit, SLOTS } from '../gen/shipkit/kit.js';

const BURNS = 1.7;              // s a light stands on its mark
const BLAST = 1.5, SHOCK = 2.4; // s the flash of a hit lasts, and the ring that runs out from it with the earth it throws up
const SMOKES = 13;              // s its smoke rises for
const PUFFS = 16, DIRT = 60;
/** s after one has landed that something of it is still to be seen. */
export const AFTER = SMOKES;
const { clamp } = THREE.MathUtils, UP = new THREE.Vector3(0, 1, 0);

// ---------- what its light is drawn by ----------

const VARYINGS = 'varying vec2 vUv; uniform float uT; uniform float uTime; uniform vec3 uColor; uniform float uThick, uCore;\n';
const FLAT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
/** What lies on the ground, drawn as if some units nearer to the eye, on the same spot of the picture: what stands in it does not cover it, and your ship does. */
const GROUND = 'varying vec2 vUv; void main() { vUv = uv; vec3 at = (modelViewMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * vec4(at * max(0.6, 1.0 - 34.0 / length(at)), 1.0); }';
/** A square that faces the eye, `uWide` out to each side. */
const FACING = 'uniform float uWide; varying vec2 vUv; void main() { vUv = uv; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uWide; gl_Position = projectionMatrix * at; }';
const DRAWN = {
  // Its gun gathering: rays that run in, and a heart that grows.
  gathers: [FACING, 'vec2 v = vUv * 2.0 - 1.0; float d = length(v), a = atan(v.y, v.x), run = fract(d * 1.3 + uTime * 1.1 + 0.37 * floor(a * 3.8197)); float ray = pow(max(abs(sin(a * 12.0)), 0.0), 10.0) * smoothstep(0.55, 1.0, run) * smoothstep(0.05, 0.3, d); return (ray * 0.8 * uT + exp(-d * d * mix(150.0, 18.0, uT)) * (0.6 + 3.4 * uT) + exp(-d * 6.0) * 0.6 * uT) * smoothstep(1.0, 0.7, d);'],
  // The ring its shot opens in the cloud.
  hole: [FACING, 'vec2 v = vUv * 2.0 - 1.0; float d = length(v), a = atan(v.y, v.x), r = 0.25 + 0.65 * sqrt(uT) + 0.03 * sin(a * 7.0) + 0.02 * sin(a * 13.0 + 2.0); return smoothstep(0.22, 0.0, abs(d - r)) * (1.0 - uT) + exp(-d * d * 14.0) * (1.0 - uT) * (1.0 - uT) * 1.6;'],
  cone: [FLAT, 'float lines = 0.6 + 0.4 * sin(vUv.y * 60.0 + uTime * 5.0), edge = 0.35 + 0.65 * pow(max(abs(sin(vUv.x * 18.85 + uTime * 0.5)), 0.0), 6.0); return lines * edge * (0.2 + 0.32 * uT) * (0.35 + 0.65 * vUv.y);'],
  // The ring on the ground, its ticks, and the one that closes on it.
  ring: [GROUND, 'vec2 v = (vUv * 2.0 - 1.0) * 2.0; float d = length(v), a = atan(v.y, v.x), near = mix(1.9, 0.98, uT); float tick = step(0.86, fract((a / 6.2832) * 12.0 + 0.07)) * step(0.80, d) * step(d, 0.98); float closes = smoothstep(0.05, 0.015, abs(d - near)) * step(0.25, fract((a / 6.2832) * 4.0 - uTime * 0.12)); return smoothstep(0.05, 0.02, abs(d - 0.98)) * 0.8 + tick * 0.7 + closes + step(d, 0.98) * (0.06 + 0.1 * uT);'],
  tail: [FLAT, 'return vUv.y * vUv.y * (0.8 + 0.2 * sin(vUv.y * 40.0 - uTime * 30.0)) * 1.1;'],
  head: [FACING, 'float d = length(vUv * 2.0 - 1.0); return (exp(-d * d * 30.0) * 6.0 + exp(-d * 5.0) * 1.1) * smoothstep(1.0, 0.7, d);'],
  beam: [FLAT, 'return 0.7 * uT;'],
  halo: [FLAT, 'return 0.07 * uT;'],
  flash: [FACING, 'float d = length(vUv * 2.0 - 1.0); return (exp(-d * d * uCore) * 2.0 + exp(-d * 6.0) * 0.35) * pow(max(1.0 - uT, 0.0), 1.5) * smoothstep(1.0, 0.7, d);'],
  shock: [GROUND, 'float d = length(vUv * 2.0 - 1.0), r = pow(max(uT, 0.0), 0.55) * 0.92; return (smoothstep(0.09 * uThick, 0.0, abs(d - r)) + step(d, r) * 0.03 * uThick) * (1.0 - uT) * 0.7;'],
};
/** The smoke of a hit: puffs that rise one after another, each drawn facing the eye, with no step of its own. */
const PUFF = `attribute float puff; uniform float uT, uPuff; varying vec2 vUv; varying float vAge, vN;
void main() {
  float turn = uT * 0.16 + puff / ${PUFFS}.0; vAge = fract(turn); vN = puff; vUv = uv;
  float up = step(1.0, turn) * step(vAge, uT * 0.16), on = up * (1.0 - smoothstep(${SMOKES - 5}.0, ${SMOKES}.0, uT + vAge * 3.0)); // (none before the hit: each begins as its turn comes)
  vec4 at = modelViewMatrix * vec4(34.0 * vAge * vAge + 3.0 * sin(puff * 2.4), 4.0 + 105.0 * pow(max(vAge, 0.0), 0.8), 3.0 * cos(puff * 2.4), 1.0);
  vec4 foot = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xyz = mix(foot.xyz, at.xyz, uPuff);
  at.xy += position.xy * (6.0 + 24.0 * pow(max(vAge, 0.0), 0.7)) * uPuff * on; gl_Position = projectionMatrix * at;
}`;
const PUFF_PAINT = `uniform vec3 uColor, uHot; varying vec2 vUv; varying float vAge, vN;
void main() { vec2 v = vUv * 2.0 - 1.0; float d = length(v) + 0.16 * sin(v.x * 6.0 + vN) * sin(v.y * 5.0 - vN) + 0.07 * sin(v.x * 13.0); float hot = smoothstep(0.16, 0.0, vAge); gl_FragColor = vec4(mix(uColor * (1.0 + 0.5 * v.y), vec3(2.6, 0.9, 0.2) * uHot, hot), smoothstep(1.0, 0.25, d) * 0.8 * smoothstep(1.0, 0.5, vAge)); }`;

/** The marker of navy `side`, `{ object, dispose() }`: its hull in its paints, and its lamp and its lit edge, which shine. */
export function createMarkerMesh(side) {
  const k = createKit(), object = new THREE.Group(), paints = MARKER_PAINTS[side];
  DRAW_MARKER[side](k);
  const all = k.finish(), slot = all.getAttribute('slot').array, lamp = SLOTS.indexOf('lamp'), meshes = [false, true].map((lit) => {
    const at = [], normal = [], tint = [], c = new THREE.Color(), g = new THREE.BufferGeometry();
    for (let i = 0; i < slot.length; i++) {
      if ((slot[i] === lamp) !== lit) continue;
      for (let j = 0; j < 3; j++) { at.push(all.getAttribute('position').array[3 * i + j]); normal.push(all.getAttribute('normal').array[3 * i + j]); }
      tint.push(...c.set(paints[SLOTS[slot[i]]]).multiplyScalar(lit ? 1 : all.getAttribute('lit').array[i]).toArray());
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    const m = new THREE.Mesh(g, lit ? new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 2.2, 2.2), fog: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3, fog: false }));
    m.frustumCulled = false;
    object.add(m);
    return m;
  });
  all.dispose();
  object.scale.setScalar(MARKER_UNIT);
  return { object, dispose() { for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); } } };
}

/**
 * All that under `group`, in the light `color`, its flash `flash` wide and its gun's light `wide`: `sort` 'shell' (a head and its tail, `head` wide) or 'light' (a line, `line` wide). `earth`: how large it lands, `top` how wide the light under the marker begins (1: as wide as the ring) and `veil` how strong that is, `hot` what the fire in its smoke is tinted. `blast` s its flash lasts, `bright` how strong the shot is and `flare` the flash, `core` how tight its heart (less: broader) and `rise` how far over the ground, `thick` how thick the wave over the ground, `puff` how large its smoke. `hide()` before each frame's calls; `none` is all of it.
 */
export function createFromAbove(group, { color, flash: flashWide, wide, sort, head: headWide = 62, line = 4.5, earth = 1, top = 0.06, veil = 1, hot = 0xffffff, blast = BLAST, bright = 1, flare = bright, core = 60, rise = 12 * earth, thick = 1, puff = 1 }) {
  const made = [], quad = new THREE.PlaneGeometry(2, 2), laid = quad.clone().rotateX(-Math.PI / 2), tube = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0);
  const add = (geometry, material, order) => {
    const m = new THREE.Mesh(geometry, material);
    m.frustumCulled = false;
    m.renderOrder = order;
    m.scale.setScalar(1e-6);
    group.add(m);
    made.push(m);
    return m;
  };
  const light = (what, geometry, order = 1, across = 1) => {
    const [vertexShader, body] = DRAWN[what], m = add(geometry, new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uWide: { value: 1e-6 }, uThick: { value: thick }, uCore: { value: core } }, vertexShader, fragmentShader: `${VARYINGS}float lit() { ${body} }\nvoid main() { gl_FragColor = vec4(uColor * lit(), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }), order);
    m.userData.wide = across;
    return m;
  };
  const gathers = light('gathers', quad, 1, wide), hole = light('hole', quad, 1, 220), head = light('head', quad, 1, headWide), flash = light('flash', quad, 3, flashWide);
  const cone = light('cone', new THREE.CylinderGeometry(top, 1, 1, 40, 1, true).translate(0, -0.5, 0)), ring = light('ring', laid, 2), shock = light('shock', laid, 2);
  const tail = light('tail', new THREE.CylinderGeometry(1, 0.05, 1, 16, 1, true).translate(0, 0.5, 0).rotateX(Math.PI)), beam = light('beam', tube), halo = light('halo', tube);
  cone.material.uniforms.uColor.value.multiplyScalar(veil);
  head.name = 'head'; flash.name = 'flash';
  for (const m of [head, tail, flash]) m.material.uniforms.uColor.value.multiplyScalar(m === flash ? flare : bright);
  beam.material.uniforms.uColor.value.lerp(new THREE.Color(1, 1, 1), 0.4);
  tail.material.uniforms.uColor.value.lerp(new THREE.Color(1, 0.9, 0.7), 0.3);

  // Earth and stone thrown up, and the smoke.
  const flung = Array.from({ length: DIRT }, (_, i) => { const a = i * 2.39996, s = 0.35 + ((i * 0.618) % 1) * 0.9; return { v: new THREE.Vector3(Math.cos(a) * 22 * s, 18 + 34 * ((i * 0.377) % 1), Math.sin(a) * 22 * s), size: 0.4 + 1.7 * ((i * 0.733) % 1) ** 2 }; });
  const dirt = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xa08a72, roughness: 0.9, fog: false }), DIRT);
  dirt.frustumCulled = false;
  for (let i = 0; i < DIRT; i++) dirt.setMatrixAt(i, new THREE.Matrix4().makeScale(1e-6, 1e-6, 1e-6));
  group.add(dirt);
  const puffs = new THREE.InstancedBufferGeometry();
  puffs.index = quad.index;
  for (const name of ['position', 'uv']) puffs.setAttribute(name, quad.getAttribute(name));
  puffs.setAttribute('puff', new THREE.InstancedBufferAttribute(Float32Array.from({ length: PUFFS }, (_, i) => i), 1));
  puffs.instanceCount = PUFFS;
  const smoke = add(puffs, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(0x4a4440) }, uHot: { value: new THREE.Color(hot) }, uPuff: { value: puff } }, vertexShader: PUFF, fragmentShader: PUFF_PAINT, transparent: true, depthWrite: false }), 1);

  const all = [gathers, hole, head, flash, cone, ring, shock, tail, beam, halo, smoke, dirt];
  const way = new THREE.Vector3(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3();
  const set = (m, t) => { m.visible = true; m.material.uniforms.uT.value = t; if (m.material.uniforms.uWide) m.material.uniforms.uWide.value = m.userData.wide; return m; };
  /** `m`, a length of light, from `a` to `b`, `across` wide. */
  const lay = (m, a, b, across) => { way.copy(b).sub(a); m.position.copy(a); m.scale.set(across, way.length(), across); m.quaternion.setFromUnitVectors(UP, way.normalize()); };
  const beams = (k, end, from) => { set(beam, k); set(halo, k); lay(beam, end, from, line); lay(halo, end, from, line * 10 / 3); };
  const opened = (t, end, from) => set(hole, clamp(t, 0, 1)).position.copy(end).lerp(from, 0.8);
  return {
    head, smoke, all,
    hide() { for (const m of all) m.visible = false; },
    at(time) { for (const m of made) if (m.material.uniforms?.uTime) m.material.uniforms.uTime.value = time % 1000; },
    /** Its light gathering in the mouth of its gun at `from`, so far (0 to 1). */
    gathers(k, from) { if (k > 0.02) set(gathers, k).position.copy(from); },
    /** The marker (its mesh at `at`) over the mark at `pos`, `reach` round, `lit` so far on, the ring that closes `near` (0 to 1). */
    marks(at, pos, reach, lit, near) {
      if (lit <= 0) return;
      set(cone, near).position.copy(at).y += LAMP_AT * MARKER_UNIT;
      cone.scale.set(reach, Math.max(1, cone.position.y - pos.y - 1), reach);
      set(ring, near).position.copy(pos).y += 1.2;
      ring.scale.setScalar(reach * 2 * lit);
    },
    /** The ring at `pos` burning on, `wide` round. */
    burns(pos, wide) { set(ring, 1).position.copy(pos).y += 1.2; ring.scale.setScalar(wide * 2); },
    /** Its shot on the way from `from` to `end`, `falls` of its way still to go, the ring it opens in the cloud `cloud` so far, or none (null). */
    comes(from, end, falls, cloud = null) {
      if (sort === 'shell') {
        set(head, 0).position.copy(end).lerp(from, falls);
        set(tail, 0);
        lay(tail, head.position, from, headWide / 6.2);
        tail.scale.y = Math.min(tail.scale.y, 10 * headWide);
      } else beams(1 - falls, end, from);
      if (cloud !== null) opened(cloud, end, from);
    },
    /** Where one landed at `pos` (its light ends at `end`) `after` s ago: `cloud` as in `comes`; `hit` 'ground', or 'dome', whose shell took it, so that nothing under it is broken, or null: not on the ground at all. */
    landed(from, pos, end, after, cloud = null, hit = 'ground') {
      if (cloud !== null) opened(cloud, end, from);
      if (sort === 'light' && after < BURNS) beams(clamp((BURNS - after) / 0.4, 0, 1), end, from);
      if (hit === null) return;
      if (after < blast) set(flash, after / blast).position.copy(end).y += hit === 'dome' ? 0 : rise;
      if (hit === 'dome') return;
      if (after < SHOCK) {
        set(shock, after / SHOCK).position.copy(pos).y += 3;
        shock.scale.setScalar(260 * earth);
        dirt.visible = true;
        for (let i = 0; i < DIRT; i++) {
          const { v, size } = flung[i];
          m4.compose(way.copy(v).multiplyScalar(after * earth).add(pos).setY(Math.max(pos.y - 4, pos.y + (v.y * after - 20 * after * after) * earth)), q.setFromAxisAngle(UP, i + after * 5), s3.setScalar(size * earth));
          dirt.setMatrixAt(i, m4);
        }
        dirt.instanceMatrix.needsUpdate = true;
      }
      set(smoke, after).position.copy(pos);
      smoke.scale.setScalar(1);
    },
    dispose() {
      for (const m of made) { m.geometry.dispose(); m.material.dispose(); }
      dirt.geometry.dispose(); dirt.material.dispose(); dirt.dispose();
    },
  };
}
