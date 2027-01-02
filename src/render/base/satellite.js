// The satellite over Cairn in the picture (docs/superpowers/specs/2026-12-28-satellite-design.md §6; its shapes gen/shipkit/satellites.js). In space it stands to a side of the
// fight, all of it drawn, its dish going round and, where it has a part in that, its guns, jaws, shield and great gun as sim/satellite.js has them. From the ground it is a light with a shape, 34 degrees up to the north: a place of its own in the picture, as the sky's giant has
// one, so it goes with your eye and you never come nearer to it; two draws, its hull small and pale through the air (farair.js) and the glow of its heart. Broken it is dark. In an attack
// it is seen from there too: struck, the light in its great gun and the line that comes down from it, and its fall, behind the hills.
import * as THREE from 'three';
import { SAT_PLANS, SAT_SKY, SAT_UNIT } from '../../gen/satplan.js';
import { HEART, SAT_PAINTS, satState, satelliteShape } from '../../gen/shipkit/satellites.js';
import { SAT_STANDS } from '../../sim/basespace.js';
import { assembleKitShip, paintsOf } from '../kitship.js';
import { throughAir } from './farair.js';
import { LAMPS } from './skin.js';

/** Where it is in Cairn's sky (satplan.js SAT_SKY), drawn at `times` its size, its front turned `yaw`. */
export const IN_SKY = Object.freeze({ ...SAT_SKY, times: 0.6, yaw: 0.6 });
const GIVES = 0.3, LIT = [1.5, 2.6];                                                    // the share of its paint it gives off, and how bright its windows are by day and by night
const GLOW = Object.freeze({ color: 0xfff0d0, sky: [32, 37, 64, 64], bright: [0.6, 0.5] });  // its heart's light: how wide it is in the sky, by level, and how bright, by day and by night
const DISH = 0.16;                                                                       // rad/s its dish goes round

/** The light of its heart: a soft square that faces the eye, `uWide` out to each side, with four short rays; drawn a tenth of the way nearer, so that its own hull never cuts it and what stands before it does. */
function heartGlow(color = GLOW.color, bright = 1) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(color) }, uWide: { value: 1 }, uK: { value: bright } },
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
const SEAR = Object.freeze({ color: 0x86e010, lamps: 0.12, every: 0.16, wide: 15, sky: 0.45 }); // seared by the Crescent's beams: their acid burns on its hull, a spot of it `every` so many s, so `wide`, its lamps down to this; and in the sky its heart's light in that color, so bright
/** What it breaks with: a blast `at` s after, so large, so far from its middle (shares of its own reach). */
const BLASTS = Object.freeze([[0, 15, [0, 0, 0]], [0.35, 9, [0.4, 0.05, 0.3]], [0.8, 11, [-0.35, 0.1, -0.25]], [1.4, 8, [0.1, 0.4, -0.1]], [2.3, 12, [0.05, -0.3, 0.1]]]);
const glows = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });

/** …and what burns before a bright sky, where light laid over it would hardly show. */
const burns = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, fog: false });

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
 * The satellite `sat` in the space over Cairn where it `stands`, in the fight there or as you take off (takeoff.js satOver), under `root`: `sync(time)` each frame. In steps. `fight`: its part in the fight (sim/satellite.js), or null of one that has none: then its guns turn, its jaws shut, its shield shows, its great gun fires
 * and it breaks as that says, through `handle(ev)` and `effects`. What it is broken is made here with it, never in the fight.
 */
export function* createSatelliteOver(sat, root, fight = null, effects = null, stands = SAT_STANDS) {
  const { place, up, faces } = stands, whole = yield* assembled(sat, true), wreck = fight ? yield* assembled({ ...sat, broken: true }, true) : null, at = new THREE.Group(), all = [whole, wreck].filter(Boolean);
  at.name = 'satellite';
  at.position.copy(place);
  at.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(place, new THREE.Vector3().copy(place).add(faces), up));
  const LAMP = 1.3, lit = (made, broken) => { made.u.uLamp.value = LAMP; made.u.uFill.value = broken ? 0.08 : 0.2; };
  lit(whole, sat.broken);
  at.add(whole.object);
  const { state } = whole;
  const live = fight ? inFight() : null;
  let turned = null;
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
    return { reach, shield, beam, charge, falls, hit: Infinity, shot: Infinity, broke: Infinity, blast: 0, spark: 0, sear: 0, seared: 0, was: null };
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
    whole.u.uLamp.value = stands && fight.seared > 0 ? SEAR.lamps : LAMP;
    if (stands && fight.seared > 0 && (L.sear -= dt) <= 0) {
      L.sear = SEAR.every;
      const a = 2.4 * L.seared++, out = L.reach * (0.2 + 0.6 * ((L.seared * 0.618) % 1));
      effects.acidSpark(_v.set(Math.cos(a) * out, 0.12 * L.reach * Math.sin(1.7 * L.seared), Math.sin(a) * out).applyQuaternion(at.quaternion).add(place), SEAR.wide);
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
      if (!sat.broken) state.dish = (state.dish + (fight?.seared > 0 ? 0 : (time - (turned ?? time)) * DISH)) % (2 * Math.PI);
      turned = time;
      whole.moves.set(state);
    },
    dispose() {
      for (const made of all) made.dispose();
      if (live) for (const m of [live.shield, live.beam, live.charge, live.falls]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); }
      at.removeFromParent();
    },
  };
}

