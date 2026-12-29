// The satellite over Cairn in the picture (docs/superpowers/specs/2026-12-28-satellite-design.md §6; its shapes gen/shipkit/satellites.js). In space it stands to a side of the
// fight, all of it drawn, its dish going round and, where it has a part in that, its guns, jaws, shield and great gun as sim/satellite.js has them. From the ground it is a light with a shape, 34 degrees up to the north: a place of its own in the picture, as the sky's giant has
// one, so it goes with your eye and you never come nearer to it; two draws, its hull small and pale through the air (farair.js) and the glow of its heart. Broken it is dark.
import * as THREE from 'three';
import { SAT_UNIT } from '../../gen/satplan.js';
import { HEART, SAT_PAINTS, satState, satelliteShape } from '../../gen/shipkit/satellites.js';
import { SAT_STANDS } from '../../sim/basespace.js';
import { assembleKitShip, paintsOf } from '../kitship.js';
import { throughAir } from './farair.js';
import { LAMPS } from './skin.js';

/** Where it is in Cairn's sky: `round` from south by east and `high` over level (radians), drawn `far` off at `times` its size, its front turned `yaw`. */
export const IN_SKY = Object.freeze({ round: 2.42, high: 0.593, far: 2250, times: 0.6, yaw: 0.6 });
const GIVES = 0.3, LIT = [1.5, 2.6];                                                    // the share of its paint it gives off, and how bright its windows are by day and by night
const GLOW = Object.freeze({ color: 0xfff0d0, sky: [32, 37, 64, 64], bright: [0.6, 0.5] });  // its heart's light: how wide it is in the sky, by level, and how bright, by day and by night
const DISH = 0.16;                                                                       // rad/s its dish goes round

/** The light of its heart: a soft square that faces the eye, `uWide` out to each side, with four short rays; drawn a tenth of the way nearer, so that its own hull never cuts it and what stands before it does. */
function heartGlow() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(GLOW.color) }, uWide: { value: 1 }, uK: { value: 1 } },
    vertexShader: 'uniform float uWide; varying vec2 vAt; void main() { vAt = position.xy; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uWide; at.xyz *= 0.9; gl_Position = projectionMatrix * at; }',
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

const JAWS = Object.freeze([0, 1, 2, 3].map((i) => `jaw${i}`)); // the state of a berth's jaws, by berth
const SHOWS = 0.7, FALL = 6, PIECES = 5; // s its shield shows after a hit; s its pieces burn on their way down, and how many
const BEAM = Object.freeze({ lasts: 0.7, wide: 5, color: 0xfff2d8 }), CHARGE = Object.freeze({ color: 0xffd9a0, wide: 26 }), SPARK = 0.35; // the great gun's shot; the light that gathers in its mouth; s between two sparks over a ship in a berth
/** What it breaks with: a blast `at` s after, so large, so far from its middle (shares of its own reach). */
const BLASTS = Object.freeze([[0, 15, [0, 0, 0]], [0.35, 9, [0.4, 0.05, 0.3]], [0.8, 11, [-0.35, 0.1, -0.25]], [1.4, 8, [0.1, 0.4, -0.1]], [2.3, 12, [0.05, -0.3, 0.1]]]);
const glows = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });

/** Its shield as it takes a shot: a ball of light, brightest at its edge. */
function shieldBall(radius) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } },
    vertexShader: 'varying float vEdge; void main() { vec4 at = modelViewMatrix * vec4(position, 1.0); vEdge = 1.0 - clamp(abs(dot(normalize(normalMatrix * normal), normalize(-at.xyz))), 0.0, 1.0); gl_Position = projectionMatrix * at; }',
    fragmentShader: 'uniform float uK; varying float vEdge; void main() { gl_FragColor = vec4(vec3(0.45, 0.72, 1.0) * uK * (0.06 + 0.9 * vEdge * vEdge * vEdge), 1.0); }',
  }));
  m.visible = false;
  return m;
}

/**
 * The satellite `sat` over the fight in space, under `root`: `sync(time)` each frame. In steps. `fight`: its part in the fight (sim/satellite.js), or null of one that has none: then its guns turn, its jaws shut, its shield shows, its great gun fires
 * and it breaks as that says, through `handle(ev)` and `effects`. What it is broken is made here with it, never in the fight.
 */
