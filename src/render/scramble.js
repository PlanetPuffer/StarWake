// A raided capital's scramble, seen (the capital raid design, §3): the bay a group is about to leave glows red for
// FLARE_TIME, and each fighter out of it draws a bright trail for TRAIL_TIME. Two meshes in all, each one draw call and
// hidden while it has nothing, built once; nothing is made after (the HUD brackets the fighters, see ui/hud.js).
import * as THREE from 'three';
import { FLARE_TIME, TRAIL_TIME } from '../sim/capitalraid.js';

/** The flare's radius at a bay's mouth, its colour over 1 so the bloom takes it, and how long it lingers past the launch. */
const FLARE_RADIUS = 30, FLARE_COLOR = [1.6, 0.18, 0.1], FLARE_LINGER = 0.6, FLARE_SEGMENTS = 24;
/** Trails at once (the raid's most fighters out), points along each, how often one is laid, and its width at the fighter. */
const TRAILS = 8, POINTS = 18, LAY_EVERY = 0.05, WIDTH = 1.6;
const TRAIL_COLOR = [1.5, 0.75, 0.5];

const glow = () => new THREE.MeshBasicMaterial({
  vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
});

function flareMesh() {
  const positions = [0, 0, 0], colors = [...FLARE_COLOR], index = [];
  for (let i = 0; i < FLARE_SEGMENTS; i++) {
    const a = (i / FLARE_SEGMENTS) * Math.PI * 2;
    positions.push(Math.cos(a) * FLARE_RADIUS, Math.sin(a) * FLARE_RADIUS, 0);
    colors.push(0, 0, 0);
    index.push(0, 1 + i, 1 + ((i + 1) % FLARE_SEGMENTS));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, glow());
  mesh.name = 'bayflare';
  mesh.visible = false;
  return mesh;
}

function trailMesh() {
  const geometry = new THREE.BufferGeometry();
  const attribute = () => new THREE.BufferAttribute(new Float32Array(TRAILS * POINTS * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute());
  geometry.setAttribute('color', attribute());
  const index = [];
  for (let t = 0; t < TRAILS; t++) {
    for (let i = 0; i + 1 < POINTS; i++) {
      const v = (t * POINTS + i) * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, glow());
  mesh.name = 'launchtrails';
  mesh.frustumCulled = false; // its vertices move every frame
  mesh.visible = false;
  return mesh;
}

/** The view of `sim`'s scramble, under `root`: `handle(ev)` each event, `sync(dt, camera)` each frame. */
export function createScramble(sim, root, poseOf) {
  const flare = flareMesh(), trails = trailMesh();
  root.add(flare, trails);
  let flareLeft = 0, flareOn = null;
  const flareAt = new THREE.Vector3(), turn = new THREE.Quaternion();
  const slots = Array.from({ length: TRAILS }, () => ({ ship: null, points: Array.from({ length: POINTS }, () => new THREE.Vector3()), clock: 0 }));
  const along = new THREE.Vector3(), side = new THREE.Vector3(), eye = new THREE.Vector3(), from = new THREE.Vector3();
  const fresh = (e) => e.alive && sim.time - e.scrambled < TRAIL_TIME;

  /** Lay slot `t`'s ribbon, `fade` bright, from its points, the fighter's first. */
  function ribbon(t, fade, camera) {
    const positions = trails.geometry.attributes.position.array, colors = trails.geometry.attributes.color.array, pts = slots[t].points;
    eye.setFromMatrixPosition(camera.matrixWorld);
    for (let i = 0; i < POINTS; i++) {
      const p = pts[i], k = 1 - i / (POINTS - 1);
      along.subVectors(pts[Math.max(0, i - 1)], pts[Math.min(POINTS - 1, i + 1)]);
      side.subVectors(eye, p).cross(along).normalize().multiplyScalar(WIDTH * k);
      const v = (t * POINTS + i) * 6, light = fade * k;
      positions[v] = p.x + side.x; positions[v + 1] = p.y + side.y; positions[v + 2] = p.z + side.z;
      positions[v + 3] = p.x - side.x; positions[v + 4] = p.y - side.y; positions[v + 5] = p.z - side.z;
      for (let c = 0; c < 6; c++) colors[v + c] = TRAIL_COLOR[c % 3] * light;
    }
  }

  return {
    handle(ev) {
      if (ev.type !== 'bayFlare') return;
      flareOn = sim.capitals.find((c) => c.id === ev.capital) ?? null;
      if (!flareOn) return;
      flareAt.copy(ev.pos).sub(flareOn.flight.position).applyQuaternion(turn.copy(flareOn.flight.quaternion).invert()); // it rides with the ship
      flareLeft = FLARE_TIME + FLARE_LINGER;
    },
    sync(dt, camera) {
      flareLeft = Math.max(0, flareLeft - dt);
      flare.visible = flareLeft > 0 && flareOn.alive;
      if (flare.visible) {
        flare.position.copy(flareAt).applyQuaternion(flareOn.flight.quaternion).add(flareOn.flight.position);
        flare.quaternion.copy(camera.quaternion);
        eye.setFromMatrixPosition(camera.matrixWorld);
        flare.position.addScaledVector(eye.sub(flare.position).normalize(), FLARE_RADIUS * 0.6); // out of the mouth, so the hull does not clip it
        const beat = 0.65 + 0.35 * Math.sin((FLARE_TIME + FLARE_LINGER - flareLeft) * 9); // a warning's pulse, not a strobe
        flare.scale.setScalar(beat * Math.min(1, flareLeft / FLARE_LINGER));
      }
      for (const e of sim.enemies) { // a new one takes a free slot
        if (!fresh(e) || slots.some((s) => s.ship === e)) continue;
        const slot = slots.find((s) => !s.ship);
        if (!slot) break;
        slot.ship = e;
        slot.clock = 0;
        for (const p of slot.points) p.copy(poseOf(e).position);
      }
      let any = false;
      slots.forEach((slot, t) => {
        const e = slot.ship;
        if (e && !fresh(e)) slot.ship = null;
        if (!slot.ship) {
          trails.geometry.attributes.color.array.fill(0, t * POINTS * 6, (t + 1) * POINTS * 6);
          return;
        }
        any = true;
        slot.clock += dt;
        from.copy(poseOf(e).position);
        if (slot.clock >= LAY_EVERY) {
          slot.clock = 0;
          for (let i = POINTS - 1; i > 1; i--) slot.points[i].copy(slot.points[i - 1]);
          slot.points[1].copy(from);
        }
        slot.points[0].copy(from);
        ribbon(t, Math.min(1, TRAIL_TIME - (sim.time - e.scrambled)), camera);
      });
      trails.visible = any;
      if (any) {
        trails.geometry.attributes.position.needsUpdate = true;
        trails.geometry.attributes.color.needsUpdate = true;
      }
    },
  };
}
