// How what the Bloom has grown in shell is painted and lit (gen/shipkit/shellparts.js draws it): bone laid down in
// bands, its lips worn pale, plum between; the light inside it leaking on whatever lies deep among its plates; stone and
// cut glass. It cracks where it is wounded, and light runs out from where it is struck. One material a creature, on the
// kit's own dials (kitship.js) and moved as the kit moves its parts, so all that handles a kit ship handles it.
import * as THREE from 'three';
import { BUD_FOOT } from '../gen/shipkit/bud.js';
import { SLOTS } from '../gen/shipkit/kit.js';
import { WOUNDS } from '../gen/shipkit/spots.js';
import { BONE, DARK, GLASS, LIGHT, PLUM, STONE } from '../gen/shipkit/shellparts.js';
import { SKIN_NORMAL, SKIN_PARS } from './flesh.js';
import { MOVES } from './kitmoves.js';

/** Its paints, by the kit's slots; its light is its own (`shellPaints`). */
const PAINT = { body: 0xb9ae95, patch: 0xd0c7b0, metal: 0x94876d, accent: 0x74385f, dark: 0x2a1c30, skin: 0x6b6a70, glass: 0x2a1420 };
/** The paints of a creature whose light is `inner`. */
export const shellPaints = (inner) => ({ ...Object.fromEntries(Object.entries(PAINT).map(([slot, hex]) => [slot, new THREE.Color(hex)])), vein: new THREE.Color(inner) });

export const SHELL_FILL = 0.2; // the share of its paint it gives off, so it reads in the dark: the least (groundlook.js shellShares)
const RIPPLE = 0.7;      // the light runs out from where it was struck for this long (s)…
const RUNS = 3.4;        // …this many plates' widths a second…
const SPLIT = 1.9;       // …the plates crack this many widths round it, and round each wound that is wide open…
const MENDS = 1.8;       // …and close again over this long (s)
const is = (...names) => names.map((name) => `k == ${SLOTS.indexOf(name)}`).join(' || ');

const VERTEX = `
attribute float slot; attribute float lit; attribute vec4 laid; attribute vec2 flow;${MOVES}
uniform vec3 uPaint[${SLOTS.length}]; uniform float uShare[${SLOTS.length}];
varying float vShare;
varying vec3 vPaint, vAt, vNow, vEye; varying vec4 vLaid; varying vec3 vFlow; varying float vKind;
#ifdef HERD
attribute vec3 own; varying vec3 vOwn;
#endif
#ifdef BUD
attribute vec3 nextPosition, nextNormal, shut; attribute vec4 nextLaid; attribute vec2 nextFlow; attribute float nextLit;
uniform vec2 uBud;
#endif
void main() {
  int k = int(slot + 0.5);
  vPaint = uPaint[k]; vShare = uShare[k]; vAt = position;
  vec3 movedAt = position, movedNormal = normal; vec4 lies = laid; vec2 run = flow; float shade = lit;
#ifdef BUD
  // Part of the way from how it is grown to how it is next, its tips splayed; its grain is laid on it as it is shut.
  movedAt = mix(position, nextPosition, uBud.x); movedNormal = normalize(mix(normal, nextNormal, uBud.x) + 1e-6); vAt = shut;
  lies = mix(laid, nextLaid, uBud.x); run = mix(flow, nextFlow, uBud.x); shade = mix(lit, nextLit, uBud.x);
  movedAt.xy *= 1.0 + uBud.y * run.x;
  if (k == ${SLOTS.indexOf(BONE)}) vPaint = mix(uPaint[${SLOTS.indexOf(PLUM)}], vPaint, smoothstep(0.9, 1.1, run.x / ${BUD_FOOT}));
#endif
  vLaid = lies; vFlow = vec3(run, clamp((shade - 0.25) / 0.75, 0.0, 1.0));
  vKind = ${is(LIGHT)} ? 3.0 : ${is(GLASS)} ? 4.0 : ${is(STONE)} ? 2.0 : ${is(PLUM, DARK)} ? 0.0 : 1.0;
  if (part > -0.5) carry(movedAt, movedNormal);
  vNow = movedAt;
  vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
#ifdef HERD
  vOwn = own; vEye = (vEye - instanceMatrix[3].xyz) * mat3(instanceMatrix);
#endif`;

