// Where a capital ship is broken (the living capitals design, §4 *Damaged*): a burning breach at each of the last parts
// it lost, a repair crew at work beside it, seen from 500 off and more. The view says where the breaches are and how
// hot; everything that moves is worked out on the GPU from the ship's clock, so a burning ship costs the processor
// nothing a frame and no particle of the fight's own pools:
// - the wound itself is in the hull's own shader (and its windows' and bays'): soot, a hole with glowing torn edges and
//   the fire's light on the plate round it, whatever shape of hull is there;
// - its flames, smoke and the crew's welding are points in the draw of the ship's lamps (see capitallife.js buildLamps);
// - its crew are figures in the draw of its bays' insides (see capitallife.js buildBays).
// So a breach adds no draw. Show only: it reads the sim and never writes to it.
import * as THREE from 'three';
import { hullGap } from '../sim/boss.js';
import { works } from '../sim/capitalraid.js';

/** This many breaches burn at once: where the last parts broke… */
export const BURNING = 5;
/** …and one more has room to burn out as the next one opens. */
export const SLOTS = BURNING + 1;
/** A breach catches over this long (s), and one burnt out or repaired goes out over this. */
export const CATCH = 0.8, BURN_OUT = 2;
/** Its crew comes out this long after it opens, and are all there in a moment more. */
export const CREW_AFTER = 7, CREW_IN = 1.5;
/** The fire at a part its crews have been set to repair is down to this much of itself. */
export const DAMPED = 0.35;
/** So many to a crew, standing this far from the middle of the breach. */
export const CREW = 3;
const CREW_OUT = 19;
/** A figure tries this many places round it for hull to stand on. */
const TURNS = 12;
/** A breach's hole, its soot and its fire's light reach this far (units, times its size). */
export const HOLE = 8, SOOT = 36, LIGHT = 55;
/** How big a breach each part leaves; the rest 1. */
const SIZE = Object.freeze({ bay: 1.35, engine: 1.2, terracegun: 1.15, emitter: 1.15, firenode: 1.25, coolant: 1.25, pdturret: 0.95 });
/** A bay burns near its mouth, this far out from its back wall, where its part is. */
const BAY_MOUTH = 26;
const GRAVITY = new THREE.Vector4(0, 1, 0, 1);
/** The most old burns a ship carries (see capitalscars.js), each on both its flanks: three to each of its parts. */
export const SCARS = 12;
/** An old burn blackens this far from its middle (units, times its size), and is torn open this far. */
export const SCAR = 40, SCAR_HOLE = 9;

/** The uniforms a ship's breaches are drawn from, shared by all it is drawn in. */
export function breachUniforms() {
  const list = (n, v) => ({ value: Array.from({ length: n }, () => v.clone()) });
  return {
    uBurning: { value: 0 },                                    // how many are drawn: none, and the shaders pass them by
    uBreach: list(SLOTS, new THREE.Vector4()),                 // each where it is in the ship's frame, and how hot (0 to 1)
    uBreachUp: list(SLOTS, GRAVITY),                           // which way is out of the hull there, and its size
    uCrew: list(SLOTS * CREW, new THREE.Vector4()),            // where each of its crew stands, and how much of them is out
    uScars: { value: 0 },                                      // how many old burns: none, and the shaders pass them by
    uScar: list(SCARS, new THREE.Vector4()),                   // each where it is on its starboard flank (its like to port), and its size
  };
}

/**
 * GLSL for what the ship's hull, windows and bays are drawn in: `breachAt(at)`, what the breaches do at `at` in the
 * ship's frame: how sooty (x), how much of a hole (y), how bright its torn edge glows (z) and how lit by its fire (w).
 */
