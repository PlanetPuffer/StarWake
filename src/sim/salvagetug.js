// The small tug an improved capital keeps (docs/superpowers/specs/2026-12-23-capital-tab-design.md, "A third improvement for
// each part"): it flies out of a bay, takes hold of a wreck near the ship and brings it home, for credits. A piece of each
// machine that falls near waits for it, the last few of them, a minute each: drawn as the wreck's own chunk (see
// render/wreckage.js), solid to nothing and known to nothing else, so no ship that lives on wrecks goes short. Nothing hurts
// the tug. It is listed in `cap.crew` for the view (render/capitalguards.js) while it is out. It draws from no stream.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { hullPoint, shipHit, toLocal } from './boss.js';
import { openDoor } from './capitaldoors.js';
import { firedAt } from './capitalflares.js';
import { segmentSphereHit } from './collision.js';
import { bayOpen, depthOf } from './landing.js';
import { HULK_DRAG, HULK_FADE, HULK_FILL, HULK_MOMENTUM, createHulk, hulkRadius } from './wreck.js';

/** A piece of a wreck waits when its ship fell this near the ship… */
export const WRECK_NEAR = 900;
/** …this long (seconds), so many at once: past it the oldest shrinks away. */
export const WRECK_WAIT = 60;
export const WRECKS_MOST = 3;
/** Its speed, and how long it takes to take hold of one. */
export const TUG_SPEED = 45;
export const TAKE_TIME = 1.5;
/** It gives one up it cannot come to in this long. */
export const GIVE_UP = 40;
/** It leaves this long after a sector's first wreck, or after it was last home. */
export const TUG_REST = 4;
/** An old ship of yours pays nobody: its crews patch it with the wreck (`home`, oldship.js); and yours is the fire that ends its tug, once it has taken this much before the sector grows hulls. */
export const TUG_HULL = 40;
/** What a wreck pays, in credits: a tenth of what a sector pays by itself, over the three or four it brings home… */
export const SALVAGE_PAY = 30;
/** …and never more, all told, than this share of what the sector has paid so far: its score and chips, and… */
export const SALVAGE_MOST = 0.2;
/** …what clearing it pays (run.js SECTOR_CREDITS). */
export const CLEARING = 100;

const TUG_SIZE = 7;        // what a shot at it must meet
const CLAWS = 8.5;         // a wreck's edge is held this far ahead of its middle
const PAD = 9;             // its way keeps this clear of a hull
const OUT = 150;           // it goes this far straight out of a bay before it turns
const BESIDE = 260;        // …or this far to one side of the ship, to come round it
const TURN = 2.2;          // how fast it comes round to its way (per second)
const NEAR = 4;            // it is there, this near
const LEAST = 1.8;         // the smallest a piece waits as…
const SEEN = 3;            // …and is drawn as, `grown` to it: a small fighter's is a sliver in its claws
const MOST = 4.5;          // …and the largest it takes hold of

const _to = new Vector3(), _a = new Vector3(), _b = new Vector3(), _m = new Matrix4(), _q = new Quaternion(), ORIGIN = new Vector3(), UP = new Vector3(0, 1, 0);

