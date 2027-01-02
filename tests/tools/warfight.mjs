// The battle on the ground (src/sim/groundwar.js) flown to its end many times over by the hands of tests/warpilots.js, for the
// limits of the ground war design's §10; tests/frontbands.test.js holds the main ones.
//
//   node tests/tools/warfight.mjs [--roles attack,push] [--sectors 3,5,8,12] [--hands weak,average,good] [--plans all,idle,stands,vehicles,fliers,high,walker,away] [--seeds 1-16]
//     [--ships all|a,b] [--guns pulse,scatter,rail] [--with seeker] [--level 1-5] [--wing] [--calm] [--hired] [--grounds desert,lava,ice,rocky] [--above none,whole,spent,broken] [--jobs n] [--each] [--set '{"groundwar.js":{"FIRE":{...}}}']
//
// `--plans`: what each goes for (`idle` goes round over the front and never fires, `away` is out of all reach); `--wing`: a beacon's wing is with them; `--hired`: flown by a pilot of no side, hired; `--calm`: no walker of theirs; `--level 1`: stock.
// `--above`: a satellite of theirs over it, as you left it (src/sim/satbelow.js).
// `--set`: exported constants of `src/sim` by file, in a copy. A row for each: battles won (pilots shot down, those won or lost as both armies were spent, and any with no end after 15 minutes); the middle length of those won (on the ground) and lost;
// the least shield and hull left, middle of the battles won, and lost a minute; whose the vehicles, guns and bunkers of theirs that fell were; the credits a battle won paid, its clear and all shot down in it counted, and one not won; your army's vehicles lost, places held at the end, and when the first three places fell to you; then, of those won on the ground, how long the last of theirs in the air took and how many pilots they shot down. Two to ten seconds a battle.
// and, by `aboutNow` of tests/warpilots.js, how many vehicles were about at once and the shots in the air with them.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SHIPS } from '../../src/sim/progress.js';
import { fightSlot, holdSlot } from '../../scripts/test-slots.mjs';
import { flyFront } from '../warpilots.js';
import { tuned } from './tuned.mjs';

const root = resolve(import.meta.dirname, '../..'), EACH = 4; // battles a process flies
/** What each argument may be: refused, not guessed at. */
const KNOWN = {
  roles: /^((attack|push|defend)(,|$))+$/, sectors: /^(([3-9]|1\d)(,|$))+$/, hands: /^((weak|average|good)(,|$))+$/, plans: /^((all|idle|away|stands|vehicles|fliers|high|walker)(,|$))+$/, seeds: /^\d+-\d+$/,
  ships: /^[a-z,]+$/, guns: /^((pulse|scatter|rail)(,|$))+$/, with: /^[a-z]+$/, level: /^[1-5]$/, jobs: /^([1-9]|1[0-6])$/, grounds: /^((desert|forest|lava|ice|rocky)(,|$))+$/, above: /^((none|whole|spent|broken)(,|$))+$/, set: /^\{.*\}$/, one: /^\{.*\}$/,
};
const opts = {}, args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (['--each', '--wing', '--calm', '--hired'].includes(args[i])) { opts[args[i].slice(2)] = true; continue; }
  const name = args[i].slice(2), value = args[++i];
  if (!args[i - 1].startsWith('--') || !Object.hasOwn(KNOWN, name) || !KNOWN[name].test(value ?? '')) throw new Error(`not understood: ${args[i - 1]} ${value ?? ''}`);
  opts[name] = value;
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), pc = (x) => `${Math.round(100 * x)}%`.padStart(4);
const middle = (xs) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] : NaN), clock = (s) => (Number.isNaN(s) ? '-' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

function report(row, all) {
  const won = all.filter((r) => r.won), n = all.length, killers = {};
  for (const r of all) if (r.died) killers[r.killer] = (killers[r.killer] ?? 0) + 1;
  console.log(`${row.role} ${String(row.sector).padStart(2)} ${row.hands} ${row.plan}${row.hull === 'wayfarer' && row.gun === 'pulse' ? '' : ` ${row.hull} ${row.gun}`}${row.biome === 'desert' ? '' : ` ${row.biome}`}${row.wing ? ' +wing' : ''}${row.above ? `, satellite ${row.above}` : ''}: won ${won.length} of ${n} (${pc(won.length / n)})  shot down ${pc(all.filter((r) => r.died).length / n)}  dry ${pc(all.filter((r) => r.dry).length / n)}${all.some((r) => r.stuck) ? `  NO END ${all.filter((r) => r.stuck).length}` : ''}  the ground won in ${clock(middle(won.map((r) => r.ground)))} (${clock(Math.min(...won.map((r) => r.ground), Infinity))} to ${clock(Math.max(...won.map((r) => r.ground), 0))}), lost in ${clock(middle(all.filter((r) => !r.won).map((r) => r.seconds)))}`);
  const first = [0, 1, 2].map((k) => middle(won.map((r) => r.fell.filter((f) => f.yours)[k]?.t).filter(Boolean)));
  console.log(`    lowest ${pc(middle(won.map((r) => r.low)))}  lost a minute ${Math.round(mean(all.map((r) => r.taken)))}  broken: you ${pc(mean(all.map((r) => r.you)))}, wing ${pc(mean(all.map((r) => r.wing)))}, army ${pc(mean(all.map((r) => r.army)))}; the army's share ${pc(mean(won.map((r) => r.army / (r.you + r.wing + r.army))))}  paid ${Math.round(mean(won.map((r) => r.paid)))} won, ${Math.round(mean(all.filter((r) => !r.won).map((r) => r.paid)))} not  yours lost ${mean(all.map((r) => r.lost)).toFixed(1)}  held ${mean(all.map((r) => r.held)).toFixed(1)}  places fell at ${first.map(clock).join(', ')}${Object.keys(killers).length ? `  by ${Object.entries(killers).sort((a, b) => b[1] - a[1]).map(([k, m]) => `${k} ${m}`).join(', ')}` : ''}`);
  const about = (of, f = mean) => mean(all.map((r) => f(r.seen.map(of)))).toFixed(1), minutes = [1, 2, 3, 4, 5, 6].map((m) => { const at = all.flatMap((r) => r.seen[60 * m] ?? []); return at.length ? [0, 1].map((k) => mean(at.map((s) => s.n[k])).toFixed(0)).join('/') : '-'; });
  console.log(`    on the ground, yours and theirs: ${about((s) => s.n[0])} ${about((s) => s.n[1])} vehicles (${about((s) => s.places[0])} ${about((s) => s.places[1])} places), by the minute ${minutes.join(' ')}; shots in the air ${about((s) => s.shots)}, ${about((s) => s.shots, (xs) => Math.max(...xs))} at the most`);
  const last = all.filter((r) => r.last > 0);
  console.log(`    the last fliers: in ${last.length} of ${all.filter((r) => r.last !== null).length} won on the ground, ${Math.round(mean(last.map((r) => r.last)))} s, the longest ${Math.round(Math.max(0, ...last.map((r) => r.last)))}; shot down by them ${last.filter((r) => r.died).length}`);
  if (opts.each) for (const r of all) console.log(`      seed ${r.seed}: ${r.won ? 'won' : r.died ? `shot down by ${r.killer}` : r.stuck ? 'no end' : 'lost'}${r.dry ? ' dry' : ''} ${clock(r.ground)}${r.last ? ` and the last fliers ${Math.round(r.last)} s` : ''}, you ${pc(r.you)}, army ${pc(r.army)}, low ${pc(r.low)}, held ${r.held}: ${r.fell.map((f) => `${f.yours ? '+' : '-'}${f.n + 1}@${f.t}`).join(' ')}`);
}

const one = async (at, spec) => {
  const slot = await fightSlot();
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [join(at, 'tests/tools/warfight.mjs'), '--one', JSON.stringify(spec)], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...slot.env } });
    slot.child(child.pid);
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.on('close', (code) => { slot.release(); if (code === 0) done(JSON.parse(text)); else fail(new Error(`${JSON.stringify(spec)} failed`)); });
  });
};

