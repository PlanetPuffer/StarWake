// The Gate's attacks (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen attacks"): each hits whoever does nothing
// about it and misses whoever takes its way out at once, in every stock ship, from every side; which comes when, and for whom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AT_ONCE, STOCK } from '../src/sim/gateattacks.js';
import { GATE } from '../src/sim/gatebody.js';
import { FIRE } from '../src/sim/gateshapes.js';
import { GUNS } from '../src/sim/gateguns.js';
import { flyBoss } from './bossquarrykit.js';
import { ATTACKS, SHIPS, SIDES, attacked, gate } from './gateways.js';
import { DT, controls } from './simkit.js';

const stageOf = (what) => ATTACKS[what].likes.findIndex((l) => l > 0) + 1;
const far = ({ near, far: most }) => (near + most) / 2;

for (const what of Object.keys(ATTACKS)) {
  test(`the ${what}: it hits whoever flies on, and misses whoever goes the right way at once with no boost, in every stock ship and from every side`, () => {
    let on = 0, came = 0;
    Object.keys(SHIPS).forEach((ship, k) => SIDES.forEach((side, i) => {
      const throttle = (i + k) % 2, from = `${ship}, side ${i}, throttle ${throttle}`;
      const go = (out) => attacked(gate({ ship, stage: stageOf(what), at: side.clone().multiplyScalar(far(ATTACKS[what])), seed: 5 + i }), what, { throttle, out });
      const held = go(false), gone = go(true);
      if (gone.began !== null) assert.ok(!gone.landed, `${from}: ${(100 * gone.lost).toFixed(0)}% lost, taking the way out`);
      if (held.began === null) return;
      came++;
      on += held.landed;
      if (held.landed) assert.ok(held.warned >= ATTACKS[what].tell - 2 * DT, `${from}: harm ${held.warned.toFixed(2)} s after its sign began`);
      assert.ok(held.most <= 0.4 + 1e-6, `${from}: ${(100 * held.most).toFixed(0)}% in one blow`);
    }));
    assert.ok(came >= 56, `it came in ${came} of 60`);
    assert.ok(on >= 0.9 * came, `${on} of the ${came} who flew on were hit`);
  });
}

test('a blow is a share of a stock hull, whatever the sector and however light the ship', () => {
  assert.equal(STOCK, gate().full);
  const lost = (curve) => { const kit = gate({ ship: 'interceptor' }); kit.sim.curve = curve; const r = attacked(kit, 'lid'); return r.most; };
  assert.ok(Math.abs(lost(1) - ATTACKS.lid.takes) < 1e-6 && Math.abs(lost(18) - ATTACKS.lid.takes) < 1e-6);
});

/** Let it choose for `seconds`: `each(sim, boss)` after every step. */
function left({ sim, boss }, seconds, each) {
  boss.ai.rest = 0;
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT, controls(sim, { throttle: 0, fire: true }));
    each(sim, boss, sim.drainEvents().filter((e) => e.type === 'greatgate'));
  }
}
const inTheAir = ({ ai }, you) => ai.fire.filter((f) => f.kind !== 'wall' || f.t < FIRE.wall.warns || you.clone().sub(f.at).dot(new Vector3(0, 0, -1).applyQuaternion(f.turn)) + 160 > FIRE.wall.from + FIRE.wall.speed * (f.t - FIRE.wall.warns)).length;

for (const stage of [1, 2]) test(`stage ${stage}: each of its attacks comes, never the same twice running, and never more than ${AT_ONCE[stage - 1]} in the air`, () => {
  const came = [];
  for (const seed of [3, 4]) {
    const kit = gate({ stage, seed }), own = [];
    let chained = false;
    left(kit, 110, (sim, boss, events) => {
      for (const e of events) if (e.what === 'sign' && !(chained && e.kind === 'filled')) own.push(e.of); // (the hollow barrel's eye taking light is that attack going on)
      chained = boss.ai.act?.chains === true;
      assert.ok(inTheAir(boss, sim.player.flight.position) <= AT_ONCE[stage - 1], `${inTheAir(boss, sim.player.flight.position)} at once`);
    });
    own.forEach((what, i) => assert.ok(i === 0 || own[i - 1] !== what, `the ${what} twice running`));
    came.push(...own);
  }
  assert.deepEqual([...new Set(came)].sort(), Object.keys(ATTACKS).filter((w) => ATTACKS[w].likes[stage - 1] > 0).sort());
  assert.ok(came.length >= 2 * 7, `${came.length} in 220 s`);
});

