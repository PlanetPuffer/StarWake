// The lanes of a capital's broadside, and of a cruiser's great gun (see sim/broadside.js): each glows from muzzle to mark for the seconds before its
// shell leaves, brightening as the time comes, and goes dark behind the shell as it passes. A lane is drawn as the two
// edges of a tube LANE_RADIUS round the shell's path, so its width is where the shell hurts, with next to nothing
// between them: what lies behind it shows through. Laid over the picture, not added to it, each bright edge between two
// dark lines, so it reads on a bright sky as on a dark one. One instanced ribbon, one draw, its buffers made once.
import * as THREE from 'three';
import { LANE_RADIUS, LANE_TIME, shellAt } from '../sim/broadside.js';

export const MAX_LANES = 24;    // two capitals' broadsides, every battery bearing, with room
const PIECES = 28;              // a lane's bend is drawn in this many
const RIM = 1.6;                // room for the dark line outside its edge (units)
const RISE = 0.25;              // it fades in over this (s)
const READY_SHARE = 0.55;       // as it is laid it glows this much, all of it as its shell leaves

const vertexShader = /* glsl */ `
attribute vec3 iFrom, iMid, iTo;
attribute vec2 iLook; // how lit it is, and how far along it its shell has got
varying float vAcross, vAlong, vNear;
varying vec2 vLook;
void main() {
  float k = position.z, j = 1.0 - k;
  vec3 p = iFrom * j * j + iMid * 2.0 * k * j + iTo * k * k;
  vec3 way = normalize( ( iMid - iFrom ) * j + ( iTo - iMid ) * k );
  vec3 eye = cameraPosition - p;
  vec3 side = normalize( cross( way, eye ) + vec3( 1e-5 ) );
  vAcross = position.x * ${(LANE_RADIUS + RIM).toFixed(2)};
  vAlong = k * distance( iFrom, iTo );
  vNear = length( eye );
  vLook = vec2( iLook.x, iLook.y * distance( iFrom, iTo ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( p + side * vAcross, 1.0 );
}`;
const fragmentShader = /* glsl */ `
#include <common>
uniform float uTime;
varying float vAcross, vAlong, vNear;
varying vec2 vLook;
void main() {
  float r = abs( vAcross ), px = fwidth( vAcross );
  float thick = clamp( 0.3, 0.8 * px, 2.0 * px ), soft = max( 0.1, px ), edge = ${LANE_RADIUS.toFixed(1)} - thick; // its edge, where the shell stops hurting: a line some pixels wide, near or far…
  float line = 1.0 - smoothstep( thick, thick + soft, abs( r - edge ) );
  float dark = max( 0.9, 2.2 * px ), rim = 1.0 - smoothstep( 0.5 * dark, 1.5 * dark, abs( r - edge ) ); // …between two dark ones, for a bright sky
  float haze = smoothstep( 2.0, ${LANE_RADIUS.toFixed(1)}, r ) * step( r, ${LANE_RADIUS.toFixed(1)} );
  // Slow waves of light down it, from the gun to the mark.
  float wave = fract( vAlong / 110.0 - uTime * 1.6 );
  float run = 0.72 + 0.28 * smoothstep( 0.0, 0.8, wave ) * ( 1.0 - smoothstep( 0.9, 1.0, wave ) );
  float ahead = smoothstep( vLook.y - 1.0, vLook.y + 24.0, vAlong + step( vLook.y, 0.0 ) * 25.0 ); // dark behind its shell
  float lit = vLook.x * ahead;
  vec3 color = mix( vec3( 0.16, 0.03, 0.01 ), mix( vec3( 0.62, 0.16, 0.05 ), vec3( 1.25, 0.5, 0.16 ), line * run ), max( line, 1.0 - rim ) );
  float alpha = max( line * ( 0.45 + 0.5 * run ), max( rim * 0.45, haze * 0.18 * smoothstep( 15.0, 90.0, vNear ) ) );
  gl_FragColor = vec4( color, alpha * lit );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The lanes of `sim`'s capitals and cruisers under `root`: `sync(time, alpha)` each frame (`alpha` of the way from the sim's last step but one to its last); `shown` how many are lit. */
export function createLanes(sim, root) {
  const at = [], index = [];
  for (let k = 0; k <= PIECES; k++) at.push(-1, 0, k / PIECES, 1, 0, k / PIECES);
  for (let k = 0; k < PIECES; k++) index.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  const each = (name, size) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX_LANES * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const from = each('iFrom', 3), mid = each('iMid', 3), to = each('iTo', 3), look = each('iLook', 2);
  const all = [from, mid, to, look];
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 } }, vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'lanes';
  mesh.frustumCulled = false;
  mesh.visible = false;
  root.add(mesh);
  return {
    get shown() { return geometry.instanceCount; },
    sync(time, alpha) {
      let n = 0;
      for (const list of [sim.cruisers, sim.capitals]) for (const { volley: v } of list) {
        if (!v) continue;
        const back = (1 - alpha) * v.step, t = v.t - back;
        for (const s of v.shells) {
          if (s.state === 'done' || n === MAX_LANES) continue;
          s.from.toArray(from.array, 3 * n);
          s.mid.toArray(mid.array, 3 * n);
          s.to.toArray(to.array, 3 * n);
          look.array[2 * n] = Math.min(1, Math.max(0, t) / RISE) * (READY_SHARE + (1 - READY_SHARE) * Math.min(1, Math.max(0, 1 + (t - s.at) / LANE_TIME)));
          look.array[2 * n + 1] = shellAt(v, s, back);
          n++;
        }
      }
      geometry.instanceCount = n;
      mesh.visible = n > 0;
      if (!n) return;
      material.uniforms.uTime.value = time % 1000;
      for (const a of all) a.needsUpdate = true;
    },
    dispose() {
      root.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
