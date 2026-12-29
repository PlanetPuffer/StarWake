// What a step of a fleet battle's sim goes on, and what a change to it saves. For making the step cheaper:
//   node tests/tools/stepcost.mjs [--fight bought|battle|prism|meridian|bastion|base|ground] [--seeds 7,1] [--steps 1200] [--top 25] [--lines step,fly] [--under aiControls,turnPivot]
//     the dearest functions (their own share, and with what they call), what allocates, and how much there is of each
//     thing in the fight (ships, parts, bolts, rocks, solids); `--lines`: and those functions line by line; `--under`: and what each of those calls;
//   node tests/tools/stepcost.mjs --against <checkout, or origin's branch or commit> [--fight bought] [--rounds 8] [--chunks 20]
//     the fight timed here and there in turn, each chunk of steps the least of its rounds, beside the prism's fight
//     (the yardstick of tests/fleetperf.test.js): the ratio to it in both. A branch or a commit is fetched and checked out for it.
//   node tests/tools/stepcost.mjs --against <...> --whole <n> [--guns flak] [--size siege] [--kind both|space] [--way above] [--sat 4] [--hands average]
//     whole attacks on your base, as the longest samples of the suite fly them (nobody firing unless `--hands`, everything built or that gun on every spot, a satellite of that level,
//     sectors 8 and 12), `n` seeds of each here and there in turn in one process: the seconds a fight. Two jobs on GitHub cannot be compared: its machines differ by half and more.
//   node tests/tools/stepcost.mjs --whole <n> [the same]: what such fights go on, in place of `--steps` of one;
//   node tests/tools/stepcost.mjs --loops [--whole <n> and the same]: the functions V8 compiles and throws out again over and over, with why, in such fights. More than some 50 of one place is a
//     loop, which costs up to half of a fight unseen (its time is the compiler's, or slow code's under other names). The usual cause: an object made as a module loads, all of whole numbers, whose
//     fields' names a later one starts with too, with a fraction in it. V8 then has the first on an outdated layout for good, and no code compiled to read it lasts. Keep what the step
//     reads of such an object in a constant of its own, or give each its own (baseplan.js OFF_STRIP, baseships.js `keeps`).
// `bought` is fleetperf.test.js's battle with everything bought out; `meridian` and `bastion` capitalperf.test.js's
// boss's fight in a squadron sector with your side's capital; `base` baseperf.test.js's attack on your base, `ground` groundwarperf.test.js's two armies. Shares and counts can be read on a loaded machine;
// times cannot: run those on GitHub (`npm run remote -- stepcost --branch b -- --against <sha>`) or on a quiet one.
// A comparison means nothing unless the two behave alike: run tests/tools/simtrace.mjs first.
import { spawnSync } from 'node:child_process';
import { Session } from 'node:inspector/promises';
import { loadavg } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fullAttack } from '../baseattackkit.js';
import { checkout } from './checkout.mjs';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const flag = (name, otherwise) => {
  const i = args.indexOf(name);
  return i < 0 ? otherwise : args.splice(i, 2)[1];
};
const FIGHT = flag('--fight', 'bought'), SEEDS = flag('--seeds', '7').split(',').map(Number);
const STEPS = +flag('--steps', 1200), TOP = +flag('--top', 25), ROUNDS = +flag('--rounds', 8), CHUNKS = +flag('--chunks', 20);
const WHOLE = +flag('--whole', 0), GUNS = flag('--guns', null), SIZE = flag('--size', 'assault'), KIND = flag('--kind', 'ground'), WAY = flag('--way', 'ground'), SAT = +flag('--sat', 0), HANDS = flag('--hands', 'away'), AGAINST = flag('--against', null), [LINES, UNDER] = ['--lines', '--under'].map((f) => flag(f, '').split(',').filter(Boolean));
const FLIES = args.includes('--fly') && args.splice(args.indexOf('--fly'), 1), LOOPS = args.includes('--loops') && args.splice(args.indexOf('--loops'), 1); // (--fly: --loops' own child, which only flies them)
if (args.length) throw new Error(`not understood: ${args.join(' ')}`);
const here = resolve(import.meta.dirname, '../..');

/** No attack on your base to time: that seed's is not among baseperf.test.js's in one of the two. */
class NeverFills extends Error {}

