// How many more fleet battles in 100 a fully improved capital wins than the same ship as built, for each side, held to
// the owner's limit (IMPROVED_MOST). It takes thousands of battles to know this within about 2 in 100, so it is measured on GitHub
// (fleetwar.mjs, 96 battles a job), not in the suite.
//
//   node tests/tools/improvedwins.mjs [--branch my-branch] [--seeds 1152] [--from 1] [--hands average] [--out file]
//   node tests/tools/improvedwins.mjs --read file[,file]     // says it again from the logs of earlier runs, added up
//
// The average pilot, sector 8, no orders, all twelve improvements against none, on the same battles. Each figure is the
// points more it wins, and how far chance alone may move that (one standard error). Exit 1 if a side is over the limit.
// Run it after a change to a capital's improvements (capitalstate.js, capitalguard.js, capitalcrew.js) or the fleet battle.
import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { allLevels } from '../../src/sim/capitalstate.js';

/**
 * The most battles more in 100 a fully improved ship may win, by side: a drift past what was measured fails. The owner, 2026-12-25,
 * told that all twelve give about 9 more for the Compact and 14 for the Hegemony, where 5 had been agreed first: "Leave the upgrades as strong as they are."
 */
export const IMPROVED_MOST = Object.freeze({ compact: 12, hegemony: 16 });
const LOT = 96; // battles a job

/**
 * The battles in the `text` scripts/remote.mjs prints of its fleetwar.mjs jobs, by side and pilot: `{ rows: [{ side, hands, built: { won, of }, improved: { won, of } }],
 * refused }`, `refused` why any of it cannot be judged by: a job that failed, was flown otherwise than main() does, or is in it twice.
 */
export function tally(text) {
  const rows = new Map(), seen = new Set(), refused = [];
  let which = null;
  for (const line of text.split('\n')) {
    const job = /^=== fleetwar (.*) \((.*)\) ===$/.exec(line);
    if (job) {
      const [, asked, end] = job, levels = /--levels (\{.*?\})/.exec(asked)?.[1];
      which = levels === '{}' ? 'built' : levels === JSON.stringify(allLevels('compact')) ? 'improved' : null;
      const why = !end.startsWith('exit 0,') ? end : !which || /--(set|buy|sector) /.test(asked) ? 'flown otherwise' : seen.has(asked) ? 'here twice' : null;
      if (why) [which] = [null, refused.push(`${asked}: ${why}`)];
      seen.add(asked);
    }
    const said = /^(\w+)\s+for the (\w+).*? won (\d+) of (\d+)/.exec(line);
    if (!said || !which) continue;
    const [, hands, side, won, of] = said, key = `${side} ${hands}`;
    if (!rows.has(key)) rows.set(key, { side, hands, built: { won: 0, of: 0 }, improved: { won: 0, of: 0 } });
    const cell = rows.get(key)[which];
    cell.won += Number(won);
    cell.of += Number(of);
  }
  return { rows: [...rows.values()], refused };
}

/** Of a tally's `row`: the points `more` in 100 the improved ship wins, `give`, one standard error of that, its side's limit (`most`) and whether it is `over` it. */
export function gain({ side, built, improved }) {
  const share = ({ won, of }) => won / of, noise = (c) => (share(c) * (1 - share(c))) / c.of;
  const more = 100 * (share(improved) - share(built)), most = IMPROVED_MOST[side];
  return { more, give: 100 * Math.sqrt(noise(built) + noise(improved)), most, over: more > most };
}

/** What `text` (see tally) comes to: `{ lines, held }`, what to print, and whether both sides are whole and within the limit. */
export function verdict(text) {
  const { rows, refused } = tally(text), lines = refused.map((why) => `not counted: ${why}`), said = (c) => `${((100 * c.won) / c.of).toFixed(1)}% of ${c.of}`;
  let held = refused.length === 0;
  for (const r of rows) {
    if (r.built.of !== r.improved.of) {
      lines.push(`${r.side} ${r.hands}: ${r.built.of} battles as built, ${r.improved.of} improved: not the same battles`);
      held = false;
      continue;
    }
    const { more, give, most, over } = gain(r), near = Math.abs(more - most) < 2 * give ? ' (chance alone could move it across: fly more to be sure)' : '';
    lines.push(`${r.side.padEnd(8)} ${r.hands}: as built ${said(r.built)}, improved ${said(r.improved)}: ${more.toFixed(1)} more in 100, give or take ${give.toFixed(1)}${r.hands !== 'average' ? '' : `${over ? `, OVER the limit of ${most}` : `, within ${most}`}${near}`}`);
    if (r.hands === 'average' && over) held = false;
  }
  if (rows.filter((r) => r.hands === 'average').length < 2) {
    lines.push('not both sides measured');
    held = false;
  }
  return { lines, held };
}

function judge(text) {
  const { lines, held } = verdict(text);
  for (const line of lines) console.log(line);
  return held;
}

async function main() {
  const args = process.argv.slice(2), opts = {};
  for (let i = 0; i < args.length; i += 2) opts[args[i].slice(2)] = args[i + 1];
  if (opts.read) return judge(opts.read.split(',').map((f) => readFileSync(f, 'utf8')).join('\n'));
  const root = resolve(import.meta.dirname, '../..'), from = Number(opts.from ?? 1), seeds = Number(opts.seeds ?? 1152), sets = [];
  for (const side of ['compact', 'hegemony']) for (const levels of [{}, allLevels(side)]) for (let at = from; at < from + seeds; at += LOT) {
    sets.push('--', '--hands', opts.hands ?? 'average', '--short', '--side', side, '--seeds', String(Math.min(LOT, from + seeds - at)), '--from', String(at), '--levels', JSON.stringify(levels));
  }
  const child = spawn(process.execPath, [join(root, 'scripts/remote.mjs'), 'fleetwar', ...(opts.branch ? ['--branch', opts.branch] : []), ...sets], { stdio: ['ignore', 'pipe', 'inherit'] });
  let text = '';
  if (opts.out) writeFileSync(opts.out, '');
  child.stdout.on('data', (d) => { text += d; if (opts.out) appendFileSync(opts.out, d); });
  const code = await new Promise((done) => child.on('close', done));
  if (code !== 0) console.log('some battles are missing');
  return judge(text) && code === 0;
}

if (process.argv[1] === import.meta.filename) process.exitCode = (await main()) ? 0 : 1;
