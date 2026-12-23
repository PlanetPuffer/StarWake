// Your squadron asking for you, coming for you and watching your back (docs/superpowers/specs/2026-12-21-radio-voices-
// design.md §4.4 and §4.5), as it is flown: a mate in trouble calls and you answer by hitting whoever is on them, which is
// how they come to trust you; one who does comes for you once a sector as your hull goes; and a mate near you says who is
// on your tail. story.js has the numbers and the rules. This reads the sim and keeps `sim.aid`, which the HUD marks and
// wing.js reads for the one who guards you; the world tells it what happened. It draws nothing, and the radio only says
// it: a call, a rescue or a warning is the same with the radio silent.
import { GUARD_TIME, comingForYou, targetable } from './ai.js';
import { forwardOf } from './flight.js';
import { arriving } from './hyperspace.js';
import { HELP, TRUST, WARN, rescuer, trustAfter, trustOf } from './story.js';
import { aboutRival } from './voices/facts.js';
import { homeOf, nerveGone } from './wing.js';
import { Vector3 } from 'three';

/** What waits for the air is asked for again this many seconds on… */
const RETRY = 0.25;
/** …for this long at most: thanks, and a word from one who got clear alone. */
const WAIT = 4;
const OFF = Math.cos(WARN.off);

const _nose = new Vector3();
const _to = new Vector3();

/** `sim.aid` with nothing going on: `call`, the call open (`{ w, foe, at, until, told }`: the mate, the ship on them, and whether its news is out), `guard`, the mate who has come for you (`{ w, until }`), `warned`, who a mate has just warned you of (`{ ship, until }`). */
export const NO_AID = () => ({ call: null, guard: null, warned: null });

/**
 * The aid of `sim`. `emit` takes its events, `callout(what, from, about)` asks the radio for a line (the world's: null
 * when it is not said) and `voices()` is your mates who may speak.
 */
