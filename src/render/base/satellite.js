// The satellite over Cairn in the picture (docs/superpowers/specs/2026-12-28-satellite-design.md §6; its shapes gen/shipkit/satellites.js). In space it stands to a side of the
// fight, all of it drawn, its dish going round. From the ground it is a light with a shape, 34 degrees up to the north: a place of its own in the picture, as the sky's giant has
// one, so it goes with your eye and you never come nearer to it; two draws, its hull taken toward the sky's colour and the glow of its heart. Broken it is dark.
import * as THREE from 'three';
import { HEART, SAT_PAINTS, SAT_UNIT, satState, satelliteShape } from '../../gen/shipkit/satellites.js';
import { SAT_STANDS } from '../../sim/basespace.js';
import { assembleKitShip, paintsOf } from '../kitship.js';
import { LAMPS } from './skin.js';

/** Where it is in Cairn's sky: `round` from south by east and `high` over level (radians), drawn `far` off at `times` its size, its front turned `yaw`. */
export const IN_SKY = Object.freeze({ round: 2.42, high: 0.593, far: 2250, times: 1.05, yaw: 0.6 });
const AIR = [new THREE.Color(0xb4c6d4), new THREE.Color(0x2a3850)], HAZE = [0.26, 0.16]; // the air it is seen through by day and by night, and how much of its paint that takes
const GIVES = [0.3, 0.42], LIT = [1.5, 2.6];                                            // …the share of its paint it gives off, and how bright its windows are
const GLOW = Object.freeze({ color: 0xfff0d0, sky: [112, 104], bright: [1, 0.8], space: 5.2 });  // its heart's light: how wide it is in the sky and how bright, by day and by night; and in space, in its own units
const DISH = 0.16;                                                                       // rad/s its dish goes round

/** The light of its heart: a soft square that faces the eye, `uWide` out to each side, with four short rays. */
function heartGlow() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(GLOW.color) }, uWide: { value: 1 }, uK: { value: 1 } },
    vertexShader: 'uniform float uWide; varying vec2 vAt; void main() { vAt = position.xy; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uWide; gl_Position = projectionMatrix * at; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uK; varying vec2 vAt; void main() { float d = length(vAt), ray = exp(-abs(vAt.x) * 26.0) * exp(-abs(vAt.y) * 5.0) + exp(-abs(vAt.y) * 26.0) * exp(-abs(vAt.x) * 5.0); gl_FragColor = vec4(uColor * uK * (exp(-d * d * 60.0) * 2.4 + exp(-d * 6.0) * 0.5 + ray * 0.5) * smoothstep(1.0, 0.6, d), 1.0); }',
  }));
  m.frustumCulled = false;
  m.renderOrder = 2;
  return m;
}

/** `sat` ({ level, broken }) put together, in steps: `{ object, hull, moves, u, state, dispose() }`, `object` in the world's units. `fine`: all of it drawn, or the plain one for far off. */
function* assembled(sat, fine) {
  const shape = yield* satelliteShape(sat.level, Boolean(sat.broken), fine), c = (hex) => new THREE.Color(hex);
  const ship = assembleKitShip({ ...shape, flames: null }, { palette: SAT_PAINTS, paints: { ...paintsOf(SAT_PAINTS), glass: c(SAT_PAINTS.glass), lamp: c(SAT_PAINTS.lamp), heat: c(SAT_PAINTS.heat) }, radius: 1, flame: 0 }), state = satState();
  ship.object.scale.setScalar(SAT_UNIT[sat.level - 1]);
  ship.moves.set(state);
  return { ...ship, state, u: ship.hull.material.userData.u, dispose() { ship.hull.geometry.dispose(); ship.hull.material.dispose(); } }; // (its geometry is kept for the next: only what the GPU holds goes)
}

/** The satellite `sat` over the fight in space, under `root`: `sync(time)` each frame. In steps. */
export function* createSatelliteOver(sat, root) {
  const { object, moves, state, u, dispose } = yield* assembled(sat, true), { place, up, faces } = SAT_STANDS, glow = sat.broken ? null : heartGlow();
  object.name = 'satellite';
  object.position.copy(place);
  object.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(place, new THREE.Vector3().copy(place).add(faces), up));
  u.uLamp.value = 1.8;
  if (glow) { glow.position.y = HEART; glow.material.depthTest = true; glow.material.uniforms.uWide.value = GLOW.space * SAT_UNIT[sat.level - 1]; glow.material.uniforms.uK.value = 0.35; object.add(glow); }
  root.add(object);
  return {
    object, state,
    sync(time) {
      if (!sat.broken) state.dish = (time * DISH) % (2 * Math.PI);
      moves.set(state);
    },
    dispose() { dispose(); glow?.geometry.dispose(); glow?.material.dispose(); object.removeFromParent(); },
  };
}

/** The satellite in Cairn's sky, or none: `showing(sat)` draws `sat` there in steps (null: none), `update(eye)` each frame, in the light of the hour. */
export function createSkySatellite() {
  const group = new THREE.Group(), glow = heartGlow(), way = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - IN_SKY.high, IN_SKY.round);
  let made = null, paints = null, shown = '', lamps = -1;
  group.name = 'satellite in the sky';
  group.visible = false;
  group.add(glow);
  return {
    group,
    *showing(sat) {
      const key = sat ? `${sat.level}${Boolean(sat.broken)}` : '';
      if (key === shown) return;
      const next = sat ? yield* assembled(sat, false) : null;
      if (made) { group.remove(made.object); made.dispose(); }
      made = next;
      shown = key;
      lamps = -1;
      group.visible = Boolean(sat);
      if (!sat) return;
      const { object, hull, u } = made;
      hull.material.fog = false;
      hull.renderOrder = -0.5; // (over the clouds, which lie nearer)
      object.scale.multiplyScalar(IN_SKY.times);
      object.rotation.y = IN_SKY.yaw;
      paints = u.uPaint.value.map((p) => p.clone());
      group.add(object);
      glow.visible = !sat.broken;
      glow.position.y = HEART * object.scale.x;
    },
    update(eye) {
      if (!made) return;
      group.position.copy(eye).addScaledVector(way, IN_SKY.far);
      const n = LAMPS.value, mix = ([day, night]) => day + (night - day) * n;
      if (Math.abs(n - lamps) < 0.01) return;
      lamps = n;
      const { u } = made;
      for (let i = 0; i < paints.length; i++) u.uPaint.value[i].copy(paints[i]).lerp(AIR[0], mix(HAZE) * (1 - n)).lerp(AIR[1], mix(HAZE) * n);
      u.uFill.value = mix(GIVES);
      u.uLamp.value = mix(LIT);
      glow.material.uniforms.uWide.value = mix(GLOW.sky);
      glow.material.uniforms.uK.value = mix(GLOW.bright);
    },
  };
}