export const BREACH = `
uniform float uBurning;
uniform vec4 uBreach[ ${SLOTS} ];
uniform vec4 uBreachUp[ ${SLOTS} ];
uniform float uScars;
uniform vec4 uScar[ ${SCARS} ];
float breachHash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float breachNoise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( breachHash( i ), breachHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( breachHash( i + vec2( 0.0, 1.0 ) ), breachHash( i + 1.0 ), f.x ), f.y );
}
vec4 breachAt( vec3 at, float time ) {
  vec4 all = vec4( 0.0 );
  if ( uScars > 0.5 ) { // old burns, cold: soot and a torn hole, no fire
    vec3 side = vec3( abs( at.x ), at.yz );
    vec2 grain = vec2( at.z, at.x + at.y );
    float rough = -1.0, less = at.x < 0.0 ? 0.8 : 1.0; // never quite the same to port
    for ( int i = 0; i < ${SCARS}; i ++ ) {
      if ( float( i ) >= uScars ) break;
      vec3 d = side - uScar[ i ].xyz;
      float r2 = dot( d, d ), size = uScar[ i ].w * less;
      if ( r2 > ${(SCAR * SCAR).toFixed(1)} * size * size ) continue;
      if ( rough < 0.0 ) rough = breachNoise( grain * 0.09 ) * 0.65 + breachNoise( grain * 0.31 ) * 0.35;
      float r = sqrt( r2 ) / size + 26.0 * ( rough - 0.5 );
      all.x = max( all.x, 1.0 - smoothstep( ${(SCAR * 0.45).toFixed(1)}, ${(SCAR * 0.9).toFixed(1)}, r ) );
      all.y = max( all.y, 0.9 * ( 1.0 - smoothstep( ${(SCAR_HOLE - 2).toFixed(1)}, ${SCAR_HOLE.toFixed(1)}, r ) ) );
    }
  }
  if ( uBurning < 0.5 ) return all;
  for ( int i = 0; i < ${SLOTS}; i ++ ) {
    float heat = uBreach[ i ].w;
    vec3 d = ( at - uBreach[ i ].xyz ) / uBreachUp[ i ].w;
    float r2 = dot( d, d );
    if ( heat <= 0.0 || r2 > ${(LIGHT * LIGHT).toFixed(1)} ) continue;
    float n = float( i ) * 1.7, r = sqrt( r2 );
    // On the plate: across the way out of the hull, whichever way that is.
    vec3 up = uBreachUp[ i ].xyz, side = normalize( cross( up, abs( up.z ) < 0.9 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ) ) );
    vec2 q = vec2( dot( d, side ), dot( d, cross( side, up ) ) );
    float rough = breachNoise( q * 0.34 + n * 7.0 ) * 0.75 + breachNoise( q * 0.95 + n * 3.0 ) * 0.25;
    float edge = r + 7.0 * ( rough - 0.5 ); // torn, never a circle
    // Splits run out of it, thinner as they go.
    float turn = atan( q.y, q.x + 1e-4 ) * 1.114 + breachNoise( q * 0.8 - n ) * 0.22 + n; // 7 in a full turn
    float split = abs( fract( turn ) - 0.5 ) * r * 0.9, reach = ${(HOLE * 1.2).toFixed(1)} + ${(HOLE * 1.3).toFixed(1)} * breachHash( vec2( floor( turn ), n ) );
    float splits = ( 1.0 - smoothstep( 0.08, 0.4, split + 0.04 * max( r - ${HOLE.toFixed(1)}, 0.0 ) ) ) * smoothstep( ${(HOLE * 0.6).toFixed(1)}, ${HOLE.toFixed(1)}, r ) * ( 1.0 - smoothstep( reach * 0.6, reach, r ) );
    float beat = 0.8 + 0.2 * sin( time * 7.3 + n * 3.0 ) * sin( time * 4.1 + n );
    float rim = smoothstep( ${(HOLE - 2).toFixed(1)}, ${HOLE.toFixed(1)}, edge ) * ( 1.0 - smoothstep( ${HOLE.toFixed(1)}, ${(HOLE + 1.4).toFixed(1)}, edge ) );
    float embers = smoothstep( 0.62, 0.8, breachNoise( q * 0.9 + vec2( time * 0.21, n ) ) ) * ( 1.0 - smoothstep( ${(HOLE - 2).toFixed(1)}, ${HOLE.toFixed(1)}, edge ) );
    float far = 1.0 - r / ${LIGHT.toFixed(1)};
    all.x = max( all.x, heat * ( 1.0 - smoothstep( ${(HOLE * 1.1).toFixed(1)}, ${SOOT.toFixed(1)}, r + 22.0 * ( rough - 0.5 ) ) ) );
    all.y = max( all.y, heat * ( 1.0 - smoothstep( ${(HOLE - 1).toFixed(1)}, ${HOLE.toFixed(1)}, edge ) ) );
    all.z = max( all.z, heat * beat * max( rim * ( 0.35 + 0.65 * rough ), max( splits * 0.55, embers * 0.32 ) ) );
    all.w += heat * beat * far * far / ( 1.0 + r2 / 260.0 );
  }
  return all;
}`;
/** The fire's light and a torn edge's glow. */
export const FIRE_LIGHT = 'vec3( 1.0, 0.42, 0.12 )', EMBER = 'vec3( 1.35, 0.37, 0.05 )';