/**
 * What the ground sees of it in an attack: `struck` and `breaks`, a flash of light over it for `s` s, so `wide`; the light in its great gun; its shot, a line for `beam` s; and its fall: `pieces` that burn on their way down for `falls` s, from where it was
 * to under the horizon, up to `apart` radians to each side, drawn so `large` with tails up to `tail` long.
 */
const FROM_BELOW = Object.freeze({
  shield: { s: 0.9, wide: 170, color: 0x7ab8ff }, hull: { s: 0.9, wide: 150, color: 0xffa860 }, breaks: { s: 1.8, wide: 900, color: 0xffe0b0 },
  gun: { wide: 90, color: 0xffc27a }, beam: { s: 0.9, wide: 5 }, falls: 6, pieces: 5, apart: 0.34, large: 17, tail: 620, under: 0.1,
});

/** The satellite in Cairn's sky, or none: `showing(sat, fights)` draws `sat` there in steps (null: none; `fights`: in an attack, with its wreck made beside it), `update(eye)` each frame, in the light of the hour. In an attack `fight(sat)` says which it is (sim/satellite.js
 * createSatelliteFar; null: none), `handle(ev, effects)` takes what is told of it and `sync(time)` goes on with that, each frame. */
export function createSkySatellite() {
  const group = new THREE.Group(), glow = heartGlow(), way = new THREE.Vector3().setFromSphericalCoords(1, Math.PI / 2 - IN_SKY.high, IN_SKY.round);
  const flash = heartGlow(0xffffff, 0), light = heartGlow(FROM_BELOW.gun.color, 0), beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), glows(BEAM.color));
  const tails = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 8, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), burns(0xff7a2a, 0.8), FROM_BELOW.pieces), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), burns(0xfff0cc), FROM_BELOW.pieces);
  const live = [flash, light, beam, tails, heads], _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, 1);
  let made = null, wreck = null, airs = [], shown = '', lamps = -1, fights = null, was = null, hit = null, since = Infinity, shot = Infinity, broke = Infinity, seared = false;
  const mark = new THREE.Vector3();
  group.name = 'satellite in the sky';
  group.visible = false;
  group.add(glow, ...live);
  for (const m of live) { m.visible = false; m.frustumCulled = false; m.renderOrder = 2; }

  function dress(ship) {
    const { object, hull } = ship;
    airs.push(throughAir(hull.material));
    hull.renderOrder = -0.5; // (over the clouds, which lie nearer)
    object.scale.multiplyScalar(IN_SKY.times);
    object.rotation.y = IN_SKY.yaw;
    group.add(object);
    return ship;
  }
  /** It hangs there whole, or broken. */
  function stands(broken) {
    glow.visible = !broken;
    if (wreck) [made.object.visible, wreck.object.visible] = [!broken, broken];
    lamps = -1;
  }
  /** Where piece `i` of it is, `k` of its way down, from the eye, into `out`. */
  function fallen(i, k, out) {
    const side = ((i * 2) % FROM_BELOW.pieces) / (FROM_BELOW.pieces - 1) - 0.5, late = Math.max(0, k - 0.05 * i) / (1 - 0.05 * i);
    return out.setFromSphericalCoords(IN_SKY.far, Math.PI / 2 - (IN_SKY.high - (IN_SKY.high + FROM_BELOW.under) * (0.25 * late + 0.75 * late * late)), IN_SKY.round + 2 * FROM_BELOW.apart * side * Math.sqrt(late));
  }
  /** Its shot, from its gun to where that hit: laid again for each eye it is seen by. */
  function layBeam() {
    const k = 1 - shot / FROM_BELOW.beam.s, wide = FROM_BELOW.beam.wide * (0.2 + 0.8 * k);
    beam.position.copy(light.position);
    _a.copy(mark).sub(group.position).sub(beam.position);
    beam.scale.set(wide, wide, _a.length());
    beam.quaternion.setFromUnitVectors(AHEAD, _a.normalize());
    beam.material.opacity = k;
  }
  function syncFall() {
    const k = broke / FROM_BELOW.falls;
    tails.visible = heads.visible = k < 1;
    if (k >= 1) return;
    for (let i = 0; i < FROM_BELOW.pieces; i++) { // (what is under the horizon the land hides)
      const large = FROM_BELOW.large * (1 - 0.13 * i) * Math.min(1, (1 - k) * 6);
      fallen(i, k, _a).addScaledVector(way, -IN_SKY.far);
      fallen(i, Math.max(0, k - 0.03), _b).addScaledVector(way, -IN_SKY.far).sub(_a);
      _q.setFromUnitVectors(AHEAD, _b.lengthSq() > 1 ? _b.normalize() : _b.set(0, 1, 0));
      tails.setMatrixAt(i, _m.compose(_a, _q, _s.set(large, large, 40 + FROM_BELOW.tail * Math.sqrt(k) * (1 - 0.1 * i))));
      heads.setMatrixAt(i, _m.compose(_a, _q, _s.setScalar(large * 1.1)));
    }
    tails.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  }
  return {
    group,
    *showing(sat, inAttack = false) {
      const key = !sat ? '' : inAttack ? `${sat.level} in an attack` : `${sat.level}${Boolean(sat.broken)}`;
      if (key === shown) { if (sat && wreck) stands(Boolean(sat.broken)); return; }
      const next = sat ? yield* assembled({ level: sat.level, broken: !inAttack && sat.broken }, false) : null, down = sat && inAttack ? yield* assembled({ level: sat.level, broken: true }, false) : null;
      for (const old of [made, wreck]) if (old) { group.remove(old.object); old.dispose(); }
      [made, wreck, shown, airs] = [next, down, key, []];
      group.visible = Boolean(sat);
      if (!sat) return;
      dress(made);
      if (wreck) dress(wreck);
      stands(Boolean(sat.broken));
      glow.position.y = HEART * made.object.scale.x;
      glow.material.uniforms.uWide.value = GLOW.sky[sat.level - 1];
      const { great } = SAT_PLANS[sat.level - 1];
      if (great) light.position.set(0, great.pos[1] * IN_SKY.times - great.long * IN_SKY.times * 0.6, 0);
    },
    fight(sat) { // (asked every frame)
      if (sat === fights) return;
      if (seared) { seared = false; glow.material.uniforms.uColor.value.setHex(GLOW.color); lamps = -1; }
      [fights, was, hit, since, shot, broke] = [sat, null, null, Infinity, Infinity, Infinity];
      for (const m of live) m.visible = false;
    },
    handle(ev, effects) {
      if (!fights || ev.type !== 'yourSat') return;
      if (['struck', 'shield', 'broken'].includes(ev.what)) {
        [hit, since] = [ev.what === 'broken' ? FROM_BELOW.breaks : ev.what === 'shield' || ev.shield ? FROM_BELOW.shield : FROM_BELOW.hull, 0];
        flash.material.uniforms.uColor.value.setHex(hit.color);
      }
      if (ev.what === 'broken') { broke = 0; stands(true); }
      if (ev.what === 'fires') {
        shot = 0;
        mark.copy(ev.pos);
        effects.explosion(ev.pos, 12);
      }
    },
    sync(time) {
      if (!fights) return;
      const dt = Math.max(0, time - (was ?? time));
      was = time;
      since += dt; shot += dt; broke += dt;
      if ((fights.seared > 0) !== seared) { seared = !seared; glow.material.uniforms.uColor.value.setHex(seared ? SEAR.color : GLOW.color); lamps = -1; }
      flash.visible = hit !== null && since < hit.s;
      if (flash.visible) {
        const k = 1 - since / hit.s;
        flash.material.uniforms.uWide.value = hit.wide * (0.6 + 0.4 * (1 - k));
        flash.material.uniforms.uK.value = 1.3 * k * k;
      }
      light.visible = fights.whole && (fights.great?.light ?? 0) > 0;
      if (light.visible) { light.material.uniforms.uWide.value = FROM_BELOW.gun.wide * (0.3 + 0.7 * fights.great.light); light.material.uniforms.uK.value = 0.9 * fights.great.light; }
      beam.visible = shot < FROM_BELOW.beam.s;
      if (beam.visible) layBeam();
      if (broke < Infinity) syncFall();
    },
    update(eye) {
      if (!made) return;
      group.position.copy(eye).addScaledVector(way, IN_SKY.far);
      if (beam.visible) layBeam();
      const n = LAMPS.value;
      if (Math.abs(n - lamps) < 0.01) return;
      lamps = n;
      const mix = ([day, night]) => day + (night - day) * n;
      for (const air of airs) air.hour(n);
      for (const ship of [made, wreck]) if (ship) {
        const out = ship === wreck || !glow.visible ? 0.4 : 1; // (a wreck gives off little)
        ship.u.uFill.value = GIVES * out;
        ship.u.uLamp.value = mix(LIT) * (seared ? SEAR.lamps : 1);
      }
      glow.material.uniforms.uK.value = mix(GLOW.bright) * (seared ? SEAR.sky : 1);
    },
  };
}
