// A Storm Fort's walls and its surge, drawn (docs/superpowers/specs/2026-12-25-storm-fort-design.md) from the sim's own
// state (sim/stormwall.js, sim/stormfortfight.js) with stormlight.js's brush: the rods, models of the ship kit's whose
// masts open; the line that becomes wires; the current that runs out along them, and the steady lightning of a wall that
// is live; the gas that gathers on the rim, and the front it is flung out in.
import * as THREE from 'three';
import { CRADLES, HINGE, STORMFORT, UNIT, mast, rodBlock } from '../gen/warships/stormfort.js';
import { createKit } from '../gen/shipkit/kit.js';
import { SURGE } from '../sim/stormfortfight.js';
import { RODS, WALL, currentAt, newPose, rodPose } from '../sim/stormwall.js';
import { assembleKitShip } from './kitship.js';

const HORNS = [4.8, 3.1, 1.7].flatMap((up) => [[1, up], [-1, up]]).sort((a, b) => b[0] * b[1] - a[0] * a[1]); // where a rod's masts hold the wires, the top one first: [which mast, how far up it]
const MOTORS = [[0, 0.98], [0.86, -0.5], [-0.86, -0.5]]; // on a rod's block
const PAINTS = Object.fromEntries(Object.entries({ ...STORMFORT.look.paints, mark: STORMFORT.look.paints.accent, bar: STORMFORT.look.paints.patch, heat: STORMFORT.look.paints.dark }).map(([k, hex]) => [k, new THREE.Color(hex)])); // the fort's own
const STRAND = 16, HANG = 8;  // the pieces of a strand of lightning between two rods, and of a wire
const STRANDS = 3, CALM = 1;  // a live strand takes a new shape this often a second, and with less motion
const PUFFS = 120, TRAILS = 24, ARCS = 16, ARC = 16; // the surge's front, what trails behind it, the lightning in it
const FADES = 0.5;            // a dead rod is gone over the last this long of its fall (s)

const _u = new THREE.Vector3(), _f = new THREE.Vector3(), _r = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3(), _off = new THREE.Vector3(), _m = new THREE.Matrix4(), _tip = new THREE.Quaternion(), _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0), FLIP = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);

