// A whole fight with the Compact's destroyer alone in open space at a sector's harm (src/sim/destroyercompact.js, deckdrones.js), flown by scripted hands in a Wayfarer of their gear's level (or --level),
// with the gun alone: the harm a minute, in all and from what, and the seconds from the first hit to its end. For a change to its attacks, its racks, its pieces or its hull.
//   node tests/tools/compactfight.mjs [--pilots straight,weaves,weak,average,good] [--aim middle|dish] [--seeds 12] [--from 1] [--sector 8] [--limit 180] [--level 3] [--start 350] (how far off it begins)
// `straight` and `weaves` fly past it for 60 s and never shoot. `--aim dish`: at its dish while that stands, then the middle. Your hull is refilled each step; the shield is as it is.
import { Vector3 } from 'three';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { difficulty } from '../../src/sim/run.js';
import { HANDS, shooter } from '../handskit.js';
import { DT, arena, controls, openSpace } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const SEEDS = Number(arg('seeds', 12)), FROM = Number(arg('from', 1)), LIMIT = Number(arg('limit', 180)), SECTOR = Number(arg('sector', 8)), DISH = arg('aim', 'middle') === 'dish', PAST = 60, START = Number(arg('start', 350)), LEVEL = arg('level', null) === null ? null : Number(arg('level'));
const hands = { weak: { ...HANDS.average, level: 1, wander: 2, lag: 0.16, reach: 500 }, ...HANDS }, _at = new Vector3();
const dishOf = (e) => e.pieces?.list.find((p) => p.does === 'dish' && !p.off);
const spot = (e) => { const d = DISH && dishOf(e); return d ? _at.copy(d.at).applyQuaternion(e.flight.quaternion).add(e.flight.position) : e.flight.position; };

function fight(who, seed) {
  const hand = hands[who], level = LEVEL ?? hand?.level ?? 3, item = (id) => ({ id, level });
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  const ship = shipStats({ ...startingProgress(seed), ship: 'wayfarer', fleet: { wayfarer: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, 'wayfarer');
  const sim = openSpace(arena(mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }), {}, seed, { ship })), me = sim.player;
  sim.invincible = false;
  sim.difficulty = { ...sim.difficulty, ...difficulty(SECTOR) };
  sim.waveIndex = 0;
  for (const e of sim.enemies) e.alive = false; // the opening wave is no part of this
  const a = seed * 2.4, foe = sim.spawnEnemy('destroyercompact', me.flight.position.clone().add(new Vector3(Math.sin(a) * START, 40, Math.cos(a) * START)), undefined, seed, { side: 'compact' });
  const fly = hand && shooter(hand, seed, { spot });
  let first = null, blind = null, lost = 0, t = 0, racks = 0, opened = null;
  for (; t < (hand ? LIMIT : PAST) && foe.alive; t += DT) {
    const c = hand ? fly(sim) : controls(sim, { throttle: 1, yaw: who === 'weaves' ? Math.sin(t * 1.5) : 0 });
    c.secondary = false;
    const was = me.dmg.hull + me.dmg.shield;
    sim.step(DT, c);
    lost += Math.max(0, was - me.dmg.hull - me.dmg.shield);
    me.dmg.hull = me.dmg.hullMax;
    for (const e of sim.drainEvents()) {
      if (e.type === 'hit' && e.targetId === foe.id) first ??= t;
      if (e.type === 'destroyerDrones') { racks++; opened ??= t; }
    }
    if (blind === null && !dishOf(foe)) blind = t;
  }
  return { lost, t, down: !foe.alive, took: t - (first ?? 0), blind, racks, opened };
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, said = (a, d = 1) => (a.length ? mean(a).toFixed(d) : 'none');
console.log(`sector ${SECTOR}, seeds ${FROM} to ${FROM + SEEDS - 1}, aim ${DISH ? 'dish' : 'middle'}, from ${START} off`);
for (const who of arg('pilots', 'straight,weaves,weak,average,good').split(',')) {
  const all = Array.from({ length: SEEDS }, (_, k) => fight(who, FROM + k)), down = all.filter((r) => r.down), blind = all.filter((r) => r.blind !== null);
  console.log(`${who.padEnd(9)} harm a minute ${(mean(all.map((r) => r.lost)) / mean(all.map((r) => r.t)) * 60).toFixed(0).padStart(4)}, in all ${mean(all.map((r) => r.lost)).toFixed(0).padStart(4)}; racks let out ${mean(all.map((r) => r.racks)).toFixed(1)}, the first at ${said(all.filter((r) => r.opened !== null).map((r) => r.opened))} s; `
    + `${down.length} of ${SEEDS} destroyed, ${said(down.map((r) => r.took))} s from the first hit; dish off in ${blind.length}, at ${said(blind.map((r) => r.blind))} s`);
}
