// What the secondaries look like: missiles, flak shells and mines (instanced,
// synced from the sim's ordnance pool each frame), lance beams that fade, and
// rings that grow out of bursts and EMP pulses.
import * as THREE from 'three';

const MAX_BEAMS = 4;
const MAX_RINGS = 8;
const BEAM_LIFE = 0.35;
const MISSILE = new THREE.Color(1.0, 0.75, 0.45).multiplyScalar(3);
const FLAK = new THREE.Color(1.0, 0.9, 0.4).multiplyScalar(3);
const MINE_ARMING = new THREE.Color(0.6, 0.25, 0.2);
const MINE_ARMED = new THREE.Color(1.0, 0.15, 0.1).multiplyScalar(2.5);
const TRAIL = new THREE.Color(1.0, 0.6, 0.3);
const BEAM_CORE = new THREE.Color(1.6, 1.8, 2.2);
const BEAM_GLOW = new THREE.Color(0.25, 0.7, 1.4);
const BURST_RING = new THREE.Color(1.4, 0.8, 0.35);
const EMP_RING = new THREE.Color(0.35, 0.8, 1.8);
const Z = new THREE.Vector3(0, 0, 1);

function instanced(geometry, scene, max) {
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ toneMapped: false }), max);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

/** An unfogged glow: fog would tint additive light into a coloured haze. */
function additive(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
}

/** `max` is the sim's ordnance pool size, so every live missile, shell or mine has an instance. */
export function createOrdnanceView(scene, effects, max) {
  const missiles = instanced(new THREE.ConeGeometry(0.45, 2.4, 6).rotateX(Math.PI / 2), scene, max);
  const shells = instanced(new THREE.IcosahedronGeometry(0.7, 0), scene, max);
  const mines = instanced(new THREE.OctahedronGeometry(1.4, 0), scene, max);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const d = new THREE.Vector3();
  const mid = new THREE.Vector3();

  // Beams: a bright core inside a wide glow, both open cylinders along +z, scaled to the beam.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2);
  const beams = Array.from({ length: MAX_BEAMS }, () => {
    const core = new THREE.Mesh(tube, additive(BEAM_CORE, 1));
    const glow = new THREE.Mesh(tube, additive(BEAM_GLOW, 0.5));
    const group = new THREE.Group().add(core, glow);
    group.visible = false;
    scene.add(group);
    return { group, core, glow, life: 0 };
  });

  const ringGeo = new THREE.TorusGeometry(1, 0.03, 6, 64);
  const rings = Array.from({ length: MAX_RINGS }, () => {
    const mesh = new THREE.Mesh(ringGeo, additive(BURST_RING, 1));
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, life: 0, maxLife: 1, radius: 1 };
  });

  function ring(pos, radius, color, life) {
    const r = rings.reduce((a, b) => (b.life < a.life ? b : a)); // a free one, else the one nearest its end
    r.mesh.position.copy(pos);
    r.mesh.material.color.copy(color);
    r.radius = radius;
    r.life = life;
    r.maxLife = life;
    r.mesh.visible = true;
  }

  return {
    beam(from, to) {
      const b = beams.reduce((a, c) => (c.life < a.life ? c : a));
      d.copy(to).sub(from);
      const len = d.length();
      b.group.position.copy(mid.copy(from).add(to).multiplyScalar(0.5));
      b.group.quaternion.setFromUnitVectors(Z, d.divideScalar(Math.max(len, 1e-6)));
      b.group.scale.set(1, 1, len);
      b.life = BEAM_LIFE;
      b.group.visible = true;
    },
    burst(pos, radius) {
      effects.explosion(pos, Math.max(0.8, radius / 14));
      ring(pos, radius, BURST_RING, 0.4);
    },
    emp(pos, radius) {
      ring(pos, radius, EMP_RING, 0.6);
      ring(pos, radius * 0.6, EMP_RING, 0.45);
      effects.pulse(pos, radius);
    },
    /** Place every live missile, shell and mine; missiles and shells shed trail sparks. */
    sync(ordnance, time) {
      let nm = 0, ns = 0, nn = 0;
      ordnance.forEachActive((o) => {
        if (o.kind === 'mine') {
          const armed = o.arm <= 0;
          const pulse = armed ? 1 + 0.25 * Math.sin(time * 10 + o.index) : 0.8;
          m.compose(o.pos, q.setFromAxisAngle(Z, time * 1.5 + o.index), s.setScalar(pulse));
          mines.setMatrixAt(nn, m);
          mines.setColorAt(nn, armed ? MINE_ARMED : MINE_ARMING);
          nn++;
          return;
        }
        d.copy(o.vel).normalize();
        q.setFromUnitVectors(Z, d);
        m.compose(o.pos, q, s.setScalar(1));
        if (o.kind === 'missile') {
          missiles.setMatrixAt(nm, m);
          missiles.setColorAt(nm++, MISSILE);
          effects.trail(o.pos, TRAIL, 0.9);
        } else {
          shells.setMatrixAt(ns, m);
          shells.setColorAt(ns++, FLAK);
          effects.trail(o.pos, FLAK, 0.5);
        }
      });
      for (const [mesh, n] of [[missiles, nm], [shells, ns], [mines, nn]]) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    /** Fade beams and grow rings (rings turn to face the camera). */
    update(dt, camera) {
      for (const b of beams) {
        if (b.life <= 0) continue;
        b.life -= dt;
        const t = Math.max(0, b.life / BEAM_LIFE);
        b.group.visible = b.life > 0;
        b.core.scale.set(0.5 * t + 0.1, 0.5 * t + 0.1, 1);
        b.glow.scale.set(2.2 * t + 0.4, 2.2 * t + 0.4, 1);
        b.core.material.opacity = t;
        b.glow.material.opacity = 0.5 * t;
      }
      for (const r of rings) {
        if (r.life <= 0) continue;
        r.life -= dt;
        r.mesh.visible = r.life > 0;
        const t = 1 - Math.max(0, r.life / r.maxLife);
        r.mesh.scale.setScalar(r.radius * (0.15 + 0.85 * Math.sqrt(t)));
        r.mesh.material.opacity = 1 - t;
        r.mesh.quaternion.copy(camera.quaternion);
      }
    },
    dispose() {
      for (const mesh of [missiles, shells, mines]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
      for (const b of beams) {
        scene.remove(b.group);
        b.core.material.dispose();
        b.glow.material.dispose();
      }
      for (const r of rings) {
        scene.remove(r.mesh);
        r.mesh.material.dispose();
      }
      tube.dispose();
      ringGeo.dispose();
    },
  };
}
