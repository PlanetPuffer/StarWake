// How the sky fortress's fight goes (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "How hard"), and whether there is
// a safe spot round it:
//
//   node tests/tools/fortfight.mjs [--who never,average,good] [--sectors 5,8,12] [--fights 24] [--from 0] [--ships wayfarer,gunship]
//     [--guns pulse,rail] [--launchers seeker,lance] [--plan fans,guns] [--seconds 400] [--by] [--hits 1.4] [--wing 2] [--jobs 4] [--set flak.damage=30,missiles.rest=4]
//   node tests/tools/fortfight.mjs --spots [--sectors 5] [--gone 1] [--blind] [--sky 0]
//
// As tools/walkerfight.mjs: the first flies scripted pilots at it (tests/fortkit.js) and prints, a line for each kind of pilot, plan, ship, gun and
// sector, the share they won, died in, and neither within `--seconds`; the middle win's lowest shield and hull; the middle fight's seconds.
// `--plan`: `fans`, two of them and its core, or `guns`, those of its guns that are nearer first. `--set`: numbers of its attacks tried in place of the table's; `--jobs`: over so many processes; `--hits`: its damage's scale; `--wing`: so many wingmen with you.
// `--by`: what a fight cost them by the fortress and by crashes. `--spots`: what a ship circling at each of 40 places loses in a minute, going with it, in whole
// shields and hulls; `--gone`: with so many of its fans shot out, `--blind` all its guns. Long sets go on GitHub (scripts/remote.mjs).
import { spawn } from 'node:child_process';
import { holdSlot } from '../../scripts/test-slots.mjs';
import { ATTACKS } from '../../src/sim/fortattacks.js';
import { fightFort, heldAt } from '../fortkit.js';

const args = process.argv.slice(2), ONE = process.env.FORTFIGHT_ONE && JSON.parse(process.env.FORTFIGHT_ONE), has = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
for (const [, attack, what, to] of opt('set', '').matchAll(/(\w+)\.(\w+)=([\d.]+)/g)) {
  const table = ATTACKS[attack];
  if (table?.[what] === undefined) throw new Error(`no ${attack}.${what}`);
  table[what] = Number(to);
}
const list = (name, fallback) => opt(name, fallback).split(',');
const middle = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; }, mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const pc = (x) => `${Math.round(100 * x)}%`.padStart(5);

/** What the tables need of the fight `spec` (fightFort's). */
const fly = (spec) => { const { won, died, low, time, by } = fightFort(spec); return { won, died, low, time, by }; };
/** All `specs` flown, over `--jobs` processes. */
async function flown(specs) {
  const jobs = Math.min(Number(opt('jobs', 1)), specs.length);
  if (jobs < 2) return specs.map(fly);
  const shares = await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise((done, fail) => {
    const child = spawn(process.execPath, [import.meta.filename, ...args], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, FORTFIGHT_ONE: JSON.stringify(specs.filter((_, i) => i % jobs === j)) } });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.on('error', fail).on('close', (code) => (code === 0 ? done(JSON.parse(out)) : fail(new Error(`a share of the fights ended with ${code}`))));
  })));
  return shares.flat();
}

if (ONE || has('spots') || Number(opt('jobs', 1)) < 2) await holdSlot(); // (over several processes, each of them takes its own)
if (ONE) console.log(JSON.stringify(ONE.map(fly)));
else if (has('spots')) {
  for (const sector of list('sectors', '5').map(Number)) {
    console.log(`sector ${sector}, ${opt('gone', 0)} fans gone: whole shields and hulls lost a minute`);
    for (const [out, up] of [[30, 170], [60, -170], [200, 60], [200, -110], [260, 200], [330, -190], [400, 0], [700, 60], [700, -150], [1200, 40]]) console.log(`  ${String(out).padStart(4)} out ${String(up).padStart(3)} up  ${[0, 90, 180, 270].map((d) => heldAt({ out, up, round: (d * Math.PI) / 180, sector, gone: Number(opt('gone', 0)), blind: has('blind'), sky: Number(opt('sky', 0)) }).toFixed(2).padStart(6)).join('')}   (ahead, left, behind, right)`);
  }
} else {
  const fights = Number(opt('fights', 24)), from = Number(opt('from', 0));
  console.log('pilot    plan   ship         gun          sector   won  died  open   lowest  seconds');
  for (const who of list('who', 'never,average,good')) for (const plan of list('plan', 'fans')) for (const ship of list('ships', 'wayfarer')) for (const primary of list('guns', 'pulse')) for (const sector of list('sectors', '5,8,12').map(Number)) {
    const runs = await flown(Array.from({ length: fights }, (_, k) => from + k).map((i) => ({ who, sector, sky: i, turn: i, ship, primary, launchers: list('launchers', 'seeker'), seconds: Number(opt('seconds', 400)), hits: Number(opt('hits', 0)), wing: Number(opt('wing', 0)), plan })));
    const won = runs.filter((r) => r.won);
    console.log(`${who.padEnd(8)} ${plan.padEnd(6)} ${ship.padEnd(12)} ${primary.padEnd(12)} ${String(sector).padStart(6)} ${pc(won.length / runs.length)} ${pc(runs.filter((r) => r.died).length / runs.length)} ${pc(runs.filter((r) => !r.won && !r.died).length / runs.length)}   ${pc(middle(won.map((r) => r.low)))}   ${middle(runs.map((r) => r.time)).toFixed(0).padStart(5)}   (${runs.length} fights)${has('by') ? `  ${JSON.stringify(Object.fromEntries(['fortress', 'crash'].map((k) => [k, Math.round(mean(runs.map((r) => r.by[k] ?? 0)))])))}` : ''}`);
  }
}
