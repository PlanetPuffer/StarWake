// The Ghost's phase jumps (src/sim/ghostfight.js JUMP and TRIPLE) and its false ghosts (ghostfalse.js) in whole fights: how long they
// last with the jumps and without, how often in one it jumps alone, sets out on its three and makes them all, how often a jump is broken by a
// hard hit, how often it comes out of the dark as three, and what the pilot took. Two kinds of pilot: bosstimekit.js's scripted one with each loadout to the kill (the middle time of the
// seeds), and ghostkit.js's average and good hands (`--hands`), two and a half minutes at most.
//
//   node tests/tools/ghostjumps.mjs [--sector 8] [--seeds 6] [--loadout pulse,stock] [--share 0.35] [--set '{"needs":70}'] [--triple '{"ends":4}'] [--hands] [--both]
//
// `--both`: each row again without the jump. `--share`: fly with its own hull, that part of every hit landing (a pilot who
// dodges the rest), and count the wins. `--set`, `--triple`: other numbers for JUMP and TRIPLE.
import { JUMP, TRIPLE } from '../../src/sim/ghostfight.js';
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
Object.assign(TRIPLE, JSON.parse(opts.triple ?? '{}'));
const { share: enough } = JUMP, { first } = TRIPLE, COUNTS = ['single', 'three', 'whole', 'broken', 'false'], seeds = Array.from({ length: Number(opts.seeds ?? 6) }, (_, k) => k + 1), share = Number(opts.share ?? 1);
const { fight } = await loadFights((path) => import(`../../src/${path}`));
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1], mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** Counts, step by step, what comes of its jumps, and how often it comes out of the dark as three. */
function counter() {
  const out = Object.fromEntries(COUNTS.map((k) => [k, 0]));
  let landed = 0, was = null, running = 0, threes = 0;
  return { out, watch(sim, boss) {
    const { ai: { jump, mode, falses } } = boss;
    if (jump.count > landed) {
      if (!jump.triple) out.single++;
      else if (++running === TRIPLE.jumps) out.whole++;
      landed = jump.count;
    }
    if (mode === 'jump' && was !== 'jump' && jump.triple && jump.left === TRIPLE.jumps - 1) {
      out.three++;
      running = 0;
    }
    if (was === 'jump' && boss.stun > 0) out.broken++;
    was = mode;
    out.false += falses.times - threes;
    threes = falses.times;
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
  console.log(`sector ${sector}, ${seeds.length} fights a row${' '.repeat(6)}${opts.both ? 'without: seconds  won  taken   ' : ''}seconds  won  taken  alone  threes  all three  broken  false ghosts`);
  const all = [];
  for (const row of rows) {
    const cells = [];
    for (const on of opts.both ? [false, true] : [true]) {
      JUMP.share = on ? enough : Infinity;
      TRIPLE.first = on ? first : Infinity;
      const runs = seeds.map((seed) => flown(row, seed, sector));
      cells.push(`${middle(runs.map((r) => r.time)).toFixed(1).padStart(on ? 7 : 16)}${String(runs.filter((r) => r.won).length).padStart(5)}${mean(runs.map((r) => r.taken)).toFixed(0).padStart(7)}`);
      if (on) {
        const of = COUNTS.map((k) => mean(runs.map((r) => r[k])));
        all.push(of);
        cells.push([5, 8, 11, 8, 14].map((n, k) => of[k].toFixed(1).padStart(n)).join(''));
      }
    }
    console.log(`${row.padEnd(24)}${cells.join('  ')}`);
  }
  console.log(`${'mean a fight'.padEnd(24)}${COUNTS.map((k, i) => `${k} ${mean(all.map((a) => a[i])).toFixed(2)}`).join(', ')}`);
}
