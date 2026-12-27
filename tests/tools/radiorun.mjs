// What a run's radio sounds like: flies whole runs in the sim and prints everything said on it, your squadron's and the
// other side's (in brackets after their names; [centre] a hail), in order, with the moments around it. For reading as a person would, and for counting what is said again over a career, which
// tests/tools/radiorepeat.mjs only models. About a minute of machine time a run.
//
//   node tests/tools/radiorun.mjs [--runs N] [--seed N] [--side compact|hegemony] [--reach 4-10] [--return] [--switch N] [--fall] [--quiet]
//   e.g. node tests/tools/radiorun.mjs --runs 3 --seed 1
//
// A career: each run launched, routed at random and banked as the game does (createRun, routeCards, advanceRun, endRun), so
// the squadron grows, dies and recovers, and what was heard is remembered. Every sector is flown (a fleet battle, where your
// mates come late, is skipped), each to its gate, a planet's descent or FLIGHT_MAX. The pilot is no person: it weaves, aims
// at its target and fires; its hull stops at a tenth, so it sees every kind of moment and never dies, and the run ends, shot
// down, in the last sector it reaches (4 to 10, evenly). After each run it prints what the war's pilots came to remember of
// it (memory.js), as their dossiers say it. A rival seldom meets the same mate twice, so to hear what is said of the past:
// It ends with what parleys (parley.js) came about. --return brings one you have met before (one of the run's cast) into every sector flown, RETURN_AT seconds in, and
// --switch N changes your side from the Nth run on. --fall lets the last sector of each run kill the pilot, so whoever does
// has their word. --quiet prints the counts alone: the squad's lines and their repeats, the other side's beside them, and in
// how many runs a rival was heard at all.
import { Vector3 } from 'three';
import { createRng, hashSeed } from '../../src/core/rng.js';
import { castFor, lineFor, toggleMate } from '../../src/sim/campaign.js';
import { upOf } from '../../src/sim/flight.js';
import { flownOf, remembered } from '../../src/sim/memory.js';
import { pastFor } from '../../src/sim/warpast.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../../src/sim/run.js';
import { STANDING_RANKS } from '../../src/sim/sides.js';
import { squadronFor } from '../../src/sim/squadron.js';
import { createSim } from '../../src/sim/world.js';
import { lineOf, repeats } from '../radiokit.js';
import { DT, controls } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const RUNS = Number(option('--runs', 3)), SEED = Number(option('--seed', 1)), QUIET = args.includes('--quiet');
const FALL = args.includes('--fall'), RETURN = args.includes('--return'), SWITCH = Number(option('--switch', Infinity));
let side = option('--side', 'compact');
const RETURN_AT = 20; // seconds
const known = new Set(); // the rivals met in any sector flown (see --return)
const REACH = option('--reach', '4-10').split('-').map(Number);
const SLOTS_RANK = 5; // the standing rank flown at: four squadron slots
const FLIGHT_MAX = 300; // seconds
const print = (text) => { if (!QUIET) console.log(text); };
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** The pilot's controls: at its target, weaving, firing when on it. */
function pilot(sim, i) {
  const p = sim.player, f = p.flight, e = p.target;
  if (!e) return controls(sim, { throttle: 0.6 });
  const aimUp = upOf(f.quaternion, new Vector3());
  const aimDir = (p.hasLead ? p.lead.clone() : e.flight.position.clone()).sub(f.position).normalize().applyAxisAngle(aimUp, 0.12 * Math.sin(i * DT * 1.3));
  return controls(sim, { aimDir, aimUp, throttle: 0.6, fire: p.onTarget });
}

/** What the career's sectors brought: those flown, those a rival came to, and each step of a parley (parley.js). */
const tally = { flown: 0, withRival: 0 };
const PARLEYS = ['quarterAsked', 'quarterGiven', 'quarterRefused', 'calledOut', 'challengeTaken', 'challengePassed', 'challengeOff', 'challengeWon', 'rivalHolds'];
for (const type of PARLEYS) tally[type] = 0;

