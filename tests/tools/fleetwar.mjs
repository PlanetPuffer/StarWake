// Whole fleet battles by the numbers (the fleet war design, §3 and §8): ships out and wrecks through the fight, how long
// it lasts and by how much it is won, with nobody flying and with three scripted pilots (tests/battlepilots.js).
//
//   node tests/tools/fleetwar.mjs [--hands unaided,idle,strong,average,weak] [--side compact,hegemony] [--seeds n] [--from n]
//                                 [--sector n] [--rank n] [--set '{"battle.js":{"DEFENCE_GAIN":0.8}}'] [--jobs n] [--short] [--launches] [--dodge] [--answers]
//                                 [--buy none,fighters,elite,veteran,bombers,all,elite+veteran+bombers] [--way with,attack,cover]
//                                 [--leads] [--raw] [--ours '{"hull":0.5,"only":["bay"]}'] [--theirs '{...}'] [--hurt] [--healed] [--levels '{"bays":2}'] [--mates n] [--no-rivals]
//                                 [--mortal share] [--own shelter,pullback] [--foe none|half|all|bays:3+armour]
//                                 [--gear half|full] (the pilot in a whole outfit of tests/gearkit.js, all of it used) [--unheld] (every part as if none hardened)
//
// Each pilot and side: battles won, the mean margin (your bar less the rival's as the first falls, a share of a full
// one), the largest either way, how many end past 0.15 (the unaided limit), the length, the score (yours and your fleet's), and the named pilots shot down a battle (your mates / theirs; you are never lost here), and how many broadside shells struck you a battle and their share of all
// you took (`--answers`: a pilot that turns on the rival's extra wave, extrawave.js; `--dodge`: a pilot that flies out of a lane a third of a second after it lights round it). Then, mean over the seeds, the ships
// out a side through each half minute, the fleet ships lost in each minute and the seconds with no bomber out, yours /
// theirs (`--short` leaves them out). `--launches` lists what each side sent and when, seed by seed (`*` one of its last
// twelve, `+` with its side's own warship, `>you` sent after you). `--buy` also sends ships out of your capital's bay 90 s
// in, flying `--way` (the hangar command design): orders joined by `+` go together, `rookie`, `regular` and `veteran` are a
// named pilot of that tier, `all` the elite, the fighters and the bombers; use `--rank 3`, the rank that opens them all. A
// battle takes two orders, three with `--levels '{"bays":2}'` (capitalstate.js ORDERS): one past that is refused and passed over.
// Repairs of your capital go in it too, each bought as soon as it can be had from then on, one at a time: `fix-open`,
// `fix-control`, `fix-bay`, `fix-engine`, `fix-hull` or `fix-best` (whatever the panel puts forward), `repairs` three
// `fix-best`; the line then says how many were done and stopped a battle. `--ours` and
// `--theirs` are what each capital comes to the battle as (tests/battlepilots.js comesAs), `--hurt` what of
// yours was gone at the end and which of its four parts that breaks (capitalstate.js), battles won and lost apart; `--healed` the
// hull points a battle that each capital's parts healed (partsheal.js), by role; `--leads` how the lead runs: for each
// of LEADS, how many battles have either side that far behind (a share of a bar) after the first minute with its own bar
// still over a quarter, when it first is (the median), what both bars are then, and how often that side won after all; `--raw` each battle's own line: its margin, length, when each side called
// its extra wave (extrawave.js) and what each took off the other's bar, and both bars every BARS_EVERY; `--levels` what yours is improved to. `--set` tries numbers: exported constants of `src/sim`
// by file, in a copy. `--mortal`: you fly on your own hull, that share of each hit landing, and a battle you are shot down in is not
// won; `--own` the upgrades only that side's ship has (capitalown.js), for which it is there (the Hive-ark is in no battle: homeown.mjs).
// `--foe`: the rival's capital is one you improved and left, with that bought for it (tests/oldship.js).
// `idle` does nothing in the battle a pilot flies (two mates, the rival squadron), which `unaided` is not: put a pilot
// beside it, never beside `unaided`, to see what flying is worth. `--mates 0` and `--no-rivals` leave out either squadron. `tests/battlemodel.test.js` holds the bands. Battles are flown `--jobs` at once (default 4); one
// takes 5 to 15 seconds.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { SHELL_DAMAGE } from '../../src/sim/broadside.js';
import { CAPITAL_PARTS } from '../../src/sim/capitalparts.js';
import { BARS_EVERY } from '../battlepilots.js';
import { tuned } from './tuned.mjs';
import { fightSlot, holdSlot } from '../../scripts/test-slots.mjs';

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i++) opts[args[i].slice(2)] = args[i + 1] === undefined || args[i + 1].startsWith('--') ? true : args[++i];
const LEADS = [0.1, 0.15, 0.2, 0.25, 0.3, 0.35];
const root = resolve(import.meta.dirname, '../..');

