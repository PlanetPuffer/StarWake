// How often quarter is asked and a one on one called (src/sim/parley.js), for tuning story.js QUARTER and CHALLENGE. The
// whole-run bot (radiorun.mjs) is too poor a pilot to meet either, so it is put together from two halves:
// - which flights are met, from the war's model (tests/warkit.js): careers of runs over the real route cards and rival
//   flights, each with its pilots' memory, oaths and nemeses;
// - what comes of them, from those very flights fought in the sim by tests/handskit.js's scripted hands, every draw made
//   to come out, then scaled by the odds. A "moment" is a sector with an ask, a call or both.
// A flight takes some 0.1 s to fight; they are split over --jobs processes.
//
//   node tests/tools/parleyrates.mjs [--careers 40] [--runs 30] [--fights 300] [--wings 0,3] [--hands average,good]
//     [--reach 4-10,10-16] [--jobs 6]
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRng } from '../../src/core/rng.js';
import { forwardOf } from '../../src/sim/flight.js';
import { startingProgress } from '../../src/sim/progress.js';
import { CHALLENGE, QUARTER } from '../../src/sim/story.js';
import { HANDS, PILOTS, squadronSim } from '../handskit.js';
import { DT } from '../simkit.js';
import { ORDINARY, fly, mates } from '../warkit.js';
import { Vector3 } from 'three';
import { fightSlot } from '../../scripts/test-slots.mjs';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const CAREERS = Number(option('--careers', 40)), RUNS = Number(option('--runs', 30)), FIGHTS = Number(option('--fights', 300));
const JOBS = Number(option('--jobs', 6)), SECONDS = 120;
const percent = (n, of) => `${of ? ((100 * n) / of).toFixed(1) : 0}%`;

/** Every rival flight the careers meet (squadron duels apart) flying to `reach`, and the runs and sectors they took. */
function met(reach) {
  const n = { runs: 0, sectors: 0, flights: [] }, play = { ...ORDINARY, reach };
  for (let seed = 0; seed < CAREERS; seed++) {
    const rng = createRng(seed).fork('parley rates');
    let progress = { ...startingProgress(seed), side: 'compact' };
    for (let r = 0; r < RUNS; r++) {
      const to = rng.int(...reach), flown = fly(progress, rng, to, play, mates);
      progress = flown.progress;
      n.runs++;
      n.sectors += to;
      n.flights.push(...flown.fights.filter((f) => !f.duel));
    }
  }
  return n;
}

/** Flight `i` fought by `hands` with `wing` mates: how often it asked (and was left be) and called (and was answered). */
function fought(flight, i, wing, hands) {
  const n = { asked: 0, given: 0, called: 0, taken: 0 };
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
  return n;
}

/** The sample of `reach`'s flights to fight, evenly through them. */
function sampleOf(reach) {
  const m = met(reach), every = Math.max(1, m.flights.length / FIGHTS);
  return { m, sample: Array.from({ length: Math.min(FIGHTS, m.flights.length) }, (_, i) => m.flights[Math.floor(i * every)]) };
}

if (process.send) { // a job: fight every `of`th of each sample from `part`
  process.once('message', ({ tasks, part, of }) => {
    process.send(tasks.map(({ sample, wing, hands }) => sample.map((f, i) => (i % of === part ? fought(f, i, wing, hands) : null))), () => process.disconnect());
  });
} else {
  const sampling = await fightSlot(); // the careers are flown here before any job is
  const reaches = option('--reach', `${ORDINARY.reach.join('-')},10-16`).split(',').map((r) => r.split('-').map(Number));
  const tasks = reaches.flatMap((reach) => {
    const { m, sample } = sampleOf(reach);
    return option('--wings', '0,3').split(',').map(Number).flatMap((wing) => option('--hands', 'average,good').split(',').map((hands) => ({ reach, m, sample, wing, hands })));
  });
  sampling.release();
  const parts = await Promise.all(Array.from({ length: JOBS }, async (_, part) => {
    const slot = await fightSlot();
    return new Promise((done, fail) => {
      const job = fork(fileURLToPath(import.meta.url), args, { env: { ...process.env, ...slot.env } });
      slot.child(job.pid);
      job.once('message', done);
      job.once('error', fail);
      job.once('exit', slot.release);
      job.send({ tasks: tasks.map(({ sample, wing, hands }) => ({ sample, wing, hands })), part, of: JOBS });
    });
  }));
  let last = '';
  tasks.forEach(({ reach, m, sample, wing, hands }, t) => {
    if (String(reach) !== last) {
      last = String(reach);
      console.log(`to sector ${reach.join(' to ')}: ${CAREERS} careers of ${RUNS} runs, ${(m.sectors / m.runs).toFixed(1)} sectors a run, a rival flight in ${percent(m.flights.length, m.sectors)}; ${sample.length} of the ${m.flights.length} fought`);
    }
    const all = sample.map((_, i) => parts[i % JOBS][t][i]), scale = m.flights.length / sample.length / m.runs;
    const sum = (of) => all.reduce((s, n) => s + of(n), 0);
    const quarters = sum((n) => n.asked) * QUARTER.odds * scale, calls = sum((n) => n.called) * CHALLENGE.odds * scale;
    const moments = sum((n) => 1 - (1 - QUARTER.odds) ** n.asked * (1 - CHALLENGE.odds * Math.min(1, n.called))) * scale;
    const of = (x) => `${x.toFixed(3)} a run (${percent(x, m.sectors / m.runs)} of sectors)`;
    console.log(`  ${hands} wing ${wing}: ${sum((n) => n.asked)} asked (${sum((n) => n.given)} left be), ${sum((n) => n.called)} called (${sum((n) => n.taken)} hit in time), draws all out`);
    console.log(`    quarter ${of(quarters)}, one on one ${of(calls)}, a moment ${of(moments)}: one in ${(1 / moments).toFixed(1)} runs`);
  });
}
