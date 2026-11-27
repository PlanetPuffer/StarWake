// How a capital ship is drawn (see sim/capital.js and gen/capitalplan.js): its hull built from the very solids it
// collides as (a box as a box, a cylinder as a cylinder, a ring as a ring), so every gap drawn is a gap to fly through,
// and the fittings on them, none standing more than a few units off a solid: plating and panel lines, ribs inside its
// rings and round its spokes, engine fins, antenna and sensor clusters, its guns (main batteries drawn over their own
// solids, point-defence mounts at their mount points) and azure markings at its scale. All of it is merged into one
// geometry painted by vertex colour; its lights (windows, engine mouths, bay lamps and glow, running lights, strip
// lights) into a second; its blinking marker lamps into a third: three draw calls a ship. At low quality its round
// parts get fewer sides and it has no windows, plating, panel lines or ribs. It arrives from hyperspace as other ships
// do, at its size: drawn sliding in along its heading from three lengths behind its spot, braking hard into it,
// streaks of light laid along the way its stern and ring tips came, and flashes along its length as it arrives.
// One carrying its parts (see sim/capitalraid.js) has its point-defence mounts bare, its live turrets drawn apart (see
// turrets.js); crippled, its marker lamps go dark and its lights burn low.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAPITAL_ARRIVAL } from '../sim/capital.js';
import { hullGap, hullOf } from '../sim/boss.js';
import { basis } from '../gen/capitalplan.js';
import { slideShare } from './arrival.js';

const GLOW_BOOST = 2.2;
const SIDES = { high: 64, low: 24 }; // a round part's sides
const STREAK_RADIUS = 50;            // its streaks are laid as a ship of this radius lays one
const FLASH_RADIUS = 80;             // and it arrives with flashes this size, at its nose, middle and stern
const SECTION_SCORCH = 0.4;          // a broken capital's sections are its colours darkened by fire this much
const CRIPPLED_LIGHTS = 0.2;         // a crippled capital's lights burn at this share, its lamps dark
/** Seconds between its marker lamps' flashes. */
export const CAPITAL_LAMP_PERIOD = 1.6;
const LAMP_FLASH = 0.25;             // seconds a flash takes to fade
const PLATE = { long: 22, wide: 14, seam: 0.6, proud: 0.5 }; // a hull plate's size, the seam either side, its rise
const PANEL_LINE = { every: 4, half: 0.4, proud: 0.8 };      // a dark panel line at every fourth plate seam
const WINDOW = { half: [0.8, 0.5], proud: 0.9, every: 4, lit: 0.72 }; // a window's half-sizes, rise, spacing, share lit
const MARK = 1;                      // markings and stripes stand this proud of the hull
const _back = new THREE.Vector3();
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

/** How far behind its spot a capital ship of `length` is drawn with `left` seconds of its arrival to go. */
export const capitalSlide = (left, length) => 3 * length * slideShare(left, CAPITAL_ARRIVAL);

/** How bright its marker lamps are (0.15 to 1) `time` seconds on: a flash at the start of each period, fading fast. */
export function lampPulse(time) {
  const into = time - Math.floor(time / CAPITAL_LAMP_PERIOD) * CAPITAL_LAMP_PERIOD;
  return 0.15 + 0.85 * Math.max(0, 1 - into / LAMP_FLASH) ** 2;
}

/** A fixed scatter in [0, 1) for the `i`th of something: no stream, the same every build. */
const hash = (i) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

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

/** Place `g` as a solid (or a fitting) of the plan sits: turned by its turn, at its centre. */
function seat(g, spec) {
  if (spec.turn) g.applyQuaternion(spec.turn);
  return g.translate(...spec.center);
}

/** A round part along z: a cylinder `radius` round and `half` long either way, open at its ends unless `capped`. */
const tube = (radius, half, sides, capped = true) => new THREE.CylinderGeometry(radius, radius, 2 * half, sides, 1, !capped).rotateX(Math.PI / 2);
const block = (hx, hy, hz) => new THREE.BoxGeometry(2 * hx, 2 * hy, 2 * hz);

/**
 * Flat quads, written straight into one geometry (no geometry each): for plating, panel lines, windows and markings,
 * thousands of them.
 */