async function main() {
  const at = opts.set ? tuned(JSON.parse(opts.set)) : root;
  const list = (name, or) => String(opts[name] ?? or).split(',');
  const from = Number(opts.from ?? 1), seeds = Array.from({ length: Number(opts.seeds ?? 6) }, (_, i) => from + i);
  const orders = (name) => (name === 'none' ? [] : name.split('+').flatMap((id) => (id === 'all' ? ['elite', 'fighters', 'bombers'] : id === 'repairs' ? ['fix-best', 'fix-best', 'fix-best'] : id)));
  const buys = list('buy', 'none').flatMap((name) => (name === 'none' ? [{ name, way: 'with' }] : list('way', 'with').map((way) => ({ name, way }))));
  const rows = list('hands', 'unaided,strong,average,weak').flatMap((hands) => list('side', 'compact,hegemony').flatMap((side) =>
    buys.map(({ name, way }) => ({ hands, side, name, buy: orders(name), way }))));
  const flights = rows.flatMap((row) => seeds.map((seed) => ({ row, spec: { ...row, gear: opts.gear ?? null, unheld: opts.unheld === true, seed, number: Number(opts.sector ?? 8), rank: Number(opts.rank ?? 0), dodge: opts.dodge === true, answers: opts.answers === true, mates: Number(opts.mates ?? 2), rivals: opts['no-rivals'] !== true, levels: JSON.parse(opts.levels ?? '{}'), own: opts.own ? list('own') : [], foe: opts.foe ?? null, mortal: opts.mortal === undefined ? null : Number(opts.mortal === true ? 1 : opts.mortal), ours: opts.ours ? JSON.parse(opts.ours) : null, theirs: opts.theirs ? JSON.parse(opts.theirs) : null } })));
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(flights.length, Number(opts.jobs ?? 4)) }, async () => {
    while (next < flights.length) {
      const f = flights[next++];
      f.result = await one(at, f.spec);
    }
  }));
  if (at !== root) rmSync(at, { recursive: true });
  for (const row of rows) report(row, flights.filter((f) => f.row === row).map((f) => f.result));
}

const one = async (at, spec) => {
  const slot = await fightSlot();
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [import.meta.filename, '--one', JSON.stringify(spec), '--root', at], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...slot.env } });
    slot.child(child.pid);
    let text = '';
    child.stdout.on('data', (d) => { text += d; });
    child.on('close', (code) => {
      slot.release();
      if (code === 0) done(JSON.parse(text));
      else fail(new Error(`${JSON.stringify(spec)} failed`));
    });
  });
};