/** What happened, in a few words, or null for what is not worth a line of the transcript. */
function moment(ev) {
  switch (ev.type) {
    case 'waveStart': return `wave ${ev.index + 1} of ${ev.total}`;
    case 'bossArrive': return `${ev.role} arrives`;
    case 'wingDown': return `${ev.callsign} is shot down`;
    case 'pilotArrive': return `rival ${ev.callsign} arrives`;
    case 'aceArrive': return `the ace ${ev.name} arrives`;
    case 'reaverArrive': return 'a Reaver arrives';
    case 'riderFuse': return ev.callsign ? `${ev.callsign} is taken by the Bloom` : null;
    case 'playerDestroyed': return 'you are shot down';
    case 'pilotDown': return `rival ${ev.callsign} is shot down`;
    case 'sectorClear': return 'sector clear';
    case 'helpCall': return `${ev.callsign} calls for help`;
    case 'helped': return `you answer ${ev.callsign}: trust ${ev.trust}`;
    case 'rescue': return `${ev.callsign} comes for you`;
    case 'tailWarned': return 'you are warned';
    case 'quarterAsked': return `rival ${ev.callsign} asks for quarter`;
    case 'quarterGiven': return `${ev.callsign} is let go`;
    case 'quarterRefused': return `no quarter for ${ev.callsign}`;
    case 'calledOut': return `rival ${ev.callsign} calls you out`;
    case 'challengeTaken': return `one on one with ${ev.callsign}`;
    case 'challengePassed': return `${ev.callsign}'s challenge passes`;
    case 'challengeOff': return `the one on one is off (${ev.why})`;
    case 'challengeWon': return 'the one on one is won';
    case 'rivalHolds': return `${ev.callsign} holds fire`;
    default: return null;
  }
}

/** Fly `sim` out: its lines, each with the key of the line it was, printed with the moments round them. */
function fly(sim, back, last) {
  const lines = [];
  let rival = false;
  sim.player.dmg.floor = 0.1;
  for (let i = 0; i < FLIGHT_MAX / DT; i++) {
    for (const ev of sim.drainEvents()) {
      if (ev.type in tally) tally[ev.type]++;
      else if (ev.type === 'pilotArrive') rival = true;
      if (ev.type === 'callout') {
        lines.push(ev);
        print(`  ${clock(sim.time)}  ${ev.name.toUpperCase()}${ev.foe ? ` (${ev.side})` : ev.echo ? ' (echo)' : ''}:${ev.hail ? ' [centre]' : ''} ${ev.text}`);
      } else if (moment(ev)) print(`  ${clock(sim.time)}      (${moment(ev)})`);
    }
    if (sim.phase === 'gate' || sim.phase === 'descend' || (!sim.player.alive && i % 600 === 0)) break;
    if (last && FALL && i === RETURN_AT / DT) sim.player.dmg.floor = 0;
    if (back && i === RETURN_AT / DT && !sim.pilotLog[back.id]) sim.spawnRival(back, sim.player.flight.position.clone().add(new Vector3(0, 0, -700)));
    sim.step(DT, pilot(sim, i));
  }
  tally.flown++;
  if (rival) tally.withRival++;
  return lines;
}

