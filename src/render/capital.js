// How a capital ship is drawn (see sim/capital.js and gen/capitalplan.js): its hull built from the very solids it
// collides as (a box as a box, a cylinder as a cylinder, a ring as a ring), so every gap drawn is a gap to fly through,
// merged into one geometry painted by vertex colour (ivory hull, darker trim, azure stripes, dark hangar bays), and
// its lights (engine mouths, bay lamps, windows) merged into a second: two draw calls a ship. Its round parts get
// fewer sides and it loses its windows at low quality. It arrives from hyperspace as other ships do, at its size: drawn
// sliding in along its heading from CAPITAL_SLIDE behind its spot, braking hard into it, streaks of light laid along
// the way its stern and ring tips came, and flashes along its length as it arrives.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAPITAL_ARRIVAL } from '../sim/capital.js';
import { slideShare } from './arrival.js';

const GLOW_BOOST = 2.2;
const SIDES = { high: 64, low: 24 }; // a round part's sides
const STREAK_RADIUS = 30;            // its streaks are laid as a ship of this radius lays one
const FLASH_RADIUS = 50;             // and it arrives with flashes this size, at its nose, middle and stern
const SECTION_SCORCH = 0.4;          // a broken capital's sections are its colours darkened by fire this much
const _back = new THREE.Vector3();
const _p = new THREE.Vector3();

/** How far behind its spot a capital ship of `length` is drawn with `left` seconds of its arrival to go. */
export const capitalSlide = (left, length) => 3 * length * slideShare(left, CAPITAL_ARRIVAL);

/** Paint every vertex of `g` `color`. */
function paint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

/** Turn `g`'s faces inside out (its normals and winding), for a ring's inner face, lit from its hole. */
function inward(g) {
  const idx = g.index.array;
  for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const n = g.attributes.normal.array;
  for (let i = 0; i < n.length; i++) n[i] = -n[i];
  return g;
}

/** Place `g` as a solid of the plan sits: turned by its turn, at its centre. */
function seat(g, spec) {
  if (spec.turn) g.applyQuaternion(spec.turn);
  return g.translate(...spec.center);
}

/** A round part along z: a cylinder `radius` round and `half` long either way, open at its ends unless `capped`. */
const tube = (radius, half, sides, capped = true) => new THREE.CylinderGeometry(radius, radius, 2 * half, sides, 1, !capped).rotateX(Math.PI / 2);

/** The geometries a solid is drawn as, each painted. */
function solidPieces(spec, sides, colors) {
  const color = { core: colors.bay, spoke: colors.trim, engine: colors.trim, nozzle: colors.trim, bridge: colors.trim }[spec.part] ?? colors.hull;
  if (spec.type === 'box') return [seat(paint(new THREE.BoxGeometry(2 * spec.half[0], 2 * spec.half[1], 2 * spec.half[2]), color), spec)];
  if (spec.type === 'cylinder') return [seat(paint(tube(spec.radius, spec.half, sides), color), spec)];
  const { inner, outer, half } = spec;
  return [
    paint(tube(outer, half, sides, false), color),
    paint(inward(tube(inner, half, sides, false)), colors.trim),
    paint(new THREE.RingGeometry(inner, outer, sides).translate(0, 0, half), color),
    paint(new THREE.RingGeometry(inner, outer, sides).rotateY(Math.PI).translate(0, 0, -half), color),
  ].map((g) => seat(g, spec));
}

/** The azure stripes: along the spine's back and flanks, round each ring and round the prow, laid just proud of the hull. */
function stripePieces(plan, sides, colors) {
  const c = colors.stripe, out = [];
  const band = (center, half) => out.push(paint(new THREE.BoxGeometry(2 * half[0], 2 * half[1], 2 * half[2]), c).translate(...center));
  band([0, 25.2, 5], [3, 0.3, 225]); // down its back
  for (const x of [-40.2, 40.2]) {
    band([x, 11, -190], [0.3, 2.5, 30]); // the fore block's flanks
    band([x, 11, 195], [0.3, 2.5, 35]);  // the aft block's
    band([x, 23.2, -75], [0.3, 1.2, 65]); // the bay sections' lintels
    band([x, 23.2, 75], [0.3, 1.2, 65]);
  }
  for (const r of plan.rings) out.push(paint(tube(r.outer + 0.3, 2.5, sides, false), c).translate(0, 0, r.z));
  const prow = plan.solids.find((s) => s.part === 'prow');
  out.push(paint(tube(prow.radius + 0.3, 3, sides, false), c).translate(prow.center[0], prow.center[1], prow.center[2] - prow.half + 12));
  return out;
}

/** Its lights: each engine's mouth, a lamp over each hangar slot, and (at high quality) rows of windows. */
function lightPieces(plan, quality, sides, colors) {
  const out = [];
  for (const e of plan.engines) out.push(paint(new THREE.CircleGeometry(e.radius, sides), colors.engine).translate(e.pos[0], e.pos[1], e.pos[2] + 0.2));
  for (const b of plan.bays) {
    const [x, y, z] = b.center, [hx, hy, hz] = b.half, edge = x + b.open[0] * hx;
    out.push(paint(new THREE.BoxGeometry(1, 0.8, 2 * hz - 4), colors.stripe).translate(edge - b.open[0] * 1, y + hy - 0.6, z)); // its lamp, along the top of the opening
    out.push(paint(new THREE.BoxGeometry(0.4, 2 * hy - 6, 2 * hz - 6), colors.bayGlow).translate(x - b.open[0] * (hx - 0.3), y, z)); // its back wall's glow, dim at the far end of the slot
  }
  if (quality === 'high') {
    for (const x of [-40.25, 40.25]) for (const zs of [[-214, -166], [164, 226]]) {
      for (let z = zs[0]; z <= zs[1]; z += 4) out.push(paint(new THREE.BoxGeometry(0.2, 1, 1.6), 0xfff4d8).translate(x, 2, z));
    }
    for (let z = 174; z <= 206; z += 4) for (const x of [-12.25, 12.25]) out.push(paint(new THREE.BoxGeometry(0.2, 1.4, 2.4), 0xfff4d8).translate(x, 48, z)); // the bridge's
  }
  return out;
}