// --- Its flames, smoke and welding: points ---------------------------------------------------------------------------

/** The points' kinds, after the lamps' (see capitallife.js LAMP). */
export const FIRE = Object.freeze({ smoke: 4, flame: 5, weld: 6, worklight: 7 });
/** Points a breach at each quality. */
const POINTS = Object.freeze({ high: { smoke: 13, flame: 14 }, low: { smoke: 6, flame: 4 } });
/** A puff of smoke lasts so long, rises so far off the hull and drifts so far astern; a flame lasts so long and stands so tall. */
const SMOKE_LIFE = 6.5, SMOKE_RISE = 52, SMOKE_ASTERN = 70, FLAME_LIFE = 0.9, FLAME_TALL = 16;

/** The points of every breach a ship may have, as lampList's: `pos` a scatter across the hole, `bay` the breach's slot (a crew's: whose). */
export function firePoints(quality, scatter) {
  const { smoke, flame } = POINTS[quality] ?? POINTS.high, out = [];
  for (const [kind, n, size] of [[FIRE.smoke, smoke, 1], [FIRE.flame, flame, 1]]) { // smoke first: the flames show through it
    for (let slot = 0; slot < SLOTS; slot++) {
      for (let i = 0; i < n; i++) {
        const k = slot * 41 + i + kind * 311, a = scatter(k) * Math.PI * 2, r = Math.sqrt(scatter(k + 0.5));
        out.push({ pos: [Math.cos(a) * r, Math.sin(a) * r, scatter(k + 0.25)], kind, color: 0xffffff, size: size * (0.75 + 0.5 * scatter(k + 0.75)), phase: i / n + 0.3 * scatter(k + 0.1), bay: slot });
      }
    }
  }
  for (let slot = 0; slot < SLOTS; slot++) {
    out.push({ pos: [0, 0, 0], kind: FIRE.weld, color: 0xdfeaff, size: 2.6, phase: scatter(slot + 90), bay: slot * CREW });
    out.push({ pos: [0, 0, 0], kind: FIRE.worklight, color: 0xffd9a0, size: 1.5, phase: 0, bay: slot * CREW + 1 });
  }
  return out;
}

