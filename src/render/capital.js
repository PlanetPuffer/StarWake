// How a capital ship is drawn (see sim/capital.js and gen/capitalplan.js), in its own colours: its hull built from the
// very solids it collides as (a box as a box, a cylinder as a cylinder, a ring as a ring), so every gap drawn is a gap
// to fly through, and the fittings on them, none standing more than a few units off a solid: plating and panel lines,
// engine bands, antenna and sensor clusters, its guns (main batteries drawn over their own solids, point-defence mounts
// and terrace batteries at their mount points) and its markings at its scale, with what each design has of its own (the
// Meridian's ribs inside its rings and round its spokes, the Bastion's buttresses, keel ribs and its forge's rim).
// All of it is merged into one geometry painted by vertex colour; its lights (engine mouths, bay lamps and glow,
// running lights, strip lights, the Bastion's forge) into a second; and a Bastion's bay doors, each two halves that
// slide apart into the decks over and under its bay as the sim opens it. Its windows, the insides of its bays, its
// lamps and what it does as a fight comes to it are capitallife.js's: a draw each (what moves round it, capitaltraffic.js's,
// rides in the bays' and the lamps'). At low quality its round parts get
// fewer sides and it has no plating, panel lines or ribs, its windows nobody behind them. It arrives from hyperspace as
// other ships do, at its size: drawn sliding in along its heading from three lengths behind its spot, braking hard into
// it, streaks of light laid along the way its stern and widest flanks came, and flashes along its length as it arrives.
// One carrying its parts (see sim/capitalraid.js) has its point-defence and terrace mounts bare, its live turrets drawn
// apart (see turrets.js and actors.js), and no parked craft in its bays; crippled, its marker lamps go dark. A section
// fallen goes dead: its paint dull and dark, its lights and windows out (see capitallife.js). A section its ring still
// shields wears a sleeve (see shield.js), a draw of its own. Where its last parts broke it burns (see breach.js), in the
// draws it has.
import * as THREE from 'three';
import { inOneGo } from '../core/steps.js';
import { HIVE_DETAIL, createBreath, createIris, growthMaterial, hulkPieces } from './hiveark.js';
import { addFill, FILL_FACING } from './fill.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CAPITAL_ARRIVAL, CAPITAL_SPEED } from '../sim/capital.js';
import { hullGap, hullOf, hullPoint } from '../sim/boss.js';
import { APPROACH_RANGE } from '../sim/landing.js';
import { basis } from '../gen/capitalplan.js';
import { slideShare } from './arrival.js';
import { lookOf } from './capitallook.js';
import { BREACH, EMBER, FIRE_LIGHT, firePoints } from './breach.js';
import { FLAME, FLAME_WIDTH, easeFlame, flameLength, flameStretch } from './flames.js';
import { flameGeometry, flameMaterial } from './ships.js';
import { createShield, ripplePoint, shieldMaterial, OWN_SHARE } from './shield.js';
import { shielded, works } from '../sim/capitalraid.js';
import { BAY_FAR, DEAD, LAYER, bayMaterial, boxBatch, buildBays, buildLamps, buildWindows, createLife, lampList, lifeUniforms, scatter as hash, sectionLit, windowMaterial, LAMP } from './capitallife.js';
import { craftLamps, layTraffic } from './capitaltraffic.js';
import { MOUNT_HEAD, MOUNT_NORMAL, MOUNT_PAINT, MOUNT_POSITION, barrelCode, createBatteries, houseCode, poseSolid } from './batteries.js';
import { mainGuns } from '../sim/mainguns.js';
import { GUN_HEIGHT, MOUNT_RISE, createBeacons, createPointGuns } from './pointguns.js';

const GLOW_BOOST = 2.2;
const SIDES = { high: 64, low: 24 }; // a round part's sides
const STREAK_RADIUS = 50;            // its streaks are laid as a ship of this radius lays one
const FLASH_RADIUS = 80;             // and it arrives with flashes this size, at its nose, middle and stern
const SECTION_SCORCH = 0.4;          // a broken capital's sections are its colours darkened by fire this much
/** Seconds between its marker lamps' flashes. */
export const CAPITAL_LAMP_PERIOD = 1.6;
const LAMP_FLASH = 0.25;             // seconds a flash takes to fade
// What is laid flat on the hull stands in layers (see capitallife.js LAYER): plates and panel lines (in the seams
// between plates, never over one) one up, windows two, markings three; a light laid on a face a layer over whatever is
// under it.
const PLATE = { long: 22, wide: 14, seam: 0.6, proud: LAYER }; // a hull plate's size, the seam either side, its rise
const PANEL_LINE = { every: 4, half: 0.4, proud: LAYER };      // a dark panel line at every fourth plate seam
const MARK = 3 * LAYER;              // markings and stripes stand this proud of the hull
/** How far short of its height a door's halves are drawn sliding open (see setDoors). */
export const DOOR_LIP = 2 * LAYER;
const MAST = 4.2;                    // a mast's height, its marker lamp (if it has one) on its tip
/** What a capital's flames are read against: its own slow cruise, with no boost and no surge (see flames.js). */
const CRUISE = Object.freeze({ minSpeed: 0, maxSpeed: CAPITAL_SPEED, boostSpeed: CAPITAL_SPEED, accel: 0 });
const _m = new THREE.Matrix4();
const _size = new THREE.Vector3();
const _unturned = new THREE.Quaternion();
const _back = new THREE.Vector3();
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();
const PLATED = new Set(['spine', 'keep', 'keel', 'terrace', 'prong', 'sponson', 'deck', 'bulkhead', 'engine', 'bridge']);
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

/** How far behind its spot a capital ship of `length` is drawn with `left` seconds of its arrival to go. */
export const capitalSlide = (left, length) => 3 * length * slideShare(left, CAPITAL_ARRIVAL);

/** How bright its marker lamps are (0.15 to 1) `time` seconds on: a flash at the start of each period, fading fast. */
export function lampPulse(time) {
  const into = time - Math.floor(time / CAPITAL_LAMP_PERIOD) * CAPITAL_LAMP_PERIOD;
  return 0.15 + 0.85 * Math.max(0, 1 - into / LAMP_FLASH) ** 2;
}

