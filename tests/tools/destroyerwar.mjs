// Fleet battles with destroyers in them against the same seeds without: who wins, how long it takes, how long a destroyer lives,
// how much of the harm is theirs (a Compact one's drones' counted to it), what of it reaches the enemy capital's parts, the harm you take a minute
// and from whom, by role (a `rival` is a named pilot of theirs, a `pdturret` a gun of their capital's, the `capital` its broadsides), how many of the enemy's are out at once (its drones, guns and capital apart), how full the field is, and how
// it goes for you while one of the rival's destroyers lives and while none does. `--only ours` or `--only theirs`: one side's alone.
// `--weights 4,11`: what leaves your reserve and theirs for each later one, in place of the game's (battle.js DESTROYER_WEIGHT).
//   node tests/tools/destroyerwar.mjs [--sector 8] [--side compact] [--hands average] [--seeds 12] [--from 1] [--only ours]
// One process, some 11 s a seed here; 48 seeds and more on GitHub: npm run remote -- destroyerwar --branch <b> -- --sector 8 --side compact --seeds 48 -- ...
// Harm is told apart by who did it, which no event says: world.js is read with a line more in it here (`HOOK`), never in the game.
import { register } from 'node:module';
import { holdSlot } from '../../scripts/test-slots.mjs';

const HOOK = `export async function load(url, context, next) {
  const read = await next(url, context);
  if (!url.endsWith('/src/sim/world.js')) return read;
  const text = String(read.source), head = '  function hurt(ship, amount, hitPos, fromDir, by, kind = null, source = -1,';
  if (!text.includes(head)) throw new Error('destroyerwar.mjs: world.js no longer has the hurt it reads');
  const counts = '(sector.battle.destroyers !== false ? destroyersOf(';
  if (!text.includes(counts)) throw new Error('destroyerwar.mjs: world.js no longer has the count it reads');
  const takes = '= DESTROYER_WEIGHT[';
  if (!text.includes(takes)) throw new Error('destroyerwar.mjs: world.js no longer has the weight it reads');
  const field = '  function freeEnemies() {';
  if (!text.includes(field)) throw new Error('destroyerwar.mjs: world.js no longer has the field it reads');
  return { ...read, source: text.replace(takes, '= (globalThis.takeWeights ?? DESTROYER_WEIGHT)[').replace(field, () => '  globalThis.inField = freeEnemies;\\n' + field).replace(counts, () => '(sector.battle.destroyers !== false && (!globalThis.onlySide || fleet === battle[globalThis.onlySide]) ? destroyersOf(').replace(head, () => '  function hurt(...a) { const was = layersOf(a[0]); hurtIt(...a); const fell = was - layersOf(a[0]); if (fell > 0) globalThis.harmed?.(a[0], fell, a[6], player); }\\n' + head.replace('hurt(', 'hurtIt(')) };
}`;
const NEAR = 1000; // off the enemy capital's middle
const opts = { sector: 8, side: 'compact', hands: 'average', seeds: 12, from: 1, only: '', weights: '' }, args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) opts[args[i].slice(2)] = args[i + 1];
globalThis.onlySide = opts.only;
globalThis.takeWeights = opts.weights ? Object.fromEntries(opts.weights.split(',').map((n, i) => [['ours', 'theirs'][i], Number(n)])) : null;
await holdSlot();
register(`data:text/javascript,${encodeURIComponent(HOOK)}`);
const { flyBattle } = await import('../battlepilots.js');

/** One battle: how it ended, its harm by whom and to what, and each destroyer's life. */
function battle(seed, destroyers) {
  const all = new Map(), roles = new Map(), from = {}, r = { you: 0, youBy: 0, ships: 0, shipsBy: 0, parts: 0, partsBy: 0 };
  const facing = { steps: 0, near: 0, harm: 0, guns: 0, pilots: 0 }, clear = { ...facing }; // while one of the rival's destroyers lives, and while none does
  let steps = 0, out = 0, most = 0, near = 0, full = 0, now = clear;
  globalThis.harmed = (ship, fell, source, player) => {
    const to = ship === player ? 'you' : ship.mount?.host.battle ? 'parts' : ship.task ? 'ships' : null;
    if (!to) return;
    r[to] += fell;
    const role = roles.get(source) ?? 'no ship';
    if (role.startsWith('destroyer') || role === 'deckdrone') r[`${to}By`] += fell;
    if (to !== 'you') return;
    from[role] = (from[role] ?? 0) + fell;
    now.harm += fell;
    if (role === 'pdturret' || role === 'capital') now.guns += fell;
    if (role === 'rival') now.pilots += fell;
  };
  const { margin, length, over } = flyBattle({ hands: opts.hands, side: opts.side, number: Number(opts.sector), seed, destroyers, each(sim, t) {
    const cap = sim.capitals.find((c) => c.side !== opts.side);
    if (cap && cap.flight.position.distanceTo(sim.player.flight.position) < NEAR) { near++; now.near++; }
    now.steps++;
    for (const c of sim.capitals) roles.set(c.id, 'capital');
    let count = 0;
    for (const e of sim.enemies) {
      if (!roles.has(e.id)) roles.set(e.id, e.role);
      if (e.alive && !e.friendly && e.task && !e.mount) count++;
    }
    steps++; out += count; most = Math.max(most, count); full = Math.max(full, globalThis.inField() / sim.fieldMax);
    for (const e of sim.enemies) if ((e.role === 'destroyerhegemony' || e.role === 'destroyercompact') && !all.has(e.id)) all.set(e.id, { e, yours: e.side === opts.side, came: t, fell: null, off: 0, steps: 0 });
    for (const d of all.values()) {
      if (!d.e.alive) d.fell ??= t;
      else { d.steps++; d.off += d.e.flight.position.distanceTo(sim.capitals.find((c) => c.side === d.e.side)?.flight.position ?? d.e.flight.position); }
    }
    now = [...all.values()].some((d) => !d.yours && d.e.alive) ? facing : clear;
  } });
  return { ...r, from, out: out / steps, most, near: near / steps, full, facing, clear, margin, length, over, all: [...all.values()] };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0), middle = (xs) => xs.toSorted((a, b) => a - b)[xs.length >> 1] ?? 0;