/** Walls and surges under `scene`, their light laid with `brush` (stormlight.js). */
export function createStormWalls(scene, { glow, kink, ribbon, rnd, calm }) {
  const rods = [], line = new Float32Array((STRAND + 1) * 3), pose = newPose();
  let models = null, used = 0;
  const stood = Array.from({ length: RODS }, () => ({ gone: false, open: 0, eye: new THREE.Vector3(), heads: HORNS.map(() => new THREE.Vector3()) }));

  /** The next rod's model: its block and its two masts. */
  function rodModel(palette) {
    if (!models) models = [rodBlock, mast].map((draw) => {
      const k = createKit({ fine: true });
      draw(k);
      return assembleKitShip({ geometry: k.finish(), flames: null, parts: k.parts }, { palette, radius: 1, flame: 1, paints: PAINTS }).hull;
    });
    if (!rods[used]) {
      const [block, arm] = models.map(({ geometry, material }) => () => new THREE.Mesh(geometry, material)), object = new THREE.Group(), masts = [arm(), arm()];
      masts.forEach((m, i) => m.position.set(0, i ? -HINGE : HINGE, 0));
      object.add(block(), ...masts);
      object.name = 'stormrod';
      scene.add(object);
      rods[used] = { object, masts };
    }
    return rods[used++];
  }

  /** Rod `n` of `wall` as it stands `lag` ago, into `stood[n]`: its model, its motors, where its wires are fast. */
  function rod(boss, wall, n, lag) {
    const s = stood[n], fell = wall.dead[n] === null ? 0 : Math.max(0, wall.t - wall.dead[n]), t = Math.max(0, (wall.dead[n] ?? wall.t) - (fell ? 0 : lag));
    rodPose(wall, n, t, pose);
    Object.assign(s, { gone: pose.gone, open: pose.open });
    s.eye.copy(pose.p);
    if (!pose.gone) return;
    const { object, masts } = rodModel(boss.palette);
    if (fell) { // away from the fort, and down
      _off.copy(wall.places[RODS - 1]).sub(wall.places[0]).normalize().setY(-0.9);
      pose.p.addScaledVector(_off, (0.8 + 0.12 * n) * (12 * fell + 7 * fell * fell));
    }
    _f.copy(pose.ahead).negate();
    _r.crossVectors(UP, _f).normalize();
    _u.crossVectors(_f, _r);
    object.visible = true;
    object.position.copy(pose.p);
    object.quaternion.setFromRotationMatrix(_m.makeBasis(_r, _u, _f)).multiply(_tip.setFromEuler(_e.set(fell * (0.35 + 0.12 * n), 0, fell * 0.3)));
    object.scale.setScalar(UNIT * Math.min(1, (WALL.fades - fell) / FADES));
    masts.forEach((m, i) => {
      m.quaternion.setFromAxisAngle(_q.set(1, 0, 0), ((i ? 1 : -1) * (1 - pose.open) * Math.PI) / 2);
      if (i) m.quaternion.multiply(FLIP);
    });
    object.updateMatrixWorld(true);
    s.eye.set(0, 0, 0.9).applyMatrix4(object.matrixWorld);
    HORNS.forEach(([side, up], i) => s.heads[i].set(0, up, 0).applyMatrix4(masts[side > 0 ? 0 : 1].matrixWorld));
    if (pose.burn > 0.02) for (const [x, y] of MOTORS) {
      _p.set(x, y, 1.35).applyMatrix4(object.matrixWorld).toArray(line, 0);
      _p.set(x, y, 1.35 + 3 * pose.burn).applyMatrix4(object.matrixWorld).toArray(line, 3);
      ribbon(line, 0, 1, 1.1, (u) => 0.9 * pose.burn * (1 - u), { most: 4 });
      glow(_p.fromArray(line), 7, 0.8 * pose.burn);
    }
    if (pose.brake > 0.02) for (const x of [0.5, -0.5]) {
      _p.set(x, 0.4, -0.8).applyMatrix4(object.matrixWorld).toArray(line, 0);
      _p.set(x * 2.4, 1, -0.8 - 2 * pose.brake).applyMatrix4(object.matrixWorld).toArray(line, 3);
      ribbon(line, 0, 1, 0.8, (u) => 0.6 * pose.brake * (1 - u), { most: 3 });
    }
  }

  /** A wire from `a` to `b` that hangs by `slack` of its length, as bright as `light`; the current has come `lit` of the way along it. */
  function wire(a, b, slack, light, lit, most = 1.3) {
    const drop = slack * a.distanceTo(b);
    for (let i = 0; i <= HANG; i++) {
      const u = i / HANG;
      _p.lerpVectors(a, b, u);
      _p.y -= drop * 4 * u * (1 - u);
      _p.toArray(line, i * 3);
    }
    ribbon(line, 0, HANG, 0.12, light, { most });
    if (lit > 0) ribbon(line, 0, HANG, 0.3, (u) => 0.9 * Math.min(1, Math.max(0, (lit - u) * 6 + (lit >= 1 ? 1 : 0))), { most: 2.2 });
    if (lit > 0 && lit < 1) glow(_p.lerpVectors(a, b, lit), 9, 0.9);
  }

  /** The live wall between rods `a` and `b`, `full` of its light: gas they breathe out, and lightning from wire to wire that holds its shape a while. */
  function fence(a, b, seed, time, full) {
    for (let i = 0; i < 6; i++) {
      const u = 0.1 + 0.16 * i, v = (0.2 + i * 0.38) % 1;
      _p.lerpVectors(a.heads[0], b.heads[0], u);
      _q.lerpVectors(a.heads[HORNS.length - 1], b.heads[HORNS.length - 1], u);
      glow(_p.lerp(_q, v), 24, 0.15 * full, i / 6);
    }
    const every = calm() ? CALM : STRANDS;
    a.heads.forEach((from, i) => {
      const age = time * every + i / HORNS.length, shape = Math.floor(age), u = age - shape, r = (n) => rnd(seed * 31 + i, shape * 5 + n); // each eases in and out in its turn, so nothing blinks
      const to = b.heads[Math.max(0, Math.min(HORNS.length - 1, i + (r(1) > 0.7 ? 1 : r(1) < 0.3 ? -1 : 0)))];
      from.toArray(line, 0);
      to.toArray(line, STRAND * 3);
      kink(line, 0, STRAND, 0.16, seed * 17 + i + shape * 101);
      ribbon(line, 0, STRAND, 0.12 + 0.25 * r(2) ** 2, full * (0.35 + 0.65 * r(3)) * Math.min(1, u * 5, (1 - u) * 5), { most: 2.4 });
    });
  }

  /** Wall `wall` of `boss`, `lag` seconds before the sim's last step. */
  function wallOf(boss, wall, n0, time, lag) {
    for (let n = 0; n < RODS; n++) rod(boss, wall, n, lag);
    const front = wall.t < wall.end ? currentAt(wall.t) : 0, lit = (n) => Math.min(1, Math.max(0, front - n)), dead = (n) => (wall.dead[n] === null ? 0 : wall.t - wall.dead[n]);
    const loose = (n) => Math.max(dead(n), n ? dead(n - 1) : 0), away = (n) => Math.max(0, 1 - loose(n) / 0.8);
    if (stood[0].gone && away(0) > 0) { // the cable home
      const { p, n } = CRADLES[wall.cradles[0]];
      _q.fromArray(p).addScaledVector(_off.fromArray(n), 0.55).multiplyScalar(UNIT).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
      wire(_q, stood[0].eye, 0.04 + 0.3 * loose(0), 0.45 * away(0), loose(0) ? 0 : lit(0), 2);
    }
    for (let n = 1; n < RODS; n++) {
      const a = stood[n - 1], b = stood[n];
      if (!b.gone || away(n) <= 0) continue;
      if (b.open < 0.02 || !a.gone) { wire(a.eye, b.eye, 0.08, 0.5, 0, 1.6); continue; }
      a.heads.forEach((h, k) => wire(h, b.heads[k], 0.3 * loose(n) + 0.12 * (1 - Math.min(a.open, b.open)), 0.32 * away(n), loose(n) ? 0 : lit(n)));
      if (!loose(n) && lit(n) >= 1) fence(a, b, n0 * RODS + n, time, Math.min(1, (front - n - 1) / 0.4 + 0.3) * Math.min(1, (wall.end - wall.t) / 0.3));
    }
    for (let n = 0; n < RODS; n++) if (!dead(n) && lit(n) > 0) for (const h of stood[n].heads) glow(h, 4, 0.55 * lit(n));
    const hit = wall.lost < RODS ? dead(wall.lost) : 1;
    if (hit < 0.7) glow(stood[wall.lost].eye, 14 + 20 * hit, (calm() ? 0.6 * Math.min(1, hit / 0.14) : 1.2) * (1 - hit / 0.7), 0.4);
  }

  /** The surge `s` of `boss`: gas that heaps up on its rim, then the front it flies out in, thinning, with lightning in it. */
  function surge(boss, s, time, lag) {
    const t = s.t - lag, middle = boss.flight.position, { serial } = s, r = (n) => rnd(serial, n);
    const put = (a, out, y) => _p.set(-Math.sin(a) * out, y, -Math.cos(a) * out).add(middle);
    if (t < 0) {
      const heap = 1 + t / SURGE.spin;
      for (let n = 0; n < PUFFS; n++) glow(put(r(n) * 6.2832 + time * 0.25 * heap, SURGE.rim - 7 * r(n + 900), (r(n + 500) - 0.5) * 18), 10 + 13 * heap, 0.26 * heap * (0.4 + 0.6 * r(n + 700)), r(n + 300));
      return;
    }
    const out = Math.hypot(SURGE.rim, t * SURGE.speed), high = SURGE.thick + SURGE.spreads * t, live = Math.max(0, 1 - (t / SURGE.life) ** 2) * Math.min(1, 0.5 + t * 3);
    const torn = (a) => (Math.sin(a * 5 + serial) * 0.5 + Math.sin(a * 11 + 2) * 0.32 + Math.sin(a * 23 + 5) * 0.2) * (3 + 5 * t); // tongues run ahead of it, and bights hang back
    for (let n = 0; n < PUFFS; n++) {
      const a = ((n + r(n)) / PUFFS) * 6.2832, deep = r(n + 1000) ** 2;
      glow(put(a, out + torn(a) - deep * (10 + 14 * t), (r(n + 2000) - 0.5) * 1.7 * high), (0.55 + 0.35 * r(n + 50)) * (high + 12), 0.28 * live * (1 - 0.5 * deep), r(n + 300));
    }
    for (let n = 0; n < TRAILS; n++) { // what dribbles off after it, and does nothing
      const a = r(n + 6000) * 6.2832;
      glow(put(a, Math.hypot(SURGE.rim, t * SURGE.speed * (0.25 + 0.65 * r(n + 5000))), (r(n + 8000) - 0.5) * 12), 18 + 14 * t, 0.2 * live, r(n));
    }
    const every = calm() ? CALM : STRANDS;
    for (let i = 0; i < ARCS; i++) { // it runs round in the front, from one thick place to the next
      const age = time * every + i / ARCS, shape = Math.floor(age), u = age - shape, w = (n) => rnd(serial * 7 + i, shape * 9 + n), a = ((i + w(1)) / ARCS) * 6.2832, long = 0.3 + 0.2 * w(2);
      for (let k = 0; k <= 4; k++) put(a + (long * k) / 4, out + torn(a + (long * k) / 4) - 4, (w(3 + k) - 0.5) * 1.3 * high).toArray(line, k * (ARC / 4) * 3);
      for (let k = 0; k < 4; k++) kink(line, k * (ARC / 4), ARC / 4, 0.16, serial + i * 5 + shape * 31 + k);
      ribbon(line, 0, ARC, 0.45, live * (0.6 + 0.5 * w(8)) * Math.min(1, u * 5, (1 - u) * 5), { most: 3 });
    }
  }

  return {
    /** All of `boss`'s for this frame (none: null), `lag` seconds before the sim's last step. */
    sync(boss, time, lag) {
      for (const r of rods) r.object.visible = false;
      used = 0;
      if (!boss) return;
      boss.ai.walls.forEach((w, i) => wallOf(boss, w, i, time, lag));
      if (boss.ai.surge) surge(boss, boss.ai.surge, time, lag);
    },
    dispose() {
      for (const r of rods) r.object.removeFromParent();
      for (const m of models ?? []) { m.geometry.dispose(); m.material.dispose(); }
    },
  };
}
