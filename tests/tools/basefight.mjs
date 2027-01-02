// The attack on your base (src/sim/basefight.js) flown to its end many times over, by the hands and for the bases the home-planet
// design's §4 sets limits for; `tests/basebands.test.js` holds them. The hands and the bases: tests/basepilots.js, tests/basefightkit.js.
//
//   node tests/tools/basefight.mjs [--hands idle,away,weak,average,good,shipward,podward,bellward,gunsonly] [--bases start,walled,small,tenth,third,usual,bare,full] [--sectors 5,8,12] [--sizes raid,assault,siege]
//     [--by bloom] [--kind ground|space|both] [--way ground,above,up,once,between] [--seeds 1-16] [--ships all|a,b] [--guns pulse,scatter,rail] [--level 1-5] [--wing] [--stays] [--raided] [--guards] [--takes] [--plus none,flak:3,beamtower:2:3,garage:light] [--all none,flak,rocketcarrier] [--jobs n] [--each]
//     [--set '{"baseguns.js":{"BASE_FIRE":0.7}}']
//
// `--sizes` (assault): the size of attack (src/sim/baseattack.js SIZES), a row for each.
// `--by bloom`: the Bloom's attack in place of the other navy's (src/sim/basepods.js: a raid anywhere, an assault or a siege on the ground or in space), its pods counted as dropships are.
// `--without-destroyers`: a navy's attack over the planet leaves its destroyer at home, which comes from sector 7 (baseraiders.js BIG), to compare.
// `--kind space`: the attack fought in space over the base (src/sim/basespace.js), its dropships `opened` once through to the planet, a line for its cruiser (the Crescent's shots are its beams at your satellite). `both`: on the ground with their cruiser over it (src/sim/cruiserabove.js), a line for its markers: how many came, whose fire stopped them.
// `--way`: where he is through a `both`, a row for each (tests/basepilots.js WAYS_FLOWN): he stays on the ground, or above, or goes to and fro as the game takes him (src/sim/baseboth.js).
// `shipward`: in space, an average hand that shoots at nothing but their cruiser from the moment it is there till it is broken. `podward`, `bellward`, `gunsonly`: average hands that shoot at nothing but the Bloom's pods (in space till the last is settled), or on the ground at its soldiers, or fire no missile. `idle` hangs where it came in and is shot at; `away` is out of all reach, so what it shows is what the base does alone. `usual`: the base a
// pilot has by that sector; `walled`: the free guns behind a wall at I (a gun on the wall needs its section: `--plus` puts none where there is none); `bare`: everything built but its ships. The four kinds of pilot fly in turn, by seed, so both navies attack. `--ships` and `--guns` fly each ship with each
// gun, `--level 1` them stock; `--wing` brings them a beacon's wing; with `--stays` they never go out to where the dropships land. `--plus` adds so many of a defence (at a level) to the base, a row for each (`sat:4+garage:light`: both in one row): what one more is worth; `port:5` the
// trade port at that level, `sat:4` the satellite, `garage:light`, `mixed`, `heavy`, `empty` (basefightkit.js GARAGE_LOADS; `:2` its level, else III) the Garage with its vehicles, `post:4:3` so many outposts, at that level, one of which is gone for in every other fight, or with `--raided` in each; `--guards`: they go for whoever goes for it first; `--takes`: they fetch the outposts' full shields.
// `--all`: the base with that one gun at III on every spot (a field gun where it may not stand), a row for each, `none` the base as it is.
// `--unheld`: every part as if none hardened (src/sim/parthold.js), for the fight before.
// `--set`: exported constants of `src/sim` by file, in a copy. A row for each: fights won, pilots shot down, towers that fell (by the rule for one
// shot down too), the middle won fight's length; the shares of the force destroyed by you and by the base; things broken in a fight and what
// skipping it breaks on average; the dropships that landed and opened, and of those shot down before it how far down they were and by whom; the fliers that came and who shot them down; how many of them are up through the fight, for how much of it none and a heavy one, how many go for you, the base's ships near you; in space how often few of those are up, and more raiders with no choice but you than may go for you (baseraiders.js ON_YOU); hull and shield lost a minute. Then who shot the pilots down, and
// what broke most. `--each`: a line a fight too. One takes 2 to 15 s, `--jobs` (6) at once, each in a process of its own.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFENCES, thingAt } from '../../src/sim/base.js';
import { SHIPS } from '../../src/sim/progress.js';
import { BARE, BASES, allOf, usualAt, withLoad, withMore, withPosts } from '../basefightkit.js';
import { skippedAt } from '../basepacekit.js';
import { flyBaseFight } from '../basepilots.js';
import { unheld } from '../gearkit.js';
import { tuned } from './tuned.mjs';
import { fightSlot, holdSlot } from '../../scripts/test-slots.mjs';