/** The checkout at `root`: `make(fight, seed)` builds a fight, `steps(sim, n)` flies it `n` steps. */
async function load(root) {
  const m = (p) => import(pathToFileURL(join(root, p)).href);
  const [bench, { DT, controls }, { flying }, { sendOrders }, { pilot }, { work }] = await Promise.all(
    ['tests/benchkit.js', 'tests/simkit.js', 'tests/battlekit.js', 'tests/battlepilots.js', 'tests/bosskit.js', 'src/sim/work.js'].map(m));
  const { fullWar: groundWar } = FIGHT === 'ground' ? await m('tests/groundwarkit.js') : {};
  const base = FIGHT === 'base' ? await m('tests/basefightkit.js') : null, { SPOTS } = base ? await m('src/gen/baseplan.js') : {}; // (a checkout from before it has none)
  const steps = (sim, n) => {
    for (let i = 0; i < n; i++) {
      sim.step(DT, (sim.benchPilot ?? pilot)(sim));
      sim.drainEvents();
    }
  };
  const make = (fight, seed) => {
    if (fight === 'prism') return bench.yardstick?.() ?? bench.bossFight(bench.BUSIEST_BOSS); // (a checkout from before the yardstick: the fight itself)
    if (fight === 'battle') return bench.fleetBattle({ seed });
    if (fight === 'meridian' || fight === 'bastion') return bench.yourSquadron({ seed, side: fight === 'meridian' ? 'compact' : 'hegemony', boss: true });
    if (fight === 'ground') return groundWar(seed);
    if (fight === 'base') {
      const sim = fullAttack({ baseSim: base.baseSim, baseWith: base.baseWith, DT, controls, SPOTS }, seed);
      if (!sim) throw new NeverFills(`the attack of seed ${seed} never fills in ${root === here ? 'this checkout' : 'the other'}`);
      return sim;
    }
    if (fight !== 'bought') throw new Error(`no fight ${fight}`);
    const sim = bench.fleetBattle({ seed, ship: flying('compact', 3), levels: { bays: 2 } });
    sendOrders(sim, ['elite', 'fighters', 'bombers'], 'attack');
    steps(sim, 25 / DT);
    return sim;
  };
  return { make, steps, time: bench.timeSteps, median: bench.median, work,
    busy(sim) { for (let i = 0; sim.benchBusy && !sim.benchBusy(sim) && i < bench.BUSY_WAIT; i++) steps(sim, 1); } };
}

const at = (f) => `${f.functionName || '(a callback)'} ${basename(f.url)}${f.url ? `:${f.lineNumber + 1}` : ''}`;
const add = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);
/** The whole attacks of `--whole`, of the checkout at `root`: `fly(sector, seed)`. */
async function whole(root) {
  const m = (p) => import(pathToFileURL(join(root, p)).href), { flyBaseFight } = await m('tests/basepilots.js'), { BASES, allOf } = await m('tests/basefightkit.js');
  const base = { ...(GUNS ? allOf(GUNS) : BASES.full), ...(SAT && { sat: { level: SAT } }) };
  return (sector, seed) => flyBaseFight({ hands: HANDS, base, size: SIZE, kind: KIND, way: WAY, sector, seed });
}
const TOLD = `${SIZE} ${KIND === 'ground' ? '' : `${KIND} (${WAY}) `}on ${GUNS ?? 'everything'}${SAT ? ` and a satellite at ${SAT}` : ''}`;

/** What `n` whole attacks at each sector go on, or a step allocates. */
async function profileWhole() {
  const fly = await whole(here), session = new Session(), own = new Map(), all = new Map(), made = new Map();
  const flown = (from) => { let s = 0; for (let i = 0; i < WHOLE; i++) for (const sector of [8, 12]) s += fly(sector, from + i).seconds; return s; };
  fly(8, 100); // compiles it
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.setSamplingInterval', { interval: 250 });
  await session.post('Profiler.start');
  const seconds = flown(101), { profile: cpu } = await session.post('Profiler.stop');
  const nodes = new Map(cpu.nodes.map((x) => [x.id, x])), up = new Map();
  for (const x of cpu.nodes) for (const c of x.children ?? []) up.set(c, x.id);
  let time = 0, bytes = 0;
  cpu.samples.forEach((id, i) => {
    const us = cpu.timeDeltas[i], trail = new Set();
    for (let k = id; k !== undefined; k = up.get(k)) trail.add(at(nodes.get(k).callFrame));
    time += us;
    add(own, at(nodes.get(id).callFrame), us);
    for (const s of trail) add(all, s, us);
  });
  await session.post('HeapProfiler.enable');
  await session.post('HeapProfiler.startSampling', { samplingInterval: 16384, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
  const { seconds: long } = fly(12, 101), { profile: heap } = await session.post('HeapProfiler.stopSampling');
  const walk = (x) => { bytes += x.selfSize; if (x.selfSize) add(made, at(x.callFrame), x.selfSize); x.children.forEach(walk); };
  walk(heap.head);
  console.log(`${2 * WHOLE} whole attacks, ${TOLD}: ${(time / 2e6 / WHOLE).toFixed(2)} s a fight of ${(seconds / 2 / WHOLE).toFixed(0)}; load ${loadavg()[0].toFixed(1)}`);
  print('\nits own share', own, time);
  print('\nwith what it calls', all, time);
  print(`\nallocated: ${(bytes / 1024 / (60 * long)).toFixed(0)} KB a step (sampled)`, made, bytes);
}

/** `--loops`: the same fights in a process of its own that tells of every function thrown out, counted by where in it and why. */
function loops() {
  const { stdout, status } = spawnSync(process.execPath, ['--trace-deopt-verbose', import.meta.filename, ...process.argv.slice(2).filter((a) => a !== '--loops'), ...(WHOLE ? [] : ['--whole', '2']), '--fly'], { encoding: 'utf8', maxBuffer: 2 ** 30, stdio: ['ignore', 'pipe', 'inherit'] });
  if (status !== 0) throw new Error('its fights did not end');
  const out = new Map();
  for (const [, why, name, where] of stdout.matchAll(/reason: ([^)]*)\): begin.*?<JSFunction ([^ ]*) .*\n\s*;;; deoptimize at <([^>]*)>/g)) add(out, `${name === '(sfi' ? '(a callback)' : name} at ${where.split('/').pop()}: ${why}`, 1);
  console.log(`thrown out of compiled code, in ${2 * (WHOLE || 2)} whole attacks, ${TOLD}:`);
  for (const [k, n] of [...out].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`${String(n).padStart(6)}  ${k}`);
}

