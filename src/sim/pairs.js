// How your squadron's wing waits for you (docs/superpowers/specs/2026-12-21-squadron-duel-design.md, §2): in a squadron
// sector it fights while you do, at most half of it hunting at once by turns, and takes its turns with its secondaries.
// Pure: it keeps whose turn it is and when you last shot at something; wing.js reads both (see its dutyOf) and the
// world tells it what happened. It draws nothing.
import { targetable } from './ai.js';
import { forwardOf } from './flight.js';
import { PAIR } from './sectormix.js';
import { Vector3 } from 'three';

/** The wing fights freely until this long after you last shot at something… */
export const LEAD_TIME = 6;
/** …which is an enemy this near you… */
export const LEAD_RANGE = 900;
/** …with its body this near your nose (radians); a shot at nothing leads no one. */
export const LEAD_CONE = (10 * Math.PI) / 180;
/** After a kill the hunter is back on your wing this long before another goes in their place… */
export const REST_TIME = 4;
/** …counted while they are this near you. */
export const BACK_NEAR = 200;
/** A hunter with no enemy in reach this long gives their turn to another who has. */
export const EMPTY_TIME = 3;
/** The wing fires one kit secondary this often at most (seconds), by your side: the Hegemony's hit less, so come sooner. */
export const WING_GAP = Object.freeze({ compact: 3, hegemony: 1.5 });
/** `GOING IN` shows by a wingman this long as their turn comes (see goingIn). */
export const TURN_SHOWN = 2.5;

const _nose = new Vector3();
const _to = new Vector3();

/**
 * The lead of a squadron sector flown for `side`: when you last shot at something (`shotAt`: they wait for your first
 * shot), its shared `gap` between secondaries (`every`, and what is left of it).
 */
export const createLead = (side) => ({ shotAt: -Infinity, every: WING_GAP[side], gap: 0 });

/** A wingman's place in the turns: whether they hunt now, when their last turn began, how long they have
 * yet to rest on your wing after a kill, and how long they have hunted with no enemy to go for. */
export const createTurn = () => ({ hunting: false, since: -Infinity, rest: 0, empty: 0 });

/** Your squadron's wing: flying for you and brought by the sector, not by a beacon or an ability's call. */
export const inSquad = (w, sim) => w.alive && !w.beacon && !w.called && !w.ofBase && !w.guard && w.side === sim.player.side;

/** Whether you are leading: aboard a bay, or within LEAD_TIME of shooting at something. */
export const leading = (sim) => sim.player.landing !== null || sim.time - sim.lead.shotAt <= LEAD_TIME;

/** You fired: it leads the wing if there was something of theirs there to shoot at (LEAD_RANGE, LEAD_CONE). */
export function noteShot(sim) {
  const f = sim.player.flight;
  forwardOf(f.quaternion, _nose);
  for (const e of sim.enemies) {
    if (e.friendly || !targetable(e)) continue;
    const d = _to.copy(e.flight.position).sub(f.position).length();
    if (d - e.radius > LEAD_RANGE) continue;
    if (d <= e.radius || _nose.angleTo(_to) <= LEAD_CONE + Math.asin(e.radius / d)) {
      sim.lead.shotAt = sim.time;
      return;
    }
  }
}

/** Wingman `w` shot an enemy down: a hunter by turns goes back to your wing for REST_TIME, their turn still theirs till then. */
export function noteKill(w, sim) {
  if (!w.turn.hunting || squadSize(sim) <= PAIR) return;
  w.turn.hunting = false;
  w.turn.rest = REST_TIME;
}

function squadSize(sim) {
  let n = 0;
  for (const w of sim.wing) if (inSquad(w, sim)) n++;
  return n;
}

/** Whether `w` can hunt: here, not limp, not on their way to a bay and not breaking off hurt. */
const fit = (w) => !(w.arrival > 0) && !(w.stun > 0) && !w.dock && !(w.pilot?.breakT > 0);

/**
 * The turns a step on. While you lead, a wing of PAIR hunts whole and a larger one at most half at once: a turn left
 * by one who broke off, docked or fell, or who has rested after a kill, goes to whoever has waited longest. One who has
 * found no one to hunt for EMPTY_TIME gives theirs up only to a wingman who would (`hasPrey`, see wing.js). While
 * you do not lead, no one hunts.
 */
export function stepTurns(sim, dt, hasPrey) {
  const { lead } = sim;
  lead.gap = Math.max(0, lead.gap - dt);
  // A brood of three hunts two: at one, as a squadron's three do, a third creature left the sector slower than two.
  const size = squadSize(sim), most = !leading(sim) ? 0 : size <= PAIR ? size : Math.max(sim.brood ? PAIR : 1, Math.floor(size / 2));
  let out = 0;
  for (const w of sim.wing) {
    if (!inSquad(w, sim)) continue;
    if (w.turn.hunting && (!fit(w) || out >= most)) w.turn.hunting = false;
    if (w.turn.hunting) out++;
  }
  for (const w of sim.wing) { // one back from a kill keeps the turn while they rest, unless another has it by now
    if (!inSquad(w, sim) || w.turn.hunting || !(w.turn.rest > 0)) continue;
    if (w.flight.position.distanceTo(sim.player.flight.position) < BACK_NEAR) w.turn.rest -= dt;
    if (size > PAIR && w.turn.rest > 0 && fit(w)) out++;
  }
  for (; out < most; out++) {
    const next = nextUp(sim, size);
    if (!next) break;
    begin(next, sim);
  }
  for (const w of sim.wing) {
    if (!w.turn.hunting) continue;
    w.turn.empty = w.mind.foe ? 0 : w.turn.empty + dt;
    if (w.turn.empty < EMPTY_TIME) continue;
    const next = nextUp(sim, size, hasPrey);
    if (!next) continue;
    w.turn.hunting = false;
    begin(next, sim);
  }
}

/** Whoever of the wing (`size` of them) has waited longest for a turn, can go and passes `may`; null with no one. */
function nextUp(sim, size, may = () => true) {
  let next = null;
  for (const w of sim.wing) {
    if (!inSquad(w, sim) || w.turn.hunting || !fit(w) || (size > PAIR && w.turn.rest > 0)) continue;
    if ((!next || w.turn.since < next.turn.since) && may(w, sim)) next = w;
  }
  return next;
}

function begin(w, sim) {
  w.turn.hunting = true;
  w.turn.since = sim.time;
  w.turn.empty = 0;
}

/** Whether `w`'s turn has just come (TURN_SHOWN), in a wing that takes turns: their roster row says so. */
export const goingIn = (w, sim) => Boolean(sim.lead) && inSquad(w, sim) && w.turn.hunting && sim.time - w.turn.since < TURN_SHOWN && squadSize(sim) > PAIR;
