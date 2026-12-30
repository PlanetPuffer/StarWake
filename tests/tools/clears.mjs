// How sectors go for a scripted pilot with its own hull (tests/handskit.js): won, died, still going at 20 minutes, the
// median clear time of the won, and how much of the time nothing is in reach or three or fewer are left alive; boss-less
// sectors, an incursion beside a rival's space and open space. --tail: what the last three alive are, how far off and
// doing what, and what still lives at a time-out. "Nothing in reach" counts only foes that can be hit, and "three or
// fewer left" the start of a wave too. --wing forces a wing in as a squadron sector brings one: an incursion and open
// space never fly one in the game, so theirs is a what-if, with a squadron's field room; the hand never shoots a mate
// the Bloom has taken. --bare: the calibrated hand, which runs nothing down. For a change to what makes a sector drag.
//   node tests/tools/clears.mjs [--kinds incursion,rival1,open] [--sides compact,hegemony] [--sectors 6,8,12]
//     [--sky rogue]  (one of gen/scene.js's environments, or the rogues' space; by default the seed's own)
//     [--hands good,average] [--wing 0] [--seeds 10] [--tail] [--bare]
import { DT } from '../simkit.js';
import { HANDS, matesAt, shooter, squadronSim } from '../handskit.js';
import { targetable } from '../../src/sim/ai.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const SEEDS = +opt('seeds', 10), WING = +opt('wing', 0), TAIL = args.includes('--tail'), BARE = args.includes('--bare');
const CAP = 1200; // sim seconds a sector is given
const FAR = 600;  // the hands' reach

/** One sector flown: how it ended, how long it took, and the samples (one a second) of what was left. */
function fly(kind, side, number, hands, seed, tail) {
  const level = HANDS[hands].level, rival = side === 'compact' ? 'hegemony' : 'compact';
  const territory = kind === 'incursion' ? { kind: 'rival', sides: ['bloom'] } : fillTerritory(kind, side, rival);
  const mates = WING ? matesAt(side, 'regular', WING, seed) : [];
  const run = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], mates), sector: number, boss: null, planet: false, twist: null, capital: null, battle: null, territory,
    mix: WING ? { kind: 'squadron', role: 'attack', wing: WING } : { kind: 'solo' },
  };
  const item = (id) => ({ id, level });
  const sim = createSim({
    ...sectorOptions(run), environment: opt('sky', null), ship: squadronSim({ side, number, wing: 0, level, seed }).ship, tuning: { ...TUNING_DEFAULTS },
    loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }),
  });
  const pilot = shooter(HANDS[hands], seed, { hunts: !BARE }), p = sim.player, born = new Map();
  for (let i = 0; i < CAP / DT && !sim.cleared && p.alive; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
    if (i % 60) continue;
    const foes = sim.enemies.filter((e) => e.alive && !e.friendly), alive = foes.filter((e) => !e.mount);
    const off = (e) => e.flight.position.distanceTo(p.flight.position);
    for (const e of foes) if (!born.has(e)) born.set(e, sim.time);
    tail.samples++;
    const hit = alive.filter(targetable);
    if (hit.length && Math.min(...hit.map(off)) > FAR) tail.far++;
    if (!alive.length || alive.length > 3) continue;
    tail.few++;
    for (const e of alive) {
      const r = (tail.roles[e.role] ??= { s: 0, off: 0, far: 0, doing: {} });
      const doing = `${e.ai?.mode ?? (e.latch ? 'latched' : '-')}${targetable(e) ? '' : '/hidden'}`;
      r.s++; r.off += off(e); r.far += off(e) > FAR ? 1 : 0; r.doing[doing] = (r.doing[doing] ?? 0) + 1;
    }
  }
  const won = sim.cleared && p.alive, out = !won && p.alive;
  if (out) {
    tail.left.push(`seed ${seed}, wave ${sim.waveIndex + 1}/${sim.waveTotal}: ` + sim.enemies.filter((e) => e.alive && !e.friendly)
      .map((e) => `${e.role}@${Math.round(e.flight.position.distanceTo(p.flight.position))}:${e.ai?.mode ?? '-'} (${Math.round(sim.time - (born.get(e) ?? sim.time))} s)`).join(', '));
  }
  return { won, out, time: sim.time };
}

for (const side of list('sides', 'compact,hegemony')) for (const number of list('sectors', '6,8,12').map(Number)) for (const hands of list('hands', 'good')) {
  for (const kind of list('kinds', 'incursion,rival1,open')) {
    const tail = { samples: 0, far: 0, few: 0, roles: {}, left: [] };
    const runs = Array.from({ length: SEEDS }, (_, i) => fly(kind, side, number, hands, i + 1, tail));
    const times = runs.filter((r) => r.won).map((r) => r.time).sort((a, b) => a - b);
    const count = (f) => runs.filter(f).length, pct = (n) => (100 * n / tail.samples).toFixed(0);
    console.log(`${side} s${number} ${hands} wing ${WING} ${kind}: won ${times.length} died ${count((r) => !r.won && !r.out)} going ${count((r) => r.out)} of ${SEEDS}, `
      + `clear median ${times.length ? times[times.length >> 1].toFixed(0) : '-'} s, nothing in reach ${pct(tail.far)}%, three or fewer left ${pct(tail.few)}%`);
    if (!TAIL) continue;
    for (const [role, r] of Object.entries(tail.roles).sort((a, b) => b[1].s - a[1].s).slice(0, 6)) {
      console.log(`   last three: ${role} ${r.s} s, ${(r.off / r.s).toFixed(0)} off, ${(100 * r.far / r.s).toFixed(0)}% past ${FAR}, ${Object.entries(r.doing).map(([m, n]) => `${m} ${n}`).join(', ')}`);
    }
    for (const l of tail.left.slice(0, 4)) console.log(`   ${l}`);
  }
}
