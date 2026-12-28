// The Starwake's wake, drawn (sim/trail.js is what it does, and the path): two bands of light turned to the eye, one draw.
// Two bright strands in a haze, with a faint dark lip that holds the edge on bright ice and cloud; on Low, one thin line
// a side. From far away it is what everyone knows the ship by, so it is never drawn thinner than a few pixels.
import * as THREE from 'three';
import { JUMP, STAYS, TRAIL, slotOf } from '../sim/trail.js';

const WHOLE = Object.freeze({ to: 1, eye: 1, ship: 1 }); // a wake drawn whole everywhere
const NEAR = 6;     // it is gone this near your eye, so flying back through it never fills the screen
const DEEP = 1.9; // how much deeper its colour is than the ship's lamps'
const RECORD = 8;   // numbers a point: the left band's place and when it was laid, the right's and whether it is cut off from the one before
const [OPENS, WIDE] = TRAIL.opens;

const vertex = /* glsl */`
attribute vec4 l0; attribute vec4 l1; attribute vec4 l2; attribute vec4 l3; // four points in a row of the left band; it is drawn from the second to the third
attribute vec4 r0; attribute vec4 r1; attribute vec4 r2; attribute vec4 r3;
attribute vec3 corner; // which band, which end, which edge
uniform float uTime, uThin;
uniform vec3 uHeld; // a wake that stays (sim/trail.js STAYS): whether it does, when what is blown out was laid before, and how far that has gone
uniform vec3 uSlim; // createTrailView slim: to, eye, ship
varying float vAge, vSide, vNear;
void main() {
  bool right = corner.x > 0.5, far = corner.y > 0.5;
  vec3 a = right ? r0.xyz : l0.xyz, b = right ? r1.xyz : l1.xyz, c = right ? r2.xyz : l2.xyz, d = right ? r3.xyz : l3.xyz;
  if (r1.w > 0.5) a = b;
  if (r3.w > 0.5) d = c;
  vec3 slid = modelMatrix[3].xyz; // see update
  a += slid; b += slid; c += slid; d += slid;
  float born = far ? l2.w : l1.w, age = max(0.0, uTime - born);
  if (uHeld.x > 0.5) { age = min(age, ${STAYS.held.toFixed(2)}); if (born < uHeld.y) age = mix(age, ${(TRAIL.life * 1.05).toFixed(2)}, uHeld.z); }
  vec3 at = far ? c : b, way = far ? d - b : c - a, eye = cameraPosition - at;
  float off = length(eye), wide = age < ${OPENS.toFixed(2)} ? mix(${TRAIL.from.toFixed(2)}, ${WIDE.toFixed(2)}, age / ${OPENS.toFixed(2)}) : mix(${WIDE.toFixed(2)}, ${TRAIL.to.toFixed(2)}, min(1.0, (age - ${OPENS.toFixed(2)}) / ${(TRAIL.life - OPENS).toFixed(2)}));
  vec3 side = cross(way, eye);
  float across = length(side);
  side = across > 1e-4 ? side / across : vec3(0.0);
  vAge = age / ${TRAIL.life.toFixed(2)};
  vSide = corner.z;
  vNear = smoothstep(${(NEAR * 0.5).toFixed(2)}, ${(NEAR * 1.5).toFixed(2)}, off);
  float slim = mix(uSlim.x, 1.0, min(smoothstep(0.15, 1.0, off / uSlim.y), smoothstep(0.0, 1.0, age / uSlim.z)));
  vNear *= slim;
  float half_ = max(0.5 * wide * slim * mix(1.0, 0.22, uThin), off * 0.0026);
  gl_Position = r2.w > 0.5 || vAge > 1.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at + side * corner.z * half_, 1.0);
}`;

// Premultiplied: the light adds, the lip lies over what is behind it.
const fragment = /* glsl */`
uniform vec3 uLight;
uniform float uThin;
varying float vAge, vSide, vNear;
void main() {
  float x = abs(vSide), fade = vNear * pow(max(0.0, 1.0 - vAge), 1.3) * smoothstep(0.0, 0.012, vAge);
  if (uThin > 0.5) {
    gl_FragColor = vec4(uLight * (0.8 * fade * (1.0 - x * x)), 0.0);
    return;
  }
  float strand = (x - 0.4) / mix(0.2, 0.1, vAge), haze = 1.0 - smoothstep(0.35, 0.95, x);
  float lip = smoothstep(0.55, 0.8, x) * (1.0 - smoothstep(0.85, 1.0, x));
  gl_FragColor = vec4(uLight * fade * (0.85 * exp(-strand * strand) + 0.16 * haze), fade * (0.32 * lip + 0.1 * haze));
}`;

const _tip = new THREE.Vector3();

