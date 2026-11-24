// A surface's hazard on screen, read from the sim's state each frame: a desert's sandstorms as walls of dust (and the
// fog closing in while the camera is inside one), lava's vents as cracks that glow through their tell and then a
// column of fire, ice's wind as snow streaks blowing past the camera while it rises and gusts, the ocean's
// waterspouts as twisting funnels over a ring of spray, and a rocky world's rockfall as a dust puff and pebbles at
// a cliff's top, then tumbling boulders.
import * as THREE from 'three';
import { BOULDER, GEYSER, GEYSER_TELL, ROCK_TELL, SPOUT, SPOUT_PROFILE, STORM_TOP, gustStrength, inStorm } from '../sim/hazards.js';

export const STORM_FOG = [20, 160]; // the fog's near and far inside a storm…
const FOG_RATE = 2;                 // …closing in and clearing at this rate (a second's share per second)
const SAND = new THREE.Color(0xc8a070);
const FIRE = new THREE.Color(0xff7a2a);
const CRACK = new THREE.Color(0x401008);
const STREAKS = 280;                // snow streaks round the camera in a gust…
const STREAK_BOX = 100;             // …within this of it each way…
const STREAK_LENGTH = 16;
const STREAK_SPEED = 160;           // …blowing this fast
const SPRAY = new THREE.Color(0xdcecf6);
const FUNNEL = new THREE.Color(0x8fa8ba); // greyer than the spray, so the funnel reads as water, not light
const DUST = new THREE.Color(0x9a8f80);
const MAX_BOULDERS = 12;            // drawn at once
const PUFF = 24;                    // a rockfall's tell: this many motes of dust…
const PEBBLES = 24;                 // …and pebbles
const PEBBLE_G = 60;
const BOULDER_FADE = 0.4;           // a boulder shrinks away over its last this many seconds

/** A boulder's drawn radius with `life` seconds left: whole, then shrinking away over BOULDER_FADE. */
export const boulderScale = (life) => BOULDER.radius * Math.min(1, Math.max(0, life / BOULDER_FADE));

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

