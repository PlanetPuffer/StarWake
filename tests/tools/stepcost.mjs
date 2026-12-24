// What a step of a fleet battle's sim goes on, and what a change to it saves. For making the step cheaper:
//   node tests/tools/stepcost.mjs [--fight bought|battle|prism] [--seeds 7,1] [--steps 1200] [--top 25]
//     the dearest functions (their own share, and with what they call), what allocates, and how much there is of each
//     thing in the fight (ships, parts, bolts, rocks, solids);
//   node tests/tools/stepcost.mjs --against <checkout, or origin's branch or commit> [--fight bought] [--rounds 8] [--chunks 20]
//     the fight timed here and there in turn, each chunk of steps the least of its rounds, beside the prism's fight
//     (the yardstick of tests/fleetperf.test.js): the ratio to it in both. A branch or a commit is fetched and checked out for it.
// `bought` is fleetperf.test.js's battle with everything bought out. Shares and counts can be read on a loaded machine;
// times cannot: run those on GitHub (`npm run remote -- stepcost --branch b -- --against <sha>`) or on a quiet one.
// A comparison means nothing unless the two behave alike: run tests/tools/simtrace.mjs first.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { loadavg, tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flag = (name, otherwise) => {
  const i = args.indexOf(name);
  return i < 0 ? otherwise : args.splice(i, 2)[1];
};
const FIGHT = flag('--fight', 'bought'), SEEDS = flag('--seeds', '7').split(',').map(Number);
const STEPS = +flag('--steps', 1200), TOP = +flag('--top', 25), ROUNDS = +flag('--rounds', 8), CHUNKS = +flag('--chunks', 20);
const AGAINST = flag('--against', null);
if (args.length) throw new Error(`not understood: ${args.join(' ')}`);
const here = resolve(import.meta.dirname, '../..');

/** The checkout at `root`: `make(fight, seed)` builds a fight, `steps(sim, n)` flies it `n` steps. */
async function load(root) {
  const m = (p) => import(pathToFileURL(join(root, p)).href);
  const [bench, { DT }, { flying }, { sendOrders }, { pilot }, { work }] = await Promise.all(
    ['tests/benchkit.js', 'tests/simkit.js', 'tests/battlekit.js', 'tests/battlepilots.js', 'tests/bosskit.js', 'src/sim/work.js'].map(m));
  const steps = (sim, n) => {
    for (let i = 0; i < n; i++) {
      sim.step(DT, pilot(sim));
      sim.drainEvents();
    }
  };
  const make = (fight, seed) => {
    if (fight === 'prism') return bench.bossFight(bench.BUSIEST_BOSS);
    if (fight === 'battle') return bench.fleetBattle({ seed });
    if (fight !== 'bought') throw new Error(`no fight ${fight}`);
    const sim = bench.fleetBattle({ seed, ship: flying('compact', 3) });
    sendOrders(sim, ['elite', 'fighters', 'bombers'], 'attack');
    steps(sim, 25 / DT);
    return sim;
  };
  return { make, steps, time: bench.timeSteps, median: bench.median, work,
    busy(sim) { for (let i = 0; sim.benchBusy && !sim.benchBusy(sim) && i < bench.BUSY_WAIT; i++) steps(sim, 1); } };
}

const at = (f) => `${f.functionName || '(a callback)'} ${basename(f.url)}${f.url ? `:${f.lineNumber + 1}` : ''}`;
const add = (map, key, n) => map.set(key, (map.get(key) ?? 0) + n);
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
  const own = new Map(), all = new Map(), made = new Map(), there = {};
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
  print('\nwith what it calls', all, time);
  print(`\nallocated: ${(bytes / n / 1024).toFixed(0)} KB a step (sampled)`, made, bytes);
}

/** The checkout `ref` names: a folder, or a git ref checked out in one of its own (`gone` drops it). */
function checkout(ref) {
  if (existsSync(ref)) return { root: resolve(ref), gone() {} };
  const git = (...a) => execFileSync('git', ['-C', here, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
  // Shallow only where the clone is already (GitHub's runner): `--depth` would cut the history of a whole one, for every worktree.
  git('fetch', '-q', ...(git('rev-parse', '--is-shallow-repository') === 'true' ? ['--depth', '1'] : []), 'origin', ref);
  const sha = git('rev-parse', 'FETCH_HEAD'), dir = mkdtempSync(join(tmpdir(), 'starwake-stepcost-')), root = join(dir, 'base');
  const gone = () => {
    rmSync(dir, { recursive: true, force: true });
    git('worktree', 'prune');
  };
  try {
    git('worktree', 'add', '-q', '--detach', root, sha);
    cpSync(join(here, 'node_modules'), join(root, 'node_modules'), { recursive: true });
  } catch (e) {
    gone();
    throw e;
  }
  return { root, gone };
}

async function compare() {
  const base = checkout(AGAINST);
  try {
    const kits = [await load(base.root), await load(here)];
    for (const seed of SEEDS) {
      const runs = kits.flatMap((kit) => [FIGHT, 'prism'].map((fight) => ({ kit, fight, least: new Array(CHUNKS).fill(Infinity) })));
      for (let r = -1; r < ROUNDS; r++) { // the first round warms them up, and counts only where it is the least
        const sims = runs.map(({ kit, fight }) => kit.make(fight, seed));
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

await (AGAINST ? compare() : profile());
