// What moves round a capital ship (the living capitals design, §2 rows 5 to 7, §3 and §4): tugs with containers on their
// lanes, shuttles in and out (into its bays; a Bastion's onto the shelves over its bays while the doors are shut), trams
// round the Meridian's still rings and along its spine, the Bastion's gantry cranes and ore barges, its forge's steam, and
// hull crews with a repair craft beside them. No draw of its own: the boxes are merged into the bays' mesh and the lights
// are points in the lamps' draw (see capitallife.js), each item posed on the GPU from three uniforms the view writes
// each frame. Show only (§5.1): in no list the HUD, the radar or a gun reads, so a shot passes through; only a ship
// without its parts has any. Nothing is allocated a frame.
import * as THREE from 'three';
import { hullGap } from '../sim/boss.js';
import { doorShut } from '../sim/capitaldoors.js';
import { arriving } from '../sim/hyperspace.js';
import { hostile } from '../sim/sides.js';

/** The most items a ship has: the shaders' uniform arrays are this long. */
export const MAX_CRAFT = 32;
/** They keep this far from your ship, and none is drawn this near the camera. */
export const CRAFT_CLEAR = 25, CRAFT_NEAR = 12;
/** They clear off, and come back out, over this long (s). */
export const CLEAR_OFF = 1.2;
/** A shuttle's bay is left to you from this far out in front of it. */
export const LINED_UP = 250;
const WING_AT = 80;  // …and to a wingman this near its mouth, docking or launching
/** The kinds that fly: they clear off at battle stations and slide out of your way. */
export const FLYING = new Set(['tug', 'shuttle', 'barge']);

/** A lamp's kinds, after the lamps' and the fire's (see capitallife.js LAMP, breach.js FIRE). */
export const CRAFT_LAMP = Object.freeze({ steady: 8, blink: 9, weld: 10, steam: 11 });
/** Its lights' colours: white, amber and green, never an enemy's red. */
export const CRAFT_LIGHTS = Object.freeze({ white: 0xeef4ff, amber: 0xffb347, green: 0x6dff9a });

/** An enemy this far to one side of its middle settles which side traffic keeps to, for this long at least. */
const SIDE_BY = 40, SIDE_HOLD = 6;
/** A craft gets out of your way no faster than this; one that cannot (or would go into the hull) clears off, this fast. */
const SLIDE_SPEED = 24, DUCK = 0.3;
const HULL_ROOM = 3; // what a craft's middle keeps off the hull
const ENDS = 30;     // a craft that leaves grows from nothing over this much of its way in
const TURN = 1;      // seconds a craft takes over a corner

// --- Routes ----------------------------------------------------------------------------------------------------------

const yawOf = (x, z) => Math.atan2(x, z);
const turnBy = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

/**
 * A route through `pts` at `speed`: `closed` round and round; else there and back, waiting `dwell` s at the far end of
 * the list (the inner, turning round) and `away` s at its first (out of sight where `leaves`). A craft stays level: its
 * heading is its way's across the ship, kept from the leg before on a straight climb.
 */
function route(pts, speed, { closed = false, dwell = 0, away = 0, leaves = false } = {}) {
  const p = pts.map((v) => new THREE.Vector3(...v)), legs = [];
  const move = (a, b, back) => legs.push({ a, b, back, dur: a.distanceTo(b) / speed });
  const wait = (a, dur, back) => dur && legs.push({ a, b: a, back, dur, still: true });
  if (closed) p.forEach((a, i) => move(a, p[(i + 1) % p.length], false));
  else {
    for (let i = 0; i + 1 < p.length; i++) move(p[i], p[i + 1], false);
    wait(p[p.length - 1], dwell, false);
    for (let i = p.length - 1; i > 0; i--) move(p[i], p[i - 1], true);
    wait(p[0], away, true);
  }
  const flat = (l) => Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z) > 1e-6;
  const around = (i, step) => {
    for (let k = 1; k <= legs.length; k++) {
      const l = legs[(i + step * k + legs.length * k) % legs.length];
      if (!l.still && flat(l)) return yawOf(l.b.x - l.a.x, l.b.z - l.a.z);
    }
    return 0;
  };
  let t = 0;
  legs.forEach((l, i) => {
    l.t = t;
    t += l.dur;
    l.yaw = !l.still && flat(l) ? yawOf(l.b.x - l.a.x, l.b.z - l.a.z) : l.still ? around(i, 1) : around(i, -1);
  });
  legs.forEach((l, i) => { l.from = legs[(i - 1 + legs.length) % legs.length].yaw; });
  return { legs, period: t, speed, leaves, length: legs.reduce((n, l) => n + l.a.distanceTo(l.b), 0) };
}

