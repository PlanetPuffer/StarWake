// A raid's finisher, seen (the capital raid design, §4; its rules: sim/finisher.js): the lane of light through the
// Meridian's three rings, the arcs that crawl round them and the flash across a ring's plane; the columns of flame
// round the Bastion's forge; and a glow on each coupling or the forge, so what to hit is plain. Five meshes, a draw
// each, built with the view (so compiled with it) and hidden while there is nothing to show; nothing is made after.
import * as THREE from 'three';
import { COLUMN, COLUMNS, FLASH_GLOW, LANE_END, columnState, lanePoint } from '../sim/finisher.js';
import { MERIDIAN } from '../gen/capitalplan.js';

const RINGS = MERIDIAN.rings;
/** The lane: its steps, width, colour and the pulses that run along it. */
const LANE_STEPS = 168, LANE_SIDES = 6, LANE_WIDTH = 1.5, LANE_COLOR = [2.0, 1.3, 0.5], PULSE_APART = 90, PULSE_SPEED = 120;
/** A ring's arcs: segments round each, how wide, how far they stray, and how often they jump. */
const ARC_SEGMENTS = 72, ARC_WIDTH = 2.2, ARC_STRAY = 9, ARC_EVERY = 0.07;
const ARC_COLOR = [0.45, 0.8, 1.4];
/** A flash across a ring's plane lasts this long. */
const FLASH_TIME = 0.4;
const FLAME_COLOR = new THREE.Color(0.85, 0.24, 0.03), WARN_COLOR = new THREE.Color(0.7, 0.12, 0.02);
/** The glow round a coupling or the forge, as a share of its radius. */
const HALO = 1.25;

const additive = (more) => new THREE.MeshBasicMaterial({
  transparent: true, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, ...more,
});

function laneMesh() {
  const curve = new THREE.Curve();
  curve.getPoint = (t, out = new THREE.Vector3()) => lanePoint((t * 2 - 1) * LANE_END, out);
  const geometry = new THREE.TubeGeometry(curve, LANE_STEPS, LANE_WIDTH, LANE_SIDES);
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geometry, additive({ vertexColors: true }));
  mesh.name = 'finisherlane';
  return mesh;
}

