// A rival who talks terms (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4.3), as it is flown: one pulling
// out hurt asks to be let go, and jumps if you leave them be; a lone one calls you out, one on one. (The squadron duel,
// squadron against squadron, is duel.js: another thing.) story.js has the numbers and who may. A ship your side is to
// leave alone carries `terms`, 'quarter' or 'single', which the wing, your capital's turrets and the rest read; the one
// call open and the one on one are `sim.parley`, which the HUD marks. The world tells it what happened and the radio only
// says it: all of it is the same with the radio silent. Its draws are its own stream's, two a rival whatever follows.
import { HYPERSPACE_TIME, arriving } from './hyperspace.js';
import { CHALLENGE, QUARTER, mayAsk, mayCall } from './story.js';

/** Whether what fires for you by itself (your drone, your flares) leaves `e` to your own hand: it asks you for quarter, calls you out or holds its fire. */
export const yoursToAnswer = (sim, e) => e.terms === 'quarter' || sim.parley.call?.e === e || sim.time < e.holdUntil;

/** `sim.parley` with nothing going on: `call`, the challenge open (`{ e, until }`), `single`, the one on one (`{ e, far }`: the seconds you have stayed away), and `called`, whether one has been made here. */
export const NO_PARLEY = () => ({ call: null, single: null, called: false });

/**
 * The parleys of `sim`, drawing from `rng`. `emit` takes its events, `gone(e)` takes a rival who jumps out of the fight,
 * `air` is a bolt's life (no hit that soon after an ask is meant), and `duel` says this is a squadron duel's sector, where nobody
 * asks, calls or holds fire.
 */
export function createParley(sim, { rng, emit, gone, air, duel }) {
  const state = sim.parley, p = sim.player;
  /** Still the pilot's own ship: not turned, fused or taken by the Bloom. */
  const theirs = (e) => e.alive && e.side === e.pilot.side && !e.fusion && !e.taken && !e.friendly;
  const say = (type, e, more = {}) => emit({ type, id: e.id, callsign: e.pilot.callsign, ...more });

  /** The seconds what you have in the air may still take to land: your shots, and your missiles after `e`. */
  function flying(e) {
    let longest = air;
    sim.projectiles.forEachActive((s) => { if (s.owner === 'player') longest = Math.max(longest, s.life); });
    sim.ordnance.forEachActive((o) => { if (o.owner === 'player' && o.target === e) longest = Math.max(longest, o.life); });
    return longest;
  }

  /** Rival `e` pulls out of the fight: hurt, they may ask to be let go, once. */
  function ask(e) {
    if (duel || e.terms || e.asked || e.dmg.hull >= QUARTER.hurt * e.dmg.hullMax || !e.nature.asks || !mayAsk(e.pilot) || !theirs(e) || !p.alive) return;
    e.asked = true;
    e.terms = 'quarter';
    e.counts = sim.time + flying(e); // a hit of yours from then on is meant
    say('quarterAsked', e);
  }

  /** The time they hold fire for is up and you have not hit them: they jump, unscored. */
  function letGo(e) {
    sim.pilotLog[e.pilot.id].let = sim.sector ? { sector: sim.sector } : {};
    say('quarterGiven', e);
    gone(e);
  }

  /** Whether `e`, the only rival flying, may call you out now. */
  const calls = (e) => e.nature.calls && theirs(e) && mayCall(e.pilot) && !e.terms && !(e.pilot.breakT > 0) && sim.time >= e.holdUntil;

  /** The one on one with `e` is decided: if they came sworn to you, that score is settled for good (story.js owes). */
  function settle(e) {
    if (e.pilot.sworn?.to === 'you') sim.pilotLog[e.pilot.id].square = true;
  }

  /** The one on one is over without your winning it: `why` 'downed' (another ship, by you), 'away' or 'lost' (the Bloom has them). */
  function off(why) {
    const { e } = state.single;
    state.single = null;
    e.terms = null;
    say('challengeOff', e, { why });
  }

  function stepCall() {
    const { call } = state;
    if (!call) return;
    const { e } = call;
    if (!theirs(e) || e.pilot.breakT > 0 || !p.alive) state.call = null;
    else if (sim.time >= call.until) {
      state.call = null;
      say('challengePassed', e);
    }
  }

  function stepSingle(dt) {
    const { single } = state;
    if (!single) return;
    const { e } = single;
    if (!p.alive) { // theirs, if it was they who downed you
      if (sim.pilotLog[e.pilot.id].killedYou) settle(e);
      state.single = null;
    } else if (!e.alive) state.single = null;
    else if (!theirs(e)) off('lost');
    else if (e.flight.position.distanceTo(p.flight.position) < CHALLENGE.away) single.far = 0;
    else if ((single.far += dt) >= CHALLENGE.awayFor) off('away');
  }

  return {
    /** Rival ship `e` has arrived: what they will do is drawn, and one who owes you holds their fire. */
    meet(e) {
      e.nature = { asks: rng.chance(QUARTER.odds), calls: rng.chance(CHALLENGE.odds) };
      e.asked = false; // once each
      e.arrivedAt = sim.time + HYPERSPACE_TIME;
      if (duel || !e.pilot.debt) return;
      e.holdUntil = e.arrivedAt + QUARTER.holds;
      sim.pilotLog[e.pilot.id].paid = true;
      say('rivalHolds', e);
    },
    /** A shot, a blow or a blast of yours hit `ship`. */
    hit(ship) {
      if (state.call?.e === ship) {
        state.call = null;
        state.single = { e: ship, far: 0 };
        ship.terms = 'single';
        say('challengeTaken', ship);
      } else if (ship.terms === 'quarter' && sim.time > ship.counts) {
        ship.terms = null;
        say('quarterRefused', ship);
      }
      if (ship.holdUntil > sim.time) ship.holdUntil = -Infinity;
    },
    /** You destroyed `ship`: anyone but the one you are one on one with ends it. */
    killed(ship) {
      if (state.single && ship !== state.single.e) off('downed');
    },
    /** Named pilot `e` is shot down, `yours` by you: whether that wins the one on one, which pays. */
    downed(e, yours) {
      if (state.call?.e === e) state.call = null;
      if (state.single?.e !== e) return false;
      state.single = null;
      if (!yours) return false;
      settle(e);
      const credits = CHALLENGE.pay * (sim.sector ?? 1);
      sim.bounty += credits;
      say('challengeWon', e, { credits });
      return true;
    },
    /** After the sim's step: who asks, who jumps, and the call. */
    step(dt) {
      let only = null, left = 0;
      for (const e of sim.enemies) {
        if (!e.alive || e.role !== 'rival') continue;
        if (e.pilot.shaken) {
          e.pilot.shaken = false;
          ask(e);
        }
        if (e.terms === 'quarter') {
          if (!theirs(e) || !p.alive) e.terms = null; // nobody left to spare them
          else if (e.pilot.breakT <= 0) letGo(e);
        }
        if (e.alive) {
          only = e;
          left++;
        }
      }
      stepCall();
      stepSingle(dt);
      if (duel || state.called || left !== 1 || arriving(only) || !p.alive) return;
      if (sim.time < only.arrivedAt + CHALLENGE.after || !calls(only)) return;
      state.called = true;
      state.call = { e: only, until: sim.time + CHALLENGE.take };
      say('calledOut', only);
    },
  };
}