/** A pose to write an item's into: where it is, which way it heads and which way is up, its size (0: not there) and whether it is loaded. */
export const craftPose = () => ({ at: new THREE.Vector3(), ahead: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0), scale: 1, load: 1 });

/** Item `item` at `time` s on its own clock, into `out`. */
export function poseItem(item, time, out) {
  out.scale = 1;
  out.load = 1;
  const t = time + item.phase;
  if (item.ring) {
    const { z, radius, speed, face } = item.ring, a = (t * speed) / radius, c = Math.cos(a), s = Math.sin(a);
    out.at.set(c * radius, s * radius, z);
    out.ahead.set(-s, c, 0);
    out.up.set(0, 0, face);
    return out;
  }
  out.up.set(0, 1, 0);
  if (item.site) {
    out.at.fromArray(item.site.at);
    out.up.fromArray(item.site.normal);
    out.ahead.set(0, 0, 1);
    return out;
  }
  const r = item.route, into = ((t % r.period) + r.period) % r.period;
  let i = r.legs.length - 1;
  while (i > 0 && r.legs[i].t > into) i--;
  const l = r.legs[i], since = into - l.t, k = l.dur > 0 ? since / l.dur : 0;
  out.at.lerpVectors(l.a, l.b, k);
  const yaw = turnBy(l.from, l.yaw, Math.min(1, since / (l.still ? l.dur : TURN)));
  out.ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
  out.load = l.back || (l.still && k > 0.5) ? 0 : 1;
  if (item.kind === 'crane' || item.kind === 'tram') out.ahead.set(0, 0, 1); // on rails: they run back without turning round
  if (r.leaves) {
    const far = l.still && l.back ? 0 : out.at.distanceTo(r.legs[0].a);
    out.scale = Math.min(1, far / ENDS);
  }
  return out;
}

// --- Each design's traffic -------------------------------------------------------------------------------------------

/** A hull crew at `at` on the hull, `normal` out of it: figures at work and a repair craft beside them. */
const crew = (at, normal) => ({ kind: 'crew', side: Math.sign(at[0]), low: false, phase: 0, site: { at, normal } });
/** A shuttle into bay `k` of `plan` at `speed`, high over the landing spot, to its deck office and out again. */
function shuttle(plan, k, speed, share, low) {
  const bay = plan.bays[k], [cx, cy, cz] = bay.center, [hx] = bay.half, s = bay.open[0], y = cy - 4;
  const r = route([[s * 240, cy + 46, cz + Math.sign(cz) * 30], [s * (cx * s + hx + 45), y, cz], [cx + s * hx, y, cz], [cx - s * (hx - 11), y, cz]], speed, { dwell: 7, away: 9, leaves: true });
  return on('shuttle', s, r, share, low, { bay: k });
}

/** An item on `r`, `share` of the way round it, `side` of the ship it is on (0: over its middle), drawn at Low where `low`. */
const on = (kind, side, r, share, low = true, more = {}) => ({ kind, side, low, route: r, phase: share * r.period, ...more });