const root = resolve(import.meta.dirname, '../..'), GUNS = ['pulse', 'scatter', 'rail'];
/** What each argument may be: refused, not guessed at. */
const KNOWN = {
  hands: /^((idle|away|weak|average|good|shipward|podward|bellward|gunsonly)(,|$))+$/, bases: /^((start|walled|small|tenth|third|usual|bare|full)(,|$))+$/, sizes: /^((raid|assault|siege)(,|$))+$/, sectors: /^(([5-9]|1\d)(,|$))+$/, seeds: /^\d+-\d+$/, ships: /^[a-z,]+$/, guns: /^((pulse|scatter|rail)(,|$))+$/,
  by: /^bloom$/, kind: /^(ground|space|both)$/, way: /^((ground|above|up|once|between)(,|$))+$/, level: /^[1-5]$/, plus: /^((none|garage:(light|mixed|heavy|pair|empty)(:[1-3])?|post:[1-4](:[1-4])?|[a-z]+(:[1-9](:[1-3])?)?)([,+]|$))+$/, all: /^([a-z]+(,|$))+$/, jobs: /^([1-9]|1[0-6])$/, set: /^\{.*\}$/, one: /^\{.*\}$/,
};
const opts = {}, args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (['--each', '--wing', '--stays', '--raided', '--guards', '--takes', '--unheld'].includes(args[i])) { opts[args[i].slice(2)] = true; continue; }
  if (args[i] === '--without-destroyers') { opts.destroyers = false; continue; }
  const name = args[i].slice(2), value = args[++i];
  if (!args[i - 1].startsWith('--') || !Object.hasOwn(KNOWN, name) || !KNOWN[name].test(value ?? '')) throw new Error(`not understood: ${args[i - 1]} ${value ?? ''}`);
  opts[name] = value;
}
const baseOf = ({ base, sector, plus, all }) => {
  const as = base === 'usual' ? usualAt(sector) : base === 'bare' ? BARE : BASES[base];
  return plus.split('+').reduce(withPlus, all === 'none' ? as : allOf(all, as));
};
function withPlus(b, plus) {
  const [id, n = '1', level] = plus.split(':');
  if (id === 'post') return withPosts(b, ['west', 'north', 'east', 'south'].slice(0, Number(n)), Number(level ?? 1));
  if (id === 'garage') return withLoad(b, n, Number(level ?? 3));
  if (id === 'sat') return { ...b, sat: { level: Number(n) } };
  if (id === 'port') return { ...b, port: { level: Number(n) } };
  return plus === 'none' ? b : withMore(b, id, Number(n), Number(level ?? 1));
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), pc = (x) => `${Math.round(100 * x)}%`.padStart(4);
const middle = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
/** The three most common of `keys`, with how many a fight. */
const most = (keys, fights) => Object.entries(keys.reduce((n, k) => ({ ...n, [k]: (n[k] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k} ${(n / fights).toFixed(1)}`).join(', ');

function report(row, all) {
  const won = all.filter((r) => r.won), base = baseOf(row), things = all.flatMap((r) => r.broken.map((at) => (at === 'tower' ? 'tower' : at.startsWith('wall') ? 'wall' : at === 'sat' ? 'satellite' : thingAt(base, at).id)));
  const name = [row.hands.padEnd(7), ...(row.way === 'ground' ? [] : [row.way.padEnd(7)]), `sector ${row.sector}`.padEnd(9), row.size.padEnd(7), row.base.padEnd(5), ...(row.plus === 'none' ? [] : [`+${row.plus}`]), ...(row.all === 'none' ? [] : [`all ${row.all}`]), ...(row.destroyers ? ['destroyers'] : []), ...(row.hull === 'wayfarer' && row.gun === 'pulse' && !row.level ? [] : [row.hull, row.gun, row.level ? `L${row.level}` : ''])].join(' ');
  console.log(`${name}  won ${String(won.length).padStart(2)} of ${all.length} (${pc(won.length / all.length)})  died ${pc(all.filter((r) => r.died).length / all.length)}  tower fell ${pc(all.filter((r) => r.fell).length / all.length)}  lost either ${pc(all.filter((r) => r.fell || r.died).length / all.length)}  won in ${won.length ? `${Math.round(middle(won.map((r) => r.seconds)))} s (most ${Math.round(Math.max(...won.map((r) => r.seconds)))})` : '-'}, others ${won.length < all.length ? `${Math.round(middle(all.filter((r) => !r.won).map((r) => r.seconds)))} s` : '-'}`);
  console.log(`    force: yours ${pc(mean(all.map((r) => r.yours)))}, base ${pc(mean(all.map((r) => r.base)))}, in 5 min ${pc(mean(all.map((r) => r.early)))} (won: ${pc(mean(won.map((r) => r.yours)))}, ${pc(mean(won.map((r) => r.base)))})  tower left ${pc(mean(all.map((r) => r.tower)))}  broken ${mean(all.map((r) => r.broken.length)).toFixed(1)} (won: ${mean(won.map((r) => r.broken.length)).toFixed(1)}), skipped ${all[0].skipped.toFixed(1)}: ${most(things, all.length)}`);
  const drops = all.flatMap((r) => r.drops), met = drops.filter((d) => d.opened || d.by), lost = met.filter((d) => !d.opened);
  console.log(`    dropships ${(drops.length / all.length).toFixed(1)}: opened ${pc(met.filter((d) => d.opened).length / met.length)}, the rest shot down ${pc(mean(lost.map((d) => d.at)))} of the way: ${most(lost.map((d) => d.by), all.length)}`);
  console.log(`    fliers ${mean(all.map((r) => r.fliers.came)).toFixed(0)}: yours ${mean(all.map((r) => r.fliers.yours)).toFixed(1)}, base ${mean(all.map((r) => r.fliers.base)).toFixed(1)}  lost a minute ${Math.round(mean(all.map((r) => r.taken)))}${all.some((r) => r.died) ? `  shot down by: ${most(all.filter((r) => r.died).map((r) => r.killer), all.length)}` : ''}`);
  const up = (k) => all.reduce((n, r) => n + r.up[k], 0), kinds = [...new Set(all.flatMap((r) => r.up.kinds))].sort();
  console.log(`    raiders up ${(up('all') / up('of')).toFixed(1)}: none ${pc(up('none') / up('of'))} of the time, a heavy one ${pc(up('heavy') / up('of'))}, ${pc(up('onYou') / Math.max(1, up('all')))} on you; base ships by you ${(up('near') / up('of')).toFixed(1)}; score ${Math.round(mean(all.map((r) => r.score)))}; ${kinds.join(' ')}`);
  if (up('few') + up('manyPast') > 0) console.log(`    few of the base's ships up ${pc(up('few') / up('of'))} of the time: more raiders bound to you than may go for you ${pc(up('fewPast') / Math.max(1, up('few')))} of that, ${pc(up('manyPast') / Math.max(1, up('of') - up('few')))} of the rest`);
  const cruisers = all.map((r) => r.cruiser).filter(Boolean);
  if (cruisers.length) console.log(`    cruiser: here in ${cruisers.length}, shots landed or on their way ${mean(cruisers.map((c) => c.shots)).toFixed(1)}, spoiled ${mean(cruisers.map((c) => c.spoilt)).toFixed(1)}, left in ${cruisers.filter((c) => c.left).length}`);
  const mk = (k) => all.reduce((n, r) => n + r.marks[k], 0), came = mk('came');
  if (came) console.log(`    markers ${(came / all.length).toFixed(1)}: shot down by you ${pc(mk('you') / came)}, guns ${pc(mk('guns') / came)}, ships ${pc(mk('ships') / came)}; shots landed ${pc(mk('landed') / came)}, taken by a dome ${pc(mk('domes') / came)}`);
  if (row.plus.includes('garage')) { const of = (k, rs = all) => mean(rs.map((r) => r.garage[k])).toFixed(2); console.log(`    Garage: ${of('lost')} of ${of('of')} lost (won: ${of('lost', won)}; with the tower's fall ${of('wrecks')}; skipped ${skippedAt(base, row.sector, row.size, 400, { kind: 'ground' }).wrecks.toFixed(2)}), ${of('quick')} quick repairs and ${of('timed')} timed ones a fight`); }
  if (row.plus.includes('post')) { const gone = all.filter((r) => r.post.raid); console.log(`    outposts: gone for in ${gone.length}, broken in ${gone.filter((r) => r.post.hit).length}; full shields taken ${mean(all.map((r) => r.post.shields)).toFixed(1)} a fight`); }
  if (opts.each) for (const r of all) console.log(`      seed ${r.seed}: ${r.won ? 'won' : r.died ? `shot down by ${r.killer}` : r.fell ? 'fell' : 'undecided'} ${Math.round(r.seconds)} s, yours ${pc(r.yours)}, base ${pc(r.base)}, tower ${pc(r.tower)}, broken ${r.broken.join(' ')}`);
}

const one = async (at, spec) => {
  const slot = await fightSlot();
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, [join(at, 'tests/tools/basefight.mjs'), '--one', JSON.stringify(spec)], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, ...slot.env, BASEFIGHT_ONE: '1' } });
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

if (process.env.BASEFIGHT_ONE && !opts.one) throw new Error('a fight\'s own process starts no others');
if (opts.one) await holdSlot();
if (opts.one) {
  const spec = JSON.parse(opts.one), { plus: _plus, all: _all, unheld: bare, ...fight } = spec;
  if (bare) unheld();
  console.log(JSON.stringify(flyBaseFight({ ...fight, base: baseOf(spec), level: spec.level ?? undefined })));
} else {
  const list = (name, or) => (opts[name] ?? or).split(',').filter(Boolean), [from, to] = (opts.seeds ?? '1-16').split('-').map(Number);
  const hulls = opts.ships === 'all' ? Object.keys(SHIPS) : list('ships', 'wayfarer'), level = opts.level ? Number(opts.level) : null;
  if (list('all', '').some((id) => id !== 'none' && !DEFENCES[id])) throw new Error(`no gun ${opts.all}`);
  if (hulls.some((id) => !SHIPS[id])) throw new Error(`no ship ${hulls.find((id) => !SHIPS[id])}`);
  if (to < from) throw new Error(`--seeds ${opts.seeds}`);
  const rows = list('hands', 'idle,away,weak,average,good').flatMap((hands) => list('bases', 'usual,full').flatMap((base) => list('sectors', '5,8,12').map(Number).flatMap((sector) => list('sizes', 'assault').flatMap((size) =>
    list('plus', 'none').flatMap((plus) => list('all', 'none').flatMap((all) => hulls.flatMap((hull) => list('way', 'ground').flatMap((way) => list('guns', GUNS[0]).map((gun) => ({ way, hands, base, sector, size, plus, all, hull, gun, level, wing: Boolean(opts.wing), comes: opts.by ?? null, kind: opts.kind ?? 'ground', stays: Boolean(opts.stays), raided: Boolean(opts.raided), unheld: Boolean(opts.unheld), guards: Boolean(opts.guards), takes: Boolean(opts.takes), destroyers: opts.destroyers !== false }))))))))));
  for (const row of rows) baseOf(row); // one with no room for it fails here, before any is flown
  const at = opts.set ? tuned(JSON.parse(opts.set)) : root, fights = rows.flatMap((row) => Array.from({ length: to - from + 1 }, (_, i) => ({ row, seed: from + i })));
  let next = 0;
  try {
    await Promise.all(Array.from({ length: Math.min(fights.length, Number(opts.jobs ?? 6)) }, async () => {
      while (next < fights.length) {
        const f = fights[next++];
        f.result = await one(at, { ...f.row, seed: f.seed });
        const mine = fights.filter((o) => o.row === f.row);
        if (mine.every((o) => o.result)) report(f.row, mine.map((o) => o.result));
      }
    }));
  } finally {
    if (at !== root) rmSync(at, { recursive: true });
  }
}
