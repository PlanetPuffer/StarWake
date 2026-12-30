// The rogues at work in their space as they are seen beside their ships and what they carry (see sim/roguegangs.js): the
// cutters' beams, the glare and the sparks where they bite, their lamps, and the lines their tugs and their crane haul on.
// Two draws, one of light and one of line; the plates, the hook and the ring are the litter's (rogueview.js), put here where
// who holds them is drawn.
import * as THREE from 'three';
import { FIXED_DT } from '../platform/loop.js';
import { RING } from '../gen/roguework.js';
import { HOOK } from './rogueview.js';

const SPARKS = 10;                     // a beam's, thrown back off the cut…
const SPARK = Object.freeze({ lasts: 0.55, speed: 34, long: 0.045, r: 0.13 }); // …for so many seconds, so fast, each drawn as long as it flies in so many
const BEAM = 0.24, LINE = 0.28;        // half as wide as a cutter's beam is drawn, and as a line
const TONES = Object.freeze({ beam: [1.5, 2.4, 3.2], core: [3, 3.4, 3.8], halo: [0.22, 0.42, 0.8], spark: [2.6, 1.5, 0.7], lamp: [2.4, 1.75, 1.05] });
const fract = (x) => x - Math.floor(x), rand = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);

/** A light from `aFrom` to `aTo` as wide as `aFrom.w` each side, or a round one where they are one place. */
const vertexShader = /* glsl */ `
attribute vec4 aFrom;
attribute vec3 aTo, aTone;
varying vec2 vOn;
varying vec3 vTone;
varying float vLong;
void main() {
  vec3 a = (viewMatrix * vec4(aFrom.xyz, 1.0)).xyz, b = (viewMatrix * vec4(aTo, 1.0)).xyz, along = b - a;
  vLong = step(0.001, dot(along, along));
  vec3 mid = mix(a, b, position.y * 0.5 + 0.5), side = vLong > 0.5 ? normalize(cross(along, mid)) : vec3(1.0, 0.0, 0.0);
  vec3 at = mid + side * position.x * aFrom.w + (vLong > 0.5 ? vec3(0.0) : vec3(0.0, position.y * aFrom.w, 0.0));
  vOn = position.xy;
  vTone = aTone;
  gl_Position = projectionMatrix * vec4(at, 1.0);
}`;
const fragmentShader = /* glsl */ `
varying vec2 vOn;
varying vec3 vTone;
varying float vLong;
void main() {
  float off = vLong > 0.5 ? abs(vOn.x) : length(vOn), k = max(0.0, 1.0 - off);
  gl_FragColor = vec4(vTone * k * k, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The gangs of `sim` drawn into `root`, or null where there are none; `litter` is the litter's drawing, `drawnAt(ship)` a ship's mesh. `sync(time, alpha)`, `dispose()`. */
export function createGangView(sim, root, litter, drawnAt) {
  const { gangs } = sim;
  if (!gangs) return null;
  const { lamps } = sim.plan.litter.work, most = lamps.length + gangs.beams.length * (3 + SPARKS);
  const quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 1, 2, 0, 2, 3]);
  const [from, to, tone] = [['aFrom', 4], ['aTo', 3], ['aTone', 3]].map(([name, n]) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n).setUsage(THREE.DynamicDrawUsage);
    quad.setAttribute(name, a);
    return a;
  });
  const lights = new THREE.Mesh(quad, new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: 0x31353b }), 5);
  lights.frustumCulled = lines.frustumCulled = false;
  lights.renderOrder = 7;
  lines.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(lights, lines);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), way = new THREE.Vector3(), ringAt = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

  const light = (p, end, r, [x, y, z], k = 1) => {
    const i = quad.instanceCount++;
    from.setXYZW(i, p.x, p.y, p.z, r);
    to.setXYZ(i, end.x, end.y, end.z);
    tone.setXYZ(i, x * k, y * k, z * k);
  };
  const line = (p, end) => {
    const long = c.subVectors(end, p).length();
    lines.setMatrixAt(lines.count++, m.compose(s.addVectors(p, end).multiplyScalar(0.5), q.setFromUnitVectors(Y, c.divideScalar(long)), b.set(LINE, long, LINE)));
  };
  /** `beam` as it burns: from its ship's nose as that is drawn, and what it throws up where it bites. */
  function burns(beam, n, time) {
    const { ship } = beam, mesh = drawnAt(ship), flickers = 0.75 + 0.25 * Math.sin(time * 61 + n) * Math.sin(time * 37 + n * 3);
    a.copy(beam.from);
    if (mesh) a.sub(ship.flight.position).add(mesh.position);
    light(a, beam.to, BEAM, TONES.beam, flickers);
    const glare = ship.gang ? 0.2 : 1; // on a ship's skin, your own among them, it hides nothing
    light(beam.to, beam.to, glare * (1.5 + 0.7 * flickers), TONES.core, flickers);
    light(beam.to, beam.to, glare * (7 + 3 * flickers), TONES.halo, flickers);
    way.subVectors(a, beam.to).normalize();
    for (let i = 0; i < SPARKS; i++) {
      const life = SPARK.lasts * (0.6 + 0.4 * rand(i, n)), t = fract(time / life + rand(i, n + 0.4)) * life, k = Math.floor(time / life + rand(i, n + 0.4));
      c.set(rand(i, k) - 0.5, rand(i, k + 0.3) - 0.5, rand(i, k + 0.6) - 0.5).multiplyScalar(1.7).addScaledVector(way, 0.75).multiplyScalar(SPARK.speed * (0.5 + 0.5 * rand(i, k + 0.8)));
      s.copy(beam.to).addScaledVector(c, t);
      light(s, b.copy(s).addScaledVector(c, SPARK.long), SPARK.r, TONES.spark, 1 - t / life);
    }
  }

  return {
    sync(time, alpha = 1) {
      quad.instanceCount = lines.count = 0;
      for (const { at } of lamps) light(a.fromArray(at), a, 2.6, TONES.lamp);
      gangs.beams.forEach((beam, n) => { if (beam.on) burns(beam, n, time); });
      for (const p of sim.asteroids) if (p.carried) {
        const by = p.held.by && drawnAt(p.held.by);
        litter.put(p, by ? a.copy(p.pos).sub(p.held.by.flight.position).add(by.position) : p.pos);
      }
      const { hook, ring: hauled } = gangs;
      litter.put(HOOK, hook.pos);
      line(a.copy(hook.tip), way.copy(hook.pos).addScaledVector(hook.up, 7));
      ringAt.copy(hauled.pos).addScaledVector(hauled.dir, hauled.v * FIXED_DT * (alpha - 1));
      litter.put(RING, ringAt);
      for (let k = 0; k < 2; k++) if (gangs.pulls(k)) {
        const tug = drawnAt(gangs.tugs[k]);
        if (tug) line(a.copy(tug.position).addScaledVector(hauled.dir, -gangs.tugs[k].radius * 0.8), way.copy(gangs.grips[k]).add(ringAt));
      }
      for (const x of [from, to, tone, lines.instanceMatrix]) x.needsUpdate = true;
      lights.visible = quad.instanceCount > 0;
    },
    dispose() {
      for (const mesh of [lights, lines]) { mesh.geometry.dispose(); mesh.material.dispose(); }
      lines.dispose();
    },
  };
}
