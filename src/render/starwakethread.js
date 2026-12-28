// What the last duel's first place shows besides the dead Gate's pieces (sim/starwakewreck.js), which are gateview.js's: the thread the
// Starwake sews two of them together with, gold, then white as it is pulled tight, a bright knot in the middle of each stitch to be shot
// through; a ring round the ship that closes as its wound does; and the jump it tears open. Three draws, each only while there is one.
import * as THREE from 'three';
import { NEEDLE, TEAR } from '../sim/starwakewreck.js';

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide };
const STRANDS = 2, APART = 7, CUTS = 16;            // the thread is two strands, as its wake is; so far apart
const RING = 21, KNOT = 11, TALL = 240, WIDE = 105; // half as wide: the ring that closes, a knot; and the tear, whole
const KNOTTED = 1, CLOSES = 2;

/** A strand from `aFrom` to `aTo`; `aHow`: half its width, how white, how bright, its turn. */
const threadMaterial = () => new THREE.ShaderMaterial({
  ...additive, uniforms: { time: { value: 0 } },
  vertexShader: `attribute vec3 aFrom; attribute vec3 aTo; attribute vec4 aHow; varying vec2 vP; varying vec4 vHow; varying float vNear, vLong;
void main() { vP = position.xy; vHow = aHow; vec3 along = aTo - aFrom, p = mix(aFrom, aTo, position.x), eye = cameraPosition - p; vLong = length(along); vNear = smoothstep(8.0, 110.0, length(eye));
  p += normalize(cross(along, eye) + vec3(1e-5)) * position.y * min(aHow.x, 0.016 * length(eye)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
  fragmentShader: `uniform float time; varying vec2 vP; varying vec4 vHow; varying float vNear, vLong;
void main() { float y = abs(vP.y), hum = 0.85 + 0.15 * sin(vP.x * vLong * 0.12 - time * mix(6.0, 34.0, vHow.y) + vHow.w), heart = exp(-y * y * 40.0);
  vec3 c = mix(vec3(1.0, 0.56, 0.17), vec3(1.0, 0.94, 0.8), clamp(vHow.y * 0.85 + heart * 0.35, 0.0, 1.0));
  gl_FragColor = vec4(c * (heart * mix(0.9, 1.5, vHow.y) + (1.0 - smoothstep(0.0, 1.0, y)) * 0.32) * hum * vHow.z * vNear, 1.0); }`,
});
/** A square that faces you: `aAt` its middle and half its width, `aLook` its kind, how far it has come, how bright. */
const marksMaterial = () => new THREE.ShaderMaterial({
  ...additive, uniforms: { time: { value: 0 } },
  vertexShader: `attribute vec4 aAt; attribute vec3 aLook; varying vec2 vP; varying vec3 vLook;
void main() { vP = position.xy; vLook = aLook; vec4 p = viewMatrix * vec4(aAt.xyz, 1.0); vLook.z *= smoothstep(10.0, 90.0, -p.z); p.xy += position.xy * max(aAt.w, -p.z * (aLook.x > 1.5 ? 0.045 : 0.014)); gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform float time; varying vec2 vP; varying vec3 vLook;
float hump(float x, float w) { return 1.0 - smoothstep(0.0, w, abs(x)); }
void main() {
  float r = length(vP), k; vec3 c;
  if (r > 1.0) discard;
  if (vLook.x < 1.5) { // a knot: a hot bead in a ring that beats
    float beat = 0.5 + 0.5 * sin(time * 11.0);
    k = 2.2 * exp(-r * r * 26.0) + hump(r - 0.72 - 0.12 * beat, 0.09) * (0.55 + 0.4 * vLook.y); c = mix(vec3(1.0, 0.7, 0.3), vec3(1.0, 0.95, 0.85), vLook.y);
  } else { // the wound: a ring that is drawn round, shut when it is whole, and draws in to the ship as it does
    float round = fract(atan(vP.x, vP.y) / 6.2831853), on = step(round, vLook.y), wide = mix(0.88, 0.62, vLook.y), head = exp(-abs(round - vLook.y) * 60.0);
    k = hump(r - wide, 0.055) * (0.16 + 1.1 * on + 1.6 * head) + 0.18 * vLook.y * exp(-r * r * 5.0); c = mix(vec3(0.62, 1.0, 0.55), vec3(0.95, 1.0, 0.85), head);
  }
  gl_FragColor = vec4(c * k * vLook.z, 1.0);
}`,
});
/** The jump torn open: ragged, white at its lips, violet and running within; its white goes as you near it (`nears`, 0 to 1), for then it fills your screen. */
const tearMaterial = () => new THREE.ShaderMaterial({
  ...additive, uniforms: { time: { value: 0 }, open: { value: 0 }, nears: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform float time, open, nears; varying vec2 vP;
// noise 'around' of it once round, so that it closes on itself
float n(float round, float y, float around) { vec2 p = vec2(round * around, y), i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float j = i.x + 1.5 < around ? i.x + 1.0 : 0.0; vec4 h = fract(sin(vec4(i.x, j, i.x, j) * 127.1 + vec4(i.y, i.y, i.y + 1.0, i.y + 1.0) * 311.7) * 43758.5); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main() {
  float a = fract(atan(vP.y, vP.x) / 6.2831853), r = length(vP), rag = 0.74 + 0.2 * (n(a, 2.0, 31.0) - 0.5) + 0.22 * (n(a, time * 2.0, 94.0) - 0.5), lip = r - rag * open;
  float streaks = pow(max(n(a, 2.5 * r + 3.0 / (r + 0.15) - time * 6.0, 80.0), 0.0), 7.0), within = 1.0 - smoothstep(-0.03, 0.0, lip);
  vec3 c = within * (vec3(0.13, 0.08, 0.62) * (0.6 + 0.5 * r) + vec3(0.6, 0.55, 1.0) * streaks * 1.6 + vec3(0.6, 0.55, 1.0) * 0.4 * exp(-r * r * 30.0) * (1.0 - nears));
  c += vec3(0.62, 0.8, 1.0) * (1.9 * exp(-abs(lip) * 42.0) + 0.5 * exp(-max(lip, 0.0) * 9.0) * step(0.0, lip)) * (1.0 - 0.8 * nears) * (1.0 - smoothstep(0.8, 1.0, r)) * step(0.01, open);
  gl_FragColor = vec4(c, 1.0);
}`,
});

/** `count` of a strip `base` (pairs of corners along it), each by its own `attributes`; `show(n)` the first `n`. */
function strip(count, attributes, material, base) {
  const geometry = new THREE.InstancedBufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(base, 3));
  geometry.setIndex(Array.from({ length: base.length / 6 - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3]).flat());
  const of = {};
  for (const [name, size] of Object.entries(attributes)) geometry.setAttribute(name, of[name] = new THREE.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = mesh.visible = false;
  return { mesh, of, show(n) { mesh.visible = n > 0; geometry.instanceCount = n; if (n > 0) for (const a of Object.values(of)) a.needsUpdate = true; } };
}

/** Drawn in `group` for the duel in `sim`: `update(dt, at, camera)` each frame, `at` where the Starwake is drawn; `dispose()`. */
export function createStarwakeThread(sim, group) {
  const thread = strip(NEEDLE.stitches * STRANDS, { aFrom: 3, aTo: 3, aHow: 4 }, threadMaterial(), Array.from({ length: CUTS + 1 }, (_, i) => [i / CUTS, -1, 0, i / CUTS, 1, 0]).flat());
  const marks = strip(NEEDLE.stitches + 1, { aAt: 4, aLook: 3 }, marksMaterial(), [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0]);
  const tear = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), tearMaterial()), to = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  tear.frustumCulled = tear.visible = false;
  tear.renderOrder = 3;
  group.add(thread.mesh, marks.mesh, tear);
  const lit = new Float32Array(NEEDLE.stitches);
  let time = 0, closing = 0;
  return {
    thread, marks, tear,
    update(dt, at, camera) {
      const { wreck, foe } = sim.starwake;
      time += dt;
      thread.mesh.material.uniforms.time.value = marks.mesh.material.uniforms.time.value = tear.material.uniforms.time.value = time;
      let lines = 0, dots = 0;
      const n = wreck?.needle;
      for (let k = 0; k < NEEDLE.stitches; k++) {
        const sews = n?.mode === 'sews' && k === n.stitched, there = n && n.mode !== 'none' && n.ends.length > k + 1 && (sews ? n.t * NEEDLE.speed > n.passes[k] : k < n.stitched && n.knots[k]?.holds);
        lit[k] = there ? 1 : Math.max(0, lit[k] - dt / 0.3);
        if (lit[k] === 0 || !n?.ends[k + 1]) continue;
        const from = n.ends[k].at, end = sews ? at : n.ends[k + 1].at;
        side.copy(end).sub(from).cross(up).normalize();
        for (let j = 0; j < STRANDS; j++) {
          const off = (j - 0.5) * APART * (1 - 0.6 * n.tight), { aFrom, aTo, aHow } = thread.of;
          aFrom.setXYZ(lines, from.x + side.x * off, from.y + side.y * off, from.z + side.z * off);
          aTo.setXYZ(lines, end.x + side.x * off, end.y + side.y * off, end.z + side.z * off);
          aHow.setXYZW(lines++, 3.4, n.tight, lit[k], k * 2.1 + j);
        }
        if (sews || !there) continue;
        const p = n.knots[k].at;
        marks.of.aAt.setXYZW(dots, p.x, p.y, p.z, KNOT);
        marks.of.aLook.setXYZ(dots++, KNOTTED, n.tight, 1);
      }
      const now = foe.hidden ? 0 : wreck?.closing ?? 0;
      closing = now >= closing ? now : Math.max(now, closing - dt / 0.25);
      if (closing > 0) {
        marks.of.aAt.setXYZW(dots, at.x, at.y, at.z, RING);
        marks.of.aLook.setXYZ(dots++, CLOSES, closing, Math.min(1, closing * 6));
      }
      thread.show(lines);
      marks.show(dots);
      tear.visible = (wreck?.tear.open ?? 0) > 0;
      if (!tear.visible) return;
      const { tear: t, leaving } = wreck, nears = Math.max(0, (leaving - TEAR.draws) / (TEAR.through - TEAR.draws)), grows = 1 + 1.6 * nears ** 2;
      tear.position.copy(t.at);
      tear.quaternion.setFromUnitVectors(FACE, to.copy(camera.position).sub(t.at).normalize()).multiply(LEANS);
      tear.scale.set(WIDE * grows, TALL * grows, 1);
      tear.material.uniforms.open.value = t.open;
      tear.material.uniforms.nears.value = Math.min(1, 1.5 * nears);
    },
    dispose() {
      for (const { mesh } of [thread, marks]) { group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
      group.remove(tear);
      tear.geometry.dispose();
      tear.material.dispose();
    },
  };
}
const FACE = new THREE.Vector3(0, 0, 1), LEANS = new THREE.Quaternion().setFromAxisAngle(FACE, -0.32);
