// What makes a capital ship read as lived in (see docs/superpowers/specs/2026-12-21-living-capitals-design.md):
// small windows in a few groups on a mostly plain hull (one draw: each row a strip, its panes, shutters and the alarm
// cut in the shader),
// the insides of its bays (one merged mesh), its lamps (one draw of points), and the state it is in (§4: at rest, on
// watch, battle stations, damaged, crippled, falling), worked out each frame from the sim; what burns where its parts
// broke is breach.js's and what moves round it capitaltraffic.js's, drawn in the same draws. Show only: it reads the sim
// and never writes to it, and its variety is a hash of its own, never a stream of the run. Nothing is allocated a frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullGap, nearHull } from '../sim/boss.js';
import { works } from '../sim/capitalraid.js';
import { solidGap, solidOut } from '../sim/solids.js';
import { STATION_RANGE, threatens } from '../sim/yourcapital.js';
import { BROADSIDE_EVERY, CORE_WINDOW } from '../sim/capitalfight.js';
import { mountUniforms } from './batteries.js';
import { BEACON_OVER, pointMounts } from './pointguns.js';
import { FILL_FACING, addFill } from './fill.js';
import { BREACH, CREW_FROM, CREW_VERTEX, FIRE, FIRE_LIGHT, FIRE_VERTEX, breachUniforms, createBreaches, layCrews } from './breach.js';
import { CRAFT_LAMP_DECLARE, CRAFT_LAMP_MAIN, CRAFT_VERTEX, craftUniforms, createTraffic } from './capitaltraffic.js';

/**
 * What is laid flat on the hull stands in layers, each this far over the one under it: more than a 24-bit depth buffer
 * tells apart at twice a capital's length, with the view's near plane (see capital.js and tests/capitaldepth.test.js).
 */
export const LAYER = 0.5;

/** An enemy this near its hull puts it on watch (battle stations: yourcapital.js STATION_RANGE). */
export const WATCH_RANGE = 900;
/** It is at rest once no enemy has been within WATCH_RANGE for this long… */
export const REST_AFTER = 3;
/** …and stays at battle stations this long after the last enemy within STATION_RANGE, or the last shell of a broadside… */
export const STATION_HOLD = 4;
/** …or until past the next broadside, so one trade of them never lets the shutters flap. */
export const BROADSIDE_HOLD = BROADSIDE_EVERY + 1;
/** Crippled, its power dies section by section over this long. */
export const POWER_DOWN = 6;
/** Falling, its lights die from the core outward while its core lies exposed, and what is left over this much of its break-up. */
export const FALL_DARK = CORE_WINDOW - 2;
const BREAKUP_DARK = 3;
/** Damaged: its bar under this share, or this share of its parts down. */
export const DAMAGED_BAR = 0.7;
export const DAMAGED_PARTS = 0.2;

/** Its length is cut into this many sections, each with its own power. */
export const SECTIONS = 8;
const MAX_BAYS = 12;
/** A row's strip's height (its window, and the alarm's bar under it). */
const STRIP = 3;
/** Past this from the ship's middle its bays' insides are not drawn. */
export const BAY_FAR = 1500;
const DOUBLE_FLASH = 2; // seconds between a strobe's double flashes
const FLICKER_RATE = 11; // a damaged section's flicker, steps a second

/**
 * Each design's character (§3). `rows`: the decks' spacing in a group of windows; `pitch`: a window's along its row;
 * `rooms`: the share of its rooms that are on; `glass` a dark window's paint and `shutter` a shutter's (of the hull's);
 * `tint` and `share`: a second window colour and the share of rooms that wear it; `glow`: how bright a lit window
 * burns; `shutting`: seconds its shutters take.
 */
export const LOOKS = Object.freeze({
  meridian: Object.freeze({ rows: 4.8, pitch: 2.3, rooms: 0.74, glass: 0.22, shutter: 0.6, tint: 0xcfe2ff, share: 0.3, glow: 1.05, shutting: 2 }),
  bastion: Object.freeze({ rows: 5.4, pitch: 2.4, rooms: 0.8, glass: 0.4, shutter: 0.9, tint: 0xff9a62, share: 0.09, glow: 1.5, shutting: 3 }),
  hiveark: Object.freeze({ rows: 6, pitch: 3, rooms: 0.12, glass: 0.18, shutter: 0.6, tint: 0x9fe8c8, share: 0.4, glow: 0.7, shutting: 3 }), // none laid: its windows are its hull's
});

/** A fixed scatter in [0, 1) for `i`: no stream, the same every build. */
export const scatter = (i) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** The section of a ship of `plan`'s frame that `z` along it is in, `min` and `span` its hull's. */
export const sectionAt = (z, min, span) => Math.min(SECTIONS - 1, Math.max(0, Math.floor(((z - min) / span) * SECTIONS)));

/** The uniforms one ship's windows, bays, lights and lamps share: `uniforms`, set by createLife's step. */
export function lifeUniforms(plan, hull) {
  const [fore, mid, aft] = (plan.sections ?? []).map((s) => s.z);
  return {
    // Its three sections (see sim/capitalraid.js): where one ends and the next begins along it, how dead each is (0 to
    // 1, fallen), and whether its forge burns for a finisher.
    uCut: { value: new THREE.Vector2(...(plan.sections ? [(fore + mid) / 2, (mid + aft) / 2] : [-Infinity, Infinity])) },
    uDead: { value: new THREE.Vector3() },
    uBurn: { value: 0 },
    uTime: { value: 0 },
    uSpan: { value: new THREE.Vector2(hull.min.z, 1 / (hull.max.z - hull.min.z)) },
    uPower: { value: new Float32Array(SECTIONS).fill(1) },
    uShut: { value: 0 },
    uRed: { value: 0 },
    uPeople: { value: 0 },
    uBayOn: { value: new Float32Array(MAX_BAYS).fill(1) },
    uBayOpen: { value: new Float32Array(MAX_BAYS).fill(plan.doors.length ? 0 : 1) },
    uLamp: { value: 1 },
    ...breachUniforms(),
    ...craftUniforms(),
    ...mountUniforms(plan),
  };
}

/** GLSL: how dead the section of the ship at `z` along it is. */
export const DEAD = `
uniform vec2 uCut;
uniform vec3 uDead;
float sectionDead( float z ) { return z < uCut.x ? uDead.x : z > uCut.y ? uDead.z : uDead.y; }`;
const POWER = `
uniform float uPower[ ${SECTIONS} ];
uniform vec2 uSpan;${DEAD}
float sectionPower( float z ) { return uPower[ int( clamp( ( z - uSpan.x ) * uSpan.y, 0.0, 0.999 ) * ${SECTIONS}.0 ) ] * ( 1.0 - sectionDead( z ) ); }`;
const HASH = `
float lifeHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }`;

/** `shader` with `head` before its main and `body` after `anchor`; throws when the anchor is gone, so a three upgrade fails loudly. */
function patch(source, anchor, text) {
  if (!source.includes(anchor)) throw new Error(`three's shader no longer has ${anchor}`);
  return source.replace(anchor, text);
}

