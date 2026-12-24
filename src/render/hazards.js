// A surface's hazard on screen, read from the sim's state each frame: a desert's walls of dust and tornadoes (see
// storm.js), lava's vents as cracks that glow through their tell and then a column of fire, ice's wind as snow streaks
// blowing past the camera while it rises and gusts, the ocean's waterspouts as twisting funnels over a ring of spray,
// and a rocky world's rockfall as a dust puff and pebbles at a cliff's top, then tumbling boulders.
import * as THREE from 'three';
import { GEYSER, GEYSER_TELL, ROCK_TELL, SPOUT, boulderRadius, gustStrength } from '../sim/hazards.js';
import { radialFog } from './fog.js';
import { standingOrder } from './skyclouds.js';
import { createStorms, funnelRadiusGLSL } from './storm.js';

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

// A waterspout's funnel: the sim's profile (SPOUT: wide at the sea, pinched at its waist, flaring at the top),
// swaying a little (well inside a ship's pad) and striped as it turns.
const spoutShader = {
  vertexShader: /* glsl */ `
    #include <fog_pars_vertex>
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      float y = position.y;
      float r = ${funnelRadiusGLSL(SPOUT, 'y')};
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

/** The hazard of `sim` (a surface's; none is drawn for null) in `root`, its walls of dust closing `scene`'s fog. */
export function createHazards(sim, root, scene) {
  const h = sim.hazards;
  const disposables = [];
  const keep = (o) => (disposables.push(o), o);

  const storms = h.kind === 'storm' ? createStorms(sim, root, scene) : null;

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
  const spouts = h.spouts.filter((p) => p.funnel === SPOUT).map((p) => {
    const material = keep(radialFog(new THREE.ShaderMaterial({ // the surface's fog, by distance, as the sea under it wears
      ...spoutShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uColor: { value: FUNNEL }, uTime: { value: 0 } },
    })));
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
    /** How deep in a wall of dust the camera was at the last update, 0 to 1. */
    dust: 0,
    update(dt, time, camera, quality) {
      if (storms) this.dust = storms.update(time, camera, quality);
      const order = standingOrder(sim.terrain, camera.position.y);
      for (const { v, crack, fire } of vents) {
        const glow = v.phase === 'tell' ? 1 - v.timer / GEYSER_TELL : v.phase === 'burn' ? 1 : 0;
        crack.material.color.copy(CRACK).lerp(FIRE, glow).multiplyScalar(1 + 2 * glow);
        fire.visible = v.phase === 'burn';
        fire.renderOrder = order;
        if (fire.visible) {
          fire.material.opacity = 0.55 + 0.25 * Math.sin(time * 31 + v.x);
          fire.scale.set(1 + 0.12 * Math.sin(time * 23 + v.z), 1, 1 + 0.12 * Math.cos(time * 19 + v.x));
        }
      }
      for (const { p, funnel, spray } of spouts) {
        funnel.position.set(p.x, p.y, p.z);
        funnel.renderOrder = spray.renderOrder = order;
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
        boulders.setMatrixAt(i, _m.compose(_p.set(b.pos.x, b.pos.y, b.pos.z), _q, _s.setScalar(boulderRadius(b.life))));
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
      storms?.dispose();
      for (const { crack, fire } of vents) root.remove(crack, fire);
      for (const { funnel, spray } of spouts) root.remove(funnel, spray);
      root.remove(motes, boulders);
      boulders.dispose();
      root.remove(streaks);
      for (const d of disposables) d.dispose();
    },
  };
}
