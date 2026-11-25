// The small lone space targets' toughness (see the space content spec, docs/superpowers/specs/
// 2026-11-23-space-content-design.md, "Owner change: toughness"): how many of the player's seeker missiles each takes,
// fired as fast as the seeker allows, in a sim at the sector's hull scale: built, hit and hurt as the world does it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { difficulty } from '../src/sim/run.js';
import { DT, arena, controls, placeAhead } from './simkit.js';

const TARGETS = ['relay', 'tender', 'mimic', 'barbshell', 'veilwing'];
const AHEAD = 250; // where the target is parked: inside the seeker's lock range
/**
 * Each target's sectors: the bar's 1, 6 and 10, and the first it comes in (shown in the table, not barred: the bar is
 * the spec's, set in sector 1, where none of them comes).
 */
const sectorsOf = (role) => [...new Set([1, encounterFacts(role).found.from, 6, 10])].sort((a, b) => a - b);
const at = (role, level, s) => row(role)[level][row(role).sectors.indexOf(s)];

/** Hold what hides or shuts open: a mimic awake, a veilwing shown, a barbshell open (shut, its shell takes a quarter). */
const SHOW = {
  mimic: (e) => { if (e.hidden) { e.hidden = false; e.ai.mode = 'circle'; } },
  veilwing: (e) => { e.ai.shown = 1e3; e.hidden = false; },
  barbshell: (e) => { e.ai.mode = 'open'; e.ai.timer = 1e3; },
};

/**
 * Seeker hits at `level` to kill a `role` in sector `s`: one spawned in a sim at the sector's hull scale, parked
 * ahead of the player and held still (stunned) and shown (see SHOW). The player locks, releases and locks again as
 * soon as a charge is there; each missile flies and lands through the world's damage path, the target's shield
 * refilling between hits as it does in play (Infinity: they never kill it, its shield refilling as fast as they wear it).
 */
function seekerHits(role, s, level) {
  const sim = arena({ secondaries: [{ id: 'seeker', level }, null, null] });
  sim.difficulty = difficulty(s);
  const e = sim.spawnEnemy(role, new Vector3(0, 0, -AHEAD));
  const seeker = sim.player.secondaries[0];
  const hold = () => { placeAhead(sim, e, AHEAD); e.stun = 1e3; SHOW[role]?.(e); };
  let hits = 0;
  for (let t = 0; t < 120 && e.alive; t += DT) {
    hold();
    const aimDir = e.flight.position.clone().sub(sim.player.flight.position).normalize();
    sim.step(DT, controls(sim, { aimDir, secondary: seeker.charges > 0 && seeker.phase !== 'locked' }));
    hits += sim.drainEvents().filter((v) => v.type === 'ordnanceHit' && v.targetId === e.id).length;
  }
  return e.alive ? Infinity : hits; // two minutes of seekers and it stands: they never kill it
}

const table = TARGETS.map((role) => ({
  role,
  sectors: sectorsOf(role),
  l1: sectorsOf(role).map((s) => seekerHits(role, s, 1)),
  l5: sectorsOf(role).map((s) => seekerHits(role, s, 5)),
}));
const row = (role) => table.find((r) => r.role === role);

test("seeker hits to kill, in sectors 1, 6, 10 and the target's first, at level 1 and level 5", (t) => {
  t.diagnostic('role        sectors      L1               L5');
  const hits = (n) => (n === Infinity ? 'never' : String(n));
  for (const { role, sectors, l1, l5 } of table) {
    t.diagnostic(`${role.padEnd(10)}  ${sectors.join('/').padEnd(11)}  ${l1.map(hits).join(' / ').padEnd(16)} ${l5.map(hits).join(' / ')}`);
  }
  assert.equal(table.length, TARGETS.length);
});

for (const role of TARGETS) {
  test(`a ${role} takes 2 level-1 seekers in sector 1, at most 3 in sector 6 and at most 4 in sector 10`, () => {
    const [s1, s6, s10] = [1, 6, 10].map((s) => at(role, 'l1', s));
    assert.equal(s1, 2, `sector 1: ${s1}`);
    assert.ok(s6 <= 3, `sector 6: ${s6}`);
    assert.ok(s10 <= 4, `sector 10: ${s10}`);
  });

  test(`a ${role} takes at most 2 level-5 seekers through sector 10`, () => {
    for (const [i, hits] of row(role).l5.entries()) assert.ok(hits <= 2, `sector ${row(role).sectors[i]}: ${hits}`);
  });
}

test('the satellites keep their shields, so energy still strips them first', () => {
  for (const role of ['relay', 'tender']) assert.ok(ROLE_STATS[role].shield > 0, role);
});

test('the relay stays the tougher satellite: more hull and more shield than the tender, and never fewer hits', () => {
  const { relay, tender } = ROLE_STATS;
  assert.ok(relay.hull > tender.hull && relay.shield > tender.shield);
  for (const level of [1, 5]) for (const s of [5, 6, 10]) { // the sectors both come in
    const [r, d] = [seekerHits('relay', s, level), seekerHits('tender', s, level)];
    assert.ok(r >= d, `level ${level} sector ${s}: relay ${r}, tender ${d}`);
  }
});
