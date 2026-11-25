// What the secondaries look like: missiles (a built shape with a glowing tail, trailing smoke over a hot
// flame), flak shells (hot tracers), mines, an ovarch's eggs and a leviathan's acid globs (instanced, synced from the
// sim's ordnance pool each frame), lance beams that flicker and fade with a flare at each end, and rings that grow out of
// bursts, EMP pulses and blown-up ships. Trails are laid by distance flown, so they look and cost the same at any frame rate.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ACID, emitAlong } from './effects.js';
import { ALLY_COLOR } from '../gen/palettes.js';
import { ACID_LOB } from '../sim/ai.js';

const MAX_BEAMS = 4;
const MAX_RINGS = 8;
const BEAM_LIFE = 0.35;
const SMOKE_SPACING = 2.2; // a missile's trail: one puff of smoke (and flame) per this many units flown
const TRACER_SPACING = 2.5; // a flak shell's
const MISSILE_GLOW = new THREE.Color(1.0, 0.7, 0.4).multiplyScalar(3);
const FLAK = new THREE.Color(1.0, 0.9, 0.4).multiplyScalar(3);
const ALLY = new THREE.Color(ALLY_COLOR);
// Mines by owner: an enemy's in danger red, the player's in teal, the wing's in the ally colour, dim while arming and
// pulsing once armed.
export const MINE_LOOKS = {
  enemy: { arming: new THREE.Color(0.6, 0.2, 0.15), armed: new THREE.Color(1.0, 0.15, 0.1).multiplyScalar(2.5) },
  player: { arming: new THREE.Color(0.12, 0.4, 0.4), armed: new THREE.Color(0.15, 0.9, 0.85).multiplyScalar(2.2) },
  wing: { arming: ALLY.clone().multiplyScalar(0.4), armed: ALLY.clone().multiplyScalar(2.2) },
};
const EGG = new THREE.Color(1.0, 0.75, 0.3).multiplyScalar(2.2); // an ovarch's egg glows as it flies, pulsing
const GLOB = ACID.clone().multiplyScalar(1.2); // a leviathan's glob (and an ovarch's lob), wobbling as it flies
/** The hot puff along a missile's trail, either side's: its flame, which the radar's missile blips wear too. */
export const MISSILE_FLAME = new THREE.Color(1.0, 0.6, 0.3);
// Beams by owner: the player's lance blue-white, a sniper's red, an elite wingman's lance azure.
export const BEAM_LOOKS = {
  player: { core: new THREE.Color(1.6, 1.8, 2.2), glow: new THREE.Color(0.25, 0.7, 1.4), flare: new THREE.Color(0.8, 1.3, 2.2) },
  enemy: { core: new THREE.Color(2.2, 1.3, 1.1), glow: new THREE.Color(1.4, 0.15, 0.1), flare: new THREE.Color(2.2, 0.6, 0.4) },
  wing: { core: ALLY.clone().lerp(new THREE.Color(1, 1, 1), 0.5).multiplyScalar(2.2), glow: ALLY.clone().multiplyScalar(1.4), flare: ALLY.clone().multiplyScalar(2.2) },
};
const BURST_RING = new THREE.Color(1.4, 0.8, 0.35);
const EMP_RING = new THREE.Color(0.35, 0.8, 1.8);
const SHOCK_RING = new THREE.Color(1.6, 1.2, 0.8);
const JELLY_RING = new THREE.Color(0.7, 1.5, 1.3);
const Z = new THREE.Vector3(0, 0, 1);

