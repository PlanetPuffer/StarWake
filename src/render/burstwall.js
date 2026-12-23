// An ovarch's burst as drawn (the boss offence design, §3; the numbers are sim/ovarch.js): through its tell a shell of
// acid swells round its sac, showing where the wall will be and where it will not (the arcs of its dead glands); then
// the wall itself, a sphere of droplets and a thin skin, goes out and fades at its reach. Only the side of it facing
// you is drawn (its near side from outside, its far side from in it), so a gap is a hole you see through, its edges lit. Two slots cover an ovarch and a next one; nothing is made a frame.
import * as THREE from 'three';
import { BURST } from '../sim/ovarch.js';
import { ACID } from './effects.js';

const SLOTS = 2;
const DROPS = 2600;      // droplets over the wall
const DROP_SIZE = 3.5;   // a droplet's size, world units (at most DROP_MOST pixels)
const DROP_MOST = 9;
const GLOW = 0.3;        // the acid's colour, this share of its own: a wall of it must not wash out what it stands before
const PREVIEW = [1.25, 1.65]; // the tell's shell stands this many of the ovarch's radii out, as the tell starts and ends

/** Each arc's gland faces `normals[k]`, fed (1) or dead (0) in `fed`: which this direction is in, and how near an open one it is. */
const ARC = `
uniform vec3 normals[4];
uniform vec4 fed;
void arcAt(vec3 d, out float on, out float edge) {
  float best = -2.0, next = -2.0, bestFed = 0.0, nextFed = 0.0;
  for (int k = 0; k < 4; k++) {
    float v = dot(d, normals[k]);
    if (v > best) { next = best; nextFed = bestFed; best = v; bestFed = fed[k]; }
    else if (v > next) { next = v; nextFed = fed[k]; }
  }
  on = bestFed;
  edge = (1.0 - nextFed) * (1.0 - smoothstep(0.0, 0.14, best - next));
}`;

const skinVertex = `
varying vec3 vDir;
varying float vRim;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vRim = 1.0 - clamp(abs(dot(normalize(normalMatrix * vDir), normalize(-mv.xyz))), 0.0, 1.0);
  gl_Position = projectionMatrix * mv;
}`;
const skinFragment = `
uniform vec3 color;
uniform float opacity;
uniform float inside;
varying vec3 vDir;
varying float vRim;
${ARC}
void main() {
  float on, edge;
  arcAt(normalize(vDir), on, edge);
  if (on < 0.5 || gl_FrontFacing == (inside > 0.5)) discard;
  gl_FragColor = vec4(color, opacity * (0.05 + 0.3 * vRim * vRim * vRim + 0.8 * edge));
}`;
const dropVertex = `
uniform float size;
uniform float halfHeight;
uniform float most;
uniform float inside;
varying float vEdge;
${ARC}
void main() {
  float on;
  arcAt(normalize(position), on, vEdge);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(size * projectionMatrix[1][1] * halfHeight / -mv.z, 1.5, most);
  bool near = dot(normalMatrix * normalize(position), -mv.xyz) > 0.0;
  if (on < 0.5 || near == (inside > 0.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
const dropFragment = `
uniform vec3 color;
uniform float opacity;
varying float vEdge;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  gl_FragColor = vec4(color * (1.0 + 0.8 * vEdge), opacity * (1.0 - r * r));
}`;

/** `DROPS` points spread evenly over the unit sphere (a Fibonacci spiral). */
function dropGeometry() {
  const at = new Float32Array(DROPS * 3), turn = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < DROPS; i++) {
    const y = 1 - (2 * (i + 0.5)) / DROPS, r = Math.sqrt(1 - y * y);
    at.set([Math.cos(i * turn) * r, y, Math.sin(i * turn) * r], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  return g;
}

export function createBurstWalls(root) {
  const skinShape = new THREE.IcosahedronGeometry(1, 12), dropShape = dropGeometry();
  const slots = Array.from({ length: SLOTS }, () => {
    const uniforms = {
      normals: { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 1, 0)) },
      fed: { value: new THREE.Vector4(1, 1, 1, 1) },
      color: { value: ACID.clone().multiplyScalar(GLOW) },
      opacity: { value: 0 },
      size: { value: DROP_SIZE },
      halfHeight: { value: 400 },
      most: { value: DROP_MOST },
      inside: { value: 0 }, // the camera in the shell (1) or outside it (0)
    };
    const look = { uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const skin = new THREE.Mesh(skinShape, new THREE.ShaderMaterial({ ...look, vertexShader: skinVertex, fragmentShader: skinFragment, side: THREE.DoubleSide }));
    const drops = new THREE.Points(dropShape, new THREE.ShaderMaterial({ ...look, vertexShader: dropVertex, fragmentShader: dropFragment }));
    const group = new THREE.Group();
    group.name = 'burstwall';
    group.visible = false;
    skin.frustumCulled = drops.frustumCulled = false;
    group.add(skin, drops);
    root.add(group);
    return { group, uniforms };
  });

  /** Draw `slot` as a shell of `radius` at `center`, turned `frame`, its arcs by `ship`'s glands, at `opacity`. */
  function show(slot, ship, center, frame, radius, opacity) {
    const { group, uniforms } = slot;
    group.visible = true;
    group.position.copy(center);
    group.quaternion.copy(frame);
    group.scale.setScalar(radius);
    uniforms.opacity.value = opacity;
    let k = 0;
    for (const part of ship.parts) {
      if (part.role !== 'gland') continue;
      uniforms.normals.value[k].copy(part.mount.normal);
      uniforms.fed.value.setComponent(k, part.alive ? 1 : 0);
      k++;
    }
  }

  const _at = new THREE.Vector3();
  return {
    /** The tells and walls of `sim`'s ovarchs as they stand at `time`; `poseOf(ship)` is where one is drawn. */
    sync(sim, poseOf, time) {
      let n = 0;
      for (const e of sim.enemies) {
        if (n >= SLOTS || e.role !== 'ovarch' || !e.alive) continue;
        const { burst, wave } = e.ai;
        if (wave) {
          const left = 1 - wave.r / BURST.reach;
          show(slots[n++], e, wave.center, wave.frame, Math.max(1, wave.r), 0.85 * Math.min(1, 0.25 + left * 2.5));
        } else if (burst < BURST.tell) {
          const k = 1 - Math.max(0, burst) / BURST.tell, pose = poseOf(e);
          _at.fromArray(e.plan.sac).applyQuaternion(pose.quaternion).add(pose.position);
          const radius = e.radius * (PREVIEW[0] + (PREVIEW[1] - PREVIEW[0]) * k) * (1 + 0.015 * Math.sin(time * (14 + 20 * k)));
          show(slots[n++], e, _at, pose.quaternion, radius, 0.12 + 0.55 * k);
        }
      }
      for (; n < SLOTS; n++) slots[n].group.visible = false;
    },
    /** Once the camera is placed: which side of each shell it is on, and the canvas's height in device pixels. */
    draw(camera, heightPx) {
      for (const { group, uniforms } of slots) {
        uniforms.halfHeight.value = heightPx / 2;
        uniforms.inside.value = camera.position.distanceTo(group.position) < group.scale.x ? 1 : 0;
      }
    },
    dispose() {
      for (const { group } of slots) {
        root.remove(group);
        for (const child of group.children) child.material.dispose();
      }
      skinShape.dispose();
      dropShape.dispose();
    },
  };
}
