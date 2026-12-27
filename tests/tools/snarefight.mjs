// The jump trap flown by scripted hands (tests/snarekit.js), and the sector's first wave alone for comparison: seconds
// to the gate, deaths, and the share of hull and shield taken. No hand is a person.
//
//   node tests/tools/snarefight.mjs [--sectors 6,8,12] [--hands average,good] [--seeds 9] [--claw 60] [--side compact]
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { CLAW_HULL } from '../../src/sim/snare.js';
import { createSim } from '../../src/sim/world.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { HANDS, squadronSim } from '../handskit.js';
import { snareHand } from '../snarekit.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opt = (n, d) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : d);
const list = (n, d) => opt(n, d).split(',');
const SEEDS = +opt('seeds', 9), CLAW = +opt('claw', CLAW_HULL), side = opt('side', 'compact'), LIMIT = 300;
const median = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN);

function fly(number, hands, seed, trap) {
  const level = HANDS[hands].level, item = (id) => ({ id, level });
  const run = {
    ...createRun(seed, [], 'wayfarer', side), sector: number, boss: null, planet: false, twist: null, mix: SOLO,
    territory: fillTerritory('rival1', side, side === 'compact' ? 'hegemony' : 'compact'), leg: trap ? 'trap' : 'space', snared: trap,
  };
  const sim = createSim({
    ...sectorOptions(run), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
  for (const part of sim.snare?.parts ?? []) part.dmg.hull = part.dmg.hullMax = CLAW * sim.difficulty.hull;
  const pilot = snareHand(HANDS[hands], seed), p = sim.player, total = p.dmg.hullMax + p.dmg.shieldMax;
  let taken = 0, was = p.dmg.hull + p.dmg.shield;
  // the trap: to its gate. Alone: to the first wave's end.
  const done = () => (trap ? sim.phase === 'gate' : sim.phase === 'breather' || sim.phase === 'boss');
  for (let i = 0; i < LIMIT / DT && p.alive && !done(); i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
    const now = p.dmg.hull + p.dmg.shield;
    taken += Math.max(0, was - now);
    was = now;
  }
  return { died: !p.alive, time: done() ? sim.time : null, taken: taken / total };
}

console.log(`claws ${CLAW}, ${side}, ${SEEDS} seeds`);
for (const number of list('sectors', '6,8,12').map(Number)) {
  for (const hands of list('hands', 'average,good')) {
    for (const trap of [false, true]) {
      const r = Array.from({ length: SEEDS }, (_, i) => fly(number, hands, i + 1, trap));
      const times = r.filter((x) => x.time !== null).map((x) => x.time);
      console.log(`s${number} ${hands} ${trap ? 'trap      ' : 'wave alone'}: died ${r.filter((x) => x.died).length}/${SEEDS}, unfinished ${r.filter((x) => !x.died && x.time === null).length}, done in ${median(times).toFixed(0)} s (${Math.min(...times).toFixed(0)}-${Math.max(...times).toFixed(0)}), taken ${(100 * median(r.map((x) => x.taken))).toFixed(0)}%`);
    }
  }
}