function report({ hands, side, name, way }, all) {
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), margins = all.map((r) => r.margin), minutes = all.map((r) => r.length / 60);
  const signed = (x) => `${x < 0 ? '' : '+'}${x.toFixed(3)}`;
  console.log(`${hands.padEnd(8)} for the ${side.padEnd(8)}${name === 'none' ? '' : ` with ${name} (${way})`} won ${all.filter((r) => r.margin > 0 && !r.downed).length} of ${all.length}  margin ${signed(mean(margins))} (${signed(Math.min(...margins))} to ${signed(Math.max(...margins))})  ${margins.filter((m) => Math.abs(m) > 0.15).length} past 0.15  ${Math.min(...minutes).toFixed(2)} to ${Math.max(...minutes).toFixed(2)} min  score ${Math.round(mean(all.map((r) => r.score)))}  most out ${Math.max(...all.map((r) => r.most))}  pilots down ${mean(all.map((r) => r.down.ours)).toFixed(1)}/${mean(all.map((r) => r.down.theirs)).toFixed(1)}  shells on you ${mean(all.map((r) => r.shells)).toFixed(1)} (${Math.round((100 * mean(all.map((r) => r.shells)) * SHELL_DAMAGE) / Math.max(1, mean(all.map((r) => r.taken))))}% of ${Math.round(mean(all.map((r) => r.taken)))} taken)${all.some((r) => r.mended + r.lost) ? `  repairs ${mean(all.map((r) => r.mended)).toFixed(1)} done, ${mean(all.map((r) => r.lost)).toFixed(1)} stopped` : ''}${all.every((r) => r.over) ? '' : '  NOT ALL OVER'}`);
  if (opts.mortal) console.log(`    you: shot down in ${all.filter((r) => r.downed).length}, pulled back in ${all.filter((r) => r.pulled > 0).length}, near your ship with a shield to bring back ${Math.round(100 * mean(all.map((r) => r.near)))}% of the time`);
  if (opts.hurt) for (const [what, rs] of [['won', all.filter((r) => r.margin > 0)], ['lost', all.filter((r) => r.margin <= 0)]]) console.log(`    your capital, ${what} (${rs.length}): ${['bay', 'engine', 'defence', 'bar'].map((k) => `${k} ${mean(rs.map((r) => r.hurt[k])).toFixed(2)} gone (half or more in ${rs.filter((r) => r.hurt[k] >= 0.5).length}, three quarters in ${rs.filter((r) => r.hurt[k] >= 0.75).length})`).join(', ')}; ${mean(rs.map((r) => r.broken.length)).toFixed(2)} of 4 broken (${CAPITAL_PARTS.map((id) => `${id} in ${rs.filter((r) => r.broken.includes(id)).length}`).join(', ')})`);
  if (opts.healed) console.log(`    hull healed a battle: ${['ours', 'theirs'].map((who) => {
    const roles = [...new Set(all.flatMap((r) => Object.keys(r.healed[who])))].map((k) => [k, mean(all.map((r) => r.healed[who][k] ?? 0))]).sort((a, b) => b[1] - a[1]);
    return `${who} ${Math.round(roles.reduce((n, [, hp]) => n + hp, 0))} (${roles.map(([k, hp]) => `${k} ${Math.round(hp)}`).join(', ')})`;
  }).join('; ')}`);
  console.log(`    extra waves: ${['ours', 'theirs'].map((who) => {
    const rs = all.filter((r) => r.called[who] !== null);
    return `${who} in ${Math.round((100 * rs.length) / all.length)}% at ${(mean(rs.map((r) => r.called[who])) / 60).toFixed(1)} min, ${Math.round(mean(rs.map((r) => r.pierced[who])))} off the other's bar, won after ${Math.round((100 * rs.filter((r) => (who === 'ours') === r.margin > 0).length) / Math.max(1, rs.length))}%`;
  }).join('; ')}; mean length ${mean(minutes).toFixed(2)} min`);
  if (opts.raw) for (const r of all) console.log(`#${JSON.stringify([hands, side, r.seed, Number(r.margin.toFixed(4)), Math.round(r.length), { ...r.called, took: [Math.round(r.pierced.ours), Math.round(r.pierced.theirs)] }, r.bars.map((b) => b.map((x) => Math.round(x * 1000)))])}`);
  if (opts.leads) for (const [who, sign] of [['you', 1], ['they', -1]]) for (const mark of LEADS) {
    const firsts = all.map((r) => ({ r, i: r.bars.findIndex(([a, b], k) => k * BARS_EVERY >= 60 && Math.min(a, b) > 0.25 && sign * (b - a) >= mark) })).filter(({ i }) => i >= 0);
    const mid = (xs) => xs.sort((a, b) => a - b)[xs.length >> 1] ?? 0, at = (k) => mean(firsts.map(({ r, i }) => r.bars[i][k])).toFixed(2);
    console.log(`    ${who} behind by ${mark.toFixed(2)}: in ${String(Math.round((100 * firsts.length) / all.length)).padStart(3)}% of battles, first at ${(mid(firsts.map(({ i }) => i * BARS_EVERY)) / 60).toFixed(1)} min, bars ${at(0)}/${at(1)}, won after all ${Math.round((100 * firsts.filter(({ r }) => sign * r.margin > 0).length) / Math.max(1, firsts.length))}%`);
  }
  if (opts.launches) for (const r of all) for (const who of ['ours', 'theirs']) console.log(`    seed ${r.seed} ${who.padEnd(6)} ${r.sent[who].map((g) => `${Math.round(g.t)} ${g.job}${g.last ? '*' : ''}${g.navy ? '+' : ''}${g.hunts ? '>you' : ''}`).join(', ')}  (${signed(r.margin)}, ${(r.length / 60).toFixed(1)} min)`);
  if (opts.short) return;
  const by = (key, who, i) => mean(all.filter((r) => r[key][who][i] !== undefined).map((r) => r[key][who][i]));
  const stretch = (key, digits) => Array.from({ length: Math.max(...all.flatMap((r) => [r[key].ours.length, r[key].theirs.length])) }, (_, i) => `${by(key, 'ours', i).toFixed(digits)}/${by(key, 'theirs', i).toFixed(digits)}`).join('  ');
  const lost = (who) => mean(all.map((r) => r.wrecks[who].reduce((a, b) => a + b, 0))).toFixed(0);
  console.log(`    out, each half minute:  ${stretch('out', 0)}`);
  console.log(`    wrecks, each minute:    ${stretch('wrecks', 1)}   in all ${lost('ours')}/${lost('theirs')}`);
  console.log(`    no bomber out, seconds: ${['ours', 'theirs'].map((who) => `${mean(all.map((r) => r.bare[who])).toFixed(0)} (most ${Math.max(...all.map((r) => r.bare[who])).toFixed(0)})`).join(' / ')}`);
}

if (opts.one) await holdSlot();
if (opts.one) { // one battle, in a process of its own
  const { flyBattle } = await import(pathToFileURL(join(opts.root, 'tests/battlepilots.js'))), { unheld } = await import(pathToFileURL(join(opts.root, 'tests/gearkit.js')));
  const spec = JSON.parse(opts.one);
  if (spec.unheld) unheld();
  const { sim, ...result } = flyBattle(spec);
  result.seed = spec.seed;
  const mean = (list) => Array.from(list, (xs) => (xs?.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0));
  for (const who of ['ours', 'theirs']) {
    result.most = Math.max(result.most ?? 0, ...result.out[who].flat());
    result.out[who] = mean(result.out[who]);
    result.wrecks[who] = Array.from(result.wrecks[who], (n) => n ?? 0);
  }
  console.log(JSON.stringify(result));
} else await main();