function quadBatch() {
  const pos = [], nor = [], col = [], idx = [];
  return {
    count: 0,
    /** A quad centred at `c`, ±`hu` along `u` and ±`hv` along `v`, facing u × v, in colour `color`. */
    add(c, u, v, hu, hv, color) {
      _n.crossVectors(u, v);
      const base = pos.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(c.x + u.x * a * hu + v.x * b * hv, c.y + u.y * a * hu + v.y * b * hv, c.z + u.z * a * hu + v.z * b * hv);
        nor.push(_n.x, _n.y, _n.z);
        col.push(color.r, color.g, color.b);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      this.count++;
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      return g;
    },
  };
}

/** The geometries a solid is drawn as, each painted (a main battery's barrels as three gun tubes in their box). */
function solidPieces(spec, sides, colors) {
  const color = { core: colors.bay, spoke: colors.trim, engine: colors.trim, nozzle: colors.trim, bridge: colors.trim, turret: colors.gun }[spec.part] ?? colors.hull;
  if (spec.part === 'barrels') return barrelPieces(spec, sides, colors);
  if (spec.type === 'box') return [seat(paint(block(...spec.half), color), spec)];
  if (spec.type === 'cylinder') return [seat(paint(tube(spec.radius, spec.half, sides), color), spec)];
  const { inner, outer, half } = spec;
  return [
    paint(tube(outer, half, sides, false), color),
    paint(inward(tube(inner, half, sides, false)), colors.trim),
    paint(new THREE.RingGeometry(inner, outer, sides).translate(0, 0, half), color),
    paint(new THREE.RingGeometry(inner, outer, sides).rotateY(Math.PI).translate(0, 0, -half), color),
  ].map((g) => seat(g, spec));
}

/** A main battery's barrels, in their box's own frame (its y up from the hull, its z along the aim): a mantlet and three tubes. */
function barrelPieces(spec, sides, colors) {
  const [hx, hy, hz] = spec.half, r = hy * 0.8, round = Math.max(8, sides >> 2), out = [];
  out.push(paint(block(hx + 1, hy + 1, 4), colors.gun).translate(0, 0, -hz + 4)); // the mantlet, at the housing
  for (const x of [-(hx - r), 0, hx - r]) {
    out.push(paint(tube(r, hz, round), colors.gun).translate(x, 0, 0));
    out.push(paint(tube(r * 1.25, 1.5, round), colors.trim).translate(x, 0, hz - 1.5)); // its muzzle
  }
  return out.map((g) => seat(g, spec));
}

/** A main battery's housing's fittings, in the housing's own frame (its z up from the hull, its y along the aim): a barbette ring and a rangefinder. */
function turretFittings(spec, sides, colors) {
  return [
    paint(tube(spec.radius + 2, 1.5, sides, false), colors.trim).translate(0, 0, -spec.half + 1.5),
    paint(block(spec.radius * 0.55, 3, 2), colors.gun).translate(0, -spec.radius * 0.35, spec.half + 2),
  ].map((g) => seat(g, spec));
}

/** A point-defence mount at its mount point, in its own frame (y up from the hull, z along its aim): base, dome, twin guns. */
function pdPieces(m, colors) {
  const s = m.size;
  const parts = [
    paint(new THREE.CylinderGeometry(s, s, 1.5, 10), colors.gun).translate(0, 0.75, 0),
    paint(new THREE.SphereGeometry(s * 0.72, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), colors.trim).translate(0, 1.5, 0),
    ...[-0.8, 0.8].map((x) => paint(block(0.35, 0.35, 2.5), colors.gun).translate(x, 2.4, 2.3)),
  ];
  const turn = basis(m.up, m.aim);
  return parts.map((g) => seat(g, { turn, center: m.pos }));
}

/**
 * The outward box faces that carry plating, panel lines and windows: every side and top of the spine's blocks, decks,
 * bulkheads, the engine block and the bridge (not the core, whose faces the decks share), as `{ c, n, u, v, hu, hv,
 * spec }`: its centre, outward normal, the axes along it (u × v = n) and its half-sizes along them.
 */