// --- Windows -------------------------------------------------------------------------------------------------------

function windowPatch(shader) {
  const { uniforms, look } = this.userData.windows;
  addFill(shader, this.userData.fill, `0.4 + 0.6 * ${FILL_FACING}`);
  Object.assign(shader.uniforms, uniforms);
  shader.uniforms.uWindow = { value: look.window };
  shader.uniforms.uTint = { value: look.tint };
  shader.uniforms.uPitch = { value: look.pitch };
  shader.uniforms.uLook = { value: new THREE.Vector3(look.glass, look.shutter, look.glow) };
  shader.uniforms.uShare = { value: new THREE.Vector2(look.share, look.rooms) };
  shader.vertexShader = patch(shader.vertexShader, '#include <common>', '#include <common>\nattribute vec4 aStrip;\nvarying vec4 vStrip;\nvarying vec3 vShipAt;');
  shader.vertexShader = patch(shader.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvStrip = aStrip;\nvShipAt = position;');
  shader.fragmentShader = patch(shader.fragmentShader, '#include <common>', `#include <common>
varying vec4 vStrip;
varying vec3 vShipAt;
uniform float uTime, uShut, uRed, uPeople, uPitch;
uniform vec3 uWindow, uTint;
uniform vec3 uLook;
uniform vec2 uShare;${POWER}${HASH}${BREACH}`);
  // A strip: aStrip is (units along its row, 0 at its foot to 1 at its head, its row's number — 100 more where the
  // alarm shows under it — and its shutter's delay). Only the window panes and that alarm are drawn, so the hull's own
  // plating shows between them; smaller than a few pixels, a pane fades to its share of the pitch.
  shader.fragmentShader = patch(shader.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
  vec3 windowGlow = vec3( 0.0 );
  {
    float cell = vStrip.x / uPitch, v = vStrip.y, row = floor( vStrip.z + 0.5 ); // whole, or its hash speckles
    float alarm = step( 99.5, row );
    float i = floor( cell ), u = fract( cell );
    float aa = max( fwidth( cell ), 1e-4 ), av = max( fwidth( v ), 1e-4 );
    float far = smoothstep( 0.3, 0.8, aa );
    float pu = mix( smoothstep( 0.14 - aa, 0.14 + aa, u ) * ( 1.0 - smoothstep( 0.82 - aa, 0.82 + aa, u ) ), 0.68, far );
    float pv = smoothstep( 0.34 - av, 0.34 + av, v ) * ( 1.0 - smoothstep( 0.92 - av, 0.92 + av, v ) );
    float pane = pu * pv;
    float room = floor( ( i + floor( row * 7.0 ) ) / 3.0 );
    float period = 14.0 + 50.0 * lifeHash( vec2( room, row ) );
    float slot = floor( uTime / period + lifeHash( vec2( row, room ) ) );
    float on = step( lifeHash( vec2( room + slot * 17.0, row ) ), uShare.y );
    vec3 tone = mix( uWindow, uTint, step( lifeHash( vec2( room, row + 0.5 ) ), uShare.x ) );
    tone *= 0.75 + 0.35 * lifeHash( vec2( room + 2.0, row ) );
    float lit = mix( on, uShare.y, smoothstep( 0.3, 0.8, aa / 3.0 ) ); // rooms, three windows each, show from further off than windows
    if ( uPeople > 0.5 && aa < 0.12 && lifeHash( vec2( room + 9.0, row ) ) < 0.45 ) { // somebody crossing behind the glass
      float h = lifeHash( vec2( row + 4.0, room ) );
      float at = abs( fract( uTime * ( 0.02 + 0.03 * h ) + h ) * 2.0 - 1.0 ) * 3.0; // there and back across its room
      float inRoom = i + floor( row * 7.0 ) - room * 3.0 + u;
      float body = step( abs( inRoom - at ), 0.14 ) * step( v, 0.68 );
      float head = step( length( vec2( ( inRoom - at ) * uPitch, ( v - 0.73 ) * ${STRIP.toFixed(2)} ) ), 0.2 );
      lit *= 1.0 - 0.85 * max( body, head );
    }
    float shut = step( vStrip.w + 1e-4, uShut ); // the wave of shutters
    vec4 breach = breachAt( vShipAt, uTime );
    float power = sectionPower( vShipAt.z ) * ( 1.0 - breach.x ); // none where the hull is burnt
    vec3 wall = diffuseColor.rgb;
    float slit = 1.0 - smoothstep( 0.52 - av, 0.52 + av, v ); // the sill a shutter leaves lit
    diffuseColor.rgb = wall * mix( uLook.x, uLook.y, shut );
    windowGlow = tone * uLook.z * lit * power * mix( 1.0, slit * 0.7, shut );
    // The alarm: a short dim red bar under the groups that carry it, as the shutters close.
    float bar = alarm * shut * uRed * power * smoothstep( 0.06 - av, 0.06 + av, v ) * ( 1.0 - smoothstep( 0.26 - av, 0.26 + av, v ) );
    diffuseColor.rgb *= 1.0 - bar;
    windowGlow = mix( windowGlow, vec3( 0.5, 0.07, 0.04 ), bar );
    diffuseColor.a = max( pane, bar ) * ( 1.0 - smoothstep( 0.3, 0.8, breach.x ) );
  }`);
  shader.fragmentShader = patch(shader.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += windowGlow;');
}

/** The windows' material for a ship of `design`, its panes lit in the hull's `fill` (see fill.js) over its own plating. */
export function windowMaterial(design, colors, fill, uniforms) {
  const look = LOOKS[design];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2, transparent: true, depthWrite: false }); // what is between the panes is the hull's own
  material.userData.fill = { value: fill };
  material.userData.windows = { uniforms, look: { ...look, window: new THREE.Color(colors.window), tint: new THREE.Color(look.tint) } };
  material.onBeforeCompile = windowPatch;
  return material;
}

/**
 * The window strips of a ship of `design`: `add(a, b, n, up, along, row, delayA, delayB, color)` lays one from `a` to
 * `b` (its middle line), facing `n`, its height along `up`, `along` units into its row at `a`; `windows` counts them.
 */
function stripBatch(pitch) {
  const pos = [], nor = [], col = [], strip = [], idx = [];
  return {
    windows: 0,
    add(a, b, n, up, along, row, delayA, delayB, color) {
      const base = pos.length / 3, half = STRIP / 2, end = along + a.distanceTo(b);
      for (const [p, s, v, d] of [[a, along, 0, delayA], [b, end, 0, delayB], [b, end, 1, delayB], [a, along, 1, delayA]]) {
        const k = v ? half : -half;
        pos.push(p.x + up.x * k, p.y + up.y * k, p.z + up.z * k);
        nor.push(n.x, n.y, n.z);
        col.push(color.r, color.g, color.b);
        strip.push(s, v, row, d);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      this.windows += Math.floor(end / pitch) - Math.floor(along / pitch);
    },
    geometry() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aStrip', new THREE.Float32BufferAttribute(strip, 4));
      g.setIndex(idx);
      return g;
    },
  };
}

/** A shutter's delay (0 to 1 of its wave) at (y, z) of row `row`: the Meridian's one wave bow to stern, the Bastion's deck by deck, unevenly. */
function shutterDelay(design, hull, y, z, row) {
  const along = (z - hull.min.z) / (hull.max.z - hull.min.z);
  if (design !== 'bastion') return 0.96 * along;
  const down = (hull.max.y - y) / (hull.max.y - hull.min.y); // the top deck first
  return Math.min(0.96, 0.6 * (Math.floor(down * 4) / 4) + 0.2 * scatter(row) + 0.2 * along);
}

const UP = new THREE.Vector3(0, 1, 0);

/** Whether `p` is inside one of the plan's bays (grown by `pad`), or its mouth. */
function inBay(plan, p, pad) {
  for (const b of plan.bays) {
    if (Math.abs(p.x - b.center[0]) < b.half[0] + pad && Math.abs(p.y - b.center[1]) < b.half[1] + pad && Math.abs(p.z - b.center[2]) < b.half[2] + pad) return true;
  }
  return false;
}

const SLAB = 16; // the length of the slabs along a ship its solids are sorted into

/** Whether `p`, in the ship's own frame, is farther than `gap` outside every solid of `solids`: only those reaching its slab are measured. */
function clearOfSolids(solids, gap) {
  const slabs = new Map();
  for (const s of solids) {
    const reach = s.extent + gap;
    for (let k = Math.floor((s.center.z - reach) / SLAB); k <= Math.floor((s.center.z + reach) / SLAB); k++) {
      if (!slabs.has(k)) slabs.set(k, []);
      slabs.get(k).push(s);
    }
  }
  return (p) => {
    for (const s of slabs.get(Math.floor(p.z / SLAB)) ?? []) {
      const reach = s.extent + gap;
      if (p.distanceToSquared(s.center) < reach * reach && solidGap(s, p) <= gap) return false;
    }
    return true;
  };
}

/**
 * Where each design's windows are: a few groups where people would be (its bridge or citadel, over its bays' mouths, a
 * crew deck here and there), the rest of its plate bare. `flat(x, y, z, nx, nz, length, rows)` is a group on an upright
 * face at (x, y, z) facing (nx, 0, nz); `arc(z, facing, radius, angle, length, rows)` one bent round a ring's side.
 * `slope(side, y, z, length, rows)` is one on the hull's
 * flank wherever it stands there, leaning as it does. The bridge's and the bays' groups carry the alarm (`alarm`).
 */
const WINDOWS = Object.freeze({
  meridian(plan, flat, arc) {
    const bridge = plan.solids.find((s) => s.part === 'bridge'), [, by, bz] = bridge.center, [bx, bh, bd] = bridge.half;
    for (const side of [1, -1]) flat(side * bx, by + bh - 13, bz, side, 0, 2 * bd - 8, 5, true);
    for (const end of [1, -1]) flat(0, by + bh - 13, bz + end * bd, 0, end, 2 * bx - 8, 5, true);
    for (const b of plan.bays) flat(b.center[0] + b.open[0] * b.half[0], b.center[1] + b.half[1] + 12, b.center[2], b.open[0], 0, 2 * b.half[2], 3, true);
    for (const side of [1, -1]) {
      // Low on the fore block (its hull code is above); on the upper deck plates between the bays' groups, clear of the
      // guns abeam (at 135); along the lower plates; and either side of the aft block's band.
      for (const [z, y, length, rows] of [[-326, -24, 60, 5], [-274, -32, 36, 3], [-226, -34, 48, 4], [-228, 36, 40, 4], [228, 36, 40, 4], [-44, 34, 40, 4], [-46, -34, 40, 4], [44, 34, 40, 3], [46, -34, 44, 4], [226, -34, 48, 3], [312, 22, 60, 5], [350, -24, 40, 4]]) {
        flat(side * 80, y, z, side, 0, length, rows);
      }
    }
    for (const [k, r] of plan.rings.entries()) for (const end of [1, -1]) {
      for (const [angle, length] of [[0.55, 76], [3.5, 46]]) arc(r.z + end * r.half, end, r.inner + 18, angle + k * 1.9, length, 3);
    }
  },

  hiveark() {}, // its few windows are drawn in its hull (see hiveship.js)

  bastion(plan, flat, arc, slope) {
    flat(0, 214, 222, 0, -1, 76, 1, true); // its bridge
    for (const b of plan.bays) slope(b.open[0], 11, b.center[2], 34, 1, true); // on the edge of the shelf over each bay
    for (const side of [1, -1]) {
      for (const [y, z, length, rows] of [[150, 262, 64, 2], [186, 262, 48, 1], [-20, -270, 46, 2], [-22, -86, 24, 2], [-24, 164, 22, 2], [-26, 336, 52, 2]]) slope(side, y, z, length, rows);
    }
  },
});

/**
 * The windows of `plan` on `ship` (its hull in its own frame), its WINDOWS groups, each row broken wherever anything
 * stands over it, at a gun or a bay. Returns `{ geometry, windows }`.
 */
export function buildWindows(plan, ship) {
  if (!BUILT.has(plan)) BUILT.set(plan, layWindows(plan, ship));
  const { geometry, windows } = BUILT.get(plan);
  return { geometry: geometry.clone(), windows };
}

/** Each plan's windows, laid once: a ship of it built again takes a copy. */
const BUILT = new WeakMap();

function layWindows(plan, ship) {
  const look = LOOKS[plan.design], batch = stripBatch(look.pitch);
  const color = new THREE.Color(plan.colors.hull);
  const mounts = plan.mounts.map((m) => new THREE.Vector3(...m.pos));
  const proud = 2 * LAYER, open = clearOfSolids(ship.hull.solids, proud * 0.5), outside = clearOfSolids(ship.hull.solids, 0);
  const clear = (p) => open(p) && !inBay(plan, p, 0.6) && !mounts.some((m) => m.distanceToSquared(p) < 36);
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), t = new THREE.Vector3(), behind = new THREE.Vector3();
  let row = 0;
  /**
   * One row along `point(s, out)` (the row's middle line, 0 to `length`), sampled every `step`, facing `normal(s)`, its
   * height along `up(s)`: each clear run of it, trimmed to whole windows, a strip per `piece` windows, the alarm under it
   * where `alarm`.
   */
  function lay(length, step, piece, point, normal, up, alarm) {
    const number = (row++ % 97) + (alarm ? 100 : 0);
    let start = null;
    const flush = (end) => {
      if (start === null) return;
      const first = Math.ceil(start / look.pitch - 1e-6), last = Math.floor(end / look.pitch + 1e-6); // whole windows
      start = null;
      if (last - first < 2) return;
      for (let k = first; k < last; k += piece) {
        const s0 = k * look.pitch, s1 = Math.min(last, k + piece) * look.pitch;
        point(s0, a);
        point(s1, b);
        batch.add(a, b, normal((s0 + s1) / 2), up((s0 + s1) / 2), s0, number, shutterDelay(plan.design, ship.hull, a.y, a.z, row), shutterDelay(plan.design, ship.hull, b.y, b.z, row), color);
      }
    };
    /** Whether a window can stand at `s`: nothing over it, and hull behind it. */
    const ok = (s) => {
      point(s, p);
      const u = up(s), n = normal(s);
      return [-STRIP / 2, STRIP / 2].every((k) => clear(t.copy(p).addScaledVector(u, k)) && !outside(behind.copy(t).addScaledVector(n, -proud - 0.2)));
    };
    let last = 0;
    for (let s = 0; s <= length + 1e-9; s += step) {
      if (ok(s)) {
        start ??= s;
        last = s;
      } else flush(last);
    }
    flush(last);
  }

  /** How far the `j`th of `rows` rows of a group stands over its middle, and how long it is: ragged, so no group is a slab. */
  const shape = (j, rows, length) => [(j - (rows - 1) / 2) * look.rows, length * (0.65 + 0.35 * scatter(row * 3 + j))];
  const flat = (x, y, z, nx, nz, length, rows, alarm = false) => {
    const n = new THREE.Vector3(nx, 0, nz), across = new THREE.Vector3().crossVectors(UP, n); // so across × up = the face's normal
    for (let j = 0; j < rows; j++) {
      const [over, long] = shape(j, rows, length);
      lay(long, 0.8, Infinity, (s, out) => out.set(x, y + over, z).addScaledVector(across, s - long / 2).addScaledVector(n, proud), () => n, () => UP, alarm && j === 0);
    }
  };
  const radial = (angle, out) => out.set(Math.cos(angle), Math.sin(angle), 0);
  const upV = new THREE.Vector3();
  const arc = (z, facing, radius, angle, length, rows) => {
    const normal = new THREE.Vector3(0, 0, facing);
    for (let j = 0; j < rows; j++) {
      const [over, long] = shape(j, rows, length), r = radius + over, at = (s) => angle - (facing * (s - long / 2)) / r;
      lay(long, 1.2, 4, (s, out) => radial(at(s), out).multiplyScalar(r).setZ(z + facing * proud), () => normal, (s) => radial(at(s), upV), false);
    }
  };
  const { solids } = ship.hull, out = new THREE.Vector3(), foot = new THREE.Vector3();
  const slope = (side, y, z, length, rows, alarm = false) => {
    foot.set(side * 400, y, z); // walked in to the hull
    let on = null;
    for (let left = Infinity; left > 0.05;) {
      left = Infinity;
      for (const s of solids) { const gap = solidGap(s, foot); if (gap < left) [left, on] = [gap, s]; }
      foot.x -= side * left;
    }
    solidOut(on, foot, out);
    const n = new THREE.Vector3(out.x, out.y, 0).normalize(), u = new THREE.Vector3(-n.y * side, Math.abs(n.x), 0), across = new THREE.Vector3().crossVectors(u, n), at = foot.clone();
    for (let j = 0; j < rows; j++) {
      const [over, long] = shape(j, rows, length);
      lay(long, 0.8, Infinity, (s, o) => o.copy(at).addScaledVector(u, over).addScaledVector(across, s - long / 2).addScaledVector(n, proud), () => n, () => u, alarm && j === 0);
    }
  };
  WINDOWS[plan.design](plan, flat, arc, slope);
  return { geometry: batch.geometry(), windows: batch.windows };
}

// --- Bays ----------------------------------------------------------------------------------------------------------

/** Painted boxes, in the ship's frame: each a part of one bay's inside, with how it glows and how it moves. */
export function boxBatch() {
  const out = [], c = new THREE.Color();
  return {
    out,
    /**
     * A box ±(hx, hy, hz) at (x, y, z) in `color`: `glow` a light source's boost (0: lit by the bay's lamps), `move` (x,
     * z, phase) a walk to and fro.
     */
    add(bay, x, y, z, hx, hy, hz, color, glow = 0, move = null) {
      const g = new THREE.BoxGeometry(2 * hx, 2 * hy, 2 * hz).translate(x, y, z).toNonIndexed();
      g.deleteAttribute('uv');
      const n = g.attributes.position.count, col = new Float32Array(3 * n), info = new Float32Array(2 * n), walk = new Float32Array(3 * n);
      const normal = g.attributes.normal;
      for (let i = 0; i < n; i++) {
        // Baked light: from the ceiling down, brighter on what faces up and out of the mouth.
        const shade = glow ? 1 : 0.55 + 0.45 * Math.max(0, normal.getY(i)) + 0.2 * Math.abs(normal.getX(i));
        c.set(color).multiplyScalar(shade).toArray(col, 3 * i);
        info.set([glow, bay], 2 * i);
        if (move) walk.set(move, 3 * i);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      g.setAttribute('aBay', new THREE.BufferAttribute(info, 2));
      g.setAttribute('aMove', new THREE.BufferAttribute(walk, 3));
      out.push(g);
    },
  };
}

/** A bay's colours by design: its walls, floor, crates, the paint of its lane and of its crews' suits, and its lamps. */
const BAY_COLORS = Object.freeze({
  meridian: Object.freeze({ wall: 0x3c4653, floor: 0x252d38, crate: 0x4c6582, lane: 0xd9d4c2, suit: [0xd89a3c, 0xc9ced6, 0x3f73b8], lamp: 0xeaf4ff, craft: 0xb9b4a6, mark: 0x2d6fb8, hatch: 0xc9a04a }),
  bastion: Object.freeze({ wall: 0x4a3a2c, floor: 0x2c251f, crate: 0x8a4a30, lane: 0xd8a455, suit: [0xc9642e, 0xb8b0a0, 0x8a2f26], lamp: 0xffd59a, craft: 0x8b8178, mark: 0xa0682c, hatch: 0xc98a3a }),
});

/** A parked craft, its nose along `s` (out of the mouth), at (x, y, z): under 5 long, wings and a canopy. */
function parked(batch, k, x, y, z, s, len, c) {
  const l = len / 2;
  batch.add(k, x, y + 0.9, z, l, 0.45, 0.6, c.craft);
  batch.add(k, x + s * (l + 0.35), y + 0.85, z, 0.4, 0.25, 0.3, c.craft);
  batch.add(k, x - s * l * 0.35, y + 0.8, z, 0.7, 0.12, 2.1, c.craft);
  batch.add(k, x - s * l * 0.35, y + 0.95, z, 0.2, 0.08, 2.2, c.mark);
  batch.add(k, x - s * (l - 0.4), y + 1.7, z, 0.5, 0.55, 0.1, c.mark);
  batch.add(k, x + s * l * 0.45, y + 1.45, z, 0.6, 0.18, 0.32, 0x1b2430);
  batch.add(k, x - s * (l + 0.15), y + 0.9, z, 0.12, 0.25, 0.4, 0x6fc4ff, 1.6);
  for (const side of [1, -1]) batch.add(k, x, y + 0.25, z + side * 0.7, 0.15, 0.25, 0.1, 0x2a2e34);
}

/**
 * The insides of `plan`'s bays, one geometry: a back wall with a deck office over its hatch, ceiling lamps, strip lights
 * down the sides, a floor with a marked lane, crates, crew, and with `craft` two parked fighters and a shuttle (without:
 * one carrying its parts, whose bays are targets, so nothing there looks like a ship). Without `high` no crates or crew. With
 * `crews` the figures that work at its breaches are in it too (see breach.js). The middle of the floor, 8 either
 * side, is left free: you land there.
 */
export function buildBays(plan, craft = true, high = true, crews = false) {
  const c = BAY_COLORS[plan.design], batch = boxBatch();
  plan.bays.forEach((bay, k) => {
    const [cx, cy, cz] = bay.center, [hx, hy, hz] = bay.half, s = bay.open[0];
    const floor = cy - hy, ceil = cy + hy, back = cx - s * hx, deep = 2 * hx;
    const at = (d) => back + s * d; // d units out from the back wall
    const flat = (d, y, z, hd, hh, hw, color, glow, move) => batch.add(k, at(d), y, z, hd, hh, hw, color, glow, move);
    // The back wall (clear of the glow the hull's lights lay on it, see capital.js) and its ribs, the hatch into the
    // ship, and the deck office high over it.
    flat(2.3, cy, cz, 0.1, hy - 1.2, hz - 1.2, c.wall);
    for (const z of [-hz + 3, -9, 9, hz - 3]) flat(2.8, cy, cz + z, 0.4, hy - 1.2, 0.35, c.floor);
    flat(2.6, floor + 9.4, cz, 0.2, 0.3, 4.3, c.hatch, 0.9);
    for (const z of [-4, 4]) flat(2.6, floor + 5.2, cz + z, 0.2, 4, 0.3, c.hatch, 0.9);
    flat(2.65, floor + 5, cz, 0.15, 4, 3.7, 0x0b0d11);
    flat(3.6, ceil - 12.6, cz, 1.2, 0.25, 11, c.floor); // the office's balcony
    for (let z = -9; z <= 9; z += 3) flat(2.8, ceil - 10, cz + z, 0.15, 1.3, 1.1, c.lamp, z === 3 ? 0.35 : 0.9);
    flat(4.7, ceil - 11.6, cz, 0.08, 0.08, 11, c.lane);
    // Ceiling lamps and the side walls' strips.
    for (const z of [-11, 0, 11]) flat(deep * 0.55, ceil - 1.5, cz + z, deep * 0.3, 0.2, 0.55, c.lamp, 1.7);
    for (const side of [1, -1]) {
      flat(deep * 0.5, floor + 15, cz + side * (hz - 1.3), deep * 0.34, 0.3, 0.2, c.lamp, 1.2);
      flat(deep * 0.5, floor + 6, cz + side * (hz - 1.2), deep * 0.45, 0.2, 0.15, c.hatch);
    }
    // The floor, its lane either side of the landing spot, and the sill's hazard marks.
    const front = plan.doors.length ? deep - 4.8 : deep - 1.4; // behind a door's slab, if it has one
    flat((2 + front) / 2, floor + 1.2, cz, (front - 2) / 2, 0.1, hz - 1.2, c.floor);
    for (const side of [1, -1]) flat(deep * 0.48, floor + 1.9, cz + side * 8, deep * 0.32, 0.08, 0.25, c.lane, 0.8);
    for (let z = -hz + 2.5; z <= hz - 2.5; z += 3) flat(front - 0.8, floor + 1.9, cz + z, 0.7, 0.08, 0.7, c.hatch, 0.6);
    // Crates and crew, at high quality only.
    const stack = (d, z, n) => {
      if (!high) return;
      for (let i = 0; i < n; i++) flat(d + (i % 2) * 2.3, floor + 2.3 + Math.floor(i / 2) * 2.2, cz + z, 1.05, 1, 1.3, c.crate);
      flat(d, floor + 2.3, cz + z, 1.15, 0.12, 1.4, c.floor);
    };
    stack(5, -(hz - 4.2), 5);
    stack(23, -(hz - 3.4), 3);
    if (craft) {
      parked(batch, k, at(9), floor + 1.3, cz + hz - 5.6, s, 4, c);
      parked(batch, k, at(19), floor + 1.3, cz + hz - 5.6, s, 4, c);
      parked(batch, k, at(14), floor + 1.3, cz - (hz - 5.6), s, 4.6, c); // the shuttle, boxier
      flat(13.4, floor + 3.2, cz - (hz - 5.6), 1.5, 0.8, 0.95, c.craft);
    } else {
      stack(8, hz - 5, 6);
      stack(17, hz - 4, 4);
      stack(14, -(hz - 7), 4);
    }
    // Its crew: some walking the deck, some at work, each with a work light; all clear of the middle.
    for (let i = 0; i < (high ? 6 : 0); i++) {
      const h = scatter(k * 31 + i), side = i % 2 ? 1 : -1, z = cz + side * (9.6 + 0.6 * scatter(k * 17 + i * 3));
      const d = 5 + (Math.floor(i / 2) + 0.6 * h) * ((deep - 11) / 3); // three to a side, apart
      const walk = i < 4 ? [s * (1.5 + 2.5 * scatter(i + k)), 0, h * 6.283] : null;
      const suit = c.suit[i % c.suit.length];
      flat(d, floor + 2.25, z, 0.28, 0.95, 0.36, suit, 0, walk);
      flat(d, floor + 3.5, z, 0.27, 0.27, 0.27, c.lane, 0, walk);
      flat(d + 0.32, floor + 2.6, z, 0.07, 0.12, 0.12, c.lamp, 1.8, walk);
    }
  });
  if (crews && high) layCrews(batch, c);
  return mergeGeometries(batch.out);
}

function bayPatch(shader) {
  Object.assign(shader.uniforms, this.userData.uniforms);
  shader.vertexShader = patch(shader.vertexShader, '#include <common>', `#include <common>
attribute vec2 aBay;
attribute vec3 aMove;
varying vec2 vBay;
varying vec3 vShipAt;
uniform float uTime;${CREW_VERTEX}${CRAFT_VERTEX}`);
  shader.vertexShader = patch(shader.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
vBay = aBay;
vShipAt = position;
if ( aBay.y < -0.5 ) { // the traffic round it (see capitaltraffic.js)
  float shade;
  transformed = craftAt( position, normal, int( -aBay.y - 0.5 ), aMove.z, aBay.x, shade );
  vColor.rgb *= shade;
} else transformed.xz += aMove.xy * sin( uTime * 0.45 + aMove.z );
if ( aBay.y > ${CREW_FROM - 0.5} ) transformed = crewAt( position, int( aBay.y + 0.5 ) - ${CREW_FROM}, uTime );`);
  shader.fragmentShader = patch(shader.fragmentShader, '#include <common>', `#include <common>
varying vec2 vBay;
varying vec3 vShipAt;
uniform float uRed, uTime;
uniform float uBayOn[ ${MAX_BAYS} ];${POWER}${BREACH}`);
  // Lit by its own lamps: brighter for a light source; red and dim at battle stations, dark with no power or destroyed (then lit by its fire).
  shader.fragmentShader = patch(shader.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
  if ( vBay.y < -0.5 ) {} // the traffic, lit where it stands
  else if ( vBay.y > ${CREW_FROM - 0.5} ) diffuseColor.rgb *= 0.75; // a breach's crew, lit by their own lamps
  else {
    diffuseColor.rgb *= 1.0 + vBay.x;
    vec3 paint = diffuseColor.rgb;
    float lum = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.85, 0.17, 0.11 ) * lum, 0.7 * uRed );
    float on = uBayOn[ int( vBay.y + 0.5 ) ];
    diffuseColor.rgb *= mix( 0.07, 1.0, sectionPower( vShipAt.z ) * on );
    if ( on < 0.5 ) diffuseColor.rgb += paint * ${FIRE_LIGHT} * 1.3 * breachAt( vShipAt, uTime ).w; // gutted, and burning
  }`);
}

export function bayMaterial(uniforms) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = bayPatch;
  return material;
}

// --- Lights ---------------------------------------------------------------------------------------------------------

function lightsPatch(shader) {
  Object.assign(shader.uniforms, this.userData.uniforms);
  shader.vertexShader = patch(shader.vertexShader, '#include <common>', '#include <common>\nattribute float aKeep;\nvarying float vShipZ, vKeep;');
  shader.vertexShader = patch(shader.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvShipZ = position.z;\nvKeep = aKeep;');
  shader.fragmentShader = patch(shader.fragmentShader, '#include <common>', `#include <common>\nvarying float vShipZ, vKeep;\nuniform float uBurn;${POWER}`);
  // A fallen section's lights are all but out; the forge a finisher opens burns through it.
  shader.fragmentShader = patch(shader.fragmentShader, '#include <color_fragment>', `#include <color_fragment>
  float floorLight = ${LIGHTS_FLOOR.toFixed(2)} * ( 1.0 - 0.85 * sectionDead( vShipZ ) );
  diffuseColor.rgb *= mix( mix( floorLight, 1.0, sectionPower( vShipZ ) ), 1.0, vKeep * uBurn );`);
}
/** With no power a section's strip lights, engine mouths and forge still smoulder at this share (a fallen one's, far less). */
export const LIGHTS_FLOOR = 0.2;