const rank = { points: STANDING_RANKS[SLOTS_RANK - 1] };
let progress = { ...startingProgress(SEED), side, standing: { compact: rank, hegemony: rank } };
const runs = [];
for (let r = 0; r < RUNS; r++) {
  if (r + 1 === SWITCH) {
    side = side === 'compact' ? 'hegemony' : 'compact';
    progress = { ...progress, side };
    print(`\nYou change sides: now flying for the ${side}.`);
  }
  const { perks } = shipStats(progress);
  let { campaign } = progress.war;
  for (const p of campaign.rosters[side]) if (p.out === 0 && campaign.squadron[side].length < perks.squadSlots) campaign = toggleMate(campaign, side, p.id, perks.squadSlots) ?? campaign;
  progress = { ...progress, war: { ...progress.war, campaign } };
  const rng = createRng(hashSeed(SEED, 'radio run', r)), reach = rng.int(...REACH);
  const mates = squadronFor(campaign, side, perks), loadouts = { wayfarer: mergeLoadout({}) };
  let run = createRun(hashSeed(SEED, 'run', r), [], 'wayfarer', side, loadouts, lineFor(campaign, side), castFor(campaign, side), mates, progress.heard, pastFor(progress.war, side, perks.squadSlots));
  print(`\nRUN ${r + 1}, to sector ${reach}. With you: ${mates.map((m) => `${m.callsign} (${m.tier}, ${m.habit}, ${m.background})`).join(', ')}`);
  const said = [];
  let sim;
  for (;;) {
    if (run.leg === 'trap') run = { ...run, leg: 'space', snared: false }; // the jump trap's fight is not heard here
    sim = createSim({ loadout: loadouts.wayfarer, ship: shipStats(progress, 'wayfarer'), ...sectorOptions(run) });
    if (run.mix?.kind !== 'battle') {
      print(`\nSector ${run.sector}, ${run.mix.kind}${run.mix.role ? ` ${run.mix.role}` : ''}, ${sim.plan.environment}${run.twist ? `, ${run.twist}` : ''}${run.planet ? ', a planet' : ''}`);
      const back = RETURN ? sectorOptions(run).sector.pilots?.cast.find((c) => known.has(c.id)) : undefined;
      said.push(...fly(sim, back, run.sector >= reach));
      for (const c of castFor(campaign, side)) if (sim.pilotLog[c.id]) known.add(c.id);
    }
    sim.cleared = true;
    if (run.sector >= reach) break;
    run = advanceRun(run, sim, rng.pick(routeCards(run, perks)));
  }
  sim.player.alive = false;
  progress = endRun(run, sim, progress).progress;
  runs.push(said.filter((l) => !l.echo).map((l) => ({ ...l, ...lineOf(l), foe: l.foe === true, side: l.side })));
  const { war } = progress;
  for (const p of Object.values(war.campaign.rosters).flat()) {
    const lines = remembered({ ...p, deeds: p.deeds?.filter((d) => d.at === flownOf(war)) }, war);
    if (lines.length > 0) print(`  [${p.side === side ? 'yours' : 'rival'} ${p.callsign} remembers: ${lines.join('; ')}]`);
  }
}
const percent = (n, of) => `${of ? Math.round((100 * n) / of) : 0}%`;
const { said, inRun, overall, arrivals, plain } = repeats(runs.map((lines) => lines.filter((l) => !l.foe)));
console.log(`\n${RUNS} runs: your squad ${said} lines, ${inRun} before in their run, ${overall} before in the ${RUNS}, ${arrivals} arrivals as the last, ${percent(plain, said)} plain; ${progress.heard.length} characters saved`);
const theirs = repeats(runs.map((lines) => lines.filter((l) => l.foe)));
const heardIn = (of) => runs.filter((lines) => lines.some(of)).length;
console.log(`${percent(plain + theirs.plain, said + theirs.said)} of all heard plain\nthe other side ${theirs.said} lines, ${theirs.inRun} before in their run, ${theirs.overall} before in the ${RUNS}, ${percent(theirs.plain, theirs.said)} plain; a rival heard in ${heardIn((l) => l.foe && l.side !== 'rogue')} runs, an ace or a Reaver in ${heardIn((l) => l.foe && l.side === 'rogue')}`);
console.log(`sectors flown ${tally.flown}, a rival in ${tally.withRival}; ${PARLEYS.map((type) => `${type} ${tally[type]}`).join(', ')}`);
