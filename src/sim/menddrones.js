// The small drones that mend an improved capital in a battle (docs/superpowers/specs/2026-12-23-capital-tab-design.md, "A
// third improvement for each part"): three come out of a bay once a gun or a bay is broken, crawl over the hull to it and
// weld, until it stands again at half its hull; then home, for they have the spares for one part a battle. A shot that meets one, or a shell
// that strikes beside it, ends it, for the rest of the battle, and those left take the longer. They are listed in
// `cap.crew` for the view (render/capitalguards.js). What they are at is still down; paid crews (battlerepairs.js) who start
// on it have it. It draws from no stream.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { hullPoint, shipHit } from './boss.js';
import { asIf, atWork, raise } from './battlerepairs.js';
import { BAY, TURRET, dark, silenced } from './capitalraid.js';
import { firedAt } from './capitalflares.js';
import { segmentSphereHit } from './collision.js';
import { bayOpen, depthOf } from './landing.js';

export const DRONES = 3;
/** They crawl this fast (units a second)… */
export const CRAWL = 16;
/** …and all three mend a part in this long. */
export const MEND_TIME = 45;
/** It stands again at this share of its hull… */
export const MEND_SHARE = 0.5;
/** …and they have the spares for so many parts a battle. */
export const MENDS = 1;
/** They start on a part this long after it broke, once its fire has died down. */
export const COOLED = 8;
/** What they mend: its small guns and its bays. Not a terrace battery, which is a crew's work: one is a twentieth of a Bastion's defences, and the enemy's broadside grows with those down. */
const MENDED = Object.freeze(new Set([TURRET, BAY]));
const RING = 14;           // each stands this far from the part's middle, about it
const TRIES = 6, STEP = 25;  // …on the hull no further over or under it than this
const SIZE = 5;            // what a shot must meet
const SHELL = 45;          // a shell that strikes this near one ends it
const CAST = 40;           // the hull under one is felt for from this far over the straight way…
const FAR = 260;           // …or this far, where that is inside it…
const DEEP = 60;           // …to this far under it
const CLIMB = 48;          // it goes up and down steps this fast

const AXIS = Object.freeze([new Vector3(0, 0, 1), new Vector3(1, 0, 0)]);
const _a = new Vector3(), _b = new Vector3(), _n = new Vector3(), _spot = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), ORIGIN = new Vector3();

