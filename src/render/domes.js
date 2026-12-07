// A city's shield domes: translucent shells, brightest at their rims, standing over their districts while their
// generators do. The player's fire stopping at one sends a ripple out across it from where it hit; a dome whose
// generator dies flares and shrinks away.
import * as THREE from 'three';

const COLOR = new THREE.Color(0x5fd0ff);
export const MAX_RIPPLES = 8;   // live ripples per dome; a new one takes the oldest's place
export const RIPPLE_LIFE = 0.9; // seconds a ripple runs…
const RIPPLE_SPEED = 70;        // …spreading this fast…
const RIPPLE_WIDTH = 6;         // …this wide
export const COLLAPSE = 1.5;    // seconds a falling dome takes to go

/** A falling dome at `t` seconds since its generator died: its brightness and its scale; null once it is gone. */
export function collapse(t) {
  if (t >= COLLAPSE) return null;
  const k = t / COLLAPSE;
  return { glow: 1 + 3 * Math.exp(-k * 6), scale: 1 - k * k };
}

/** Add a ripple at `pos` to `ripples` (`[{ pos, age }]`), replacing the oldest at MAX_RIPPLES. */
export function addRipple(ripples, pos) {
  if (ripples.length < MAX_RIPPLES) ripples.push({ pos: pos.clone(), age: 0 });
  else {
    const oldest = ripples.reduce((a, b) => (b.age > a.age ? b : a));
    oldest.pos.copy(pos);
    oldest.age = 0;
  }
}

const vertexShader = /* glsl */ `
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uGlow;
  uniform float uTime;
  uniform vec4 uRipples[${MAX_RIPPLES}]; // xyz: where it hit; w: its age (over ${RIPPLE_LIFE.toFixed(2)} is none)
  varying vec3 vWorld;
  varying vec3 vNormal;
  void main() {
    vec3 view = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - clamp(abs(dot(normalize(vNormal), view)), 0.0, 1.0), 3.0); // clamped: see tests/shadernan.test.js
    float bands = 0.5 + 0.5 * sin(vWorld.y * 0.35 - uTime * 1.6); // a slow shimmer climbing the shell
    float a = 0.04 + 0.5 * rim + 0.03 * bands;
    for (int i = 0; i < ${MAX_RIPPLES}; i++) {
      vec4 r = uRipples[i];
      if (r.w >= ${RIPPLE_LIFE.toFixed(2)}) continue;
      float ring = (distance(vWorld, r.xyz) - r.w * ${RIPPLE_SPEED.toFixed(1)}) / ${RIPPLE_WIDTH.toFixed(1)};
      a += 0.9 * exp(-ring * ring) * (1.0 - r.w / ${RIPPLE_LIFE.toFixed(2)});
    }
    gl_FragColor = vec4(uColor * a * uGlow, 1.0);
  }
`;

/**
 * The domes of `sim` drawn in `root`. `hit(ev)` for a `domeHit`, `down(ev)` for a `domeDown`, `update(dt, time)` each
 * frame, `dispose()` to free them.
 */
export function createDomes(sim, root) {
  const geometry = new THREE.SphereGeometry(1, 64, 32); // whole, as the sim's dome is: the ground hides what is under it
  const shells = sim.domes.map((dome) => {
    const material = new THREE.ShaderMaterial({
      vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide, toneMapped: false,
      uniforms: {
        uColor: { value: COLOR }, uGlow: { value: 1 }, uTime: { value: 0 },
        uRipples: { value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4(0, 0, 0, RIPPLE_LIFE)) },
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(dome.center);
    mesh.scale.setScalar(dome.radius);
    mesh.renderOrder = 2; // over the ground's own transparents
    mesh.visible = dome.up; // a view built after it fell
    root.add(mesh);
    return { dome, mesh, ripples: [], fall: null };
  });
  const shellAt = (center) => shells.find((s) => s.dome.center.distanceTo(center) < 1e-6);

  return {
    hit(ev) {
      const s = shellAt(ev.center);
      if (s && s.fall === null) addRipple(s.ripples, ev.pos);
    },
    down(ev) {
      const s = shellAt(ev.center);
      if (s && s.fall === null) s.fall = 0;
    },
    update(dt, time) {
      for (const s of shells) {
        if (!s.mesh.visible) continue;
        const u = s.mesh.material.uniforms;
        u.uTime.value = time;
        for (const r of s.ripples) r.age += dt;
        u.uRipples.value.forEach((v, i) => {
          const r = s.ripples[i];
          if (r) v.set(r.pos.x, r.pos.y, r.pos.z, r.age);
          else v.w = RIPPLE_LIFE;
        });
        if (s.fall === null) continue;
        s.fall += dt;
        const c = collapse(s.fall);
        if (!c) {
          s.mesh.visible = false;
          continue;
        }
        u.uGlow.value = c.glow;
        s.mesh.scale.setScalar(s.dome.radius * c.scale);
      }
    },
    dispose() {
      for (const s of shells) {
        root.remove(s.mesh);
        s.mesh.material.dispose();
      }
      geometry.dispose();
    },
  };
}
