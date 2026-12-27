// How the diving warship's fight goes (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "How hard"), and whether there is
// a safe spot round it:
//
//   node tests/tools/diverfight.mjs [--who never,average,good] [--sectors 5,8,12] [--fights 24] [--from 0] [--ships wayfarer,gunship]
//     [--guns pulse,rail] [--launchers seeker,lance] [--plan guns,vents] [--seconds 400] [--by] [--hits 1.4] [--wing] [--set spout.damage=30,missiles.rest=4]
//   node tests/tools/diverfight.mjs --spots [--sectors 5] [--gone 1]
//
// As tools/walkerfight.mjs: the first flies scripted pilots at it (tests/diverkit.js) and prints, a line for each kind of pilot, plan, ship, gun and
// sector, the share they won, died in, and neither within `--seconds`; the middle win's lowest shield and hull; the middle fight's seconds.
// `--plan`: `guns`, its gun houses between its open vents, or `vents`, nothing but those. `--set`: numbers of its attacks tried in place of the table's; `--hits`: its damage's scale.
// `--by`: what a fight cost them by the warship and by crashes. `--spots`: what a ship circling at each of 28 places loses in a minute, going with it, in whole
// shields and hulls; `--gone`: with so many of its gun houses shot out. Long sets go on GitHub (scripts/remote.mjs).
import { ATTACKS } from '../../src/sim/diverattacks.js';
import { SEAS, fightDiver, heldAt } from '../diverkit.js';

const args = process.argv.slice(2), has = (name) => args.includes(`--${name}`);
const opt = (name, fallback) => { const i = args.indexOf(`--${name}`); return i < 0 ? fallback : args[i + 1]; };
for (const [, attack, what, to] of opt('set', '').matchAll(/(\w+)\.(\w+)=([\d.]+)/g)) {
  if (ATTACKS[attack]?.[what] === undefined) throw new Error(`no ${attack}.${what}`);
  ATTACKS[attack][what] = Number(to);
}
const list = (name, fallback) => opt(name, fallback).split(',');
const middle = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; }, mean = (xs) => xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
const pc = (x) => `${Math.round(100 * x)}%`.padStart(5);

if (has('spots')) {
  for (const sector of list('sectors', '5').map(Number)) {
    console.log(`sector ${sector}, ${opt('gone', 0)} gun houses gone: whole shields and hulls lost a minute`);
    for (const [out, up] of [[30, 200], [150, 40], [150, 200], [400, 80], [800, 350], [1200, 80], [1100, 610]]) console.log(`  ${String(out).padStart(4)} out ${String(up).padStart(3)} up  ${[0, 90, 180, 270].map((d) => heldAt({ out, up, round: (d * Math.PI) / 180, sector, gone: Number(opt('gone', 0)) }).toFixed(2).padStart(6)).join('')}   (ahead, left, behind, right)`);
  }
} else {
  const fights = Number(opt('fights', 24)), from = Number(opt('from', 0));
  console.log('pilot    plan   ship         gun          sector   won  died  open   lowest  seconds');
  for (const who of list('who', 'never,average,good')) for (const plan of list('plan', 'guns')) for (const ship of list('ships', 'wayfarer')) for (const primary of list('guns', 'pulse')) for (const sector of list('sectors', '5,8,12').map(Number)) {
    const runs = Array.from({ length: fights }, (_, k) => from + k).map((i) => fightDiver({ who, sector, seed: SEAS[i % SEAS.length], turn: i, ship, primary, launchers: list('launchers', 'seeker'), seconds: Number(opt('seconds', 400)), hits: Number(opt('hits', 0)), wing: has('wing'), plan }));
    const won = runs.filter((r) => r.won);
    console.log(`${who.padEnd(8)} ${plan.padEnd(6)} ${ship.padEnd(12)} ${primary.padEnd(12)} ${String(sector).padStart(6)} ${pc(won.length / runs.length)} ${pc(runs.filter((r) => r.died).length / runs.length)} ${pc(runs.filter((r) => !r.won && !r.died).length / runs.length)}   ${pc(middle(won.map((r) => r.low)))}   ${middle(runs.map((r) => r.time)).toFixed(0).padStart(5)}   (${runs.length} fights)${has('by') ? `  ${JSON.stringify(Object.fromEntries(['warship', 'crash'].map((k) => [k, Math.round(mean(runs.map((r) => r.by[k] ?? 0)))])))}` : ''}`);
  }
}