/** `material` (the hull's lights) dimmed section by section with the ship's power. */
export function sectionLit(material, uniforms) {
  material.userData.uniforms = uniforms;
  material.onBeforeCompile = lightsPatch;
  return material;
}

// --- Lamps -----------------------------------------------------------------------------------------------------------

/** A lamp's kinds: a marker (blinks, see capital.js lampPulse), a steady one, one of a lead-in run, a strobe, a turret's beacon. */
export const LAMP = Object.freeze({ marker: 0, steady: 1, lead: 2, strobe: 3, beacon: -1 });
/** A turret's beacon: a small dim red, over its dome, swelling slowly. Only at battle stations. */
const BEACON = Object.freeze({ color: 0xc02818, size: 2.4, swell: 1.4 });
/** Where `plan`'s white strobes flash: over its bow, and last over its stern. */
function strobesOf(plan, hull) {
  if (plan.strobes) return plan.strobes;
  const { center, half } = plan.solids.find((s) => s.part === 'engine');
  return [[0, 0, hull.min.z - 1.5], [0, center[1] + half[1] + 2, center[2] + half[2] - 2]];
}
/**
 * Every lamp of `plan` at `quality`: its `markers` (each [x, y, z]), a strobe over its bow and stern, and by each bay's
 * mouth a sill of small lights and two runs of lead-in lights out from it, running inward. `{ pos, kind, color, size,
 * phase, bay }`.
 */
