// A real fight flown by a scripted hand with its music listening (not a test file itself): how hot src/audio/heat.js finds it, and which level the real player (fightmusic.js) then plays.
// Used by tests/heat.test.js and tests/tools/fightheat.mjs.
import { createConductor } from '../src/audio/conductor.js';
import { createFight } from '../src/audio/fightmusic.js';
import { FULL, REST, createHeat } from '../src/audio/heat.js';
import { createBars } from '../src/audio/recorded.js';
import { SECTOR, ordinary } from '../src/audio/score.js';
import { fightPack } from './fightscene.js';
import { HANDS, shooter, squadronSim } from './handskit.js';
import { createOffline } from './offlineaudio.js';
import { DT } from './simkit.js';

export const EVERY = 6; // steps from one look to the next
const LOW = 0.05, TICK = 2, TRIES = 15, RESTS = 20; // a hull at this share is made whole, as by a repair, so that every flight runs its length; looks between two goes of the player; s on one foe, and off it
const pack = fightPack(), SOUND = { duration: 60, length: 1, sampleRate: 1, numberOfChannels: 1 };

/** An ordinary sector of waves, without a boss, flown by `hand` with `wing` squadmates (by default every other seed has three) till it is won or `most` s are over. Every EVERY steps: `{ t, wave, fighting, level, number, seen, heard }`, `heard` what is played: -1 its
 *  lead-in, null no fight's music. */
export async function flownHeat({ sector, seed = 1, wing = seed % 2 ? 0 : 3, hand = 'average', most = 240 }) {
  const sim = squadronSim({ number: sector, seed, wing, level: HANDS[hand].level }), fly = shooter(HANDS[hand], seed, { hunts: true, tires: true, takes: (e) => !(rests.get(e.id) > sim.time) }), rests = new Map();
  let after = null, since = 0;
  const pilot = () => { // after one foe for too long they try another
    const does = fly(sim), foe = fly.foe();
    if (foe !== after) [after, since] = [foe, sim.time];
    else if (foe && sim.time - since > TRIES) rests.set(foe.id, sim.time + RESTS);
    return does;
  };
  const heat = createHeat(), ctx = createOffline(1000), bars = createBars(), fight = createFight(ctx, ctx.destination, bars, () => Promise.resolve(SOUND)), looks = [];
  let state = null, hurt = false, won = false, rested = Infinity, level = 0, ended = 0;
  const conduct = createConductor(new Proxy({}, { get: (_, name) => (x) => {
    if (name === 'setScene') state = x;
    else if (name === 'setHurt') hurt = x;
    else if (name === 'setHeat') level = x;
    else if (name === 'endMusic') won = true;
  } }));
  for (let i = 0; i * DT < most && ended < 8; i++) {
    sim.step(DT, pilot());
    const events = sim.drainEvents(), fighting = ordinary(state);
    conduct(events, sim);
    heat.step(events, sim, ordinary(state), state?.stage === SECTOR.last);
    const { dmg } = sim.player;
    if (dmg.hull <= LOW * dmg.hullMax) dmg.hull = dmg.hullMax;
    rested = fighting ? 0 : rested + DT;
    if (sim.cleared) ended += DT;
    ctx.currentTime = sim.time;
    if (i % EVERY) continue;
    if ((i / EVERY) % TICK === 0) {
      fight.tell(fighting || rested < REST || fight.level() !== null ? pack : null, level, hurt, false, !fighting && (won || rested >= REST));
      fight.run(ctx.currentTime);
      await null; await null; await null;
    }
    looks.push({ t: sim.time, wave: sim.waveIndex, fighting, level, number: heat.number(), seen: { ...heat.seen }, heard: fight.level() });
  }
  return { looks, cleared: sim.cleared, fell: !sim.player.alive, wing, waves: sim.waveTotal, bar: pack.bar };
}
/** Of a flight's fight, breathers and all: its seconds, how full each part is on average, the mean number, the share of each level 0 to 4 asked for and played, and how often the played one changes. */
export function heatShares({ looks }) {
  const last = looks.findLastIndex((x) => x.fighting), of = looks.slice(looks.findIndex((x) => x.fighting), last + 1), share = (what) => of.filter(what).length / of.length, LEVELS = [0, 1, 2, 3, 4];
  return {
    fought: of.at(-1).t - of[0].t, mean: of.reduce((sum, x) => sum + x.number, 0) / of.length,
    full: Object.fromEntries(Object.keys(FULL).map((k) => [k, of.reduce((sum, { seen }) => sum + Math.min(1, seen[k] / FULL[k]), 0) / of.length])),
    asked: LEVELS.map((n) => share((x) => x.level === n)), played: LEVELS.map((n) => share((x) => x.heard === n)), steps: of.filter((x, i) => i && x.heard !== of[i - 1].heard).length,
  };
}
