// A capital's finisher, seen (the capital raid design, §4 and §6; its rules: sim/finisher.js): the lane of light past
// the Meridian's three shells, the arcs that crawl along their edges and the flash across the slot under one's lip; the columns of flame
// round the Bastion's forge, with fires burning round its head; and a shell of light on each coupling or the forge, so
// what to hit is plain. The lane and the arcs fade as you near them, so the light ahead never hides what you shoot. On
// one not yours to take (your own capital falling, or its foe's last shells landing) only the arcs show.
// Five meshes, a draw each, built with the view (so compiled with it) and hidden while there is nothing to show; nothing
// is made after.
import * as THREE from 'three';
import { COLUMN, COLUMNS, FLASH_GLOW, LANE_END, columnState, lanePoint } from '../sim/finisher.js';
import { MERIDIAN } from '../gen/capitalplan.js';

const { shells: SHELLS, slot: SLOT } = MERIDIAN;
/** The lane: its steps, width, colour and the pulses that run along it. */
const LANE_STEPS = 168, LANE_SIDES = 6, LANE_WIDTH = 1.3, LANE_COLOR = [1.35, 0.85, 0.32], PULSE_APART = 90, PULSE_SPEED = 120;
/** A shell's arcs: segments along each's edge, how wide, how far they stray, and how often they jump. */
const ARC_SEGMENTS = 120, ARC_WIDTH = 1.3, ARC_STRAY = 8, ARC_EVERY = 0.07;
const ARC_COLOR = [0.32, 0.55, 1.0];
/** Bolts crawling along each edge, each this share of it long, this fast (edges a second). */
const BOLTS = 4, BOLT_SHARE = 0.12, BOLT_SPEED = 0.11;
/** Within this of its coupling an edge carries no bolt; two feed the coupling from either side, out to here. */
const CLEAR = 12, FEED = 70;
/** The lane and arcs are this faint right by you and full from this far off. */
const NEAR = 25, FAR = 260, NEAR_SHARE = 0.16;
export const nearShade = (distance) => NEAR_SHARE + (1 - NEAR_SHARE) * Math.min(1, Math.max(0, (distance - NEAR) / (FAR - NEAR)));
/** A flash across the slot lasts this long. */
const FLASH_TIME = 0.4;
const FLAME_COLOR = new THREE.Color(0.95, 0.28, 0.04), WARN_COLOR = new THREE.Color(0.75, 0.12, 0.02);
/** The fires round the forge's head: how many, how far out, how tall and wide, and where their feet are. */
export const FORGE_FIRES = 9;
const FIRE_OUT = 20, FIRE_TALL = 24, FIRE_WIDE = 6.5, FIRE_FOOT = 42;
/** The shell of light round a coupling or the forge, as a share of its radius. */
const HALO = 1.3;

/** The arcs stand at least this far off the shells' edges. */
const OFF = 2;
/** Each shell's edge in ARC_SEGMENTS even steps: `at` a point of it, `out` the way off the ship there, `around` how far that is from its coupling. */
const EDGES = SHELLS.map(({ edge, coupling }) => {
  const points = edge.map((p) => new THREE.Vector3(...p)), home = new THREE.Vector3(...coupling.pos), ends = [0];
  points.slice(1).forEach((p, i) => ends.push(ends[i] + p.distanceTo(points[i])));
  return Array.from({ length: ARC_SEGMENTS + 1 }, (_, i) => {
    const along = (i / ARC_SEGMENTS) * ends.at(-1), k = Math.min(points.length - 2, Math.max(0, ends.findIndex((e) => e > along) - 1)), t = (along - ends[k]) / (ends[k + 1] - ends[k]);
    const at = points[k].clone().lerp(points[k + 1], t);
    return { at, out: new THREE.Vector3(at.x, at.y, 0).normalize(), around: at.distanceTo(home) };
  });
});

const additive = (more) => new THREE.MeshBasicMaterial({
  transparent: true, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, ...more,
});

