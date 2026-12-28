// The heat in an angry warship's great guns (sim/standoff.js `cap.anger`; docs/superpowers/specs/2026-12-27-standoff-design.md,
// "Anger, with no meter"): cold metal, dull red, orange, then white at the muzzles with a slow beat. The barrels glow in
// the hull's own shader (`uHeat`, one number a ship: HEAT_* below, put into it by capital.js), and one draw a ship lays a
// soft light over every muzzle, which is what you see from across the gap and on Low, where nothing blooms.
import * as THREE from 'three';

/** GLSL for the hull: how hot a vertex of a battery gets (`vHeat`, hottest at the muzzle, its house hardly at all: by `position`, before the gun is turned), and its light. */
export const HEAT_POSITION = `vHeat = 0.0;
  if ( uHeat > 0.0 && aGun > 0.5 ) {
    int hot = int( aGun - 0.5 ) / 2;
    float far = dot( position - uGunPivot[ hot ], uGunFwd[ hot ] ) / 70.0;
    vHeat = uHeat * ( mod( aGun, 2.0 ) < 0.5 ? clamp( 0.25 + 0.85 * far, 0.0, 1.0 ) : clamp( 0.1 + 0.4 * far, 0.0, 0.3 ) );
  }`;
export const HEAT_GLOW = 'totalEmissiveRadiance += vec3( 2.6, 0.42, 0.05 ) * smoothstep( 0.02, 0.6, vHeat ) + vec3( 1.6, 1.5, 0.7 ) * smoothstep( 0.55, 1.0, vHeat );';

/** The heat ship `cap` shows at `time`: its anger, beating slowly, faster the hotter. */
export const heatOf = (cap, time) => { const h = cap.anger ?? 0; return h * (0.92 + 0.08 * Math.sin(time * (3 + 5 * h) + cap.id)); };

const COLD = 0.05;                 // no light over a gun cooler than this…
const SMALL = 50, GROWS = 90;      // …which is this wide (units) as it warms, and so much wider at its hottest

/** The lights over the muzzles of ship `cap`, whose great guns `guns` (batteries.js createBatteries) poses: `mesh`, a child of its hull's, and `step(heat)`, each frame. */
export function createGunHeat(guns) {
  const n = guns.guns.length, at = new THREE.InstancedBufferAttribute(new Float32Array(3 * n), 3).setUsage(THREE.DynamicDrawUsage);
  const plane = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('uv', plane.attributes.uv);
  geometry.setAttribute('aAt', at);
  geometry.instanceCount = n;
  const uniforms = { uSize: { value: 0 }, uLight: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute vec3 aAt; uniform float uSize; varying vec2 vAt;
void main() { vAt = uv * 2.0 - 1.0; vec4 p = modelViewMatrix * vec4( aAt, 1.0 ); p.xy += position.xy * uSize; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform float uLight; varying vec2 vAt;
void main() { float k = max( 0.0, 1.0 - length( vAt ) ); if ( k <= 0.0 ) discard; gl_FragColor = vec4( vec3( 1.0, 0.144, 0.013 ) * uLight * ( 0.55 * k * k * k + 0.45 * pow( k, 8.0 ) ), 1.0 ); }`,
  });
  const mesh = new THREE.Mesh(geometry, material), p = new THREE.Vector3();
  mesh.name = 'gun heat';
  mesh.frustumCulled = false; // its places are the guns', which its own geometry does not know
  mesh.visible = false;
  return {
    mesh,
    step(heat) {
      mesh.visible = heat > COLD;
      if (!mesh.visible) return;
      for (let i = 0; i < n; i++) guns.muzzle(i, p).toArray(at.array, 3 * i);
      at.needsUpdate = true;
      uniforms.uSize.value = SMALL + GROWS * heat;
      uniforms.uLight.value = 1.1 * heat ** 1.5;
    },
  };
}
