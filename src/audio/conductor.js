// From the fight to its music: once a frame, where the sim stands is made into what the band should play (score.js), and
// how a fight ended into its ending. Nothing here plays anything: it tells the game's sound (audio.js).
import { TURNING_POINT } from '../sim/commander.js';
import { BOSS_SCENES, LAST, SECTOR } from './score.js';

const CLASH = 60;               // s into a fleet battle that its lines have met (the fleet war design, §3)
const AHEAD = 0.2, LEVEL = 0.1; // of a hull bar: the capitals this far apart, one is winning; back within this, neither is
const HURT = 0.25;              // your hull at this share or less is heard
const MISSION = 'middle';
/** What the sector's own band plays in the phases that are a fight; a wave's is by how far through them it is, and a planet's ground keeps its calm. */
const FIGHTS = Object.freeze({ wave: null, surface: 'calm', raid: MISSION, escort: MISSION, defend: MISSION, intercept: MISSION, formup: MISSION, duel: MISSION });
const ENDS_LATER = Object.freeze(['raid', 'formup', 'duel']); // their endings come with their own music (PR 6 of the sound design)

const share = (cap) => Math.max(0, cap.hullBar.hp / cap.hullBar.max);
const nearlyGone = ({ hull, hullMax, flesh = 0, fleshMax = 0 }) => hull + flesh <= HURT * (hullMax + fleshMax);
/** Whether `state`, in `phase`, is a fight's, not the calm between them or the open gate. */
const fought = (state, phase) => state !== null && (state.scene !== 'sector' || phase in FIGHTS);

/** The stage of the sector's own band `sim` is at. */
function sectorStage({ phase, waveIndex, waveTotal }) {
  if (phase !== 'wave') return SECTOR[phase === 'gate' ? 'gate' : FIGHTS[phase] ?? 'calm'];
  return waveIndex >= waveTotal - 1 ? SECTOR.last : waveIndex < waveTotal / 3 ? SECTOR.first : SECTOR.middle;
}

/** `conduct(events, sim)`, asked every frame with that frame's events, telling `audio` what has changed. */
export function createConductor(audio) {
  const fresh = () => ({
    state: null,                 // what the band was told to play
    phase: null, cleared: false, over: false, // the phase last seen, and whether the sector was cleared and a battle decided
    stand: null,                 // the boss making its last stand, by id
    act: 0, mood: 'even',        // a battle's; an act never goes back
    sides: new Map(),            // whose every ship seen was, by id: one may be gone as what it dealt lands
  });
  let of = null, m = fresh(), hurt = false; // `of`: the sim followed

  /** The battle between `ours` and `theirs`: its act, and who is winning. */
  function battle(sim, ours, theirs) {
    const a = share(ours), b = share(theirs), lead = a - b, least = Math.min(a, b);
    m.act = Math.max(m.act, least === 0 ? LAST : least <= TURNING_POINT ? 2 : sim.time >= CLASH ? 1 : 0);
    if (sim.battleOver === 'lost' || lead <= -AHEAD) m.mood = 'losing';
    else if (lead >= AHEAD) m.mood = 'winning';
    else if (m.mood === 'winning' ? lead <= LEVEL : lead >= -LEVEL) m.mood = 'even';
    const { state } = m;
    return state?.scene === 'march' && state.stage === m.act && state.mood === m.mood ? state : { scene: 'march', stage: m.act, mood: m.mood, mine: ours.side, theirs: theirs.side };
  }
  /** What the band should play now: the last state itself while nothing has changed. */
  function stateOf(sim) {
    const { boss } = sim, { state } = m;
    if (boss?.alive) {
      const scene = BOSS_SCENES[boss.side], stage = m.stand === boss.id ? LAST : Math.min(boss.phase, LAST) - 1; // three phases, then the stand
      return state?.scene === scene && state.stage === stage && state.theirs === boss.side ? state : { scene, stage, theirs: boss.side };
    }
    if (sim.phase === 'battle' && sim.battleOver !== 'won') {
      let ours = null, theirs = null;
      for (const c of sim.capitals) {
        if (!c.battle || !c.hullBar) continue;
        if (c.side === sim.ship.side) ours = c;
        else theirs = c;
      }
      if (ours && theirs) return battle(sim, ours, theirs);
      if (state?.scene === 'march') return state; // one has broken up
    }
    const stage = sectorStage(sim);
    return state?.scene === 'sector' && state.stage === stage ? state : { scene: 'sector', stage };
  }
  /** Whose tune is heard when the fight `was` is lost: the boss's, the rival fleet's, or whoever hurt you last; null, nobody's. */
  const winner = (sim, was) => was.theirs ?? m.sides.get(sim.hurtYou.by) ?? null;
  /** Tell `audio` how the fight `was` ended, if it has: you fell, or the battle, the boss, the last wave or the objective is done. */
  function endingOf(sim, was) {
    if (!sim.player.alive) audio.endMusic(false, winner(sim, was));
    else if (was.scene === 'march') {
      if (sim.battleOver && !m.over) audio.endMusic(sim.battleOver === 'won', was.theirs);
    } else if (was.scene !== 'sector') {
      if (!sim.boss) audio.endMusic(true, null);
    } else if (sim.cleared && !m.cleared && !ENDS_LATER.includes(m.phase)) {
      const won = sim.mission?.won ?? true;
      audio.endMusic(won, won ? null : winner(sim, was));
    }
  }

  return (events, sim) => {
    if (sim !== of) [of, m] = [sim, fresh()];
    for (const ev of events) {
      if (ev.type === 'lastStand') m.stand = ev.id;
      else if (ev.type === 'waveClear' || ev.type === 'reservesOut') audio.drumFill();
    }
    const was = m.state;
    for (const e of sim.enemies) m.sides.set(e.id, e.side);
    if (fought(was, m.phase)) endingOf(sim, was);
    m.state = sim.player.alive ? stateOf(sim) : null;
    m.phase = sim.phase;
    m.cleared = sim.cleared;
    m.over = Boolean(sim.battleOver);
    if (m.state !== was) audio.setScene(m.state);
    const low = fought(m.state, m.phase) && nearlyGone(sim.player.dmg);
    if (low !== hurt) audio.setHurt(hurt = low);
  };
}
