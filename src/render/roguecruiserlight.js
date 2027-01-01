// The rogues' cruiser's lightning (sim/roguecruiserguns.js), drawn with the Storm Fort's own light (stormbrush.js): small arcs held between the
// prongs of its opened point, the thin thread that warns where it will strike, the bolt while it burns, once, and the sparks that crawl over the
// hull of whomever it shocked for as long as that lasts. All of it one draw, laid anew each frame, none while there is none of it.
import * as THREE from 'three';
import { NOSE_BORE, PRONGS, UNIT, drawnIn, noseAt, prongEnd } from '../gen/roguecruiserplan.js';
import { FLASH } from '../sim/lineshot.js';
import { AT_YOU, createStormBrush, fork, kink, rnd } from './stormbrush.js';

export const BORE = NOSE_BORE * UNIT; // half as wide as the gap it leaves by, and as anything of it is
const ROOM = 900;                 // quads of it at once
const HAZE = 9;                   // a ribbon's haze is so many times as wide as its thread (stormbrush.js)
const SPANS = 48, SPAN = 13, FINE = 2, PIECES = SPANS * 2 ** FINE; // the bolt: so many straight ways at most, this long, each kinked into 4
const FORKS = 5, TWIG = 8;
const BLUE = [0.34, 0.6, 1.3];   // their haze: bluer than the fort's, which shines in a cloud
const JAG = { bolt: 1.1, end: 0.45, thread: 0.1, rough: 0.27 }; // how far off the straight line its ways end, of its bore, and at its far end, by you; how rough each is
const NOSE = noseAt(1); // where the bolt leaves her, her point all the way out
NOSE.z -= drawnIn(1);
// (the thread past its mark, by which your eye is: so much of its light, come down to from so far short of it, over so far)
const BOLT = { wide: BORE / HAZE, light: 1.15, look: { kind: AT_YOU, most: 3.4 } }, THREAD = { wide: 0.05, beads: 5, look: { kind: AT_YOU, most: 1.8 }, past: 0.05, short: 3, fades: 6 }, FORK = { wide: 0.2, look: { wide1: 0.05, most: 1.8 } };
const JAWS = { wide: 0.13, look: { most: 2.2 } }, HULL = { wide: 0.035, look: { most: 1.8 } };
const EASE = 0.14;                // with flashes reduced it takes this long to come up, and is dimmer
const ARCS = 6, ARC = 8;          // between her prongs, in so many pieces
const SPARKS = 9, POINTS = 40;    // on a shocked hull; the places of it they run between
const BEATS = { thread: 10, jaws: 18, hull: 12 }, CALM = 3; // how often a second each takes another shape; and with less motion

const lessMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _from = new THREE.Vector3(), _to = new THREE.Vector3(), _way = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
const ends = PRONGS.map(() => new THREE.Vector3());

/** Pairs of places on the hull of `mesh` (as it stands in it), some way apart and a little off its skin: POINTS of them, six numbers each. */
function placesOn(mesh, radius) {
  let hull = null;
  mesh.updateMatrixWorld(true);
  mesh.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !(hull?.geometry.attributes.position.count >= o.geometry.attributes.position.count)) hull = o; });
  if (!hull) return null;
  const { position } = hull.geometry.attributes, out = new Float32Array(POINTS * 6), from = new THREE.Matrix4().copy(mesh.matrixWorld).invert().multiply(hull.matrixWorld);
  const size = new THREE.Vector3().setFromMatrixScale(mesh.matrixWorld).x, place = (i, k, v) => v.fromBufferAttribute(position, Math.floor(rnd(i, k) * position.count)).applyMatrix4(from);
  for (let i = 0; i < POINTS; i++) {
    place(i, 0, _a);
    let near = Infinity;
    for (let k = 1; k < 40; k++) { // of some others, the one as far off as a spark should be long
      const off = Math.abs(place(i, k, _p).distanceTo(_a) * size - 0.45 * radius);
      if (off < near) { near = off; _b.copy(_p); }
    }
    _a.multiplyScalar(1.06).toArray(out, i * 6);
    _b.multiplyScalar(1.06).toArray(out, i * 6 + 3);
  }
  return out;
}

/** Where whoever `c` aims its line shot `shot` at is drawn (`poseOf(ship)`); its end, for one at nobody. */
export function aimedAt(c, shot, poseOf) {
  for (let i = 0; i < c.arms.now.length; i++) if (c.arms.now[i].lines.includes(shot)) return poseOf(c.arms.now[i].mark).position;
  return shot.to;
}