test('it fires nothing while it changes, and what burnt from its body goes out as the change begins', () => {
  const kit = gate(), { sim, boss } = kit;
  let begun = false;
  attacked(kit, 'lid', { seconds: 14, watch({ act }) { if (act.mode === 'do' && act.t > 1 && !begun) { begun = true; sim.wearGate(2); } } });
  assert.ok(begun && boss.ai.change !== null && boss.ai.act === null && boss.ai.fire.length === 0);
  boss.ai.rest = 0;
  while (boss.ai.change !== null && boss.ai.change < GATE.change - 0.1) {
    sim.step(DT, controls(sim));
    assert.ok(boss.ai.act === null && boss.ai.fire.length === 0);
  }
});

test('the filled barrel, begun with you in its very middle: every stock ship is out of it on boost, and none who stays', () => {
  Object.keys(SHIPS).forEach((ship, k) => SIDES.forEach((side, i) => {
    const go = (out) => attacked(gate({ ship, stage: 2, at: side.clone().multiplyScalar(far(ATTACKS.barrel)), seed: 5 + i }), 'barrel', { form: 'filled', throttle: (i + k) % 2, out, boost: true });
    const held = go(false), gone = go(true);
    assert.ok(held.landed && held.warned >= FIRE.filled.warns - 2 * DT, `${ship}, side ${i}: it burns whoever stays, ${held.warned} s after its sign began`);
    assert.ok(!gone.landed, `${ship}, side ${i}: ${(100 * gone.lost).toFixed(0)}% lost on boost`);
  }));
});

test('whoever its door catches goes through it and is out behind it, hurt by it once and by its hull not at all', () => {
  const kit = gate({ stage: 2, at: new Vector3(0, 0, -1600) }), { sim, boss } = kit;
  let hit = null, back = null;
  const r = attacked(kit, 'door', { throttle: 1, watch({ t, took }) {
    if (took > 0) hit ??= t;
    if (hit !== null && back === null && t > hit + 1.5) back = sim.player.flight.position.clone().sub(boss.flight.position).applyQuaternion(boss.flight.quaternion.clone().invert()).z;
  } });
  assert.ok(r.landed && r.hits === 1);
  assert.ok(back > 0, `${back?.toFixed(0)} behind its ring, 1.5 s after`);
  assert.ok(sim.player.alive);
});

test('between its attacks its small guns fire, a pair at a time lit before it does; none while an attack shows or burns from its body', () => {
  for (const stage of [1, 2]) {
    const kit = gate({ stage, at: new Vector3(0, 0, -700) }), { boss } = kit, lit = [0, 0, 0];
    let goes = 0;
    boss.ai.guns.forEach((g) => { g.t = 1; });
    left(kit, 40, (sim, b, events) => {
      boss.ai.rest = Math.max(boss.ai.rest, goes < 6 ? 1 : 0);
      const busy = boss.ai.act !== null && boss.ai.act.mode !== 'set';
      goes += events.filter((e) => e.what === 'gun').length;
      if (busy && boss.ai.act.mode === 'do') assert.ok(!events.some((e) => e.what === 'gun'), 'a pair opened up in the middle of an attack');
      boss.ai.guns.forEach((g, i) => {
        if (g.fired === 1 && lit[i] !== null) { assert.ok(lit[i] >= GUNS.lit - 3 * DT, `lit ${lit[i].toFixed(2)} s before it fired`); lit[i] = null; }
        if (g.fired === 0) lit[i] = g.lit > 0 ? (lit[i] ?? 0) + DT : 0;
      });
    });
    assert.ok(goes >= 6, `${goes} goes`);
  }
});

test('with a wing along, some of its aimed attacks are for a squadmate, their sign on them; one for all never is', () => {
  let aimed = 0, mates = 0;
  for (const seed of [1, 2, 3]) {
    const seen = new Set();
    flyBoss({ boss: 'greatgate', number: 12, hull: 'wayfarer', wing: 3, mates: 3, tier: 'regular', hands: 'average', seed, roster: seed, seconds: 100, level: 3, watch(sim) {
      const { boss } = sim, act = boss?.alive ? boss.ai.act : null;
      if (!act) return;
      boss.dmg.hull = Math.max(boss.dmg.hull, 0.9 * boss.dmg.hullMax);
      if (act.mode === 'set' || seen.has(act)) return;
      seen.add(act);
      assert.equal(act.fire.who, act.who);
      if (ATTACKS[act.what].all) return assert.equal(act.who, sim.player, act.what);
      aimed++;
      if (act.who !== sim.player) { mates++; assert.ok(sim.wing.includes(act.who)); }
    } });
  }
  assert.ok(aimed >= 6 && mates >= 1 && mates < aimed, `${mates} of ${aimed}`);
});
