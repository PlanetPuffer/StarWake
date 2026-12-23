// How often quarter is asked and a one on one called (src/sim/parley.js), for tuning story.js QUARTER and CHALLENGE. The
// whole-run bot (radiorun.mjs) is too poor a pilot to meet either, so it is put together from two halves:
// - who is met, from the war's model (tests/warkit.js): careers of runs over the real route cards and rival flights, and
//   of their rivals those who could ask (a nerve that breaks them off) and the sectors where one could call you out;
// - what comes of them, from fights in the sim (tests/flightkit.js) by tests/handskit.js's scripted hands, every draw
//   made to come out: how often a nervous rival lasts to break off, and a lone one long enough to call.
//
//   node tests/tools/parleyrates.mjs [--careers 40] [--runs 30] [--seeds 40] [--sector 8] [--wings 0,3] [--hands average,good]
import { createRng } from '../../src/core/rng.js';
import { startingProgress } from '../../src/sim/progress.js';
import { rivalFlying } from '../../src/sim/pilots.js';
import { CHALLENGE, QUARTER, mayAsk, mayCall, oaths } from '../../src/sim/story.js';
import { flightSim } from '../flightkit.js';
import { PILOTS } from '../handskit.js';
import { DT } from '../simkit.js';
import { ORDINARY, fly, mates } from '../warkit.js';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const CAREERS = Number(option('--careers', 40)), RUNS = Number(option('--runs', 30)), SEEDS = Number(option('--seeds', 40));
const SECTOR = Number(option('--sector', 8)), SECONDS = 120;
const percent = (n, of) => `${of ? ((100 * n) / of).toFixed(1) : 0}%`;
const nervous = (p) => p.habit !== 'stubborn' && rivalFlying(p.traits).breakAt > 0;

function met() {
  const n = { runs: 0, sectors: 0, withRival: 0, rivals: 0, nervous: 0, call: 0 };
  for (let seed = 0; seed < CAREERS; seed++) {
    const rng = createRng(seed).fork('parley rates');
    let progress = { ...startingProgress(seed), side: 'compact' };
    for (let r = 0; r < RUNS; r++) {
      const reach = rng.int(...ORDINARY.reach), flown = fly(progress, rng, reach, ORDINARY, mates);
      progress = flown.progress;
      n.runs++;
      n.sectors += reach;
      for (const f of flown.fights) {
        if (f.duel) continue;
        const { theirs } = oaths(f.theirs, f.mates);
        const flying = f.theirs.map((p) => ({ ...p, sworn: theirs?.rival === p ? theirs : null }));
        n.withRival++;
        n.rivals += flying.length;
        n.nervous += flying.filter((p) => mayAsk(p) && nervous(p)).length;
        if (flying.length === 1 && mayCall(flying[0])) n.call++;
      }
    }
  }
  return n;
}

/** Fights of `size` rivals against `hands` with `wing` mates: of the nervous rivals those who asked, and of the lone steady ones those who called and were answered. */
function fought(size, wing, hands) {
  const n = { nervous: 0, asked: 0, given: 0, steady: 0, called: 0, taken: 0 };
  for (let seed = 1; seed <= SEEDS; seed++) {
    const { sim, pilots, ships } = flightSim({ number: SECTOR, size, wing, seed });
    for (const e of ships) {
      e.pilot.rival = true;
      e.nature = { asks: true, calls: true };
    }
    n.nervous += pilots.filter(nervous).length;
    const steady = size === 1 && pilots[0].traits.nerve >= CHALLENGE.nerve;
    if (steady) n.steady++;
    const hand = PILOTS[hands](seed);
    sim.invincible = false;
    for (let i = 0; i < SECONDS / DT && sim.player.alive && sim.enemies.some((e) => e.alive && e.role === 'rival'); i++) {
      sim.step(DT, hand(sim));
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'quarterAsked') n.asked++;
        else if (ev.type === 'quarterGiven') n.given++;
        else if (ev.type === 'calledOut') n.called++;
        else if (ev.type === 'challengeTaken') n.taken++;
      }
    }
  }
  return n;
}

const m = met();
console.log(`met, ${CAREERS} careers of ${RUNS} runs: ${(m.sectors / m.runs).toFixed(1)} sectors a run, a rival in ${percent(m.withRival, m.sectors)}; rivals a run ${(m.rivals / m.runs).toFixed(2)}, of them nervous ${percent(m.nervous, m.rivals)}; sectors where one could call ${percent(m.call, m.sectors)} (${(m.call / m.runs).toFixed(3)} a run)`);
for (const wing of option('--wings', '0,3').split(',').map(Number)) for (const hands of option('--hands', 'average,good').split(',')) {
  const lone = fought(1, wing, hands), flight = fought(3, wing, hands);
  const asks = (lone.asked + flight.asked) / Math.max(1, lone.nervous + flight.nervous), calls = lone.called / Math.max(1, lone.steady);
  const quarters = (m.nervous / m.runs) * asks * QUARTER.odds, challenges = (m.call / m.runs) * calls * CHALLENGE.odds;
  console.log(`${hands} wing ${wing}: of nervous rivals ${percent(lone.asked, lone.nervous)} broke off alone and ${percent(flight.asked, flight.nervous)} in a flight of 3 (${lone.given + flight.given} of ${lone.asked + flight.asked} then left be); of lone steady ones ${percent(lone.called, lone.steady)} lasted to call, ${lone.taken} of ${lone.called} hit in time`);
  console.log(`  so: quarter asked ${quarters.toFixed(3)} a run (${percent(quarters, m.sectors / m.runs)} of sectors), a one on one called ${challenges.toFixed(3)} a run (${percent(challenges, m.sectors / m.runs)} of sectors)`);
}
