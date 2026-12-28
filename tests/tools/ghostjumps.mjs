// The Ghost's phase jump (src/sim/ghostfight.js JUMP) in whole fights: how long they last with it and without, how often it
// jumps in one, how often a jump is broken by a hard hit, how often it was pinned with too little boost to jump, and what the
// pilot took. Two kinds of pilot: bosstimekit.js's scripted one with each loadout to the kill (the middle time of the
// seeds), and ghostkit.js's average and good hands (`--hands`), two and a half minutes at most.
//
//   node tests/tools/ghostjumps.mjs [--sector 8] [--seeds 6] [--loadout pulse,stock] [--share 0.35] [--set '{"needs":70}'] [--hands] [--both]
//
// `--both`: each row again without the jump. `--share`: fly with its own hull, that part of every hit landing (a pilot who
// dodges the rest), and count the wins. `--set`: other numbers for JUMP.
import { JUMP, pinned } from '../../src/sim/ghostfight.js';
import { LIGHTER, LOADOUTS, loadFights } from '../bosstimekit.js';
import { dogfight } from '../ghostkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i++) {
  const name = args[i].slice(2);
  opts[name] = name === 'hands' || name === 'both' ? true : args[++i];
}
Object.assign(JUMP, JSON.parse(opts.set ?? '{}'));
const { needs, share: enough } = JUMP, seeds = Array.from({ length: Number(opts.seeds ?? 6) }, (_, k) => k + 1), share = Number(opts.share ?? 1);
const { fight } = await loadFights((path) => import(`../../src/${path}`));
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1], mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Counts, step by step, what comes of a Ghost pinned. */
function counter() {
  const out = { jumps: 0, broken: 0, dry: 0 };
  let done = false, count = 0, dryAt = -Infinity;
  return { out, watch(sim, boss) {
    const { ai, flight } = boss, { jump } = ai;
    if (jump.done && !done) {
      if (jump.count > count) out.jumps++; else out.broken++;
      count = jump.count;
    }
    done = jump.done;
    if ((boss.phase ?? 1) < 2 || (ai.mode !== 'hunt' && ai.mode !== 'run') || ai.soft > 0 || done || jump.rest > 0 || flight.boost >= needs || !pinned(boss)) return;
    if (sim.time - dryAt > 5) out.dry++;
    dryAt = sim.time;
  } };
}
/** One fight of a row: how long, whether it was won, what came of the jumps, what the pilot took. */
function flown(row, seed, sector) {
  const c = counter();
  if (!opts.hands) {
    const r = fight('ghost', row, { sector, seed, share, mortal: opts.share !== undefined, watch: c.watch });
    return { ...c.out, time: r.time, won: r.time < Infinity, taken: r.taken };
  }
  const [hand, gun] = row.split(' ');
  let taken = 0, time = 0;
  const { boss } = dogfight({ gun, hand, seed, sector, seconds: 150, each: (sim, b, lost) => { taken += lost; time = sim.time; c.watch(sim, b); } });
  return { ...c.out, time, won: !boss.alive, taken };
}
const rows = opts.hands ? ['average', 'good'].flatMap((h) => ['pulse', 'beamcarbine', 'massdriver', 'scatter', 'seeker'].map((g) => `${h} ${g}`)) : opts.loadout?.split(',') ?? [...Object.keys(LOADOUTS), ...Object.keys(LIGHTER)];
for (const sector of (opts.sector ?? '8').split(',').map(Number)) {
  console.log(`sector ${sector}, ${seeds.length} fights a row${' '.repeat(6)}${opts.both ? 'without: seconds  won  taken   ' : ''}seconds  won  taken  jumps  broken  too little boost`);
  const all = [];
  for (const row of rows) {
    const cells = [];
    for (const on of opts.both ? [false, true] : [true]) {
      JUMP.share = on ? enough : Infinity;
      const runs = seeds.map((seed) => flown(row, seed, sector));
      cells.push(`${middle(runs.map((r) => r.time)).toFixed(1).padStart(on ? 7 : 16)}${String(runs.filter((r) => r.won).length).padStart(5)}${mean(runs.map((r) => r.taken)).toFixed(0).padStart(7)}`);
      if (on) {
        const of = ['jumps', 'broken', 'dry'].map((k) => mean(runs.map((r) => r[k])));
        all.push(of);
        cells.push(`${of[0].toFixed(1).padStart(5)}${of[1].toFixed(1).padStart(8)}${of[2].toFixed(1).padStart(10)}`);
      }
    }
    console.log(`${row.padEnd(24)}${cells.join('  ')}`);
  }
  console.log(`${'mean a fight'.padEnd(24)}${[0, 1, 2].map((k) => mean(all.map((a) => a[k])).toFixed(2)).join(' jumps, ').replace(/ jumps, ([\d.]+)$/, ' broken, $1 too little boost')}`);
}