/** `cap`'s drones in `sim`, `emit` its events: `step(dt)` each step. */
export function createDrones(cap, { sim, emit, newId, mends = MENDS }) {
  const down = new Map(); // by part: how long it has been down
  const felt = new WeakSet(); // the shells that have struck
  let drones = null, at = null, left = 0, mended = 0, look = 0, home = null;

  /** The hull under capital-frame `p`, along `up`, into `p`: where it is met, or `p` as it was. Whether it was met. */
  function settleOn(p, up) {
    for (const over of [CAST, FAR]) { // from inside the hull, from beyond it
      const from = hullPoint(cap, _a.copy(p).addScaledVector(up, over), _a), to = hullPoint(cap, _b.copy(p).addScaledVector(up, -DEEP), _b);
      const t = shipHit(cap, from, to, 0, 1);
      if (t === null) return false;
      if (t === 0) continue;
      p.addScaledVector(up, over - t * (over + DEEP));
      return true;
    }
    return false;
  }

  /** Drone `i`'s place round part `p`, on the hull, in the capital's frame: `{ at, up }`; past the hull's edge there, its next round the ring that is not. */
  function post(p, i) {
    const up = p.mount.normal, { offset } = p.mount, along = AXIS.find((v) => Math.abs(v.dot(up)) < 0.9), at = new Vector3();
    const mouth = p.role === BAY ? cap.plan.bays[p.mount.bay].half : null, ring = mouth ? Math.hypot(mouth[1], mouth[2]) + 3 : RING + p.radius * 0.5; // round a bay, clear of its mouth
    for (let k = 0; k < TRIES; k++) {
      at.copy(along).cross(up).normalize().applyAxisAngle(up, ((i + k / TRIES) * 2 * Math.PI) / DRONES + 0.5).multiplyScalar(ring).add(offset);
      const y = at.dot(up);
      if (settleOn(at, up) && Math.abs(at.dot(up) - y) < STEP) break;
    }
    return { at, up: up.clone() };
  }

  /** The standing bay nearest `offset`, in the capital's frame, or null. */
  function bayBy(offset) {
    const far = (b) => offset.distanceTo(_n.fromArray(b.center));
    return cap.plan.bays.filter((_, i) => bayOpen(cap, i)).reduce((a, b) => (a && far(a) <= far(b) ? a : b), null);
  }

  /** Drone `i`'s place over the mouth of `bay`: `{ at, up }`. */
  function doorstep(bay, i) {
    const up = new Vector3(...bay.open);
    return { at: new Vector3(...bay.center).addScaledVector(up, depthOf(bay) + 1).add(new Vector3(0, bay.half[1] + 5, 10 * (i - 1))), up };
  }

  /** They come out at the bay nearest `p`, over its mouth; or where `p` is with none standing. */
  function comeOut(p) {
    const bay = bayBy(p.mount.offset);
    drones = Array.from({ length: DRONES }, (_, i) => {
      const { at: spot, up } = bay ? doorstep(bay, i) : { at: p.mount.offset.clone(), up: p.mount.normal.clone() };
      const d = { id: newId(), kind: 'drone', alive: true, radius: SIZE, hit: () => lost(d), at: spot, up, way: new Vector3(0, 0, -1), working: false, flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } };
      return d;
    });
    cap.crew.push(...drones);
  }

  /** Whether part `p`, mended, would do its work: a bay brings its fallen section back with it, a small gun whose fire control is down stands there dark. */
  const worthIt = (p) => !(dark(p) || silenced(p)) || asIf(cap, [p], () => !(dark(p) || silenced(p)));

  /** The part they go for next: down, cooled, nobody on it, worth mending, the nearest to them, or to a bay before they are out. */
  function next() {
    const from = drones?.find((d) => d.alive).at;
    let best = null, near = Infinity;
    for (const [p, time] of down) {
      if (time < COOLED) continue;
      const { offset } = p.mount, bay = from ? null : bayBy(offset), d = from ? offset.distanceTo(from) : bay ? offset.distanceTo(_n.fromArray(bay.center)) : 0;
      if (d < near && worthIt(p)) [best, near] = [p, d];
    }
    return best;
  }

  /**
   * Drone `d` a step on its way to its post, then facing `middle`, a part's: whether it is there. Its way is the straight one,
   * `gone` along it, and it keeps to the hull over or under that, going round the ship from one side to the other;
   * from a ring to the spine, with no hull there, it hops.
   */
  function crawl(d, middle, dt) {
    const { from, post: to } = d, length = from.at.distanceTo(to.at), k = length > 0 ? d.gone / length : 1;
    if (d.gone >= length && d.at.distanceTo(to.at) < 0.5) {
      d.way.copy(middle).sub(d.at);
      return true;
    }
    d.up.copy(from.up).applyAxisAngle(d.turn.axis, d.turn.angle * k);
    _spot.lerpVectors(from.at, to.at, k);
    if (k < 1) settleOn(_spot, d.up);
    const gap = d.at.distanceTo(_spot), go = Math.min(gap, CLIMB * dt);
    if (gap > 1e-6) {
      _n.copy(_spot).sub(d.at).divideScalar(gap);
      d.at.addScaledVector(_n, go);
      d.way.lerp(_n, 0.1);
    }
    if (gap < CLIMB * dt * 2) d.gone = Math.min(length, d.gone + CRAWL * dt); // it waits for itself where the hull is steep
    return false;
  }

  /** Drone `d` sets out for its `post`, or stays where it is with none. */
  function send(d, post) {
    d.post = post;
    if (!post) return;
    const from = { at: d.at.clone(), up: d.up.clone() }, axis = from.up.clone().cross(post.up);
    d.turn = { axis: axis.lengthSq() > 1e-6 ? axis.normalize() : new Vector3(0, 0, 1), angle: from.up.angleTo(post.up) };
    Object.assign(d, { from, gone: 0 });
  }

  /** They turn to part `p`, out of a bay if they have yet to come out; or to none. */
  function turnTo(p) {
    at = p;
    left = MEND_TIME * DRONES;
    if (p && !drones) comeOut(p);
    drones?.forEach((d, i) => send(d, p && post(p, i)));
  }

  /** Their work done, they go back to the bay nearest them, another if it breaks as they go, and with none standing wait for one. */
  function goHome() {
    if (home && bayOpen(cap, cap.plan.bays.indexOf(home))) return;
    home = bayBy(drones.find((d) => d.alive).at);
    drones.forEach((d, i) => send(d, home && doorstep(home, i)));
  }

  /** Drone `d` where it stands in the world now. */
  function stand(d) {
    const f = d.flight;
    hullPoint(cap, d.at, f.position);
    f.velocity.copy(cap.flight.velocity);
    _n.copy(d.way).addScaledVector(d.up, -d.way.dot(d.up));
    if (_n.lengthSq() < 1e-6) return;
    f.quaternion.copy(cap.flight.quaternion).multiply(_q.setFromRotationMatrix(_m.lookAt(ORIGIN, _n, d.up)));
  }

  /** Drone `d` is hit. */
  function lost(d) {
    d.alive = false;
    emit({ type: 'explode', pos: d.flight.position.clone(), size: 3, id: d.id, role: 'menddrone', last: mended < mends && drones.every((o) => !o.alive) }); // their work done, they are no loss
  }
  /** What the enemy hits of them this step. */
  function losses(dt) {
    sim.projectiles.forEachActive((b) => {
      if (!firedAt(cap, sim, b)) return;
      _a.copy(b.pos).addScaledVector(b.vel, dt); // where it flies this step: it may stop on the hull under one
      const d = drones.find((o) => o.alive && segmentSphereHit(b.pos, _a, o.flight.position, SIZE + b.radius) !== null);
      if (!d) return;
      lost(d);
      sim.projectiles.kill(b, d.flight.position);
    });
    for (const ships of [sim.capitals, sim.cruisers]) for (const foe of ships) for (const s of foe.volley?.foe === cap ? foe.volley.shells : []) {
      if (s.state !== 'done' || felt.has(s)) continue;
      felt.add(s);
      for (const d of drones) if (d.alive && d.flight.position.distanceTo(s.to) < SHELL) lost(d);
    }
  }

  return {
    step(dt) {
      for (const p of cap.parts) {
        if (p.alive || !MENDED.has(p.role)) down.delete(p);
        else down.set(p, (down.get(p) ?? 0) + dt);
      }
      if (drones?.every((d) => !d.alive)) return;
      if (drones) losses(dt);
      if (drones?.every((d) => !d.alive)) return;
      look -= dt;
      if (mended >= mends) {
        if (look <= 0) {
          look = 1;
          goHome();
        }
        for (const d of drones) {
          if (d.alive && d.post && crawl(d, d.at, dt)) d.alive = false; // in
          stand(d);
        }
        return;
      }
      if (at && !down.has(at)) turnTo(null); // a paid crew has it
      if (look <= 0) {
        look = 1;
        const to = at && worthIt(at) ? at : next(); // its fire control may have gone since
        if (to !== at) turnTo(to);
      }
      for (const d of drones ?? []) {
        if (!d.alive) continue;
        d.working = Boolean(d.post) && crawl(d, at.mount.offset, dt);
        stand(d);
        if (d.working) left -= dt;
      }
      if (!at || left > 0) return;
      if (!worthIt(at)) return turnTo(null); // gone dark at the last
      raise(sim, at, MEND_SHARE, false, emit);
      atWork(cap, [at]);
      emit({ type: 'dronesMended', id: at.id, role: at.role, pos: at.flight.position.clone(), first: ++mended === 1 });
      down.delete(at);
      for (const d of drones) d.working = false;
      turnTo(null);
      look = 0;
    },
  };
}