/** Under `root`. `poseOf(ship)`: how a ship is drawn, its mesh; `calm()`: whether flashes are to be reduced, for someone who asked for less motion. */
export function createRogueLight(root, { poseOf, calm = () => lessMotion?.matches === true }) {
  const brush = createStormBrush(root, 'rogue lightning', ROOM, BLUE), line = new Float32Array((PIECES + 1 + TWIG + 1) * 3), arc = new Float32Array((ARC + 1) * 3);
  const hulls = new WeakMap();
  let struck = null, serial = 0, bright = 0, tail = 0, mark = 0, long = 0; // the bolt last begun and its number; how bright what is laid is, whether it fades out at its end; of the thread, how far off its mark is and how long it is

  /** How bright the line laid is `u` of the way along it; and a fork off it. */
  const along = (u) => bright * (tail ? Math.min(1, (1 - u) * tail) : 1), dying = (u) => 0.7 * bright * (1 - u);

  const feeling = (u) => bright * THREE.MathUtils.clamp(1 - (u * long + THREAD.short - mark) / THREAD.fades, THREAD.past, 1);

  /** The way from `_from` to `_to` into `line`, its ways' ends off it by up to `jag`, `end` at its far end: how many pieces. */
  function lay(jag, seed, end = jag) {
    long = _way.copy(_to).sub(_from).length();
    const n = THREE.MathUtils.clamp(Math.ceil(long / SPAN), 2, SPANS), step = 2 ** FINE;
    _way.divideScalar(long || 1);
    _x.set(_way.y, -_way.x, 0);
    if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
    _y.crossVectors(_way, _x.normalize());
    for (let i = 0; i <= n; i++) {
      const round = rnd(seed, i) * 2 * Math.PI, off = i === 0 || i === n ? 0 : (jag + ((end - jag) * i) / n) * (0.4 + 0.6 * rnd(seed, i + 100));
      _p.copy(_from).addScaledVector(_way, (long * i) / n).addScaledVector(_x, off * Math.cos(round)).addScaledVector(_y, off * Math.sin(round)).toArray(line, i * step * 3);
    }
    for (let i = 0; i < n; i++) kink(line, i * step, step, JAG.rough * Math.min(1, jag / BORE), seed);
    return n * step;
  }

  /** The end of `shot`'s bolt, into `_to`: in the last of those it struck, or as far as it goes. */
  function endOf(shot, sim) {
    _to.copy(shot.to);
    let far = 0;
    for (let i = -1; i < sim.wing.length; i++) {
      const who = i < 0 ? sim.player : sim.wing[i];
      if (!shot.struck.has(who.id)) continue;
      const at = poseOf(who).position, off = at.distanceToSquared(_from);
      if (off > far) { far = off; _to.copy(at); }
    }
    return far > 0;
  }

  /** `shot` out of the nose of `ship` as it is drawn: its thread while it warns, then the bolt. */
  function lightning(shot, { c, ship: { object, state } }, sim) {
    const soft = calm(), { spec } = shot, { time } = sim;
    _from.copy(NOSE).setZ(NOSE.z + drawnIn(state.act)).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
    if (shot.phase !== 'burn') {
      const held = shot.phase === 'hold' ? 1 - shot.t / spec.hold : 0, come = shot.phase === 'hold' ? 1 : Math.min(1, 3 * (1 - shot.t / spec.follow));
      _to.copy(shot.to);
      const n = lay(BORE * JAG.thread, 7 + Math.floor(time * (soft ? CALM : BEATS.thread)));
      bright = come * (0.4 + 0.6 * held);
      mark = aimedAt(c, shot, poseOf).distanceTo(_from);
      brush.ribbon(line, 0, n, THREAD.wide, feeling, THREAD.look);
      for (let k = 0; k < THREAD.beads; k++) { // sparks that run out along it, the way the bolt will
        const u = (time * (0.7 + 0.6 * held) + k / THREAD.beads) % 1, at = Math.min(n - 1, Math.floor(u * n));
        _a.fromArray(line, at * 3).lerp(_b.fromArray(line, at * 3 + 3), u * n - at);
        brush.glow(_a, BORE * (0.5 + 0.4 * held), 1.1 * feeling(u) * Math.min(1, u * 8, (1 - u) * 8));
      }
      return;
    }
    if (struck !== shot) { struck = shot; serial++; }
    const left = Math.max(0, shot.t / FLASH), seed = serial * 31, met = endOf(shot, sim);
    bright = BOLT.light * left ** 0.5 * (soft ? 0.5 * Math.min(1, (FLASH - shot.t) / EASE) : 1);
    tail = met ? 0 : 5;
    const n = lay(BORE * JAG.bolt, seed, BORE * JAG.end), far = _from.distanceTo(_to);
    brush.ribbon(line, 0, n, BOLT.wide, along, BOLT.look);
    for (let f = 0; f < FORKS; f++) {
      const at = Math.floor(n * (0.12 + (0.8 * (f + rnd(seed, 300 + f))) / FORKS));
      fork(line, at, PIECES + 1, TWIG, Math.min(0.1 * far, BORE * (2 + 2 * rnd(seed, 310 + f))), seed + f * 5);
      brush.ribbon(line, PIECES + 1, TWIG, FORK.wide, dying, FORK.look);
    }
    brush.glow(_from, BORE, 0.7 * bright);
    if (met) brush.glow(_to, BORE, 0.7 * bright);
  }

  /** The arcs between the prongs of `ship`'s point, behind their ends: from somewhere along one to the next, or across to the other side. */
  function jaws({ object, state, gone }, time) {
    if (state.spark < 0.02 || gone.has('prow')) return;
    const beat = Math.floor(time * (calm() ? CALM : BEATS.jaws)), back = drawnIn(state.act);
    let front = Infinity;
    for (let i = 0; i < PRONGS.length; i++) front = Math.min(front, (prongEnd(PRONGS[i], state.parted, ends[i]).z += back));
    for (let k = 0; k < ARCS; k++) {
      const seed = beat * 11 + k, i = k % 4, j = (i + (k < 4 ? 1 : 2)) % 4, up = 0.35 + 0.6 * rnd(seed, 1);
      if (rnd(seed, 2) > 0.25 + 0.75 * state.spark) continue;
      _a.fromArray(PRONGS[i].at).setZ(PRONGS[i].at[2] + back).lerp(ends[i], up).toArray(arc, 0);
      _b.fromArray(PRONGS[j].at).setZ(PRONGS[j].at[2] + back).lerp(ends[j], Math.min(0.97, up + 0.2 * (rnd(seed, 3) - 0.5))).toArray(arc, ARC * 3);
      kink(arc, 0, ARC, 0.26, seed);
      for (let n = 0; n <= ARC; n++) {
        _p.fromArray(arc, n * 3);
        _p.z = Math.max(_p.z, front); // held between them, never before them
        _p.multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position).toArray(arc, n * 3);
      }
      brush.ribbon(arc, 0, ARC, JAWS.wide, state.spark * (0.7 + 0.6 * rnd(seed, 4)), JAWS.look);
    }
  }

  /** The sparks over the hull of `shock.who`, brightest as it bites. */
  function shocked({ who, left, next }, time) {
    const pose = poseOf(who);
    if (!pose.isObject3D) return;
    if (!hulls.has(pose)) hulls.set(pose, placesOn(pose, who.radius));
    const places = hulls.get(pose);
    if (!places) return;
    pose.updateMatrix();
    const beat = Math.floor(time * (calm() ? CALM : BEATS.hull)), light = Math.min(1, left * 5) * (0.75 + 0.5 * Math.max(0, 1 - 6 * next));
    for (let k = 0; k < SPARKS; k++) {
      const seed = beat * 13 + k + who.id * 101, at = Math.floor(rnd(seed, 1) * POINTS) * 6;
      _a.fromArray(places, at).applyMatrix4(pose.matrix).toArray(arc, 0);
      _b.fromArray(places, at + 3).applyMatrix4(pose.matrix).toArray(arc, ARC * 3);
      kink(arc, 0, ARC, 0.22, seed);
      brush.ribbon(arc, 0, ARC, HULL.wide, light * (0.6 + 0.7 * rnd(seed, 2)), HULL.look);
    }
  }

  return {
    /** Lay what there is of it now: `ships`, the cruisers drawn, by id, each `{ c, ship }`. */
    sync(sim, ships) {
      brush.begin();
      for (const drawn of ships.values()) {
        const { c, ship } = drawn;
        if (!c.rogue || !c.alive || !c.arms) continue;
        jaws(ship, sim.time);
        for (let i = 0; i < c.arms.lines.length; i++) if (c.arms.lines[i].spec.storm) lightning(c.arms.lines[i], drawn, sim);
      }
      for (let i = 0; i < sim.shocks.length; i++) shocked(sim.shocks[i], sim.time);
      brush.end(sim.time);
    },
    ready: brush.ready, draw: brush.draw,
    dispose: brush.dispose,
  };
}
