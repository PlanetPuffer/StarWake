// The Hive-ark drawn (see gen/hiveplan.js): what capital.js draws of a design's own, for a living one. Its flesh is
// lumpy and ribbed over the plan's cylinders, violet patched with deep green; the old human hull shows along its back,
// with its plating broken and its mast snapped; dim aqua veins run over it and its maw glows. Besides: its tendrils
// trailing aft, swaying, and its maw's breath in its finisher. Show only.
import * as THREE from 'three';
import { BREATH, columnState } from '../sim/finisher.js';
import { HEART } from '../gen/hiveplan.js';

/** A lump's height as a share of the flesh's radius, and the ribs' spacing along the ship. */
const LUMP = 0.07, RIB_EVERY = 46, RIB = 0.07;
/** The flesh tapers over this at each of its ends, to the share of its radius its solid gives that end (`ends`, fore and aft). */
const END = 40;
/** Its veins and glows are drawn at these shares of their colour: the lights' material burns them up again. */
const VEIN = 0.2, THROAT = 0.3, SPOT = 0.45;

/** A fixed scatter in [0, 1) at (a, b): no stream, the same every build. */
const hash = (a, b) => {
  const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
/** Smooth noise on a lattice of `hash`, wrapping in `a` every `wrap`. */
function noise(a, b, wrap) {
  const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  const at = (x, y) => hash(((x % wrap) + wrap) % wrap, y);
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
}

/** The flesh's radius on cylinder `spec` at `angle` round it and `z` along the ship. */
function fleshRadius(spec, angle, z) {
  const [cx, , mid] = spec.center, from = mid - spec.half, to = mid + spec.half;
  const taper = Math.min(...[z - from, to - z].map((gap, end) => {
    const near = Math.min(1, Math.max(0, gap / END)), share = spec.ends[end];
    return share + (1 - share) * Math.sqrt(near * (2 - near));
  }));
  const lump = (noise((angle / (Math.PI * 2)) * 14, z / 34 + cx, 14) - 0.5) * 2 * LUMP;
  const rib = RIB * Math.max(0, Math.sin((z / RIB_EVERY) * Math.PI * 2)) ** 3;
  return spec.radius * taper * (1 + lump + rib);
}

/** A point on the flesh of `spec` at `angle` and `z`, `proud` off it. */
function onSkin(spec, angle, z, proud = 0) {
  const r = fleshRadius(spec, angle, z) + proud;
  return new THREE.Vector3(spec.center[0] + Math.cos(angle) * r, spec.center[1] + Math.sin(angle) * r, z);
}

/** A geometry of flat-coloured vertices as capital.js's pieces are: position, normal, colour and index. */
function painted(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) c.toArray(a, 3 * i);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

/** A cylinder of flesh: its side lumped and ribbed, its ends drawn in and closed. One geometry, in the ship's frame. */
export function fleshPieces(spec, sides, colors) {
  const [cx, cy, mid] = spec.center, length = 2 * spec.half, round = Math.max(16, sides), rows = Math.max(6, Math.round(length / (sides > 16 ? 9 : 18)));
  const pos = [], col = [], idx = [];
  const violet = new THREE.Color(colors.flesh), green = new THREE.Color(colors.fleshDeep), bone = new THREE.Color(colors.bone), c = new THREE.Color();
  for (let j = 0; j <= rows; j++) {
    const z = mid - spec.half + (length * j) / rows;
    const crest = Math.max(0, Math.sin((z / RIB_EVERY) * Math.PI * 2)) ** 6;
    for (let k = 0; k <= round; k++) {
      const angle = ((k % round) / round) * Math.PI * 2;
      pos.push(...onSkin(spec, angle, z).toArray());
      const patch = noise((angle / (Math.PI * 2)) * 6, z / 70 + cx * 0.1, 6);
      c.copy(violet).lerp(green, THREE.MathUtils.smoothstep(patch, 0.45, 0.62)).lerp(bone, 0.35 * crest);
      c.multiplyScalar(0.85 + 0.3 * noise((angle / (Math.PI * 2)) * 20, z / 16, 20));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let j = 0; j < rows; j++) for (let k = 0; k < round; k++) {
    const a = j * (round + 1) + k, b = a + round + 1;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  for (const [j, z, way] of [[0, mid - spec.half, -1], [rows, mid + spec.half, 1]]) {
    const centre = pos.length / 3, first = j * (round + 1);
    pos.push(cx, cy, z + way * 6);
    col.push(green.r * 0.7, green.g * 0.7, green.b * 0.7);
    for (let k = 0; k < round; k++) idx.push(centre, ...(way > 0 ? [first + k, first + k + 1] : [first + k + 1, first + k]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return [g];
}

/** The maw's ring, drawn rounded: its teeth are its plan's own (see HIVE_DETAIL.structure). */
export const lipsPieces = ({ center, inner, outer }, sides, colors) => [
  painted(new THREE.TorusGeometry((inner + outer) / 2, (outer - inner) / 2, 10, Math.max(20, sides)).translate(...center), colors.flesh),
];

const flesh = (plan) => plan.solids.filter((s) => s.part === 'flesh');

/** A tube through `points`, `girth` round, in `color`. */
const cord = (points, girth, color, sides = 5) => painted(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 3, girth, sides), color);

/** The veins: a few wandering along each of the broad cylinders of flesh, branching once. */
function veins(plan, quality) {
  const out = [], color = new THREE.Color(plan.colors.vein).multiplyScalar(VEIN), step = quality === 'high' ? 16 : 28;
  flesh(plan).forEach((spec, f) => {
    if (spec.radius < 90) return;
    for (let v = 0; v < 6; v++) {
      const points = [], base = (v / 6) * Math.PI * 2 + hash(f, v);
      for (let z = spec.center[2] - spec.half + 30; z <= spec.center[2] + spec.half - 30; z += step) {
        points.push(onSkin(spec, base + 0.35 * (noise(z / 45, f * 7 + v, 1000) - 0.5) * 2, z, 0.3));
      }
      if (points.length > 2) out.push(cord(points, 0.9, color, 4));
    }
  });
  return out;
}

export const HIVE_DETAIL = {
  /** The old hull's own stripe, faded, along its back. */
  markings(plan, sides, batch, colors) {
    const hull = plan.solids.find((s) => s.part === 'oldhull'), c = new THREE.Color(colors.stripe);
    const [, y, z] = hull.center, [, hy, hz] = hull.half;
    batch.add(new THREE.Vector3(0, y + hy + 0.6, z - 60), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), hz - 90, 5, c);
    return [];
  },

  /** Broken plating on the old hull's back, its mast snapped, and the teeth round the maw. */
  structure(plan, quality, sides, colors) {
    const out = [], high = quality === 'high';
    const hull = plan.solids.find((s) => s.part === 'oldhull'), top = hull.center[1] + hull.half[1];
    for (let k = 0; k < (high ? 26 : 10); k++) { // plates sprung loose, at all angles
      const g = new THREE.BoxGeometry(8 + 12 * hash(k, 1), 1.2, 10 + 16 * hash(k, 2));
      g.rotateZ((hash(k, 3) - 0.5) * 0.9).rotateX((hash(k, 4) - 0.5) * 0.7);
      g.translate((hash(k, 5) - 0.5) * 80, top + 1 + 3 * hash(k, 6), -330 + 640 * hash(k, 7));
      out.push(painted(g, k % 3 ? colors.trim : colors.hull));
    }
    const bridge = plan.solids.find((s) => s.part === 'bridge'), roof = bridge.center[1] + bridge.half[1], bz = bridge.center[2];
    out.push(cord([new THREE.Vector3(0, roof, bz), new THREE.Vector3(0, roof + 26, bz + 2)], 1.6, colors.trim));
    out.push(cord([new THREE.Vector3(0, roof + 26, bz + 2), new THREE.Vector3(19, roof + 15, bz + 7), new THREE.Vector3(33, roof - 2, bz + 9)], 1.1, colors.trim)); // and its top hanging
    const lips = plan.solids.find((s) => s.part === 'lips'), [mx, my, mz] = lips.center, front = mz - lips.half;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, r = lips.inner + 5, long = 16 + 8 * hash(k, 9);
      const g = new THREE.ConeGeometry(3.2, long, 6).rotateX(-Math.PI / 2).rotateY(-Math.cos(a) * 0.3).rotateX(Math.sin(a) * 0.3);
      g.translate(mx + Math.cos(a) * r, my + Math.sin(a) * r, front - long * 0.3);
      out.push(painted(g, colors.bone));
    }
    // Knots of growth over the old hull's sides, where the flesh climbs it.
    for (const spec of flesh(plan).filter((s) => s.radius >= 90)) {
      for (let k = 0; k < (high ? 14 : 5); k++) {
        const z = spec.center[2] + (hash(k, spec.radius) - 0.5) * 2 * (spec.half - 30);
        const angle = Math.PI / 2 + (k % 2 ? 1 : -1) * (0.45 + 0.35 * hash(k, 11));
        const g = new THREE.IcosahedronGeometry(6 + 8 * hash(k, 12), 1);
        g.setIndex([...Array(g.attributes.position.count).keys()]); // indexed, as every other piece
        g.translate(...onSkin(spec, angle, z, -2).toArray());
        out.push(painted(g, k % 3 ? colors.flesh : colors.fleshDeep));
      }
    }
    return out;
  },

  /** Its veins, the glow down its throat and in its maw's slot, and a few glowing spots along its flanks. */
  lights(plan, sides, colors) {
    const out = veins(plan, sides > 16 ? 'high' : 'low');
    const glow = (share) => new THREE.Color(colors.vein).multiplyScalar(share);
    out.push(painted(new THREE.RingGeometry(10, 26, sides).rotateY(Math.PI).translate(HEART[0], HEART[1], -361), glow(THROAT)));
    out.push(painted(new THREE.TorusGeometry(34, 1.2, 6, sides).translate(HEART[0], HEART[1], -385), glow(THROAT)));
    for (const spec of flesh(plan).filter((s) => s.center[0] !== 0)) {
      const side = Math.sign(spec.center[0]), angle = side > 0 ? 0.55 : Math.PI - 0.55;
      for (const z of [-150, 0, 150]) out.push(painted(new THREE.SphereGeometry(3.5, 8, 6).translate(...onSkin(spec, angle, z, -1).toArray()), glow(SPOT)));
    }
    return out;
  },

  /** A marker each on its snapped mast and its stern. */
  lamps(plan) {
    const bridge = plan.solids.find((s) => s.part === 'bridge');
    return [[0, bridge.center[1] + bridge.half[1] + 27, bridge.center[2] + 2], [0, 62, 405]];
  },
};

// --- What moves ------------------------------------------------------------------------------------------------------

/** How many tendrils trail aft, how long (from and to), and how far their tips sway. */
const TENDRILS = 11, TRAIL = [90, 190], SWAY = 16;

/** Its tendrils, one mesh of its own, swaying from their roots out (on the GPU): `uniforms.uSway` its time. */
export function buildTendrils(plan, quality) {
  const violet = new THREE.Color(plan.colors.flesh), green = new THREE.Color(plan.colors.fleshDeep);
  const pieces = [], n = quality === 'high' ? TENDRILS : 7;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + hash(k, 20) * 0.5, r = 28 + 42 * hash(k, 21), long = TRAIL[0] + (TRAIL[1] - TRAIL[0]) * hash(k, 22);
    const from = new THREE.Vector3(Math.cos(a) * r, -10 + Math.sin(a) * r, 385);
    const points = [0, 0.25, 0.5, 0.75, 1].map((t) => new THREE.Vector3(from.x * (1 + 0.3 * t), from.y - 26 * t * t, from.z + long * t));
    const curve = new THREE.CatmullRomCurve3(points), segments = quality === 'high' ? 20 : 10, round = 5;
    const g = new THREE.TubeGeometry(curve, segments, 1, round);
    const pos = g.attributes.position, along = new Float32Array(2 * pos.count), at = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const t = Math.floor(i / (round + 1)) / segments;
      curve.getPointAt(t, at);
      const girth = 6 * (1 - t) + 0.8;
      pos.setXYZ(i, at.x + (pos.getX(i) - at.x) * girth, at.y + (pos.getY(i) - at.y) * girth, at.z + (pos.getZ(i) - at.z) * girth);
      along.set([t, k * 1.7], 2 * i);
    }
    g.setAttribute('aAlong', new THREE.BufferAttribute(along, 2));
    painted(g, k % 2 ? violet : green);
    pieces.push(g);
  }
  return pieces;
}

/** The tendrils' material: the flesh's, swayed. */
export function tendrilMaterial() {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, emissive: new THREE.Color(0x1a1024) });
  const uSway = { value: 0 };
  material.userData.uSway = uSway;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSway = uSway;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aAlong;\nuniform float uSway;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float swung = aAlong.x * aAlong.x * ${SWAY.toFixed(1)};
  transformed.x += swung * sin( uSway * 0.55 + aAlong.y - aAlong.x * 3.0 );
  transformed.y += swung * 0.7 * sin( uSway * 0.43 + aAlong.y * 1.9 - aAlong.x * 2.4 );`);
  };
  return material;
}

/** The maw's breath, seen: a cone of murk out of its mouth, faint as it gathers. `set(time)` by the finisher's clock (null: none). */
export function createBreath(color) {
  const geometry = new THREE.CylinderGeometry(BREATH.radius * 0.55, BREATH.radius, BREATH.long, 20, 1, true).rotateX(Math.PI / 2);
  geometry.translate(HEART[0], HEART[1], BREATH.lips - BREATH.long / 2);
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }); // its near side only: from inside it, nothing
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'breath';
  mesh.visible = false;
  return {
    mesh,
    set(time) {
      const state = time === null ? null : columnState(0, time);
      mesh.visible = state !== null;
      material.opacity = state === 'fire' ? 0.11 : state === 'glow' ? 0.03 : 0;
    },
  };
}