export function* createSatelliteOver(sat, root, fight = null, effects = null) {
  const { place, up, faces } = SAT_STANDS, whole = yield* assembled(sat, true), wreck = fight ? yield* assembled({ ...sat, broken: true }, true) : null, at = new THREE.Group(), all = [whole, wreck].filter(Boolean);
  at.name = 'satellite';
  at.position.copy(place);
  at.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(place, new THREE.Vector3().copy(place).add(faces), up));
  const lit = (made, broken) => { made.u.uLamp.value = 1.3; made.u.uFill.value = broken ? 0.08 : 0.2; };
  lit(whole, sat.broken);
  at.add(whole.object);
  const { state } = whole;
  const live = fight ? inFight() : null;
  root.add(at);

  /** What shows only in a fight, its own hidden till it is wanted. */
  function inFight() {
    lit(wreck, true);
    wreck.object.visible = false;
    const reach = fight.body.hull.reach, shield = shieldBall(reach * 1.04), beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), glows(BEAM.color));
    const charge = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), glows(CHARGE.color, 0.5)), falls = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 6, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), glows(0xffa050, 0.8), PIECES);
    at.add(wreck.object, shield);
    root.add(beam, charge, falls);
    for (const m of [beam, charge, falls]) { m.visible = false; m.frustumCulled = false; }
    return { reach, shield, beam, charge, falls, hit: Infinity, shot: Infinity, broke: Infinity, blast: 0, spark: 0, was: null };
  }
  const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1), DOWN = up.clone().negate();

  function syncFight(dt) {
    const L = live, { great, guns, berths, whole: stands } = fight;
    for (let i = 0; i < guns.length; i++) { const g = guns[i], to = state.guns[i]; to.yaw = g.yaw; to.pitch = g.pitch; to.kick = g.kick; }
    for (let i = 0; i < berths.length; i++) state[JAWS[i]] = berths[i].jaw;
    if (great) { state.greatTurn = great.turn; state.greatAim = great.aim; state.greatKick = great.kick; }
    L.hit += dt; L.shot += dt;
    L.shield.visible = stands && L.hit < SHOWS;
    if (L.shield.visible) L.shield.material.uniforms.uK.value = 1.1 * (1 - L.hit / SHOWS);
    L.beam.visible = L.shot < BEAM.lasts;
    if (L.beam.visible) { const k = 1 - L.shot / BEAM.lasts; L.beam.scale.x = L.beam.scale.y = BEAM.wide * (0.25 + 0.75 * k); L.beam.material.opacity = k; }
    L.charge.visible = stands && great !== null && great.light > 0;
    if (L.charge.visible) {
      _v.set(-Math.sin(great.turn) * Math.cos(great.aim), -Math.sin(great.aim), -Math.cos(great.turn) * Math.cos(great.aim)).applyQuaternion(at.quaternion);
      L.charge.position.copy(great.at).addScaledVector(_v, great.long);
      L.charge.scale.setScalar(CHARGE.wide * (0.15 + 0.35 * great.light));
    }
    if (stands && (L.spark -= dt) <= 0) {
      L.spark = SPARK;
      for (const b of berths) if (b.held) effects.sparks(_v.copy(b.pos).addScaledVector(up, 5), false);
    }
    if (L.broke === Infinity) return;
    L.broke += dt;
    while (L.blast < BLASTS.length && L.broke >= BLASTS[L.blast][0]) {
      const [, size, [x, y, z]] = BLASTS[L.blast++];
      effects.explosion(_v.set(x, y, z).multiplyScalar(L.reach).applyQuaternion(at.quaternion).add(place), size);
    }
    L.falls.visible = L.broke < FALL;
    if (!L.falls.visible) return;
    const t = L.broke / FALL;
    for (let i = 0; i < PIECES; i++) { // each goes out from it, then down, its tail behind it
      const a = i * 2.51, out = L.reach * (0.4 + 0.9 * t);
      _w.set(Math.cos(a) * out, 0, Math.sin(a) * out).applyQuaternion(at.quaternion).add(place).addScaledVector(DOWN, 380 * t * t * (0.8 + 0.1 * i));
      _q.setFromUnitVectors(AHEAD, up);
      L.falls.setMatrixAt(i, _m.compose(_w, _q, _s.set(3.4, 3.4, 20 + 120 * t).multiplyScalar(1 - t * t)));
    }
    L.falls.instanceMatrix.needsUpdate = true;
  }

  return {
    object: at, state,
    handle(ev) {
      if (!live || ev.type !== 'yourSat') return;
      if (ev.what === 'struck' && ev.shield) live.hit = 0;
      else if (ev.what === 'struck') effects.explosion(ev.pos, 9);
      else if (ev.what === 'shield') live.hit = SHOWS * 0.4;
      else if (ev.what === 'fires') {
        live.shot = 0;
        live.beam.position.copy(ev.from);
        live.beam.quaternion.setFromUnitVectors(AHEAD, _v.copy(ev.pos).sub(ev.from).normalize());
        live.beam.scale.z = ev.pos.distanceTo(ev.from);
        effects.explosion(ev.pos, 10);
      } else if (ev.what === 'broken') {
        live.broke = 0;
        whole.object.visible = false;
        wreck.object.visible = true;
        wreck.state.dish = state.dish;
        wreck.moves.set(wreck.state);
      }
    },
    sync(time) {
      const dt = live ? Math.max(0, time - (live.was ?? time)) : 0;
      if (live) { live.was = time; syncFight(dt); }
      if (!whole.object.visible) return;
      if (!sat.broken) state.dish = (time * DISH) % (2 * Math.PI);
      whole.moves.set(state);
    },
    dispose() {
      for (const made of all) made.dispose();
      if (live) for (const m of [live.shield, live.beam, live.charge, live.falls]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); }
      at.removeFromParent();
    },
  };
}

/** The satellite in Cairn's sky, or none: `showing(sat)` draws `sat` there in steps (null: none), `update(eye)` each frame, in the light of the hour. */
export function createSkySatellite() {
  const group = new THREE.Group(), glow = heartGlow(), way = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - IN_SKY.high, IN_SKY.round);
  let made = null, air = null, shown = '', lamps = -1;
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
      const { object, hull } = made;
      air = throughAir(hull.material);
      hull.renderOrder = -0.5; // (over the clouds, which lie nearer)
      object.scale.multiplyScalar(IN_SKY.times);
      object.rotation.y = IN_SKY.yaw;
      group.add(object);
      glow.visible = !sat.broken;
      glow.position.y = HEART * object.scale.x;
      glow.material.uniforms.uWide.value = GLOW.sky[sat.level - 1];
    },
    update(eye) {
      if (!made) return;
      group.position.copy(eye).addScaledVector(way, IN_SKY.far);
      const n = LAMPS.value;
      if (Math.abs(n - lamps) < 0.01) return;
      lamps = n;
      const mix = ([day, night]) => day + (night - day) * n, { u } = made, out = glow.visible ? 1 : 0.4; // (a wreck gives off little)
      air.hour(n);
      u.uFill.value = GIVES * out;
      u.uLamp.value = mix(LIT);
      glow.material.uniforms.uK.value = mix(GLOW.bright);
    },
  };
}
