// The Carrier's flight deck (docs/superpowers/specs/2026-12-24-warship-bosses-design.md, §5, and the owner's word of 25
// December): the fighters standing on it are its first stage's strikes. Each is a fighter like any other, `berth`ed: pinned
// to the deck, not flying or firing, shot by anything. For a strike two roll to the catapults while the deck's lamps run,
// and are thrown off the bow; their places stay empty. With none left standing the two lifts bring two more up. When the
// fore deck goes, what still stands stays there. Its numbers are STRIKE; where they stand is the hull's plan (`deck`).
import { Quaternion, Vector3 } from 'three';
import { hullPoint, stageOf } from './boss.js';

/** `every`: seconds between strikes, the first after `first`; `most` flying; `taxi` to roll to the catapults (the lamps run over its last `tell`), `throw` down them, `rise` up a lift. */
export const STRIKE = Object.freeze({ every: 9, first: 4, most: 6, taxi: 3, tell: 2, throw: 1.2, rise: 2, leaves: 90 });

const UP = new Vector3(0, 1, 0);
const _a = new Vector3(), _b = new Vector3(), _turn = new Quaternion(), _was = new Vector3();

/** Its deck's state: seconds to its next strike. */
export const createDeck = () => ({ next: STRIKE.first });

/** A berth at `at` (its own frame), heading `yaw`, in `mode`: 'parked', 'rise', 'roll' or 'throw'. */
const berthAt = (host, at, yaw, mode, more) => ({ host, at: new Vector3(...at), yaw, mode, t: 0, ...more });

/** Stands a fighter on every place on `host`'s deck, as it arrives. `spawn(at, heading)`: a new fighter of its, or null with no room. */
export function parkCraft(host, spawn) {
  for (const [x, y, z, yaw] of host.plan.deck.spots) {
    const craft = spawn();
    if (!craft) return;
    craft.berth = berthAt(host, [x, y, z], yaw, 'parked');
    pinCraft(craft, 0);
  }
}

/** The fighters standing or moving on `host`'s deck. */
export const berthed = (sim, host) => sim.enemies.filter((e) => e.alive && e.berth?.host === host);

/** Pins `craft` where its berth has it, moving as the deck does. */
function pinCraft(craft, dt) {
  const { berth } = craft, host = berth.host, f = craft.flight;
  _was.copy(f.position);
  hullPoint(host, berth.at, f.position);
  if (dt > 0) f.velocity.copy(f.position).sub(_was).divideScalar(dt);
  else f.velocity.copy(host.flight.velocity);
  f.quaternion.copy(host.flight.quaternion).multiply(_turn.setFromAxisAngle(UP, berth.yaw));
}

/** `berth` a step along its move from `from` to `to` over `dur` seconds, `ease` of how far by how long; whether it is there. */
function move(berth, dt, ease) {
  berth.t = Math.min(berth.dur, berth.t + dt);
  berth.at.lerpVectors(berth.from, berth.to, ease(berth.t / berth.dur));
  return berth.t >= berth.dur;
}
const smooth = (k) => k * k * (3 - 2 * k);
const thrown = (k) => k * k;

/** Seconds till the next pair is thrown, while one rolls or is about to; else Infinity (for the deck's lamps). */
export function strikeIn(sim, host) {
  let due = Infinity;
  for (const e of sim.enemies) {
    const b = e.alive && e.berth?.host === host ? e.berth : null;
    if (b?.mode === 'roll') due = Math.min(due, b.dur - b.t);
    else if (b?.mode === 'throw') due = 0;
  }
  return due;
}

/**
 * `host`'s deck a step on. `spawn()` stands a new fighter (a lift's), `launched(craft)` hands one that has left the deck
 * to its own controls.
 */
export function stepDeck(host, sim, dt, { spawn, launched }) {
  const deck = host.deck, { spots, lifts, catapults, bow } = host.plan.deck, on = berthed(sim, host), open = stageOf(host) === 1;
  for (const craft of on) {
    const b = craft.berth;
    if (!open && b.mode === 'roll') b.mode = 'parked'; // the catapults are gone: it stands where it got to
    if (!open && b.mode === 'throw') { release(craft, launched); continue; }
    if (b.mode === 'rise' && move(b, dt, smooth)) b.mode = 'parked';
    else if (b.mode === 'roll') {
      b.yaw += -b.yaw * Math.min(1, dt * 2);
      if (move(b, dt, smooth)) Object.assign(b, { mode: 'throw', yaw: 0, t: 0, dur: STRIKE.throw, from: b.at.clone(), to: new Vector3(b.at.x, b.at.y, bow) });
    } else if (b.mode === 'throw' && move(b, dt, thrown)) { release(craft, launched); continue; }
    pinCraft(craft, dt);
  }
  if (!open || !sim.player.alive) return;
  deck.next -= dt;
  if (deck.next > 0 || !host.ai.course.run) return;
  const moving = on.filter((c) => c.berth.mode === 'roll' || c.berth.mode === 'throw').length;
  if (host.fighters + moving > STRIKE.most - 2) return;
  const ready = on.filter((c) => c.berth.mode === 'parked').sort((a, b) => a.berth.at.z - b.berth.at.z); // nearest the bow first
  if (ready.length === 0) {
    if (on.length === 0) for (const [x, y, z] of lifts) {
      const craft = spawn();
      if (!craft) break;
      craft.berth = berthAt(host, [x, y - 8, z], 0, 'rise', { dur: STRIKE.rise, from: new Vector3(x, y - 8, z), to: new Vector3(x, y, z) });
      pinCraft(craft, 0);
    }
    return;
  }
  deck.next = STRIKE.every;
  ready.slice(0, 2).forEach((craft, i) => {
    const b = craft.berth, [x, y, z] = catapults[i % catapults.length];
    Object.assign(b, { mode: 'roll', t: -i * 0.4, dur: STRIKE.taxi, from: b.at.clone(), to: new Vector3(x, y, z) });
  });
}

/** `craft` leaves the deck: out along the ship's bow, on its own from now. */
function release(craft, launched) {
  const { host } = craft.berth, f = craft.flight;
  delete craft.berth;
  f.velocity.copy(_a.set(0, 0, -STRIKE.leaves).applyQuaternion(host.flight.quaternion)).add(_b.copy(host.flight.velocity));
  launched(craft);
}