function meridianItems(plan) {
  const items = [];
  // Tugs, two a flank, going round a lane under the bays and inside the rings.
  for (const s of [1, -1]) {
    const lane = route([[s * 108, -34, -230], [s * 108, -34, 230], [s * 128, -44, 230], [s * 128, -44, -230]], 9, { closed: true });
    for (const share of [0, 0.5]) items.push(on('tug', s, lane, share + (s < 0 ? 0.25 : 0), share === 0));
  }
  // Shuttles into four of its bays.
  [0, 3, 5, 6].forEach((k, i) => items.push(shuttle(plan, k, 11, [0.1, 0.6, 0.35, 0.85][i], i === 0 || i === 2)));
  // Trams round each ring's two faces, evenly spaced, two cars each.
  plan.rings.forEach((ring, i) => {
    for (const face of [1, -1]) {
      for (const car of [0, 1]) {
        const radius = 178.5, speed = 10;
        const at = ((i / 3 + (face < 0 ? 0.5 : 0)) * 2 * Math.PI * radius - 5 * car) / speed;
        items.push({ kind: 'tram', side: 0, low: false, lamp: car === 0 ? 1 : 0, ring: { z: ring.z + face * (ring.half + 1.4), radius, speed, face }, phase: at });
      }
    }
  });
  // And along the rails on its spine's back, one each way.
  for (const s of [1, -1]) {
    for (const car of [0, 1]) { // the second car on the same rail, 5 behind the first, a lamp at each outer end
      const rail = route([[s * 22, 51.6, -231 - 5 * car], [s * 22, 51.6, 236 - 5 * car]], 12, { dwell: 4, away: 4 });
      items.push({ kind: 'tram', side: s, low: false, lamp: car ? -1 : 1, route: rail, phase: s < 0 ? rail.period / 2 : 0 });
    }
  }
  items.push(
    crew([45, 50, -300], [0, 1, 0]), crew([-45, -50, -322], [0, -1, 0]), crew([80, 4, -292], [1, 0, 0]),
    crew([-80, -40, 288], [-1, 0, 0]), crew([80, -40, 298], [1, 0, 0]), crew([-48, 50, 140], [0, 1, 0]),
  );
  return items;
}

function bastionItems(plan) {
  const items = [];
  // Slower, and in ones: a tug a flank, low and outboard of its shelves.
  for (const s of [1, -1]) items.push(on('tug', s, route([[s * 222, -46, -270], [s * 222, -46, 270], [s * 242, -68, 270], [s * 242, -68, -270]], 5.5, { closed: true }), s < 0 ? 0.55 : 0.05));
  // A shuttle a side: onto a pad on the shelf over its bay while that bay's door is shut, into the bay while it is open.
  for (const [s, z, share, k] of [[1, 196, 0.2, 6], [-1, -130, 0.7, 3]]) {
    items.push(on('shuttle', s, route([[s * 330, 130, z + 70], [s * 168, 60, z], [s * 168, 31.5, z]], 8, { dwell: 8, away: 10, leaves: true }), share, true, { roofFor: k }));
  }
  // Ore barges, down into the furnace's glow full and up again empty.
  for (const [s, share] of [[1, 0.15], [-1, 0.65]]) {
    items.push(on('barge', 0, route([[s * 230, 165, s * 40], [0, 110, 0], [0, 58, 0]], 7, { dwell: 3, away: 6, leaves: true }), share));
  }
  // Gantry cranes crawling along the shelves and the engine quarters' roofs.
  for (const [s, x, y, from, to, share] of [[1, 171, 26.6, -184, -104, 0], [-1, 171, 27.6, 104, 180, 0.3], [1, 151, 21, 290, 372, 0.6], [-1, 151, 21, 290, 372, 0.45]]) {
    items.push(on('crane', s, route([[s * x, y, from], [s * x, y, to]], 2.5, { dwell: 5, away: 5 }), share, true, { mirror: s })); // its trolley outboard, clear of the turrets
  }
  items.push(
    crew([148, 26.6, -92], [0, 1, 0]), crew([-148, 27.6, 92], [0, 1, 0]), crew([24, 100.5, -88], [0, 1, 0]),
    crew([-24, 116.9, 96], [0, 1, 0]), crew([134, -57.3, 330], [0, -1, 0]), crew([-134, -57.3, 330], [0, -1, 0]),
  );
  items.push(shuttle(plan, 6, 8, 0.2, true), shuttle(plan, 3, 8, 0.7, true));
  return items;
}

