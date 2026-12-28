// The Gate's attacks (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen attacks"): each hits whoever does nothing
// about it and misses whoever takes its way out at once, in every stock ship, from every side; which comes when, and for whom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AT_ONCE, THROUGH, begin, burnGate } from '../src/sim/gateattacks.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { GATE, gapAt, gapTakes } from '../src/sim/gatebody.js';
import { FIRE } from '../src/sim/gateshapes.js';
import { GUNS, stepGuns } from '../src/sim/gateguns.js';
import { bossGrowth, difficulty } from '../src/sim/run.js';
import { gate as mind } from '../src/sim/gatefight.js';
import { flyBoss } from './bossquarrykit.js';
import { shootOff, still } from './gatekit.js';
import { ATTACKS, SHIPS, SIDES, attacked, gate } from './gateways.js';
import { madeBy } from './madekit.js';
import { DT, controls } from './simkit.js';

const stageOf = (what) => ATTACKS[what].likes.findIndex((l) => l > 0) + 1;
const far = ({ near, far: most }) => (near + most) / 2;

/** The game's scale of a boss's damage at sector `s`, and where it is greatest (these fights are at a scale of 1). */
const scale = (s) => difficulty(s).damage * bossGrowth(s), HARDEST = scale(60);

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
      assert.ok(held.most * HARDEST <= 0.4, `${from}: ${(100 * held.most * HARDEST).toFixed(0)}% of its hull and shield in one blow, where they are hardest`);
    }));
    assert.ok(came >= 56, `it came in ${came} of 60`);
    assert.ok(on >= 0.9 * came, `${on} of the ${came} who flew on were hit`);
  });
}

test('a blow grows by the scale of the sector, as any boss\'s; most of it the shield takes, and a set part burns through', () => {
  const lost = (curve, shield) => {
    const kit = gate(), { sim, full } = kit, d = sim.player.dmg;
    Object.assign(sim, { curve, difficulty: { ...sim.difficulty, damage: difficulty(curve).damage } });
    let hull = null, was = null;
    attacked(kit, 'lid', { watch({ act }) {
      if (shield && act.mode !== 'set' && was === null) { Object.assign(d, { shield: 1e4, shieldMax: 1e4 }); was = d.hull; }
      if (was !== null && d.hull < was) hull ??= [was - d.hull, 1e4 - d.shield];
    } });
    return shield ? hull : null;
  };
  const [through, soaked] = lost(1, true), [far] = lost(18, true), blow = ATTACKS.lid.takes;
  assert.ok(Math.abs(through - THROUGH * blow) < 1e-6 && Math.abs(soaked - (1 - THROUGH) * blow) < 1e-6, `${through.toFixed(1)} through, ${soaked.toFixed(1)} soaked`);
  assert.ok(Math.abs(far - through * scale(18)) < 1e-6);
});

/** Let it choose for `seconds`: `each(sim, boss)` after every step. */
function left({ sim, boss }, seconds, each) {
  boss.ai.rest = 0;
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT, controls(sim, { throttle: 0, fire: true }));
    each(sim, boss, sim.drainEvents().filter((e) => e.type === 'greatgate'));
  }
}
const inTheAir = ({ ai }, you) => ai.fire.filter((f) => !f.gone).filter((f) => f.kind !== 'wall' || f.t < FIRE.wall.warns || you.clone().sub(f.at).dot(new Vector3(0, 0, -1).applyQuaternion(f.turn)) + 140 > FIRE.wall.from + FIRE.wall.speed * (f.t - FIRE.wall.warns)).length;

