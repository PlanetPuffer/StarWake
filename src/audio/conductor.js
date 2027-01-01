// From the fight to its music: once a frame, where the sim stands is made into what the band should play (score.js), and
// how a fight ended into its ending. Nothing here plays anything: it tells the game's sound (audio.js).
import { TURNING_POINT } from '../sim/commander.js';
import { bloomHeld } from '../sim/territory.js';
import { createHeat } from './heat.js';
import { BOSS_SCENES, DUEL, INCURSION, LAST, SECTOR, ordinary } from './score.js';

const CLASH = 60;               // s into a fleet battle that its lines have met (the fleet war design, §3)
const AHEAD = 0.2, LEVEL = 0.1; // of a hull bar: the capitals this far apart, one is winning; back within this, neither is
const HURT = 0.25, HEALED = 0.35; // your hull at this share or less is heard, until it is over that one
const NEAR = 700, GONE = 900;   // from the skin of something great: this near the calm music swells for it, and past this it is behind you
const PAIR = 2;                 // a duel's side down to this many has its last pair
const DECIDED = Object.freeze({ won: true, lost: false }); // a duel that has an ending; drawn, or left by the way out, it is nobody's
/** The phases the sector's own band plays a fight in: a wave, an objective's attacks, and a planet's ground, which keeps its calm. */
const OBJECTIVES = Object.freeze(['escort', 'defend', 'intercept', 'standoff', 'lastwatch', 'starwake']), FIGHTS = Object.freeze(['wave', 'surface', ...OBJECTIVES]);

const share = (cap) => Math.max(0, cap.hullBar.hp / cap.hullBar.max);
const hullUnder = ({ hull, hullMax, flesh = 0, fleshMax = 0 }, part) => hull + flesh <= part * (hullMax + fleshMax);
/** Whether `state`, in `phase`, is a fight's, not the calm between them or the open gate. */
const fought = (state, phase) => state !== null && (state.scene !== 'sector' || FIGHTS.includes(phase));

/** Whether `state` is calm flight's, where the music has time for what is near. */
const calmly = (state) => state?.scene === 'sector' && (state.stage === SECTOR.calm || state.stage === SECTOR.gate);
const shipWithin = ({ flight, radius }, at, within) => flight.position.distanceTo(at) - radius <= within;
/** Whether you are `within` so far of something great: a planet, the dead ship or a capital. On a planet's ground nothing is. */
function byGreat({ plan, terrain, deadShip, capitals, player }, within) {
  if (terrain) return false;
  const at = player.flight.position;
  for (const { pos, radius } of plan.planets) if (Math.hypot(pos[0] - at.x, pos[1] - at.y, pos[2] - at.z) - radius <= within) return true;
  if (deadShip !== null && shipWithin(deadShip, at, within)) return true;
  for (const ship of capitals) if (ship.alive && shipWithin(ship, at, within)) return true;
  return false;
}

/** The stage of the sector's own band wave `i` of `n` plays, from 0. */
const waveStage = (i, n) => (i >= n - 1 ? SECTOR.last : i < n / 3 ? SECTOR.first : SECTOR.middle);
/** The stage of the sector's own band `sim` is at. An objective's attacks are its waves, and it is calm while none of them is there, nor a courier to catch. */
function sectorStage({ phase, waveIndex, waveTotal, enemies, courier }) {
  if (phase === 'wave') return waveStage(waveIndex, waveTotal);
  if (OBJECTIVES.includes(phase) && (courier?.alive || enemies.some((e) => e.alive && e.attacker))) return waveStage(waveIndex - 1, waveTotal); // the next one's, once one has come
  return phase === 'gate' ? SECTOR.gate : SECTOR.calm;
}
/** Whether `side` of a duel (squad.js createSide) has lost someone and is down to its last pair. */
const lastPair = (side) => side !== null && side.out.size > 0 && side.size - side.out.size <= PAIR;

