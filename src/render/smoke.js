// The smoke gun's shots on screen (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md): the spark that marks
// where a bomb will burst, the bomb on its way with a thread of soot behind it, and its cloud. The cloud is one draw, as a
// desert's walls of dust are (storm.js): a plain box round it whose fragment shader walks the view ray into the very shape
// that hides you (sim/smoke.js SMOKE_DEPTH), pushed in and out by billows. From inside, what is within CLEAR of the eye is
// never covered (your ship, whoever is beside you) and the ground under you shows through; the far view goes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SMOKE, SMOKE_DEPTH, leftOf, openOf, smokeDepth } from '../sim/smoke.js';
import { DOME_ORDER } from './domes.js';
import { emitAlong } from './effects.js';
import { bakeStormNoise, stormNoise } from './storm.js';
import { sunDirection } from './surface.js';
import { glowTexture } from './textures.js';

const CLOUDS = 2, ON_GROUND = 4; // drawn at once: one sent for you and one for your wing (see sim/smoke.js send), in a ground fight one of its own, or two for each command crawler
const BOMBS = 4;
const SPARKS = 4;       // …and the places marked for them
const CLEAR = 45;
const PAST = [14, 10];  // its billows stray this far out of it, level and up
const STEPS = { high: 24, low: 14 }, PAIRED = 7, WITHIN = 0.5; // looks along a ray, and the share of them it takes from inside, where a veil does the rest; a crawler's two lie over each other and fill the view, so each is looked along this seldom, without its finest billows
const BOMB = 2.3;       // a bomb's radius
const FLIES = 0.6;      // a spark is this long on its way to its place
const BLINK = 13;       // it and its bomb blink together: this much of a turn a second
const THREAD = 2.6;     // a puff of soot behind a bomb every this many units
const TAIL = 5;         // …and a mote of light behind a spark
const WARM = new THREE.Color(0xff7a30), HOT = new THREE.Color(0xffe0b0);

const VERTEX = /* glsl */ `
uniform vec3 uMid, uHalf;
varying vec3 vW;
void main() {
  vW = uMid + position * uHalf;
  gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
}`;

