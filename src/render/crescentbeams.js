// The Crescent's beam (sim/crescentbeam.js) and the two that feed it from its horns' peaks: each a round rod of acid light, as
// wide at its heart as it burns, strands twisting along it; and the ball of light ahead of its bow where they meet.
import * as THREE from 'three';
import { BEAM } from '../sim/crescentbeam.js';

const GLOW = 1.8;  // drawn this much wider than it burns, all of that soft
const STAR = 3.4;  // the light where they meet, its half width over the reach of its burn

const VERTEX = `attribute float aLong; varying vec3 vAt, vFrom, vAlong, vP; varying float vWidth;
void main() {
  mat4 m = modelViewMatrix * instanceMatrix;
  vec4 mv = m * vec4(position, 1.0);
  vAt = mv.xyz; vFrom = m[3].xyz; vAlong = normalize(m[2].xyz); vWidth = length(m[0].xyz);
  vP = vec3(position.xy, position.z * aLong);
  gl_Position = projectionMatrix * mv;
}`;
// How far off the beam's axis the line of sight passes, as a share of its width: the same however end-on it is seen.
const FRAGMENT = `uniform float uTime, uShare; varying vec3 vAt, vFrom, vAlong, vP; varying float vWidth;
void main() {
  vec3 across = cross(normalize(vAt), vAlong);
  float off = clamp(abs(dot(vFrom, across)) / max(length(across) * vWidth, 1e-4), 0.0, 1.0);
  float turn = atan(vP.y, vP.x), run = vP.z * 0.045 - uTime * 11.0;
  float strand = pow(max(0.0, 0.5 + 0.5 * sin(turn * 2.0 + run)), 6.0) + pow(max(0.0, 0.5 + 0.5 * sin(turn * -3.0 + run * 1.7 + 2.0)), 8.0);
  float heart = 1.0 - smoothstep(0.16, 0.34, off), body = 1.0 - smoothstep(0.3, 0.5, off), glow = pow(max(0.0, 1.0 - off), 2.6);
  float beat = 0.88 + 0.12 * sin(vP.z * 0.11 - uTime * 38.0);
  vec3 color = vec3(0.75, 1.05, 0.45) * heart + vec3(0.36, 0.74, 0.07) * body * (0.35 + 0.8 * strand) + vec3(0.13, 0.3, 0.03) * glow;
  float inside = 1.0 - smoothstep(0.8, 1.5, length(cross(vFrom, vAlong)) / vWidth); // seen from in it, what is near is thin: it burns you, it does not blind you
  float clear = mix(1.0, 0.06 + 0.94 * smoothstep(40.0, 320.0, length(vAt)), inside);
  gl_FragColor = vec4(color * beat * clear * uShare * smoothstep(0.0, 14.0, vP.z + 4.0), 1.0);
}`;
const STAR_VERTEX = `varying vec2 vAt; uniform float uSize;
void main() {
  vAt = position.xy;
  vec4 mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  mv.xy += position.xy * uSize;
  gl_Position = projectionMatrix * mv;
}`;
const STAR_FRAGMENT = `uniform float uTime, uShare; varying vec2 vAt;
void main() {
  float d = length(vAt), a = atan(vAt.y, vAt.x);
  float rays = pow(max(0.0, abs(sin(a * 3.0 + uTime * 1.7))), 14.0) + 0.7 * pow(max(0.0, abs(sin(a * 5.0 - uTime * 2.6))), 18.0);
  float ball = 1.0 - smoothstep(0.1, 0.2, d), glow = pow(max(0.0, 1.0 - d), 3.0);
  float swell = d - 0.2 - 0.12 * fract(uTime * 3.0);
  float ring = exp(-160.0 * swell * swell) * (1.0 - fract(uTime * 3.0));
  vec3 color = vec3(1.2, 1.3, 1.0) * ball + vec3(0.45, 0.85, 0.14) * (glow * (0.75 + rays) + 0.6 * ring);
  gl_FragColor = vec4(color * uShare * (1.0 - smoothstep(0.85, 1.0, d)), 1.0);
}`;

/** Up to three beams and the light where they meet, under `root`. */
export function createCrescentBeams(root) {
  const uniforms = { uTime: { value: 0 }, uShare: { value: 1 } }, see = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false };
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5); // from z 0 to 1
  const long = new THREE.InstancedBufferAttribute(new Float32Array(3), 1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aLong', long);
  // (its far side is drawn, so that it is there from inside it too)
  const rods = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, ...see }), 3);
  const star = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...uniforms, uSize: { value: BEAM.meet * STAR } }, vertexShader: STAR_VERTEX, fragmentShader: STAR_FRAGMENT, ...see }));
  Object.assign(rods, { name: 'crescent beams', frustumCulled: false, visible: false });
  Object.assign(star, { name: 'crescent beams meet', frustumCulled: false, visible: false });
  root.add(rods, star);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), d = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  return {
    /** `beams` (`{ from, to, wide }`, as they are drawn this frame; `wide` is BEAM.wide unless given) at `share` of their light; `met`: whether the light where they meet is there, `at` where and how `big` (1 all of it). */
    sync(beams, met, share, time, at = beams[0]?.to, big = 1) {
      rods.visible = beams.length > 0 && share > 0;
      star.visible = rods.visible && met;
      if (!rods.visible) return;
      uniforms.uTime.value = time % 1000;
      uniforms.uShare.value = share;
      beams.forEach(({ from, to, wide: burns = BEAM.wide }, i) => {
        const length = Math.max(1e-3, d.copy(to).sub(from).length()), wide = burns * GLOW;
        q.setFromUnitVectors(Z, d.divideScalar(length));
        rods.setMatrixAt(i, m.compose(from, q, s.set(wide, wide, length)));
        long.array[i] = length;
      });
      rods.count = beams.length;
      rods.instanceMatrix.needsUpdate = long.needsUpdate = true;
      star.position.copy(at);
      star.material.uniforms.uSize.value = BEAM.meet * STAR * big;
    },
    dispose() {
      for (const mesh of [rods, star]) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
      rods.dispose();
    },
  };
}