/** Paint every vertex of `g` `color`. */
function paint(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

/** Say of every vertex of `g` what `code` says (see batteries.js houseCode and barrelCode; 0: the hull). */
function aGun(g, code) {
  g.setAttribute('aGun', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(code), 1));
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

/** A spoke's drawn half-length along the ship: a layer short of its solid's, whose ends lie in the planes of the spine blocks' (seen on a broken one's sections). */
const spokeEnd = (spec) => spec.half[2] - LAYER;

/**
 * The geometries a solid is drawn as, each painted (a main battery's barrels as three gun tubes in their box). The
 * Meridian's core is drawn a layer short of its top, belly and ends: they lie in the planes of its decks', hub's and
 * bulkheads' faces, drawn over it in the hull's colour (the core's is the bays' dark), and in the same plane the two
 * would flicker into each other (on the whole ship, and on a broken one's sections).
 */
function solidPieces(spec, sides, colors) {
  const color = { core: colors.bay, spoke: colors.trim, engine: colors.trim, nozzle: colors.trim, bridge: colors.trim, turret: colors.gun, keel: colors.trim, forge: colors.forge }[spec.part] ?? colors.hull;
  if (spec.part === 'barrels') return barrelPieces(spec, sides, colors);
  if (spec.part === 'spoke') return [seat(paint(block(spec.half[0], spec.half[1], spokeEnd(spec)), color), spec)];
  if (spec.part === 'core') return [seat(paint(block(spec.half[0], spec.half[1] - LAYER, spec.half[2] - LAYER), color), spec)];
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

/**
 * A main battery's barrels, in their box's own frame (its y up from the hull, its z along the aim): a mantlet and three
 * tubes, each ending inside its muzzle (not flush with the muzzle's face, which would flicker into it).
 */
function barrelPieces(spec, sides, colors) {
  const [hx, hy, hz] = spec.half, r = hy * 0.8, round = Math.max(8, sides >> 2), out = [], muzzle = 1.5;
  out.push(paint(block(hx + 1, hy + 1, 4), colors.gun).translate(0, 0, -hz + 4)); // the mantlet, at the housing
  for (const x of [-(hx - r), 0, hx - r]) {
    out.push(paint(tube(r, hz - muzzle, round), colors.gun).translate(x, 0, -muzzle));
    out.push(paint(tube(r * 1.25, muzzle, round), colors.trim).translate(x, 0, hz - muzzle)); // its muzzle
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

/**
 * A point-defence mount or a terrace battery at its mount point, in its own frame (y up from the hull, z along its
 * aim), in its parts' paint (the plan's partColors): base, dome, a mantlet and twin guns, all scaled by its size (the size
 * of the gun that stands there on a capital with parts) but no taller than one of MOUNT_RISE, so a terrace battery sits
 * low on its roof. Its mantlet and guns are coded `code` for the hull's shader to turn (see pointguns.js).
 */
function mountPieces(m, { body, accent, dark }, code) {
  const s = m.size, h = Math.min(s, MOUNT_RISE);
  const parts = [
    paint(new THREE.CylinderGeometry(s, s, 0.5 * h, 10), dark).translate(0, 0.25 * h, 0),
    paint(new THREE.SphereGeometry(s * 0.72, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / s, 1), body).translate(0, 0.5 * h, 0),
    aGun(paint(block(0.45 * s, 0.22 * h, 0.2 * s), dark).translate(0, GUN_HEIGHT * h, 0.58 * s), code),
    ...[-0.27, 0.27].map((x) => aGun(paint(block(0.12 * s, 0.12 * h, 0.83 * s), accent).translate(x * s, GUN_HEIGHT * h, 0.77 * s), code)),
  ];
  const turn = basis(m.up, m.aim);
  return parts.map((g) => seat(g, { turn, center: m.pos }));
}

/**
 * The outward box faces that carry plating and panel lines: every side and top of the Meridian's spine blocks
 * and the Bastion's keep, keel, terraces, prongs and sponsons, their decks and bulkheads, the engine block and the
 * bridge (not the Meridian's core, whose faces the decks share), as `{ c, n, u, v, hu, hv, spec }`: its centre, outward
 * normal, the axes along it (u × v = n) and its half-sizes along them.
 */
function outerFaces(plan) {
  const faces = [];
  for (const spec of plan.solids) {
    if (spec.type !== 'box' || spec.turn || !PLATED.has(spec.part)) continue;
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
    const base = new THREE.Color(['bridge', 'engine', 'keel'].includes(f.spec.part) ? colors.trim : colors.hull);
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

/** A thin mast with a crossbar, `h` tall, standing at (x, y, z). */
const mast = (out, colors, x, y, z, h = MAST) => out.push(paint(new THREE.CylinderGeometry(0.5, 0.5, h, 6), colors.trim).translate(x, y + h / 2, z), paint(block(2.5, 0.25, 0.25), colors.trim).translate(x, y + h * 0.7, z));
/** A small sensor dish on a stalk, standing at (x, y, z). */
const dish = (out, colors, x, y, z) => out.push(paint(new THREE.CylinderGeometry(0.8, 0.8, 2, 6), colors.trim).translate(x, y + 1, z), paint(new THREE.ConeGeometry(4, 1.5, 12).rotateX(Math.PI), colors.hull).translate(x, y + 2.75, z));

/** Bands round its engine block's top, belly and flanks, and round each nozzle. */
function engineBands(plan, sides, colors, out) {
  const engine = plan.solids.find((s) => s.part === 'engine'), [ex, ey, ez] = engine.half, [cx, cy, cz] = engine.center;
  for (let x = -ex + 20; x <= ex - 20; x += 30) for (const y of [ey, -ey]) out.push(paint(block(0.6, 2.5, ez - 3), colors.panel).translate(cx + x, cy + y + Math.sign(y) * 2.5, cz));
  for (let y = -ey + 20; y <= ey - 20; y += 20) for (const x of [ex, -ex]) out.push(paint(block(2.5, 0.6, ez - 3), colors.panel).translate(cx + x + Math.sign(x) * 2.5, cy + y, cz));
  for (const n of plan.solids.filter((d) => d.part === 'nozzle')) {
    for (const dz of [-n.half + 3, 0, n.half - 3]) out.push(paint(tube(n.radius + 1, 1.2, sides, false), colors.panel).translate(n.center[0], n.center[1], n.center[2] + dz));
  }
  return engine;
}

/** The light in the mouth of engine `e` (`{ pos, radius }`), and its rim. */
const mouthLights = (e, sides, c) => [paint(new THREE.CircleGeometry(e.radius, sides), c.engine), paint(new THREE.RingGeometry(e.radius, e.radius + 4, sides), c.stripe)].map((g) => g.translate(e.pos[0], e.pos[1], e.pos[2] + LAYER));

/** Its engine mouths and their rims, and each bay's lamp along the top of its opening and its back wall's glow. */
function engineAndBayLights(plan, sides, c, out) {
  for (const e of plan.engines) out.push(...mouthLights(e, sides, c));
  for (const b of plan.bays) {
    const [x, y, z] = b.center, [hx, hy, hz] = b.half, edge = x + b.open[0] * hx;
    out.push(paint(block(0.5, 0.4, hz - 2), c.stripe).translate(edge - b.open[0] * (1 + LAYER), y + hy - 3 * LAYER - 0.4, z)); // its lamp, along the top of the opening, under its ceiling's plates and an open door's lip (inside a door shut)
    out.push(paint(block(LAYER, hy - 3, hz - 3), c.bayGlow).translate(x - b.open[0] * (hx - LAYER), y, z)); // its back wall's glow, dim at the far end of the slot, over any plates
  }
}

/** A marker lamp on each corner of its engine block's after face. */
function engineLamps(plan, lamp) {
  const engine = plan.solids.find((s) => s.part === 'engine'), [cx, cy] = engine.center;
  for (const x of [1, -1]) for (const y of [1, -1]) lamp(cx + x * (engine.half[0] - 4), cy + y * (engine.half[1] - 4), engine.center[2] - engine.half[2] - 0.8);
}

const [AX, AY, AZ] = AXES;

/** A flat marking on a flank (`side` 1 starboard, −1 port) at x, `hy` up and down and `hz` along it. */
function flankMark(batch, color, side, x, y, z, hy, hz) {
  const [u, v] = side > 0 ? [AY, AZ] : [AZ, AY];
  batch.add(new THREE.Vector3(x, y, z), u, v, side > 0 ? hy : hz, side > 0 ? hz : hy, color);
}

const MERIDIAN_DETAIL = {
  /** The azure markings at its scale: down its back and belly, its flanks' lintels and bands, round each ring and the prow, and a hull code on the fore block. */
  markings(plan, sides, batch, colors) {
    const c = new THREE.Color(colors.stripe), out = [];
    const fore = plan.solids.find((s) => s.part === 'spine' && s.center[2] < -100), aft = plan.solids.find((s) => s.part === 'spine' && s.center[2] > 100);
    const sx = fore.half[0], sy = fore.half[1], from = fore.center[2] - fore.half[2], to = aft.center[2] + aft.half[2];
    for (const y of [sy, -sy]) batch.add(new THREE.Vector3(0, y + Math.sign(y) * MARK, (from + to) / 2), y > 0 ? AZ : AX, y > 0 ? AX : AZ, y > 0 ? (to - from) / 2 : 8, y > 0 ? 8 : (to - from) / 2, c);
    for (const side of [1, -1]) {
      const flank = (y, z, hy, hz) => flankMark(batch, c, side, side * (sx + MARK), y, z, hy, hz);
      for (const s of plan.solids.filter((d) => d.part === 'deck' && d.center[1] > 0)) flank(s.center[1] - s.half[1] + 2.5, s.center[2], 1.25, s.half[2]); // over the bays
      flank(0, aft.center[2], 4, aft.half[2] - 2);                                       // the aft block's band
      for (let i = 0; i < 3; i++) flank(25, from + 12 + i * 11, 15, 3.5);                 // the hull code: three bars…
      for (let i = 0; i < 4; i++) flank(32, from + 48 + i * 9, 3.5, 3.5);                 // …and four blocks
    }
    for (const r of plan.rings) out.push(paint(tube(r.outer + MARK, 4, sides, false), colors.stripe).translate(0, 0, r.z));
    const prow = plan.solids.find((s) => s.part === 'prow');
    out.push(paint(tube(prow.radius + MARK, 4, sides, false), colors.stripe).translate(prow.center[0], prow.center[1], prow.center[2] - prow.half + 20));
    return out;
  },

  /** Ribs inside each ring and bands round its spokes, engine bands, antenna and sensor clusters. */
  structure(plan, quality, sides, colors) {
    const out = [], high = quality === 'high';
    for (const r of plan.rings) {
      if (high) for (let k = 0; k < 24; k++) out.push(paint(block(1.5, 1, r.half - LAYER), colors.panel).translate(r.inner - 1.5, 0, 0).rotateZ(((k + 0.5) * Math.PI) / 12).translate(0, 0, r.z));
    }
    if (high) for (const s of plan.solids.filter((d) => d.part === 'spoke')) {
      for (let x = -s.half[0] + 11; x < s.half[0] - 5; x += 11) out.push(seat(paint(block(0.6, s.half[1] + 2 * LAYER, spokeEnd(s) + 2 * LAYER), colors.panel).translate(x, 0, 0), s)); // over its strip lights
    }
    const engine = engineBands(plan, sides, colors, out), [cx, cy, cz] = engine.center, ey = engine.half[1];
    const bridge = plan.solids.find((s) => s.part === 'bridge'), prow = plan.solids.find((s) => s.part === 'prow');
    const roof = bridge.center[1] + bridge.half[1], nose = prow.center[2];
    for (const [x, z] of [[-14, -20], [-10, 10], [12, -28], [16, 22]]) mast(out, colors, x, roof, bridge.center[2] + z);
    dish(out, colors, 0, roof, bridge.center[2] + 4);
    for (const x of [-4, 4]) mast(out, colors, x, prow.radius, nose + 10);
    dish(out, colors, 0, prow.radius, nose - 12);
    for (const x of [-70, 70]) dish(out, colors, cx + x, cy + ey, cz);
    return out;
  },

  /** Its lights: engine mouths and their glow, the bays' lamps and back walls, running lights, strip lights in its rings and along its spokes. */
  lights(plan, sides, c) {
    const out = [];
    engineAndBayLights(plan, sides, c, out);
    for (const r of plan.rings) {
      for (const side of [1, -1]) out.push(paint(block(LAYER, 1.5, 3), side > 0 ? c.starboard : c.port).translate(side * (r.outer + 2 * LAYER), 0, r.z)); // running lights, standing off its face
      for (const dz of [-r.half + 4, r.half - 4]) out.push(paint(tube(r.inner - LAYER, 0.5, sides, false), c.engine).translate(0, 0, r.z + dz)); // strip lights inside it
    }
    for (const s of plan.solids.filter((d) => d.part === 'spoke')) {
      for (const z of [spokeEnd(s) + LAYER / 2, -spokeEnd(s) - LAYER / 2]) out.push(seat(paint(block(s.half[0] - 6, 0.5, LAYER / 2), c.engine).translate(0, 0, z), s));
    }
    return out;
  },

  /** Where its marker lamps stand: at its nose, on the engine block's corners, its masts' tips and its rings' outer faces. */
  lamps(plan) {
    const out = [], lamp = (x, y, z) => out.push([x, y, z]);
    const prow = plan.solids.find((s) => s.part === 'prow');
    const bridge = plan.solids.find((s) => s.part === 'bridge'), roof = bridge.center[1] + bridge.half[1];
    for (const y of [prow.radius * 0.6, -prow.radius * 0.6]) lamp(0, y, prow.center[2] - prow.half - 0.1);
    engineLamps(plan, lamp);
    for (const [x, z] of [[-14, -20], [16, 22]]) lamp(x, roof + MAST + 0.8, bridge.center[2] + z); // on its masts' tips
    plan.rings.forEach((r, i) => lamp(0, (i % 2 ? 1 : -1) * (r.outer + 0.8), r.z + r.half - 3));
    return out;
  },
};

/** The ends of a box solid along each axis: [min, max]. */
const extent = (s, i) => [s.center[i] - s.half[i], s.center[i] + s.half[i]];

/**
 * A pale edge along the top and the foot of each of the Bastion's blocks, down its flanks and across its ends: graphite
 * takes no shape from the fill alone, so its edges draw it on the shaded side. A sponson is drawn as one block: its back
 * wall gives its ends' edges (its flank is inside its bays), its top deck only the top ones and its bottom deck only the
 * foot's, so no line crosses a bay's mouth.
 */
function deckEdges(plan, batch) {
  const c = new THREE.Color(plan.colors.edge);
  for (const s of plan.solids.filter((d) => EDGED.has(d.part))) {
    const [foot, top] = extent(s, 1), bay = s.part === 'deck' ? Math.sign(s.center[1] - plan.bays[0].center[1]) : 0;
    for (const [y, end] of [[foot + 0.8, -1], [top - 0.8, 1]]) { // clear of the bronze over and under
      if (bay && bay !== end) continue;
      for (const side of [1, -1]) {
        if (s.part !== 'sponson') flankMark(batch, c, side, s.center[0] + side * (s.half[0] + MARK), y, s.center[2], 0.8, s.half[2]);
        if (s.part === 'prong' && side < 0) continue; // nothing drawn past its nose
        batch.add(new THREE.Vector3(s.center[0], y, s.center[2] + side * (s.half[2] + MARK)), side > 0 ? AX : AY, side > 0 ? AY : AX, side > 0 ? s.half[0] : 0.8, side > 0 ? 0.8 : s.half[0], c);
      }
    }
  }
}
const EDGED = new Set(['keep', 'keel', 'terrace', 'sponson', 'deck', 'engine', 'prong', 'bridge']);

const BASTION_DETAIL = {
  /**
   * Its bronze markings: a band along the top of each terrace's flanks and of the keep's, two stripes down the upper
   * terrace's top, a lintel over each bay's mouth, a band across each prong's nose and the citadel's face, and a hull
   * code on each prong's outer flank.
   */
  markings(plan, sides, batch, colors) {
    const c = new THREE.Color(colors.stripe);
    for (const s of plan.solids.filter((d) => d.part === 'terrace' || d.part === 'keep')) {
      const top = s.center[1] + s.half[1];
      for (const side of [1, -1]) flankMark(batch, c, side, side * (s.half[0] + MARK), top - 3.5, s.center[2], 1.5, s.half[2] - 2);
    }
    const upper = Math.max(...plan.terraces.map((t) => t.top));
    for (const s of plan.solids.filter((d) => d.part === 'terrace' && d.center[1] + d.half[1] === upper)) {
      for (const x of [-40, 40]) batch.add(new THREE.Vector3(x, upper + MARK, s.center[2]), AZ, AX, s.half[2] - 4, 3, c);
    }
    for (const b of plan.bays) {
      const side = b.open[0], edge = b.center[0] + side * b.half[0];
      flankMark(batch, c, side, edge + side * MARK, b.center[1] + b.half[1] + 3, b.center[2], 1.25, b.half[2]);
    }
    deckEdges(plan, batch);
    for (const s of plan.solids.filter((d) => d.part === 'prong' || d.part === 'bridge')) { // across its fore face, a layer over it (no plates there)
      const [, top] = extent(s, 1), [front] = extent(s, 2);
      batch.add(new THREE.Vector3(s.center[0], top - 13, front - LAYER), AY, AX, 2, s.half[0] - 4, c);
    }
    for (const s of plan.solids.filter((d) => d.part === 'prong')) {
      const side = Math.sign(s.center[0]), x = s.center[0] + side * (s.half[0] + MARK), [front] = extent(s, 2);
      for (let i = 0; i < 3; i++) flankMark(batch, c, side, x, s.center[1] - 5, front + 22 + i * 11, 15, 3.5); // three bars…
      for (let i = 0; i < 4; i++) flankMark(batch, c, side, x, s.center[1] + 20, front + 58 + i * 9, 3.5, 3.5); // …and four blocks
    }
    return [];
  },

  /** Engine bands; buttresses down each terrace's flanks and ribs down the keel's; its forge's rim and ribs; masts and dishes on the citadel, prongs and engine block. */
  structure(plan, quality, sides, colors) {
    const out = [], high = quality === 'high';
    const engine = engineBands(plan, sides, colors, out), [cx, cy, cz] = engine.center, ey = engine.half[1];
    if (high) {
      for (const s of plan.solids.filter((d) => d.part === 'terrace')) {
        const [from, to] = extent(s, 2);
        for (let z = from + 20; z <= to - 20; z += 40) for (const side of [1, -1]) out.push(paint(block(2, s.half[1] - 6, 2.5), colors.panel).translate(side * (s.half[0] + 2), s.center[1] - 2, z));
      }
      const keel = plan.solids.find((s) => s.part === 'keel'), [from, to] = extent(keel, 2);
      for (let z = from + 15; z <= to - 15; z += 30) for (const side of [1, -1]) out.push(paint(block(1.5, keel.half[1] - 4, 2), colors.panel).translate(side * (keel.half[0] + 1.5), keel.center[1], z));
    }
    const forge = plan.solids.find((s) => s.part === 'forge'), [fx, fy, fz] = forge.center, rim = fy + forge.half;
    out.push(paint(tube(forge.radius + 2, 1.5, sides, false), colors.trim).rotateX(Math.PI / 2).translate(fx, rim - 1.5, fz));
    if (high) for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      out.push(paint(block(1.2, forge.half - 2, 1.2), colors.panel).translate(fx + Math.cos(a) * (forge.radius + 1), fy, fz + Math.sin(a) * (forge.radius + 1)));
    }
    const bridge = plan.solids.find((s) => s.part === 'bridge'), roof = bridge.center[1] + bridge.half[1];
    for (const [x, z] of [[-14, -20], [-10, 10], [12, -28], [16, 22]]) mast(out, colors, x, roof, bridge.center[2] + z);
    dish(out, colors, 0, roof, bridge.center[2] + 4);
    for (const s of plan.solids.filter((d) => d.part === 'prong')) mast(out, colors, s.center[0], s.center[1] + s.half[1], extent(s, 2)[0] + 15);
    for (const x of [-70, 70]) dish(out, colors, cx + x, cy + ey, cz);
    return out;
  },

  /** Its lights: engine mouths, the bays' lamps and back walls, its forge's glowing crown and the canyon's glow round it, running lights at its sponsons' noses. */
  lights(plan, sides, c) {
    const out = [];
    engineAndBayLights(plan, sides, c, out);
    const forge = plan.solids.find((s) => s.part === 'forge'), [fx, fy, fz] = forge.center, floor = fy - forge.half;
    const burning = (g) => { g.userData.keep = true; out.push(g); }; // alight for a finisher, whatever has fallen
    burning(paint(new THREE.CircleGeometry(forge.radius - 3, sides), c.forge).rotateX(-Math.PI / 2).translate(fx, fy + forge.half + LAYER, fz));
    burning(paint(new THREE.RingGeometry(forge.radius + 1, forge.radius + 5, sides), c.forge).rotateX(-Math.PI / 2).translate(fx, floor + 2 * LAYER, fz)); // over the floor's plates
    for (const z of [-40, 40]) for (const side of [1, -1]) burning(paint(block(27.5, LAYER, 1.5), c.forge).translate(fx + side * 72.5, floor + LAYER, fz + z));
    for (const s of plan.solids.filter((d) => d.part === 'deck' && d.center[1] > plan.bays[0].center[1])) {
      const side = Math.sign(s.center[0]), [, top] = extent(s, 1), [front] = extent(s, 2);
      out.push(paint(block(LAYER, 1.5, 3), side > 0 ? c.starboard : c.port).translate(s.center[0] + side * (s.half[0] + 2 * LAYER), top - 4, front + 5)); // standing off its face
    }
    return out;
  },

  /** Where its marker lamps stand: at its prongs' noses, on the engine block's corners, its masts' tips and its sponsons' outer corners. */
  lamps(plan) {
    const out = [], lamp = (x, y, z) => out.push([x, y, z]);
    for (const s of plan.solids.filter((d) => d.part === 'prong')) for (const dx of [-1, 1]) lamp(s.center[0] + dx * (s.half[0] - 6), s.center[1] + s.half[1] - 6, extent(s, 2)[0] - 0.1);
    engineLamps(plan, lamp);
    const bridge = plan.solids.find((s) => s.part === 'bridge'), roof = bridge.center[1] + bridge.half[1];
    for (const [x, z] of [[-14, -20], [16, 22]]) lamp(x, roof + MAST + 0.8, bridge.center[2] + z); // on its masts' tips
    for (const s of plan.solids.filter((d) => d.part === 'deck' && d.center[1] > plan.bays[0].center[1])) {
      const side = Math.sign(s.center[0]), [, top] = extent(s, 1);
      for (const z of extent(s, 2)) lamp(s.center[0] + side * (s.half[0] + 0.8), top - 1, z - Math.sign(z - s.center[2]) * 3);
    }
    return out;
  },
};

/**
 * `material` with a fill (a plan's `fill`): a share of its own paint given off as light, most from what faces the view.
 * Space lights a shaded flank with next to nothing, so a dark hull's would show as black; this tells its faces, seams
 * and bronze apart there, and hardly shows where the star lights it.
 */
function filled(material, fill) {
  material.userData.fill = { value: fill };
  material.onBeforeCompile = fillPatch;
  return material;
}
function fillPatch(shader) { // one function for every fill, so they share one program (as ships.js rimPatch)
  addFill(shader, this.userData.fill, `0.4 + 0.6 * ${FILL_FACING}`);
  // Its main batteries are part of the one mesh, posed here (see batteries.js); what is painted on them goes with them.
  // A fallen section's paint goes dull and dark, its colours all but gone, its shape still read by the fill.
  Object.assign(shader.uniforms, this.userData.uniforms);
  shader.uniforms.uDeadPaint = this.userData.dead;
  shader.uniforms.uDeadGrey = this.userData.deadGrey;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vShipAt;${MOUNT_HEAD}`)
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${MOUNT_NORMAL}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
  vShipAt = ( instanceMatrix * vec4( position, 1.0 ) ).xyz;
#else
  vShipAt = position;
#endif
  ${MOUNT_POSITION}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vShipAt;\nvarying float vGunDead;\nuniform float uDeadPaint, uDeadGrey, uTime;${DEAD}${BREACH}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
  vec4 breach = breachAt( vShipAt, uTime ); // where it is broken and burning (see breach.js)
  ${MOUNT_PAINT} // a battery knocked out
  vec3 firelit = diffuseColor.rgb;
  {
    float dead = sectionDead( vShipAt.z );
    vec3 grey = vec3( dot( diffuseColor.rgb, vec3( 0.25, 0.6, 0.15 ) ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( diffuseColor.rgb, grey, uDeadGrey ) * uDeadPaint, dead );
    diffuseColor.rgb *= ( 1.0 - 0.88 * breach.x ) * ( 1.0 - 0.8 * breach.y );
  }`)
    // The fire lights the plate round it, shaded side and dead section alike, and the torn edges glow.
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += ( 0.25 + firelit ) * ( 1.0 - 0.75 * breach.x ) * ${FIRE_LIGHT} * 0.9 * breach.w + ${EMBER} * breach.z;`);
}
/** How much of its paint a fallen section keeps: the Bastion's graphite more, so it still reads as a hull. */
const DEAD_PAINT = Object.freeze({ meridian: 0.3, bastion: 0.42, hiveark: 0.5 });
/** …and how far its colour goes grey: a dead body keeps more of its own than a dead hull. */
const DEAD_GREY = Object.freeze({ meridian: 0.85, bastion: 0.85, hiveark: 0.45 });
function painted(material, fill, design, uniforms) {
  const { uCut, uDead, uTime, uBurning, uBreach, uBreachUp, uGunPivot, uGunUp, uGunPose } = uniforms;
  material.userData.uniforms = { uCut, uDead, uTime, uBurning, uBreach, uBreachUp, uGunPivot, uGunUp, uGunPose };
  material.userData.dead = { value: DEAD_PAINT[design] };
  material.userData.deadGrey = { value: DEAD_GREY[design] };
  return filled(material, fill);
}
const hullMaterial = (fill, design, uniforms) => painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }), fill, design, uniforms);
const doorMaterial = (color, fill, design, uniforms) => painted(new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.35 }), fill, design, uniforms);

/** Hidden meshes in every material a capital is drawn in, for the view to compile as it is built: one arriving mid-fight then compiles nothing. */
export function capitalSwatches() {
  const object = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), uniforms = lifeUniforms({ doors: [] }, { min: { z: 0 }, max: { z: 1 } });
  object.visible = false;
  box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(box.attributes.position.count * 3).fill(1), 3));
  const hull = new THREE.Mesh(box, hullMaterial(0, 'meridian', uniforms)), doors = new THREE.InstancedMesh(box, doorMaterial(0xffffff, 0, 'bastion', uniforms), 1);
  const sleeve = new THREE.Mesh(box, shieldMaterial());
  const lights = new THREE.Mesh(box, sectionLit(lightsMaterial(), uniforms));
  const windows = new THREE.Mesh(box, windowMaterial('meridian', { window: 0xffffff }, 0, uniforms)), bays = new THREE.Mesh(box, bayMaterial(uniforms));
  const lamps = buildLamps([{ pos: [0, 0, 0], color: 0xffffff, size: 1, kind: 0, phase: 0, bay: -1 }], uniforms, 0);
  const flames = new THREE.InstancedMesh(flameGeometry(), flameMaterial(new THREE.Color(1, 1, 1)), 1);
  const grown = ['high', 'low'].map((quality) => new THREE.Mesh(box, growthMaterial(hullMaterial(0, 'hiveark', uniforms), quality)));
  object.add(hull, doors, lights, windows, bays, lamps, flames, sleeve, ...grown);
  return {
    object,
    dispose() {
      doors.dispose();
      flames.dispose();
      flames.geometry.dispose();
      lamps.geometry.dispose();
      box.dispose();
      for (const mesh of object.children) mesh.material.dispose();
    },
  };
}

/** The material of its lights, before their power (see capitallife.js sectionLit). */
function lightsMaterial() {
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  glow.color.setScalar(GLOW_BOOST);
  return glow;
}

/** A flame at each engine mouth of `specs`, as wide as the mouth, all in one draw (lengths: see setFlames). */
function flameMesh(plan, specs) {
  const mesh = new THREE.InstancedMesh(flameGeometry(), flameMaterial(new THREE.Color(plan.colors.engine)), specs.length);
  mesh.name = 'flames';
  mesh.userData.specs = specs;
  mesh.frustumCulled = false; // its instances reach well past the mouths
  return mesh;
}

/**
 * A capital mesh's flames at flame `length` (see flames.js), on a ship of `radius`; a mouth whose engine part (in
 * `engines`, in the plan's order; none: it carries no parts) is broken, or under repair, burns nothing, and one it was
 * improved with (see capitallook.js) burns while any of those do and it is not dark.
 */
export function setFlames(group, length, radius, engines = null) {
  const { flames: mesh, dark } = group.userData, stretch = flameStretch(radius);
  const added = !dark.includes('engines') && (!engines || engines.some(works));
  mesh.userData.specs.forEach((e, i) => {
    const on = e.of ? added : !engines?.[i] || works(engines[i]), wide = on ? 2 * e.radius : 0;
    _size.set(wide, wide, (wide / FLAME_WIDTH) * length * stretch);
    mesh.setMatrixAt(i, _m.compose(_p.set(e.pos[0], e.pos[1], e.pos[2] + LAYER), _unturned, _size));
  });
  mesh.instanceMatrix.needsUpdate = true;
}

/** What each design draws of its own: its markings, structure, lights and marker lamps. */
const DETAIL = { meridian: MERIDIAN_DETAIL, bastion: BASTION_DETAIL, hiveark: HIVE_DETAIL };

/**
 * A capital ship's mesh from its plan at `quality` ('high' or 'low'), in its plan's colours: its `hull`, its `lights`,
 * its `windows`, its `bays`' insides (not drawn from far off) and its `lamps`, a draw each (see capitallife.js), its
 * `flames` (see setFlames), and one more, `doors`, for a plan with bay doors (posed shut, see setDoors); `userData`
 * counts its `windows`, `plates` and gun `mounts` drawn and holds the `uniforms` its life is drawn with. Without `pd`,
 * it carries its parts (see sim/capitalraid.js): its point-defence and terrace mounts are left bare, live turrets drawn
 * apart there, and its bays hold no craft. `improved` says what of it is (`{ levels, dark }`: see capitallook.js), in
 * the same draws, or null.
 */
export const buildCapitalMesh = (plan, quality, pd, improved) => inOneGo(capitalMeshSteps(plan, quality, pd, improved));

/** An improvement's piece (see capitallook.js), painted: small, a round one has half the ship's `sides`. */
const lookPiece = ({ color, at, half, radius }, sides, colors) => paint(radius ? tube(radius, half, sides / 2) : block(...half), colors[color] ?? color).translate(...at);

/** An unlit light keeps this share of its colour. */
const UNLIT = 0.05;
/** Put out the lights and flames of the improvements of capital mesh `group` whose parts are among `dark`, and light the others'. */
export function setDark(group, dark) {
  const { added, lit } = group.userData, { color } = lit.geometry.attributes;
  group.userData.dark = dark;
  for (const { of, start, own } of added) {
    const k = dark.includes(of) ? UNLIT : 1;
    for (let i = 0; i < own.length; i++) color.array[start + i] = own[i] * k;
  }
  color.needsUpdate = true;
}

/** buildCapitalMesh in steps (see core/steps.js): it takes too long for one frame. */
function* capitalMeshSteps(plan, quality = 'high', pd = true, improved = null) {
  const sides = SIDES[quality] ?? SIDES.high, high = quality === 'high', colors = plan.colors, detail = DETAIL[plan.design];
  const ship = { hull: hullOf(plan), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } }; // its own frame
  const skin = quadBatch(), uniforms = lifeUniforms(plan, ship.hull), pieces = lookOf(plan.design, improved?.levels ?? {});
  if (detail.prepare) yield* detail.prepare(quality);
  // A living one is not a navy's plating: its whole hull is its own to draw (see hiveship.js), none of it from its solids.
  const plates = high && !plan.living ? plating(plan, ship, skin, colors) : 0;
  // Which main battery a solid is of, and what a piece of it is to the shader that poses them (see batteries.js).
  const mains = plan.mounts.filter((m) => m.kind === 'main').map((m) => m.name);
  // A living one without its parts wears them all the same, its spitters' heads posed as a navy's mounts are.
  const bare = pd && plan.living ? detail.grown(plan, (i) => barrelCode(mains.length + i)) : null;
  yield;
  const hullPieces = (plan.living ? [] : plan.solids).flatMap((s) => {
    const pieces = solidPieces(s, sides, colors);
    return s.part === 'barrels' ? pieces.map((g) => aGun(g, barrelCode(mains.indexOf(s.mount)))) : pieces;
  });
  yield;
  hullPieces.push(
    ...plan.solids.filter((s) => s.part === 'turret').flatMap((s) => {
      const [barbette, rangefinder] = turretFittings(s, sides, colors); // the ring stays with the hull; the rest turns
      return [barbette, aGun(rangefinder, houseCode(mains.indexOf(s.mount)))];
    }),
    ...(bare ? bare.hull : pd ? plan.mounts.filter((m) => m.kind !== 'main').flatMap((m, i) => mountPieces(m, plan.partColors, barrelCode(mains.length + i))) : []),
  );
  yield;
  hullPieces.push(
    ...detail.markings(plan, sides, skin, colors),
    ...detail.structure(plan, quality, sides, colors),
    ...pieces.hull.map((p) => lookPiece(p, sides, colors)),
    skin.geometry(),
  );
  yield;
  for (const g of hullPieces) if (!g.attributes.aGun) aGun(g, 0); // every piece alike, to merge
  const group = new THREE.Group();
  group.name = 'capital';
  const hull = new THREE.Mesh(mergeGeometries(hullPieces), hullMaterial(plan.fill, plan.design, uniforms));
  hull.name = 'hull';
  yield;
  const glow = lightsMaterial();
  const glows = [...detail.lights(plan, sides, colors), ...(bare?.lights ?? [])], added = [];
  let at = glows.reduce((n, g) => n + g.attributes.color.array.length, 0); // where each of what is added lies in the merged colours
  const mouths = pieces.engines.flatMap((e) => mouthLights(e, sides, colors).map((g) => [e.of, g]));
  for (const [of, g] of [...pieces.lit.map((p) => [p.of, lookPiece(p, sides, colors)]), ...mouths]) {
    glows.push(g);
    added.push({ of, start: at, own: g.attributes.color.array });
    at += g.attributes.color.array.length;
  }
  for (const g of glows) g.setAttribute('aKeep', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(g.userData.keep ? 1 : 0), 1));
  const lights = new THREE.Mesh(mergeGeometries(glows), sectionLit(glow, uniforms));
  lights.name = 'lights';
  yield;
  const panes = buildWindows(plan, ship);
  const windows = new THREE.Mesh(panes.geometry, windowMaterial(plan.design, colors, plan.fill, uniforms));
  windows.name = 'windows';
  windows.renderOrder = -2; // after all that is solid, before any smoke (-1, see effects.js) or glow, which lie over it
  yield;
  // Without parts, what moves round it rides in the same mesh (see capitaltraffic.js), posed far from where it is built.
  // A living one has no bays' insides, craft, crews or running lights (see gen/hiveplan.js).
  const marks = detail.lamps(plan);
  const running = plan.living ? marks.map((pos) => ({ pos, kind: LAMP.marker, color: colors.marker, size: 2.4, phase: 0, bay: -1 })) : lampList(plan, ship.hull, marks, quality);
  const lamps = buildLamps([...(!pd ? firePoints(quality, hash) : plan.living ? [] : craftLamps(plan, high, hash)), ...running], uniforms, ship.hull.reach);
  yield;
  group.add(hull, lights, windows, ...(plan.living ? [] : [bayInsides(plan, pd, high, uniforms, ship.hull.reach)]), lamps);
  yield;
  if (plan.living) {
    const growth = new THREE.Mesh(mergeGeometries(detail.growth(plan, quality)), growthMaterial(hullMaterial(plan.fill, plan.design, uniforms), quality));
    growth.name = 'growth';
    group.add(growth);
    yield;
  }
  const doors = plan.doors.length ? doorMesh(plan, uniforms) : null;
  if (doors) group.add(doors);
  const flames = flameMesh(plan, [...plan.engines, ...pieces.engines]);
  group.add(flames);
  group.userData = { windows: panes.windows, plates, mounts: plan.mounts.length, uniforms, lights: glow, doors, flames, lit: lights, added };
  setDark(group, improved?.dark ?? []);
  if (doors) setDoors(group, plan.doors.map(() => 0));
  setFlames(group, FLAME.top, ship.hull.reach); // at its cruise until the view reads its speed
  return group;
}

/** Its bays' insides, a few pixels from far off; without parts, what moves round it rides in the same mesh (see capitaltraffic.js). */
function bayInsides(plan, pd, high, uniforms, reach) {
  const bays = buildBays(plan, pd, high, !pd), traffic = boxBatch();
  if (pd) layTraffic(traffic, plan, high);
  const inside = new THREE.Mesh(pd ? mergeGeometries([bays, ...traffic.out]) : bays, bayMaterial(uniforms));
  inside.name = 'bays';
  inside.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach + 100); // its breaches' crews and its traffic may be anywhere round it
  const near = new THREE.LOD();
  near.addLevel(inside, 0);
  near.addLevel(new THREE.Object3D(), BAY_FAR);
  return near;
}

/**
 * Its bay doors: each door two halves, upper and lower, one instanced mesh. Each is drawn a layer short of its mouth's
 * plane (see setDoors), so sliding open it passes a layer behind its decks' flanks, not in their plane.
 */
function doorMesh(plan, uniforms) {
  const [hx, hy, hz] = plan.doors[0].half;
  const mesh = new THREE.InstancedMesh(block(hx - LAYER / 2, hy / 2, hz), doorMaterial(plan.colors.door, plan.fill, plan.design, uniforms), plan.doors.length * 2);
  mesh.name = 'doors';
  mesh.frustumCulled = false;
  mesh.userData.specs = plan.doors;
  return mesh;
}

const _m4 = new THREE.Matrix4();

/**
 * Pose a capital mesh's bay doors by how far each is open (`shares`, one a door, 0 shut to 1 open): its halves slide
 * apart from the middle of its mouth, the upper up and the lower down, into the decks over and under its bay. Each is
 * set a layer back from the mouth's plane and stops two layers short of sliding all the way (its outer end then clear
 * of the decks' outer faces, its inner end a layer over the plates of the bay's ceiling or floor, a lip at the mouth's
 * edges): in any of those planes it would flicker into them.
 */
export function setDoors(group, shares) {
  const mesh = group.userData.doors;
  if (!mesh) return;
  mesh.userData.specs.forEach((d, i) => {
    const hy = d.half[1], slide = (hy - DOOR_LIP) * Math.min(1, Math.max(0, shares[i])), x = d.center[0] - Math.sign(d.center[0]) * LAYER / 2;
    for (const [k, side] of [[0, 1], [1, -1]]) mesh.setMatrixAt(2 * i + k, _m4.makeTranslation(x, d.center[1] + side * (hy / 2 + slide), d.center[2]));
  });
  mesh.instanceMatrix.needsUpdate = true;
}

/** A broken Hive-ark's hull `piece`, scorched, its middle `mid` (in the whole ship's frame) at the mesh's own. */
function scorchedHulk(piece, quality, mid) {
  return hulkPieces(piece, quality).map((g) => {
    const color = g.attributes.color;
    for (let i = 0; i < color.array.length; i++) color.array[i] *= SECTION_SCORCH;
    return g.translate(-mid[0], -mid[1], -mid[2]);
  });
}

/**
 * A broken capital's section (see sim/capitalbreak.js) from its `solids` (about its own middle) at `quality`: those
 * solids drawn as on the whole ship, in `colors` darkened by fire, its fittings and lights gone, in `material` (a
 * vertex-coloured one). Its batteries stay as they lay when it broke (`lay`: see createCapitals' layOf). A section
 * that is a whole hull of the Hive-ark (its solids name it) is drawn as that hull was, `mid` where it sat on the ship.
 * One mesh.
 */
export function buildSectionMesh(solids, colors, material, quality = 'high', lay = null, mid = [0, 0, 0]) {
  const sides = SIDES[quality] ?? SIDES.high;
  const burnt = Object.fromEntries(Object.entries(colors).map(([k, c]) => [k, new THREE.Color(c).multiplyScalar(SECTION_SCORCH).getHex()]));
  const pieces = solids[0].piece ? scorchedHulk(solids[0].piece, quality, mid) : solids.flatMap((s) => {
    const drawn = solidPieces(s, sides, burnt);
    return lay ? drawn.map((g) => poseSolid(g, s, lay.plan, lay.pose)) : drawn;
  });
  const mesh = new THREE.Mesh(mergeGeometries(pieces), material);
  mesh.name = 'section';
  return mesh;
}

/** A ring's own stands this near its plane, clear of the spine's cross-section by more than SPINE_SKIN… */
const RING_NEAR = 20, SPINE_SKIN = 4;
/** …and its main battery, out past MAIN_OFF, reaches this far before it. */
const MAIN_NEAR = 80, MAIN_OFF = 190;

/** Whether (x, y) across the Meridian of `plan` is off its spine: what is so beside a ring is the ring's own. */
function offSpineOf(plan) {
  const [halfWidth, halfHeight] = plan.solids.find((s) => s.part === 'spine').half;
  return (x, y) => Math.abs(x) > halfWidth + SPINE_SKIN || Math.abs(y) > halfHeight + SPINE_SKIN;
}

/**
 * Take ring `i` of the Meridian out of its capital mesh `group` (it has torn loose: see sim/finisher.js, and its
 * section is drawn in its place, see capitalfight.js): every triangle of the ring's own drawn to nothing, and its
 * lamps put out.
 */
export function stripRing(group, plan, i) {
  const { z } = plan.rings[i], offSpine = offSpineOf(plan);
  const ofMain = (x, y, pz) => Math.hypot(x, y) > MAIN_OFF && pz <= z + RING_NEAR && pz >= z - MAIN_NEAR;
  const ofRing = (x, y, pz) => (offSpine(x, y) && Math.abs(pz - z) <= RING_NEAR) || ofMain(x, y, pz);
  group.traverse((mesh) => {
    if (mesh.name === 'lamps') {
      const { position, aSize } = mesh.geometry.attributes;
      for (let v = 0; v < position.count; v++) if (ofRing(position.getX(v), position.getY(v), position.getZ(v))) aSize.setX(v, 0);
      aSize.needsUpdate = true;
      return;
    }
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.name === 'sleeve') return; // its flames, doors and shield are not a ring's
    const { geometry } = mesh, position = geometry.attributes.position, index = geometry.index;
    const count = index ? index.count : position.count, of = (k) => (index ? index.getX(k) : k);
    // A ring's triangle lies wholly beside its plane and reaches off the spine (a spoke's starts inside it).
    for (let t = 0; t + 2 < count; t += 3) {
      const corners = [of(t), of(t + 1), of(t + 2)];
      const beside = corners.every((v) => Math.abs(position.getZ(v) - z) <= RING_NEAR);
      const main = corners.every((v) => ofMain(position.getX(v), position.getY(v), position.getZ(v)));
      if (!main && !(beside && corners.some((v) => offSpine(position.getX(v), position.getY(v))))) continue;
      if (index) for (let k = 1; k < 3; k++) index.setX(t + k, corners[0]);
      else for (let k = 1; k < 3; k++) position.setXYZ(t + k, position.getX(t), position.getY(t), position.getZ(t));
    }
    if (index) index.needsUpdate = true;
    else position.needsUpdate = true;
  });
}

const _maw = new THREE.Vector3();
/**
 * Whether the Hive-ark's iris stands open: its heart laid bare for its finisher, or a friend of it within landing range
 * of its maw: you, when it is your side's, or a ship of its own on its way in.
 */
function irisOpen(sim, cap) {
  if (sim.finisher?.cap === cap) return true;
  hullPoint(cap, _maw.fromArray(cap.plan.maw.center), _maw);
  if (cap.side === sim.ship?.side && sim.player.flight.position.distanceTo(_maw) < APPROACH_RANGE) return true;
  return comesIn(sim.wing, cap) || comesIn(sim.enemies, cap);
}

/** Whether one of `ships` is on its way into the maw of `cap`, within landing range of it (at `_maw`). */
function comesIn(ships, cap) {
  for (const ship of ships) if (ship.alive && ship.dock?.cap === cap && ship.flight.position.distanceTo(_maw) < APPROACH_RANGE) return true;
  return false;
}

/** A capital jumping away takes this long to go (seconds), its whole length and more ahead. */
export const LEAVE_TIME = 1.4;

/**
 * The sector's capital ships under `root`, interpolated between steps as the actors are. `effects` lays their
 * arrivals' streaks and flashes. `beforeStep()` before each sim step; `sync(alpha, quality, time)` each frame (`time`
 * the view's clock, for its lamps and what goes on behind its windows); `handle(ev)` for the sim's events; `dispose()`.
 * A capital is a lot to make: `build(quality)` makes those the sector starts with in steps, a generator that yields
 * between them; `sync` makes whatever is not made yet at once.
 * With `atRest` every ship is shown at rest (the Encounters preview).
 */
export function createCapitals(sim, root, effects, { atRest = false } = {}) {
  const drawn = new Map(), lays = new Map(); // by id: a capital's plan and pose, kept after its mesh is gone
  const _hit = new THREE.Vector3(), _eye = new THREE.Vector3(), _back2 = new THREE.Quaternion();
  let seenAt = null; // the view's time last frame
  function* add(cap, quality) {
    const mesh = yield* capitalMeshSteps(cap.plan, quality, !cap.parts, cap.improved);
    root.add(mesh);
    yield;
    const shield = !atRest && cap.parts && (cap.plan.rings.length || cap.plan.veil) ? createShield(cap) : null;
    const breath = !atRest && cap.plan.maw ? createBreath(cap.plan.colors.breath) : null;
    if (breath) mesh.add(breath.mesh);
    const iris = cap.plan.living ? createIris(mesh.getObjectByName('growth').material) : null;
    if (iris) mesh.add(iris.mesh);
    if (shield) mesh.add(shield.mesh);
    yield;
    const life = createLife(cap, mesh.userData.uniforms, { atRest });
    yield;
    const guns = atRest ? null : createBatteries(cap, mesh.userData.uniforms);
    yield;
    lays.set(cap.id, { plan: cap.plan, pose: mesh.userData.uniforms.uGunPose.value });
    drawn.set(cap.id, {
      shield, breath, iris,
      cap, mesh, life, guns,
      small: atRest || cap.parts ? null : createPointGuns(cap, mesh.userData.uniforms, mainGuns(cap.plan).length),
      beacons: atRest || !cap.parts || cap.plan.living ? null : createBeacons(cap, mesh.getObjectByName('lamps'), LAMP.beacon), flame: flameLength(cap.flight.velocity.length(), 0, CRUISE), seen: null, engines: null, prevPos: cap.flight.position.clone(), prevQuat: cap.flight.quaternion.clone(), prevArrival: cap.arrival,
      streaks: null, carry: [0, 0, 0], left: null, // the view's time it jumped away (see sim/finisher.js)
    });
  }
  function remove(d) {
    root.remove(d.mesh);
    d.mesh.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
      if (o.isInstancedMesh) o.dispose(); // its doors' instance buffer
    });
    drawn.delete(d.cap.id);
  }
  /** Where its streaks are laid: its stern, and its widest flanks port and starboard. */
  const tails = (cap) => [[0, 0, cap.hull.max.z], [cap.hull.max.x, 0, 0], [cap.hull.min.x, 0, 0]];
  return {
    *build(quality) {
      for (const cap of sim.capitals) {
        if (drawn.has(cap.id)) continue;
        yield* add(cap, quality);
        yield;
      }
    },
    /** The main batteries of capital `id` and the mesh they stand on (see batteries.js), or null. */
    batteriesOf(id) {
      const d = drawn.get(id);
      return d?.guns ? { guns: d.guns, mesh: d.mesh } : null;
    },
    /** The improvements of capital `id` whose parts are among `dark` go dark, the others are lit (see setDark). */
    setDark: (id, dark) => setDark(drawn.get(id).mesh, dark),
    /** How capital `id`'s guns lie, or lay as its mesh went: its `plan` and `pose` (see batteries.js poseSolid), or null. */
    layOf: (id) => lays.get(id) ?? null,
    beforeStep() {
      for (const d of drawn.values()) {
        d.prevPos.copy(d.cap.flight.position);
        d.prevQuat.copy(d.cap.flight.quaternion);
        d.prevArrival = d.cap.arrival;
      }
    },
    sync(alpha, quality, time) {
      for (const cap of sim.capitals) if (!drawn.has(cap.id)) inOneGo(add(cap, quality));
      for (const d of drawn.values()) {
        if (d.cap.alive) continue;
        if (sim.finisher?.cap !== d.cap || sim.finisher.over !== 'jumped') remove(d); // broken up: its sections are drawn in its place (see capitalfight.js)
        else if (time - (d.left ??= time) >= LEAVE_TIME) remove(d);
        else {
          const k = (time - d.left) / LEAVE_TIME;
          d.mesh.position.copy(d.cap.flight.position).addScaledVector(_back.set(0, 0, -1).applyQuaternion(d.cap.flight.quaternion), 4 * d.cap.plan.length * k ** 3);
          d.mesh.scale.set(1 - k, 1 - k, 1 + 2 * k); // drawn out along its way, and gone
        }
      }
      const pulse = lampPulse(time);
      const dt = seenAt === null ? 0 : Math.max(0, time - seenAt);
      seenAt = time;
      for (const d of drawn.values()) {
        const { cap, mesh } = d;
        if (!cap.alive) continue;
        d.life.step(sim, time, quality, pulse);
        d.guns?.step(sim, dt);
        d.small?.step(sim, dt);
        d.beacons?.step();
        d.shield?.step(dt, time, cap.side === sim.ship?.side ? OWN_SHARE : 1);
        if (cap.plan.living) {
          mesh.userData.lights.color.setScalar(GLOW_BOOST * (cap.crippled ? 0.35 : 0.85 + 0.25 * Math.sin(time * 1.3))); // its seams' light swells slowly, and dims
          d.breath?.set(sim.finisher?.cap === cap && sim.finisher.flown && !sim.finisher.over ? sim.finisher.time : null);
          d.iris.step(irisOpen(sim, cap), dt);
        }
        mesh.position.lerpVectors(d.prevPos, cap.flight.position, alpha);
        mesh.quaternion.slerpQuaternions(d.prevQuat, cap.flight.quaternion, alpha);
        if (cap.doors.length) setDoors(mesh, cap.doors.map((door) => door.swing)); // each door as far open as the sim has it
        mesh.userData.flames.visible = !cap.crippled; // crippled: its drives are cold
        d.flame = easeFlame(d.flame, flameLength(cap.flight.velocity.length(), 0, CRUISE), d.seen === null ? 0 : Math.max(0, time - d.seen));
        d.seen = time;
        if (!d.engines && cap.parts?.length) d.engines = cap.parts.filter((part) => part.role === 'engine');
        setFlames(mesh, d.flame, cap.radius, d.engines);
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
      for (const d of drawn.values()) {
        d.life.hear(ev, sim.time);
        d.small?.hear(ev);
      }
      if (ev.type === 'hit' && ev.shield && ev.targetId !== null) {
        for (const d of drawn.values()) {
          const part = d.shield && d.cap.parts.find((p) => p.id === ev.targetId);
          if (!part || !shielded(part)) continue;
          _back2.copy(d.cap.flight.quaternion).invert();
          _hit.copy(ev.pos).sub(d.cap.flight.position).applyQuaternion(_back2);
          _eye.copy(sim.player.flight.position).sub(d.cap.flight.position).applyQuaternion(_back2);
          d.shield.hit(ripplePoint(_hit, _eye, part.mount.section, _hit, d.cap.plan.veil));
        }
      }
      if (ev.type === 'ringTorn' && drawn.has(ev.id)) {
        const { mesh, life, cap: { plan } } = drawn.get(ev.id);
        stripRing(mesh, plan, ev.ring);
        life.tear(plan.rings[ev.ring].z, RING_NEAR, offSpineOf(plan));
      }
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
