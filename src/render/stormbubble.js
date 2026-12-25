// A Storm Fort's bubble, drawn (docs/superpowers/specs/2026-12-25-storm-fort-design.md): a thin shell, bright only at its rim, that
// ripples where fire comes through it, thins with each great coil lost and gutters where the last one stood, and tears as
// the last goes or the fort falls; and the wave of its pulse, the same shell small and white, thrown out from the keep.
// One layer of it is drawn at a time: the near side from outside, the far side from inside.
import * as THREE from 'three';
import { segmentSphereHit } from '../sim/collision.js';
import { BUBBLE, PULSE, inBubble } from '../sim/stormfortfight.js';

const RIPPLES = 6;       // seen at once…
const RIPPLE = 0.7;      // …each for this long (s)…
const APART = 0.12;      // …and begun this long after the one before: a fast gun does not strobe
const TEARS = 1.4;       // it tears away in this long…
const FALLING = 1.1;     // …this long after its fort begins to fall
const COMES = 1.5;       // it comes up in this long once its fort is here
const GUTTERS = 120;     // it gutters this far round where the last coil lost stood
const BLUE = 0x5fd0ff, WHITE = 0xcfe4ff;
const SHARE = 0.8, WAVE = 1.6; // how strong each is

const vertexShader = /* glsl */`
uniform float uInside; varying vec3 vAt, vN, vSee;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vAt = position; vN = normalize(normalMatrix * normal); vSee = -p.xyz;
  gl_Position = uInside < 0.5 && dot(vN, normalize(vSee)) < -0.1 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p; // from outside its far side is left out
}`;
const fragmentShader = /* glsl */`
varying vec3 vAt, vN, vSee;
uniform float uTime, uBurst, uShare, uThin; uniform vec4 uPatch; uniform vec3 uTone; uniform vec4 uRipple[${RIPPLES}];
float h(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h(i), h(i + vec3(1, 0, 0)), f.x), mix(h(i + vec3(0, 1, 0)), h(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h(i + vec3(0, 0, 1)), h(i + vec3(1, 0, 1)), f.x), mix(h(i + vec3(0, 1, 1)), h(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
void main() {
  float edge = 1.0 - clamp(abs(dot(normalize(vN), normalize(vSee))), 0.0, 1.0), slow = n(vAt * 0.022 + uTime * 0.12) * 0.65 + n(vAt * 0.06 - uTime * 0.2) * 0.35;
  float vein = 1.0 - smoothstep(0.0, 0.03, abs(slow - 0.5)), l = 0.006 + 0.26 * pow(max(edge, 0.0), 3.6) + 0.03 * vein * (0.25 + edge), ring = 0.0;
  for (int i = 0; i < ${RIPPLES}; i++) if (uRipple[i].w >= 0.0) {
    float d = distance(vAt, uRipple[i].xyz), a = uRipple[i].w;
    ring = max(ring, (1.0 - a) * (0.4 * (1.0 - smoothstep(0.0, 6.0, abs(d - a * 46.0))) + 0.22 * (1.0 - smoothstep(0.0, 26.0, d))));
  }
  l = (l + ring) * (1.0 - 0.45 * uThin * (0.6 + 0.8 * slow));
  if (uPatch.w > 0.0) { // a ragged hole that opens and half closes
    float near = 1.0 - smoothstep(0.0, uPatch.w, distance(vAt, uPatch.xyz) + (slow - 0.5) * 60.0);
    float gap = n(vAt * 0.09 + uTime * 0.5) + 0.35 * (0.5 + 0.5 * sin(uTime * 2.4 + 9.0 * slow));
    l *= 1.0 - near * smoothstep(0.35, 0.6, gap);
    l += near * (0.34 * (1.0 - smoothstep(0.0, 0.04, abs(gap - 0.45))) + 0.05 * step(gap, 0.45));
  }
  if (uBurst > 0.0) {
    float t = n(vAt * 0.016) * 0.8 + n(vAt * 0.07) * 0.2 - uBurst * 1.15 + 0.12;
    if (t < 0.0) discard;
    l = (l + 0.8 * (1.0 - smoothstep(0.0, 0.025, t))) * (1.0 - uBurst);
  }
  gl_FragColor = vec4(uTone * l * uShare, 1.0);
}`;

const _eye = new THREE.Vector3(), _turn = new THREE.Quaternion();

