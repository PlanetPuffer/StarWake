// Fleet battles with destroyers in them against the same seeds without: who wins, how long it takes, how long a destroyer lives,
// how much of the harm is theirs (a Compact one's drones' counted to it), what of it reaches the enemy capital's parts, the harm you take a minute
// and from whom, by role, and how many of the enemy's are out at once (its drones, guns and capital apart).
//   node tests/tools/destroyerwar.mjs [--sector 8] [--side compact] [--hands average] [--seeds 12] [--from 1]
// One process, some 11 s a seed here; 48 seeds and more on GitHub: npm run remote -- destroyerwar --branch <b> -- --sector 8 --side compact --seeds 48 -- ...
// Harm is told apart by who did it, which no event says: world.js is read with a line more in it here (`HOOK`), never in the game.
import { register } from 'node:module';
import { holdSlot } from '../../scripts/test-slots.mjs';

const HOOK = `export async function load(url, context, next) {
  const read = await next(url, context);
  if (!url.endsWith('/src/sim/world.js')) return read;
  const text = String(read.source), head = '  function hurt(ship, amount, hitPos, fromDir, by, kind = null, source = -1,';
  if (!text.includes(head)) throw new Error('destroyerwar.mjs: world.js no longer has the hurt it reads');
  return { ...read, source: text.replace(head, () => '  function hurt(...a) { const was = layersOf(a[0]); hurtIt(...a); const fell = was - layersOf(a[0]); if (fell > 0) globalThis.harmed?.(a[0], fell, a[6], player); }\\n' + head.replace('hurt(', 'hurtIt(')) };
}`;
const NEAR = 1000; // off the enemy capital's middle
const opts = { sector: 8, side: 'compact', hands: 'average', seeds: 12, from: 1 }, args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 2) opts[args[i].slice(2)] = args[i + 1];
await holdSlot();
register(`data:text/javascript,${encodeURIComponent(HOOK)}`);
const { flyBattle } = await import('../battlepilots.js');

/** One battle: how it ended, its harm by whom and to what, and each destroyer's life. */
function battle(seed, destroyers) {
  const all = new Map(), roles = new Map(), from = {}, r = { you: 0, youBy: 0, ships: 0, shipsBy: 0, parts: 0, partsBy: 0 };
  let steps = 0, out = 0, most = 0, near = 0;
  globalThis.harmed = (ship, fell, source, player) => {
    const to = ship === player ? 'you' : ship.mount?.host.battle ? 'parts' : ship.task ? 'ships' : null;
    if (!to) return;
    r[to] += fell;
    const role = roles.get(source) ?? 'no ship';
    if (role.startsWith('destroyer') || role === 'deckdrone') r[`${to}By`] += fell;
    if (to === 'you') from[role] = (from[role] ?? 0) + fell;
  };
  const { margin, length, over } = flyBattle({ hands: opts.hands, side: opts.side, number: Number(opts.sector), seed, destroyers, each(sim, t) {
    const cap = sim.capitals.find((c) => c.side !== opts.side);
    if (cap && cap.flight.position.distanceTo(sim.player.flight.position) < NEAR) near++;
    let now = 0;
    for (const e of sim.enemies) {
      if (!roles.has(e.id)) roles.set(e.id, e.role);
      if (e.alive && !e.friendly && e.task && !e.mount) now++;
    }
    steps++; out += now; most = Math.max(most, now);
    for (const e of sim.enemies) if ((e.role === 'destroyerhegemony' || e.role === 'destroyercompact') && !all.has(e.id)) all.set(e.id, { e, yours: e.side === opts.side, came: t, fell: null });
    for (const d of all.values()) if (!d.e.alive) d.fell ??= t;
  } });
  return { ...r, from, out: out / steps, most, near: near / steps, margin, length, over, all: [...all.values()] };
}

const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0), middle = (xs) => xs.toSorted((a, b) => a - b)[xs.length >> 1] ?? 0;
const share = (rs, what) => `${((100 * mean(rs.map((r) => r[`${what}By`]))) / mean(rs.map((r) => r[what]))).toFixed(1)}%`;
const seeds = Array.from({ length: Number(opts.seeds) }, (_, i) => Number(opts.from) + i), flown = { on: [], off: [] };
for (const seed of seeds) for (const on of [true, false]) flown[on ? 'on' : 'off'].push(battle(seed, on || undefined));
console.log(`sector ${opts.sector}, you fly for the ${opts.side}, ${opts.hands}, ${seeds.length} seeds from ${opts.from}`);
for (const [name, rs] of Object.entries(flown)) console.log(`  ${name.padEnd(3)} won ${rs.filter((r) => r.margin > 0).length} of ${rs.length}, margin ${mean(rs.map((r) => r.margin)).toFixed(3)}, ${(mean(rs.map((r) => r.length)) / 60).toFixed(2)} min (shortest ${(Math.min(...rs.map((r) => r.length)) / 60).toFixed(1)}), unfinished ${rs.filter((r) => !r.over).length}; your harm a minute ${mean(rs.map((r) => (60 * r.you) / r.length)).toFixed(0)}`);
const { on, off } = flown, minutes = (rs) => rs.reduce((n, r) => n + r.length, 0) / 60, each = (rs, role) => rs.reduce((n, r) => n + (r.from[role] ?? 0), 0) / minutes(rs);
const by = [...new Set([...on, ...off].flatMap((r) => Object.keys(r.from)))].sort((a, b) => each(on, b) - each(on, a));
console.log(`  harm to you a minute, with and without: ${by.map((role) => `${role} ${each(on, role).toFixed(0)} ${each(off, role).toFixed(0)}`).join(', ')}`);
for (const [name, rs] of Object.entries(flown)) console.log(`  ${name.padEnd(3)} the enemy's out at once: ${mean(rs.map((r) => r.out)).toFixed(1)}, at most ${mean(rs.map((r) => r.most)).toFixed(1)}; you are within ${NEAR} of its capital ${(100 * mean(rs.map((r) => r.near))).toFixed(0)}% of the time`);
const turned = (won) => on.filter((r, i) => r.margin > 0 === won && off[i].margin > 0 !== won).length;
console.log(`  the same seed won only with them ${turned(true)}, only without ${turned(false)}`);
console.log(`  theirs of all harm: to you ${share(on, 'you')}, to fleet ships ${share(on, 'ships')}, to the capitals' parts ${share(on, 'parts')} (${mean(on.map((r) => r.partsBy)).toFixed(0)} a battle)`);
for (const yours of [true, false]) {
  const ds = on.flatMap((r) => r.all.filter((d) => d.yours === yours).map((d, i) => ({ ...d, i, end: r.length })));
  for (const i of [0, 1, 2]) {
    const nth = ds.filter((d) => d.i === i), lives = nth.map((d) => (d.fell ?? d.end) - d.came);
    if (nth.length) console.log(`  ${yours ? 'your side' : 'the rival'}'s ${['first', 'second', 'third'][i].padEnd(6)}: in ${nth.length} battles, came at ${mean(nth.map((d) => d.came)).toFixed(0)} s, lived ${mean(lives).toFixed(0)} s (middle ${middle(lives).toFixed(0)}), outlived the battle in ${nth.filter((d) => d.fell === null).length}`);
  }
}