function laneMesh() {
  const curve = new THREE.Curve();
  curve.getPoint = (t, out = new THREE.Vector3()) => lanePoint(MERIDIAN, (t * 2 - 1) * LANE_END, out);
  const geometry = new THREE.TubeGeometry(curve, LANE_STEPS, LANE_WIDTH, LANE_SIDES);
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(geometry, additive({ vertexColors: true }));
  mesh.name = 'finisherlane';
  return mesh;
}

function arcMesh() {
  const geometry = new THREE.BufferGeometry();
  const attribute = () => new THREE.BufferAttribute(new Float32Array(SHELLS.length * (ARC_SEGMENTS + 1) * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute());
  geometry.setAttribute('color', attribute());
  const index = [];
  for (let r = 0; r < SHELLS.length; r++) {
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

/**
 * A column of flame: tongues of it rising, ragged at its edges and breaking up toward its top, hot at its foot. Its
 * instance's colour paints it, its instance's scale sets its width and height.
 */
const flameVertex = `
#include <common>
#include <color_pars_vertex>
uniform float uTime;
varying vec2 vUv;
varying vec3 vNormalV, vView;
varying float vSeed;
void main() {
  #include <color_vertex>
  vUv = uv;
  vSeed = float( gl_InstanceID ) * 1.7;
  vec3 p = position;
  p.xz *= 1.0 + 0.16 * sin( uTime * 9.0 + uv.y * 21.0 + uv.x * 12.566 + vSeed );
  vNormalV = normalize( normalMatrix * mat3( instanceMatrix ) * normal );
  vec4 mv = modelViewMatrix * instanceMatrix * vec4( p, 1.0 );
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const flameFragment = `
#include <common>
#include <color_pars_fragment>
uniform float uTime;
varying vec2 vUv;
varying vec3 vNormalV, vView;
varying float vSeed;
void main() {
  float a = vUv.x * 6.28318, up = vUv.y;
  // Three waves rising at their own speeds, round the column so no seam shows.
  float n = sin( a * 3.0 + up * 23.0 - uTime * 11.0 + vSeed ) + sin( a * 5.0 - up * 37.0 + uTime * 17.0 + vSeed * 2.0 ) * 0.7 + sin( a * 2.0 + up * 11.0 - uTime * 6.0 ) * 0.8;
  float tongue = smoothstep( -1.4 + 2.6 * up, 0.6 + 2.2 * up, n );
  float soft = smoothstep( 0.02, 0.75, abs( dot( normalize( vNormalV ), normalize( vView ) ) ) );
  float body = ( 0.2 + 0.8 * tongue ) * soft * ( 1.0 - smoothstep( 0.6, 1.0, up ) );
  vec3 hot = mix( vColor, vec3( 1.2, 0.85, 0.35 ), tongue * ( 1.0 - smoothstep( 0.0, 0.35, up ) ) );
  gl_FragColor = vec4( hot * body * 0.62, 1.0 );
  #include <colorspace_fragment>
}`;

function columnMesh() {
  const height = COLUMN.top - COLUMN.foot;
  const geometry = new THREE.CylinderGeometry(0.8, 1, height, 16, 12, true).translate(0, height / 2, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, vertexShader: flameVertex, fragmentShader: flameFragment,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, COLUMNS.length + FORGE_FIRES);
  mesh.name = 'finishercolumns';
  mesh.setColorAt(0, FLAME_COLOR); // its colours' buffer made before the compile
  mesh.frustumCulled = false;
  return mesh;
}

/** A shell of light seen only toward its edge, so what it marks shows through the middle, however near. */
function haloMesh() {
  const material = new THREE.ShaderMaterial({
    vertexShader: `
#include <common>
#include <color_pars_vertex>
varying vec3 vNormalV, vView;
void main() {
  #include <color_vertex>
  vNormalV = normalize( normalMatrix * mat3( instanceMatrix ) * normal );
  vec4 mv = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `
#include <common>
#include <color_pars_fragment>
varying vec3 vNormalV, vView;
void main() {
  float edge = 1.0 - clamp( abs( dot( normalize( vNormalV ), normalize( vView ) ) ), 0.0, 1.0 );
  gl_FragColor = vec4( vColor * ( 0.55 * edge * edge * edge ), 1.0 );
  #include <colorspace_fragment>
}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), material, SHELLS.length);
  mesh.name = 'finisherhalos';
  mesh.setColorAt(0, FLAME_COLOR);
  mesh.frustumCulled = false;
  return mesh;
}

/** The view of `sim`'s finisher under `root`: `handle(ev)` each event, `sync(dt, eye)` each frame (`eye` the camera's place). */
export function createFinisherView(sim, root) {
  const lane = laneMesh(), arcs = arcMesh(), columns = columnMesh();
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), additive({ color: 0x6fb8ff, opacity: 0 }));
  flash.name = 'finisherflash';
  const halos = haloMesh();
  const ship = new THREE.Group(); // in the capital's frame
  ship.name = 'finisher';
  ship.add(lane, arcs, flash, columns);
  root.add(ship, halos);
  ship.visible = false;
  halos.visible = false;

  let time = 0, arcClock = 0, flashLeft = 0, flashed = 0, seed = 1;
  const stray = () => { seed = (seed * 16807) % 2147483647; return (seed / 2147483647) * 2 - 1; }; // show only: its own, so no draw of the sim's moves
  const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3(), turn = new THREE.Quaternion(), color = new THREE.Color();

  const local = new THREE.Vector3(), spot = new THREE.Vector3(), back = new THREE.Quaternion(); // `local`: the eye in the ship's frame
  const lanePoints = Array.from({ length: LANE_STEPS + 1 }, (_, i) => lanePoint(MERIDIAN, ((i / LANE_STEPS) * 2 - 1) * LANE_END, new THREE.Vector3()));

  function lightLane() {
    const colors = lane.geometry.attributes.color.array, per = LANE_SIDES + 1;
    for (let i = 0; i <= LANE_STEPS; i++) {
      const z = ((i / LANE_STEPS) * 2 - 1) * LANE_END;
      const wave = (((Math.abs(z) + time * PULSE_SPEED) % PULSE_APART) / PULSE_APART); // pulses run in from both ends
      const light = (0.3 + 0.7 * wave ** 3) * nearShade(local.distanceTo(lanePoints[i]));
      for (let k = 0; k < per * 3; k++) colors[i * per * 3 + k] = LANE_COLOR[k % 3] * light;
    }
    lane.geometry.attributes.color.needsUpdate = true;
  }

  /**
   * How lit shell `s`'s edge is `share` of the way along it, `around` from its coupling: a few short bolts crawling along it,
   * none across the coupling, and two that feed it from either side.
   */
  function bolt(s, share, around) {
    if (around < CLEAR) return 0;
    if (around < FEED) return 0.55 + 0.45 * stray();
    const t = ((share - time * BOLT_SPEED * (s % 2 ? -1 : 1)) * BOLTS + s * 0.37) % 1;
    const into = (t + 1) % 1, long = BOLT_SHARE * BOLTS;
    return into < long ? Math.sin((into / long) * Math.PI) * (0.7 + 0.3 * stray()) : 0;
  }

  function crackle(f) {
    const positions = arcs.geometry.attributes.position.array, colors = arcs.geometry.attributes.color.array;
    EDGES.forEach((edge, s) => {
      const glowing = s === f.shell && f.flash < FLASH_GLOW;
      for (let i = 0; i <= ARC_SEGMENTS; i++) {
        const { at, out, around } = edge[i], fed = around < FEED ? around / FEED : 1; // a feeding bolt closes in on the coupling
        const lit = f.broken[s] ? 0 : glowing ? 1.2 : bolt(s, i / ARC_SEGMENTS, around), far = OFF + (1 + stray()) * 0.5 * ARC_STRAY * fed * (glowing ? 1.6 : 1);
        spot.copy(at).addScaledVector(out, far);
        const light = lit * (glowing ? Math.max(0.55, nearShade(local.distanceTo(spot))) : nearShade(local.distanceTo(spot)));
        const v = (s * (ARC_SEGMENTS + 1) + i) * 6, width = ARC_WIDTH * (glowing ? 2.2 : lit > 0 ? 1 : 0);
        for (let e = 0; e < 2; e++) {
          spot.addScaledVector(out, e * width).toArray(positions, v + 3 * e);
          for (let c = 0; c < 3; c++) colors[v + 3 * e + c] = ARC_COLOR[c] * light;
        }
      }
    });
    arcs.geometry.attributes.position.needsUpdate = true;
    arcs.geometry.attributes.color.needsUpdate = true;
  }

  return {
    handle(ev) {
      if (ev.type !== 'shellFlash') return;
      flashLeft = FLASH_TIME;
      flashed = ev.shell;
    },
    sync(dt, eye) {
      const f = sim.finisher;
      const on = Boolean(f) && (!f.over || f.over === 'guns'), open = on && f.flown && !f.over; // yours to take
      ship.visible = on;
      halos.visible = open;
      if (!on) return;
      time += dt;
      const { cap } = f, run = f.kind === 'shells';
      ship.position.copy(cap.flight.position);
      ship.quaternion.copy(cap.flight.quaternion);
      back.copy(ship.quaternion).invert();
      local.copy(eye ?? ship.position).sub(ship.position).applyQuaternion(back);
      arcs.visible = run;
      lane.visible = run && open;
      columns.visible = f.kind === 'forge' && open;
      flashLeft = Math.max(0, flashLeft - dt);
      flash.visible = run && flashLeft > 0;
      if (run) {
        if (open) lightLane();
        arcClock -= dt;
        if (arcClock <= 0) {
          arcClock = ARC_EVERY;
          crackle(f);
        }
        if (flash.visible) {
          flash.position.set((SLOT.x[0] + SLOT.x[1]) / 2, (SLOT.y[0] + SLOT.y[1]) / 2, SHELLS[flashed].coupling.pos[2]);
          flash.scale.set(SLOT.x[1] - SLOT.x[0], SLOT.y[1] - SLOT.y[0], 1);
          flash.material.opacity = 0.22 * (flashLeft / FLASH_TIME);
        }
      } else if (columns.visible) {
        columns.material.uniforms.uTime.value = time;
        COLUMNS.forEach(([x, z], i) => {
          const state = columnState(i, f.time), wide = state === 'fire' ? COLUMN.radius : state === 'glow' ? COLUMN.radius * 0.3 : 0;
          columns.setMatrixAt(i, matrix.compose(position.set(x, COLUMN.foot, z), turn.identity(), scale.set(wide, 1, wide)));
          columns.setColorAt(i, state === 'fire' ? FLAME_COLOR : WARN_COLOR);
        });
        // The forge's own fires, low round its head: no harm in them, and clear of the columns.
        const tall = FIRE_TALL / (COLUMN.top - COLUMN.foot);
        for (let k = 0; k < FORGE_FIRES; k++) {
          const a = (k / FORGE_FIRES) * Math.PI * 2, out = k === 0 ? 0 : FIRE_OUT, i = COLUMNS.length + k;
          const lick = 0.75 + 0.25 * Math.sin(time * 5.3 + k * 2.4);
          columns.setMatrixAt(i, matrix.compose(position.set(Math.cos(a) * out, FIRE_FOOT, Math.sin(a) * out), turn.identity(), scale.set(FIRE_WIDE, tall * lick * (k === 0 ? 1.5 : 1), FIRE_WIDE)));
          columns.setColorAt(i, FLAME_COLOR);
        }
        columns.instanceMatrix.needsUpdate = true;
        columns.instanceColor.needsUpdate = true;
      }
      let n = 0;
      for (const part of f.parts) {
        if (!part.alive) continue;
        const beat = 1 + 0.12 * Math.sin(time * 6);
        halos.setMatrixAt(n, matrix.compose(part.flight.position, turn.identity(), scale.setScalar(part.radius * HALO * beat)));
        halos.setColorAt(n, color.copy(run ? LANE_HALO : FLAME_COLOR));
        n++;
      }
      halos.count = n;
      halos.instanceMatrix.needsUpdate = true;
      if (n) halos.instanceColor.needsUpdate = true;
    },
  };
}

const LANE_HALO = new THREE.Color(1.7, 1.15, 0.45);
