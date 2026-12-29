// What the berth (src/sim/storyrelics.js), which begins a run at sector 4, is worth against an ordinary run: runs flown sector after
// sector till the ship is lost, by tests/handskit.js's hand, from the first sector and from the berth's, the same seeds. The
// sectors are the run's own cards, flown as solo ones in space (no planet, twist, objective or boss: the hand flies no boss as a player does); the hull is carried on as the game does.
// Prints, for each: sectors won a run, minutes a run, and what it banks a run and an hour (credits, mastery, and the war's weight), an hour counted
// with `--warp` s for every jump and `--dock` s for every run besides the fights. For a change to the berth or to what a sector pays.
//   node tests/tools/berth.mjs [--runs first,berth] [--hands average] [--most 14] [--seeds 1-12] [--side compact] [--warp 20] [--dock 60] [--each]
import { runWeight } from '../../src/sim/campaign.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { startingProgress } from '../../src/sim/progress.js';
import { advanceRun, atWarp, createRun, endRun, routeCards, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';
import { HANDS, shooter, squadronSim } from '../handskit.js';
import { DT, controls } from '../simkit.js';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const LAST = +opt('most', 14), SIDE = opt('side', 'compact'), hands = opt('hands', 'average'), WARP = +opt('warp', 20), DOCK = +opt('dock', 60);
const [first, last] = opt('seeds', '1-12').split('-').map(Number);
const CAP = 900; // sim seconds a sector's fight is given: past it he gives the run up
const PLAIN = Object.freeze({ planet: false, twist: null, capital: null, battle: null, mix: SOLO, spaceWaves: null, boss: null, deadShip: false });
const DONE = Object.freeze({ heard: 20, done: 5, rank: 10 });

/** One run of `seed`: what became of it, and what it banked. */
function flown(seed, berth) {
  const { level } = HANDS[hands], item = (id) => ({ id, level }), { ship } = squadronSim({ side: SIDE, number: 4, wing: 0, level, seed });
  const made = createRun(seed, [], 'wayfarer', SIDE, {}, null, [], [], '', null, null, [], undefined, { ...DONE, ...(berth && { relic: 'berth' }) });
  let run = { ...made, ...PLAIN }, time = 0;
  const pays = []; // a sector's credits and seconds
  for (;;) {
    const sim = createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
    const pilot = shooter(HANDS[hands], seed * 100 + run.sector, { hunts: true }), p = sim.player, was = sim.score;
    let fought = 0;
    for (; p.alive && !sim.gate && fought < CAP; fought += DT) { sim.step(DT, pilot(sim)); sim.drainEvents(); }
    for (let i = 0; i < 8 / DT && p.alive && sim.gate; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); } // what is still adrift comes in
    time += fought + 8;
    pays.push([run.sector, Math.round((sim.score - was) / 10), Math.round(fought), p.alive ? '' : 'lost']);
    if (!p.alive || !sim.gate || run.sector >= LAST) {
      const { summary } = endRun(run, sim, { ...startingProgress(1), side: SIDE });
      const jumps = run.sector - (run.skipped ?? 0) - 1;
      return { won: summary.sectorsCleared, reached: run.sector, hours: (time + jumps * WARP + DOCK) / 3600, credits: summary.credits, mastery: summary.mastery.reduce((n, m) => n + m.gained, 0), weight: runWeight(run.sector - (run.skipped ?? 0)), stalled: p.alive && !sim.gate ? 1 : 0, pays };
    }
    const warped = atWarp(run, sim), card = routeCards(warped)[0];
    run = { ...advanceRun(warped, sim, { ...card, ...PLAIN }), deadShip: false, snared: false, leg: 'space' };
  }
}

for (const name of opt('runs', 'first,berth').split(',')) {
  const all = [];
  for (let seed = first; seed <= last; seed++) all.push(flown(seed, name === 'berth'));
  if (args.includes('--each')) all.forEach((r, i) => console.log(`  ${first + i}: ${r.credits} in ${(60 * r.hours).toFixed(1)} min | ${r.pays.map((x) => x.join(' ')).join(' | ')}`));
  const sum = (k) => all.reduce((n, r) => n + r[k], 0), hours = sum('hours'), a = (k) => (sum(k) / all.length).toFixed(2), h = (k) => (sum(k) / hours).toFixed(1);
  console.log(`${name}, ${hands}, seeds ${first}-${last}: ${a('won')} sectors won a run, reached ${a('reached')}, ${(60 * hours / all.length).toFixed(1)} min a run, stalled ${sum('stalled')}; a run ${a('credits')} credits, ${a('mastery')} mastery, weight ${a('weight')}; an hour ${h('credits')} credits, ${h('mastery')} mastery, ${h('won')} sectors won`);
}
