// A capital's ring shield, seen (the capital raid design, §2 and §5): a pale sleeve round each section whose ring's
// emitters still stand, a grid on it and a hoop at each end, so a shut section reads from far off; where a shot is turned
// away a ripple runs out over it; a shield falling flashes once and goes. All its sections are one mesh, one draw, and
// only a plan with rings has one. Show only: it reads the capital's `shields` and never writes.
import * as THREE from 'three';

/** The sleeve's radius, clear of the rings and their batteries, and how far along the ship each section's reaches. */
export const SLEEVE_RADIUS = 218;
export const SLEEVE_SPANS = Object.freeze([[-395, -141], [-138, 138], [141, 395]].map(Object.freeze));
/** A ringed capital's sleeve; a living one's is its plan's `veil`. */
const RINGS_SLEEVE = Object.freeze({ radius: SLEEVE_RADIUS, spans: SLEEVE_SPANS });
/** Ripples at once, how long one lasts, and how long a shield takes to go. */
export const MAX_RIPPLES = 4;
export const RIPPLE_TIME = 0.7;
export const FALL_TIME = 0.7;

const SEGMENTS = 64;
/** On your own side's capital the sleeve is drawn at this share: it is not yours to break. */
export const OWN_SHARE = 0.45;

const vertex = `
#include <fog_pars_vertex>
attribute float aSection, aEnd;
varying vec3 vShip, vNormalV, vView;
varying float vEnd, vSection;
void main() {
  vShip = position;
  vEnd = aEnd;
  vSection = aSection;
  vNormalV = normalize( normalMatrix * normal );
  vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
  vec4 mv = mvPosition;
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
  #include <fog_vertex>
}`;
const fragment = `
#include <fog_pars_fragment>
uniform float uUp[ 3 ];
uniform float uTime, uShare, uSkin;
uniform vec3 uTone;
uniform vec4 uHit[ ${MAX_RIPPLES} ];
varying vec3 vShip, vNormalV, vView;
varying float vEnd, vSection;
float gridLine( float x ) {
  float w = max( fwidth( x ), 1e-4 );
  float line = 1.0 - smoothstep( 0.0, w * 1.5, abs( fract( x - 0.5 ) - 0.5 ) );
  return mix( line, 0.12, smoothstep( 0.12, 0.45, w ) );
}
void main() {
  int k = int( vSection + 0.5 );
  float up = uUp[ k ];
  if ( up <= 0.0 ) discard;
  float facing = abs( dot( normalize( vNormalV ), normalize( vView ) ) );
  float edge = max( 0.0, 1.0 - facing );
  float rim = edge * edge;
  // Round the sleeve in 36 panels (the seam of atan falls on a whole line), along it in bands.
  float grid = max( gridLine( atan( vShip.y, vShip.x ) * 5.72957795 ), gridLine( vShip.z / 30.0 ) );
  float scan = 0.5 + 0.5 * sin( vShip.z * 0.06 - uTime * 1.6 );
  // Never below 0: on a grazed triangle a varying is carried past its corners, and exp() of that overflows into a white bloom.
  float hoop = exp( -max( vEnd, 0.0 ) / 3.5 );
  float a = 0.028 + 0.012 * scan + 0.075 * grid + 0.2 * rim + 0.42 * hoop;
  // A living one's membrane has no grid nor hoops: a thin skin seen at its edges, wavering, the ship clear through it.
  if ( uSkin > 0.5 ) a = 0.002 + 0.03 * rim * rim + 0.007 * pow( max( 0.5 + 0.5 * sin( vShip.z * 0.045 + 5.0 * atan( vShip.y, vShip.x ) + uTime * 0.5 ), 0.0 ), 6.0 );
  a *= 0.25 + 0.75 * smoothstep( 15.0, 140.0, length( vView ) ); // near it, faint: you fly through it
  float ripple = 0.0;
  for ( int i = 0; i < ${MAX_RIPPLES}; i++ ) {
    float age = uHit[ i ].w;
    if ( age < 0.0 ) continue;
    float d = distance( vShip, uHit[ i ].xyz );
    float ring = d - 8.0 - age * 110.0;
    ripple += ( 0.5 * exp( -ring * ring / 24.0 ) + 0.25 * exp( -d * d / 90.0 ) ) * max( 0.0, 1.0 - age / ${RIPPLE_TIME.toFixed(2)} );
  }
  float flash = 1.0 + 0.8 * sin( 3.14159 * ( 1.0 - up ) );
  vec3 colour = uTone * a * flash + vec3( 0.75, 0.9, 1.15 ) * ripple;
  gl_FragColor = vec4( colour * up * uShare, 1.0 );
  #include <colorspace_fragment>
  // A membrane is lost in a nebula's gas as the body in it is: never the clearer of the two. (Additive: it fades out.)
  #ifdef FOG_EXP2
    if ( uSkin > 0.5 ) gl_FragColor.rgb *= exp( -fogDensity * fogDensity * vFogDepth * vFogDepth );
  #endif
}`;