if (opts.one) {
  await holdSlot();
  const { seeds, ...spec } = JSON.parse(opts.one);
  console.log(JSON.stringify(seeds.map((seed) => flyFront({ ...spec, seed, level: spec.level ?? undefined }))));
} else {
  const list = (name, or) => (opts[name] ?? or).split(',').filter(Boolean), [from, to] = (opts.seeds ?? '1-16').split('-').map(Number), hulls = opts.ships === 'all' ? Object.keys(SHIPS) : list('ships', 'wayfarer');
  if (hulls.some((id) => !SHIPS[id])) throw new Error(`no ship ${hulls.find((id) => !SHIPS[id])}`);
  if (to < from) throw new Error(`--seeds ${opts.seeds}`);
  const rows = list('roles', 'attack,push').flatMap((role) => list('sectors', '3,5,8,12').map(Number).flatMap((sector) => list('grounds', 'desert').flatMap((biome) => list('above', 'none').flatMap((above) => list('hands', 'average').flatMap((hands) => list('plans', 'all').flatMap((plan) => hulls.flatMap((hull) => list('guns', 'pulse').map((gun) => (
    { role, sector, hands, plan, hull, gun, secondary: opts.with ?? 'seeker', level: opts.level ? Number(opts.level) : null, wing: Boolean(opts.wing), hired: Boolean(opts.hired), walker: !opts.calm, biome, above: above === 'none' ? null : above }))))))))); // (each ground beside the others)
  const at = opts.set ? tuned(JSON.parse(opts.set)) : root, jobs = rows.flatMap((row) => { const out = []; for (let s = from; s <= to; s += EACH) out.push({ row, seeds: Array.from({ length: Math.min(EACH, to - s + 1) }, (_, i) => s + i) }); return out; });
  let next = 0;
  try {
    await Promise.all(Array.from({ length: Math.min(jobs.length, Number(opts.jobs ?? 4)) }, async () => {
      while (next < jobs.length) {
        const job = jobs[next++];
        job.result = await one(at, { ...job.row, seeds: job.seeds });
        const mine = jobs.filter((o) => o.row === job.row);
        if (mine.every((o) => o.result)) report(job.row, mine.flatMap((o) => o.result));
      }
    }));
  } finally {
    if (at !== root) rmSync(at, { recursive: true });
  }
}