/**
 * The wake in `group`: `update(sim, mesh, alpha, quality, slid)` each frame, `mesh` the ship as it is drawn, `sim.glows` how much brighter than its own light, `slid` from where
 * it is (as it drops out of a jump: its wake slides in with it); `strength`: how bright, to yours;
 * `slim`: `to` that share of its width and light at your eye and at the ship, whole `eye` units off and `ship` s old, so that it leads to a ship and does not hide it; `hide()` while no Starwake flies.
 */
export function createTrailView(group, { strength = 1, slim = WHOLE, points = TRAIL.points } = {}) {
  const MOST = points + 1; // the kept points, and the ship's own slots now
  const data = new Float32Array((MOST + 3) * RECORD), buffer = new THREE.InstancedInterleavedBuffer(data, RECORD).setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.InstancedBufferGeometry(), corners = [], index = [];
  for (const band of [0, 1]) {
    const from = corners.length / 3;
    for (const end of [0, 1]) for (const side of [-1, 1]) corners.push(band, end, side);
    index.push(from, from + 1, from + 2, from + 2, from + 1, from + 3);
  }
  geometry.setAttribute('corner', new THREE.Float32BufferAttribute(corners, 3));
  for (let k = 0; k < 4; k++) {
    geometry.setAttribute(`l${k}`, new THREE.InterleavedBufferAttribute(buffer, 4, k * RECORD));
    geometry.setAttribute(`r${k}`, new THREE.InterleavedBufferAttribute(buffer, 4, k * RECORD + 4));
  }
  geometry.setIndex(index);
  geometry.instanceCount = 0;
  const light = new THREE.Color(), material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uThin: { value: 0 }, uLight: { value: light }, uHeld: { value: new THREE.Vector3() }, uSlim: { value: new THREE.Vector3(slim.to, slim.eye, slim.ship) } },
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'wake';
  mesh.frustumCulled = false; // its corners are the world's
  group.add(mesh);

  let count = -1, n = 0; // the sim's count of points when they were last written, and how many are

  /** Point `i` of the buffer (0 the oldest drawn). The first is written twice, so the band's end has one before it. */
  function put(i, from, at, born, cut) {
    const o = (i + 1) * RECORD;
    for (let k = 0; k < 3; k++) { data[o + k] = from[at + k]; data[o + 4 + k] = from[at + 3 + k]; }
    data[o + 3] = born;
    data[o + 7] = cut;
    if (i === 0) data.copyWithin(0, RECORD, 2 * RECORD);
  }

  const head = new Float64Array(6);
  return {
    mesh,
    update({ trail, time, player, glows = 1 }, ship, alpha, quality, slid) {
      const now = time - (1 - alpha) / 60, { at, born, cut, last } = trail, size = trail.points, { stays, before, blown } = trail;
      mesh.visible = trail.count > 0;
      if (!mesh.visible) return;
      if (trail.count + trail.flowed !== count) { // all of them, oldest first, but the newest: a step ahead of the ship as it is drawn
        count = trail.count + trail.flowed;
        n = 0;
        for (let k = 1; k < size; k++) {
          const i = (last + k) % size;
          if (stays ? born[i] > -Infinity : time - born[i] <= TRAIL.life + 0.1) put(n, at, i * 6, born[i], n === 0 ? 1 : cut[i]), n++;
        }
        buffer.clearUpdateRanges();
      } else buffer.addUpdateRange((n + 1) * RECORD, 2 * RECORD);
      let drawn = n;
      if (!trail.broken && ship) {
        slotOf(ship, -1, _tip, trail.size).sub(slid).toArray(head, 0);
        slotOf(ship, 1, _tip, trail.size).sub(slid).toArray(head, 3);
        const l = last * 6, far = Math.hypot(head[0] - at[l], head[1] - at[l + 1], head[2] - at[l + 2]) > JUMP;
        put(n, head, 0, now, n === 0 || far ? 1 : cut[last]);
        drawn++;
      }
      data.copyWithin((drawn + 1) * RECORD, drawn * RECORD, (drawn + 1) * RECORD); // and the last twice
      buffer.needsUpdate = true;
      mesh.position.copy(slid);
      geometry.instanceCount = Math.max(0, drawn - 1);
      material.uniforms.uTime.value = now;
      material.uniforms.uHeld.value.set(stays ? 1 : 0, Math.max(before, -1e6), Math.min(1, Math.max(0, (now - blown) / STAYS.out)));
      material.uniforms.uThin.value = quality === 'low' ? 1 : 0;
      light.set(player.palette.glow);
      light.setRGB(light.r ** DEEP, light.g ** DEEP, light.b ** DEEP).multiplyScalar(strength * glows); // lamps are nearly white: a band of it is the side's colour
    },
    hide() { mesh.visible = false; },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
