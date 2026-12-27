// Where a fleet battle's result comes from: for each capital the hull its parts lose by kind, when each part falls, the
// share of its defences and engines down over the battle, and what the rival's broadsides land on it. For a change to
// where a capital's parts stand. Then how often something falls that a repair mends (a small gun is none, and with nothing
// else down no repair is sold, a patch neither: see sim/battlerepairs.js), in how many battles only small guns did, and how
// often each side's own warship (an Aegis, a Tether) comes out, all told and by 330 s. A process a seed; many seeds on GitHub.
//   node tests/tools/battleparts.mjs [--side hegemony,compact] [--hands unaided,average] [--seeds n] [--from n] [--jobs n]
//                                    [--buy elite+bombers --way attack --rank 3]   (as fleetwar.mjs's)
import { spawn } from 'node:child_process';
import { fightSlot, holdSlot } from '../../scripts/test-slots.mjs';

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i++) opts[args[i].slice(2)] = args[++i];
const SIDES = ['ours', 'theirs'], NAVY = new Set(['aegis', 'tether']), SMALL = 'pdturret';
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** One battle: `{ ours, theirs, margin, length }`, a side's what its capital lost and what was landed on it. */
async function one({ side, hands, seed, ...bought }) {
  const [{ flyBattle }, { capitalsOf }, { defencesDown }] = await Promise.all([import('../battlepilots.js'), import('../battlekit.js'), import('../../src/sim/battle.js')]);
  const r = {}, last = new Map();
  const navy = {};
  let caps = null, steps = 0;
  const watch = (cap, o, t) => {
    for (const p of cap.parts) {
      const was = last.get(p) ?? p.dmg.hull, now = Math.max(0, p.dmg.hull);
      last.set(p, now);
      if (now < was) o.lost[p.role] = (o.lost[p.role] ?? 0) + was - now;
      if (was > 0 && now <= 0) {
        o.gone[p.role] = (o.gone[p.role] ?? 0) + 1;
        o.fell[`${p.role}${cap.parts.filter((q) => q.role === p.role).indexOf(p) + 1}`] ??= t;
      }
    }
    o.defences += defencesDown(cap);
    o.engines += 1 - cap.drive;
  };
  const res = flyBattle({ side, hands, seed, ...bought, each(sim, t, events) {
    caps ??= capitalsOf(sim);
    for (const e of sim.enemies) if (e.alive && !e.dock && NAVY.has(e.role)) navy[e.role] ??= sim.time;
    steps++;
    for (const w of SIDES) {
      const o = (r[w] ??= { lost: {}, gone: {}, fell: {}, defences: 0, engines: 0, shells: 0, dealt: 0, great: 0 });
      watch(caps[w], o, t);
      for (const e of events) {
        if (e.type !== 'broadsideHit' || e.id !== caps[w].id) continue;
        o.shells++;
        o[e.great ? 'great' : 'dealt'] += e.damage;
      }
    }
  } });
  for (const w of SIDES) for (const k of ['defences', 'engines']) r[w][k] /= steps;
  return { ...r, navy, mended: res.mended, margin: res.margin, length: res.length };
}

/** `one` of it in a process of its own. */
const apart = async (what) => {
  const slot = await fightSlot();
  return new Promise((done, fail) => {
    const c = spawn(process.execPath, [import.meta.filename, '--one', JSON.stringify(what)], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...slot.env } });
    slot.child(c.pid);
    let said = '';
    c.stdout.on('data', (d) => { said += d; });
    c.on('close', (code) => {
      slot.release();
      if (code) fail(new Error(`seed ${what.seed} failed`));
      else done(JSON.parse(said));
    });
  });
};

const falls = (o, small) => Object.entries(o.fell).filter(([k]) => k.startsWith(SMALL) === small).map(([, t]) => t);
/** What `all` the battles say of capital `w`. */
function tell(all, w) {
  const of = (f) => mean(all.map((a) => f(a[w])));
  const kinds = [...new Set(all.flatMap((a) => Object.keys(a[w].lost)))].sort();
  console.log(`  ${w.padEnd(6)} defences down ${of((o) => o.defences).toFixed(3)} engines ${of((o) => o.engines).toFixed(3)}, landed on it ${of((o) => o.dealt).toFixed(0)} in ${of((o) => o.shells).toFixed(0)} shells, great ones ${of((o) => o.great).toFixed(0)}`);
  console.log(`         hull lost (parts gone): ${kinds.map((k) => `${k} ${of((o) => o.lost[k] ?? 0).toFixed(0)} (${of((o) => o.gone[k] ?? 0).toFixed(1)})`).join('  ')}`);
  const ids = [...new Set(all.flatMap((a) => Object.keys(a[w].fell)))].sort();
  console.log(`         fell at, s (the battle's length where it stood): ${ids.map((k) => `${k} ${mean(all.map((a) => a[w].fell[k] ?? a.length)).toFixed(0)}`).join(' ')}`);
  const mends = all.filter((a) => falls(a[w], false).length > 0), none = all.filter((a) => !mends.includes(a)), first = mends.map((a) => Math.min(...falls(a[w], false)));
  console.log(`         something a repair mends fell in ${mends.length} of ${all.length}${mends.length ? `, first at ${mean(first).toFixed(0)} s, by half the battle's length in ${mends.filter((a, i) => first[i] < a.length / 2).length}` : ''}; only small guns in ${none.filter((a) => falls(a[w], true).length > 0).length}; nothing in ${none.filter((a) => falls(a[w], true).length === 0).length}`);
}

if (opts.one) await holdSlot();
if (opts.one) console.log(JSON.stringify(await one(JSON.parse(opts.one))));
else {
  for (const hands of (opts.hands ?? 'unaided').split(',')) for (const side of (opts.side ?? 'hegemony').split(',')) {
    const seeds = Array.from({ length: Number(opts.seeds ?? 8) }, (_, i) => Number(opts.from ?? 1) + i), all = [];
    await Promise.all(Array.from({ length: Number(opts.jobs ?? 4) }, async () => {
      while (seeds.length) all.push(await apart({ side, hands, seed: seeds.shift(), ...(opts.buy ? { buy: opts.buy.split('+'), way: opts.way ?? 'with' } : {}), rank: Number(opts.rank ?? 0) }));
    }));
    const margins = all.map((a) => a.margin), mid = mean(margins), off = Math.sqrt(mean(margins.map((x) => (x - mid) ** 2)) / Math.max(1, all.length - 1));
    console.log(`${hands} for the ${side}: won ${margins.filter((x) => x > 0).length} of ${all.length}, margin ${mid.toFixed(4)} +- ${off.toFixed(4)}, ${(mean(all.map((a) => a.length)) / 60).toFixed(2)} min`);
    for (const w of SIDES) tell(all, w);
    for (const role of NAVY) console.log(`  ${role} out in ${all.filter((a) => a.navy[role]).length} of ${all.length}, by 330 s in ${all.filter((a) => a.navy[role] <= 330).length}`);
    if (opts.buy) console.log(`  repairs done a battle: ${mean(all.map((a) => a.mended)).toFixed(2)}, none in ${all.filter((a) => a.mended === 0).length}`);
  }
}
