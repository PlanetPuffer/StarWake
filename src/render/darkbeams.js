// The Maelstrom's beams (line shots whose spec is `dark`, sim/lineshot.js): dark energy. Each a round rod as wide as it
// hits, a near-black violet core inside a soft bright rim, sparks running along it, and no wide glow; over its last
// moment it fades at full width, never thinning to a line. Its aim lines are lines.js's.
import * as THREE from 'three';

const FADE = 0.15; // the last of a burn, over which it fades

const VERTEX = `attribute vec2 aShot; varying vec3 vAt, vFrom, vAlong, vP; varying vec2 vShot; varying float vWidth;
void main() {
  mat4 m = modelViewMatrix * instanceMatrix;
  vec4 mv = m * vec4(position, 1.0);
  vAt = mv.xyz; vFrom = m[3].xyz; vAlong = normalize(m[2].xyz); vWidth = length(m[0].xyz); vShot = aShot;
  vP = vec3(position.xy, position.z * aShot.y);
  gl_Position = projectionMatrix * mv;
}`;
// How far off the beam's axis the line of sight passes, as a share of its width: the same however end-on it is seen.
const FRAGMENT = `uniform float uTime; varying vec3 vAt, vFrom, vAlong, vP; varying vec2 vShot; varying float vWidth;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
void main() {
  vec3 across = cross(normalize(vAt), vAlong);
  float off = clamp(abs(dot(vFrom, across)) / max(length(across) * vWidth, 1e-4), 0.0, 1.0);
  float core = 1.0 - smoothstep(0.62, 0.86, off);
  vec3 rim = vec3(0.62, 0.36, 1.25) + vec3(0.55, 0.5, 0.6) * smoothstep(0.86, 1.0, off);
  vec3 color = mix(rim, vec3(0.035, 0.012, 0.075), core);
  // Sparks running out along it, a few round it at any length.
  vec2 cell = vec2(floor(atan(vP.y, vP.x) * 2.2), floor(vP.z / 16.0 - uTime * 14.0));
  float along = fract(vP.z / 16.0 - uTime * 14.0);
  float spark = step(0.86, h(cell)) * smoothstep(0.0, 0.2, along) * smoothstep(0.8, 0.3, along);
  color += vec3(1.3, 1.05, 2.0) * spark * (1.0 - 0.6 * core);
  float alpha = vShot.x * (1.0 - smoothstep(0.97, 1.0, off)) * mix(0.9, 0.97, core);
  gl_FragColor = vec4(color, alpha);
}`;

/** A pool of up to `max` beams under `scene`. */
export function createDarkBeams(scene, max) {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5); // from z 0 to 1
  const shot = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aShot', shot);
  const material = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.name = 'dark beams';
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  return {
    /** Each burning dark shot of `shots` (the sim's) at `time`. */
    sync(shots, time) {
      let n = 0;
      for (const { phase, from, to, spec, t } of shots) {
        if (phase !== 'burn' || !spec.dark || n >= max) continue;
        const length = d.copy(to).sub(from).length();
        if (length < 1e-6) continue;
        q.setFromUnitVectors(Z, d.divideScalar(length));
        mesh.setMatrixAt(n, m.compose(from, q, s.set(spec.width, spec.width, length)));
        shot.array[2 * n] = Math.min(1, Math.max(0, t) / FADE);
        shot.array[2 * n + 1] = length;
        n++;
      }
      mesh.count = n;
      material.uniforms.uTime.value = time % 1000;
      mesh.instanceMatrix.needsUpdate = true;
      shot.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
