// A Storm Fort's bubble, drawn (docs/superpowers/specs/2026-12-25-storm-fort-design.md): a thin shell, bright only at its rim, that
// ripples where fire comes through it, thins with each great coil lost and gutters where the last one stood, and tears as
// the last goes or the fort falls; and the wave of its pulse, the same shell small and white, thrown out from the keep.
// The shell itself: shieldshell.js.
import * as THREE from 'three';
import { THUNDER, storming } from '../sim/stormcloud.js';
import { segmentSphereHit } from '../sim/collision.js';
import { BUBBLE, PULSE, inBubble } from '../sim/stormfortfight.js';
import { RIPPLES, shieldShell } from './shieldshell.js';

const RIPPLE = 0.7;      // each is seen for this long (s)…
const APART = 0.12;      // …and begun this long after the one before: a fast gun does not strobe
const TEARS = 1.4;       // it tears away in this long…
const FALLING = 1.1;     // …this long after its fort begins to fall
const COMES = 1.5;       // it comes up in this long once its fort is here
const GUTS = 0.8;        // its fort spent, it goes out in this long, and comes back in it
const GUTTERS = 120;     // it gutters this far round where the last coil lost stood
const BLUE = 0x5fd0ff, WHITE = 0xcfe4ff;
const SHARE = 0.8, WAVE = 1.6; // how strong each is

const _eye = new THREE.Vector3(), _turn = new THREE.Quaternion();

/** A Storm Fort's bubble and its pulse, under `scene`; `calm()`: whether flashes are to be reduced. */
export function createStormBubble(scene, { calm }) {
  let bubble = null, wave = null, shells = [], coils = []; // made as the first Storm Fort comes
  let fort = null, fell = null, came = Infinity, next = 0; // whose it is, or was; since when it falls; since when it is here
  const lost = new Set(), patch = new THREE.Vector4(); // its coils lost so far, and where the last of them stood
  const ripples = Array.from({ length: RIPPLES }, () => ({ at: new THREE.Vector3(), since: -Infinity }));

  function shell(geometry, tone, share) {
    const mesh = shieldShell(geometry, tone, share);
    mesh.name = 'stormbubble';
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
    const { spent, thunder } = fort.ai, down = spent > 0 ? 1 - Math.min(1, (THUNDER.spent - spent) / GUTS) + Math.max(0, 1 - spent / GUTS) : 1; // spent, it goes out and then comes back
    u.uShare.value = SHARE * Math.min(1, Math.max(0, (time - came) / COMES)) * down * (storming(thunder) ? 0.45 : 1);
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
