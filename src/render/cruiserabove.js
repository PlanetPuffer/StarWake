// Their cruiser over your base, as the ground sees it (sim/cruiserabove.js; the home-planet design's §14.1): the game's own model (cruiser.js), far off
// over the horizon and in front of the clouds, larger than it would really look, so that it is known by its shape; pale through the air it is seen by (base/farair.js), its
// windows and lamps lit by night. Its gun gathers light; its marker hangs over what it will hit, in a cone of light, over a ring that a second one closes on; then the
// Bombard's shell burns down through the cloud, or the Vigil's light stands on its mark. All of it is made with the view and stands in it from the first, and is drawn once while that is made ready.
import * as THREE from 'three';
import { LEVEL } from '../gen/baseplan.js';
import { LAMP_AT, DRAW_MARKER, MARKER_PAINTS, MARKER_UNIT } from '../gen/shipkit/marker.js';
import { createKit, SLOTS } from '../gen/shipkit/kit.js';
import { UNIT, drawnAs, errandPlan } from '../gen/cruiserplan.js';
import { ABOVE, domeOver } from '../sim/cruiserabove.js';
import { throughAir } from './base/farair.js';
import { LAMPS } from './base/skin.js';
import { createCruiser } from './cruiser.js';

/** It is drawn `times` its size where it stands (ABOVE); it comes up over the horizon in `comes` s from `low` radians over level, `off` times as far, and goes so again. */
const STANDS = Object.freeze({ times: 2.6, comes: 15, low: 0.03, off: 1.7 });
/** By design: its light, that of its fire, where its gun ends (its own units), how wide its light gathers, how far it lies off square to the base, and how it swings on to its mark. */
const LOOKS = Object.freeze({
  bombard: { light: 0xffa040, muzzle: [0, 3.5, -183], wide: 150, lies: 1.35, swings: 1.1, flash: 150, fill: 0.16 },
  vigil: { light: 0x9fdcff, muzzle: [0, -44, -46], wide: 190, lies: 1.2, swings: 0, flash: 80, fill: 0.22 },
});
const NIGHT_SMOKE = new THREE.Color(0x2a3850); // what the smoke of a hit is taken toward by night
const LIT = Object.freeze({ uWindow: [0.95, 2], uLamp: [1.6, 2.6], uFire: [1.3, 2] }); // its own lights, by day and by night
const BURNS = 1.7;              // s the Vigil's light stands on its mark
const BLAST = 1.5, SHOCK = 2.4; // s the flash of a hit lasts, and the ring that runs out from it with the earth it throws up
const SMOKES = 13;              // s its smoke rises for
const PUFFS = 16, DIRT = 60;
const AFTER = SMOKES;           // s after one has landed that something of it is still to be seen
const { smoothstep, clamp } = THREE.MathUtils, UP = new THREE.Vector3(0, 1, 0);

// ---------- what its light is drawn by ----------