function arcMesh() {
  const geometry = new THREE.BufferGeometry();
  const attribute = () => new THREE.BufferAttribute(new Float32Array(RINGS.length * (ARC_SEGMENTS + 1) * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute());
  geometry.setAttribute('color', attribute());
  const index = [];
  for (let r = 0; r < RINGS.length; r++) {
    for (let i = 0; i < ARC_SEGMENTS; i++) {
      const v = (r * (ARC_SEGMENTS + 1) + i) * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  geometry.setIndex(index);
  const mesh = new THREE.Mesh(geometry, additive({ vertexColors: true }));
  mesh.name = 'finisherarcs';
  mesh.frustumCulled = false; // its vertices move
  return mesh;
}

function columnMesh() {
  const height = COLUMN.top - COLUMN.foot;
  const geometry = new THREE.CylinderGeometry(0.8, 1, height, 14, 6, true).translate(0, height / 2, 0);
  const at = geometry.attributes.position, colors = new Float32Array(at.count * 3);
  for (let i = 0; i < at.count; i++) colors.fill(1 - 0.75 * (at.getY(i) / height), 3 * i, 3 * i + 3); // bright at its foot
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mesh = new THREE.InstancedMesh(geometry, additive({ vertexColors: true, opacity: 0.45, side: THREE.FrontSide }), COLUMNS.length);
  mesh.name = 'finishercolumns';
  mesh.setColorAt(0, FLAME_COLOR); // its colours' buffer made before the compile
  mesh.frustumCulled = false;
  return mesh;
}

/** The view of `sim`'s finisher under `root`: `handle(ev)` each event, `sync(dt)` each frame. */
export function createFinisherView(sim, root) {
  const lane = laneMesh(), arcs = arcMesh(), columns = columnMesh();
  const flash = new THREE.Mesh(new THREE.CircleGeometry(1, 64), additive({ color: 0x6fb8ff, opacity: 0 }));
  flash.name = 'finisherflash';
  const halos = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), additive({ opacity: 0.12 }), RINGS.length);
  halos.name = 'finisherhalos';
  halos.setColorAt(0, FLAME_COLOR);
  halos.frustumCulled = false;
  const ship = new THREE.Group(); // in the capital's frame
  ship.name = 'finisher';
  ship.add(lane, arcs, flash, columns);
  root.add(ship, halos);
  ship.visible = false;
  halos.visible = false;

  let time = 0, arcClock = 0, flashLeft = 0, flashRing = 0, seed = 1;
  const stray = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; }; // show only: its own, so no draw of the sim's moves
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), turn = new THREE.Quaternion(), color = new THREE.Color();

  function lightLane() {
    const colors = lane.geometry.attributes.color.array, per = LANE_SIDES + 1;
    for (let i = 0; i <= LANE_STEPS; i++) {
      const z = ((i / LANE_STEPS) * 2 - 1) * LANE_END;
      const wave = (((Math.abs(z) + time * PULSE_SPEED) % PULSE_APART) / PULSE_APART); // pulses run in from both ends
      const light = 0.3 + 0.7 * wave ** 3;
      for (let k = 0; k < per * 3; k++) colors[i * per * 3 + k] = LANE_COLOR[k % 3] * light;
    }
    lane.geometry.attributes.color.needsUpdate = true;
  }

  function crackle(f) {
    const positions = arcs.geometry.attributes.position.array, colors = arcs.geometry.attributes.color.array;
    RINGS.forEach((ring, r) => {
      const glowing = r === f.ring && f.flash < FLASH_GLOW;
      const side = ring.half + 1.5;
      for (let i = 0; i <= ARC_SEGMENTS; i++) {
        const a = (i / ARC_SEGMENTS) * Math.PI * 2;
        const radius = ring.inner - 3 + stray() * ARC_STRAY * (glowing ? 1.8 : 1), along = ring.z + stray() * side;
        const light = f.broken[r] ? 0 : glowing ? 1.5 : Math.max(0, 0.45 + stray() * 0.6);
        const v = (r * (ARC_SEGMENTS + 1) + i) * 6, width = ARC_WIDTH * (glowing ? 2 : 1);
        for (let e = 0; e < 2; e++) {
          const reach = radius - e * width;
          positions[v + 3 * e] = Math.cos(a) * reach;
          positions[v + 3 * e + 1] = Math.sin(a) * reach;
          positions[v + 3 * e + 2] = along;
          for (let c = 0; c < 3; c++) colors[v + 3 * e + c] = ARC_COLOR[c] * light;
        }
      }
    });
    arcs.geometry.attributes.position.needsUpdate = true;
    arcs.geometry.attributes.color.needsUpdate = true;
  }

  return {
    handle(ev) {
      if (ev.type !== 'ringFlash') return;
      flashLeft = FLASH_TIME;
      flashRing = ev.ring;
    },
    sync(dt) {
      const f = sim.finisher;
      const on = Boolean(f) && !f.over;
      ship.visible = on;
      halos.visible = on;
      if (!on) return;
      time += dt;
      const { cap } = f, rings = f.kind === 'rings';
      ship.position.copy(cap.flight.position);
      ship.quaternion.copy(cap.flight.quaternion);
      lane.visible = arcs.visible = rings;
      columns.visible = !rings;
      flashLeft = Math.max(0, flashLeft - dt);
      flash.visible = rings && flashLeft > 0;
      if (rings) {
        lightLane();
        arcClock -= dt;
        if (arcClock <= 0) {
          arcClock = ARC_EVERY;
          crackle(f);
        }
        if (flash.visible) {
          flash.position.set(0, 0, RINGS[flashRing].z);
          flash.scale.setScalar(RINGS[flashRing].inner);
          flash.material.opacity = 0.22 * (flashLeft / FLASH_TIME);
        }
      } else {
        COLUMNS.forEach(([x, z], i) => {
          const state = columnState(i, f.time), wide = state === 'fire' ? COLUMN.radius : state === 'glow' ? COLUMN.radius * 0.3 : 0;
          const lick = state === 'fire' ? 1 + 0.12 * Math.sin(time * 23 + i * 2.1) : 1;
          columns.setMatrixAt(i, matrix.compose(position.set(x, COLUMN.foot, z), turn.identity(), scale.set(wide * lick, 1, wide * lick)));
          columns.setColorAt(i, state === 'fire' ? FLAME_COLOR : WARN_COLOR);
        });
        columns.instanceMatrix.needsUpdate = true;
        columns.instanceColor.needsUpdate = true;
      }
      let n = 0;
      for (const part of f.parts) {
        if (!part.alive) continue;
        const beat = 1 + 0.12 * Math.sin(time * 6);
        halos.setMatrixAt(n, matrix.compose(part.flight.position, turn.identity(), scale.setScalar(part.radius * HALO * beat)));
        halos.setColorAt(n, color.copy(rings ? LANE_HALO : FLAME_COLOR));
        n++;
      }
      halos.count = n;
      halos.instanceMatrix.needsUpdate = true;
      if (n) halos.instanceColor.needsUpdate = true;
    },
  };
}

const LANE_HALO = new THREE.Color(...LANE_COLOR);