/**
 * A capital ship's mesh from its plan at `quality` ('high' or 'low'), painted in `colors` (its side's, see
 * gen/capitalplan.js capitalPaint): its hull and its lights, two meshes.
 */
export function buildCapitalMesh(plan, quality = 'high', colors = plan.colors) {
  const sides = SIDES[quality] ?? SIDES.high;
  const hull = mergeGeometries([...plan.solids.flatMap((s) => solidPieces(s, sides, colors)), ...stripePieces(plan, sides, colors)]);
  const lights = mergeGeometries(lightPieces(plan, quality, sides, colors));
  const group = new THREE.Group();
  group.name = 'capital';
  group.add(new THREE.Mesh(hull, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 })));
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  glow.color.setScalar(GLOW_BOOST);
  group.add(new THREE.Mesh(lights, glow));
  return group;
}

/**
 * A broken capital's section (see sim/capitalbreak.js) from its `solids` (about its own middle) at `quality`: those
 * solids drawn as on the whole ship, in `colors` darkened by fire, its stripes and lights gone, in `material` (a
 * vertex-coloured one). One mesh.
 */
export function buildSectionMesh(solids, colors, material, quality = 'high') {
  const sides = SIDES[quality] ?? SIDES.high;
  const burnt = Object.fromEntries(Object.entries(colors).map(([k, c]) => [k, new THREE.Color(c).multiplyScalar(SECTION_SCORCH).getHex()]));
  const mesh = new THREE.Mesh(mergeGeometries(solids.flatMap((s) => solidPieces(s, sides, burnt))), material);
  mesh.name = 'section';
  return mesh;
}

/**
 * The sector's capital ships under `root`, interpolated between steps as the actors are. `effects` lays their
 * arrivals' streaks and flashes. `beforeStep()` before each sim step; `sync(alpha, quality)` each frame; `handle(ev)`
 * for the sim's events; `dispose()`.
 */
export function createCapitals(sim, root, effects) {
  const drawn = new Map();
  function add(cap, quality) {
    const mesh = buildCapitalMesh(cap.plan, quality, cap.colors);
    root.add(mesh);
    drawn.set(cap.id, {
      cap, mesh, prevPos: cap.flight.position.clone(), prevQuat: cap.flight.quaternion.clone(), prevArrival: cap.arrival,
      streaks: null, carry: [0, 0, 0],
    });
  }
  function remove(d) {
    root.remove(d.mesh);
    d.mesh.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    drawn.delete(d.cap.id);
  }
  /** Where along its length its streaks are laid: its stern, and its middle ring's tips port and starboard. */
  const tails = (cap) => {
    const r = cap.plan.rings[1].outer, s = cap.plan.length / 2;
    return [[0, 0, s], [r, 0, 0], [-r, 0, 0]];
  };
  return {
    beforeStep() {
      for (const d of drawn.values()) {
        d.prevPos.copy(d.cap.flight.position);
        d.prevQuat.copy(d.cap.flight.quaternion);
        d.prevArrival = d.cap.arrival;
      }
    },
    sync(alpha, quality) {
      for (const cap of sim.capitals) if (!drawn.has(cap.id)) add(cap, quality);
      for (const d of drawn.values()) if (!d.cap.alive) remove(d); // broken up: its sections are drawn in its place (see capitalfight.js)
      for (const d of drawn.values()) {
        const { cap, mesh } = d;
        mesh.position.lerpVectors(d.prevPos, cap.flight.position, alpha);
        mesh.quaternion.slerpQuaternions(d.prevQuat, cap.flight.quaternion, alpha);
        const left = d.prevArrival + (cap.arrival - d.prevArrival) * alpha, back = capitalSlide(left, cap.plan.length);
        if (back <= 0) {
          d.streaks = null;
          continue;
        }
        _back.set(0, 0, 1).applyQuaternion(mesh.quaternion);
        mesh.position.addScaledVector(_back, back);
        const points = tails(cap).map((t) => _p.fromArray(t).applyQuaternion(mesh.quaternion).add(mesh.position).clone());
        if (d.streaks) points.forEach((p, i) => { d.carry[i] = effects.arrivalStreak(d.streaks[i], p, STREAK_RADIUS, d.carry[i], left / CAPITAL_ARRIVAL); });
        d.streaks = points;
      }
    },
    handle(ev) {
      if (ev.type !== 'capitalArrived') return;
      const d = drawn.get(ev.id);
      if (!d) return;
      for (const z of [-0.5, 0, 0.5]) {
        _p.set(0, 0, z * d.cap.plan.length).applyQuaternion(d.cap.flight.quaternion).add(ev.pos);
        effects.arrivalFlash(_p, FLASH_RADIUS);
      }
    },
    dispose() {
      for (const d of drawn.values()) remove(d);
    },
  };
}
