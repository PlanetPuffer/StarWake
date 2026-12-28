// What a missile is worth in a fight, flown in the sim: the same scripted pilot with one secondary fitted at a time,
// against ordinary waves, squadron sectors, bosses and fleet battles (a raid: tests/tools/raid.mjs --missile). For
// tuning a secondary; the difficulty curve (tests/curve.test.js) stays the authority on the bands.
//
// Waves and squadron run 180 s: the kills that are yours in them, and the seconds of any that cleared. The breach gain is
// the hull, shield and flesh taken off enemies over what would have been with no breach (curvekit.js BREACH_GAIN).
//
//   node tests/tools/missiles.mjs <waves|squadron|boss|fleet> [--missiles seeker,swarm,penetrator] [--levels 1,5]
//        [--sectors 4,8,12] [--bosses carrier,dreadnought] [--seeds n]
//
// Each line is the mean over the seeds: your kills (waves, squadron) or the seconds to the kill (boss) or the
// battle's length, the damage your hull and shield took (never dying: refilled), the missiles you fired and the ships
// breached a missile fired and a missile that hit (waves and squadron), and in a battle the margin. The pilot is a guess at hands: compare lines.
import { Vector3 } from 'three';
import { PILOTS, squadronSim } from '../handskit.js';
import { loadFights } from '../bosstimekit.js';
import { flyBattle } from '../battlepilots.js';
import { ITEMS } from '../../src/sim/arsenal.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const [part, ...args] = process.argv.slice(2);
const option = (name, or) => (args.includes(name) ? args[args.indexOf(name) + 1] : or);
const missiles = option('--missiles', 'seeker,swarm,penetrator').split(',');
const levels = option('--levels', '1,5').split(',').map(Number);
const sectors = option('--sectors', '4,8,12').split(',').map(Number);
const bosses = option('--bosses', 'carrier,dreadnought').split(',');
const seeds = Array.from({ length: Number(option('--seeds', 3)) }, (_, i) => i + 1);
const PAINT_MOST = 1.8, LIMIT = 180;
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);
const fix = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '-');

function waves(id, level, number, wing, seed) {
  const sim = squadronSim({ side: 'compact', number, wing, level, seed, secondary: id });
  const fly = PILOTS.good(seed), p = sim.player, d = p.dmg;
  let taken = 0, fired = 0, breached = 0, held = 0, kills = 0, hits = 0, marked = 0, off = 0, bare = 0;
  const hp = (e) => e.dmg.hull + e.dmg.shield + (e.dmg.flesh ?? 0);
  const breachedNow = new Set(); // the ships breached as the step began, or in it
  for (let i = 0; i < Math.round(LIMIT / DT) && !sim.cleared; i++) {
    const c = fly(sim), s = p.secondaries[p.selected];
    if (s && s.charges === 0) c.secondary = false; // pressed with none, a trigger starts nothing until let go
    if (s?.use === 'paint') { // let go once it has its targets, or after a while
      held = c.secondary ? held + DT : 0;
      if (s.painted.length >= s.stats.targets || held > PAINT_MOST) { c.secondary = false; held = 0; }
    }
    for (const e of sim.enemies) if (e.alive && e.breach.left > 0) breachedNow.add(e.id);
    const before = d.hull + d.shield;
    const stood = sim.enemies.filter((e) => e.alive).map((e) => [e, hp(e), e.breach.left > 0 ? e.breach.factor : 1]);
    sim.step(DT, c);
    for (const [e, was, factor] of stood) { // what came off it, and what would have with no breach
      const lost = Math.max(0, was - Math.max(0, hp(e)));
      off += lost;
      bare += lost / factor;
    }
    taken += Math.max(0, before - d.hull - d.shield);
    d.hull = d.hullMax;
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'ordnanceHit' && ev.targetId !== null && ev.targetId !== p.id) hits++;
      if (ev.type === 'missile' && ev.owner === 'player') fired++;
      else if (ev.type === 'breach') breached++;
      else if (ev.type === 'explode' && breachedNow.delete(ev.id)) marked++;
      else if (ev.type === 'kill' && ev.by !== 'wing') kills++;
    }
  }
  return { time: sim.cleared ? sim.time : NaN, taken, fired, breached, kills, hits, marked, off, bare };
}