const PARS = `
varying float vShare;
varying vec3 vPaint, vAt, vNow, vEye; varying vec4 vLaid; varying vec3 vFlow; varying float vKind;
#ifdef HERD
varying vec3 vOwn; uniform vec4 uSized;
#define uShell vec4( vOwn.xy, uSized.zw )
#define uVein vOwn.z
#else
uniform float uVein; uniform vec4 uShell;
#endif
uniform vec3 uInner, uRim, uWound[${WOUNDS}]; uniform float uOpen[${WOUNDS}]; uniform vec4 uStruck; // uShell: how far the light has run up it before it acts, how dead it is, its middling plate's width; uStruck: where it was hit, and how long ago (0 to 1: its cracks have closed)
float hiveRidge = 0.0, kBone, kStone, kLight, kGlass, kDark, cracked, inside, broken, near;
${SKIN_PARS}
float line( float d, float w, float a ) { return 1.0 - smoothstep( w, w + a * 1.5 + 1e-5, abs( d ) ); }
/** How far a point is from the breaks between the pieces it would fall into: 0 on one. */
float breaks( vec3 p ) {
  vec3 i = floor( p ), f = fract( p ); float a = 9.0, b = 9.0;
  for ( int x = -1; x <= 1; x ++ ) for ( int y = -1; y <= 1; y ++ ) for ( int z = -1; z <= 1; z ++ ) {
    vec3 g = vec3( x, y, z ), q = g + vec3( hiveHash( i + g ), hiveHash( i + g + 7.3 ), hiveHash( i + g + 3.7 ) ) - f; float d = length( q );
    if ( d < a ) { b = a; a = d; } else b = min( b, d );
  }
  return b - a;
}`;

const SURFACE = `
  {
    float kind = floor( vKind + 0.5 ); kDark = kind == 0.0 ? 1.0 : 0.0; kBone = kind == 1.0 ? 1.0 : 0.0; kStone = kind == 2.0 ? 1.0 : 0.0; kLight = kind == 3.0 ? 1.0 : 0.0; kGlass = kind == 4.0 ? 1.0 : 0.0;
    inside = gl_FrontFacing || kLight + kGlass > 0.0 ? 0.0 : 1.0;
    float dead = uShell.y; vec3 c = kLight > 0.5 ? vec3( 0.014, 0.005, 0.009 ) : vPaint, q = vAt * vFlow.y;
    near = 1.0 - smoothstep( 0.06, 0.25, length( fwidth( q ) ) );
    float broad = hiveNoise( q * 0.9 ), mid = hiveNoise( q * 3.1 ), fine = near > 0.0 ? hiveNoise( q * 11.0 ) : 0.5;
    // Bone: laid down in bands, each a fine cut line, a cut run round inside its edge, its lip worn pale.
    float W = vLaid.z, L = abs( vLaid.w ), e = W > 0.0 ? min( min( vLaid.x, 1.0 - vLaid.x ) * W, min( vLaid.y, 1.0 - vLaid.y ) * L ) : 9.0;
    float grown = pow( max( vLaid.y, 0.0 ), 0.75 ) * L * 2.1 - ( W > 0.0 ? 0.9 * W * ( 2.0 * vLaid.x - 1.0 ) * ( 2.0 * vLaid.x - 1.0 ) : 0.0 ) + 8.0, wide = min( fwidth( grown ), 0.5 );
    float band = L > 0.0 ? line( fract( grown ) - 0.5, 0.025, wide ) * near * ( 1.0 - smoothstep( 0.15, 0.4, wide ) ) : 0.0, tone = L > 0.0 ? hiveHash( vec3( floor( grown + 0.5 ), 3.0, floor( L * 7.0 ) ) ) : 0.5, groove = line( e - 0.17, 0.014, fwidth( e ) ) * near;
    c *= mix( 1.0, ( 0.88 + 0.16 * broad ) * ( 0.94 + 0.1 * tone ) * ( 0.97 + 0.06 * fine ) * ( 1.0 - 0.2 * band ) * ( 1.0 - 0.5 * groove ), kBone );
    c = mix( c, c * ( 0.62 + 0.55 * broad ) * ( 0.75 + 0.45 * mid ) * ( 0.8 + 0.4 * fine ), kStone );
    c = mix( c, vec3( 0.085, 0.062, 0.05 ) * ( 0.85 + 0.3 * mid ), inside );
    c *= mix( 1.0, 0.42 + 0.58 * smoothstep( 0.05, 0.75, vFlow.z ), 1.0 - kLight );
    hiveRidge = near * ( 1.0 - inside ) / vFlow.y * ( kBone * ( -0.022 * band - 0.03 * groove + 0.004 * fine ) + kStone * ( 0.12 * mid + 0.045 * fine ) );
    // Cracked round its wounds and round the last hit: how near the middle of one this is, 0 there to 1 at its edge.
    float reach = ${SPLIT.toFixed(2)} * uShell.z; broken = uStruck.w < 1.0 ? distance( vNow, uStruck.xyz ) / ( reach * ( 1.0 - 0.6 * uStruck.w * uStruck.w ) ) : 9.0;
    for ( int i = 0; i < ${WOUNDS}; i ++ ) if ( uOpen[i] > 0.02 ) broken = min( broken, distance( vAt, uWound[i] ) / ( reach * uOpen[i] ) );
    cracked = 0.0;
    if ( broken < 1.0 && kLight < 0.5 ) { float apart = 0.075 * ( 1.0 - broken ) + 0.002; cracked = 1.0 - smoothstep( 0.0, apart + min( 1.3 * length( fwidth( q ) ), 0.4 * ( 1.0 - broken ) ), breaks( q * 1.7 + 3.1 ) );  c *= ( 1.0 - 0.45 * ( 1.0 - smoothstep( 0.0, 0.55, broken ) ) ) * ( 1.0 - 0.8 * cracked ); }
    c = mix( c, mix( vec3( dot( c, vec3( 0.3, 0.5, 0.2 ) ) ), c, 0.35 ) * vec3( 0.60, 0.56, 0.54 ) * ( 0.55 + 0.6 * mid ), dead );
    diffuseColor.rgb = c;
  }`;