const ITEMS = new WeakMap(); // a plan's, laid once
/** Everything that moves round a ship of `plan`: `{ kind, side, low, phase, route | ring | site }` each. */
export function craftItems(plan) {
  if (!ITEMS.has(plan)) ITEMS.set(plan, plan.design === 'meridian' ? meridianItems(plan) : bastionItems(plan));
  return ITEMS.get(plan);
}

// --- Its boxes -------------------------------------------------------------------------------------------------------

/** Each design's paint: a hull's, its mark, a container's (and a barge's ore) and a suit. */
const PAINT = Object.freeze({
  meridian: Object.freeze({ craft: 0xc4c0b2, mark: 0x2d6fb8, load: 0x4c6582, dark: 0x3a414c, glass: 0xbfd8ff, suit: 0xd89a3c, helmet: 0xd9d4c2 }),
  bastion: Object.freeze({ craft: 0x968a7c, mark: 0xc98a3a, load: 0x8a4a30, dark: 0x34302b, glass: 0xffd59a, suit: 0xc9642e, helmet: 0xd8a455 }),
});
/** How a box moves besides with its item: a load (gone when empty), a figure bending to its work, a craft hovering. */
const MOVES = Object.freeze({ load: 1, bend: 2, hover: 3 });

/** Boxes in each kind's own frame, its nose along +z, its deck or feet at y 0: `[x, y, z, hx, hy, hz, paint, glow, move]`. */
const SHAPES = Object.freeze({
  tug: [
    [0, 0, 1.6, 1.1, 0.75, 1.5, 'craft'], [0, 1.05, 2.1, 0.7, 0.4, 0.6, 'glass', 0.5], [0, 0, -0.6, 0.18, 0.18, 0.8, 'dark'],
    [0, 0, -3.3, 1.2, 1, 1.9, 'load'],
  ],
  shuttle: [
    [0, 0, -0.2, 0.95, 0.7, 1.8, 'craft'], [0, -0.1, 2, 0.65, 0.5, 0.45, 'glass', 0.35], [0, -0.3, -0.8, 2.1, 0.12, 0.7, 'mark'],
  ],
  barge: [
    [0, -0.3, 0, 1.5, 0.6, 2.4, 'craft'], [0, 0.7, -0.2, 1.1, 0.5, 1.6, 'load', 0.3, MOVES.load], [0, 0.6, 2, 0.6, 0.5, 0.35, 'glass', 0.4],
  ],
  tram: [
    [0, 0, 0, 1, 0.8, 2.1, 'mark'], [0, 0.82, 0, 0.35, 0.08, 1.6, 'glass', 0.9], // its line's colour: a white car is lost on a white ring
  ],
  crane: [
    [-15, 5.6, 0, 1, 5.2, 1.4, 'mark'], [15, 5.6, 0, 1, 5.2, 1.4, 'mark'], [0, 11.6, 0, 16.4, 0.8, 1.6, 'mark'],
    [9, 10.2, 0, 1.6, 0.8, 1.8, 'craft'], [9, 6.8, 0, 0.18, 2.6, 0.18, 'dark'], [9, 3.4, 0, 1.5, 0.8, 1.5, 'load'],
  ],
  crew: [
    ...[[-2.4, -1.4], [0.2, 2.2], [1.8, -1.1]].flatMap(([x, z]) => [
      [x, 1.55, z, 0.42, 0.95, 0.5, 'suit', 0.25, MOVES.bend], [x, 2.85, z, 0.36, 0.36, 0.36, 'helmet', 0.25, MOVES.bend],
    ]),
    [5.6, 5.4, 0.4, 0.9, 0.7, 1.6, 'craft', 0, MOVES.hover], [5.6, 6.2, 1.2, 0.45, 0.25, 0.4, 'glass', 0.6, MOVES.hover],
    [3.3, 4.9, 0.4, 1.5, 0.13, 0.13, 'dark', 0, MOVES.hover],
  ],
});

const _move = [0, 0, 0];
/**
 * The boxes of `plan`'s traffic into `batch` (see capitallife.js boxBatch), each about its item's own middle and marked
 * with it (a bay number of -1 less its item's). Without `high` only what Low keeps.
 */