export function lampList(plan, hull, markers, quality) {
  const high = quality === 'high', c = plan.colors, out = [];
  const add = (pos, kind, color, size, phase = 0, bay = -1) => out.push({ pos, kind, color, size, phase, bay });
  for (const m of markers) add(m, LAMP.marker, c.marker, 2.4);
  pointMounts(plan).forEach((m, i) => add(m.pos.clone().addScaledVector(m.up, m.top + BEACON_OVER).toArray(), LAMP.beacon, BEACON.color, BEACON.size, scatter(i + 7)));
  strobesOf(plan, hull).forEach((p, i, all) => add(p, LAMP.strobe, 0xffffff, 4.5, i < all.length - 1 ? 0 : 0.5));
  plan.bays.forEach((bay, k) => {
    const [cx, cy, cz] = bay.center, [hx, hy, hz] = bay.half, s = bay.open[0], mouth = cx + s * hx;
    if (high) for (let i = -1.5; i <= 1.5; i++) add([mouth + s * 0.9, cy - hy - 0.4, cz + (i * hz) / 1.8], LAMP.steady, c.marker, 1.1, 0, k);
    const run = high ? 6 : 3;
    for (let i = 0; i < run; i++) for (const side of [1, -1]) {
      add([mouth + s * (5 + (i * 30) / (run - 1)), cy - hy - 1 - i * (high ? 0.5 : 1), cz + side * (hz - 3)], LAMP.lead, c.engine, 2, i / run, k);
    }
  });
  return out;
}