export function createAid(sim, { emit, callout, voices }) {
  const aid = sim.aid, p = sim.player;
  const words = [];              // `{ until, ask }`: lines waiting for the air
  let asked = 0, looked = 0;     // when the words and your tail were last looked at
  let warnAt = -Infinity;        // the last warning
  let seen = null;               // `{ foe, w, at }`: who a mate has seen behind you, and when they will say so
  let thanked = null;            // `{ w, until }`: a mate you have just answered, whose thanks are said
  const coming = new Set();      // mates (by id) you called home while their call was open

  const gap = (a, b) => a.flight.position.distanceTo(b.flight.position);
  /** A mate of yours in the fight: not leaving it, nor on their way into a bay. */
  const flies = (w) => w.alive && w.pilot && w.side === p.side && !w.taken && !w.leaving && !w.dock;
  /** Somebody you can go and hit: a ship flying on its own against you, not hidden, a boss, or a part or gun of anything. */
  const flier = (e) => targetable(e) && !e.mount && !e.grounded && !e.friendly && !e.terms && e !== sim.boss && e.side !== p.side;
  const reachable = () => p.alive && !p.landing;
  const trust = (w) => sim.pilotLog[w.mate.id]?.trust ?? trustOf(w.mate);

  /** Mate `w`'s trust a step up or down, kept in the sector's log: what it is now. */
  function move(w, by) {
    const was = trust(w), n = trustAfter(was, by);
    if (n !== was) sim.pilotLog[w.mate.id].trust = n;
    return n;
  }
  /** `ask` (true once it is said, or no longer worth saying) at the end of this step, or as soon as the air is clear, for `seconds` at most. */
  function say(seconds, ask) {
    words.push({ until: sim.time + seconds, ask });
    asked = -Infinity;
  }
  /** Mate `w` says `what` of enemy `foe`, by name if they have one; whether it was said. */
  const speak = (what, w, foe) => Boolean(callout(what, [w], { enemy: foe, ...(foe.pilot ? aboutRival(foe.pilot) : {}) }));

  /** The ship mate `w` called about is still at them. */
  const pressed = ({ w, foe }) => w.attacker === foe.id && sim.time - w.attackedAt <= HELP.fresh && gap(foe, w) <= HELP.near;

  /** Enemy `e` is after you and close behind you. */
  function tailing(e) {
    if (!flier(e) || !comingForYou(e, sim)) return false;
    const f = p.flight, d = _to.copy(e.flight.position).sub(f.position).length();
    return d > 1e-6 && d <= WARN.near && forwardOf(f.quaternion, _nose).dot(_to) < OFF * d;
  }
  /** How fast it draws nearer. */
  const closing = (e) => _to.copy(p.flight.position).sub(e.flight.position).normalize().dot(_nose.copy(e.flight.velocity).sub(p.flight.velocity));
  /** …and has just come so near: a look ago it was not. One there already is no news, and has begun to fire: from here it is about two seconds till it does. */
  const arrives = (e) => gap(e, p) + WARN.look * closing(e) > WARN.near;
  /** The mate nearest you who could warn you, or null. */
  function lookout() {
    let best = null, near = WARN.mate;
    for (const w of sim.wing) {
      if (!w.mate || w.mate.reserve || !flies(w) || arriving(w) || w.stun > 0) continue;
      const d = gap(w, p);
      if (d <= near) [best, near] = [w, d];
    }
    return best;
  }

  /** Your tail, looked at: somebody new there is seen, and said once the mate who saw them has had time to. */
  function watchTail() {
    if (seen && sim.time >= seen.at) {
      const { foe, w } = seen;
      seen = null;
      if (!reachable() || !tailing(foe) || closing(foe) <= 0 || !flies(w) || gap(w, p) > WARN.mate) return;
      warnAt = sim.time;
      aid.warned = { ship: foe, until: sim.time + WARN.shown };
      emit({ type: 'tailWarned', id: foe.id, by: w.id });
      say(2, () => !tailing(foe) || !flies(w) || (closing(foe) > 0 && speak('warn', w, foe)));
    }
    if (seen || sim.time - warnAt < WARN.every || !reachable()) return;
    const w = lookout();
    if (!w) return;
    for (const e of sim.enemies) {
      if (!tailing(e) || !arrives(e) || (e.id === sim.hurtYou.by && sim.time - sim.hurtYou.at <= GUARD_TIME)) continue;
      seen = { foe: e, w, at: sim.time + WARN.react * (1 - w.flying.traits.reflexes) };
      return;
    }
  }

  return {
    /** Mate `w` has taken a hit from ship `source` (-1: none) and still flies, `w.attacker` who hit them before it: whether they call for help. */
    hit(w, source) {
      const called = p.perkUses.called ?? [];
      if (aid.call || w.mate.reserve || called.includes(w.mate.id) || !flies(w) || !reachable()) return false;
      if (w.dmg.shield > 0 || w.dmg.hull >= w.dmg.hullMax || w.pilot.breakT > 0 || (nerveGone(w) && homeOf(sim) === p)) return false; // breaking off says it for them
      if (source !== w.attacker || sim.time - w.attackedAt > HELP.fresh) return false; // one hit is not yet trouble
      const foe = sim.enemies.find((e) => e.id === source);
      if (!foe || !flier(foe) || gap(foe, w) > HELP.near) return false;
      aid.call = { w, foe, at: sim.time, until: sim.time + HELP.time, told: false };
      p.perkUses.called = [...called, w.mate.id];
      return true;
    },
    /** A shot, a blow or a blast of yours hit `ship`: a call it was about is answered. */
    hitByYou(ship) {
      const { call } = aid;
      if (!call || (ship.mount?.host ?? ship) !== call.foe) return;
      const { w, foe } = call;
      aid.call = null;
      thanked = { w, until: sim.time + GUARD_TIME };
      emit({ type: 'helped', id: w.id, callsign: w.callsign, trust: move(w, 1) });
      say(WAIT, () => !flies(w) || speak('answered', w, foe));
    },
    /**
     * You call mate `w` home (see the world's callHome): their guard over you ends, and an open call of theirs is met by
     * your order, which earns their trust once they are aboard (the hangar command design, §7).
     */
    calledHome(w) {
      if (aid.guard?.w === w) aid.guard = null;
      if (aid.call?.w !== w) return;
      aid.call = null;
      coming.add(w.mate.id);
    },
    /** Mate `w` is told to stay out: the call they made is met no longer. */
    stays(w) {
      if (w.mate) coming.delete(w.mate.id);
    },
    /** Mate `w` is aboard your capital. */
    home(w) {
      if (!w.mate || !coming.delete(w.mate.id)) return;
      emit({ type: 'helped', id: w.id, callsign: w.callsign, trust: move(w, 1), home: true });
    },
    /** The shuttle has brought mate `m` home from their pod: it earns their trust, unless they gave it once here already. */
    fetched(m) {
      if (trust({ mate: m }) <= trustOf(m)) move({ mate: m }, 1);
    },
    /** Whether `w` is thanking you for an answered call, so need not do it again. */
    thanks: (w) => thanked?.w === w && sim.time <= thanked.until,
    /** Mate `w` is down, `shot` or not: whether it was for want of an answer to their call, which costs their trust. */
    down(w, shot) {
      this.stays(w); // shot down on the way home: you did send for them
      const { call } = aid;
      if (call?.w !== w) return false;
      aid.call = null;
      if (!shot || sim.time - call.at < HELP.grace) return false;
      move(w, -1);
      return true;
    },
    /** Your hull has gone under a third: whether somebody comes for you. */
    lastHull() {
      if (p.perkUses.rescue || !reachable() || homeOf(sim) !== p) return false;
      const fit = voices().filter((w) => flies(w) && !arriving(w) && !(w.stun > 0) && !(w.pilot.breakT > 0) && w !== aid.call?.w);
      const w = rescuer(fit.map((m) => ({ w: m, trust: trust(m), off: gap(m, p) })))?.w;
      if (!w) return false;
      p.perkUses.rescue = true;
      const guard = { w, until: sim.time + TRUST.guard };
      aid.guard = guard;
      emit({ type: 'rescue', id: w.id, callsign: w.callsign });
      say(TRUST.guard, () => aid.guard !== guard || Boolean(callout('rescue', [w])));
      return true;
    },
    /** After the sim's step: what is over ends, your tail is looked at, and what waits for the air is asked for. */
    step() {
      const { call } = aid;
      if (call && (!flies(call.w) || !call.foe.alive || call.foe.friendly || call.foe.side === p.side || !reachable())) aid.call = null;
      else if (call && sim.time >= call.until) {
        aid.call = null;
        const { w } = call, clear = () => flies(w) && sim.time - w.attackedAt > HELP.fresh;
        if (clear()) say(WAIT, () => !clear() || Boolean(callout('alone', [w])));
      } else if (call && !call.told) { // now, as what the step made of the hit is known
        call.told = true;
        const { w, foe } = call, heard = speak('help', w, foe);
        emit({ type: 'helpCall', id: w.id, callsign: w.callsign, foe: foe.id, heard }); // the news has it when the radio does not
        if (!heard) say(HELP.time, () => aid.call !== call || (pressed(call) && speak('help', w, foe)));
      }
      if (aid.guard && (sim.time >= aid.guard.until || !flies(aid.guard.w) || !p.alive)) aid.guard = null;
      if (aid.warned && (sim.time >= aid.warned.until || !aid.warned.ship.alive)) aid.warned = null;
      if (sim.time - looked >= WARN.look) {
        looked = sim.time;
        watchTail();
      }
      if (words.length === 0 || sim.time - asked < RETRY) return;
      asked = sim.time;
      for (let i = words.length - 1; i >= 0; i--) if (words[i].ask() || sim.time >= words[i].until) words.splice(i, 1);
    },
  };
}