/** GLSL for the lamps' vertex shader: a fire's point placed in the ship's frame, its look into `vLamp` and `vCover`. */
export const FIRE_VERTEX = `
uniform vec4 uBreach[ ${SLOTS} ];
uniform vec4 uBreachUp[ ${SLOTS} ];
uniform vec4 uCrew[ ${SLOTS * CREW} ];
/** Point \`seed\` of the fire: where it is, its size in units (0: not drawn), its light into \`light\` and how much it hides into \`cover\`. */
vec4 firePoint( vec3 seed, float kind, float phase, int slot, float time, out vec3 light, out float cover ) {
  light = vec3( 0.0 );
  cover = 0.0;
  if ( kind > ${FIRE.weld - 0.5} ) {
    vec4 who = uCrew[ slot ];
    if ( who.w < 0.5 ) return vec4( 0.0 );
    vec3 up = uBreachUp[ slot / ${CREW} ].xyz;
    if ( kind > ${FIRE.worklight - 0.5} ) { light = vec3( 1.0, 0.8, 0.5 ); return vec4( who.xyz + up * 3.4, 1.5 ); }
    float spell = step( 0.35, fract( time * 0.23 + phase ) ); // an arc struck, held, broken off
    float arc = fract( sin( floor( time * 23.0 ) * 12.9898 + phase * 78.2 ) * 43758.5453 );
    light = vec3( 1.5, 1.8, 2.3 ) * spell * step( 0.3, arc );
    vec3 hole = uBreach[ slot / ${CREW} ].xyz;
    return vec4( mix( who.xyz, hole, 0.12 ) + up * 1.1, spell * step( 0.3, arc ) * ( 1.0 + 0.9 * arc ) );
  }
  vec4 at = uBreach[ slot ], out4 = uBreachUp[ slot ];
  if ( at.w <= 0.0 ) return vec4( 0.0 );
  vec3 up = out4.xyz, side = normalize( cross( up, abs( up.z ) < 0.9 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 ) ) ), along = cross( side, up );
  float big = out4.w * ( 0.55 + 0.45 * at.w );
  if ( kind < ${FIRE.smoke + 0.5} ) {
    float life = fract( time / ${SMOKE_LIFE.toFixed(2)} + phase ), rise = 1.0 - ( 1.0 - life ) * ( 1.0 - life );
    vec3 p = at.xyz + ( ( side * seed.x + along * seed.y ) * ( 5.0 + 9.0 * life ) + up * ( 3.0 + ${SMOKE_RISE.toFixed(1)} * rise * ( 0.7 + 0.5 * seed.z ) ) ) * big;
    p.z += ${SMOKE_ASTERN.toFixed(1)} * life * life * big; // astern, as it makes way
    float hot = 1.0 - smoothstep( 0.0, 0.3, life );
    cover = at.w * smoothstep( 0.0, 0.1, life ) * ( 1.0 - life );
    light = ( mix( vec3( 0.1, 0.093, 0.088 ), vec3( 0.2, 0.19, 0.185 ), life ) + vec3( 0.4, 0.13, 0.03 ) * hot * hot ) * cover;
    return vec4( p, ( 9.0 + 19.0 * rise ) * big );
  }
  float life = fract( time / ( ${FLAME_LIFE.toFixed(2)} * ( 0.7 + 0.6 * seed.z ) ) + phase );
  vec3 p = at.xyz + ( ( side * seed.x + along * seed.y ) * 7.5 * ( 1.0 - 0.7 * life ) + up * ( 1.0 + ${FLAME_TALL.toFixed(1)} * life * ( 0.6 + 0.6 * seed.z ) ) ) * big;
  p.z += 5.0 * life * life * big;
  light = mix( vec3( 0.62, 0.27, 0.06 ), vec3( 0.42, 0.09, 0.012 ), life ) * ( 1.0 - 0.75 * life ) * ( 1.0 - smoothstep( 0.8, 1.0, life ) ) * smoothstep( 0.0, 0.12, life ) * at.w;
  return vec4( p, ( 8.5 - 5.5 * life ) * big );
}`;

// --- Its crew: figures -----------------------------------------------------------------------------------------------

/** The boxes of one of a crew (half-sizes and middle: outward of the breach, up, across), in a suit of \`c\`. */
const FIGURE = (c, i) => [
  [0.42, 0.95, 0.5, 0, 1.0, 0, c.suit[i % c.suit.length]],
  [0.36, 0.36, 0.36, 0, 2.35, 0, c.lane],
  [0.3, 0.55, 0.42, -0.6, 1.3, 0, c.floor], // a pack on its back
  [0.75, 0.14, 0.14, 0.9, 1.35, 0.25, c.suit[i % c.suit.length]], // reaching to its work
];