const lampVertex = `
attribute float aSize, aKind, aPhase, aBay;
uniform float uTime, uLamp, uScale, uRed;
uniform float uBayOn[ ${MAX_BAYS} ], uBayOpen[ ${MAX_BAYS} ];
varying vec3 vLamp;
varying float vCover, vSoft;
${POWER}${FIRE_VERTEX}${CRAFT_LAMP_DECLARE}
#include <common>
#include <fog_pars_vertex>
void main() {
  vec4 mvPosition;
  vCover = 0.0;
  vSoft = 0.35;${CRAFT_LAMP_MAIN}
  if ( aKind > ${FIRE.smoke - 0.5} ) { // a breach's fire: placed, sized and lit by its age
    vec4 p = firePoint( position, aKind, aPhase, int( aBay + 0.5 ), uTime, vLamp, vCover );
    mvPosition = modelViewMatrix * vec4( p.xyz, 1.0 );
    float dist = max( -mvPosition.z, 0.1 ), px = p.w * aSize * uScale / dist;
    float most = 0.45 * uScale, near = smoothstep( 12.0, 45.0, dist ); // never a screenful: it thins as you fly into it
    float shown = aKind > ${FIRE.weld - 0.5} ? clamp( px / 2.5, 0.0, 1.0 ) : near;
    if ( aKind < ${FIRE.flame + 0.5} ) vSoft = 0.0;
    if ( aKind < ${FIRE.flame + 0.5} ) { // from far off a fire is drawn bigger and brighter than it is, so it still reads
      float off = smoothstep( 180.0, 900.0, dist );
      px *= 1.0 + 0.7 * off;
      if ( aKind > ${FIRE.smoke + 0.5} ) vLamp *= 1.0 + 1.6 * off;
    }
    vLamp *= shown;
    vCover *= shown;
    gl_PointSize = p.w > 0.0 && -mvPosition.z > 1.0 ? clamp( px, 2.5, most ) : 0.0;
    gl_Position = p.w > 0.0 ? projectionMatrix * mvPosition : vec4( 2.0, 2.0, 2.0, 1.0 );
    #include <fog_vertex>
    return;
  }
  mvPosition = modelViewMatrix * vec4( position, 1.0 );
  float on = 1.0;
  if ( aKind < -0.5 ) on = uRed * ( 0.8 + 0.2 * sin( uTime * ${BEACON.swell.toFixed(2)} + aPhase * 6.28 ) ); // a turret's beacon, at stations
  else if ( aKind < 0.5 ) on = uLamp; // a marker: the flash the hull's clock is in
  else if ( aKind < 1.5 ) on = 0.8;
  else if ( aKind < 2.5 ) on = 0.18 + 0.9 * pow( max( fract( uTime * 0.9 + aPhase ), 0.0 ), 6.0 ); // running inward
  else {
    float since = mod( uTime + aPhase * ${DOUBLE_FLASH.toFixed(2)}, ${DOUBLE_FLASH.toFixed(2)} );
    on = ( step( since, 0.07 ) + step( abs( since - 0.22 ), 0.035 ) ) * step( 0.01, uLamp ); // none aboard a crippled one
  }
  if ( aBay > -0.5 ) { int k = int( aBay + 0.5 ); on *= uBayOn[ k ] * uBayOpen[ k ]; }
  on *= smoothstep( 0.1, 0.6, sectionPower( position.z ) );
  float px = aSize * uScale / max( -mvPosition.z, 0.1 );
  float least = aKind > 2.5 ? 3.5 : 2.0;
  vLamp = color * on * 1.8 * clamp( px / least, 0.45, 1.0 );
  gl_PointSize = on > 0.0 ? clamp( px, least, 24.0 ) : 0.0;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const lampFragment = `
