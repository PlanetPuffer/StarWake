// The squadron duel as it is flown (the squadron duel design, §4; duel.js has its numbers and pure rules): the half
// wave's end, their squadron's arrival and the hole you may leave by, your side's nerve (theirs is their flight's, see
// rivalsquad.js), answering a mate's call, and the end. It reads the sim and writes `sim.duel` and its own orders on
// your mates; the world (world.js) does what moves or pays, through `world`.
import { Vector3 } from 'three';
import { DUEL, DUEL_NERVE, judge } from './duel.js';
import { SQUAD, createSide, fallingBack, gain, lose, recall, recover, rout, stepNerve } from './squad.js';
import { rallyPoint } from './rivalsquad.js';
import { forwardOf } from './flight.js';
import { arriving } from './hyperspace.js';

/** Their squadron arrives no nearer the arena's edge than this. */
const EDGE = 150;

/** `ship`'s hull and shield as a duel has its pilot's `tier` (DUEL.holds), the share of each it has left kept. */
function holdBy(ship, tier) {
  const d = ship.dmg, k = DUEL.holds[tier];
  d.hull *= k;
  d.hullMax *= k;
  d.shield *= k;
  d.shieldMax *= k;
}

/** An end waits at most this long for those breaking off to jump. */
const CLOSING = SQUAD.leave + 2;
/**
 * The break-off hole's places, tried in turn: a share of DUEL.breakOff astern, turned this far (radians) about your up,
 * then tipped this far off your level. None is more than 80 degrees off dead astern: the hole is never between you and
 * them.
 */
const ASTERN = [1, 0.8, 0.6, 0.45, 0.35].flatMap((far) => [0, 0.7, -0.7].flatMap((tip) => [0, 0.35, -0.35, 0.7, -0.7, 1.2, -1.2].map((turn) => ({ far, turn, tip }))));
/** With no room astern (your back to the arena's edge), how long until it is looked for again. */
const LOOK = 1;
const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0);

/**
 * The duel of `sim`'s sector, its `mates` and `theirs` as duel.js duelists drew them: `sim.duel` is its state
 * (`{ over, t, ours, theirs, mates, foes, downs }`; `over` null, 'won', 'lost', 'drawn' or 'left'; the sides, squad.js's,
 * null until they arrive).
 */