const share = (rs, what) => `${((100 * mean(rs.map((r) => r[`${what}By`]))) / mean(rs.map((r) => r[what]))).toFixed(1)}%`;
const seeds = Array.from({ length: Number(opts.seeds) }, (_, i) => Number(opts.from) + i), flown = { on: [], off: [] };
for (const seed of seeds) for (const on of [true, false]) flown[on ? 'on' : 'off'].push(battle(seed, on || undefined));
console.log(`sector ${opts.sector}, you fly for the ${opts.side}, ${opts.hands}, ${seeds.length} seeds from ${opts.from}${opts.only && `, destroyers for ${opts.only} only`}`);
for (const [name, rs] of Object.entries(flown)) console.log(`  ${name.padEnd(3)} won ${rs.filter((r) => r.margin > 0).length} of ${rs.length}, margin ${mean(rs.map((r) => r.margin)).toFixed(3)}, ${(mean(rs.map((r) => r.length)) / 60).toFixed(2)} min (shortest ${(Math.min(...rs.map((r) => r.length)) / 60).toFixed(1)}), unfinished ${rs.filter((r) => !r.over).length}; your harm a minute ${mean(rs.map((r) => (60 * r.you) / r.length)).toFixed(0)}`);
const { on, off } = flown, minutes = (rs) => rs.reduce((n, r) => n + r.length, 0) / 60, each = (rs, role) => rs.reduce((n, r) => n + (r.from[role] ?? 0), 0) / minutes(rs);
const by = [...new Set([...on, ...off].flatMap((r) => Object.keys(r.from)))].sort((a, b) => each(on, b) - each(on, a));
console.log(`  harm to you a minute, with and without: ${by.map((role) => `${role} ${each(on, role).toFixed(0)} ${each(off, role).toFixed(0)}`).join(', ')}`);
for (const [name, rs] of Object.entries(flown)) console.log(`  ${name.padEnd(3)} the enemy's out at once: ${mean(rs.map((r) => r.out)).toFixed(1)}, at most ${mean(rs.map((r) => r.most)).toFixed(1)}; you are within ${NEAR} of its capital ${(100 * mean(rs.map((r) => r.near))).toFixed(0)}% of the time`);
console.log(`  the field at its fullest: ${(100 * Math.max(...on.map((r) => r.full))).toFixed(0)}% of its most with them, ${(100 * Math.max(...off.map((r) => r.full))).toFixed(0)}% without`);
for (const [when, name] of [['facing', 'while one of the rival\'s lives'], ['clear', 'while none does']]) {
  const all = (key) => on.reduce((n, r) => n + r[when][key], 0), long = all('steps') / 3600; // a battle is flown at 60 steps a second
  if (long) console.log(`  with them, ${name}: ${(long / on.length).toFixed(1)} min a battle, harm to you a minute ${(all('harm') / long).toFixed(0)}, its capital's guns' ${(all('guns') / long).toFixed(0)}, its named pilots' ${(all('pilots') / long).toFixed(0)}, near it ${((100 * all('near')) / all('steps')).toFixed(0)}%`);
}
const turned = (won) => on.filter((r, i) => r.margin > 0 === won && off[i].margin > 0 !== won).length;
console.log(`  the same seed won only with them ${turned(true)}, only without ${turned(false)}`);
console.log(`  theirs of all harm: to you ${share(on, 'you')}, to fleet ships ${share(on, 'ships')}, to the capitals' parts ${share(on, 'parts')} (${mean(on.map((r) => r.partsBy)).toFixed(0)} a battle)`);
for (const yours of [true, false]) {
  const ds = on.flatMap((r) => r.all.filter((d) => d.yours === yours).map((d, i) => ({ ...d, i, end: r.length })));
  for (const i of [0, 1, 2]) {
    const nth = ds.filter((d) => d.i === i), lives = nth.map((d) => (d.fell ?? d.end) - d.came);
    if (nth.length) console.log(`  ${yours ? 'your side' : 'the rival'}'s ${['first', 'second', 'third'][i].padEnd(6)}: in ${nth.length} battles, came at ${mean(nth.map((d) => d.came)).toFixed(0)} s, lived ${mean(lives).toFixed(0)} s (middle ${middle(lives).toFixed(0)}), ${mean(nth.filter((d) => d.steps).map((d) => d.off / d.steps)).toFixed(0)} off its capital, outlived the battle in ${nth.filter((d) => d.fell === null).length}`);
  }
}
// Each seed's: margin, minutes and your harm a minute, with and without, to pool sets by.
console.log(`  seeds ${JSON.stringify(seeds.map((seed, i) => [seed, ...[on[i], off[i]].flatMap((r) => [r.margin, r.length / 60, (60 * r.you) / r.length].map((x) => Number(x.toFixed(3))))]))}`);
