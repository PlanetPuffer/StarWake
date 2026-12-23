// A squadron duel flown in the sim by scripted hands (the squadron duel design, §4.1), from its half wave to its end:
// for tests/duelsim.test.js and tests/tools/duelfight.mjs. Not a test file itself.
import { castFor, newWar } from '../src/sim/campaign.js';
import { DUEL, theirShips } from '../src/sim/duel.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { HANDS, matesAt, shooter } from './handskit.js';
import { DT, controls } from './simkit.js';

/**
 * The hands a duel is measured with: handskit.js's good and average, and a weak pilot, whose aim wanders and trails
 * about twice as far as an average one's, in level 2 gear.
 */
export const DUEL_HANDS = Object.freeze({
  good: HANDS.good, average: HANDS.average, weak: Object.freeze({ level: 2, wander: 2.4, lag: 0.2, cone: 16, reach: 600 }),
});

/** The rosters §4.1's prototype measured, and rookies: your wing's places and tier, and the sector. */
export const DUEL_ROSTERS = Object.freeze({
  'rookies 3 v 4, s5': Object.freeze({ wing: 3, tier: 'rookie', number: 5 }),
  'regulars 2 v 3, s5': Object.freeze({ wing: 2, tier: 'regular', number: 5 }),
  'regulars 4 v 5, s8': Object.freeze({ wing: 4, tier: 'regular', number: 8 }),
  'veterans 4 v 4, s12': Object.freeze({ wing: 4, tier: 'veteran', number: 12 }),
});

/**
 * A duel sector ready to step: `wing` places of `side`'s, `mates` of them named (at `tier`), in sector `number` against
 * the rival cast of campaign `seed`, with a ship and loadout at `level`. `sworn`: whoever leads them has a score to
 * settle with you, and your first mate with them (story.js).
 */
export function duelSim({ side = 'compact', number = 8, wing = 4, mates = wing, tier = 'regular', level = 3, seed = 1, sworn = false } = {}) {
  const rival = SIDE_IDS.find((s) => s !== side), item = (id) => ({ id, level });
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  const start = startingProgress(seed);
  const ship = shipStats({ ...start, side, fleet: { ...start.fleet, wayfarer: { ...start.fleet.wayfarer, tracks } } });
  const mix = Object.freeze({ kind: 'squadron', role: 'attack', wing, duel: Object.freeze({ theirs: theirShips(wing, tier) }) });
  const cast = castFor(newWar(seed).campaign, side), yours = matesAt(side, tier, mates, seed);
  if (sworn) {
    for (const p of cast) p.owes = 'you';
    if (mates > 0) yours[0] = { ...yours[0], deeds: cast.map((p) => ({ what: 'fell', who: p.id, name: p.callsign, at: 1 })) };
  }
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, cast, yours),
    sector: number, boss: null, planet: false, twist: null, territory: fillTerritory('rival1', side, rival), mix,
  };
  return createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}

/**
 * A duel flown by `hands` (DUEL_HANDS; null: nobody at the stick) with you killable, for at most `seconds`:
 * `{ result ('won', 'lost', 'drawn' or 'undecided'), died, seconds (since they arrived), sector (the whole sector's),
 * yours and theirs: { down, pulled, booked (pilots out afterwards) }, sim }`, theirs also `ran` (pulled before the end). `log` is told every event.
 */
export function fightDuel({ hands = 'average', seconds = 420 + DUEL.limit, log = null, ...opts } = {}) {
  const h = hands ? DUEL_HANDS[hands] : null;
  const sim = duelSim({ level: h?.level ?? 3, ...opts }), p = sim.player;
  const fly = h ? shooter(h, opts.seed ?? 1) : (s) => controls(s);
  sim.invincible = false;
  const out = { result: 'undecided', died: false, seconds: 0, sector: 0, yours: { down: 0, pulled: 0, booked: 0 }, theirs: { down: 0, pulled: 0, ran: 0, booked: 0 }, sim };
  const theirs = new Set();
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, fly(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'pilotArrive') theirs.add(ev.id);
      else if (ev.type === 'pilotDown') out.theirs.down++;
      else if (ev.type === 'pilotOut') {
        out.theirs.pulled++;
        if (!sim.duel.over) out.theirs.ran++; // left hurt, not with their side as it ended
      }
      else if (ev.type === 'wingDown') out.yours.down++;
      else if (ev.type === 'wingOut') out.yours.pulled++;
      log?.(ev, sim.time, sim);
    }
    if (!p.alive || sim.phase === 'gate') break;
  }
  const ids = { yours: new Set(sim.duel.mates.map((m) => m.id)), theirs: new Set(sim.duel.foes.map((m) => m.id)) };
  for (const side of ['yours', 'theirs']) out[side].booked = [...ids[side]].filter((id) => sim.pilotLog[id]?.downed && !sim.pilotLog[id].reserve).length;
  out.died = !p.alive;
  out.result = sim.duel.over ?? (out.died ? 'lost' : 'undecided');
  out.seconds = sim.duel.t - sim.duel.closing;
  out.sector = sim.time;
  return out;
}