// A waterspout's funnel: the sim's profile (SPOUT_PROFILE: wide at the sea, pinched at its waist, flaring at the top),
// swaying a little (well inside a ship's pad) and striped as it turns.
const P = SPOUT_PROFILE, f = (v) => v.toFixed(4);
const spoutShader = {
  vertexShader: /* glsl */ `
    #include <fog_pars_vertex>
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      float y = position.y;
      float r = ${f(P.waist)} + ${f(P.foot)} * (1.0 - smoothstep(0.0, ${f(P.footTo)}, y)) + ${f(P.flare)} * smoothstep(${f(P.flareFrom)}, 1.0, y);
      vec3 p = vec3(position.x * r + 0.06 * y * sin(y * 5.0 + uTime * 1.3), y, position.z * r + 0.06 * y * cos(y * 4.0 + uTime));
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }
  `,
  fragmentShader: /* glsl */ `
    #include <fog_pars_fragment>
    uniform vec3 uColor;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      float stripe = 0.5 + 0.5 * sin(vUv.x * 25.13 + vUv.y * 30.0 - uTime * 7.0);
      float a = (0.3 + 0.35 * stripe) * (1.0 - smoothstep(0.8, 1.0, vUv.y));
      gl_FragColor = vec4(uColor, a);
      #include <fog_fragment>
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

  // Waterspouts: a funnel and a ring of spray at its foot, on the sea.
  const funnelGeo = keep(new THREE.CylinderGeometry(1, 1, 1, 32, 24, true).translate(0, 0.5, 0));
  const sprayGeo = keep(new THREE.RingGeometry(0.6, 2, 32).rotateX(-Math.PI / 2));
  const sprayMat = keep(new THREE.MeshBasicMaterial({ color: SPRAY, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
  const spouts = h.spouts.map((p) => {
    const material = keep(new THREE.ShaderMaterial({
      ...spoutShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uColor: { value: FUNNEL }, uTime: { value: 0 } },
    }));
    const funnel = new THREE.Mesh(funnelGeo, material), spray = new THREE.Mesh(sprayGeo, sprayMat);
    funnel.scale.set(SPOUT.radius, SPOUT.height, SPOUT.radius);
    funnel.frustumCulled = false; // the shader sways it past its box
    root.add(funnel, spray);
    return { p, funnel, spray };
  });

  // Rockfall: the tell's dust and pebbles at the cliff's top, and the boulders.
  const moteSeeds = new Float32Array((PUFF + PEBBLES) * 3);
  for (let i = 0; i < moteSeeds.length; i++) moteSeeds[i] = Math.abs(Math.sin(i * 78.233 + 1.7) * 43758.5453) % 1;
  const motePos = new Float32Array((PUFF + PEBBLES) * 3);
  const moteGeo = keep(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = keep(new THREE.PointsMaterial({ color: DUST, size: 4, transparent: true, opacity: 0.8, depthWrite: false }));
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  motes.visible = false;
  const boulders = new THREE.InstancedMesh(keep(new THREE.IcosahedronGeometry(1, 0)), keep(new THREE.MeshStandardMaterial({ color: 0x6a645c, roughness: 1, flatShading: true })), MAX_BOULDERS);
  boulders.count = 0;
  boulders.frustumCulled = false;
  root.add(motes, boulders);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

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
      for (const { p, funnel, spray } of spouts) {
        funnel.position.set(p.x, p.y, p.z);
        funnel.material.uniforms.uTime.value = time;
        spray.position.set(p.x, p.y + 0.4, p.z);
        spray.scale.setScalar(SPOUT.radius * (1 + 0.08 * Math.sin(time * 5 + p.x)));
      }
      const rock = h.rock;
      motes.visible = rock?.phase === 'tell';
      if (motes.visible) {
        const t = ROCK_TELL - rock.timer, { x, y, z } = rock.pos;
        for (let i = 0; i < PUFF + PEBBLES; i++) {
          const a = moteSeeds[i * 3] * Math.PI * 2, u = moteSeeds[i * 3 + 1], w = moteSeeds[i * 3 + 2], k = i * 3;
          if (i < PUFF) { // dust billowing out and up
            const out = 4 + 14 * t * (0.5 + u);
            motePos[k] = x + Math.cos(a) * out; motePos[k + 1] = y + 6 * t * (0.5 + w); motePos[k + 2] = z + Math.sin(a) * out;
          } else { // pebbles tumbling down the face, each starting at its own moment
            const tp = (t + w * ROCK_TELL) % ROCK_TELL, run = 6 + 10 * u;
            motePos[k] = x + (rock.dir[0] * run + Math.cos(a) * 3) * tp; motePos[k + 1] = y - 0.5 * PEBBLE_G * tp * tp;
            motePos[k + 2] = z + (rock.dir[1] * run + Math.sin(a) * 3) * tp;
          }
        }
        moteGeo.attributes.position.needsUpdate = true;
        moteMat.opacity = 0.8 * (1 - 0.5 * t / ROCK_TELL);
      }
      boulders.count = Math.min(h.boulders.length, MAX_BOULDERS);
      for (let i = 0; i < boulders.count; i++) {
        const b = h.boulders[i];
        _q.setFromEuler(_e.set(time * 2.1 + i, time * 1.3 + i * 2, 0));
        boulders.setMatrixAt(i, _m.compose(_p.set(b.pos.x, b.pos.y, b.pos.z), _q, _s.setScalar(boulderScale(b.life))));
      }
      if (boulders.count) boulders.instanceMatrix.needsUpdate = true;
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
      for (const { funnel, spray } of spouts) root.remove(funnel, spray);
      root.remove(motes, boulders);
      boulders.dispose();
      root.remove(streaks);
      for (const d of disposables) d.dispose();
    },
  };
}
