// The shield an attack's dropship comes down in over your base (sim/lander.js), drawn: a shell round all of it (shieldshell.js) that ripples
// where it is hit, thins as it wears, gutters where it was last hit once little is left, and tears away as it fails.
import * as THREE from 'three';
import { DROPSHIPS } from '../gen/shipkit/dropships.js';
import { RIPPLES, SHELL_RADIUS, shieldShell } from './shieldshell.js';

const MOST = 4;            // drawn at once: two come down together, the two before them tearing away
const RIPPLE = 0.55;       // a ripple is seen this long (s)…
const APART = 0.09;        // …and begins this long after the one before: a fast gun does not strobe
const TEARS = 1.1;         // it tears away in this long
const COMES = 2;           // it comes up in this long, far off
const GUTTERS = { under: 0.45, wide: 190 }; // with less than this share left it gutters, the wider the less there is
const TONE = 0x5fd0ff, SHARE = 2.2, HITS = 3; // by day, over a pale ground: its hits must stand out
const ROOM = [1.3, 1.55, 1.3]; // how far out of its hull's own box the shell stands, across, up and along

/** The shell of `side`'s, `size` times as large as drawn: its half sizes and its middle, in the ship's frame. */
function fit({ side, size }) {
  const { solids } = DROPSHIPS[side], box = new THREE.Box3();
  for (const [x, y, z, a, b, c] of [...solids.hull, ...solids.flying]) box.expandByPoint(new THREE.Vector3(x - a, y - b, z - c)).expandByPoint(new THREE.Vector3(x + a, y + b, z + c));
  return { half: box.getSize(new THREE.Vector3()).multiplyScalar(0.5).multiply(new THREE.Vector3(...ROOM)).multiplyScalar(size), middle: box.getCenter(new THREE.Vector3()).multiplyScalar(size) };
}
const _p = new THREE.Vector3(), _on = new THREE.Vector3(), _q = new THREE.Quaternion();

/** The shields of the dropships over your base, under `scene`: all made at once, so that none is as its first dropship comes. */
export function createLanderShields(scene) {
  const geometry = new THREE.SphereGeometry(SHELL_RADIUS, 48, 32), fits = {};
  const shells = Array.from({ length: MOST }, () => {
    const mesh = shieldShell(geometry, TONE, SHARE, HITS);
    mesh.name = 'landershield';
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, ship: null, of: null, came: 0, fell: null, next: 0, last: -Infinity, ripples: Array.from({ length: RIPPLES }, () => ({ at: new THREE.Vector3(), since: -Infinity })) };
  });
  /** World point `at` on shell `s`, in its own frame. */
  const onShell = (s, at) => _p.copy(at).sub(s.mesh.position).applyQuaternion(_q.copy(s.mesh.quaternion).invert()).divide(s.mesh.scale);

  function take(ship, time) {
    const s = shells.find((o) => !o.ship);
    if (!s) return;
    Object.assign(s, { ship, of: (fits[`${ship.lander.side} ${ship.lander.size}`] ??= fit(ship.lander)), came: time, fell: null, last: -Infinity });
    s.mesh.scale.copy(s.of.half).divideScalar(SHELL_RADIUS);
    s.mesh.material.uniforms.uPatch.value.set(0, 0, 0, 0);
    for (const r of s.ripples) r.since = -Infinity;
  }
  const leave = (s) => { s.ship = null; s.mesh.visible = false; };

  function wear(s, { mesh }, time, eye) {
    const u = s.mesh.material.uniforms, { dmg } = s.ship, left = s.fell === null ? dmg.shield / dmg.shieldMax : 0;
    s.mesh.visible = true;
    s.mesh.quaternion.copy(mesh.quaternion);
    s.mesh.position.copy(s.of.middle).applyQuaternion(mesh.quaternion).add(mesh.position);
    u.uTime.value = time;
    u.uBurst.value = s.fell === null ? 0 : (time - s.fell) / TEARS;
    u.uThin.value = 1 - left;
    u.uPatch.value.w = GUTTERS.wide * Math.max(0, 1 - left / GUTTERS.under);
    u.uShare.value = SHARE * Math.min(1, (time - s.came) / COMES);
    u.uInside.value = Number(onShell(s, eye).lengthSq() < SHELL_RADIUS ** 2);
    s.ripples.forEach((r, i) => {
      const age = (time - r.since) / RIPPLE;
      u.uRipple.value[i].set(r.at.x, r.at.y, r.at.z, age < 1 ? Math.max(0, age) : -1);
    });
  }

  return {
    /** `ship`'s shield was hit at `at` on its hull, at `time`: where on the shell round it that is. */
    struck(ship, at, time) {
      const s = shells.find((o) => o.ship === ship);
      if (!s) return at;
      const on = onShell(s, at).setLength(SHELL_RADIUS);
      _on.copy(on).multiply(s.mesh.scale).applyQuaternion(s.mesh.quaternion).add(s.mesh.position);
      if (time - s.last < APART) return _on;
      const r = s.ripples[s.next];
      s.next = (s.next + 1) % RIPPLES;
      s.last = r.since = time;
      r.at.copy(on);
      const patch = s.mesh.material.uniforms.uPatch.value;
      if (patch.w === 0) patch.set(r.at.x, r.at.y, r.at.z, 0); // it gutters where it was hit as it wore thin, and stays there
      return _on;
    },
    /** All of them this frame at `time`, seen from `eye`; `entries`, the ships as they are drawn, by id. */
    sync(entries, time, eye) {
      for (const s of shells) if (s.ship && (!entries.has(s.ship.id) || !s.ship.alive || (s.fell !== null && time - s.fell >= TEARS))) leave(s);
      for (const { ship } of entries.values()) if (ship.lander?.shielded && ship.alive && !shells.some((o) => o.ship === ship)) take(ship, time);
      for (const s of shells) {
        if (!s.ship) continue;
        if (!s.ship.lander.shielded) s.fell ??= time;
        wear(s, entries.get(s.ship.id), time, eye);
      }
    },
    dispose() {
      geometry.dispose();
      for (const { mesh } of shells) { mesh.removeFromParent(); mesh.material.dispose(); }
    },
  };
}