/** `conduct(events, sim)`, asked every frame with that frame's events, telling `audio` what has changed. */
export function createConductor(audio) {
  const fresh = () => ({
    state: null,                 // what the band was told to play
    phase: null, cleared: false, over: false, // the phase last seen, and whether the sector was cleared and a battle decided
    stand: null,                 // the boss making its last stand, by id
    act: 0, mood: 'even',        // a battle's; an act never goes back
    raided: null,                // the capital raided
    sides: new Map(),            // whose every ship seen was, by id: one may be gone as what it dealt lands
  });
  let of = null, m = fresh(), heat = createHeat(), level = 0, hurt = false, near = false; // `of`: the sim followed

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
  /** The raid of `sim`: a player more for each section fallen, then the finisher, held until its capital has broken up or got away. */
  function raid(sim) {
    m.raided ??= sim.raidStatus().cap;
    const { state } = m, stage = sim.finisher ? LAST : Math.min(m.raided.fallen.size, LAST - 1);
    return state?.scene === 'raid' && state.stage === stage ? state : { scene: 'raid', stage, theirs: m.raided.side };
  }
  /** The duel of `sim`, from the seconds to form up on. */
  function duel({ duel: { ours, theirs, foes }, ship }) {
    const { state } = m, stage = lastPair(ours) || lastPair(theirs) ? DUEL.pair : DUEL.sides;
    return state?.scene === 'duel' && state.stage === stage ? state : { scene: 'duel', stage, mine: ship.side, theirs: foes[0].side };
  }
  /** A wave in the Bloom's own space: roused in the second half of them. */
  function incursion({ waveIndex, waveTotal }) {
    const { state } = m, stage = waveIndex >= Math.min(waveTotal / 2, waveTotal - 1) ? INCURSION.roused : INCURSION.quiet;
    return state?.scene === 'incursion' && state.stage === stage ? state : { scene: 'incursion', stage, theirs: 'bloom' };
  }
  /** What the band should play now: the last state itself while nothing has changed. */
  function stateOf(sim) {
    const { boss, phase } = sim, { state } = m;
    if (boss?.alive) {
      const scene = BOSS_SCENES[boss.side], stage = m.stand === boss.id ? LAST : Math.min(boss.phase, LAST) - 1; // three phases, then the stand
      return state?.scene === scene && state.stage === stage && state.theirs === boss.side ? state : { scene, stage, theirs: boss.side };
    }
    if (phase === 'raid') return raid(sim);
    if (phase === 'battle' && sim.battleOver !== 'won') {
      let ours = null, theirs = null;
      for (const c of sim.capitals) {
        if (!c.battle || !c.hullBar) continue;
        if (c.side === sim.ship.side) ours = c;
        else theirs = c;
      }
      if (ours && theirs) return battle(sim, ours, theirs);
      if (state?.scene === 'march') return state; // one has broken up
    }
    if (phase === 'formup' || (phase === 'duel' && !sim.duel.over)) return duel(sim);
    if (phase === 'wave' && bloomHeld(sim.territory)) return incursion(sim);
    const stage = sectorStage(sim);
    return state?.scene === 'sector' && state.stage === stage ? state : { scene: 'sector', stage };
  }
  /** Whose tune is heard when the fight `was` is lost: the boss's, the rival fleet's, or whoever hurt you last; null, nobody's. */
  const winner = (sim, was) => was.theirs ?? m.sides.get(sim.hurtYou.by) ?? null;
  /** How the fight `was` ended, if it has: true, won; false, lost; undefined, not yet, or neither. */
  function wonOf(sim, was) {
    if (!sim.player.alive) return false;
    switch (was.scene) {
      case 'march': return sim.battleOver && !m.over ? sim.battleOver === 'won' : undefined;
      case 'raid': return sim.phase !== 'raid' && sim.finisher?.over === 'finished' ? true : undefined; // one that jumps away gives you no chords for it
      case 'duel': return DECIDED[sim.duel.over];
      case 'sector': case 'incursion': return sim.cleared && !m.cleared ? sim.mission?.won ?? true : undefined;
      default: return sim.boss ? undefined : true;
    }
  }

  return (events, sim) => {
    if (sim !== of) [of, m, heat] = [sim, fresh(), createHeat()];
    for (const ev of events) {
      if (ev.type === 'lastStand') m.stand = ev.id;
      else if (ev.type === 'waveClear' || ev.type === 'reservesOut' || ev.type === 'extraWave') audio.drumFill();
    }
    const was = m.state;
    for (const e of sim.enemies) m.sides.set(e.id, e.side);
    const won = fought(was, m.phase) ? wonOf(sim, was) : undefined;
    if (won !== undefined) audio.endMusic(won, won ? null : winner(sim, was));
    m.state = sim.player.alive ? stateOf(sim) : null;
    m.phase = sim.phase;
    m.cleared = sim.cleared;
    m.over = Boolean(sim.battleOver);
    if (m.state !== was) audio.setScene(m.state);
    const hot = heat.step(events, sim, ordinary(m.state), m.state?.stage === SECTOR.last);
    if (hot !== level) audio.setHeat(level = hot);
    const low = fought(m.state, m.phase) && hullUnder(sim.player.dmg, hurt ? HEALED : HURT);
    if (low !== hurt) audio.setHurt(hurt = low);
    const by = calmly(m.state) && byGreat(sim, near ? GONE : NEAR);
    if (by !== near) audio.setNear(near = by);
  };
}