const print = (title, map, total) => {
  console.log(title);
  for (const [k, v] of [...map].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`${(100 * v / total).toFixed(1).padStart(6)}%  ${k}`);
};

async function profile() {
  const kit = await load(here), session = new Session();
  session.connect();
  await session.post('Profiler.enable');
  await session.post('Profiler.setSamplingInterval', { interval: 200 });
  await session.post('HeapProfiler.enable');
  const own = new Map(), lines = new Map(), under = new Map(), all = new Map(), made = new Map(), there = {};
  let time = 0, bytes = 0, n = 0;
  for (const seed of SEEDS) {
    const sim = kit.make(FIGHT, seed);
    const spare = kit.make(FIGHT, seed); // its own steps are the profile's, so what is timed is compiled
    kit.steps(spare, 900);
    await session.post('Profiler.start');
    for (let i = 0; i < STEPS; i += 30) {
      kit.busy(sim);
      kit.steps(sim, 30);
    }
    const { profile: cpu } = await session.post('Profiler.stop');
    const nodes = new Map(cpu.nodes.map((x) => [x.id, x])), up = new Map(), spent = new Map();
    for (const x of cpu.nodes) for (const c of x.children ?? []) up.set(c, x.id);
    cpu.samples.forEach((id, i) => add(spent, id, cpu.timeDeltas[i]));
    for (const [id, us] of spent) {
      const trail = new Set();
      for (let k = id; k !== undefined; k = up.get(k)) trail.add(at(nodes.get(k).callFrame));
      if (![...trail].some((s) => s.startsWith('steps '))) continue; // the profiler's own
      time += us;
      add(own, at(nodes.get(id).callFrame), us);
      const { callFrame: { functionName, url }, positionTicks = [] } = nodes.get(id), ticks = positionTicks.reduce((sum, p) => sum + p.ticks, 0);
      for (const way = [], k = [id]; UNDER.length && k[0] !== undefined; way.unshift(k[0]), k[0] = up.get(k[0])) {
        const f = nodes.get(k[0]).callFrame;
        if (UNDER.includes(f.functionName)) { add(under, `${f.functionName} > ${way.length ? at(nodes.get(way[0]).callFrame) : 'its own'}`, us); break; }
      }
      if (LINES.includes(functionName)) for (const p of positionTicks) add(lines, `${functionName} ${basename(url)}:${p.line}`, (us * p.ticks) / ticks);
      for (const s of trail) add(all, s, us);
    }
    kit.busy(sim);
    for (const k of Object.keys(kit.work)) kit.work[k] = 0;
    await session.post('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    for (let i = 0; i < STEPS / 2; i++) { // on through its lulls, which are steps of it too
      kit.steps(sim, 1);
      n++;
      const count = { enemies: sim.enemies.length, 'of them parts': sim.enemies.filter((e) => e.mount).length, 'idle parts': sim.enemies.filter((e) => e.idle).length, wing: sim.wing.length,
        bolts: sim.projectiles.activeCount, ordnance: sim.ordnance.activeCount, rocks: sim.asteroids.filter((a) => a.alive).length, hulls: sim.solidHulls.length, 'their solids': sim.solidHulls.reduce((sum, c) => sum + c.hull.solids.length, 0) };
      for (const [k, v] of Object.entries(count)) there[k] = (there[k] ?? 0) + v;
    }
    const { profile: heap } = await session.post('HeapProfiler.stopSampling');
    for (const [k, v] of Object.entries(kit.work)) there[`${k} (work.js)`] = (there[`${k} (work.js)`] ?? 0) + v;
    const walk = (x, by) => { // a builtin's (an iterator's next) named with who called it
      const name = x.callFrame.url ? at(x.callFrame) : `${x.callFrame.functionName} in ${by}`;
      bytes += x.selfSize;
      if (x.selfSize) add(made, name, x.selfSize);
      for (const c of x.children) walk(c, x.callFrame.url ? at(x.callFrame) : by);
    };
    walk(heap.head, '');
  }
  console.log(`${FIGHT}, seeds ${SEEDS.join(', ')}, ${STEPS} steps each; load ${loadavg()[0].toFixed(1)}`);
  console.log(`a step has ${Object.entries(there).map(([k, v]) => `${(v / n).toFixed(k === 'wing' ? 1 : 0)} ${k}`).join(', ')}`);
  print('\nits own share', own, time);
  if (UNDER.length) print('\nwhat they call', under, time);
  if (LINES.length) print('\nline by line', lines, time);
  print('\nwith what it calls', all, time);
  print(`\nallocated: ${(bytes / n / 1024).toFixed(0)} KB a step (sampled)`, made, bytes);
}

