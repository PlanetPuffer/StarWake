// A satellite of theirs over a planet you attack, once you are on its ground (docs/superpowers/specs/2026-12-28-satellite-design.md §7; the fight above: rivalsat.js). Left whole it fires down: a marker
// comes through the clouds over you or a mate of yours, whoever is nearer a target, and the shot lands where that hangs. The marker shot down, that shot is lost; or fly out from under it. It breaks what
// it falls on, theirs too, and after its last it is silent. Over a battle on the ground every other shot is for a vehicle of your army. Broken above, its wreck burns across the sky and comes down by a stand of
// their guns. Its own clock runs from the moment you come out of the clouds, its draws are its own, and it holds nothing up. The world makes the marker and does the harm; drawn: render/satbelow.js.
import { Vector3 } from 'three';
import { RIVAL_SATS, RIVAL_SAT_PLANS } from '../gen/rivalsatplan.js';

/**
 * Its first shot lands `first` s after you come out of the clouds, and one `every` s from then on; by its size, `shots` of them, `reach` round, `harm` to a ship. A marker comes `marks` s before, from `from` over where it hangs, in `down` s,
 * and hangs `hangs` over what it marks or the ground, whichever is higher. The mark is all that lies under it. Its light gathers from `gathers` s before a shot lands till `full` s before it. What stands on the ground takes `breaks`. It never marks a place `apart` or nearer to its last.
 */
export const BELOW = Object.freeze({
  first: 40, every: 40, shots: Object.freeze([3, 4, 5]), reach: Object.freeze([20, 30, 30]), harm: Object.freeze([35, 60, 60]), marks: 10, down: 2.5, from: 300, hangs: 60, gathers: 9, full: 1, breaks: 130, apart: 90,
});
/** s its shot takes to the ground: a shell, a light, a seed; and how long the ring of a seed burns after it, each `every` s so much of its harm. */
export const FLIES = Object.freeze({ hegemony: 1.7, compact: 0.25, bloom: 2.2 });
export const BURNS = Object.freeze({ for: 5, every: 0.5, share: 0.05 });
/** Broken above, it is seen to come `comes` s in and strikes `lands` s in; it takes so many of their guns by its size, the nearest within `takes`; it lies `off` from the first of them, `clear` of anything you need, and is `wide` round; it hurts what is so far `past` its edge, up to so `high`. */
export const WRECK = Object.freeze({ comes: 4, lands: 10, guns: Object.freeze([1, 2, 2]), takes: 170, off: Object.freeze([55, 95]), clear: 70, wide: Object.freeze([14, 19, 24]), past: 12, high: 60 });
const SWAYS = 1.5;                             // units its marker rises and sinks as it hangs
const START = Object.freeze({ near: 260, far: 520 }); // with none of their guns about it falls so far from where you come out
const STILL = 1.5;                             // a vehicle no faster than this stands
const RISES = 14;                              // the ground it falls on lies no more than this out of level

const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const size = (plan) => RIVAL_SATS[plan.side].indexOf(plan);

/** What the ground is told of satellite `c` (rivalsat.js) as you leave the space over it: whole, `spent` with the part it fires down by gone, or broken. */
export const leftAbove = (c) => ({ design: c.plan.design, state: !c.alive ? 'broken' : c.parts.some((p) => p.of === c.plan.fires && !p.alive) ? 'spent' : 'whole' });

/**
 * `left` (leftAbove) as the ground has it. `world`: `{ sim, emit, land (whether there is ground to fall on), marker(at, side) (theirs, made there), gone(ship), spent(ship) (it is broken, unpaid), falls(at, reach, high, harm, breaks) (whoever is under it hurt, and what stands there), lies(at, radius) (its wreck, solid from now on), guns() (theirs that you need not break),
 * needs() (what you must), room(at, radius) (whether nothing stands there), army() (your vehicles in a battle on the ground, or null), done() (whether it is over down here) }`.
 */
