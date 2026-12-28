// What each part of the Organ's fight does, and to whom: hull lost a minute by stage to its sound (the horns', a loose satellite's),
// its turrets, its satellites' cannons, its Forks, its Anvils and whatever else (its hull, flown into), for a change to its numbers.
//
//   node tests/tools/organfight.mjs held [--pilots strafer,far,ace] [--sectors 6,8] [--seeds 1-6]
//   node tests/tools/organfight.mjs ships [--ships all|a,b] [--sectors 6,8] [--misses 0,0.25,never] [--seeds 1-20] [--limit 400] [--jobs 6]
//
// `held`: the fight pilots of tests/fightkit.js, the fort held at the top of each stage for a minute a seed: hull lost, and with the shield, by
// part. `ships`: whole fights by every ship you can fly, stock, with its own hull and no repair, flown by tests/bosstimekit.js's hand, who gets out of
// its sound but for the share `misses` (`never`: never dodges): fights won, the middle one's seconds, the hull left on the middle one of all (a lost one's is 0) and on the
// worst tenth, what took it by part (hull a minute) in each stage, the seconds in each, how far off the fort's middle it flew, and the shares of the time it was getting
// `out` of a sound's way, breaking `away` from the hull, and firing.
// `--each`: a line a fight too. `--root <checkout>`: its `src` and its test kits, to compare. A ship is a process of its own, `--jobs` of them at once.
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fightSlot, holdSlot } from '../../scripts/test-slots.mjs';

const args = process.argv.slice(2), mode = args[0], opts = {};
const KNOWN = ['pilots', 'sectors', 'seeds', 'ships', 'misses', 'limit', 'jobs', 'root', 'one'];
for (let i = 1; i < args.length; i++) {
  if (args[i] === '--each') { opts.each = true; continue; }
  const name = args[i].slice(2), value = args[++i];
  // Refused, not guessed at: a ship's own process that missed its `--one` would start a process for every ship, and each of those the same.
  if (!args[i - 1].startsWith('--') || !KNOWN.includes(name) || !value || value.startsWith('--')) throw new Error(`not understood: ${args[i - 1]} ${value}`);
  opts[name] = value;
}
if ('seeds' in opts && !/^\d+(-\d+)?$/.test(opts.seeds)) throw new Error(`not understood: --seeds ${opts.seeds}`);
if (process.env.ORGANFIGHT_SHIP && !opts.one) throw new Error('a ship\'s own process starts no others');
const root = resolve(opts.root ?? join(import.meta.dirname, '../..')), load = (path) => import(pathToFileURL(join(root, path)));
const list = (text) => text.split(',');
const [first, last] = (opts.seeds ?? (mode === 'held' ? '1-6' : '1-20')).split('-').map(Number), seeds = Array.from({ length: (last ?? first) - first + 1 }, (_, k) => first + k);
const sectors = list(opts.sectors ?? '6,8').map(Number);
const PARTS = ['horns', 'loose', 'turrets', 'cannons', 'forks', 'anvils', 'other'], OF = { organgun: 'turrets', organsat: 'cannons', fork: 'forks', anvil: 'anvils' };

/** Tells what took each step's loss: `tell(sim, boss)` once a step, before or after it. */
function teller() {
  const roles = new Map(), by = [1, 2, 3].map(() => Object.fromEntries(PARTS.map((p) => [p, { hull: 0, taken: 0 }]))), secs = [0, 0, 0];
  let was = null;
  return {
    by, secs,
    tell(sim, boss, stage, dt) {
      const d = sim.player.dmg, now = d.hull + d.flesh, all = now + d.shield;
      for (const e of [...boss.parts, ...sim.enemies]) roles.set(e.id, e.role);
      secs[stage - 1] += dt;
      if (was && all < was.all - 1e-9) {
        const { by: who, at } = sim.hurtYou, sound = who === boss.id && sim.time - at < 1.5 * dt;
        const part = sound ? (was.solo ? 'loose' : 'horns') : sim.time - at < 1.5 * dt ? OF[roles.get(who)] ?? 'other' : 'other';
        const into = by[stage - 1][part];
        into.hull += Math.max(0, was.now - now);
        into.taken += was.all - all;
      }
      // the sound about to pass them: whether it is a loose satellite's
      let near = Infinity, solo = false;
      for (const f of boss.ai.fronts) {
        const s = Math.abs(sim.player.flight.position.clone().sub(f.from).dot(f.dir) - f.flown);
        if (s < near) { near = s; solo = f.reach < 1000; }
      }
      was = { now, all, solo };
    },
  };
}
const row = (by, secs, key) => PARTS.map((p) => `${p} ${((60 * by[p][key]) / Math.max(secs, 1)).toFixed(0)}`).join(', ');

