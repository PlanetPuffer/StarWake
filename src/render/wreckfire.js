// The fire and smoke of the big wrecks a fleet battle leaves (see fallen.js): tongues of flame at a few hearths on each
// hull, bent the way its smoke streams, and that smoke, a long thin dark trail with the star's light on one edge and the
// fire's at its foot. Shapes of the wrecks' own, not the effects' shared pools: those are near full in a battle, and
// what they draw is round. One instanced ribbon turned to the eye, one draw for every wreck, its buffers made once.
// Laid over the picture as much as added to it, so the smoke darkens a bright sky and the fire shows on it.
import * as THREE from 'three';

const PIECES = 20;                 // a trail's bend is drawn in this many
const FLAME = 0, SMOKE = 1;        // what an instance is
const FLAME_WIDE = 0.24;           // a tongue's half-width, as a share of its length
const LEAN = 2;                    // it leans this much down the wind, against 1 straight out of the hull
const SMOKE_WIDE = 5.5;            // the trail's half-width at its end (units)
const GROW = 45;                   // the trail streams out this fast as the ship falls (u/s)
const CATCH = 0.8;                 // the flames take this long to stand up (s)
const LOW_TRAIL = 0.6;             // on Low the trail is this share as long

const vertexShader = /* glsl */ `
uniform float uTime;
uniform vec3 uSun;
attribute vec3 iAt, iWay; // its foot, and from there to its tip
attribute vec3 iLook;     // half-width, kind, seed
varying vec2 vUv, vLook;  // …, and its kind and seed
varying float vLong, vSun, vNear;
void main() {
  float k = position.z, longest = length( iWay ), seed = iLook.z;
  vec3 way = iWay / max( longest, 1e-4 );
  vec3 across = normalize( cross( way, abs( way.y ) < 0.9 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ) ) );
  // A flame licks to and fro at its tip; a trail bends slowly, with ripples running down it.
  float bend = iLook.y < 0.5 ? 0.16 * k * k * sin( uTime * 7.0 + seed * 40.0 ) : 0.09 * k * k * sin( seed * 17.0 ) + 0.012 * k * sin( k * 15.0 - uTime * 0.9 + seed * 9.0 );
  float reach = iLook.y < 0.5 ? longest * ( 0.82 + 0.18 * sin( uTime * 11.0 + seed * 71.0 ) ) : longest;
  vec3 p = iAt + way * reach * k + across * bend * longest;
  vec3 eye = cameraPosition - p;
  vec3 side = normalize( cross( way, eye ) + vec3( 1e-5 ) );
  vUv = vec2( position.x, k );
  vLook = iLook.yz;
  vLong = longest / iLook.x;
  vSun = dot( side, normalize( uSun - p ) );
  vNear = length( eye );
  gl_Position = projectionMatrix * viewMatrix * vec4( p + side * position.x * iLook.x, 1.0 );
}`;
const fragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uLow, uMid, uHot, uFoot;
varying vec2 vUv, vLook;
varying float vLong, vSun, vNear;
float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float noise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
void main() {
  // Clamped: a multisampled edge reads it a hair past its end, and pow of a negative is no number, a black speck.
  float x = vUv.x, k = clamp( vUv.y, 0.0, 1.0 ), seed = vLook.y * 97.0;
  float left = clamp( 1.0 - k, 0.0, 1.0 );
  vec3 color;
  float alpha, cover; // how strong it is, and how much of what is behind it that hides
  if ( vLook.x < 0.5 ) {
    // A tongue: full near its foot, drawn to a point, its edges torn by noise running up it.
    float wide = 0.85 * pow( left, 0.75 ) * smoothstep( -0.12, 0.2, k );
    if ( abs( x ) > wide + 0.45 * k ) discard; // no noise bends it this far
    float n = noise( vec2( x * 1.8 + seed, k * 3.2 - uTime * 3.4 ) ), fine = noise( vec2( x * 5.0 - seed, k * 7.0 - uTime * 5.5 ) );
    float bent = x + ( n - 0.5 ) * 0.9 * k;
    float body = 1.0 - abs( bent ) / max( wide, 1e-3 ) - ( 0.25 + 0.55 * k ) * fine;
    alpha = smoothstep( 0.0, 0.3, body );
    float heat = clamp( body * 1.25 - 0.55 * k, 0.0, 1.0 );
    color = mix( uLow, uMid, smoothstep( 0.0, 0.45, heat ) );
    color = mix( color, uHot, smoothstep( 0.5, 0.95, heat ) );
    cover = 0.75;
  } else {
    // The trail: billows running down it, thin at its foot, torn and fading at its end.
    float wide = mix( 0.45, 0.95, smoothstep( 0.0, 0.7, k ) );
    float faint = smoothstep( 0.0, 0.03, k ) * pow( left, 0.65 ) * 0.85 * smoothstep( 4.0, 40.0, vNear ); // flown through, it does not blind you
    if ( abs( x ) > wide + 0.475 || faint < 0.004 ) discard;
    float flow = k * vLong * 0.62 - uTime * 0.55;
    float n = 0.6 * noise( vec2( x * 1.4 + seed, flow ) ) + 0.4 * noise( vec2( x * 3.6 - seed, flow * 2.9 ) );
    float body = 1.0 - abs( x + ( n - 0.5 ) * 0.95 ) / wide;
    alpha = smoothstep( 0.0, 0.4, body - 0.5 * ( 0.3 + k ) * ( 1.0 - n ) ) * faint * ( 1.0 - smoothstep( 0.85, 1.0, abs( x ) ) ); // none cut straight at the ribbon's edge
    float edge = smoothstep( 0.05, 0.75, x / wide * vSun + ( n - 0.5 ) * 1.1 );
    color = mix( vec3( 0.03, 0.028, 0.029 ), vec3( 0.27, 0.245, 0.225 ), edge );
    color += uFoot * exp( - k * vLong * 1.1 ) * ( 0.4 + n );
    cover = 1.0;
  }
  if ( alpha < 0.004 ) discard;
  gl_FragColor = vec4( color, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * alpha, alpha * cover );
}`;

/** What a fire burns in: a tongue's cool rim, its body and its heart, and the light at the foot of a trail. */
const FLAMES = Object.freeze({ uLow: [0.42, 0.045, 0.008], uMid: [0.95, 0.27, 0.035], uHot: [1.05, 0.62, 0.2], uFoot: [0.6, 0.15, 0.025] });
/** …and the Bloom's, acid green. */
export const ACID_FLAMES = Object.freeze({ uLow: [0.06, 0.2, 0.008], uMid: [0.3, 0.8, 0.04], uHot: [0.78, 1.05, 0.42], uFoot: [0.16, 0.46, 0.03] });

const _q = new THREE.Vector3(), _way = new THREE.Vector3();

/**
 * The fire of up to `most` tongues and trails under `group`, lit by the star at `sun`: `sync(wrecks, time, quality)` draws
 * every one of `wrecks`, each `{ mesh, wind (unit: the way its smoke streams), age (s), tongues, trails }`: a tongue
 * `{ at, out (unit), long, seed }` and a trail `{ at, long, seed }`, their places in the mesh's frame; `dispose()`. `burns`: what they burn in (FLAMES).
 */
export function createWreckFire(group, most, sun, burns = FLAMES) {
  const at = [], index = [];
  for (let k = 0; k <= PIECES; k++) at.push(-1, 0, k / PIECES, 1, 0, k / PIECES);
  for (let k = 0; k < PIECES; k++) index.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(index);
  const each = (name, size) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(most * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const foot = each('iAt', 3), way = each('iWay', 3), look = each('iLook', 3), all = [foot, way, look];
  geometry.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Vector3().copy(sun) }, ...Object.fromEntries(Object.entries(burns).map(([k, v]) => [k, { value: new THREE.Vector3(...v) }])) }, vertexShader, fragmentShader,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'wreckfire';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = -1; // under shots, shields and trails, as the effects' smoke is
  group.add(mesh);
  let n = 0;
  /** One more: its foot at `_q`, along `_way`. */
  function put(kind, wide, seed) {
    if (n === most) return;
    _q.toArray(foot.array, 3 * n);
    _way.toArray(way.array, 3 * n);
    look.array[3 * n] = wide; look.array[3 * n + 1] = kind; look.array[3 * n + 2] = seed;
    n++;
  }
  return {
    sync(wrecks, time, quality) {
      n = 0;
      const share = quality === 'low' ? LOW_TRAIL : 1;
      for (const { mesh: { position, quaternion, scale }, wind, age, trails } of wrecks) {
        for (const t of trails) {
          _q.copy(t.at).multiplyScalar(scale.x).applyQuaternion(quaternion).add(position);
          _way.copy(wind).multiplyScalar(Math.min(t.long * share, 8 + GROW * age) * scale.x);
          put(SMOKE, SMOKE_WIDE * scale.x, t.seed);
        }
      }
      for (const { mesh: { position, quaternion, scale }, wind, age, tongues } of wrecks) {
        const up = Math.min(1, age / CATCH) * scale.x;
        for (const t of tongues) {
          _way.copy(t.out).applyQuaternion(quaternion).addScaledVector(wind, LEAN).normalize().multiplyScalar(t.long * up);
          _q.copy(t.at).multiplyScalar(scale.x).applyQuaternion(quaternion).add(position);
          put(FLAME, t.long * FLAME_WIDE * up, t.seed);
        }
      }
      geometry.instanceCount = n;
      mesh.visible = n > 0;
      if (!n) return;
      material.uniforms.uTime.value = time % 1000;
      for (const a of all) a.needsUpdate = true;
    },
    dispose() {
      group.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