async function compare() {
  const base = checkout(AGAINST);
  try {
    const kits = [await load(base.root), await load(here)];
    seeds: for (const seed of SEEDS) {
      const runs = kits.flatMap((kit) => [FIGHT, 'prism'].map((fight) => ({ kit, fight, least: new Array(CHUNKS).fill(Infinity) })));
      for (let r = -1; r < ROUNDS; r++) { // the first round warms them up, and counts only where it is the least
        let sims;
        try { sims = runs.map(({ kit, fight }) => kit.make(fight, seed)); } catch (e) {
          if (!(e instanceof NeverFills)) throw e;
          console.log(e.message);
          continue seeds;
        }
        for (let c = 0; c < CHUNKS; c++) for (const k of r % 2 ? [0, 1, 2, 3] : [3, 2, 1, 0]) runs[k].least[c] = Math.min(runs[k].least[c], runs[k].kit.time(sims[k], 30) / 30);
      }
      const [was, prismWas, now, prismNow] = runs.map(({ kit, least }) => kit.median(least));
      const ms = (x) => x.toFixed(4);
      console.log(`${FIGHT} seed ${seed}: ${ms(was)} -> ${ms(now)} ms a step (${((now / was - 1) * 100).toFixed(1)}%); the prism ${ms(prismWas)} -> ${ms(prismNow)} (${((prismNow / prismWas - 1) * 100).toFixed(1)}%); against it ${(was / prismWas).toFixed(2)} -> ${(now / prismNow).toFixed(2)}; load ${loadavg()[0].toFixed(1)}`);
    }
  } finally {
    base.gone();
  }
}

async function wholes() {
  const base = checkout(AGAINST);
  try {
    const kits = await Promise.all([base.root, here].map(async (root) => ({ took: 0, flown: 0, fly: await whole(root) })));
    for (let i = -1; i < WHOLE; i++) for (const sector of [8, 12]) { // the first two warm them up
      const ends = [], seed = 101 + Math.max(0, i);
      for (const k of i % 2 ? [0, 1] : [1, 0]) {
        const from = performance.now(), { won, seconds, base: did } = kits[k].fly(sector, seed);
        if (i >= 0) { kits[k].took += (performance.now() - from) / 1000; kits[k].flown += seconds; }
        ends[k] = `${won} ${seconds} ${did}`;
      }
      if (ends[0] !== ends[1]) console.log(`sector ${sector}, seed ${seed}: not the same fight: ${ends.join(' -> ')}`);
    }
    const [was, now] = kits.map((k) => k.took / (2 * WHOLE));
    console.log(`whole ${TOLD}, ${2 * WHOLE} fights each: ${was.toFixed(2)} -> ${now.toFixed(2)} s a fight (${((now / was - 1) * 100).toFixed(1)}%), of ${(kits[1].flown / (2 * WHOLE)).toFixed(0)} s flown; load ${loadavg()[0].toFixed(1)}`);
  } finally {
    base.gone();
  }
}

if (LOOPS) loops();
else if (FLIES) for (let i = 0, fly = await whole(here); i < WHOLE; i++) for (const sector of [8, 12]) fly(sector, 101 + i);
else await (WHOLE ? (AGAINST ? wholes() : profileWhole()) : AGAINST ? compare() : profile());