const LIT = `
  {
    float facing = saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), alive = 1.0 - uShell.y, full = uVein, shade = vFlow.z;
    float past = ( vFlow.x - uShell.x * 1.1 ) / 0.2, run = uShell.x > 0.0 ? exp( - past * past ) + 0.6 * step( vFlow.x, uShell.x ) : 0.0;
    vec3 hot = uInner * vec3( 1.1, 1.7, 1.4 ) + vec3( 0.06, 0.05, 0.02 ), leak = uInner * vec3( 1.0, 1.9, 1.2 ) + vec3( 0.0, 0.05, 0.02 );
    totalEmissiveRadiance = diffuseColor.rgb * vShare * ( 0.5 + 0.5 * shade );
    // What light gets out between the plates lies on whatever is deep among them.
    float deep = pow( max( 0.0, 1.0 - shade ), 2.0 );
    totalEmissiveRadiance += leak * diffuseColor.rgb * ( 1.5 * deep + inside * 2.2 ) * full * ( 1.0 + 0.8 * run ) * ( kBone + kDark ) * alive;
    // The light itself: brightest where it faces you, its edges deep, dark laths across it.
    if ( kLight > 0.5 ) {
      float lath = line( fract( vLaid.y * 7.0 ) - 0.5, 0.05, fwidth( vLaid.y * 7.0 ) );
      totalEmissiveRadiance += mix( uInner * vec3( 0.55, 0.3, 0.45 ), mix( uInner, hot, 0.3 * uShell.x + 0.3 * facing + 0.3 * saturate( full - 1.0 ) ), smoothstep( 0.15, 0.9, facing ) ) * ( 0.75 + 0.35 * hiveNoise( vAt * vFlow.y * 2.0 ) ) * ( 1.0 - 0.45 * lath ) * full * 0.85 * ( 1.0 + 0.4 * run ) * alive;
    }
    if ( kGlass > 0.5 ) { // cut glass: each face its own tone, flaws and a lit heart that shift behind it as you pass, its edges bright
      vec3 view = normalize( vNow - vEye ), n0 = normalize( cross( dFdx( vNow ), dFdy( vNow ) ) );
      float tone = hiveHash( floor( abs( n0 ) * 9.0 ) + 1.0 ), heart = 1.0 - smoothstep( 0.0, 1.0, vLaid.y );
      vec3 p = vAt * vFlow.y + refract( view, n0 * -sign( dot( view, n0 ) ), 0.66 ) * 0.55;
      float flaw = abs( hiveNoise( p * 1.6 + 9.0 ) - 0.5 ) * 2.0, cut = 1.0 - smoothstep( 0.02, 0.05, min( vLaid.x, 1.0 - vLaid.x ) );
      float glow = ( 0.34 + 0.55 * tone * tone + 0.6 * heart * heart + 0.35 * smoothstep( 0.5, 0.95, flaw ) ) * ( 0.6 + 0.4 * shade );
      totalEmissiveRadiance = mix( uInner * vec3( 0.75, 0.4, 0.35 ), mix( uInner, hot, 0.4 * heart ), saturate( glow * 1.3 ) ) * glow * full * ( 1.0 + 0.6 * run ) * alive + mix( uInner, vec3( 1.0 ), 0.55 ) * ( 0.32 * cut + 0.3 * pow( max( 0.0, 1.0 - facing ), 3.0 ) ) * ( 0.25 + 0.75 * alive ) * mix( 1.0, 0.3, uShell.y );
      diffuseColor.rgb = mix( uInner * 0.10 + 0.02, vec3( 0.06, 0.055, 0.06 ) * ( 0.6 + tone ), uShell.y );
    }
    if ( uStruck.w < 1.0 ) { // the light running out from where it was struck, and dying away
      float within = distance( vNow, uStruck.xyz ) / uShell.z, ago = uStruck.w * ${MENDS.toFixed(2)}, fades = max( 0.0, 1.0 - ago / ${RIPPLE.toFixed(2)} ), off = ( within - ago * ${RUNS.toFixed(2)} ) / 0.16, ring = exp( - off * off ), core = exp( - within / 0.3 );
      totalEmissiveRadiance += mix( uInner, hot, 0.5 ) * ( ring * ( 0.34 + 0.5 * deep + 0.12 * kGlass ) + ( 0.9 - 0.6 * kLight ) * core ) * alive * fades;
    }
    totalEmissiveRadiance += mix( uInner, hot, 0.4 ) * cracked * ( 0.6 + 1.3 * exp( - broken / 0.45 ) ) * max( full, 1.0 ) * alive + uRim * pow( max( 0.0, 1.0 - facing ), 2.5 );
  }`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u, { uSized: this.userData.u.uShell });
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>${PARS}`)
    .replace('#include <color_fragment>', SURFACE)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( max( kBone * 0.52 + kDark * 0.38 + kStone * 0.95 + kLight * 0.5 + kGlass * 0.3, 0.6 * inside ), 0.9, uShell.y * 0.8 );')
    .replace('#include <normal_fragment_maps>', SKIN_NORMAL)
    .replace('#include <emissivemap_fragment>', LIT);
}

/** `dials` (kitship.js shipMaterial's) as the dials of a creature in shell whose light is `inner`, its middling plate `size` wide: they and its own. `herd`: for an InstancedMesh, each of whose instances has its own light, the attribute `own` (how far the light has run up it, how dead it is, how bright: uShell.x, uShell.y, uVein). `bud`: for the bud (bud.js). */
export function shellMaterial(dials, { inner, size, herd = false, bud = false }) {
  const m = new THREE.MeshStandardMaterial({ metalness: 0, side: THREE.DoubleSide });
  m.userData.u = { ...dials, uInner: { value: new THREE.Color(inner) }, uShell: { value: new THREE.Vector4(0, 0, size, 0) }, uStruck: { value: new THREE.Vector4(0, 0, 0, 1) } };
  if (herd) m.defines = { ...m.defines, HERD: '' };
  if (bud) { // grown by a blend of two shapes: how far from the one to the other, and how far splayed
    m.defines = { ...m.defines, BUD: '' };
    m.userData.u.uBud = { value: new THREE.Vector2() };
  }
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => 'bloom-shell';
  return m;
}

/** Where it was last struck, on the dials `u`: `at` in its own units, or `dt` later. */
export const strike = (u, at) => u.uStruck.value.set(at.x, at.y, at.z, 0);
export const settle = (u, dt) => { u.uStruck.value.w = Math.min(1, u.uStruck.value.w + dt / MENDS); };