export function createSatBelow(world, left, rng) {
  const { sim, emit } = world, plan = RIVAL_SAT_PLANS[left.design], k = size(plan), { side } = plan, shots = left.state === 'whole' ? BELOW.shots[k] : 0, reach = BELOW.reach[k];
  const told = (what, o) => emit({ type: 'satBelow', what, design: plan.design, side, ...o });
  let t = 0, n = 0, mark = null, marker = null, aimed = false, fired = false, lost = null, last = null, burnt = 0, met = false;
  const wreck = left.state === 'broken' ? fallsAt() : null;
  const due = () => BELOW.first + BELOW.every * n - t, settled = () => n >= shots;

  /** Where its wreck comes down, `{ at, radius, guns (it will take), took, down }`: by the nearest stand of their guns that has open ground by it, or on open ground (over a battle always: off the armies' lanes, too far from any gun). Into a sea of cloud it only falls. */
  function fallsAt() {
    const draw = rng.fork('wreck'), from = sim.player.flight.position, radius = WRECK.wide[k], at = new Vector3(), guns = world.guns(), needs = world.needs();
    const fits = (x, z) => {
      at.set(x, sim.terrain.surfaceAt(x, z), z);
      if (Math.max(Math.abs(x), Math.abs(z)) > 1700 || Math.hypot(x - from.x, z - from.z) < 120) return false;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (Math.abs(sim.terrain.surfaceAt(x + dx * radius, z + dz * radius) - at.y) > RISES) return false;
      return needs.every((e) => e.flight.position.distanceTo(at) > WRECK.clear + radius) && world.room(at, radius);
    };
    const near = (a, b) => a.flight.position.distanceToSquared(from) - b.flight.position.distanceToSquared(from);
    if (world.land) {
      for (const g of [...guns].sort(near)) for (let i = 0; i < 12; i++) {
        const a = draw.range(0, 2 * Math.PI), off = draw.range(...WRECK.off), p = g.flight.position;
        if (!fits(p.x + Math.sin(a) * off, p.z + Math.cos(a) * off)) continue;
        const takes = guns.filter((e) => e.flight.position.distanceTo(at) < WRECK.takes).sort((a_, b) => a_.flight.position.distanceToSquared(at) - b.flight.position.distanceToSquared(at)).slice(0, WRECK.guns[k]);
        return { at, radius, guns: takes, took: 0, down: false };
      }
      for (let i = 0; i < 60; i++) {
        const a = draw.range(0, 2 * Math.PI), off = draw.range(START.near, START.far);
        if (fits(from.x + Math.sin(a) * off, from.z + Math.cos(a) * off)) return { at, radius, guns: [], took: 0, down: false };
      }
    }
    const a = draw.range(0, 2 * Math.PI); // far off, behind the land or into the cloud
    return { at: at.set(Math.sin(a) * 2600, sim.terrain.surfaceAt(0, 0) - 60, Math.cos(a) * 2600), radius: 0, guns: [], took: 0, down: false };
  }

  /** Whom shot `n` is for: over a battle, every other one a vehicle of your army that stands still; else you or a mate, whoever is nearest to something you need, or to one of their guns with none of that left. Nobody where the one before this fell: who stays there it leaves be for that turn, and no longer. */
  function choose() {
    const near = (e) => last !== null && n === last.n + 1 && Math.hypot(e.flight.position.x - last.pos.x, e.flight.position.z - last.pos.z) < BELOW.apart, army = world.army();
    if (army && n % 2) {
      const stands = army.filter((e) => e.alive && e.flight.velocity.length() < STILL && !near(e));
      if (stands.length) return { ship: rng.fork(`mark ${n}`).pick(stands), army: true };
    }
    const goals = army ? world.guns() : world.needs();
    let best = null, bestD = Infinity;
    for (const e of [sim.player, ...sim.wing]) {
      if (!e.alive || e.landing || near(e)) continue;
      const d = goals.reduce((min, g) => Math.min(min, g.flight.position.distanceToSquared(e.flight.position)), 1e9);
      if (d < bestD) [best, bestD] = [e, d];
    }
    return best && { ship: best, army: false };
  }
  function letDown() {
    [aimed, fired, lost] = [true, false, null];
    const who = choose();
    if (!who) return;
    const { x, y, z } = who.ship.flight.position, ground = sim.terrain.surfaceAt(x, z);
    mark = { ...who, pos: new Vector3(x, ground, z), high: Math.max(y, ground) + BELOW.hangs };
    marker = world.marker(new Vector3(x, mark.high + BELOW.from, z), side);
    told('marks', { first: n === 0, you: who.ship === sim.player, army: who.army, name: who.ship.callsign ?? null, id: marker.id, pos: mark.pos.clone() });
  }
  function dismiss() {
    if (marker?.alive) world.gone(marker);
    marker = null;
  }
  /** Its marker as it comes down and hangs. */
  function hang(dt) {
    const f = marker.flight, y = mark.high + (1 - smooth((BELOW.marks - due()) / BELOW.down)) * BELOW.from + SWAYS * Math.sin(2 * t);
    f.velocity.set(0, (y - f.position.y) / dt, 0);
    f.position.y = y;
  }
  function land() {
    const { pos, high } = mark;
    last = { pos, t, n };
    burnt = 0;
    world.falls(pos, reach, high, BELOW.harm[k], BELOW.breaks, mark.army ? mark.ship : null);
    told('lands', { pos: pos.clone() });
  }
  /** The ring of a seed goes on burning. */
  function burn() {
    if (side !== 'bloom' || !last || burnt >= BURNS.for / BURNS.every || t - last.t < (burnt + 1) * BURNS.every) return;
    burnt++;
    world.falls(last.pos, reach, last.pos.y + 40, BELOW.harm[k] * BURNS.share, 0, null);
  }
  function stepWreck() {
    if (wreck.down || t < WRECK.lands) return;
    wreck.down = true;
    if (wreck.radius) {
      world.falls(wreck.at, wreck.radius + WRECK.past, wreck.at.y + WRECK.high, BELOW.harm[k], 0, null);
      const took = wreck.guns.filter((g) => g.alive);
      for (const g of took) world.spent(g);
      wreck.took = took.length;
      world.lies(wreck.at, wreck.radius);
    }
    told('struck', { guns: wreck.took, land: wreck.radius > 0, pos: wreck.at.clone() });
  }

  return {
    plan, design: plan.design, side, state: left.state, shots, reach, flies: FLIES[side], wreck,
    /** s since you came out of the clouds. */
    get time() { return t; },
    get left() { return shots - n; },
    /** What it marks now, `{ ship, army, pos (on the ground), high (how high its marker hangs) }`, or null; its marker while that hangs; s till the shot lands, and since the marker was shot down (null: it was not). */
    get mark() { return mark; },
    get marker() { return marker; },
    get due() { return due(); },
    get lost() { return lost === null ? null : t - lost; },
    /** Its last shot that was not lost, `{ pos, at (s since it landed) }`, or null. */
    get landed() { return last && { pos: last.pos, at: t - last.t }; },
    /** How far its light has gathered, 0 to 1. */
    get gathered() { return !mark || lost !== null ? 0 : Math.min(1, Math.max(0, (BELOW.gathers - due()) / (BELOW.gathers - BELOW.full))); },
    step(dt) {
      t += dt;
      if (!met && t >= WRECK.comes) {
        met = true;
        told(wreck ? 'falls' : shots ? 'above' : 'dark', { pos: sim.player.flight.position.clone() });
      }
      if (wreck) stepWreck();
      burn();
      if (settled()) return;
      if (world.done()) { // nothing is left to fight for down here
        dismiss();
        [mark, n] = [null, shots];
        return;
      }
      if (!aimed && due() <= BELOW.marks) letDown();
      if (marker && !marker.alive) {
        marker = null;
        lost = t;
        told('lost', { pos: mark.pos.clone(), flying: fired });
      }
      if (marker) hang(dt);
      if (!fired && mark && lost === null && due() <= FLIES[side]) {
        fired = true;
        told('fires', { pos: mark.pos.clone() });
      }
      if (due() > 0) return;
      dismiss();
      if (mark && lost === null) land();
      [mark, aimed] = [null, false];
      n++;
      if (settled()) told('spent', { pos: sim.player.flight.position.clone() });
    },
  };
}