function outerFaces(plan) {
  const faces = [];
  for (const spec of plan.solids) {
    if (spec.type !== 'box' || spec.turn || !['spine', 'deck', 'bulkhead', 'engine', 'bridge'].includes(spec.part)) continue;
    for (const [axis, uAxis, vAxis] of [[0, 1, 2], [1, 2, 0]]) for (const sign of [1, -1]) {
      const n = AXES[axis].clone().multiplyScalar(sign);
      const u = AXES[sign > 0 ? uAxis : vAxis], v = AXES[sign > 0 ? vAxis : uAxis];
      const c = new THREE.Vector3(...spec.center).addScaledVector(n, spec.half[axis]);
      faces.push({ c, n, u, v, hu: spec.half[AXES.indexOf(u)], hv: spec.half[AXES.indexOf(v)], spec });
    }
  }
  return faces;
}

/** Whether the point `along` the face's (u, v) at `rise` off it is open space: on the outside of the hull, nothing over it. */
const open = (ship, f, a, b, rise) => hullGap(ship, _p.copy(f.c).addScaledVector(f.u, a).addScaledVector(f.v, b).addScaledVector(f.n, rise)) > 0;

/** Plates, a little proud and each its own tone of the hull, over every outward face, with a dark panel line at every fourth seam. */
function plating(plan, ship, batch, colors) {
  let plates = 0;
  const panel = new THREE.Color(colors.panel);
  for (const f of outerFaces(plan)) {
    const base = new THREE.Color(f.spec.part === 'bridge' || f.spec.part === 'engine' ? colors.trim : colors.hull);
    const long = f.hu >= f.hv;
    const nu = Math.max(1, Math.round((2 * f.hu) / (long ? PLATE.long : PLATE.wide)));
    const nv = Math.max(1, Math.round((2 * f.hv) / (long ? PLATE.wide : PLATE.long)));
    const cu = (2 * f.hu) / nu, cv = (2 * f.hv) / nv;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = -f.hu + (i + 0.5) * cu, b = -f.hv + (j + 0.5) * cv, hu = cu / 2 - PLATE.seam, hv = cv / 2 - PLATE.seam;
      if (![[0, 0], [-hu, -hv], [hu, -hv], [hu, hv], [-hu, hv]].every(([x, y]) => open(ship, f, a + x, b + y, PLATE.proud + 0.5))) continue;
      _c.copy(base).multiplyScalar(0.9 + 0.12 * hash(plates + 1));
      batch.add(_p.copy(f.c).addScaledVector(f.u, a).addScaledVector(f.v, b).addScaledVector(f.n, PLATE.proud), f.u, f.v, hu, hv, _c);
      plates++;
    }
    for (let i = PANEL_LINE.every; i < nu; i += PANEL_LINE.every) { // a plating break across the face
      const a = -f.hu + i * cu;
      if (!open(ship, f, a, 0, PANEL_LINE.proud + 0.5)) continue;
      batch.add(_p.copy(f.c).addScaledVector(f.u, a).addScaledVector(f.n, PANEL_LINE.proud), f.u, f.v, PANEL_LINE.half, f.hv, panel);
    }
  }
  return plates;
}