export function createDuelFight(sim, world, { mates, theirs }) {
  const state = { over: null, t: 0, closing: 0, ours: null, theirs: null, squad: null, mates, foes: theirs, downs: { ours: 0, theirs: 0 } };
  sim.duel = state;
  const answered = new Map(); // a mate's id: the time your answer to their call holds till
  const shipOf = (id) => sim.wing.find((w) => w.alive && w.mate?.id === id) ?? null;
  const flies = (w) => w.side === sim.player.side && !w.taken && !arriving(w);
  const theirShips = () => state.squad.ships.filter((e) => e.alive && e.side === e.pilot.side && !e.fusion);
  const friends = []; // the ships one falling back makes for, gathered afresh each time

  /** The half wave is down: the seconds to form up start. */
  function formUp() {
    sim.phase = 'formup';
    sim.phaseTimer = DUEL.formUp;
    world.emit({ type: 'formUp', seconds: DUEL.formUp });
  }

  /** Their squadron arrives ahead of you, your side's nerve is counted, and the way out opens astern. */
  function arrive() {
    const f = sim.player.flight, ahead = forwardOf(f.quaternion, new Vector3());
    const at = ahead.clone().multiplyScalar(DUEL.range).add(f.position);
    if (at.length() > world.arena - EDGE) at.setLength(world.arena - EDGE);
    state.squad = world.spawnFlight(theirs, at, world.facing(at, f.position));
    state.theirs = state.squad.side = createSide(state.squad.ships.map((e) => e.id), DUEL_NERVE); // a duel holds by its own rules
    state.ours = createSide(mates.map((m) => m.id).filter((id) => shipOf(id)), DUEL_NERVE);
    for (const e of state.squad.ships) holdBy(e, e.pilot.tier);
    for (const w of sim.wing) if (w.alive && w.mate) holdBy(w, w.mate.tier);
    sim.phase = 'duel';
    openWayOut();
  }

  /** The hole astern, if there is room for it now; it is looked for again in LOOK seconds if not. */
  function openWayOut() {
    const f = sim.player.flight, place = new Vector3();
    for (const { far, turn, tip } of ASTERN) {
      place.set(0, 0, DUEL.breakOff * far).applyAxisAngle(RIGHT, tip).applyAxisAngle(UP, turn).applyQuaternion(f.quaternion).add(f.position);
      if (world.gateRoom(place) >= 0) {
        world.openBreakOff(place);
        return;
      }
    }
    lookAt = state.t + LOOK;
  }
  let lookAt = 0;

  /** Your side a step on: who pulls out, whether it breaks, and who jumps. */
  function stepOurs(dt) {
    const members = [];
    for (const id of state.ours.leaving.keys()) if (!shipOf(id)) state.ours.leaving.delete(id);
    for (const id of state.mates.map((m) => m.id)) {
      const w = shipOf(id);
      if (w) w.rally = null;
      if (!w || !flies(w)) continue;
      members.push({
        id, hull: w.dmg.hull / w.dmg.hullMax, stubborn: w.flying.habit === 'stubborn',
        pullAt: answered.get(id) > sim.time ? DUEL.answerPull : undefined,
      });
    }
    const r = stepNerve(state.ours, members, dt);
    for (const [id, fell] of state.ours.fallen) { // behind their own, holding fire (see wing.js)
      const w = shipOf(id);
      if (!w || !flies(w) || !fallingBack(state.ours, id)) continue;
      friends.length = 0;
      if (sim.player.alive) friends.push(sim.player);
      for (const m of state.mates) {
        const o = shipOf(m.id);
        if (o && flies(o) && !state.ours.leaving.has(m.id) && !fallingBack(state.ours, m.id)) friends.push(o);
      }
      w.rally = rallyPoint(w, friends, theirShips(), w.rallyAt ??= new Vector3());
      w.pilot.breakT = fell.left; // one clock for both, stunned or not; they say they are back as it runs out (see the world's mateMoves)
      recover(state.ours, w.dmg, dt);
    }
    for (const id of r.fell) {
      const w = shipOf(id);
      if (w) world.pulls(w);
    }
    for (const [id, left] of state.ours.leaving) { // turned away, holding fire, till they jump
      const w = shipOf(id);
      if (!w) continue;
      w.leaving = true;
      Object.assign(w.pilot, { broke: true, breakT: left + 1 });
    }
    for (const id of r.pulled) world.pulls(shipOf(id));
    for (const id of r.gone) {
      const w = shipOf(id);
      if (w) world.warpOut(w);
    }
  }

  /** It is decided: who breaks does, and both sides' winners are booked. */
  function end(result) {
    state.over = result;
    if (result !== 'won') {
      rout(state.ours);
      world.routed();
    }
    if (result !== 'lost') world.closeWayOut(); // nothing to break off from: the gate opens once they are gone
    rout(state.theirs); // beaten, or theirs won and they jump too
    const winners = result === 'won' ? state.mates : result === 'lost' ? state.foes : [];
    for (const p of winners) if (sim.pilotLog[p.id]) sim.pilotLog[p.id].duelXp = 1;
    world.emit({ type: 'duelOver', result });
  }

  /** Those breaking off gone: the gate, and a win's pay. */
  function settle() {
    recall(state.ours); // nothing steps the duel from here
    for (const m of state.mates) { // one still turning away as the wait ran out goes now
      const w = shipOf(m.id);
      if (!w) continue;
      if (w.leaving) world.warpOut(w);
      else if (state.ours.fallen.has(m.id)) {
        w.rally = null;
        w.pilot.breakT = 0;
      }
    }
    if (state.over === 'won') world.pay();
    if (state.over !== 'lost') {
      world.openGate();
      return;
    }
    if (!sim.gate) world.openGate(true); // no room astern all duel long: a hole where there is
    sim.phase = 'gate'; // the hole is the only way on
  }

  return {
    mates,
    formUp,
    /** A step of the duel, from the half wave's end. */
    step(dt) {
      if (sim.phase === 'formup') {
        sim.phaseTimer -= dt;
        if (sim.phaseTimer <= 0) arrive();
        return;
      }
      state.t += dt;
      if (!sim.gate && !state.over && state.t >= lookAt) openWayOut();
      stepOurs(dt);
      const flying = theirShips();
      if (flying.length === 0) rout(state.theirs);
      if (!state.over) {
        const result = judge(state.ours, state.theirs, state.t);
        if (result) end(result);
        return;
      }
      state.closing += dt;
      const staying = flying.length > 0 || state.mates.some((m) => { // a winner's mates stay, but for those pulling out
        const w = shipOf(m.id);
        return w && (state.over !== 'won' || w.leaving);
      });
      if (!staying || state.closing >= CLOSING) settle();
    },
    /** You hit enemy `e`: each of your mates it is after, or has just hit, holds on longer before pulling out. */
    answer(e) {
      for (const m of state.mates) {
        const w = shipOf(m.id);
        if (w && (e.ai?.quarry === w || (w.attacker === e.id && sim.time - w.attackedAt <= DUEL.answer))) answered.set(m.id, sim.time + DUEL.answer);
      }
    },
    /**
     * Named pilot `e` is shot down, one of yours (`e.mate`) or theirs: the nerve it costs and gives back (theirs' own
     * flight counts its loss), and whether they are spared the books (DUEL.out a side; a reserve is on none).
     */
    downed(e) {
      const side = e.mate ? 'ours' : 'theirs';
      if (state.ours) {
        if (e.mate) lose(state.ours, e.mate.id);
        else gain(state.ours);
      }
      if ((e.mate ?? e.pilot).reserve) return false;
      return state.downs[side]++ >= DUEL.out;
    },
    /** Debug: form up over, or their side breaking now. */
    skip() {
      if (sim.phase === 'formup') sim.phaseTimer = 0;
      else if (sim.phase === 'duel') rout(state.theirs);
    },
  };
}