const VARYINGS = 'varying vec2 vUv; uniform float uT; uniform float uTime; uniform vec3 uColor;\n';
const FLAT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
/** What lies on the ground, drawn as if some units nearer to the eye, on the same spot of the picture: what stands in it does not cover it, and your ship does. */
const GROUND = 'varying vec2 vUv; void main() { vUv = uv; vec3 at = (modelViewMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * vec4(at * max(0.6, 1.0 - 34.0 / length(at)), 1.0); }';
/** A square that faces the eye, `uWide` out to each side. */
const FACING = 'uniform float uWide; varying vec2 vUv; void main() { vUv = uv; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * uWide; gl_Position = projectionMatrix * at; }';
const DRAWN = {
  // Its gun gathering: rays that run in, and a heart that grows.
  gathers: [FACING, 'vec2 v = vUv * 2.0 - 1.0; float d = length(v), a = atan(v.y, v.x), run = fract(d * 1.3 + uTime * 1.1 + 0.37 * floor(a * 3.8197)); float ray = pow(max(abs(sin(a * 12.0)), 0.0), 10.0) * smoothstep(0.55, 1.0, run) * smoothstep(0.05, 0.3, d); return (ray * 0.8 * uT + exp(-d * d * mix(150.0, 18.0, uT)) * (0.6 + 3.4 * uT) + exp(-d * 6.0) * 0.6 * uT) * smoothstep(1.0, 0.7, d);'],
  // The ring its shot opens in the cloud.
  hole: [FACING, 'vec2 v = vUv * 2.0 - 1.0; float d = length(v), a = atan(v.y, v.x), r = 0.25 + 0.65 * sqrt(uT) + 0.03 * sin(a * 7.0) + 0.02 * sin(a * 13.0 + 2.0); return smoothstep(0.22, 0.0, abs(d - r)) * (1.0 - uT) + exp(-d * d * 14.0) * (1.0 - uT) * (1.0 - uT) * 1.6;'],
  cone: [FLAT, 'float lines = 0.6 + 0.4 * sin(vUv.y * 60.0 + uTime * 5.0), edge = 0.35 + 0.65 * pow(max(abs(sin(vUv.x * 18.85 + uTime * 0.5)), 0.0), 6.0); return lines * edge * (0.2 + 0.32 * uT) * (0.35 + 0.65 * vUv.y);'],
  // The ring on the ground, its ticks, and the one that closes on it.
  ring: [GROUND, 'vec2 v = (vUv * 2.0 - 1.0) * 2.0; float d = length(v), a = atan(v.y, v.x), near = mix(1.9, 0.98, uT); float tick = step(0.86, fract((a / 6.2832) * 12.0 + 0.07)) * step(0.80, d) * step(d, 0.98); float closes = smoothstep(0.05, 0.015, abs(d - near)) * step(0.25, fract((a / 6.2832) * 4.0 - uTime * 0.12)); return smoothstep(0.05, 0.02, abs(d - 0.98)) * 0.8 + tick * 0.7 + closes + step(d, 0.98) * (0.06 + 0.1 * uT);'],
  tail: [FLAT, 'return vUv.y * vUv.y * (0.8 + 0.2 * sin(vUv.y * 40.0 - uTime * 30.0)) * 1.1;'],
  head: [FACING, 'float d = length(vUv * 2.0 - 1.0); return (exp(-d * d * 30.0) * 6.0 + exp(-d * 5.0) * 1.1) * smoothstep(1.0, 0.7, d);'],
  beam: [FLAT, 'return 0.7 * uT;'],
  halo: [FLAT, 'return 0.07 * uT;'],
  flash: [FACING, 'float d = length(vUv * 2.0 - 1.0); return (exp(-d * d * 60.0) * 2.0 + exp(-d * 6.0) * 0.35) * pow(max(1.0 - uT, 0.0), 1.5) * smoothstep(1.0, 0.7, d);'],
  shock: [GROUND, 'float d = length(vUv * 2.0 - 1.0), r = pow(max(uT, 0.0), 0.55) * 0.92; return (smoothstep(0.09, 0.0, abs(d - r)) + step(d, r) * 0.03) * (1.0 - uT) * 0.7;'],
};
/** The smoke of a hit: puffs that rise one after another, each drawn facing the eye, with no step of its own. */
const PUFF = `attribute float puff; uniform float uT; varying vec2 vUv; varying float vAge, vN;
void main() {
  float turn = uT * 0.16 + puff / ${PUFFS}.0; vAge = fract(turn); vN = puff; vUv = uv;
  float up = step(1.0, turn) * step(vAge, uT * 0.16), on = up * (1.0 - smoothstep(${SMOKES - 5}.0, ${SMOKES}.0, uT + vAge * 3.0)); // (none before the hit: each begins as its turn comes)
  vec4 at = modelViewMatrix * vec4(34.0 * vAge * vAge + 3.0 * sin(puff * 2.4), 4.0 + 105.0 * pow(max(vAge, 0.0), 0.8), 3.0 * cos(puff * 2.4), 1.0);
  at.xy += position.xy * (6.0 + 24.0 * pow(max(vAge, 0.0), 0.7)) * on; gl_Position = projectionMatrix * at;
}`;
const PUFF_PAINT = `uniform vec3 uColor; varying vec2 vUv; varying float vAge, vN;
void main() { vec2 v = vUv * 2.0 - 1.0; float d = length(v) + 0.16 * sin(v.x * 6.0 + vN) * sin(v.y * 5.0 - vN) + 0.07 * sin(v.x * 13.0); float hot = smoothstep(0.16, 0.0, vAge); gl_FragColor = vec4(mix(uColor * (1.0 + 0.5 * v.y), vec3(2.6, 0.9, 0.2), hot), smoothstep(1.0, 0.25, d) * 0.8 * smoothstep(1.0, 0.5, vAge)); }`;

