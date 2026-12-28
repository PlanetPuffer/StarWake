// What the Starwake's own ability (sim/starfall.js) is worth, flown by scripted hands in ordinary sectors, seed by seed
// beside the same ship without it: how much of a falling shell lands beside the gun's own fire (what the difficulty
// model's FALL_LANDS stands for: tests/curvekit.js), what the enemies lose a second, and the seconds to clear.
//
//   node tests/tools/starfall.mjs [--guns pulse,scatter,...] [--hands good|average|weak] [--sectors 4,8,12] [--seeds 6] [--level 1] [--set '{"cooldown":35}']
//
// The hands press it as soon as it is ready with a target inside the gun's reach, and let go in its last second once
// one is before them. `worth`: what a shell takes off the enemies beside three seconds of the ship without it. `--set`: the
// ability's own numbers, in memory only; `--level`: its level.
import { ITEMS, PRIMARY_IDS } from '../../src/sim/arsenal.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { DUEL_HANDS } from '../duelkit.js';
import { shooter } from '../handskit.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const flag = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args[i + 1]; };
const guns = flag('guns', PRIMARY_IDS.join(',')).split(','), hands = flag('hands', 'average'), seeds = Number(flag('seeds', 6)), level = Number(flag('level', 1));
const sectors = flag('sectors', '4,8,12').split(',').map(Number), HAND = DUEL_HANDS[hands];
ITEMS.starfall = { ...ITEMS.starfall, base: { ...ITEMS.starfall.base, ...JSON.parse(flag('set', '{}')) } };

const layers = (e) => e.dmg.shield + e.dmg.flesh + e.dmg.hull;

/** A sector `n` flown with `gun`, with the ability or without, for at most ten minutes. */
function fly(gun, n, seed, fitted) {
  const progress = { ...startingProgress(seed), ship: 'starwake', voyage: { heard: 20, done: 5, ship: true } };
  const run = { ...createRun(seed, [], 'starwake', null, {}, 0, [], []), planet: false, twist: null, boss: null, sector: n, mix: SOLO }, item = (id) => ({ id, level: HAND.level });
  const loadout = mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], modules: [], abilities: { none: fitted ? { id: 'starfall', level } : null } });
  const sim = createSim({ ...sectorOptions(run), ship: shipStats(progress, 'starwake'), tuning: { ...TUNING_DEFAULTS }, loadout });
  sim.invincible = true;
  const pilot = shooter(HAND, seed), p = sim.player, out = { fired: 0, landed: 0, starFired: 0, starLanded: 0, shells: 0, starHurt: 0, hurt: 0, fought: 0, time: null };
  const { kill, spawn } = sim.projectiles;
  sim.projectiles.kill = (b, at) => {
    if (b.active && b.owner === 'player' && b.hits.length) struck[b.star ? 'star' : 'own'] = true;
    if (b.active && b.owner === 'player') out[b.star ? 'starLanded' : 'landed'] += b.damage * b.hits.length;
    kill(b, at);
  };
  sim.projectiles.spawn = (o) => {
    if (o.owner === 'player') out[o.star ? 'starFired' : 'fired'] += o.damage;
    return spawn(o);
  };
  const had = new Map(), struck = { star: false, own: false };
  let down = false;
  for (let i = 0; i < 600 / DT; i++) {
    const c = pilot(sim), shot = p.primary.shot;
    const near = p.target && p.target.flight.position.distanceTo(p.flight.position) < shot.speed * shot.life * 0.8;
    const a = p.ability, ripe = a?.active > 0 && a.active < 1 && near && p.leadAngle < 0.15; // let go once it is nearly full with them before you
    down = !down && fitted && ((near && a.active <= 0 && a.cooldown <= 0) || ripe);
    struck.star = struck.own = false;
    sim.step(DT, { ...c, ability: down });
    for (const ev of sim.drainEvents()) if (ev.type === 'starfall') out.shells++;
    let foes = 0;
    const before = out.hurt;
    for (const e of sim.enemies) if (e.alive) { foes++; const now = layers(e); out.hurt += Math.max(0, (had.get(e.id) ?? now) - now); had.set(e.id, now); }
    for (const [id, was] of had) if (!sim.enemies.some((e) => e.alive && e.id === id)) { out.hurt += was; had.delete(id); }
    if (struck.star && !struck.own) out.starHurt += out.hurt - before;
    if (foes) out.fought += DT;
    if (sim.cleared) { out.time = sim.time; break; }
  }
  return out;
}

const median = (r) => { const t = r.map((x) => x.time ?? Infinity).sort((a, b) => a - b), m = t[Math.floor((t.length - 1) / 2)]; return Number.isFinite(m) ? `${m.toFixed(0)} s` : 'unfinished'; };
const sum = (r, k) => r.reduce((n, x) => n + x[k], 0);
for (const gun of guns) {
  const all = { with: [], without: [] };
  for (const n of sectors) for (let seed = 1; seed <= seeds; seed++) {
    all.without.push(fly(gun, n, seed, false));
    all.with.push(fly(gun, n, seed, true));
  }
  const { with: w, without: o } = all, rate = (r) => sum(r, 'hurt') / sum(r, 'fought');
  const lands = sum(w, 'landed') / sum(w, 'fired'), falls = sum(w, 'starLanded') / sum(w, 'starFired');
  console.log(`${gun.padEnd(12)} ${hands}, level ${level}, sectors ${sectors.join(' ')}, ${seeds} seeds: the gun lands ${(100 * lands).toFixed(0)}%, a shell ${(100 * falls).toFixed(0)}% (x${(falls / lands).toFixed(2)}); worth x${(sum(w, 'starHurt') / sum(w, 'shells') / (3 * rate(o))).toFixed(2)}; they lose ${rate(o).toFixed(1)} a second without, ${rate(w).toFixed(1)} with (x${(rate(w) / rate(o)).toFixed(3)}); clear ${median(o)} without, ${median(w)} with`);
}
