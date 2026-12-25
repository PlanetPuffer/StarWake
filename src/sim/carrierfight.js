// The Carrier's flight deck (docs/superpowers/specs/2026-12-24-warship-bosses-design.md, §5, and the owner's word of 25
// December): the fighters standing on it are its first stage's strikes. Each is a fighter like any other, placed on it: pinned
// to the deck, not flying or firing, shot by anything. For a strike two roll to the catapults while the deck's lamps run,
// and are thrown off the bow; their places stay empty. With none left standing the two lifts bring two more up. When the
// fore deck goes, what still stands stays there. Its numbers are STRIKE; where they stand is the hull's plan (`deck`).
import { Quaternion, Vector3 } from 'three';
import { hullPoint, stageOf } from './boss.js';

/** `every`: seconds between strikes, the first after `first`; `most` flying; `taxi` to roll to the catapults, or longer at `roll` a second from far aft (the lamps run over its last `tell`), `throw` down them, `rise` up a lift. */
export const STRIKE = Object.freeze({ every: 9, first: 4, most: 6, taxi: 3, roll: 45, tell: 2, throw: 1.2, rise: 2, leaves: 90 });

const UP = new Vector3(0, 1, 0);
const _a = new Vector3(), _b = new Vector3(), _turn = new Quaternion(), _was = new Vector3();

/**
 * Its deck's state: seconds to its next strike; `tell`, how far its lamps have run; seconds till its lifts may rise again;
 * and each lift's place, which pays and drops once however many it brings up (as its reserve's do), so lifts shot at as
 * they rise are not worth farming.
 */
export const createDeck = ({ lifts }) => ({ next: STRIKE.first, tell: 0, lift: 0, places: lifts.map(() => ({ paid: false })) });

/** A place on its deck at `at` (its own frame), heading `yaw`, in `mode`: 'parked', 'rise', 'roll' or 'throw'. */
const placeAt = (host, at, yaw, mode, more) => ({ host, at: new Vector3(...at), yaw, mode, t: 0, ...more });

/** Stands a fighter on every place on `host`'s deck, as it arrives. `spawn(at, heading)`: a new fighter of its, or null with no room. */
export function parkCraft(host, spawn) {
  for (const [x, y, z, yaw] of host.plan.strip.spots) {
    const craft = spawn();
    if (!craft) return;
    Object.assign(craft, { idle: true, onStrip: placeAt(host, [x, y, z], yaw, 'parked') });
    pinCraft(craft, 0);
  }
}

/** The fighters standing or moving on `host`'s deck. */
export const placed = (sim, host) => sim.enemies.filter((e) => e.alive && e.onStrip?.host === host);

/** Pins `craft` where its place has it, moving as the deck does. */
function pinCraft(craft, dt) {
  const { onStrip } = craft, host = onStrip.host, f = craft.flight;
  _was.copy(f.position);
  hullPoint(host, onStrip.at, f.position);
  if (dt > 0) f.velocity.copy(f.position).sub(_was).divideScalar(dt);
  else f.velocity.copy(host.flight.velocity);
  f.quaternion.copy(host.flight.quaternion).multiply(_turn.setFromAxisAngle(UP, onStrip.yaw));
}

/** `place` a step along its move from `from` to `to` over `dur` seconds, `ease` of how far by how long; whether it is there. */
function move(onStrip, dt, ease) {
  onStrip.t = Math.min(onStrip.dur, onStrip.t + dt);
  onStrip.at.lerpVectors(onStrip.from, onStrip.to, ease(Math.max(0, onStrip.t) / onStrip.dur)); // before 0 it waits its turn
  return onStrip.t >= onStrip.dur;
}
const smooth = (k) => k * k * (3 - 2 * k);
const thrown = (k) => k * k;

/**
 * `host`'s deck a step on. `spawn()` stands a new fighter (a lift's), `launched(craft)` hands one that has left the deck
 * to its own controls.
 */
export function stepDeck(host, sim, dt, { spawn, launched }) {
  const deck = host.deck, { spots, lifts, catapults, bow } = host.plan.strip, on = placed(sim, host), open = stageOf(host) === 1;
  let due = Infinity; // s till the next is thrown
  for (const craft of on) {
    const b = craft.onStrip;
    // The catapults are gone: one already out on them is away, and one still on its way stands where it got to.
    if (!open && (b.mode === 'throw' || (b.mode === 'roll' && b.at.z < catapults[0][2] + 10))) { release(craft, launched); continue; }
    if (!open && b.mode === 'roll') b.mode = 'parked';
    if (b.mode === 'rise' && move(b, dt, smooth)) b.mode = 'parked';
    else if (b.mode === 'roll') {
      b.yaw += -b.yaw * Math.min(1, dt * 2);
      if (move(b, dt, smooth)) Object.assign(b, { mode: 'throw', yaw: 0, t: 0, dur: STRIKE.throw, from: b.at.clone(), to: new Vector3(b.at.x, b.at.y, bow) });
    } else if (b.mode === 'throw' && move(b, dt, thrown)) { release(craft, launched); continue; }
    if (b.mode === 'roll') due = Math.min(due, b.dur - b.t);
    else if (b.mode === 'throw') due = 0;
    pinCraft(craft, dt);
  }
  deck.tell = due < STRIKE.tell ? 1 - due / STRIKE.tell : 0;
  if (!open || !sim.player.alive) return;
  deck.next -= dt;
  deck.lift -= dt;
  if (deck.next > 0 || !host.ai.course.run) return;
  const moving = on.filter((c) => c.onStrip.mode === 'roll' || c.onStrip.mode === 'throw').length;
  if (host.fighters + moving > STRIKE.most - 2) return;
  const ready = on.filter((c) => c.onStrip.mode === 'parked').sort((a, b) => a.onStrip.at.z - b.onStrip.at.z || b.onStrip.at.x - a.onStrip.at.x); // nearest the bow first, the starboard of two to the starboard catapult, so they never cross
  if (ready.length === 0) {
    if (on.length === 0 && deck.lift <= 0) for (const [i, [x, y, z]] of lifts.entries()) {
      const craft = spawn();
      if (!craft) break;
      deck.lift = STRIKE.every;
      Object.assign(craft, { idle: true, place: deck.places[i], onStrip: placeAt(host, [x, y - 8, z], 0, 'rise', { dur: STRIKE.rise, from: new Vector3(x, y - 8, z), to: new Vector3(x, y, z) }) });
      pinCraft(craft, 0);
    }
    return;
  }
  deck.next = STRIKE.every;
  ready.slice(0, 2).forEach((craft, i) => {
    const b = craft.onStrip, [x, y, z] = catapults[i % catapults.length];
    const to = new Vector3(x, y, z);
    Object.assign(b, { mode: 'roll', t: -i * 0.4, dur: Math.max(STRIKE.taxi, b.at.distanceTo(to) / STRIKE.roll), from: b.at.clone(), to });
  });
}

/** `craft` leaves the deck: out along the ship's bow, on its own from now. */
function release(craft, launched) {
  const { host } = craft.onStrip, f = craft.flight;
  craft.onStrip = undefined;
  craft.idle = false;
  f.velocity.copy(_a.set(0, 0, -STRIKE.leaves).applyQuaternion(host.flight.quaternion)).add(_b.copy(host.flight.velocity));
  launched(craft);
}