/** The marker of navy `side`, `{ object, dispose() }`: its hull in its paints, and its lamp and its lit edge, which shine. */
export function createMarkerMesh(side) {
  const k = createKit(), object = new THREE.Group(), paints = MARKER_PAINTS[side];
  DRAW_MARKER[side](k);
  const all = k.finish(), slot = all.getAttribute('slot').array, lamp = SLOTS.indexOf('lamp'), meshes = [false, true].map((lit) => {
    const at = [], normal = [], tint = [], c = new THREE.Color(), g = new THREE.BufferGeometry();
    for (let i = 0; i < slot.length; i++) {
      if ((slot[i] === lamp) !== lit) continue;
      for (let j = 0; j < 3; j++) { at.push(all.getAttribute('position').array[3 * i + j]); normal.push(all.getAttribute('normal').array[3 * i + j]); }
      tint.push(...c.set(paints[SLOTS[slot[i]]]).multiplyScalar(lit ? 1 : all.getAttribute('lit').array[i]).toArray());
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
    const m = new THREE.Mesh(g, lit ? new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 2.2, 2.2), fog: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.3, fog: false }));
    m.frustumCulled = false;
    object.add(m);
    return m;
  });
  all.dispose();
  object.scale.setScalar(MARKER_UNIT);
  return { object, dispose() { for (const m of meshes) { m.geometry.dispose(); m.material.dispose(); } } };
}

/**
 * All of it under `root` for `sim`'s fight; `effects` the view's blasts, `meshOf(ship)` where the actors have a ship; `skyAt`: where your satellite is seen in the sky, which goes with the eye. `handle(ev)` its events, `sync(dt, time)` each frame. As made all of it shows, too small to see, till the first of those: the
 * warming of the view draws it so (warmup.js).
 */