for (const stage of [1, 2]) test(`stage ${stage}: each of its attacks comes, never the same twice running, and never more than ${AT_ONCE[stage - 1]} in the air`, () => {
  const came = [];
  for (const seed of [3, 4]) {
    const kit = gate({ stage, seed }), own = [];
    let chained = false;
    left(kit, 110, (sim, boss, events) => {
      for (const e of events) if (e.what === 'sign' && !(chained && e.kind === 'filled')) own.push(e.of); // (the hollow barrel's eye taking light is that attack going on)
      chained = boss.ai.act?.chains === true;
      assert.ok(inTheAir(boss, sim.player.flight.position) <= AT_ONCE[stage - 1], `${boss.ai.fire.map((f) => `${f.of} ${f.t.toFixed(2)} of ${f.ends ?? ''}`)} at once`);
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

test('…and the slowest ship of all, turned any way: 96 tries, and it is out in every one', () => {
  for (let k = 0; k < 96; k++) {
    const r = attacked(gate({ ship: 'mattock', stage: 2, at: SIDES[k % 6].clone().multiplyScalar(far(ATTACKS.barrel) + 40 * ((k >> 2) % 5 - 2)), seed: 20 + k }), 'barrel', { form: 'filled', throttle: (k >> 1) % 2, out: true, boost: true });
    assert.ok(r.began !== null && !r.landed, `try ${k}: ${(100 * r.lost).toFixed(0)}% lost`);
  }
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
    left(kit, 60, (sim, b, events) => {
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

test('never two at once from behind you: with one of its fires behind you, no other begins there', () => {
  let begun = 0, back = 0;
  const nose = new Vector3(), to = new Vector3(), behind = (you, at) => nose.set(0, 0, -1).applyQuaternion(you.quaternion).dot(to.copy(at).sub(you.position)) < 0;
  for (const seed of [1, 2, 3, 4]) flyBoss({ boss: 'greatgate', arena: 2600, number: 12, wing: 0, mates: 0, tier: 'regular', hands: 'idle', seed, roster: seed, seconds: 110, level: 3, watch(sim, events) {
    const { boss, player } = sim;
    if (!boss?.alive) return;
    if (boss.ai.at === 1 && boss.ai.change === null) sim.wearGate(2, true);
    boss.dmg.hull = Math.max(boss.dmg.hull, 0.7 * boss.dmg.hullMax);
    if (!events.some((e) => e.type === 'greatgate' && e.what === 'sign') || boss.ai.act?.t > 2 * DT) return;
    begun++;
    if (!behind(player.flight, boss.flight.position)) return;
    back++;
    const others = boss.ai.fire.filter((f) => f !== boss.ai.act.fire && f.of !== boss.ai.act.what && !f.gone && f.kind !== 'wall');
    assert.ok(!others.some((f) => behind(player.flight, f.at)), `seed ${seed}, ${sim.time.toFixed(0)} s: the ${boss.ai.act.what} and the ${others.map((f) => f.of)}`);
  } });
  assert.ok(begun >= 40 && back >= 5, `${back} of ${begun} began behind them`);
});

for (const stage of [1, 2]) test(`stage ${stage}, as it fights: a part shot off leaves a gap that is softer and held open by a hit, and comes back at half its strength; its hull mends after 8 quiet seconds, no further than its stage's mark`, () => {
  const kit = gate({ stage, seed: 4 }), { sim, boss } = kit, full = boss.dmg.hullMax, mark = BOSS_PHASES.greatgate[stage - 1].at * full;
  const pass = (seconds, each = () => {}) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim, { throttle: 0 })); each(); } };
  pass(0.1);
  const n = boss.parts.findIndex((p) => p.role === 'gatehorn' && p.alive), horn = boss.parts[n], gap = boss.ai.gaps[n], strong = horn.dmg.hullMax;
  still(boss);
  pass(DT); // (its parts go with it)
  shootOff(sim, boss, horn);
  boss.ai.fly.hold = null;
  boss.ai.rest = 0;
  assert.equal(gap.state, 'gap');
  const at = () => gapAt(boss, n, new Vector3());
  assert.equal(gapTakes(boss, at()), GATE.soft);
  assert.equal(gapTakes(boss, at().addScaledVector(new Vector3(0, 0, 1).applyQuaternion(boss.flight.quaternion), 900)), 1);
  pass(1);
  gapTakes(boss, at());
  const { shut } = gap;
  pass(GATE.held - 0.1);
  assert.equal(gap.shut, shut, 'held');
  boss.dmg.hull = mark - 0.02 * full;
  boss.ai.hitAt = sim.time;
  const low = boss.dmg.hull;
  pass(GATE.after - 0.1);
  assert.equal(boss.dmg.hull, low, 'no mending so soon');
  pass(4);
  assert.ok(Math.abs(boss.dmg.hull - low - 3.9 * GATE.mends * full) < 0.1 * GATE.mends * full);
  let fought = 0;
  pass(GATE.closes, () => { fought += boss.ai.act !== null; });
  assert.ok(boss.dmg.hull <= mark && boss.dmg.hull > mark - 1, 'to its mark, no further');
  assert.equal(gap.state, 'whole');
  assert.ok(Math.abs(boss.parts[n].dmg.hullMax - strong / 2) < 0.01 && boss.parts[n].alive);
  assert.ok(fought > 0, 'and it was attacking meanwhile');
});

test('a frame of its attacks, getting into place, at their sign and at it, makes next to no objects, nor do its small guns', () => {
  for (const what of Object.keys(ATTACKS)) for (const mode of ['set', 'tell', 'do']) {
    const kit = gate({ stage: stageOf(what), at: new Vector3(0, 0, -far(ATTACKS[what]) - (mode === 'set' ? 500 : 0)) }), { sim, boss } = kit, { player } = sim;
    sim.step(DT, controls(sim));
    const act = begin(boss, what, player);
    for (let t = 0; t < 20 && (act.mode !== mode || act.t < 0.1); t += DT) sim.step(DT, controls(sim));
    if (boss.ai.act !== act || act.mode !== mode) continue; // (one whose fire is let go is over at once)
    const io = { each(fn) { fn(player); }, radius: () => 5, damage() {}, bolt() {}, emit() {} }, helm = { HOLD: {}, draws: () => boss.ai.draws, visible: () => true, target: () => player.flight, avoidance: (ship, of, out) => out.set(0, 0, 0) };
    const made = madeBy(() => { mind(boss, sim, 1e-9, helm); burnGate(boss, 1e-9, io); stepGuns(boss, sim, 1e-9, false, io); });
    assert.equal(act.mode, mode);
    assert.ok(made < 0.5, `the ${what}, ${mode}: ${made.toFixed(1)} a frame`);
  }
});
