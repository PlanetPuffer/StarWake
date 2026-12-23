// How a rival flight fights (the rival flights design, §8; the squadron duel design, §3), flown by itself with no waves
// (tests/flightkit.js) by tests/handskit.js's scripted pilots, alone and with mates; a transcript of one fight; and how
// often ordinary runs meet one. The pilots are guesses at human hands who fly at the nearest foe, never break away and
// use no consumable: read the comparisons, not the seconds. tests/flightsim.test.js holds the behaviour. `--sworn`: the leader has a score to
// settle with you, and your first mate with them (src/sim/story.js).
//
//   node tests/tools/flightfight.mjs [--sizes 1,2,3,4,5] [--sectors 5,8,12] [--hands average,good] [--wings 0,3] [--seeds 12] [--tier veteran] [--sworn]
//   node tests/tools/flightfight.mjs --log [--size 4] [--sector 8] [--wing 3] [--hands good] [--seed 1]
//   node tests/tools/flightfight.mjs --meet [--runs 10] [--seed 1]
//
// Each row: fights won (the flight gone), lost (you down) and undecided at 300 s; the median seconds of the decided;
// theirs shot down and pulled out, and your mates lost, a fight; how many flights broke; your hull left when you won.
import { createRng } from '../../src/core/rng.js';
import { castFor, lineFor, newWar } from '../../src/sim/campaign.js';
import { advanceRun, createRun, routeCards } from '../../src/sim/run.js';
import { fightFlight, flightIn } from '../flightkit.js';

const args = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const list = (name, or) => option(name, or).split(',');

if (args.includes('--meet')) meet(Number(option('--runs', 10)), Number(option('--seed', 1)));
else if (args.includes('--log')) transcript();
else table();

function table() {
  const sizes = list('--sizes', '1,2,3,4,5').map(Number), sectors = list('--sectors', '5,8,12').map(Number);
  const seeds = Array.from({ length: Number(option('--seeds', 12)) }, (_, i) => i + 1), tier = option('--tier', null);
  for (const hands of list('--hands', 'average,good')) for (const wing of list('--wings', '0,3').map(Number)) for (const number of sectors) for (const size of sizes) {
    const all = seeds.map((seed) => fightFlight({ number, size, wing, hands, seed, tier, sworn: args.includes('--sworn') }));
    const n = (result) => all.filter((r) => r.result === result).length;
    const decided = all.filter((r) => r.result !== 'undecided').map((r) => r.seconds).sort((a, b) => a - b);
    const mean = (k, rows = all) => (rows.reduce((s, r) => s + Number(r[k]), 0) / Math.max(1, rows.length)).toFixed(1);
    console.log(`${hands} wing ${wing} s${number} flight ${size}: won ${n('won')} lost ${n('lost')} undecided ${n('undecided')}  median ${decided.length ? decided[Math.floor(decided.length / 2)].toFixed(0) : '-'} s  theirs down ${mean('downed')} out ${mean('jumped')}  mates lost ${mean('lost')}  broke ${all.filter((r) => r.broke).length}/${all.length}  hull left ${mean('hull', all.filter((r) => r.result === 'won'))}`);
  }
}

function transcript() {
  const size = Number(option('--size', 4)), number = Number(option('--sector', 8)), wing = Number(option('--wing', 3));
  const hands = option('--hands', 'good'), seed = Number(option('--seed', 1));
  const stamp = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  console.log(`flight of ${size} at sector ${number}; you (${hands}) with ${wing} mates; seed ${seed}`);
  let was = '', named = false;
  const r = fightFlight({
    size, number, wing, hands, seed,
    log(ev, t, sim) {
      const rivals = sim.enemies.filter((e) => e.alive && e.role === 'rival');
      if (!named && rivals.length > 0) {
        named = true;
        console.log(`  the flight: ${rivals.map((e) => `${e.pilot.callsign} (${e.pilot.tier}, ${e.pilot.habit}, ${e.shipId})`).join(', ')}`);
        console.log(`  yours: ${sim.wing.map((w) => w.callsign).join(', ') || 'none'}`);
      }
      const who = rivals.map((e) => `${e.pilot.callsign}>${e.mind.doing === 'hold' ? 'holds off' : e.mind.doing === 'break' ? 'breaks off' : e.mind.foe === sim.player ? 'YOU' : e.mind.foe?.callsign ?? '-'}`).join('  ');
      const key = who;
      if (key !== was && Math.floor(t / 4) !== Math.floor((t - 1 / 60) / 4)) {
        console.log(`  ${stamp(t)} [${who}]`);
        was = key;
      }
      const line = {
        pilotArrive: () => `${ev.callsign} arrives${ev.lead && ev.flight > 1 ? `, leading a flight of ${ev.flight}` : ''}`,
        callout: () => `  "${ev.name}${ev.foe ? ' (theirs)' : ''}: ${ev.text}"`,
        pilotPulls: () => `${ev.callsign} PULLS OUT`,
        flightBreaks: () => 'THEY BREAK OFF',
        pilotDown: () => `${ev.callsign} DOWN (${ev.how}, by ${ev.by})`,
        wingDown: () => `your ${ev.callsign} is DOWN`,
        playerDestroyed: () => 'YOU ARE DOWN',
      }[ev.type]?.();
      if (line) console.log(`${stamp(t)} ${line}`);
    },
  });
  console.log(`${r.result} after ${r.seconds.toFixed(0)} s: theirs down ${r.downed}, pulled out ${r.jumped}; your mates lost ${r.lost}`);
}

/** `runs` ordinary runs (reaching sector 4 to 10, routed at random, nothing shot down), and the flights their sectors bring. */
function meet(runs, seed) {
  const rng = createRng(seed).fork('flight meet');
  const { campaign } = newWar(seed);
  let total = 0, none = 0;
  const sizes = Array(5).fill(0);
  for (let r = 0; r < runs; r++) {
    let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', 'compact', {}, lineFor(campaign, 'compact'), castFor(campaign, 'compact'));
    const reach = rng.int(4, 10), met = [];
    for (;;) {
      const f = flightIn(run);
      if (f) met.push(`s${run.sector}: ${f.pilots.length}`);
      if (f) sizes[f.pilots.length - 1]++;
      if (run.sector >= reach) break;
      run = advanceRun(run, { cleared: true, pilotLog: {}, flight: f, ...quiet() }, rng.pick(routeCards(run)));
    }
    total += met.length;
    if (met.length === 0) none++;
    console.log(`run ${r + 1} to sector ${reach}: ${met.join(', ') || 'no flight'}`);
  }
  console.log(`${total} flights in ${runs} runs (${none} with none); by size 1 to 5: ${sizes.join(', ')}`);
}

/** What else advanceRun reads of a sector flown and nothing happening in it. */
function quiet() {
  return {
    score: 0, kills: 0, battleOver: null, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
    scan: 0, wing: [], beacon: null, ship: { hull: 100 }, player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
  };
}
