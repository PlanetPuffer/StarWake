// How often quarter is asked and a one on one called (src/sim/parley.js), for tuning story.js QUARTER and CHALLENGE. The
// whole-run bot (radiorun.mjs) is too poor a pilot to meet either, so it is put together from two halves:
// - which flights are met, from the war's model (tests/warkit.js): careers of runs over the real route cards and rival
//   flights, each with its pilots' memory, oaths and nemeses;
// - what comes of them, from a sample of those very flights fought in the sim by tests/handskit.js's scripted hands, every
//   draw made to come out, then scaled by the odds.
//
//   node tests/tools/parleyrates.mjs [--careers 40] [--runs 30] [--fights 150] [--wings 0,3] [--hands average,good]
import { createRng } from '../../src/core/rng.js';
import { forwardOf } from '../../src/sim/flight.js';
import { startingProgress } from '../../src/sim/progress.js';
import { CHALLENGE, QUARTER } from '../../src/sim/story.js';
import { HANDS, PILOTS, squadronSim } from '../handskit.js';
import { DT } from '../simkit.js';
import { ORDINARY, fly, mates } from '../warkit.js';
import { Vector3 } from 'three';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const CAREERS = Number(option('--careers', 40)), RUNS = Number(option('--runs', 30)), FIGHTS = Number(option('--fights', 150));
const SECONDS = 120;
const percent = (n, of) => `${of ? ((100 * n) / of).toFixed(1) : 0}%`;

/** Every rival flight the careers meet (squadron duels apart), and the runs and sectors they took. */
function met() {
  const n = { runs: 0, sectors: 0, flights: [] };
  for (let seed = 0; seed < CAREERS; seed++) {
    const rng = createRng(seed).fork('parley rates');
    let progress = { ...startingProgress(seed), side: 'compact' };
    for (let r = 0; r < RUNS; r++) {
      const reach = rng.int(...ORDINARY.reach), flown = fly(progress, rng, reach, ORDINARY, mates);
      progress = flown.progress;
      n.runs++;
      n.sectors += reach;
      n.flights.push(...flown.fights.filter((f) => !f.duel));
    }
  }
  return n;
}

/** `flights` fought by `hands` with `wing` mates: how many asked, were left be, called and were answered. */
function fought(flights, wing, hands) {
  const n = { asked: 0, given: 0, called: 0, taken: 0 };
  flights.forEach((flight, i) => {
    const sim = squadronSim({ number: flight.sector, wing, level: HANDS[hands].level, seed: i + 1 });
    sim.phaseTimer = Infinity;
    const f = sim.player.flight;
    for (const e of sim.spawnFlight(flight.theirs, f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 700))) e.nature = { asks: true, calls: true };
    const hand = PILOTS[hands](i + 1);
    sim.invincible = false;
    for (let t = 0; t < SECONDS / DT && sim.player.alive && sim.enemies.some((e) => e.alive && e.role === 'rival'); t++) {
      sim.step(DT, hand(sim));
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'quarterAsked') n.asked++;
        else if (ev.type === 'quarterGiven') n.given++;
        else if (ev.type === 'calledOut') n.called++;
        else if (ev.type === 'challengeTaken') n.taken++;
      }
    }
  });
  return n;
}

const m = met();
const every = Math.max(1, Math.floor(m.flights.length / FIGHTS)), sample = m.flights.filter((_, i) => i % every === 0).slice(0, FIGHTS);
console.log(`met, ${CAREERS} careers of ${RUNS} runs: ${(m.sectors / m.runs).toFixed(1)} sectors a run, a rival flight in ${percent(m.flights.length, m.sectors)}; ${sample.length} of the ${m.flights.length} fought`);
for (const wing of option('--wings', '0,3').split(',').map(Number)) for (const hands of option('--hands', 'average,good').split(',')) {
  const n = fought(sample, wing, hands), scale = m.flights.length / sample.length / m.runs;
  const quarters = n.asked * scale * QUARTER.odds, calls = n.called * scale * CHALLENGE.odds;
  console.log(`${hands} wing ${wing}: ${n.asked} asked (${n.given} left be) and ${n.called} called (${n.taken} hit in time) with every draw made to come out`);
  console.log(`  so: quarter asked ${quarters.toFixed(3)} a run (${percent(quarters, m.sectors / m.runs)} of sectors), a one on one called ${calls.toFixed(3)} a run (${percent(calls, m.sectors / m.runs)} of sectors)`);
}