varying vec3 vLamp;
varying float vCover; // how much of what is behind it it hides: a lamp or a flame none, smoke most
varying float vSoft;  // how far out it is whole
#include <common>
#include <fog_pars_fragment>
void main() {
  float r = length( gl_PointCoord - 0.5 ) * 2.0;
  if ( r >= 1.0 ) discard;
  float a = vCover > 0.0 ? ( 1.0 - r * r ) * ( 1.0 - r * r ) : 1.0 - smoothstep( vSoft, 1.0, r );
  if ( a <= 0.0 ) discard;
  gl_FragColor = vec4( vLamp, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      float thin = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
    #else
      float thin = smoothstep( fogNear, fogFar, vFogDepth );
    #endif
    a *= 1.0 - thin;
  #endif
  gl_FragColor = vec4( gl_FragColor.rgb * a, a * vCover );
}`;

const _view = new THREE.Vector4();
function lampScale(renderer, scene, camera) {
  renderer.getCurrentViewport(_view);
  this.material.uniforms.uScale.value = _view.w * 0.5 * camera.projectionMatrix.elements[5];
}

/**
 * Every lamp of `list` in one draw of points, lit by `uniforms`: a ship's lamps, and the fires its breaches may need
 * (see breach.js firePoints), `reach` its hull's.
 */
export function buildLamps(list, uniforms, reach) {
  const n = list.length, pos = new Float32Array(3 * n), col = new Float32Array(3 * n), size = new Float32Array(n), kind = new Float32Array(n), phase = new Float32Array(n), bay = new Float32Array(n), c = new THREE.Color();
  list.forEach((l, i) => {
    pos.set(l.pos, 3 * i);
    c.set(l.color).toArray(col, 3 * i);
    size[i] = l.size;
    kind[i] = l.kind;
    phase[i] = l.phase;
    bay[i] = l.bay;
  });
  const g = new THREE.BufferGeometry();
  for (const [name, a, k] of [['position', pos, 3], ['color', col, 3], ['aSize', size, 1], ['aKind', kind, 1], ['aPhase', phase, 1], ['aBay', bay, 1]]) g.setAttribute(name, new THREE.BufferAttribute(a, k));
  const material = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uScale: { value: 500 } },
    vertexShader: lampVertex, fragmentShader: lampFragment, vertexColors: true, fog: true,
    transparent: true, depthWrite: false, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // light adds, smoke covers
  });
  Object.assign(material.uniforms, uniforms); // shared, not copies: the ship's own
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), reach + 100); // its lead-in lights and its fires' smoke stand off it
  const points = new THREE.Points(g, material);
  points.name = 'lamps';
  points.onBeforeRender = lampScale;
  return points;
}

// --- The state -------------------------------------------------------------------------------------------------------

/** What a capital's state remembers between frames. */
export const lifeMemory = () => ({ near: -Infinity, close: -Infinity, broadsideUntil: -Infinity });

/** A raid's rival: it carries parts, fenced off from the other sides (see the world's armParts). */
const raider = (cap) => Boolean(cap.parts) && cap.fenced === true;

/** Note enemy `e`'s distance from `cap`'s hull into `memory` at `time`. */
function sight(cap, e, time, memory) {
  if (!threatens(cap, e)) return;
  if (memory.close === time || !nearHull(cap, e.flight.position, WATCH_RANGE)) return;
  const gap = hullGap(cap, e.flight.position);
  if (gap <= WATCH_RANGE) memory.near = time;
  if (gap <= STATION_RANGE) memory.close = time;
}

/**
 * The state `cap` is in at `sim`'s time (§4): 'falling' (its core exposed, or breaking up), 'crippled', 'stations' (a
 * raid's rival always; else an enemy within STATION_RANGE of its hull, or a broadside either way, held), 'watch' (an
 * enemy within WATCH_RANGE), else 'rest'; the first that is true. `memory` (see lifeMemory) holds what it has seen.
 */
export function capitalState(cap, sim, memory) {
  if (cap.core || cap.breakup) return 'falling';
  if (cap.crippled) return 'crippled';
  if (raider(cap)) return 'stations';
  const time = sim.time;
  for (const e of sim.enemies) sight(cap, e, time, memory);
  for (const w of sim.wing) sight(cap, w, time, memory);
  sight(cap, sim.player, time, memory);
  if (time - memory.close < STATION_HOLD || time < memory.broadsideUntil) return 'stations';
  return time - memory.near < REST_AFTER ? 'watch' : 'rest';
}

/** Whether `cap` is damaged (over its state): its bar under DAMAGED_BAR, or DAMAGED_PARTS of its parts down. */
export function damaged(cap) {
  if (cap.hullBar && cap.hullBar.hp < DAMAGED_BAR * cap.hullBar.max) return true;
  if (!cap.parts?.length) return false;
  let down = 0;
  for (const p of cap.parts) if (!works(p)) down++;
  return down >= DAMAGED_PARTS * cap.parts.length;
}

/** The order (0 first) each section of a ship of hull `hull` and `plan` dies in, by `key`. */
function order(key) {
  const by = Array.from({ length: SECTIONS }, (_, i) => i).sort((a, b) => key(a) - key(b));
  const rank = new Array(SECTIONS);
  by.forEach((section, i) => { rank[section] = i; });
  return rank;
}

/**
 * The life of `cap`, drawn with `uniforms` (see lifeUniforms): `step(sim, clock, quality, pulse)` each frame (`clock` the
 * view's, for what never stops; `pulse` its marker lamps' flash, see capital.js lampPulse), `hear(ev, time)` for the sim's events, `state` what it is doing. With `atRest` it is
 * shown at rest whatever is round it (the Encounters preview).
 */
export function createLife(cap, uniforms, { atRest = false } = {}) {
  const memory = lifeMemory(), design = cap.plan.design, span = cap.hull.max.z - cap.hull.min.z;
  const mid = (i) => cap.hull.min.z + ((i + 0.5) * span) / SECTIONS;
  const crippleRank = order((i) => scatter(i + 5));
  const fallRank = order((i) => Math.abs(mid(i) - cap.plan.core[2]) + i * 1e-3);
  const hurt = new Uint8Array(SECTIONS); // the sections with a part down
  const breaches = createBreaches(cap, uniforms);
  const traffic = cap.parts || cap.plan.living ? null : createTraffic(cap, uniforms); // one carrying its parts shows no craft (§5.1)
  let last = null, crippledAt = null, fallenAt = null;
  const deadAt = [null, null, null]; // when each of its sections fell
  const life = {
    state: 'rest',
    /** A ring has torn loose (see capital.js stripRing): the breaches on it go with it. */
    tear: breaches.tear,
    hear(ev, time) {
      if (ev.type === 'broadside' && (ev.id === cap.id || ev.target === cap.id)) {
        let longest = 0;
        for (const s of ev.shots) longest = Math.max(longest, s.delay + s.travel);
        memory.broadsideUntil = time + Math.max(BROADSIDE_HOLD, longest + STATION_HOLD);
      }
    },
    step(sim, clock, quality, pulse) {
      const time = sim.time, dt = last === null ? 0 : Math.max(0, time - last);
      last = time;
      const state = atRest ? 'rest' : capitalState(cap, sim, memory);
      life.state = state;
      uniforms.uTime.value = clock;
      uniforms.uPeople.value = quality === 'high' ? 1 : 0;
      traffic?.step(sim, state, dt);
      // Shutters close in their wave at battle stations and open after it; crippled or falling they fail open.
      const rate = dt / LOOKS[design].shutting;
      const shut = uniforms.uShut.value;
      uniforms.uShut.value = state === 'stations' ? Math.min(1, shut + rate) : state === 'rest' || state === 'watch' ? Math.max(0, shut - rate) : 0;
      // Red comes on at once with stations and leaves as the shutters open.
      uniforms.uRed.value = state === 'stations' ? Math.min(1, uniforms.uRed.value + 2 * dt) : Math.min(uniforms.uRed.value, uniforms.uShut.value);

      // Crews are out at its breaches while it fights on; crippled or falling, nobody is.
      if (!atRest) breaches.step(time, dt, state !== 'crippled' && state !== 'falling' && !cap.plan.living); // a living one has no crew

      hurt.fill(0);
      let any = false;
      if (cap.parts && !atRest) {
        for (const p of cap.parts) {
          const bay = p.role === 'bay' ? p.mount?.bay : undefined;
          if (bay !== undefined) uniforms.uBayOn.value[bay] = works(p) ? 1 : p.alive ? 0.25 + 0.3 * (Math.sin(clock * 9) * Math.sin(clock * 5.3) > 0) : 0; // under repair, its lights stutter
          if (works(p) || !p.mount) continue;
          hurt[sectionAt(p.mount.offset.z, cap.hull.min.z, span)] = 1;
          any = true;
        }
      }
      for (let k = 0; k < cap.doors.length; k++) uniforms.uBayOpen.value[k] = cap.doors[k].swing;

      crippledAt = cap.crippled && !atRest ? crippledAt ?? time : null;
      fallenAt = state === 'falling' ? fallenAt ?? time : null;
      const flicker = (state === 'stations' || state === 'watch' || state === 'rest') && !atRest && damaged(cap);
      const power = uniforms.uPower.value;
      for (let i = 0; i < SECTIONS; i++) {
        let p = 1;
        if (flicker && (any ? hurt[i] : i === 2 || i === 5)) {
          // Bursts: a few seconds steady, then stuttering.
          const burst = scatter(Math.floor(clock / 2.3 + i * 0.37) * 13 + i) < 0.55;
          if (burst && scatter(Math.floor(clock * FLICKER_RATE) * 7 + i) < 0.5) p = 0.12;
        }
        if (crippledAt !== null) {
          const left = ((crippleRank[i] + 1) * POWER_DOWN) / SECTIONS - (time - crippledAt);
          if (left <= 0) p = 0;
          else if (left < 0.85 && left > 0.6) p *= 1.8; // it surges, stutters and dies
          else if (left < 0.6 && scatter(Math.floor(clock * FLICKER_RATE) * 3 + i) < 0.5) p *= 0.2;
        }
        if (fallenAt !== null) {
          const dark = ((fallRank[i] + 1) * FALL_DARK) / SECTIONS;
          const broke = cap.breakup ? cap.breakup.t - (fallRank[i] * BREAKUP_DARK) / SECTIONS : -1;
          if (time - fallenAt >= dark || broke >= 0) p = 0;
        }
        power[i] = p;
      }
      uniforms.uLamp.value = cap.crippled && !atRest ? 0 : pulse;
      // A section fallen dies over POWER_DOWN, stuttering; one a battle's repairs bring back is lit at once.
      for (let s = 0; s < 3; s++) {
        deadAt[s] = !atRest && cap.fallen?.has(s) ? deadAt[s] ?? time : null;
        const k = deadAt[s] === null ? 0 : Math.min(1, (time - deadAt[s]) / POWER_DOWN);
        const stutter = k > 0 && k < 0.7 && scatter(Math.floor(clock * FLICKER_RATE) * 5 + s) < 0.3;
        uniforms.uDead.value.setComponent(s, stutter ? 1 : k);
      }
      uniforms.uBurn.value = sim.finisher?.cap === cap && sim.finisher.kind === 'forge' && sim.finisher.over !== 'jumped' ? 1 : 0; // on into its break-up
    },
  };
  return life;
}