export function layTraffic(batch, plan, high) {
  const paint = PAINT[plan.design];
  craftItems(plan).forEach((item, i) => {
    if (!high && !(item.low || item.kind === 'crane')) return;
    for (const [x, y, z, hx, hy, hz, color, glow = 0, move = 0] of SHAPES[item.kind]) {
      _move[2] = move;
      batch.add(-1 - i, x * (item.mirror ?? 1), y, z, hx, hy, hz, paint[color], glow, _move);
    }
  });
}

/** Each kind's lamps in its own frame: `[x, y, z, kind, colour, size]`. */
const LIGHTS = Object.freeze({
  tug: [[0, 1.4, 3.3, 'steady', 'white', 2.4], [0, 1.4, -5.1, 'blink', 'amber', 2.6]],
  shuttle: [[2.1, 0, -0.8, 'steady', 'green', 1.6], [-2.1, 0, -0.8, 'steady', 'amber', 1.6], [0, 1, -2, 'blink', 'white', 2.4]],
  barge: [[0, 0.6, 2.8, 'steady', 'amber', 2.4], [0, 0.6, -2.8, 'blink', 'white', 2]],
  tram: [[0, 1.2, 2.3, 'steady', 'white', 2]],
  crane: [[-15, 12.8, 0, 'blink', 'amber', 2.4], [15, 12.8, 0, 'blink', 'amber', 2.4], [9, 9, 2, 'steady', 'white', 2]],
  crew: [[0.2, 4.3, 1.2, 'steady', 'white', 1.8], [-1.2, 1.4, -0.2, 'weld', 'white', 2.4], [5.6, 6.8, -0.8, 'blink', 'amber', 2]],
});
const STEAM = 6;

/** The lamps of `plan`'s traffic, as capitallife.js lampList's, `bay` the item each rides; and the Bastion's forge's steam. */
export function craftLamps(plan, high, scatter) {
  const out = [];
  craftItems(plan).forEach((item, i) => {
    if (!high && !(item.low || item.kind === 'crane')) return;
    if (item.lamp === 0) return;
    for (const [x, y, z, kind, color, size] of LIGHTS[item.kind]) out.push({ pos: [x * (item.mirror ?? 1), y, z * (item.lamp ?? 1)], kind: CRAFT_LAMP[kind], color: CRAFT_LIGHTS[color], size, phase: scatter(i + 3), bay: i });
  });
  const forge = plan.solids.find((s) => s.part === 'forge');
  if (forge && high) {
    const [x, y, z] = forge.center;
    for (let i = 0; i < STEAM; i++) {
      const a = (i / STEAM) * 2 * Math.PI, r = forge.radius * 0.8;
      out.push({ pos: [x + Math.cos(a) * r, y + forge.half + 4, z + Math.sin(a) * r], kind: CRAFT_LAMP.steam, color: 0xffffff, size: 1, phase: scatter(i + 40), bay: -1 });
    }
  }
  return out;
}

// --- GLSL ------------------------------------------------------------------------------------------------------------

/** The uniforms a ship's traffic is posed from: each item's place and size, heading and light, up and load; the sun in its frame; its steam. */
export function craftUniforms() {
  const list = () => ({ value: Array.from({ length: MAX_CRAFT }, () => new THREE.Vector4()) });
  return { uCraftAt: list(), uCraftAhead: list(), uCraftUp: list(), uCraftSun: { value: new THREE.Vector3(0, 1, 0) }, uSteam: { value: 0 } };
}

const POSE = `
uniform vec4 uCraftAt[ ${MAX_CRAFT} ];
uniform vec4 uCraftAhead[ ${MAX_CRAFT} ];
uniform vec4 uCraftUp[ ${MAX_CRAFT} ];
vec3 craftTurn( vec3 v, int i ) {
  vec3 ahead = uCraftAhead[ i ].xyz, up = uCraftUp[ i ].xyz;
  return cross( up, ahead ) * v.x + up * v.y + ahead * v.z;
}
float craftShown( int i ) { // none right before your eyes
  return uCraftAt[ i ].w * step( ${CRAFT_NEAR.toFixed(1)}, distance( ( modelMatrix * vec4( uCraftAt[ i ].xyz, 1.0 ) ).xyz, cameraPosition ) );
}`;