/** Windows in rows along the hull's flanks, the bridge and round each ring's outer face, a share of them lit; how many. */
function windows(plan, ship, batch, colors) {
  const lit = new THREE.Color(colors.window), near = plan.mounts.map((m) => new THREE.Vector3(...m.pos));
  let n = 0, k = 0;
  const put = (c, u, v) => {
    k++;
    if (hash(k * 7 + 3) > WINDOW.lit || near.some((m) => m.distanceTo(c) < 6) || hullGap(ship, c) < WINDOW.proud * 0.5) return;
    batch.add(c, u, v, WINDOW.half[0], WINDOW.half[1], lit);
    n++;
  };
  for (const f of outerFaces(plan)) {
    if (Math.abs(f.n.x) !== 1) continue; // the flanks: rows along z
    const spec = f.spec, top = spec.center[1] + spec.half[1];
    const rows = spec.part === 'deck' ? [8, 16, 24].map((d) => (spec.center[1] > 0 ? spec.center[1] - spec.half[1] + d : spec.center[1] + spec.half[1] - d))
      : spec.part === 'spine' && spec.half[2] > 40 ? (spec.center[2] < 0 ? [-40, -32, -24, -16] : [-40, -32, -24, -16, 16, 24, 32, 40])
        : spec.part === 'bridge' ? [top - 18, top - 12, top - 6] : [];
    const step = spec.part === 'bridge' ? 3 : WINDOW.every, x = f.c.x + f.n.x * WINDOW.proud;
    for (const y of rows) for (let z = spec.center[2] - spec.half[2] + step; z <= spec.center[2] + spec.half[2] - step; z += step) put(new THREE.Vector3(x, y, z), AXES[2], AXES[1]);
  }
  for (const r of plan.rings) for (const dz of [-9, 9]) for (let a = 0; a < 360; a += 2.5) {
    const t = (a * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    put(new THREE.Vector3(c * (r.outer + WINDOW.proud), s * (r.outer + WINDOW.proud), r.z + dz), new THREE.Vector3(-s, c, 0), AXES[2]);
  }
  return n;
}

/** The azure markings at its scale: down its back and belly, its flanks' lintels and bands, round each ring and the prow, and a hull code on the fore block. */
function markings(plan, sides, batch, colors) {
  const c = new THREE.Color(colors.stripe), out = [];
  const [X, Y, Z] = AXES;
  const fore = plan.solids.find((s) => s.part === 'spine' && s.center[2] < -100), aft = plan.solids.find((s) => s.part === 'spine' && s.center[2] > 100);
  const sx = fore.half[0], sy = fore.half[1], from = fore.center[2] - fore.half[2], to = aft.center[2] + aft.half[2];
  for (const y of [sy, -sy]) batch.add(new THREE.Vector3(0, y + Math.sign(y) * MARK, (from + to) / 2), y > 0 ? Z : X, y > 0 ? X : Z, y > 0 ? (to - from) / 2 : 8, y > 0 ? 8 : (to - from) / 2, c);
  for (const side of [1, -1]) {
    const [u, v] = side > 0 ? [Y, Z] : [Z, Y], x = side * (sx + MARK);
    const flank = (y, z, hy, hz) => batch.add(new THREE.Vector3(x, y, z), u, v, side > 0 ? hy : hz, side > 0 ? hz : hy, c);
    for (const s of plan.solids.filter((d) => d.part === 'deck' && d.center[1] > 0)) flank(s.center[1] - s.half[1] + 2.5, s.center[2], 1.25, s.half[2]); // over the bays
    flank(0, aft.center[2], 4, aft.half[2] - 2);                                       // the aft block's band
    for (let i = 0; i < 3; i++) flank(25, from + 12 + i * 11, 15, 3.5);                 // the hull code: three bars…
    for (let i = 0; i < 4; i++) flank(32, from + 48 + i * 9, 3.5, 3.5);                 // …and four blocks
  }
  for (const r of plan.rings) out.push(paint(tube(r.outer + MARK, 4, sides, false), colors.stripe).translate(0, 0, r.z));
  const prow = plan.solids.find((s) => s.part === 'prow');
  out.push(paint(tube(prow.radius + MARK, 4, sides, false), colors.stripe).translate(prow.center[0], prow.center[1], prow.center[2] - prow.half + 20));
  return out;
}

/** Ribs inside each ring and bands round its spokes, engine fins and bands, antenna and sensor clusters. */
function structure(plan, quality, sides, colors) {
  const out = [], high = quality === 'high';
  for (const r of plan.rings) {
    if (high) for (let k = 0; k < 24; k++) out.push(paint(block(1.5, 1, r.half), colors.panel).translate(r.inner - 1.5, 0, 0).rotateZ(((k + 0.5) * Math.PI) / 12).translate(0, 0, r.z));
  }
  if (high) for (const s of plan.solids.filter((d) => d.part === 'spoke')) {
    for (let x = -s.half[0] + 11; x < s.half[0] - 5; x += 11) out.push(seat(paint(block(0.6, s.half[1] + 0.6, s.half[2] + 0.6), colors.panel).translate(x, 0, 0), s));
  }
  const engine = plan.solids.find((s) => s.part === 'engine'), [ex, ey, ez] = engine.half, [cx, cy, cz] = engine.center;
  for (let x = -ex + 20; x <= ex - 20; x += 30) for (const y of [ey, -ey]) out.push(paint(block(0.6, 2.5, ez - 3), colors.panel).translate(cx + x, cy + y + Math.sign(y) * 2.5, cz));
  for (let y = -ey + 20; y <= ey - 20; y += 20) for (const x of [ex, -ex]) out.push(paint(block(2.5, 0.6, ez - 3), colors.panel).translate(cx + x + Math.sign(x) * 2.5, cy + y, cz));
  for (const n of plan.solids.filter((d) => d.part === 'nozzle')) {
    for (const dz of [-n.half + 3, 0, n.half - 3]) out.push(paint(tube(n.radius + 1, 1.2, sides, false), colors.panel).translate(n.center[0], n.center[1], n.center[2] + dz));
  }
  const bridge = plan.solids.find((s) => s.part === 'bridge'), prow = plan.solids.find((s) => s.part === 'prow');
  const roof = bridge.center[1] + bridge.half[1], nose = prow.center[2];
  const mast = (x, y, z, h) => out.push(paint(new THREE.CylinderGeometry(0.5, 0.5, h, 6), colors.trim).translate(x, y + h / 2, z), paint(block(2.5, 0.25, 0.25), colors.trim).translate(x, y + h * 0.7, z));
  const dish = (x, y, z) => out.push(paint(new THREE.CylinderGeometry(0.8, 0.8, 2, 6), colors.trim).translate(x, y + 1, z), paint(new THREE.ConeGeometry(4, 1.5, 12).rotateX(Math.PI), colors.hull).translate(x, y + 2.75, z));
  for (const [x, z] of [[-14, -20], [-10, 10], [12, -28], [16, 22]]) mast(x, roof, bridge.center[2] + z, 4.5);
  dish(0, roof, bridge.center[2] + 4);
  for (const x of [-4, 4]) mast(x, prow.radius, nose + 10, 4.5);
  dish(0, prow.radius, nose - 12);
  for (const x of [-70, 70]) dish(cx + x, cy + ey, cz);
  return out;
}

/** Its lights: engine mouths and their glow, the bays' lamps and back walls, running lights, strip lights in its rings and along its spokes. */
function lightPieces(plan, sides, c) {
  const out = [];
  for (const e of plan.engines) {
    out.push(paint(new THREE.CircleGeometry(e.radius, sides), c.engine).translate(e.pos[0], e.pos[1], e.pos[2] + 0.2));
    out.push(paint(new THREE.RingGeometry(e.radius, e.radius + 4, sides), c.stripe).translate(e.pos[0], e.pos[1], e.pos[2] + 0.3));
  }
  for (const b of plan.bays) {
    const [x, y, z] = b.center, [hx, hy, hz] = b.half, edge = x + b.open[0] * hx;
    out.push(paint(block(0.5, 0.4, hz - 2), c.stripe).translate(edge - b.open[0] * 1, y + hy - 0.6, z)); // its lamp, along the top of the opening
    out.push(paint(block(0.2, hy - 3, hz - 3), c.bayGlow).translate(x - b.open[0] * (hx - 0.3), y, z)); // its back wall's glow, dim at the far end of the slot
  }
  for (const r of plan.rings) {
    for (const side of [1, -1]) out.push(paint(block(0.5, 1.5, 3), side > 0 ? c.starboard : c.port).translate(side * (r.outer + 0.4), 0, r.z)); // running lights
    for (const dz of [-r.half + 4, r.half - 4]) out.push(paint(tube(r.inner - 0.4, 0.5, sides, false), c.engine).translate(0, 0, r.z + dz)); // strip lights inside it
  }
  for (const s of plan.solids.filter((d) => d.part === 'spoke')) {
    for (const z of [s.half[2] + 0.3, -s.half[2] - 0.3]) out.push(seat(paint(block(s.half[0] - 6, 0.5, 0.2), c.engine).translate(0, 0, z), s));
  }
  return out;
}

/** Its marker lamps: at its nose, on the engine block's corners, its masts' tips and its rings' outer faces. */
function lampPieces(plan, colors) {
  const out = [], c = colors.marker, lamp = (x, y, z) => out.push(paint(block(0.8, 0.8, 0.8), c).translate(x, y, z));
  const prow = plan.solids.find((s) => s.part === 'prow'), engine = plan.solids.find((s) => s.part === 'engine');
  const bridge = plan.solids.find((s) => s.part === 'bridge'), roof = bridge.center[1] + bridge.half[1];
  for (const y of [prow.radius * 0.6, -prow.radius * 0.6]) lamp(0, y, prow.center[2] - prow.half - 0.1);
  for (const x of [1, -1]) for (const y of [1, -1]) lamp(x * (engine.half[0] - 4), y * (engine.half[1] - 4), engine.center[2] - engine.half[2] - 0.8);
  for (const [x, z] of [[-14, -20], [16, 22]]) lamp(x, roof + 5, bridge.center[2] + z);
  plan.rings.forEach((r, i) => lamp(0, (i % 2 ? 1 : -1) * (r.outer + 0.8), r.z + r.half - 3));
  return out;
}

/**
 * A capital ship's mesh from its plan at `quality` ('high' or 'low'), painted in `colors` (its side's, see
 * gen/capitalplan.js capitalPaint): its hull, its lights and its marker lamps, three meshes; `userData` counts its
 * `windows`, `plates` and gun `mounts` drawn. Without `pd`, its point-defence mounts are left bare: one carrying its
 * parts (see sim/capitalraid.js) has live turrets there, drawn apart (see turrets.js).
 */
export function buildCapitalMesh(plan, quality = 'high', colors = plan.colors, pd = true) {
  const sides = SIDES[quality] ?? SIDES.high, high = quality === 'high';
  const ship = { hull: hullOf(plan), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } }; // its own frame
  const skin = quadBatch(), panes = quadBatch();
  const plates = high ? plating(plan, ship, skin, colors) : 0;
  const hullPieces = [
    ...plan.solids.flatMap((s) => solidPieces(s, sides, colors)),
    ...plan.solids.filter((s) => s.part === 'turret').flatMap((s) => turretFittings(s, sides, colors)),
    ...(pd ? plan.mounts.filter((m) => m.kind === 'pd').flatMap((m) => pdPieces(m, colors)) : []),
    ...markings(plan, sides, skin, colors),
    ...structure(plan, quality, sides, colors),
    skin.geometry(),
  ];
  const lit = high ? windows(plan, ship, panes, colors) : 0;
  const group = new THREE.Group();
  group.name = 'capital';
  const hull = new THREE.Mesh(mergeGeometries(hullPieces), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }));
  hull.name = 'hull';
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  glow.color.setScalar(GLOW_BOOST);
  const lights = new THREE.Mesh(mergeGeometries([...lightPieces(plan, sides, colors), panes.geometry()]), glow);
  lights.name = 'lights';
  const lamps = new THREE.Mesh(mergeGeometries(lampPieces(plan, colors)), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  lamps.name = 'lamps';
  group.add(hull, lights, lamps);
  group.userData = { windows: lit, plates, mounts: plan.mounts.length, lamps: lamps.material, lights: glow };
  return group;
}

