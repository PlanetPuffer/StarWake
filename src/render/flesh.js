// The Bloom's flesh, the creatures' (see creature.js), its noise the Hive-ark's plates too (see hiveark.js):
// its folds' noise and cells, and the fine grain of its skin in the shader. Show only.
import * as THREE from 'three';
import { hash } from './hivekit.js';

/** Smooth noise on a lattice of `hash`, wrapping in `a` every `wrap`. */
export function noise(a, b, wrap) {
  const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  const at = (x, y) => hash(((x % wrap) + wrap) % wrap, y);
  return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t;
}

/** Cells at (a, b), wrapping in `a`: how near the crease between two (0 mid-cell to 1 on it) and the cell's own number. */
export function cells(a, b, wrap) {
  const i = Math.floor(a), j = Math.floor(b);
  let first = 9, second = 9, own = 0;
  for (let x = i - 1; x <= i + 1; x++) for (let y = j - 1; y <= j + 1; y++) {
    const w = ((x % wrap) + wrap) % wrap;
    const d = Math.hypot(a - x - 0.15 - 0.7 * hash(w, y), b - y - 0.15 - 0.7 * hash(y, w + 7));
    if (d < first) { second = first; first = d; own = hash(w + 3, y + 5); }
    else if (d < second) second = d;
  }
  return { crease: 1 - THREE.MathUtils.smoothstep(second - first, 0, 0.26), own, dome: Math.max(0, 1 - first) };
}

/** Fine skin, per pixel: mottling, pores and wrinkles that catch the light, gone where a pixel spans them. */
export const SKIN_PARS = `
float hiveHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float hiveNoise( vec3 x ) {
  vec3 i = floor( x ), f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( hiveHash( i ), hiveHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( hiveHash( i + vec3( 0, 1, 0 ) ), hiveHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( hiveHash( i + vec3( 0, 0, 1 ) ), hiveHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( hiveHash( i + vec3( 0, 1, 1 ) ), hiveHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`;
export const SKIN_NORMAL = `#include <normal_fragment_maps>
  {
    vec3 sx = dFdx( -vViewPosition ), sy = dFdy( -vViewPosition );
    vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx );
    float det = dot( sx, r1 );
    normal = normalize( abs( det ) * normal - sign( det ) * ( dFdx( hiveRidge ) * r1 + dFdy( hiveRidge ) * r2 ) );
  }`;
/** A boss's skin as its hull hardens or seals (ships.js setBrace): it blanches, by `uBrace`. After its light is summed. */
export const BLANCH = `{
    float blanch = saturate( uBrace.g );
    vec3 blanched = vec3( 0.75, 0.72, 0.66 );
    diffuseColor.rgb = mix( diffuseColor.rgb, blanched, blanch );
    totalEmissiveRadiance = mix( totalEmissiveRadiance, blanched * min( uBrace.g, 2.5 ) * 0.2, blanch );
  }`;
