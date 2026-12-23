// The Shepherd's pack (sim/pack.js) drawn: small ivory teardrops with azure lights, all one instanced mesh, their engine
// glows one set of points and short trails one set of lines: at most three draw calls however many are out.
// Drawn where the sim's drones are (interpolated between steps), each nose along its motion or onto its target; hidden
// aboard a capital, faded with your cloak. Glow and trails are High's; Low draws the bodies alone.
import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { cloakOpacity } from './ships.js';

export const PACK_DRONE_RADIUS = 0.55;
const IVORY = new THREE.Color(0xdcd6c6);
const AZURE = new THREE.Color(0x2f7fd0);
const LIGHT = new THREE.Color(0x9fd8ff);
const GLOW_SIZE = 1.5;   // the engine glow's size, world units
const TRAIL = 6;         // points a trail keeps, one a frame
const TAIL = 0.8;        // where the engine sits, aft of a drone's centre (times its radius)
const JUMP = 60;         // a drone that has moved so far in a frame was put there: its trail starts over
const NOSE = new THREE.Vector3(0, 0, -1);

/** A teardrop, nose to -Z: blunt and round at the front, drawn to a point aft, an azure band round it and a lit back. */
function teardrop(r) {
  // [radius, along] from the tail to the nose, in drone radii
  const profile = [[0.02, -1.1], [0.2, -0.75], [0.42, -0.25], [0.56, 0.25], [0.52, 0.65], [0.32, 0.95], [0.02, 1.08]];
  const g = new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x * r, y * r)), 8);
  g.rotateX(-Math.PI / 2);
  const flat = g.toNonIndexed();
  g.dispose();
  const at = flat.getAttribute('position');
  const color = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i += 3) {
    const z = (at.getZ(i) + at.getZ(i + 1) + at.getZ(i + 2)) / (3 * r);
    const c = z > 0.55 ? LIGHT : z > -0.05 && z < 0.3 ? AZURE : IVORY;
    for (let k = 0; k < 3; k++) c.toArray(color, (i + k) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(color, 3));
  flat.computeVertexNormals();
  return flat;
}

const _pos = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _tail = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();

export function createPackView(scene, size) {
  const geometry = teardrop(PACK_DRONE_RADIUS);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25, emissive: 0x141a22, transparent: true });
  const body = new THREE.InstancedMesh(geometry, material, size);
  body.name = 'pack';
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  body.frustumCulled = false; // its instances move far from where it was built
  body.count = 0;

  const glowAt = new THREE.BufferAttribute(new Float32Array(size * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const glowGeometry = new THREE.BufferGeometry().setAttribute('position', glowAt);
  const glowMaterial = new THREE.PointsMaterial({
    map: glowTexture(), color: LIGHT.clone().multiplyScalar(1.2), size: GLOW_SIZE,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
  });
  const glows = new THREE.Points(glowGeometry, glowMaterial);
  glows.name = 'packGlow';
  glows.frustumCulled = false;

  // A trail a drone: TRAIL - 1 segments, fading to nothing along it (additive, so black is clear).
  const verts = size * (TRAIL - 1) * 2;
  const trailAt = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const trailColor = new Float32Array(verts * 3);
  for (let i = 0; i < verts; i++) {
    const step = Math.floor((i % ((TRAIL - 1) * 2) + 1) / 2);
    LIGHT.clone().multiplyScalar(0.6 * (1 - step / (TRAIL - 1))).toArray(trailColor, i * 3);
  }
  const trailGeometry = new THREE.BufferGeometry().setAttribute('position', trailAt).setAttribute('color', new THREE.BufferAttribute(trailColor, 3));
  const trailMaterial = new THREE.LineBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false });
  const trails = new THREE.LineSegments(trailGeometry, trailMaterial);
  trails.name = 'packTrail';
  trails.frustumCulled = false;
  const history = Array.from({ length: size }, () => ({ fresh: true, points: Array.from({ length: TRAIL }, () => new THREE.Vector3()) }));

  body.visible = glows.visible = trails.visible = false;
  scene.add(body, glows, trails);

  return {
    /** `pack` is `sim.pack` and `player` `sim.player`; `alpha` the interpolation between the drones' last two steps. */
    update(pack, player, alpha, time, quality) {
      let n = 0, seg = 0;
      const aboard = Boolean(player.landing);
      for (let i = 0; i < pack.drones.length; i++) {
        const d = pack.drones[i], h = history[i];
        if (!d.alive || aboard) {
          h.fresh = true;
          continue;
        }
        _pos.lerpVectors(d.prev, d.pos, alpha);
        const facing = d.target ?? d.mark; // a drone on Picket fires from your ring
        if (facing) _dir.copy(facing.flight.position).sub(_pos);
        else _dir.copy(d.vel);
        if (_dir.lengthSq() > 1) _q.setFromUnitVectors(NOSE, _dir.normalize());
        else _q.copy(player.flight.quaternion);
        body.setMatrixAt(n, _m.compose(_pos, _q, _one));
        _tail.set(0, 0, TAIL * PACK_DRONE_RADIUS).applyQuaternion(_q).add(_pos);
        glowAt.setXYZ(n, _tail.x, _tail.y, _tail.z);
        if (h.fresh || h.points[0].distanceToSquared(_tail) > JUMP * JUMP) for (const p of h.points) p.copy(_tail); // a drone brought back
        h.fresh = false;
        for (let k = TRAIL - 1; k > 0; k--) h.points[k].copy(h.points[k - 1]);
        h.points[0].copy(_tail);
        for (let k = 0; k < TRAIL - 1; k++) {
          trailAt.setXYZ(seg++, h.points[k].x, h.points[k].y, h.points[k].z);
          trailAt.setXYZ(seg++, h.points[k + 1].x, h.points[k + 1].y, h.points[k + 1].z);
        }
        n++;
      }
      body.count = n;
      body.visible = n > 0;
      glows.visible = trails.visible = n > 0 && quality === 'high';
      if (!n) return;
      glowGeometry.setDrawRange(0, n);
      trailGeometry.setDrawRange(0, seg);
      body.instanceMatrix.needsUpdate = glowAt.needsUpdate = trailAt.needsUpdate = true;
      const clear = player.cloaked ? cloakOpacity(time) : 1;
      material.opacity = glowMaterial.opacity = trailMaterial.opacity = clear;
    },
    dispose() {
      scene.remove(body, glows, trails);
      body.dispose();
      for (const x of [geometry, material, glowGeometry, glowMaterial, trailGeometry, trailMaterial]) x.dispose();
    },
  };
}