/** A Storm Fort's bubble and its pulse, under `scene`; `calm()`: whether flashes are to be reduced. */
export function createStormBubble(scene, { calm }) {
  let bubble = null, wave = null, shells = [], coils = []; // made as the first Storm Fort comes
  let fort = null, fell = null, came = Infinity, next = 0; // whose it is, or was; since when it falls; since when it is here
  const lost = new Set(), patch = new THREE.Vector4(); // its coils lost so far, and where the last of them stood
  const ripples = Array.from({ length: RIPPLES }, () => ({ at: new THREE.Vector3(), since: -Infinity }));

  function shell(geometry, tone, share) {
    const uniforms = {
      uTime: { value: 0 }, uBurst: { value: 0 }, uShare: { value: share }, uThin: { value: 0 }, uInside: { value: 0 }, uTone: { value: new THREE.Color(tone) },
      uPatch: { value: new THREE.Vector4() }, uRipple: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, 0, -1)) },
    };
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    mesh.name = 'stormbubble';
    mesh.renderOrder = 4;
    scene.add(mesh);
    return mesh;
  }

  /** `boss`'s from now on. */
  function take(boss) {
    fort = boss;
    fell = null;
    came = Infinity;
    coils = boss.parts.filter((p) => p.role === 'stormcoil');
    lost.clear();
    patch.set(0, 0, 0, 0);
    for (const r of ripples) r.since = -Infinity;
    if (bubble) return;
    bubble = shell(new THREE.SphereGeometry(BUBBLE.radius, 96, 64), BLUE, SHARE);
    wave = shell(bubble.geometry, WHITE, WAVE);
    shells = [bubble, wave];
  }

  /** The bubble at `time`: how it comes, wears, tears and goes. */
  function wear(time) {
    const u = bubble.material.uniforms;
    if (fell === null) for (const c of coils) if (!c.alive && !lost.has(c)) {
      lost.add(c);
      const { x, y, z } = _eye.copy(c.mount.offset).setLength(BUBBLE.radius);
      patch.set(x, y, z, GUTTERS);
    }
    const from = fort.ai.burst ?? (fell === null ? Infinity : fell + FALLING), torn = Math.max(0, (time - from) / TEARS);
    bubble.visible = torn < 1 && time > came;
    u.uTime.value = time;
    u.uBurst.value = torn;
    u.uThin.value = lost.size / coils.length;
    u.uPatch.value.copy(patch);
    u.uShare.value = SHARE * Math.min(1, Math.max(0, (time - came) / COMES));
    ripples.forEach((r, i) => {
      const age = (time - r.since) / RIPPLE;
      u.uRipple.value[i].set(r.at.x, r.at.y, r.at.z, age < 1 ? Math.max(0, age) : -1);
    });
  }

  return {
    /** Fire from `from` struck `ship`'s hull at `at`, at `time`: if that came through the bubble it ripples there. */
    struck(ship, from, at, time) {
      if (!fort || ship !== fort || fell !== null || fort.ai.burst !== null || inBubble(fort, from) || time - ripples[(next + RIPPLES - 1) % RIPPLES].since < APART) return;
      const u = segmentSphereHit(from, at, fort.flight.position, BUBBLE.radius);
      if (u === null) return;
      const r = ripples[next];
      next = (next + 1) % RIPPLES;
      r.since = time;
      r.at.lerpVectors(from, at, u).sub(fort.flight.position).applyQuaternion(_turn.copy(fort.flight.quaternion).invert());
    },
    /** All of it for this frame: `boss`'s, or null with no Storm Fort, `lag` seconds before the sim's last step. */
    sync(boss, time, lag) {
      if (boss && boss !== fort) take(boss);
      if (!fort) return;
      if (!boss) fell ??= time;
      else if (!(boss.arrival > 0)) came = Math.min(came, time);
      for (const m of shells) {
        m.position.copy(fort.flight.position);
        m.quaternion.copy(fort.flight.quaternion);
      }
      wear(time);
      const out = boss?.ai.pulse ? ((boss.ai.pulse.t - lag) * PULSE.speed) / BUBBLE.radius : 0; // how far it has gone, as a share
      wave.visible = out > 0 && out < 1;
      wave.scale.setScalar(Math.max(0.05, out));
      wave.material.uniforms.uTime.value = time;
      wave.material.uniforms.uShare.value = WAVE * (1 - out) * (calm() ? 0.5 : 1);
      if (fell !== null && !bubble.visible) fort = null; // it is over
    },
    draw(camera) {
      if (!fort) return;
      _eye.setFromMatrixPosition(camera.matrixWorld);
      for (const m of shells) m.material.uniforms.uInside.value = Number(_eye.distanceTo(m.position) < BUBBLE.radius * m.scale.x);
    },
    dispose() {
      bubble?.geometry.dispose();
      for (const m of shells) { m.removeFromParent(); m.material.dispose(); }
    },
  };
}
