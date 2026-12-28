// What the Devilfish's fight is like: how often it falls and in how long, whether you would have died, and what each of its attacks
// took off you, by hands and sector. For a change to its attacks (src/sim/devilfishattacks.js) or its mind (devilfishmind.js).
//
//   node tests/tools/devilfishfight.mjs [--hands average,good] [--sectors 5,10] [--seeds 6] [--from 1] [--wing 0] [--seconds 300] [--gone 'tail,horn left'] [--gun scatter] [--aims horns|hull] [--dodge] [--brief] [--spent] [--ship ironclad] [--flares] [--with horns.damage=70]
//
// Each attack: how many a fight, how many of them hurt you, the hull and shield they took a fight, and in how many of the fights that
// reached its stage it came at all (whoever it was for). `horns gone`: in how many fights, and at what hull. `bump`: its hull or yours
// flown into. `--dodge`: they take the way out of what they see coming (raypilots.js `heeder`), where the bare hands never do; `--brief`: two lines a sector, how often each lands (the horns and the shears also: of those begun with both horns whole). `--with`: with that figure of `RAY`, or of `seekers`, `clings` or `likes` (any number of them, `horns.snaps=[2,2]`). `--spent`: how it
// spends the fight, for what share of it nothing at all comes at you (no sign, no attack, no shot or missile of its on its way), and a minute: the shield and hull you lose, the shield that comes back; `clung`: the share of it its light clings to you;
// `left`: the hull you would have at the end, of a hull's worth, the middle one of its fights (and your full hull and shield). `far`: the share of the fight it was more than 400 off you. `--gun`: your gun, for how a short one fares; `--ship`: your ship; `--flares`: you carry flares, and throw them at its missiles. `--aims`: only
// at its horns while it has one and at its hull from then on, or at its hull all along (else at whatever of it is nearest). `whole`, `one horn`, `none`: what you took a minute
// (hull and shield) while it had both horns, one, and none. `--gone`: those parts of it (by their joints: horn, wing, right, left; tail) are off from the first. A bolt's harm is put to the last attack that fired any.
import { flyBoss } from '../bossquarrykit.js';
import { HANDS, shooter } from '../handskit.js';
import { withFigures } from '../raykit.js';
import { heeder } from '../raypilots.js';
import { RAY } from '../../src/sim/devilfishattacks.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2), option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const seeds = Number(option('--seeds', 6)), from = Number(option('--from', 1)), seconds = Number(option('--seconds', 300)), wing = Number(option('--wing', 0)), gone = option('--gone', '').split(','), aims = option('--aims', null), dodge = args.includes('--dodge'), brief = args.includes('--brief'), spent = args.includes('--spent');
withFigures(args);
const NEEDS_HORNS = new Set(['horns', 'shears']);
const AIMS = { horns: (e) => e.role === 'rayhorn' || (e.role === 'devilfish' && e.ai.lost.hornR && e.ai.lost.hornL), hull: (e) => e.role === 'devilfish' };
const flares = args.includes('--flares');
/** The hands asked for, as flyBoss takes them. */
const flown = (hands) => (aims ? (n) => shooter(HANDS[hands], n, { takes: AIMS[aims] }) : dodge ? heeder(hands) : hands);
/** …who throw their flares at a missile this near. */
const FLARES_AT = 220;
const flaring = (make) => (seed) => {
  const fly = (typeof make === 'string' ? (n) => shooter(HANDS[make], n) : make)(seed);
  return (sim) => {
    let near = false;
    sim.ordnance.forEachActive((o) => { near ||= o.kind === 'missile' && o.owner === 'enemy' && o.target === sim.player && o.pos.distanceTo(sim.player.flight.position) < FLARES_AT; });
    return { ...fly(sim), modules: [near, false] };
  };
};
/** Whether anything of its comes at you now. */
function comesAt({ boss: { ai, id }, player, ordnance, projectiles }) {
  if ((ai.act && ai.act.mode !== 'set' && ai.act.who === player) || ai.over || ai.noose || ai.caught) return true;
  let some = false;
  ordnance.forEachActive((o) => { some ||= o.kind === 'missile' && o.source === id; });
  projectiles.forEachActive((b) => { some ||= b.owner === 'enemy' && b.vel.dot(player.flight.position) > b.vel.dot(b.pos); }); // (not by you yet)
  return some;
}
for (const hands of option('--hands', 'average,good').split(',')) for (const number of option('--sectors', '5,10').split(',').map(Number)) {
  const by = {}, rows = [], met = [], bare = [], horned = [[0, 0], [0, 0], [0, 0]];
  let steps = 0, off = 0;
  const secs = { rest: 0, set: 0, tell: 0, do: 0, idle: 0, clung: 0 }, bled = { hull: 0, shield: 0, back: 0 }, left = [], full = { hull: 0, shield: 0 };
  for (let seed = from; seed < from + seeds; seed++) {
    let act = null, firing = null, shield = Infinity, hurt = new Set(), whole = new Set(), hornless = null, cost = 0;
    const came = new Set(), reached = { stage: 1, came };
    met.push(reached);
    rows.push(flyBoss({ boss: 'devilfish', hull: option('--ship', 'wayfarer'), primary: option('--gun', 'pulse'), number, wing, mates: wing, tier: 'regular', modules: flares ? ['flares'] : [], hands: flares ? flaring(flown(hands)) : flown(hands), seed, roster: seed, seconds, level: hands === 'good' ? 5 : 3, watch(sim, events, lost) {
      for (const p of sim.boss?.role === 'devilfish' ? sim.boss.parts : []) if (gone.includes(p.mount.joint)) p.alive = false;
      if (sim.boss?.alive) [steps, off] = [steps + 1, off + (sim.boss.flight.position.distanceTo(sim.player.flight.position) > 400)];
      if (sim.boss?.role === 'devilfish') {
        const { ai, phase, dmg: { hull, hullMax } } = sim.boss;
        reached.stage = Math.max(reached.stage, phase);
        if (ai.act && ai.act.mode !== 'set') came.add(ai.act.what);
        if (hornless === null && ai.lost.hornR && ai.lost.hornL) bare.push(hornless = hull / hullMax);
      }
      const { dmg } = sim.player, now = sim.boss?.ai.act ?? null, ours = events.filter((e) => e.type === 'ray' && !e.mate);
      if (now && now !== act && now.mode !== 'set' && now.who === sim.player) {
        act = now;
        const row = (by[now.what] ??= { n: 0, landed: 0, took: 0 });
        row.n++;
        if (NEEDS_HORNS.has(now.what) && !sim.boss.ai.lost.hornR && !sim.boss.ai.lost.hornL) { whole.add(now); [row.whole, row.both] = [(row.whole ?? 0) + 1, row.both ?? 0]; }
      }
      for (const e of events) if (e.type === 'missile' && e.owner === 'enemy') (by.missiles ??= { n: 0, landed: 0, took: 0 }).n++;
      for (const e of ours) if (e.what === 'gun' || e.what === 'walls') firing = [sim.boss?.ai.act, sim.boss?.ai.over].find((a) => a?.what === e.of) ?? firing;
      const took = lost.hull + lost.shield;
      if (sim.boss?.role === 'devilfish') {
        const row = horned[sim.boss.ai.lost.hornR + sim.boss.ai.lost.hornL];
        [row[0], row[1]] = [row[0] + took, row[1] + 1 / 3600];
      }
      if (took > 0) {
        const hit = ours.find((e) => e.what === 'hit'), held = ours.some((e) => e.what === 'held'), bolt = Math.abs(took / (4 * sim.difficulty.damage) % 0.25) < 2;
        const missile = events.some((e) => e.type === 'ordnanceHit' && e.targetId === sim.player.id), what = missile && !hit ? 'missiles' : hit?.of ?? (sim.boss?.ai.caught ? 'horns' : events.some((e) => e.type === 'playerHit') && bolt && firing ? firing.what : 'bump');
        const row = (by[what] ??= { n: 0, landed: 0, took: 0 }), one = what === 'missiles' ? {} : hit || held ? act : what === 'horns' ? null : firing;
        row.took += took;
        if (one && !hurt.has(one)) { hurt.add(one); row.landed++; if (whole.has(one)) row.both++; }
      }
      if (sim.boss?.alive) {
        secs[now?.mode ?? 'rest']++;
        if (!comesAt(sim)) secs.idle++;
        if (dmg.clung > 0) secs.clung++;
        [full.hull, full.shield] = [dmg.hullMax, dmg.shieldMax];
        bled.hull += lost.hull;
        bled.shield += lost.shield;
        bled.back += Math.max(0, dmg.shield - shield);
        cost += lost.hull / dmg.hullMax;
      }
      shield = dmg.shield;
    } }));
    left.push(1 - cost);
  }
  const mean = (f) => rows.reduce((n, r) => n + f(r), 0) / rows.length;
  console.log(`${hands}${dodge ? " dodging" : ""}, sector ${number}, wing ${wing}: falls ${rows.filter((r) => r.down !== null).length}/${seeds} (${rows.filter((r) => r.down !== null && r.fell === null).length} before you would have died), ${mean((r) => r.flown).toFixed(0)} s, takes ${mean((r) => (60 * r.taken) / r.flown).toFixed(0)} a minute, ${(Object.keys(RAY).reduce((n, what) => n + (by[what]?.n ?? 0), 0) / rows.reduce((n, r) => n + r.flown / 60, 0)).toFixed(1)} attacks a minute, far ${((100 * off) / steps).toFixed(0)}%, you would die in ${rows.filter((r) => r.fell !== null).length}${rows.some((r) => r.fell !== null) ? ` (after ${rows.filter((r) => r.fell !== null).map((r) => r.fell.toFixed(0)).join(', ')} s)` : ''}, mates lost ${mean((r) => r.lost).toFixed(1)}`);
  if (spent) {
    const minutes = rows.reduce((n, r) => n + r.flown / 60, 0);
    console.log(`  ${Object.entries(secs).map(([k, n]) => `${k} ${((100 * n) / steps).toFixed(0)}%`).join(', ')}; a minute: ${Object.entries(bled).map(([k, n]) => `${k} ${(n / minutes).toFixed(0)}`).join(', ')}; left ${left.sort((a, b) => a - b)[left.length >> 1].toFixed(2)} (of hull ${full.hull.toFixed(0)}, shield ${full.shield.toFixed(0)})`);
  }
  if (brief) {
    console.log(`  ${[...Object.keys(RAY), 'missiles', 'bump'].filter((what) => by[what]).map((what) => `${what} ${by[what].n ? ((100 * by[what].landed) / by[what].n).toFixed(0) : '-'}%${by[what].whole ? ` [${((100 * by[what].both) / by[what].whole).toFixed(0)}% of ${by[what].whole} with both horns]` : ''} (${(by[what].n / seeds).toFixed(1)}, ${(by[what].took / seeds).toFixed(0)})`).join('  ')}`);
    continue;
  }
  const inHow = (what) => { const of = met.filter((m) => m.stage >= RAY[what].stage); return `${of.filter((m) => m.came.has(what)).length} of ${of.length}`; };
  console.log(`  horns gone in ${bare.length}${bare.length ? `, half of them by ${(100 * bare.sort((a, b) => a - b)[bare.length >> 1]).toFixed(0)}%` : ''}; you took a minute ${horned.map(([took, minutes], k) => `${['whole', 'one horn', 'none'][k]} ${minutes ? (took / minutes).toFixed(0) : '-'}`).join(', ')}`);
  console.log([...Object.keys(RAY), 'missiles', 'bump'].map((what) => [what, by[what] ?? { n: 0, landed: 0, took: 0 }]).sort((a, b) => b[1].took - a[1].took).map(([what, r]) => `  ${what} ${(r.n / seeds).toFixed(1)}, ${(r.landed / seeds).toFixed(1)} landed, ${(r.took / seeds).toFixed(0)}${RAY[what] ? `, came in ${inHow(what)}` : ''}`).join('\n'));
}