if (mode === 'held' || opts.one) await holdSlot();
if (mode === 'held') {
  const { PILOTS, averaged } = await load('tests/fightkit.js');
  for (const sector of sectors) for (const name of list(opts.pilots ?? 'strafer,far,ace')) for (const phase of [1, 2, 3]) {
    const pilot = PILOTS[name];
    let t = null;
    const tellers = [], out = averaged('organ', phase, { ...pilot, fly(sim, boss, mind) { t.tell(sim, boss, phase, 1 / 60); return pilot.fly(sim, boss, mind); } }, () => tellers.push(t = teller()), sector, seeds);
    const sum = Object.fromEntries(PARTS.map((p) => [p, { hull: 0, taken: 0 }]));
    for (const { by } of tellers) for (const p of PARTS) for (const k of ['hull', 'taken']) sum[p][k] += by[phase - 1][p][k];
    console.log(`sector ${sector} ${name} stage ${phase}: hull ${out.hull.toFixed(0)}, taken ${out.taken.toFixed(0)}; struck ${out.sounded.toFixed(1)} of ${out.sounds.toFixed(1)}; hull: ${row(sum, 60 * seeds.length, 'hull')}; taken: ${row(sum, 60 * seeds.length, 'taken')}`);
  }
} else if (opts.one) {
  const { SHIPS } = await load('src/sim/progress.js'), { loadFights } = await load('tests/bosstimekit.js');
  const { stageOf } = await load('src/sim/boss.js'), { fight } = await loadFights((path) => load(`src/${path}`));
  for (const sector of sectors) for (const missed of list(opts.misses ?? '0.25')) {
    const misses = missed === 'never' ? null : Number(missed), ship = { ship: opts.one, side: SHIPS[opts.one].side ?? null, level: 1, loadout: {} };
    const runs = seeds.map((seed) => {
      const t = teller();
      let steps = 0, off = 0;
      const does = { out: 0, away: 0, fires: 0 };
      const r = fight('organ', ship, { sector, seed, mortal: true, limit: Number(opts.limit ?? 400), misses, watch(sim, boss, _t, doing = {}) {
        t.tell(sim, boss, stageOf(boss), 1 / 60);
        steps++;
        for (const k of Object.keys(does)) if (doing[k]) does[k]++;
        off += sim.player.flight.position.distanceTo(boss.flight.position);
      } });
      return { ...r, ...t, seed, does, steps, off: off / steps, total: t.secs.reduce((a, b) => a + b) };
    });
    const won = runs.filter((r) => r.time < Infinity), left = runs.map((r) => (r.time < Infinity ? r.left : 0)).sort((a, b) => a - b), times = runs.map((r) => r.time).sort((a, b) => a - b);
    console.log(`${opts.one.padEnd(11)} sector ${sector} misses ${missed.padEnd(5)} won ${won.length}/${runs.length}, ${times[times.length >> 1].toFixed(0)} s, hull left ${Math.round(100 * left[left.length >> 1])}%, worst tenth ${Math.round(100 * left[Math.floor(left.length / 10)])}%, ${Math.round(runs.reduce((n, r) => n + r.off, 0) / runs.length)} off; ${['out', 'away', 'fires'].map((k) => `${k} ${Math.round((100 * runs.reduce((n, r) => n + r.does[k], 0)) / runs.reduce((n, r) => n + r.steps, 0))}%`).join(', ')}`);
    for (const s of [0, 1, 2]) {
      const secs = runs.reduce((n, r) => n + r.secs[s], 0), sum = Object.fromEntries(PARTS.map((p) => [p, { hull: runs.reduce((n, r) => n + r.by[s][p].hull, 0), taken: runs.reduce((n, r) => n + r.by[s][p].taken, 0) }]));
      const all = PARTS.reduce((n, p) => n + sum[p].hull, 0), taken = PARTS.reduce((n, p) => n + sum[p].taken, 0);
      console.log(`   stage ${s + 1} ${(secs / runs.length).toFixed(0).padStart(4)} s  hull ${((60 * all) / secs).toFixed(0)}, taken ${((60 * taken) / secs).toFixed(0)}: ${row(sum, secs, 'hull')}`);
    }
    if (opts.each) for (const r of runs) console.log(`   seed ${r.seed}: ${r.died ? 'fell' : r.time.toFixed(0)} at ${r.total.toFixed(0)} s (${r.secs.map((x) => x.toFixed(0)).join('+')}), left ${Math.round(100 * (r.left ?? 0))}%, ${PARTS.map((p) => `${p} ${r.by.reduce((n, b) => n + b[p].hull, 0).toFixed(0)}`).join(', ')}`);
  }
} else if (mode === 'ships') {
  const { SHIPS } = await load('src/sim/progress.js'), ships = (opts.ships ?? 'all') === 'all' ? Object.keys(SHIPS) : list(opts.ships), out = {};
  const rest = [...ships], one = async () => {
    for (let ship; (ship = rest.shift()); ) {
      const slot = await fightSlot();
      await new Promise((done) => {
        const child = spawn(process.execPath, [fileURLToPath(import.meta.url), ...args, '--one', ship], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...slot.env, ORGANFIGHT_SHIP: ship } });
        slot.child(child.pid);
        out[ship] = '';
        child.stdout.on('data', (b) => { out[ship] += b; });
        child.on('close', done);
      });
      slot.release();
    }
  };
  await Promise.all(Array.from({ length: Math.min(Number(opts.jobs ?? 6), ships.length) }, one));
  for (const ship of ships) process.stdout.write(out[ship]);
} else console.error('held or ships: see the head of this file');