/**
 * A broken capital's section (see sim/capitalbreak.js) from its `solids` (about its own middle) at `quality`: those
 * solids drawn as on the whole ship, in `colors` darkened by fire, its fittings and lights gone, in `material` (a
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
 * arrivals' streaks and flashes. `beforeStep()` before each sim step; `sync(alpha, quality, time)` each frame (`time`
 * the view's clock, for the marker lamps); `handle(ev)` for the sim's events; `dispose()`.
 */
export function createCapitals(sim, root, effects) {
  const drawn = new Map();
  function add(cap, quality) {
    const mesh = buildCapitalMesh(cap.plan, quality, cap.colors, !cap.parts);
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
    sync(alpha, quality, time) {
      for (const cap of sim.capitals) if (!drawn.has(cap.id)) add(cap, quality);
      for (const d of drawn.values()) if (!d.cap.alive) remove(d); // broken up: its sections are drawn in its place (see capitalfight.js)
      const pulse = GLOW_BOOST * lampPulse(time);
      for (const d of drawn.values()) {
        const { cap, mesh } = d;
        mesh.userData.lamps.color.setScalar(cap.crippled ? 0 : pulse); // crippled: its lamps dark and its lights low
        mesh.userData.lights.color.setScalar(GLOW_BOOST * (cap.crippled ? CRIPPLED_LIGHTS : 1));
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