/** Every crew a ship may need into \`batch\` (see capitallife.js boxBatch), each about its own feet, in a bay's colours \`c\`; numbered from CREW_FROM. */
export const CREW_FROM = 100;
export function layCrews(batch, c) {
  for (let i = 0; i < SLOTS * CREW; i++) for (const [hx, hy, hz, x, y, z, color] of FIGURE(c, i)) batch.add(CREW_FROM + i, x, y, z, hx, hy, hz, color, 0.25);
}
/** GLSL for the bays' vertex shader: a crew's vertex \`p\` (of figure \`i\`) stood where it is, facing its breach. */
export const CREW_VERTEX = `
uniform vec4 uBreach[ ${SLOTS} ];
uniform vec4 uBreachUp[ ${SLOTS} ];
uniform vec4 uCrew[ ${SLOTS * CREW} ];
vec3 crewAt( vec3 p, int i, float time ) {
  vec4 who = uCrew[ i ];
  if ( who.w <= 0.0 ) return vec3( 0.0 );
  vec3 up = uBreachUp[ i / ${CREW} ].xyz, to = uBreach[ i / ${CREW} ].xyz - who.xyz;
  vec3 ahead = normalize( to - up * dot( to, up ) ), across = cross( ahead, up );
  p.x += 0.22 * max( p.y, 0.0 ) * ( 0.5 + 0.5 * sin( time * 1.7 + float( i ) * 2.1 ) ); // bending to it
  return who.xyz + ( ahead * p.x + up * p.y + across * p.z ) * who.w;
}`;

// --- Which breaches burn ---------------------------------------------------------------------------------------------

const _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();

/** The section of its ship (see sim/capitalraid.js) breached part `p` lies in, or null: its engines are in none. */
const sectionOf = (p) => p.mount.section ?? p.mount.shields ?? null;

/**
 * The breaches of `cap`, drawn from `uniforms` (see breachUniforms). `step(time, dt, crews)` each frame (sim time; with
 * `crews` false those at work leave (a living ship has none), but for the crew of a part under repair, sent out at once whatever the ship's state,
 * its fire damped) opens one where each part has broken since and puts out one whose part is
 * repaired; `tear(gone)` drops those at a place `gone([x, y, z])` says went with what tore loose. The last BURNING burn;
 * the oldest makes room, but the last one burning in a fallen section stays while another can go, so a dead section
 * always shows a fire.
 */
