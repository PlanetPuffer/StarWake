// The buzzsaw's harness (docs/superpowers/specs/2026-11-26-small-machines-design.md, PR 3): one buzzsaw at sector 6's
// scale (the first it comes in) against scripted pilots in a stock Wayfarer, a minute a fight over six seeds. The
// pilots fly a wide circle round the origin at full throttle, so they keep moving and stay clear of the field's bodies.
// The table is printed as the test's diagnostics.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BUZZ_CONTACT, sawRevs } from '../src/sim/ai.js';
import { difficulty } from '../src/sim/run.js';
import { DT, arena, controls } from './simkit.js';

const SECTOR = 6;
const SEEDS = [1, 2, 3, 4, 5, 6];
const FIGHT = 60;  // seconds a fight
const DEEP = 1e6;  // the player's hull, so they never die and every point lost is counted
const TURN = 0.5;  // the circle the pilots fly: their heading turns this many radians a second

/**
 * One fight of `pilot` on `seed`: 'still' sits at the origin; 'cruise' flies its circle and never reacts; 'boost'
 * flies it and boosts straight away while the buzzsaw's tell is up (see sawRevs); 'gunner' sits at the origin, its
 * nose on the buzzsaw, firing its primary at it. What the buzzsaw did and what its saw took.
 */
function fight(pilot, seed) {
  const sim = arena({}, {}, seed);
  sim.difficulty = difficulty(SECTOR);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = DEEP;
  const a = (seed / SEEDS.length) * 2 * Math.PI;
  const e = sim.spawnEnemy('buzzsaw', new Vector3(400 * Math.sin(a), 15 * (seed - 3.5), -400 * Math.cos(a)));
  const out = { revs: 0, dashes: 0, bites: 0, touches: 0, taken: 0, down: null };
  let mode = e.ai.mode;
  for (let t = 0; t < FIGHT; t += DT) {
    const sits = pilot === 'still' || pilot === 'gunner';
    if (sits) {
      sim.player.flight.position.set(0, 0, 0);
      sim.player.flight.velocity.set(0, 0, 0);
    }
    const aimDir = pilot === 'gunner' && e.alive ? e.flight.position.clone().sub(sim.player.flight.position).normalize()
      : new Vector3(Math.sin(TURN * t), 0, -Math.cos(TURN * t));
    const boost = pilot === 'boost' && e.alive && sawRevs(e);
    sim.step(DT, controls(sim, { aimDir, throttle: sits ? 0 : 1, boost, fire: pilot === 'gunner' }));
    for (const v of sim.drainEvents()) {
      if (v.type === 'sawRev' && v.id === e.id) out.revs++;
      if (v.type === 'contact' && v.role === 'buzzblade') out.touches++;
    }
    if (e.ai.mode !== mode) {
      if (e.ai.mode === 'dash') out.dashes++;
      if (e.ai.mode === 'grind') out.bites++;
      mode = e.ai.mode;
    }
    if (out.down === null && !e.alive) out.down = t;
  }
  out.taken = out.touches * BUZZ_CONTACT.damage * sim.difficulty.damage; // each touch its saw's damage at the sector's scale
  return out;
}

/** Each pilot's fights over SEEDS, summed (down averaged over the fights it fell in). */
function pilotRow(pilot) {
  const rows = SEEDS.map((s) => fight(pilot, s));
  const sum = (k) => rows.reduce((n, r) => n + r[k], 0);
  const downs = rows.filter((r) => r.down !== null).map((r) => r.down);
  return {
    pilot, fights: rows.length, revs: sum('revs'), dashes: sum('dashes'), bites: sum('bites'), touches: sum('touches'), taken: sum('taken'),
    downs: downs.length, down: downs.length ? downs.reduce((x, y) => x + y, 0) / downs.length : null,
  };
}

const table = ['still', 'cruise', 'boost', 'gunner'].map(pilotRow);
const row = (pilot) => table.find((r) => r.pilot === pilot);

test('the table: sector 6, a minute a fight, six seeds (per fight)', (t) => {
  const per = (n, r) => (n / r.fights).toFixed(1);
  t.diagnostic('pilot     revs  dashes  bites  touches  taken  saw down');
  for (const r of table) {
    t.diagnostic(`${r.pilot.padEnd(8)} ${per(r.revs, r).padStart(5)} ${per(r.dashes, r).padStart(7)} ${per(r.bites, r).padStart(6)} ${per(r.touches, r).padStart(8)} ${per(r.taken, r).padStart(6)}  ${r.down === null ? 'never' : `${r.down.toFixed(1)} s (${r.downs}/${r.fights})`}`);
  }
  assert.equal(table.length, 4);
});

test('it comes again and again: every pilot it lives against meets a rev at least every 15 s, and every rev a dash or a bite', () => {
  for (const pilot of ['still', 'cruise', 'boost']) {
    const r = row(pilot);
    assert.ok(r.revs >= 4 * r.fights, `${pilot}: ${r.revs} revs`);
    // a still pilot is often bitten as it revs, before it dashes; a rev as a fight ends may come to neither
    assert.ok(r.dashes + r.bites >= r.revs - r.fights, `${pilot}: ${r.dashes} dashes and ${r.bites} bites of ${r.revs} revs`);
  }
});

test('a pilot that never reacts is ground: most dashes at a still or cruising pilot bite, and each bite grinds more than once', () => {
  for (const pilot of ['still', 'cruise']) {
    const r = row(pilot);
    assert.ok(r.bites >= r.revs / 2, `${pilot}: ${r.bites} bites of ${r.revs} revs`);
    assert.ok(r.touches >= 2 * r.bites, `${pilot}: ${r.touches} touches in ${r.bites} bites`);
  }
});

test('boosting on its tell breaks it: a pilot that boosts as it revs is bitten at most a fifth as often as one that cruises on', () => {
  const boost = row('boost'), cruise = row('cruise');
  assert.ok(boost.touches <= cruise.touches / 5, `${boost.touches} touches against ${cruise.touches}`);
});

test('kill it as it circles: guns bring it down in every fight, before it has ground much', () => {
  const r = row('gunner');
  assert.equal(r.downs, SEEDS.length, 'down in every fight');
  assert.ok(r.down < 20, `down in ${r.down.toFixed(1)} s on average`);
  assert.ok(r.taken < row('still').taken / 3, `took ${r.taken.toFixed(0)} against a still pilot's ${row('still').taken.toFixed(0)}`);
});