function instanced(geometry, material, scene, max, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

/** An unfogged glow: fog would tint additive light into a coloured haze. */
function additive(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
}

/** A missile pointing along +Z: a body, a nose cone and four tail fins. */
function missileGeometry() {
  const parts = [
    new THREE.CylinderGeometry(0.17, 0.17, 1.6, 8).rotateX(Math.PI / 2),
    new THREE.ConeGeometry(0.17, 0.6, 8).rotateX(Math.PI / 2).translate(0, 0, 1.1),
    ...[0, 1, 2, 3].map((k) => new THREE.BoxGeometry(0.04, 0.42, 0.45).translate(0, 0.28, -0.6).rotateZ((k * Math.PI) / 2 + Math.PI / 4)),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of parts) for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
  return mergeGeometries(parts);
}

/** `max` is the sim's ordnance pool size, so every live missile, shell or mine has an instance. */
export function createOrdnanceView(scene, effects, max) {
  const missiles = instanced(missileGeometry(), new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.45, metalness: 0.65 }), scene, max, 'missile');
  const tails = instanced(new THREE.SphereGeometry(0.32, 8, 6), additive(MISSILE_GLOW, 1), scene, max, 'missileTail');
  const shells = instanced(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: FLAK, toneMapped: false }), scene, max, 'shell');
  const mines = instanced(new THREE.OctahedronGeometry(1.4, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), scene, max, 'mine');
  mines.setColorAt(0, MINE_LOOKS.player.arming); // the colour buffer exists from the start, so the first mine changes no shader
  const eggs = instanced(new THREE.SphereGeometry(1.6, 10, 8).scale(1, 1, 1.3), new THREE.MeshBasicMaterial({ color: EGG, toneMapped: false }), scene, max, 'egg');
  const globs = instanced(new THREE.IcosahedronGeometry(1.8, 1), new THREE.MeshBasicMaterial({ color: GLOB, toneMapped: false }), scene, max, 'glob');
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const d = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const tail = new THREE.Vector3();
  // Per pool slot: where its trail was laid to, how far since its last puff, and which occupant that was.
  const last = Array.from({ length: max }, () => new THREE.Vector3());
  const carry = new Float32Array(max);
  const serials = new Uint32Array(max);
  let clock = 0;

  // Beams: a bright core inside a wide glow, both open cylinders along +z, scaled to the beam.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2);
  const beams = Array.from({ length: MAX_BEAMS }, () => {
    const core = new THREE.Mesh(tube, additive(BEAM_LOOKS.player.core, 1));
    const glow = new THREE.Mesh(tube, additive(BEAM_LOOKS.player.glow, 0.5));
    const group = new THREE.Group().add(core, glow);
    group.name = 'beam';
    group.visible = false;
    scene.add(group);
    return { group, core, glow, life: 0 };
  });

  const ringGeo = new THREE.TorusGeometry(1, 0.03, 6, 64);
  const rings = Array.from({ length: MAX_RINGS }, () => {
    const mesh = new THREE.Mesh(ringGeo, additive(BURST_RING, 1));
    mesh.name = 'ring';
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, life: 0, maxLife: 1, radius: 1, steady: false };
  });

  /** A ring facing the camera that grows to `radius` over `life` and fades: fast then slow, or `steady` (at a constant speed). */
  function ring(pos, radius, color, life, steady = false) {
    const r = rings.reduce((a, b) => (b.life < a.life ? b : a)); // a free one, else the one nearest its end
    r.mesh.position.copy(pos);
    r.mesh.material.color.copy(color);
    r.radius = radius;
    r.life = life;
    r.maxLife = life;
    r.steady = steady;
    r.mesh.visible = true;
  }

  const puff = (p) => {
    effects.smoke(p, 0.75);
    effects.flame(p, MISSILE_FLAME, 0.9);
  };
  const tracer = (p) => effects.flame(p, FLAK, 0.5, 0.22);

  return {
    /** A beam from `from` to `to` in `owner`'s colours (the player's lance, a sniper's, or a wingman's). */
    beam(from, to, owner) {
      const look = BEAM_LOOKS[owner];
      const b = beams.reduce((a, c) => (c.life < a.life ? c : a));
      b.core.material.color.copy(look.core);
      b.glow.material.color.copy(look.glow);
      d.copy(to).sub(from);
      const len = d.length();
      b.group.position.copy(mid.copy(from).add(to).multiplyScalar(0.5));
      b.group.quaternion.setFromUnitVectors(Z, d.divideScalar(Math.max(len, 1e-6)));
      b.group.scale.set(1, 1, len);
      b.life = BEAM_LIFE;
      b.group.visible = true;
      effects.flame(from, look.flare, 5, 0.2);
      effects.flame(to, look.flare, 7, 0.25);
      effects.sparks(to, true);
    },
    burst(pos, radius) {
      effects.explosion(pos, Math.max(0.8, radius / 14));
      ring(pos, radius, BURST_RING, 0.4);
    },
    /** An ovarch's lob bursting: acid flung all round, out to `radius`, and a ring of the acid's glow. */
    acidBurst(pos, radius) {
      effects.acid(pos, Z, radius, Math.PI);
      ring(pos, radius, GLOB, 0.4);
    },
    emp(pos, radius) {
      ring(pos, radius, EMP_RING, 0.6);
      ring(pos, radius * 0.6, EMP_RING, 0.45);
      effects.pulse(pos, radius);
    },
    /** A jelly's shock ring: the outline of a shell growing to `radius` at `speed`, as the sim's ring does. */
    jellyRing(pos, radius, speed) {
      ring(pos, radius, JELLY_RING, radius / speed, true);
    },
    /** A shockwave ring out to `radius` where a ship blew up. */
    shockwave(pos, radius) {
      ring(pos, radius, SHOCK_RING, 0.5);
    },
    /** Place every live missile, shell, mine, egg and glob; missiles and shells lay their trails along where they flew. */
    sync(ordnance, time) {
      let nm = 0, ns = 0, nn = 0, ne = 0, ng = 0;
      ordnance.forEachActive((o) => {
        if (o.kind === 'glob') { // a leviathan's glob, or an ovarch's lob (a glob with a blast), bigger
          const wobble = 0.18 * Math.sin(time * 11 + o.index), size = o.blast > 0 ? ACID_LOB.size : 1;
          m.compose(o.pos, q.setFromUnitVectors(Z, d.copy(o.vel).normalize()), s.set(1 - wobble, 1 - wobble, 1 + 2 * wobble).multiplyScalar(size));
          globs.setMatrixAt(ng++, m);
          return;
        }
        if (o.kind === 'egg') {
          m.compose(o.pos, q.setFromAxisAngle(Z, time * 0.8 + o.index), s.setScalar(1 + 0.15 * Math.sin(time * 8 + o.index)));
          eggs.setMatrixAt(ne++, m);
          return;
        }
        if (o.kind === 'mine') {
          const armed = o.arm <= 0;
          const pulse = armed ? 1 + 0.25 * Math.sin(time * 10 + o.index) : 0.8;
          m.compose(o.pos, q.setFromAxisAngle(Z, time * 1.5 + o.index), s.setScalar(pulse));
          mines.setMatrixAt(nn, m);
          mines.setColorAt(nn, armed ? MINE_LOOKS[o.owner].armed : MINE_LOOKS[o.owner].arming);
          nn++;
          return;
        }
        d.copy(o.vel).normalize();
        q.setFromUnitVectors(Z, d);
        m.compose(o.pos, q, s.setScalar(1));
        const i = o.index;
        if (serials[i] !== o.serial) { // new to this slot: its trail starts where its last step began
          serials[i] = o.serial;
          last[i].copy(o.prev);
          carry[i] = 0;
        }
        if (o.kind === 'missile') {
          missiles.setMatrixAt(nm, m);
          m.compose(tail.copy(o.pos).addScaledVector(d, -0.85), q, s.setScalar(1));
          tails.setMatrixAt(nm++, m);
          carry[i] = emitAlong(last[i], o.pos, SMOKE_SPACING, carry[i], puff);
        } else {
          shells.setMatrixAt(ns++, m);
          carry[i] = emitAlong(last[i], o.pos, TRACER_SPACING, carry[i], tracer);
        }
        last[i].copy(o.pos);
      });
      for (const [mesh, n] of [[missiles, nm], [tails, nm], [shells, ns], [mines, nn], [eggs, ne], [globs, ng]]) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
    /** Flicker and fade beams, grow rings (rings turn to face the camera). */
    update(dt, camera) {
      clock += dt;
      for (const b of beams) {
        if (b.life <= 0) continue;
        b.life -= dt;
        const t = Math.max(0, b.life / BEAM_LIFE);
        const flicker = 0.85 + 0.15 * Math.sin(clock * 95);
        b.group.visible = b.life > 0;
        b.core.scale.set((0.5 * t + 0.1) * flicker, (0.5 * t + 0.1) * flicker, 1);
        b.glow.scale.set(2.2 * t + 0.4, 2.2 * t + 0.4, 1);
        b.core.material.opacity = t;
        b.glow.material.opacity = 0.5 * t * flicker;
      }
      for (const r of rings) {
        if (r.life <= 0) continue;
        r.life -= dt;
        r.mesh.visible = r.life > 0;
        const t = 1 - Math.max(0, r.life / r.maxLife);
        r.mesh.scale.setScalar(r.radius * (r.steady ? Math.max(t, 0.01) : 0.15 + 0.85 * Math.sqrt(t)));
        r.mesh.material.opacity = r.steady ? 1 - t * t : 1 - t;
        r.mesh.quaternion.copy(camera.quaternion);
      }
    },
    dispose() {
      for (const mesh of [missiles, tails, shells, mines, eggs, globs]) {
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