const { fight } = await loadFights((path) => import(`../../src/${path}`));
function boss(id, level, role, sector, seed) {
  const item = (x) => ({ id: x, level });
  const spec = { level, side: null, loadout: { primary: item('pulse'), secondarySlots: 1, secondaries: [item(id)], shield: item('standard'), moduleSlots: 1, modules: [item('overdrive')] } };
  return fight(role, spec, { sector, seed });
}

for (const id of missiles) {
  if (ITEMS[id]?.kind !== 'secondary') throw new Error(`not a secondary: ${id}`);
  for (const level of levels) {
    if (part === 'waves' || part === 'squadron') {
      const total = { off: 0, bare: 0 };
      for (const number of sectors) {
        const flown = seeds.map((seed) => waves(id, level, number, part === 'waves' ? 0 : 3, seed));
        const fired = flown.reduce((n, r) => n + r.fired, 0);
        console.log(`${part} ${id} L${level} s${number}: kills ${fix(mean(flown.map((r) => r.kills)), 1)}  clear (${flown.map((r) => fix(r.time)).join(' ')})  taken ${fix(mean(flown.map((r) => r.taken)))}  fired ${fix(fired / seeds.length, 1)}  breaches a missile ${fix(flown.reduce((n, r) => n + r.breached, 0) / fired, 2)}, a hit ${fix(flown.reduce((n, r) => n + r.breached, 0) / flown.reduce((n, r) => n + r.hits, 0), 2)}  of kills breached ${fix(flown.reduce((n, r) => n + r.marked, 0) / flown.reduce((n, r) => n + r.kills, 0), 2)}  breach gain ${fix(flown.reduce((n, r) => n + r.off, 0) / flown.reduce((n, r) => n + r.bare, 0), 3)}`);
        for (const r of flown) { total.off += r.off; total.bare += r.bare; }
      }
      console.log(`${part} ${id} L${level} all sectors: breach gain ${fix(total.off / total.bare, 3)}`);
    } else if (part === 'boss') {
      for (const role of bosses) for (const sector of sectors) {
        const flown = seeds.map((seed) => boss(id, level, role, sector, seed));
        console.log(`boss ${id} L${level} ${role} s${sector}: kill ${fix(mean(flown.map((r) => r.time)))} (${flown.map((r) => fix(r.time)).join(' ')})  taken ${fix(mean(flown.map((r) => r.taken)))}`);
      }
    } else if (part === 'fleet') {
      for (const number of sectors) {
        const flown = seeds.map((seed) => {
          let fired = 0, breached = 0;
          const r = flyBattle({
            hands: level >= 4 ? 'strong' : 'average', seed, number, secondary: id,
            each: (sim, t, events) => { for (const ev of events) { if (ev.type === 'missile' && ev.owner === 'player') fired++; if (ev.type === 'breach') breached++; } },
          });
          return { ...r, fired, breached };
        });
        const fired = flown.reduce((n, r) => n + r.fired, 0);
        console.log(`fleet ${id} hands L${level >= 4 ? 4 : 3} s${number}: length ${fix(mean(flown.map((r) => r.length)))}  margin ${fix(mean(flown.map((r) => r.margin)), 3)} (${flown.map((r) => fix(r.margin, 2)).join(' ')})  won ${flown.filter((r) => r.margin > 0).length}/${flown.length}  fired ${fix(fired / seeds.length, 1)}  breaches a missile ${fix(flown.reduce((n, r) => n + r.breached, 0) / fired, 2)}`);
      }
    } else throw new Error('part: waves, squadron, boss or fleet');
  }
}
