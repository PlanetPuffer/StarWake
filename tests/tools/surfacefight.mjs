// Whole ordinary planet surfaces flown by scripted hands (tests/surfacekit.js), fliers, ground guns and targets as a run
// has them, until the last target falls: how long it takes, what lands on the pilot, how often that would down them, and
// the ships they met. No difficulty band covers an ordinary surface, so this is what says whether a planet has grown
// harder: run it before and after any change to what flies or stands on one (the planet fights design, §6), and keep each
// median within 10%. What flies in is counted from the sim itself. The great walkers are left out (walkerfight.mjs).
//
//   node tests/tools/surfacefight.mjs [--hands weak,average,good] [--biomes rocky,ice,desert,lava,ocean,city,alien] (`gas` too)
//     [--sectors 5,8,12] [--seeds 12] [--from 1] [--held rival1] [--side compact] [--wing] [--straight] [--rows] [--by]
//     [--airfield none|first|last|comes] [--above whole|spent|broken] [--gear half|full]
//
// `--above`: the holder's satellite (with `--held`) over it, as you left it (src/sim/satbelow.js). `--held`: a rival's space, its navy flying in place of rogues; `--wing`: a beacon's wing beside you; `--straight`: hands that never come round to a clear line; `--rows`: a line of
// JSON a flight (`--read <file>` prints the medians of rows flown before, `--against <file>` sets others beside them and the
// change); `--by`: what each role landed; `--airfield`: only planets an airfield (src/sim/airfield.js) fits on, flown without it, with it gone for
// first, left for last, or as it comes, and what its reserve had left when it fell. Long: a flight takes 1 to 4 s here, so many seeds go to `npm run remote -- surfacefight ...`.
import { readFileSync } from 'node:fs';
import { BIOMES } from '../../src/gen/terrain.js';
import { geared } from '../gearkit.js';
import { flySurface, surfaceSim } from '../surfacekit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
const list = (name, fallback) => opt(name, fallback).split(',');
const seeds = Number(opt('seeds', 12)), from = Number(opt('from', 1)), wing = args.includes('--wing'), straight = args.includes('--straight'), rowsOnly = args.includes('--rows'), showBy = args.includes('--by');
const airfield = opt('airfield', null), gear = opt('gear', null); // (`--gear`: the ship and all it carries by tests/gearkit.js, in place of the hands' own)
const median = (xs) => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0; };
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const total = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const READS = { 'time, s': (r) => r.time, taken: (r) => r.taken, 'downed, times': (r) => r.downs, 'ships met': (r) => total(r.met) };

const rows = [];
if (opt('read', null)) rows.push(...read(opt('read')));
else for (const hands of list('hands', 'weak,average,good')) for (const sector of list('sectors', '5,8,12').map(Number)) for (const biome of list('biomes', BIOMES.join())) for (let seed = from; seed < from + seeds; seed++) {
  if (airfield && !surfaceSim({ hands, biome, number: sector, seed, airfield: true }).airfield) continue;
  let left = null;
  const { sim, ...r } = flySurface({ ...(airfield && { airfield: airfield !== 'none', field: { first: 'first', last: 'last' }[airfield] ?? null, each: (s) => { if (s.airfield?.e.alive) left = s.airfield.left; } }), hands, biome, number: sector, seed, wing, straight, side: opt('side', 'compact'), held: opt('held', null), above: opt('above', null), ...(gear && geared(gear, { seed })) });
  const row = { hands, sector, biome, seed, ...r, ...(left !== null && { left }) };
  rows.push(row);
  if (rowsOnly) console.log(JSON.stringify(row));
}
const before = opt('against', null) && read(opt('against'));
if (!rowsOnly) {
  for (const hands of new Set(rows.map((r) => r.hands))) {
    for (const [what, of] of [['by biome', 'biome'], ['by sector', 'sector'], ['by both', null]]) {
      console.log(`\n${hands}, ${what}`);
      const key = (r) => (of ? String(r[of]) : `${r.biome} ${r.sector}`);
      for (const k of new Set(rows.filter((r) => r.hands === hands).map(key))) {
        const mine = rows.filter((r) => r.hands === hands && key(r) === k), theirs = before?.filter((r) => r.hands === hands && key(r) === k);
        const cells = Object.entries(READS).map(([name, read_]) => {
          const mid = name === 'downed, times' ? mean : median, now = mid(mine.map(read_)), was = theirs && mid(theirs.map(read_)), dp = name === 'downed, times' ? 2 : 0;
          return `${name} ${theirs ? `${was.toFixed(dp)} -> ` : ''}${now.toFixed(dp)}${theirs && was ? ` (${now >= was ? '+' : ''}${(100 * (now / was - 1)).toFixed(0)}%)` : ''}`;
        });
        console.log(`  ${k.padEnd(10)} n ${mine.length}  ${cells.join('  ')}${mine[0].left === undefined ? '' : `  left at its end ${mean(mine.map((r) => r.left)).toFixed(1)}`}  cleared ${mine.filter((r) => r.done).length}  crashes ${mine.reduce((n, r) => n + r.crashes, 0)}`);
      }
    }
    if (showBy) {
      const mine = rows.filter((r) => r.hands === hands), roles = new Set(mine.flatMap((r) => [...Object.keys(r.by), ...Object.keys(r.met)]));
      const sum = (what, role) => mean(mine.map((r) => r[what][role] ?? 0)).toFixed(1);
      console.log(`  a flight: ${[...roles].sort((a, b) => sum('by', b) - sum('by', a)).map((role) => `${role} landed ${sum('by', role)}, met ${sum('met', role)}, felled ${sum('felled', role)}`).join('; ')}`);
    }
  }
}

function read(file) { return readFileSync(file, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)); }
