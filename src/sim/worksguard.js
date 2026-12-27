// The Forks and Anvils that hold a gas giant's works (the Organ's guards: organwave.js, roles `fork` and `anvil` in ai.js): they
// hang in a rack under the stern of every works (gen/gasworks.js RACK), and ride down its rails in place of a group of the
// surface's fliers, every other one: a few as you come, and the works you hit first lets go all of its own at once. An
// Anvil stands by its works, between it and whoever it is on; a Fork flies rounds from works to works till somebody
// comes near or the works are hit, then comes for them.
import { Vector3 } from 'three';
import { RACK, UNIT } from '../gen/gasworks.js';
import { createMount } from './boss.js';
import { RIDE, ride } from './organwave.js';

/** Every other group of the fliers is of guards, while any hangs, this many together: about as many as another group is. */
export const WORKS_GUARDS = 2;
/** And a whole rack let go at once stands for one group. */
export const WORKS_RACK = RACK.hooks.length;
/** No more Anvils come while this many fly, but off the works that is hit: they are slow, and would fill the sky by works nobody is at. */
export const ANVILS_OUT = 2;
/** An Anvil holds this far out from its works' middle toward whoever it is on, this far over the works, or over them where they are higher, but no higher than `most` over it. */
const POST = Object.freeze({ out: 205, over: 35, most: 130 });
/** A Fork's round: seconds of it at the most, how wide of a works and how high over it he goes, and that near he turns for the next; anybody this near him ends it. */
const ROUND = Object.freeze({ secs: 24, wide: 165, over: 45, there: 80, sees: 420 });
/** Whoever last hurt a works' targets or guards is gone for by its guards for so long. */
export const AVENGED = 6;

/** Somebody of `id` has hurt what is on works `w`, or one of its guards, at `time`. */
export function hurtOn(w, id, time) {
  w.hurt.by = id;
  w.hurt.at = time;
}

/**
 * The guards of `works` (gasgiant.js createWorks `all`, each with its `hung`: whether each hook of its rack still holds one). `io`: `you`, a flight;
 * `guard(role, works, pos)` a new one hung at `pos` of its works; `emit(what, pos, more)`. `due()`: the next group
 * of fliers is of these, and `send()` lets it go. `call(w)`: works `w` is hit; `answer(room)` then lets go of all it has left, as fast as there is
 * `room` for them, and returns how many went.
 */
export function createWorksGuard(works, io) {
  const riders = [], anvils = [];
  let turn = true, called = null;
  /** The hook of `w` whose guard goes next, the heaviest that may; -1 with none. */
  const nextOf = (w) => {
    const heavy = RACK.hooks.findIndex((h, k) => h.role === 'anvil' && w.hung[k]);
    return heavy >= 0 && anvils.filter((g) => g.alive).length < ANVILS_OUT ? heavy : RACK.hooks.findIndex((h, k) => h.role !== 'anvil' && w.hung[k]);
  };
  function letGo(w, k) {
    const { role, at } = RACK.hooks[k], pos = at.map((v) => v * UNIT), g = io.guard(role, w, pos);
    w.hung[k] = false;
    g.mount = createMount(w, { kind: 'rail', pos, normal: [0, 0, 1] }); // its nose out from the deck
    Object.assign(g.mount, { vel: new Vector3(), clear: Infinity }); // it can be hit from the moment it leaves its hook
    Object.assign(g.ai, { holds: w, ride: 0, rounds: role === 'fork' && !called ? ROUND.secs : 0, next: works.indexOf(w) });
    g.ai.way.set((Math.sign(at[0]) || 1) * RIDE.wide[role] * 0.6, -0.12, 1).normalize();
    riders.push(g);
    if (role === 'anvil') anvils.push(g);
    io.emit('wave', g.flight.position.clone(), { id: w.id });
  }
  /** One off the rack nearest you that has one to go. */
  function sendOne() {
    let best = null, bestD = Infinity;
    for (const w of works) {
      const d = nextOf(w) >= 0 ? w.flight.position.distanceToSquared(io.you.position) : Infinity;
      if (d < bestD) [best, bestD] = [w, d];
    }
    if (best) letGo(best, nextOf(best));
  }
  return {
    get called() { return called !== null; },
    did: [], // what they do that is heard, each step (ai.js anvilGuns)
    due: () => turn && works.some((w) => nextOf(w) >= 0),
    send() {
      turn = false;
      for (let k = 0; k < WORKS_GUARDS; k++) sendOne();
    },
    /** Another group has gone: it is their turn again. */
    passed() { turn = true; },
    /** The first of the works to be hit calls them, and no Fork flies rounds any more. */
    call(w) {
      called = w;
      io.emit('called', w.flight.position.clone(), { id: w.id });
    },
    answer(room) {
      let n = 0;
      for (let k = 0; called && k < called.hung.length && n < room; k++) if (called.hung[k]) { letGo(called, k); n++; }
      return n;
    },
    /** Those on their rails a step on. */
    step(dt) {
      for (let i = riders.length - 1; i >= 0; i--) {
        const g = riders[i];
        if (g.alive) ride(g, g.mount.host, dt, RACK.down * UNIT);
        if (!g.alive || !g.mount) riders.splice(i, 1);
      }
      for (const { what, pos, who } of this.did) io.emit(what, pos, {}, who);
      this.did.length = 0;
    },
  };
}

const _to = new Vector3();
/** The works guard `ship` is to hold: its own while a target stands on it, else the nearest with one; null with none left, and it flies free. */
function held(ship) {
  const { ai } = ship;
  if (ai.holds && !ai.holds.targets.some((e) => e.alive)) {
    let bestD = Infinity, best = null;
    for (const w of ai.holds.all) {
      const d = w.targets.some((e) => e.alive) ? w.flight.position.distanceToSquared(ship.flight.position) : Infinity;
      if (d < bestD) [best, bestD] = [w, d];
    }
    ai.holds = best;
  }
  return ai.holds;
}

/** Where Anvil `ship` stands, `t` (a flight) being whom it is on: between its works and them, into `out`. False when it holds none. */
export function postOf(ship, t, out) {
  const w = held(ship);
  if (!w) return false;
  const at = w.flight.position;
  out.copy(t.position).sub(at).setY(0);
  if (out.lengthSq() < 1) out.set(0, 0, 1);
  out.setLength(POST.out).add(at);
  out.y = Math.min(Math.max(at.y, t.position.y) + POST.over, at.y + POST.most);
  return true;
}

/** Fork `ship`'s round a step on: the way to fly, into `out`; false once it is over, for the works are called, its time is up, or `t` (a flight), whom it is on, is near. */
export function roundOf(ship, sim, t, dt, out) {
  const { ai } = ship;
  if (!(ai.rounds > 0)) return false;
  ai.rounds -= dt;
  if (sim.worksGuard.called || t.position.distanceTo(ship.flight.position) < ROUND.sees) ai.rounds = 0;
  if (!(ai.rounds > 0)) return false;
  const works = sim.works;
  for (let k = 0; k < 2; k++) {
    const { position } = works[ai.next % works.length].flight, { position: after } = works[(ai.next + 1) % works.length].flight;
    _to.copy(after).sub(position).setY(0).normalize(); // wide of it, on the side he goes on by
    out.set(position.x - _to.z * ROUND.wide, position.y + ROUND.over, position.z + _to.x * ROUND.wide);
    if (out.distanceTo(ship.flight.position) > ROUND.there) break;
    ai.next++;
  }
  return true;
}