/** The sleeve's material; every one is the same program, so a swatch compiles them all. */
export function shieldMaterial() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uUp: { value: [0, 0, 0] }, uTime: { value: 0 }, uShare: { value: 1 }, uTone: { value: new THREE.Vector3(0.34, 0.6, 0.95) }, uSkin: { value: 0 },
      uHit: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 0, -1)) },
    },
    vertexShader: vertex, fragmentShader: fragment,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false,
  });
}

function sleeveGeometry(radius, spans) {
  const parts = spans.map(([from, to], k) => {
    const g = new THREE.CylinderGeometry(radius, radius, to - from, SEGMENTS, 16, true).rotateX(Math.PI / 2).translate(0, 0, (from + to) / 2);
    const n = g.attributes.position.count, section = new Float32Array(n).fill(k), end = new Float32Array(n);
    for (let i = 0; i < n; i++) end[i] = Math.min(g.attributes.position.getZ(i) - from, to - g.attributes.position.getZ(i));
    g.setAttribute('aSection', new THREE.BufferAttribute(section, 1));
    g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    g.deleteAttribute('uv');
    return g;
  });
  const positions = [], normals = [], sections = [], ends = [], index = [];
  let base = 0;
  for (const g of parts) {
    positions.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
    sections.push(...g.attributes.aSection.array);
    ends.push(...g.attributes.aEnd.array);
    for (const i of g.index.array) index.push(i + base);
    base += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a, size] of [['position', positions, 3], ['normal', normals, 3], ['aSection', sections, 1], ['aEnd', ends, 1]]) out.setAttribute(name, new THREE.Float32BufferAttribute(a, size));
  out.setIndex(index);
  return out;
}

/**
 * Where on section `s`'s sleeve a shot turned away at `hit` is seen to be stopped, coming from `eye` (both in the ship's
 * frame), into `out`: where the line from the hit to the shooter leaves the sleeve; from inside it, or with no such
 * point, straight out from the ship's length at the hit.
 */
export function ripplePoint(hit, eye, s, out, { radius, spans } = RINGS_SLEEVE) {
  const [from, to] = spans[s];
  const dx = eye.x - hit.x, dy = eye.y - hit.y, dz = eye.z - hit.z;
  const a = dx * dx + dy * dy, b = 2 * (hit.x * dx + hit.y * dy), c = hit.x * hit.x + hit.y * hit.y - radius ** 2;
  const under = b * b - 4 * a * c;
  const t = a > 1e-9 && under >= 0 ? (-b + Math.sqrt(under)) / (2 * a) : -1;
  if (t >= 0 && t <= 1) out.set(hit.x + dx * t, hit.y + dy * t, hit.z + dz * t);
  else {
    const r = Math.hypot(hit.x, hit.y);
    if (r < 1e-6) out.set(0, radius, hit.z);
    else out.set((hit.x / r) * radius, (hit.y / r) * radius, hit.z);
  }
  out.z = Math.min(to, Math.max(from, out.z));
  return out;
}

/**
 * The sleeve of `cap` (one with rings), a child of its mesh: `step(dt, time, share)` each frame follows its `shields`,
 * `hit(point)` ripples from a point in the ship's frame.
 */
export function createShield(cap) {
  const { radius, spans } = cap.plan.veil ?? RINGS_SLEEVE, material = shieldMaterial(), mesh = new THREE.Mesh(sleeveGeometry(radius, spans), material);
  if (cap.plan.veil) { // a membrane's murk, not a field's blue
    material.uniforms.uTone.value.set(0.35, 0.8, 0.6);
    material.uniforms.uSkin.value = 1;
  }
  mesh.name = 'sleeve';
  mesh.renderOrder = 1; // after the hull, the windows and the smoke
  const { uUp, uHit, uTime, uShare } = material.uniforms;
  const stands = (s) => (cap.shields?.has(s) ? 1 : 0);
  for (let s = 0; s < 3; s++) uUp.value[s] = stands(s);
  mesh.visible = uUp.value.some((v) => v > 0);
  let next = 0;
  return {
    mesh,
    hit(point) {
      uHit.value[next].set(point.x, point.y, point.z, 0);
      next = (next + 1) % MAX_RIPPLES;
    },
    step(dt, time, share = 1) {
      uTime.value = time;
      uShare.value = share;
      for (let s = 0; s < 3; s++) uUp.value[s] = stands(s) ? 1 : Math.max(0, uUp.value[s] - dt / FALL_TIME);
      for (const h of uHit.value) if (h.w >= 0) h.w = h.w + dt > RIPPLE_TIME ? -1 : h.w + dt;
      mesh.visible = uUp.value.some((v) => v > 0);
    },
  };
}
