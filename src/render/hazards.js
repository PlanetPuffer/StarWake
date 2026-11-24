// A surface's hazard on screen, read from the sim's state each frame: a desert's sandstorms as walls of dust (and the
// fog closing in while the camera is inside one), lava's vents as cracks that glow through their tell and then a
// column of fire, and ice's wind as snow streaks blowing past the camera while it rises and gusts.
import * as THREE from 'three';
import { GEYSER, GEYSER_TELL, STORM_TOP, gustStrength, inStorm } from '../sim/hazards.js';

export const STORM_FOG = [20, 160]; // the fog's near and far inside a storm…
const FOG_RATE = 2;                 // …closing in and clearing at this rate (a second's share per second)
const SAND = new THREE.Color(0xc8a070);
const FIRE = new THREE.Color(0xff7a2a);
const CRACK = new THREE.Color(0x401008);
const STREAKS = 280;                // snow streaks round the camera in a gust…
const STREAK_BOX = 100;             // …within this of it each way…
const STREAK_LENGTH = 16;
const STREAK_SPEED = 160;           // …blowing this fast

/** How far the fog has closed in, 0 to 1, after `dt` toward `inside` (true while the camera is in a storm). */
export const closeFog = (k, inside, dt) => Math.min(1, Math.max(0, k + (inside ? 1 : -1) * FOG_RATE * dt));

const dustShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      float swirl = 0.5 + 0.5 * sin(vUv.x * 62.83 + vUv.y * 9.0 - uTime * 0.8) * sin(vUv.x * 25.13 - uTime * 0.5 + vUv.y * 4.0);
      float a = (1.0 - smoothstep(0.0, 1.0, vUv.y)) * (0.55 + 0.35 * swirl);
      gl_FragColor = vec4(uColor, a);
    }
  `,
};

/** The hazard of `sim` (a surface's; none is drawn for null) in `root`, its storms' fog on `scene`'s fog. */
export function createHazards(sim, root, scene) {
  const h = sim.hazards, terrain = sim.terrain;
  const disposables = [];
  const keep = (o) => (disposables.push(o), o);

  // Storms: an open, scrolling wall of dust, thick at its foot.
  const wall = keep(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0));
  const storms = h.storms.map((s) => {
    const material = keep(new THREE.ShaderMaterial({
      ...dustShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
      uniforms: { uColor: { value: SAND }, uTime: { value: 0 } },
    }));
    const mesh = new THREE.Mesh(wall, material);
    root.add(mesh);
    return { s, mesh };
  });
  const fog = scene.fog, clear = fog ? [fog.near, fog.far] : null;
  let closed = 0;

  // Vents: a crack that glows through the tell, and a column of fire over the burn.
  const crackGeo = keep(new THREE.CircleGeometry(GEYSER.radius * 0.8, 20).rotateX(-Math.PI / 2));
  const fireGeo = keep(new THREE.CylinderGeometry(GEYSER.radius * 0.6, GEYSER.radius, GEYSER.height, 16, 1, true).translate(0, GEYSER.height / 2, 0));
  const vents = h.vents.map((v) => {
    const crack = new THREE.Mesh(crackGeo, keep(new THREE.MeshBasicMaterial({ color: CRACK.clone(), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 })));
    crack.position.set(v.x, v.y + 0.3, v.z);
    const fire = new THREE.Mesh(fireGeo, keep(new THREE.MeshBasicMaterial({
      color: FIRE.clone().multiplyScalar(2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
    })));
    fire.position.set(v.x, v.y, v.z);
    fire.visible = false;
    root.add(crack, fire);
    return { v, crack, fire };
  });

  // Wind: streaks round the camera.
  const streakPos = new Float32Array(STREAKS * 6), seeds = new Float32Array(STREAKS * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  const streakGeo = keep(new THREE.BufferGeometry());
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streakMat = keep(new THREE.LineBasicMaterial({ color: new THREE.Color(1.8, 1.9, 2.1), transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  streaks.frustumCulled = false;
  root.add(streaks);
  let blown = 0;

  return {
    update(dt, time, camera) {
      for (const { s, mesh } of storms) {
        mesh.position.set(s.x, terrain.surfaceAt(s.x, s.z) - 30, s.z);
        mesh.scale.set(s.radius, STORM_TOP + 30, s.radius);
        mesh.material.uniforms.uTime.value = time;
      }
      if (fog && storms.length) {
        const c = camera.position;
        closed = closeFog(closed, inStorm(h, terrain, c.x, c.y, c.z), dt);
        fog.near = THREE.MathUtils.lerp(clear[0], STORM_FOG[0], closed);
        fog.far = THREE.MathUtils.lerp(clear[1], STORM_FOG[1], closed);
      }
      for (const { v, crack, fire } of vents) {
        const glow = v.phase === 'tell' ? 1 - v.timer / GEYSER_TELL : v.phase === 'burn' ? 1 : 0;
        crack.material.color.copy(CRACK).lerp(FIRE, glow).multiplyScalar(1 + 2 * glow);
        fire.visible = v.phase === 'burn';
        if (fire.visible) {
          fire.material.opacity = 0.55 + 0.25 * Math.sin(time * 31 + v.x);
          fire.scale.set(1 + 0.12 * Math.sin(time * 23 + v.z), 1, 1 + 0.12 * Math.cos(time * 19 + v.x));
        }
      }
      const strength = gustStrength(h);
      streaks.visible = strength > 0; // nothing drawn while the air is still
      if (streaks.visible) {
        const g = h.gust;
        streakMat.opacity = 0.9 * strength;
        blown += dt * STREAK_SPEED * Math.max(0.3, strength);
        const [dx, dz] = g.dir, c = camera.position;
        for (let i = 0; i < STREAKS; i++) {
          const wrap = (u) => ((u % 1) + 1) % 1;
          const along = (wrap(seeds[i * 3] + blown / (2 * STREAK_BOX)) - 0.5) * 2 * STREAK_BOX;
          const side = (seeds[i * 3 + 1] - 0.5) * 2 * STREAK_BOX, up = (seeds[i * 3 + 2] - 0.5) * STREAK_BOX;
          const x = c.x + dx * along - dz * side, z = c.z + dz * along + dx * side, y = c.y + up;
          const k = i * 6;
          streakPos[k] = x; streakPos[k + 1] = y; streakPos[k + 2] = z;
          streakPos[k + 3] = x + dx * STREAK_LENGTH; streakPos[k + 4] = y; streakPos[k + 5] = z + dz * STREAK_LENGTH;
        }
        streakGeo.attributes.position.needsUpdate = true;
      }
    },
    dispose() {
      for (const { mesh } of storms) root.remove(mesh);
      for (const { crack, fire } of vents) root.remove(crack, fire);
      root.remove(streaks);
      for (const d of disposables) d.dispose();
    },
  };
}