export function createCruiserAboveView(sim, root, effects, meshOf, skyAt = null) {
  const { above, by } = sim.baseFight, look = LOOKS[above.design], group = new THREE.Group();
  group.name = 'cruiser above';
  root.add(group);
  const cruiser = createCruiser(drawnAs(errandPlan(above.design))), { object, u } = cruiser, air = throughAir(cruiser.hull.material), fill = u.uFill.value;
  let lamps = -1;
  object.scale.setScalar(1e-6);
  object.traverse((m) => { if (m.isMesh) { m.material.fog = false; m.renderOrder = -0.5; m.frustumCulled = false; } }); // (over the clouds, which lie nearer)
  group.add(object);

  const made = [], quad = new THREE.PlaneGeometry(2, 2), laid = quad.clone().rotateX(-Math.PI / 2), tube = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true).translate(0, 0.5, 0);
  const add = (geometry, material, order) => {
    const m = new THREE.Mesh(geometry, material);
    m.frustumCulled = false;
    m.renderOrder = order;
    m.scale.setScalar(1e-6);
    group.add(m);
    made.push(m);
    return m;
  };
  const light = (what, geometry, order = 1, wide = 1) => {
    const [vertexShader, body] = DRAWN[what], m = add(geometry, new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(look.light) }, uWide: { value: 1e-6 } }, vertexShader, fragmentShader: `${VARYINGS}float lit() { ${body} }\nvoid main() { gl_FragColor = vec4(uColor * lit(), 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }), order);
    m.userData.wide = wide;
    return m;
  };
  const gathers = light('gathers', quad, 1, look.wide), hole = light('hole', quad, 1, 220), head = light('head', quad, 1, 62), flash = light('flash', quad, 3, look.flash);
  const cone = light('cone', new THREE.CylinderGeometry(0.06, 1, 1, 40, 1, true).translate(0, -0.5, 0)), ring = light('ring', laid, 2), shock = light('shock', laid, 2);
  const tail = light('tail', new THREE.CylinderGeometry(1, 0.05, 1, 16, 1, true).translate(0, 0.5, 0).rotateX(Math.PI)), beam = light('beam', tube), halo = light('halo', tube);
  beam.material.uniforms.uColor.value.lerp(new THREE.Color(1, 1, 1), 0.4);
  tail.material.uniforms.uColor.value.lerp(new THREE.Color(1, 0.9, 0.7), 0.3);

  // Earth and stone thrown up, and the smoke.
  const flung = Array.from({ length: DIRT }, (_, i) => { const a = i * 2.39996, s = 0.35 + ((i * 0.618) % 1) * 0.9; return { v: new THREE.Vector3(Math.cos(a) * 22 * s, 18 + 34 * ((i * 0.377) % 1), Math.sin(a) * 22 * s), size: 0.4 + 1.7 * ((i * 0.733) % 1) ** 2 }; });
  const dirt = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xa08a72, roughness: 0.9, fog: false }), DIRT);
  dirt.frustumCulled = false;
  for (let i = 0; i < DIRT; i++) dirt.setMatrixAt(i, new THREE.Matrix4().makeScale(1e-6, 1e-6, 1e-6));
  group.add(dirt);
  const puffs = new THREE.InstancedBufferGeometry();
  puffs.index = quad.index;
  for (const name of ['position', 'uv']) puffs.setAttribute(name, quad.getAttribute(name));
  puffs.setAttribute('puff', new THREE.InstancedBufferAttribute(Float32Array.from({ length: PUFFS }, (_, i) => i), 1));
  puffs.instanceCount = PUFFS;
  const smoke = add(puffs, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(0x4a4440) } }, vertexShader: PUFF, fragmentShader: PUFF_PAINT, transparent: true, depthWrite: false }), 1);

  const marker = createMarkerMesh(by);
  marker.object.scale.setScalar(1e-6);
  group.add(marker.object);
  const lights = [gathers, hole, head, flash, cone, ring, shock, tail, beam, halo, smoke], none = [...lights, dirt, marker.object, object];

  const from = new THREE.Vector3(), way = new THREE.Vector3(), end = new THREE.Vector3(0, LEVEL, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3();
  let left = null, awake = false; // …when its shots ran out
  const set = (m, t) => { m.visible = true; m.material.uniforms.uT.value = t; if (m.material.uniforms.uWide) m.material.uniforms.uWide.value = m.userData.wide; return m; };
  /** `m`, a length of light, from `a` to `b`, `wide`. */
  const lay = (m, a, b, wide) => { way.copy(b).sub(a); m.position.copy(a); m.scale.set(wide, way.length(), wide); m.quaternion.setFromUnitVectors(UP, way.normalize()); };

  /** Where what comes down on `pos` from its gun ends, into `end`: there, or on the shell of a dome over it (`dome`), or at your satellite, in the sky (`atSat`). */
  function endOf(pos, dome, atSat = false) {
    end.copy(atSat && skyAt ? skyAt : pos);
    if (!dome) return;
    way.copy(from).sub(pos).normalize();
    s3.copy(pos).sub(dome.center);
    const b = s3.dot(way);
    end.addScaledVector(way, -b + Math.sqrt(Math.max(0, b * b - s3.lengthSq() + dome.radius ** 2)));
  }
  const aimedAt = (at) => (at?.sat && skyAt ? skyAt : at?.pos ?? end);
  /** Its paint in the air of the hour, and its own lights. */
  function relight() {
    const n = LAMPS.value;
    if (Math.abs(n - lamps) < 0.01) return;
    lamps = n;
    air.hour(n);
    u.uFill.value = (fill + look.fill) * (1 + 0.4 * n);
    for (const [name, [day, night]] of Object.entries(LIT)) u[name].value = day + (night - day) * n;
    smoke.material.uniforms.uColor.value.setHex(0x4a4440).lerp(NIGHT_SMOKE, 0.6 * n);
  }
  /** Where it is, come so far (0 to 1), its gun swung so far on to `to`. */
  function stand(came, swung, to, time) {
    const high = STANDS.low + (ABOVE.high - STANDS.low) * came, far = ABOVE.far * (STANDS.off + (1 - STANDS.off) * came), round = Math.atan2(above.place.x, above.place.z);
    object.position.set(Math.sin(round) * Math.cos(high) * far, Math.sin(high) * far + 1.6 * Math.sin(time * 0.5), Math.cos(round) * Math.cos(high) * far);
    way.copy(to).sub(object.position).normalize();
    if (above.design === 'vigil') way.setY(0).normalize();
    object.quaternion.setFromRotationMatrix(m4.lookAt(object.position, s3.copy(object.position).add(way), UP));
    object.rotateOnWorldAxis(UP, look.lies - look.swings * swung);
    object.scale.setScalar(UNIT * STANDS.times);
    object.updateMatrixWorld(true);
    from.set(...look.muzzle).divideScalar(UNIT).applyMatrix4(object.matrixWorld);
  }

  return {
    group, cruiser, marker,
    handle(ev) {
      if (ev.type !== 'cruiserAbove') return;
      if (ev.what === 'leaves') left = above.since;
      if (ev.what === 'lost' && ev.flying && above.design === 'bombard') { // its shell on the way has nothing to come down on: it goes up in the air
        effects.explosion(head.position, 6);
      }
    },
    sync(dt, time) {
      awake ||= above.here;
      if (dt === 0 && !awake) return; // set out by the view as it is made ready (view.js settle): it is all drawn once, too small to be seen
      for (const m of none) m.visible = false;
      if (!awake) return;
      relight();
      const { mark, due, lost, landed, since, flies } = above, gone = left === null ? 0 : since - left, came = smoothstep(since, 0, STANDS.comes) * (1 - smoothstep(gone, 3, 3 + STANDS.comes));
      const after = landed && landed.at < AFTER ? landed.at : null, down = mark && due < ABOVE.marks;
      if (gone < 4 + STANDS.comes) {
        object.visible = true;
        const swing = Math.max(down && lost === null ? smoothstep(-due, -10, -2.5) : 0, after !== null ? 1 - smoothstep(after, 2, 9) : 0, down && lost !== null ? smoothstep(-(due + lost), -10, -2.5) * (1 - smoothstep(lost, 1, 6)) : 0);
        stand(came, swing, aimedAt(down ? mark : landed ?? mark), time);
        // Its light: gathered for a shot, and going out after it, or as its marker is lost.
        const full = clamp((ABOVE.gathers - due - (lost ?? 0)) / (ABOVE.gathers - ABOVE.full), 0, 1), charge = Math.max(down ? full * (lost === null ? 1 : Math.max(0, 1 - lost * 2.5)) : 0, after !== null ? Math.max(0, 1 - after * 0.8) : 0);
        cruiser.state.charge = charge;
        cruiser.pose();
        u.uTime.value = time % 1000;
        if (charge > 0.02) set(gathers, charge).position.copy(from);
      }
      const ship = above.marker;
      if (ship) {
        const seen = meshOf(ship);
        marker.object.visible = true;
        marker.object.position.copy(seen ? seen.position : ship.flight.position);
        marker.object.rotation.y = time * 0.5;
        marker.object.scale.setScalar(MARKER_UNIT);
        const lit = smoothstep(ABOVE.marks - due, ABOVE.down * 0.7, ABOVE.down), near = clamp((ABOVE.marks - ABOVE.down - due) / (ABOVE.marks - ABOVE.down - 1), 0, 1);
        if (lit > 0) {
          set(cone, near).position.copy(marker.object.position).y += LAMP_AT * MARKER_UNIT;
          cone.scale.set(ABOVE.reach, Math.max(1, cone.position.y - mark.pos.y - 1), ABOVE.reach);
          set(ring, near).position.copy(mark.pos).y += 1.2;
          ring.scale.setScalar(ABOVE.reach * 2 * lit);
        }
      }
      if (ship || mark?.sat) {
        // Its shot on the way: the shell with its tail of fire, till it lands or its marker is gone.
        const falls = due / flies;
        if (falls < 1) {
          endOf(mark.pos, mark.sat ? null : domeOver(sim, mark.pos), mark.sat);
          if (above.design === 'bombard') {
            set(head, 0).position.copy(end).lerp(from, falls);
            set(tail, 0);
            lay(tail, head.position, from, 10);
            tail.scale.y = Math.min(tail.scale.y, 620);
          } else {
            set(beam, 1 - falls); set(halo, 1 - falls);
            lay(beam, end, from, 4.5); lay(halo, end, from, 15);
          }
          if (!mark.sat) set(hole, clamp((flies - due) / (flies + 1.6), 0, 1)).position.copy(end).lerp(from, 0.8);
        }
      }
      if (after === null) return;
      const { pos, dome, sat } = landed;
      endOf(pos, dome, sat);
      if (after < 1.6 && !sat) set(hole, clamp((flies + after) / (flies + 1.6), 0, 1)).position.copy(end).lerp(from, 0.8);
      if (above.design === 'vigil' && after < BURNS) {
        const k = clamp((BURNS - after) / 0.4, 0, 1);
        set(beam, k); set(halo, k);
        lay(beam, end, from, 4.5); lay(halo, end, from, 15);
      }
      if (sat) return; // (how it takes that: base/satellite.js)
      if (after < BLAST) set(flash, after / BLAST).position.copy(end).y += dome ? 0 : 12;
      if (dome) return; // (its shell took it: nothing under it is broken)
      if (after < SHOCK) {
        set(shock, after / SHOCK).position.copy(pos).y += 3;
        shock.scale.setScalar(260);
        dirt.visible = true;
        for (let i = 0; i < DIRT; i++) {
          const { v, size } = flung[i];
          m4.compose(way.copy(v).multiplyScalar(after).add(pos).setY(Math.max(pos.y - 4, pos.y + v.y * after - 20 * after * after)), q.setFromAxisAngle(UP, i + after * 5), s3.setScalar(size));
          dirt.setMatrixAt(i, m4);
        }
        dirt.instanceMatrix.needsUpdate = true;
      }
      set(smoke, after).position.copy(pos);
      smoke.scale.setScalar(1);
    },
    dispose() {
      cruiser.dispose();
      marker.dispose();
      for (const m of made) { m.geometry.dispose(); m.material.dispose(); }
      dirt.geometry.dispose(); dirt.material.dispose(); dirt.dispose();
      group.removeFromParent();
    },
  };
}