/** For the bays' vertex shader (after its `uniform float uTime`): `craftAt(p, n, i, move, shade)`, a box's vertex posed with item `i`, its light into `shade`. */
export const CRAFT_VERTEX = `${POSE}
uniform vec3 uCraftSun;
vec3 craftAt( vec3 p, vec3 n, int i, float move, float glow, out float shade ) {
  if ( move > ${MOVES.hover - 0.5} ) p.y += 0.35 * sin( uTime * 0.9 + float( i ) );
  else if ( move > ${MOVES.bend - 0.5} ) p.x += 0.3 * max( p.y - 1.2, 0.0 ) * sin( uTime * 1.6 + p.z * 2.0 );
  else if ( move > ${MOVES.load - 0.5} ) p *= step( 0.5, uCraftUp[ i ].w );
  shade = 0.6 + 0.55 * max( dot( craftTurn( n, i ), uCraftSun ), 0.0 );
  if ( glow > 0.0 ) shade *= mix( 0.35, 1.0 + glow, uCraftAhead[ i ].w ); // its lit glass goes dark with it
  return uCraftAt[ i ].xyz + craftTurn( p, i ) * craftShown( i );
}`;

/** For the lamps' vertex shader: the traffic's lamps and the forge's steam, returning from main. */
export const CRAFT_LAMP_DECLARE = `${POSE}
uniform float uSteam;`;
export const CRAFT_LAMP_MAIN = `
  if ( aKind > ${CRAFT_LAMP.steady - 0.5} ) {
    vec3 p = position;
    float on = 1.0, size = aSize;
    if ( aKind > ${CRAFT_LAMP.steam - 0.5} ) { // steam off the forge's rim
      float life = fract( uTime / 5.0 + aPhase );
      p += vec3( 5.0 * sin( aPhase * 40.0 ) * life, 34.0 * life, 5.0 * cos( aPhase * 40.0 ) * life );
      vCover = uSteam * 0.3 * smoothstep( 0.0, 0.25, life ) * ( 1.0 - life );
      vSoft = 0.0;
      size = 8.0 + 12.0 * life;
      on = step( 0.001, vCover );
      vLamp = vec3( 0.2, 0.17, 0.15 ) * vCover;
    } else {
      int i = int( aBay + 0.5 );
      p = uCraftAt[ i ].xyz + craftTurn( position, i ) * craftShown( i );
      on = uCraftAhead[ i ].w * step( 0.05, craftShown( i ) );
      if ( aKind > ${CRAFT_LAMP.weld - 0.5} ) { // an arc struck, held, broken off
        float arc = fract( sin( floor( uTime * 19.0 ) * 12.9898 + aPhase * 78.2 ) * 43758.5453 );
        on *= step( 0.55, fract( uTime * 0.19 + aPhase ) ) * step( 0.35, arc ) * ( 0.7 + 0.5 * arc );
      } else if ( aKind > ${CRAFT_LAMP.blink - 0.5} ) on *= 0.15 + step( fract( uTime * 0.6 + aPhase ), 0.18 );
    }
    mvPosition = modelViewMatrix * vec4( p, 1.0 );
    if ( aKind > ${CRAFT_LAMP.weld - 0.5} && aKind < ${CRAFT_LAMP.steam - 0.5} ) on *= 1.0 - smoothstep( 500.0, 900.0, -mvPosition.z ); // no flicker from far off
    float px = size * uScale / max( -mvPosition.z, 0.1 );
    if ( aKind < ${CRAFT_LAMP.steam - 0.5} ) vLamp = color * on * 1.8 * clamp( px / 2.0, 0.45, 1.0 );
    gl_PointSize = on > 0.0 && -mvPosition.z > ${CRAFT_NEAR.toFixed(1)} ? clamp( px, 2.0, aKind > ${CRAFT_LAMP.steam - 0.5} ? 0.2 * uScale : 18.0 ) : 0.0;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
    return;
  }`;