export function createBreaches(cap, uniforms) {
  const slots = Array.from({ length: SLOTS }, () => ({ part: -1, section: null, at: 0, order: 0, heat: 0, on: false, ground: [false, false, false] }));
  const parts = [...(cap.parts ?? [])], down = new Uint8Array(parts.length); // its own: a finisher pins on more, which leave no breach
  let opened = 0;
  const still = { hull: cap.hull, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } }; // the ship in its own frame

  /** Whether `s` is the only fire in a section that has fallen. */
  const lastOf = (s) => s.section !== null && Boolean(cap.fallen?.has(s.section)) && !slots.some((o) => o !== s && o.on && o.section === s.section);

  /** Bring `_p` down against `out` onto the hull. False with none under it. */
  function stand(out) {
    let gap = hullGap(still, _p), fell = 0;
    for (let n = 0; n < 8 && gap > 0.05 && fell < 20; n++) {
      _p.addScaledVector(out, -gap);
      fell += gap;
      gap = hullGap(still, _p);
    }
    return fell > 0 && gap <= 0.05;
  }

  /** Whether `_p` is on top of one of the first `c` of slot `k`'s crew. */
  function crowded(k, c) {
    for (let o = 0; o < c; o++) {
      const { x, y, z } = uniforms.uCrew.value[k * CREW + o];
      if (slots[k].ground[o] && Math.hypot(_p.x - x, _p.y - y, _p.z - z) < 4) return true;
    }
    return false;
  }

  function open(i, time) {
    const part = parts[i], { mount } = part;
    const burning = slots.filter((s) => s.on);
    if (burning.length >= BURNING) {
      const spare = burning.filter((s) => !lastOf(s) || s.section === sectionOf(part));
      (spare.length ? spare : burning).reduce((a, b) => (b.order < a.order ? b : a)).on = false;
    }
    const slot = slots.filter((s) => !s.on).reduce((a, b) => (b.heat < a.heat ? b : a)); // the coldest
    const k = slots.indexOf(slot), out = mount.normal;
    Object.assign(slot, { part: i, section: sectionOf(part), at: time, order: opened++, heat: 0, on: true });
    _p.copy(mount.offset);
    if (part.role === 'bay') _p.addScaledVector(out, BAY_MOUTH);
    uniforms.uBreach.value[k].set(_p.x, _p.y, _p.z, 0);
    uniforms.uBreachUp.value[k].set(out.x, out.y, out.z, SIZE[part.role] ?? 1);
    // Its crew's places: round it on the hull, wherever there is hull to stand on.
    _a.set(0, 0, 1);
    if (Math.abs(out.z) > 0.9) _a.set(1, 0, 0);
    _b.crossVectors(out, _a).normalize();
    for (let c = 0; c < CREW; c++) {
      const reach = CREW_OUT * (SIZE[part.role] ?? 1) + 2 * c;
      slot.ground[c] = false;
      for (let turn = 0; turn < TURNS && part.role !== 'bay' && !slot.ground[c]; turn++) {
        const angle = 0.7 + opened * 2.4 + c * 1.15 + (turn * 2 * Math.PI) / TURNS;
        _p.copy(mount.offset).addScaledVector(_a, Math.cos(angle) * reach).addScaledVector(_b, Math.sin(angle) * reach).addScaledVector(out, 9);
        slot.ground[c] = stand(out) && !crowded(k, c);
      }
      uniforms.uCrew.value[k * CREW + c].set(_p.x, _p.y, _p.z, 0);
    }
  }

  return {
    slots,
    step(time, dt, crews) {
      if (!parts.length) return;
      for (let i = 0; i < parts.length; i++) {
        if (parts[i].regrownAs) parts[i] = parts[i].regrownAs; // a Hive-ark's sac grown back in its place
        const part = parts[i], dead = works(part) ? 0 : 1;
        if (part.mending && part.alive && !slots.some((s) => s.on && s.part === i)) open(i, time);
        if (dead === down[i] || part.growing) continue; // a Hive-ark's sac that may grow back leaves its root to be seen, no fire
        down[i] = dead;
        if (!part.mount) continue;
        if (dead && !part.mending) open(i, time);
        else if (!dead) for (const s of slots) if (s.part === i) s.on = false; // repaired
      }
      let burning = 0;
      for (let k = 0; k < SLOTS; k++) {
        const s = slots[k], mending = s.on && parts[s.part].alive && parts[s.part].mending, most = mending ? DAMPED : 1;
        if (mending) s.at = Math.min(s.at, time - CREW_AFTER);
        s.heat = s.on && s.heat < most ? Math.min(most, s.heat + dt / CATCH) : Math.max(s.on ? most : 0, s.heat - dt / BURN_OUT);
        uniforms.uBreach.value[k].w = s.heat;
        if (s.heat > 0) burning++;
        const out = (crews || mending) && s.on && !cap.plan.living ? Math.min(1, Math.max(0, (time - s.at - CREW_AFTER) / CREW_IN)) : 0;
        for (let c = 0; c < CREW; c++) uniforms.uCrew.value[k * CREW + c].w = s.ground[c] ? out : 0;
      }
      uniforms.uBurning.value = burning;
    },
    tear(gone) {
      for (let k = 0; k < SLOTS; k++) {
        const { x, y, z } = uniforms.uBreach.value[k];
        if (!gone([x, y, z])) continue;
        slots[k].on = false;
        slots[k].heat = 0;
      }
    },
  };
}