/** `cap`'s tug in `sim`, `emit` its events: `fell(ship, wreck)` for each ship destroyed, `step(dt)` each step. `home()`: an old ship's of yours has brought a wreck in. */
export function createTug(cap, { sim, emit, newId, home = null }) {
  const waiting = []; // oldest first
  let tug = null, rest = TUG_REST, homes = 0, paid = 0;
  const from = sim.score;

  const mouth = (bay, out, into) => {
    const b = cap.plan.bays[bay], k = depthOf(b) + out;
    return hullPoint(cap, into.set(b.center[0] + b.open[0] * k, b.center[1] + b.open[1] * k, b.center[2] + b.open[2] * k), into);
  };
  const open = (bay) => bayOpen(cap, bay) && sim.player.landing?.bay !== cap.plan.bays[bay]; // you have the one you are in to yourself
  const rocks = [sim.asteroids, sim.wreckHulks, sim.derelictHulks.flatMap((d) => d.spheres)];
  const hullIn = (from, to, pad = PAD) => sim.solidHulls.some((h) => shipHit(h, from, to, pad, 1) !== null);
  /** Whether it may fly straight from `from` to `to`: no hull (within `pad`) and no rock in its way. */
  const clear = (from, to, pad) => !hullIn(from, to, pad) && rocks.every((list) => list.every((r) => !r.alive || segmentSphereHit(from, to, r.pos, r.radius + PAD) === null))
    && sim.greatPieces.every((p) => segmentSphereHit(from, to, p.pos, p.reach + PAD) === null || p.spheres.every((s) => segmentSphereHit(from, to, s.pos, s.radius + PAD) === null));
  /** The standing bay nearest `pos` whose mouth it can fly to straight from there, `pad` clear of a hull, or -1. */
  function bayFor(pos, pad) {
    let best = -1, near = Infinity;
    cap.plan.bays.forEach((_, i) => {
      if (!open(i)) return;
      const d = mouth(i, OUT, _a).distanceTo(pos);
      if (d < near && clear(_a, pos, pad)) [best, near] = [i, d];
    });
    return best;
  }

  /** A point of the ship's own space beside it, from which it can fly straight to a bay, when none can be reached from `pos`; or null. */
  function besideFrom(pos) {
    const at = toLocal(cap, pos, new Vector3());
    for (const flank of at.x < 0 ? [-1, 1] : [1, -1]) {
      const beside = at.clone().setX(flank * BESIDE), there = hullPoint(cap, beside, new Vector3());
      if (clear(pos, there, 0) && bayFor(there) >= 0) return beside;
    }
    return null;
  }

  /** Out of rock `r`, which came in its way since it set out: it slides round it. */
  function goRound(r) {
    const { position } = tug.flight, reach = r.radius + PAD;
    if (r.alive && position.distanceToSquared(r.pos) < reach * reach) position.sub(r.pos).setLength(reach).add(r.pos);
  }
  /** It heads for `to`, at `share` of its speed, keeping pace with it where it moves, as a bay does as its ship turns: whether it is there. */
  function fly(to, dt, share = 1) {
    const { kept } = tug, f = tug.flight;
    if (kept.phase === tug.phase) kept.pace.copy(to).sub(kept.to).divideScalar(dt).sub(cap.flight.velocity).clampLength(0, TUG_SPEED);
    else kept.pace.set(0, 0, 0); // it has only now turned to it
    kept.phase = tug.phase;
    kept.to.copy(to);
    const gap = _to.copy(to).sub(f.position).length();
    const pace = Math.min(TUG_SPEED * share, 6 + gap);
    _to.multiplyScalar(pace / Math.max(gap, 1e-6));
    tug.go.lerp(_to, 1 - Math.exp(-TURN * dt));
    if (gap < 30) tug.go.lerp(_to, 0.2); // close in, no wide turns
    f.velocity.copy(tug.go).add(cap.flight.velocity).add(kept.pace);
    f.position.addScaledVector(f.velocity, dt);
    for (const list of rocks) for (const r of list) goRound(r);
    return gap < NEAR;
  }
  /** Its nose comes round to `way`. */
  function face(way, dt) {
    if (way.lengthSq() < 1e-4) return;
    _m.lookAt(ORIGIN, way, _b.copy(UP).applyQuaternion(cap.flight.quaternion));
    tug.flight.quaternion.slerp(_q.setFromRotationMatrix(_m), 1 - Math.exp(-TURN * dt));
  }

  function leave(wreck, bay) {
    tug = { id: newId(), kind: 'tug', alive: true, radius: TUG_SIZE, hull: TUG_HULL, ...(home && { hit: takes }), wreck, bay, phase: 'out', t: 0, go: new Vector3(), kept: { phase: null, to: new Vector3(), pace: new Vector3() }, flight: { position: mouth(bay, -depthOf(cap.plan.bays[bay]), new Vector3()), quaternion: new Quaternion(), velocity: new Vector3() } };
    face(_to.fromArray(cap.plan.bays[bay].open).applyQuaternion(cap.flight.quaternion), 1e3);
    wreck.life = Infinity; // it waits for the tug now, however long
    cap.crew.push(tug);
  }

  const phases = {
    out: (dt) => {
      openDoor(cap, tug.bay);
      if (fly(mouth(tug.bay, OUT, _a), dt)) tug.phase = 'reach';
      face(tug.go, dt);
    },
    reach: (dt) => {
      const { pos, radius } = tug.wreck, off = _a.copy(tug.flight.position).sub(pos).setLength(CLAWS + radius).add(pos);
      if (fly(off, dt)) Object.assign(tug, { phase: 'take', t: 0 });
      face(_to.copy(pos).sub(tug.flight.position), dt);
      if ((tug.t += dt) >= GIVE_UP) tug.wreck.life = HULK_FADE; // something is in the way there
      if (tug.wreck.life < Infinity) tug.phase = 'choose'; // home without it
    },
    take: (dt) => {
      const { pos, radius, vel } = tug.wreck, off = _a.copy(tug.flight.position).sub(pos).setLength(CLAWS + radius).add(pos);
      vel.lerp(cap.flight.velocity, 0.1);
      fly(off, dt, 0.4);
      face(_to.copy(pos).sub(tug.flight.position), dt);
      if ((tug.t += dt) >= TAKE_TIME) Object.assign(tug, { phase: 'choose', held: tug.wreck.life === Infinity });
    },
    choose: (dt) => { // its way home from here: straight to a bay, or, the ship itself being between, out to one side of it first
      const { position, velocity } = tug.flight;
      tug.kept.phase = null; // whatever it flew to is not what it flies to next
      let bay = bayFor(position);
      if (bay < 0) bay = bayFor(position, 0); // it may stand close to the hull
      const beside = bay < 0 ? besideFrom(position) : null;
      if (bay >= 0 || beside) Object.assign(tug, { bay, beside, phase: beside ? 'round' : 'back' });
      else position.addScaledVector(velocity.copy(cap.flight.velocity), dt); // none now: it waits
    },
    round: (dt) => { // the ship is between it and every bay: out to one side first
      if (fly(hullPoint(cap, tug.beside, _a), dt)) tug.phase = 'choose';
      face(tug.go, dt);
    },
    back: (dt) => {
      if (!open(tug.bay)) tug.phase = 'choose'; // that bay is gone, or yours now: another
      else if (fly(mouth(tug.bay, OUT, _a), dt)) tug.phase = 'in';
      face(tug.go, dt);
    },
    in: (dt) => {
      openDoor(cap, tug.bay);
      const there = fly(mouth(tug.bay, -depthOf(cap.plan.bays[tug.bay]), _a), dt, 0.8);
      face(tug.go, dt);
      if (!open(tug.bay)) tug.phase = 'away';
      else if (there) land();
    },
    away: (dt) => { // the bay went as it was coming in, or you came to it: out again, for another
      if (fly(mouth(tug.bay, OUT, _a), dt)) tug.phase = 'choose';
      face(tug.go, dt);
    },
  };

  /** It is home, with a wreck or without. */
  function land() {
    if (tug.held) paidFor();
    tug.alive = false;
    tug = null;
    rest = TUG_REST;
  }
  /** Its wreck is sold. */
  function paidFor() {
    if (home) {
      drop(tug.wreck);
      home();
      return;
    }
    const own = (sim.score - from) / 10 + sim.chips - paid + CLEARING, credits = Math.min(SALVAGE_PAY, Math.floor(SALVAGE_MOST * own) - paid);
    drop(tug.wreck);
    sim.chips += credits;
    paid += credits;
    if (credits > 0) emit({ type: 'salvaged', id: cap.id, pos: tug.flight.position.clone(), credits, first: ++homes === 1 });
  }
  /** Wreck `w` is gone. */
  function drop(w) {
    w.alive = false;
    waiting.splice(waiting.indexOf(w), 1);
  }

  /** What of your fire meets an old ship's tug this step: spent on it, it drops what it holds. */
  function shotAt(dt) {
    sim.projectiles.forEachActive((b) => {
      if (!tug || !firedAt(cap, sim, b) || segmentSphereHit(b.pos, _b.copy(b.pos).addScaledVector(b.vel, dt), tug.flight.position, TUG_SIZE + b.radius) === null) return;
      takes(b);
      sim.projectiles.kill(b, _b);
    });
  }
  /** The tug takes `shot`. */
  function takes(shot) {
    if (tug && (tug.hull -= shot.damage / (shot.owner === 'enemy' ? sim.difficulty.damage : sim.difficulty.hull)) <= 0) end();
  }
  /** The tug is shot down, and what it was bringing fades. */
  function end() {
    tug.wreck.life = Math.min(tug.wreck.life, HULK_FADE);
    tug.alive = false;
    emit({ type: 'explode', pos: tug.flight.position.clone(), size: 5, id: tug.id, role: 'tug', first: true });
    tug = null;
    rest = Infinity; // its only one
  }

  return {
    /** Ship `ship` fell, breaking up as `wreck` (see the world's breakUp): the largest loose piece of a machine near enough that the tug can hold waits. */
    fell(ship, wreck) {
      const loose = (wreck?.stays ? [] : wreck?.cells ?? []).filter((c) => !c.hulk && c.reach > 0 && c.reach * HULK_FILL <= MOST);
      if (loose.length === 0 || loose.some((c) => c.salvage) || ship.mount || ship.palette?.finish === 'flesh') return;
      const cell = loose.reduce((a, b) => (b.reach > a.reach ? b : a)), pos = cell.center.clone().applyQuaternion(wreck.quaternion).add(ship.flight.position);
      if (pos.distanceTo(cap.flight.position) > WRECK_NEAR || hullIn(pos, pos)) return;
      const own = cell.reach * HULK_FILL, radius = Math.max(LEAST, own);
      cell.salvage = Object.assign(createHulk({ pos, vel: wreck.velocity.clone().multiplyScalar(HULK_MOMENTUM), radius, life: WRECK_WAIT, side: ship.side }), { grown: Math.max(SEEN, own) / own });
      waiting.push(cell.salvage);
      const free = waiting.filter((w) => w !== tug?.wreck);
      for (const w of free.slice(0, Math.max(0, waiting.length - WRECKS_MOST))) w.life = Math.min(w.life, HULK_FADE);
    },
    step(dt) {
      const drag = Math.exp(-HULK_DRAG * dt);
      for (let i = waiting.length - 1; i >= 0; i--) {
        const w = waiting[i];
        if ((w.life -= dt) <= 0) { drop(w); continue; }
        w.pos.addScaledVector(w.vel, dt);
        w.vel.multiplyScalar(drag);
        if (!(tug?.held && w === tug.wreck) && hullIn(w.pos, w.pos)) w.life = Math.min(w.life, HULK_FADE); // a hull is upon it
        w.radius = hulkRadius(w);
      }
      if (!tug) {
        if (waiting.length === 0 || (rest -= dt) > 0) return;
        rest = 1; // it looks again in a second
        const near = waiting.filter((w) => w.life > HULK_FADE).sort((a, b) => a.pos.distanceTo(cap.flight.position) - b.pos.distanceTo(cap.flight.position));
        for (const w of near) {
          const bay = bayFor(w.pos);
          if (bay >= 0) return leave(w, bay);
        }
        return;
      }
      if (home) shotAt(dt);
      if (!tug) return;
      phases[tug.phase](dt);
      if (!tug?.held) return;
      const { flight: f, wreck: w } = tug;
      w.pos.set(0, 0, -(CLAWS + w.radius)).applyQuaternion(f.quaternion).add(f.position);
      w.vel.set(0, 0, 0);
    },
    /** The ship falls: the tug is lost with it, and its wrecks go. */
    lost() {
      for (const w of waiting) w.life = Math.min(w.life, HULK_FADE);
      if (tug) emit({ type: 'explode', pos: tug.flight.position.clone(), size: 5, id: tug.id, role: 'tug' });
      tug = null;
    },
  };
}
