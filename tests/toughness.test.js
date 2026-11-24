// The small lone space targets' toughness (see the space content spec, docs/superpowers/specs/
// 2026-11-23-space-content-design.md, "Owner change: toughness"): how many seeker missiles each takes, fired as fast
// as the seeker allows, against its hull and shield at the sector's hull scale and through the matchups.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_STATS } from '../src/sim/ai.js';
import { applyDamage, createDamageable, stepDamageable } from '../src/sim/damage.js';
import { classOf, kindOf, multiplier } from '../src/sim/matchups.js';
import { difficulty } from '../src/sim/run.js';
import { createSecondary, spendCharge, stepSecondary } from '../src/sim/weapons.js';

const TARGETS = ['relay', 'tender', 'mimic', 'barbshell', 'veilwing'];
const SECTORS = [1, 6, 10];
const DT = 1 / 60;

/**
 * Seeker hits at `level` to kill a `role` in sector `s`, built as the world builds it (hull and shield times the
 * sector's hull scale). The player locks, releases and locks again as soon as a charge is there; each missile lands as
 * it is fired (all fly about as long, so the gaps between hits hold), and the target's shield refills between hits as
 * it does in play (Infinity: they never kill it, its shield refilling as fast as they wear it). A barbshell is taken
 * open: shut, its shell takes a quarter (the answer is to hit it open, or breach it).
 */
function seekerHits(role, s, level) {
  const stats = ROLE_STATS[role], tough = difficulty(s).hull;
  const d = createDamageable({ hull: stats.hull * tough, shield: stats.shield * tough, regenRate: stats.regenRate });
  const kind = kindOf('seeker');
  const mult = { shield: multiplier(kind, 'shield'), hull: multiplier(kind, classOf(role)) };
  const target = { alive: true, hidden: false, role };
  const seeker = createSecondary('seeker', level);
  let hits = 0;
  for (let t = 0; t < 120 && !d.dead; t += DT) {
    const shot = stepSecondary(seeker, { held: seeker.charges > 0 && seeker.phase !== 'locked', target, candidates: [] }, DT);
    if (shot?.target) {
      spendCharge(seeker);
      applyDamage(d, seeker.stats.damage, mult);
      hits++;
    }
    stepDamageable(d, DT);
  }
  return d.dead ? hits : Infinity; // two minutes of seekers and it stands: they never kill it
}

const table = TARGETS.map((role) => ({
  role,
  l1: SECTORS.map((s) => seekerHits(role, s, 1)),
  l5: SECTORS.map((s) => seekerHits(role, s, 5)),
}));
const row = (role) => table.find((r) => r.role === role);

test('seeker hits to kill, sectors 1, 6 and 10 at level 1 and level 5', (t) => {
  t.diagnostic(`role        L1 ${SECTORS.join('/')}   L5 ${SECTORS.join('/')}`);
  const hits = (n) => (n === Infinity ? 'never' : String(n));
  for (const { role, l1, l5 } of table) t.diagnostic(`${role.padEnd(10)}  ${l1.map(hits).join(' / ').padEnd(12)} ${l5.map(hits).join(' / ')}`);
  assert.equal(table.length, TARGETS.length);
});

for (const role of TARGETS) {
  test(`a ${role} takes 2 level-1 seekers in sector 1, at most 3 in sector 6 and at most 4 in sector 10`, () => {
    const [s1, s6, s10] = row(role).l1;
    assert.equal(s1, 2, `sector 1: ${s1}`);
    assert.ok(s6 <= 3, `sector 6: ${s6}`);
    assert.ok(s10 <= 4, `sector 10: ${s10}`);
  });

  test(`a ${role} takes at most 2 level-5 seekers through sector 10`, () => {
    for (const [i, hits] of row(role).l5.entries()) assert.ok(hits <= 2, `sector ${SECTORS[i]}: ${hits}`);
  });
}

test('the satellites keep their shields, so energy still strips them first', () => {
  for (const role of ['relay', 'tender']) assert.ok(ROLE_STATS[role].shield > 0, role);
});

test('the relay stays the tougher satellite: more hull and more shield than the tender, and never fewer hits', () => {
  const { relay, tender } = ROLE_STATS;
  assert.ok(relay.hull > tender.hull && relay.shield > tender.shield);
  for (const level of ['l1', 'l5']) for (const [i, hits] of row('relay')[level].entries()) {
    assert.ok(hits >= row('tender')[level][i], `${level} sector ${SECTORS[i]}: relay ${hits}, tender ${row('tender')[level][i]}`);
  }
});