const FRAGMENT = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uNoise;
uniform mat4 projectionMatrix;
uniform vec3 uAt, uMid, uHalf, uSun, uTone, uWay, uHaze;
uniform vec2 uFog;
uniform float uOpen, uTear, uGone, uAge, uInside, uSteps, uFine;
varying vec3 vW;
${SMOKE_DEPTH}
float thick(vec3 p, bool fine) {
  float b = smokeDepth(p.x, p.y, p.z);
  if (b < -0.45) return 0.0;
  float along = dot(p, uWay), down = clamp((along / ${SMOKE.radius.toFixed(1)} + 1.0) / (2.0 + 3.0 * uTear), 0.0, 1.0);
  vec3 q = p - uWay * (uAge * 26.0 * uTear) - vec3(0.0, uAge * 2.0, 0.0);
  float far = dot(q, uWay);
  q = mix(q, uWay * far * 0.34 + (q - uWay * far) * 1.25, uTear); // wind draws its billows out into streaks
  vec2 n = textureLod(uNoise, q / 120.0, 0.0).rg;
  float billow = 0.62 * n.r + 0.2 * n.g + 0.18 * (fine ? textureLod(uNoise, q / 44.0 + 0.4, 0.0).g : 0.5);
  return smoothstep(0.0, 0.17, b * (1.0 - 0.7 * uGone) + 0.95 * (billow - 0.52) - uGone * 0.42 - uTear * down * 0.34 * (0.4 + 1.2 * n.g));
}
void main() {
  vec3 ro = cameraPosition - uAt, rd = normalize(vW - cameraPosition), mid = uMid - uAt;
  vec3 a = (mid - uHalf - ro) / rd, b = (mid + uHalf - ro) / rd, lo = min(a, b), hi = max(a, b);
  float t0 = max(max(lo.x, max(lo.y, lo.z)), 9.0), t1 = min(hi.x, min(hi.y, hi.z));
  if (uTear < 0.01) { // whole, it is a flat ball: only what of the ray lies in it is looked along
    vec3 e = vec3(1.0, ${SMOKE.flat.toFixed(3)}, 1.0), o = ro * e, d = rd * e;
    float a2 = dot(d, d), half2 = dot(o, d), far2 = ${(SMOKE.radius * 1.45).toFixed(1)} * uOpen, in2 = half2 * half2 - a2 * (dot(o, o) - far2 * far2);
    if (in2 <= 0.0) discard;
    t0 = max(t0, (-half2 - sqrt(in2)) / a2);
    t1 = min(t1, (-half2 + sqrt(in2)) / a2);
  }
  if (t1 <= t0) discard;
  float stride = (t1 - t0) / uSteps, clear = 1.0, met = 0.0, lit = 0.0;
  float t = t0 + stride * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  bool fine = uFine > 0.5;
  for (float i = 0.0; i < uSteps; i += 1.0) {
    vec3 p = ro + rd * t;
    float d = thick(p, fine);
    if (d > 0.01) {
      float c = 1.0 - exp(-d * stride * 0.17 * smoothstep(8.0, 46.0, t));
      float shade = thick(p + uSun * 10.0, false);
      lit += clear * c * (0.62 * (1.0 - shade) + 0.38 * clamp(0.5 + p.y / ${(SMOKE.radius * 1.5).toFixed(1)}, 0.0, 1.0));
      met += clear * c * t;
      clear *= 1.0 - c;
      if (clear < 0.02) break;
    }
    t += stride;
  }
  if (uInside > 0.0) { // however near its edge you are, the far view goes: what is all round you, in slow drifts
    vec2 n = textureLod(uNoise, rd * 0.17 + (ro + vec3(0.0, uAge * 4.0, 0.0)) / 400.0, 0.0).rg;
    float veil = uInside * mix(0.84, 0.95, smoothstep(0.15, 0.7, n.r));
    lit += clear * veil * (0.15 + 0.6 * n.r);
    met += clear * veil * ${CLEAR.toFixed(1)};
    clear *= 1.0 - veil;
  }
  float cover = 1.0 - clear;
  if (cover < 0.004) discard;
  met /= cover;
  lit /= cover;
  cover *= mix(1.0, mix(0.95, 0.45, smoothstep(-0.1, -0.55, rd.y)), uInside); // from inside, down is thin and ahead not quite shut
  cover *= 1.0 - smoothstep(0.55, 1.0, uGone);
  vec3 c = mix(vec3(0.011, 0.012, 0.015), vec3(0.098, 0.093, 0.089), smoothstep(0.08, 0.85, lit));
  c = mix(c, vec3(0.036, 0.035, 0.037), uInside * 0.6);
  c = mix(c * uTone, uHaze, smoothstep(uFog.x, uFog.y, met) * 0.85);
  float z = max(max(met, ${CLEAR.toFixed(1)}) * dot(rd, -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2])), 0.5);
  gl_FragDepth = clamp(0.5 + 0.5 * (projectionMatrix[2][2] * -z + projectionMatrix[3][2]) / z, 0.0, 1.0);
  gl_FragColor = vec4(c, cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** A bomb: a dark faceted ball with an orange belt, its light baked in. */
function bombGeometry() {
  const ball = new THREE.IcosahedronGeometry(BOMB, 1), belt = new THREE.CylinderGeometry(BOMB * 1.04, BOMB * 1.04, BOMB * 0.5, 9);
  const parts = [[ball, new THREE.Color(0x2a2d33)], [belt.toNonIndexed(), new THREE.Color(0xe06a18)]];
  belt.dispose();
  const light = new THREE.Vector3(0.4, 0.8, 0.45).normalize(), n = new THREE.Vector3();
  for (const [g, color] of parts) {
    g.computeVertexNormals();
    g.deleteAttribute('uv');
    const at = g.attributes.normal, colors = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      const k = 0.35 + 0.65 * Math.max(0, n.fromBufferAttribute(at, i).dot(light));
      colors.set([color.r * k, color.g * k, color.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute('normal');
  }
  const merged = mergeGeometries(parts.map(([g]) => g));
  for (const [g] of parts) g.dispose();
  return merged;
}

const ease = (v) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k); };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _one = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3(), _line = new THREE.Line3(), _on = new THREE.Vector3();

/** Whether the shell of `dome` (its mesh) lies between `eye` and `pos`. */
function inFront(dome, eye, pos) {
  const r = dome.scale.x, near = _line.set(eye, pos).closestPointToPoint(dome.position, true, _on).distanceTo(dome.position) < r;
  return near && Math.max(eye.distanceTo(dome.position), pos.distanceTo(dome.position)) > r; // (both under it: its walls are all round them)
}

/**
 * The smoke of the surface `sim` in `root`, its puffs and flashes `effects`'. Nothing of it is made before `ready()` (a
 * generator, in steps), which a surface with a smoke gun calls as it is built; else its first spark does. `light`, how it is lit, is kept and followed (base.js).
 */
export function createSmokeView(sim, root, scene, effects, light = { way: sunDirection(sim.terrain.plan), tone: new THREE.Color(1, 1, 1) }) {
  const actors = root.getObjectByName('actors'), domes = actors.getObjectByName('domes');
  const clouds = [], glows = [];
  let box = null, bombs = null;
  /** The places marked: `place` the gun's own (see sim/groundguns.js), from the tube at `from`, `age` seconds ago. */
  const sparks = Array.from({ length: SPARKS }, () => ({ gun: null, place: null, from: new THREE.Vector3(), age: 0, life: 0, last: new THREE.Vector3(), carry: 0 }));
  const threads = Array.from({ length: BOMBS }, () => ({ serial: -1, slot: -1, seen: -1, last: new THREE.Vector3(), carry: 0 }));

  function* ready() {
    if (box) return;
    yield* bakeStormNoise();
    if (box) return;
    box = new THREE.BoxGeometry(2, 2, 2);
    const shared = {
      uNoise: { value: stormNoise() }, uSun: { value: light.way }, uTone: { value: light.tone }, uHaze: { value: new THREE.Color() },
      uFog: { value: new THREE.Vector2(1e6, 2e6) },
    };
    for (let i = 0; i < (sim.groundFight ? ON_GROUND : CLOUDS); i++) {
      const own = { uAt: { value: new THREE.Vector3() }, uMid: { value: new THREE.Vector3() }, uHalf: { value: new THREE.Vector3() }, uWay: { value: new THREE.Vector3(1, 0, 0) } };
      for (const k of ['uOpen', 'uTear', 'uGone', 'uAge', 'uInside', 'uSteps', 'uFine']) own[k] = { value: 0 };
      const mesh = new THREE.Mesh(box, new THREE.ShaderMaterial({ uniforms: { ...shared, ...own }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.BackSide, fog: false }));
      mesh.name = 'smokeCloud';
      mesh.frustumCulled = false; // its place is in its uniforms
      mesh.visible = false;
      root.add(mesh);
      clouds.push(mesh);
    }
    bombs = new THREE.InstancedMesh(bombGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true }), BOMBS);
    bombs.name = 'smokeBombs';
    bombs.frustumCulled = false;
    bombs.count = 0;
    root.add(bombs);
    for (let i = 0; i < BOMBS + 2 * SPARKS; i++) {
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: WARM, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      glow.name = 'smokeGlow';
      glow.visible = false;
      root.add(glow);
      glows.push(glow);
    }
  }
  const make = () => { for (const step of ready()) void step; };

  /** Whether the mark `s` still stands: until its bomb bursts or is shot down, or its gun gives it up or dies with it unfired. */
  function stands(s) {
    const { bomb } = s.place;
    if (bomb) return bomb.slot.active && bomb.slot.serial === bomb.serial;
    return s.age < s.life && s.gun.alive && s.gun.ai.place === s.place;
  }

  let lit = 0; // glows used this frame
  function glow(pos, size, color, opacity) {
    const g = glows[lit++];
    g.visible = true;
    g.position.copy(pos);
    g.scale.setScalar(size);
    g.material.color.copy(color);
    g.material.opacity = opacity;
  }
  const mote = (p) => effects.flame(p, WARM, 2.4, 0.3);
  const thread = (p) => effects.soot(p, 2.4, 0.9);

  function drawSparks(dt, on) {
    for (const s of sparks) {
      if (!s.place) continue;
      s.age += dt;
      if (!stands(s)) {
        s.place = null;
        continue;
      }
      const u = Math.min(1, s.age / FLIES);
      _p.lerpVectors(s.from, s.place.at, u);
      if (u < 1) {
        s.carry = emitAlong(s.last, _p, TAIL, s.carry, mote);
        s.last.copy(_p);
      }
      if (u < 1 || on) {
        glow(_p, u < 1 ? 8 : 16, WARM, 0.9);
        glow(_p, 4, HOT, 1);
      }
    }
  }

  function drawBombs(time, on) {
    let n = 0;
    sim.ordnance.forEachActive((o) => {
      if (o.kind !== 'smoke' || n === BOMBS) return;
      const t = threads.find((x) => x.slot === o.index && x.serial === o.serial) ?? threads.reduce((a, b) => (b.seen < a.seen ? b : a));
      if (t.slot !== o.index || t.serial !== o.serial) {
        Object.assign(t, { slot: o.index, serial: o.serial, carry: 0 });
        t.last.copy(o.prev);
      }
      t.seen = time;
      t.carry = emitAlong(t.last, o.pos, THREAD, t.carry, thread);
      t.last.copy(o.pos);
      bombs.setMatrixAt(n++, _m.compose(o.pos, _q.setFromEuler(_e.set(time * 3, 0, time * 2)), _one));
      if (on) glow(o.pos, 14, WARM, 0.8);
    });
    bombs.count = n;
    if (n > 0) bombs.instanceMatrix.needsUpdate = true;
  }

  function drawClouds(camera, quality) {
    let any = false;
    if (domes) for (const d of domes.children) d.renderOrder = DOME_ORDER;
    clouds.forEach((mesh, i) => {
      const c = sim.smoke.clouds[i], u = mesh.material.uniforms;
      mesh.visible = c !== undefined;
      if (!c) return;
      any = true;
      const long = SMOKE.radius * 1.5 * c.tear, eye = camera.position;
      u.uAt.value.copy(c.pos);
      u.uWay.value.copy(c.way);
      u.uMid.value.copy(c.pos).addScaledVector(c.way, long);
      u.uHalf.value.set(SMOKE.radius + PAST[0] + Math.abs(c.way.x) * long, SMOKE.radius + PAST[1] + Math.abs(c.way.y) * long, SMOKE.radius + PAST[0] + Math.abs(c.way.z) * long);
      u.uOpen.value = openOf(c);
      u.uTear.value = c.tear;
      u.uAge.value = c.age + 3;
      u.uGone.value = ease((0.7 - leftOf(c)) / 1.3);
      u.uInside.value = THREE.MathUtils.smoothstep(smokeDepth(c, eye.x, eye.y, eye.z), -0.1, 0.25) * (1 - u.uGone.value);
      if (scene.fog) { // (the dock's show has none)
        u.uHaze.value.copy(scene.fog.color);
        u.uFog.value.set(scene.fog.near, scene.fog.far);
      }
      const paired = c.by === 'crawler';
      u.uSteps.value = Math.round((paired ? PAIRED : STEPS[quality === 'low' ? 'low' : 'high']) * (1 - (1 - WITHIN) * u.uInside.value));
      u.uFine.value = paired || quality === 'low' ? 0 : 1;
      // Where it sorts among what is see-through: at its near side, and never nearer than it covers, so your flames lie over it.
      _p.copy(c.pos).sub(eye);
      const off = _p.length();
      mesh.position.copy(eye).addScaledVector(_p, Math.max(CLEAR, off - SMOKE.radius) / Math.max(off, 1));
      // A shield's dome is drawn over all that is see-through, but for smoke its shell is not in front of: over puffs and clouds still.
      if (domes) for (const d of domes.children) if (!inFront(d, eye, c.pos)) d.renderOrder = -0.5;
    });
    // The pooled lights (shots, sparks, trails) lie at the sector's middle for all three knows: while there is smoke they go over it.
    actors.renderOrder = any ? 1 : 0;
  }

  return {
    ready,
    handle(ev) {
      switch (ev.type) {
        case 'smokeMark': {
          make();
          const gun = sim.enemies.find((e) => e.id === ev.id), s = sparks.find((x) => !x.place) ?? sparks[0];
          if (!gun?.ai.place) break;
          Object.assign(s, { gun, place: gun.ai.place, age: 0, life: ev.life, carry: 0 });
          s.from.copy(ev.from);
          s.last.copy(ev.from);
          break;
        }
        case 'smokeFire': effects.cough(ev.pos, ev.way); break;
        default: break;
      }
    },
    /** Everything where it is now, `dt` on (0: the frame again). */
    update(dt, time, camera, quality) {
      if (!box) return;
      const on = Math.sin(time * BLINK) > 0;
      lit = 0;
      drawSparks(dt, on);
      drawBombs(time, on);
      for (let i = lit; i < glows.length; i++) glows[i].visible = false;
      drawClouds(camera, quality);
    },
    dispose() {
      for (const o of [...clouds, ...glows]) o.material.dispose();
      if (!box) return;
      box.dispose();
      bombs.geometry.dispose();
      bombs.material.dispose();
      bombs.dispose(); // its instances, on the GPU
    },
  };
}