// --- The view's part --------------------------------------------------------------------------------------------------

const _pose = craftPose(), _you = new THREE.Vector3(), _way = new THREE.Vector3(), _e = new THREE.Vector3(), _off = new THREE.Vector3(), _to = new THREE.Vector3(), _back = new THREE.Quaternion();

/**
 * The traffic of `cap`, written into `uniforms` (see craftUniforms): `step(sim, state, dt)` each frame, `state` the
 * ship's (see capitallife.js capitalState), `dt` sim time. At rest it is all out; on watch the crews go in and what
 * flies keeps to the far side from the nearest enemy; at battle stations nothing flies, the crews are in and the trams
 * and cranes stand dark; crippled, falling or still arriving there is none. It reads the sim and never writes to it.
 */
export function createTraffic(cap, uniforms) {
  const items = craftItems(cap.plan);
  const out = new Float32Array(items.length);                  // how far each is out, 0 to 1
  const run = new Float32Array(items.length).fill(1);          // how fast its own clock runs, 0 to 1
  const clock = new Float64Array(items.length);
  const lit = new Float32Array(items.length).fill(1);
  const drawn = new Float32Array(items.length);               // how far each has drawn off from the hull, going
  const slid = items.map(() => new THREE.Vector3());          // how far each has drawn aside for you
  let side = 1, sideSince = -Infinity; // the flank the nearest enemy is off, and since when

  /** The flank of the live enemy nearest the ship, held SIDE_HOLD at least. */
  function enemySide(sim) {
    let best = Infinity, x = 0;
    for (let list = 0; list < 3; list++) {
      const ships = list === 0 ? sim.enemies : list === 1 ? sim.wing : null;
      for (let i = 0, n = ships ? ships.length : 1; i < n; i++) {
        const e = ships ? ships[i] : sim.player;
        if (!e?.alive || arriving(e) || e.mount || !hostile(cap.side, e.side)) continue;
        const d = e.flight.position.distanceToSquared(cap.flight.position);
        if (d >= best) continue;
        best = d;
        x = _e.copy(e.flight.position).sub(cap.flight.position).applyQuaternion(_back).x;
      }
    }
    if (Math.abs(x) > SIDE_BY && Math.sign(x) !== side && sim.time - sideSince >= SIDE_HOLD) {
      side = Math.sign(x);
      sideSince = sim.time;
    }
    return side;
  }

  /**
   * Draw item `i`, at `p`, aside from you (at `you`, going `way` or still): across your path, no faster than SLIDE_SPEED,
   * never into the hull. False when it cannot keep clear that way, and must duck out of sight.
   */
  function slide(i, p, you, way, dt) {
    _off.copy(p).sub(you);
    if (way) _off.addScaledVector(way, -_off.dot(way)); // how far off your path
    const miss = _off.length(), ahead = way ? _to.copy(p).sub(you).dot(way) : 0;
    const threatened = miss < CRAFT_CLEAR && (way ? ahead > -CRAFT_CLEAR && ahead < 3 * CRAFT_CLEAR : p.distanceTo(you) < CRAFT_CLEAR);
    if (threatened) (miss > 0.01 ? _to.copy(_off).divideScalar(miss) : _to.set(Math.sign(p.x) || 1, 0, 0)).multiplyScalar(CRAFT_CLEAR - miss);
    else _to.set(0, 0, 0);
    _off.copy(_to).sub(slid[i]);
    const step = _off.length(), most = SLIDE_SPEED * dt;
    if (step > most) _off.multiplyScalar(most / step);
    _to.copy(p).add(slid[i]).add(_off);
    const walled = hullGap(cap, _e.copy(_to).applyQuaternion(cap.flight.quaternion).add(cap.flight.position)) < HULL_ROOM;
    if (!walled) slid[i].add(_off);
    p.add(slid[i]);
    return !(threatened && (walled || p.distanceTo(you) < CRAFT_CLEAR * 0.75));
  }

  /** Whether `p`, in the ship's frame, is lined up on bay `k`, no farther than `reach` out in front of it, or in it. */
  function linedUp(k, p, reach) {
    const bay = cap.plan.bays[k], ahead = (p.x - bay.center[0]) * bay.open[0] - bay.half[0], wide = 20 + Math.max(0, ahead) * 0.25;
    return ahead > -2 * bay.half[0] && ahead < reach && Math.abs(p.y - bay.center[1]) < wide && Math.abs(p.z - bay.center[2]) < wide;
  }

  /** Whether bay `k` is in use: you (at `you`) lined up on it or landing in it, or one of your wing at its mouth. */
  function taken(sim, k, you) {
    if (sim.player?.landing?.cap === cap && sim.player.landing.bay === k) return true;
    if (you && linedUp(k, you, LINED_UP)) return true;
    for (let i = 0; i < sim.wing.length; i++) {
      const w = sim.wing[i];
      if (w.alive && linedUp(k, _e.copy(w.flight.position).sub(cap.flight.position).applyQuaternion(_back), WING_AT)) return true;
    }
    return false;
  }

  return {
    items,
    step(sim, state, dt) {
      _back.copy(cap.flight.quaternion).invert();
      const gone = state === 'crippled' || state === 'falling' || arriving(cap);
      const stations = state === 'stations', watch = state === 'watch';
      const near = watch ? enemySide(sim) : 0;
      const you = sim.player?.alive ? _you.copy(sim.player.flight.position).sub(cap.flight.position).applyQuaternion(_back) : null;
      const speed = you && sim.player.flight.velocity ? _way.copy(sim.player.flight.velocity).applyQuaternion(_back).length() : 0;
      const way = speed > 1 ? _way.divideScalar(speed) : null;
      const star = sim.plan?.star?.pos;
      if (star) uniforms.uCraftSun.value.set(star[0], star[1], star[2]).sub(cap.flight.position).applyQuaternion(_back).normalize();
      uniforms.uSteam.value = gone ? 0 : 1;
      for (let i = 0; i < items.length; i++) {
        const item = items[i], flying = FLYING.has(item.kind), fixed = item.kind === 'tram' || item.kind === 'crane';
        run[i] = Math.min(1, Math.max(0, run[i] + (stations || gone ? -dt : dt) / CLEAR_OFF));
        clock[i] += dt * run[i];
        const p = poseItem(item, clock[i], _pose);
        let show = !gone && !(stations && !fixed);
        // On watch the crews are in, and what flies or rides keeps to the far side.
        if (watch && item.kind === 'crew') show = false;
        if (watch && flying && item.side !== -near) show = false;
        if (show && item.bay !== undefined && (doorShut(cap, item.bay) || taken(sim, item.bay, you))) show = false;
        if (show && item.roofFor !== undefined && !doorShut(cap, item.roofFor)) show = false;
        if (show && you && item.kind === 'crew' && you.distanceTo(p.at) < CRAFT_CLEAR) show = false;
        // Going, what flies draws off from the hull.
        drawn[i] = Math.min(1, Math.max(0, drawn[i] + (show ? -dt : dt) / CLEAR_OFF));
        if (flying && drawn[i] > 0) p.at.addScaledVector(_off.set(Math.sign(p.at.x), 0.35, 0), 22 * drawn[i]);
        const clear = !(you && flying) || slide(i, p.at, you, way, dt);
        out[i] = Math.min(1, Math.max(0, out[i] + (show && clear ? dt / CLEAR_OFF : -dt / (clear ? CLEAR_OFF : DUCK))));
        const want = watch && item.kind === 'tram' && p.at.x * near > 0 ? 0 : 1;
        lit[i] = Math.min(1, Math.max(0, lit[i] + (want ? dt : -dt) / CLEAR_OFF));
        uniforms.uCraftAt.value[i].set(p.at.x, p.at.y, p.at.z, out[i] * p.scale);
        uniforms.uCraftAhead.value[i].set(p.ahead.x, p.ahead.y, p.ahead.z, Math.min(run[i], lit[i]) * out[i]);
        uniforms.uCraftUp.value[i].set(p.up.x, p.up.y, p.up.z, p.load);
      }
    },
  };
}
