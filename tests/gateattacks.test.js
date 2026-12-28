// The Gate's attacks (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen attacks"): which comes when, and for whom,
// and what a blow of one does. That each has its way out, for every ship and from every side, is gatewaysout.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { AT_ONCE, THROUGH, begin, burnGate } from '../src/sim/gateattacks.js';
import { BOSS_PHASES } from '../src/sim/boss.js';
import { attacking, GATE, changeOf, gapAt, gapTakes, partOf } from '../src/sim/gatebody.js';
import { FIRE } from '../src/sim/gateshapes.js';
import { HULLS } from '../src/gen/warships/gate/rig.js';
import { warned } from '../src/sim/bossquarry.js';
import { GUNS, stepGuns } from '../src/sim/gateguns.js';
import { bossGrowth, difficulty } from '../src/sim/run.js';
import { gate as mind } from '../src/sim/gatefight.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { flyBoss } from './bossquarrykit.js';
import { shootOff, still } from './gatekit.js';
import { ATTACKS, SIDES, attacked, flownBy, gate } from './gateways.js';
import { madeBy } from './madekit.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';

const stageOf = (what) => ATTACKS[what].likes.findIndex((l) => l > 0) + 1;
const far = ({ near, far: most }) => (near + most) / 2;

/** The game's scale of a boss's damage at sector `s` (these fights are at a scale of 1). */
const scale = (s) => difficulty(s).damage * bossGrowth(s);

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

test('the first time its fire goes past your shield you are told so in the comms, once; with no shield up, never', () => {
  const told = (shield) => {
    const kit = gate({ seed: 6 }), { sim } = kit, said = [];
    const { events, landed } = attacked(kit, 'pinwheel', { watch({ act }) { if (act.mode !== 'set' && shield) Object.assign(sim.player.dmg, { shield: 1e4, shieldMax: 1e4 }); } });
    assert.ok(landed);
    for (const ev of events) if (ev.what === 'through') { const news = messageFor(ev, sim); assert.ok(!news?.centre); if (news) said.push(news.news); }
    return [events.filter((e) => e.what === 'through').length, said.length];
  };
  const [burnt, said] = told(true);
  assert.ok(burnt > 1 && said === 1, `${burnt} burns, told ${said} times`);
  assert.deepEqual(told(false), [0, 0]);
});

/** Let it choose for `seconds`: `each(sim, boss)` after every step. */
function left({ sim, boss }, seconds, each) {
  boss.ai.rest = 0;
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT, controls(sim, { throttle: 0, fire: true }));
    each(sim, boss, sim.drainEvents().filter((e) => e.type === 'greatgate'));
  }
}
/** Its fires still to come to `you`: a wall 140 past burns nobody there any more (the sim lets its next come at 150); its three cuts, which stand together, are one attack. */
const inTheAir = ({ ai }, you) => ai.fire.filter((f) => !f.gone).filter((f, i, all) => f.kind !== 'cut' || all.findIndex((o) => o.kind === 'cut') === i).filter((f) => f.kind !== 'wall' || f.t < FIRE.wall.warns || you.clone().sub(f.at).dot(new Vector3(0, 0, -1).applyQuaternion(f.turn)) + 140 > FIRE.wall.from + FIRE.wall.speed * (f.t - FIRE.wall.warns)).length;

for (const stage of [1, 2, 3]) test(`stage ${stage}: each of its attacks comes, never the same twice running, and never more than ${AT_ONCE[stage - 1]} in the air (but for a lid whoever it was for is out of, as it burns down)`, () => {
  const came = [];
  for (const seed of [3, 4]) {
    const kit = gate({ stage, seed }), own = [];
    let chained = false;
    left(kit, 110, (sim, boss, events) => {
      boss.dmg.hull = boss.dmg.hullMax * (stage === 1 ? 1 : BOSS_PHASES.greatgate[stage - 1].at); // (it stays in this stage, whatever you hit)
      for (const e of events) if (e.what === 'sign' && !(chained && e.kind === 'filled') && !(e.of === 'cuts' && boss.ai.act.many > 1)) own.push(e.of); // (the hollow barrel's eye taking light, and its second and third cuts, are that attack going on)
      chained = boss.ai.act?.chains === true;
      assert.ok(inTheAir(boss, sim.player.flight.position) <= AT_ONCE[stage - 1], `${boss.ai.fire.map((f) => `${f.of} ${f.t.toFixed(2)} of ${f.ends ?? ''}`)} at once`);
    });
    own.forEach((what, i) => assert.ok(i === 0 || own[i - 1] !== what, `the ${what} twice running`));
    came.push(...own);
  }
  assert.deepEqual([...new Set(came)].filter((w) => stage < 3 || w !== 'wall').sort(), Object.keys(ATTACKS).filter((w) => ATTACKS[w].likes[stage - 1] > 0.05).sort()); // (the wall comes in stage 3 for want of others only)
  assert.ok(came.length >= 2 * 7, `${came.length} in 220 s`);
});

test('it fires nothing while it changes, and what burnt from its body goes out as the change begins', () => {
  const kit = gate(), { sim, boss } = kit;
  let begun = false;
  attacked(kit, 'lid', { seconds: 14, watch({ act }) { if (act.mode === 'do' && act.t > 1 && !begun) { begun = true; sim.wearGate(2); } } });
  assert.ok(begun && boss.ai.change !== null && boss.ai.act === null && boss.ai.fire.length === 0);
  boss.ai.rest = 0;
  while (boss.ai.change !== null && boss.ai.change < changeOf(1) - 0.1) {
    sim.step(DT, controls(sim));
    assert.ok(boss.ai.act === null && boss.ai.fire.length === 0);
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

test('between its attacks its small guns fire, a pair at a time lit before it does; while an attack has its body none in stage 1, and from stage 2 as before and straighter', () => {
  for (const stage of [1, 2]) {
    const kit = gate({ stage, at: new Vector3(0, 0, -700) }), { boss } = kit, lit = [0, 0, 0];
    let goes = 0, through = 0;
    boss.ai.guns.forEach((g) => { g.t = 1; });
    left(kit, 60, (sim, b, events) => {
      boss.ai.rest = Math.max(boss.ai.rest, goes < 6 ? 1 : 0);
      boss.dmg.hull = boss.dmg.hullMax * BOSS_PHASES.greatgate[stage - 1].at; // (it stays in this stage, whatever you hit)
      const busy = boss.ai.act !== null && boss.ai.act.mode !== 'set';
      goes += events.filter((e) => e.what === 'gun').length;
      if (busy && boss.ai.act.mode === 'do') through += events.filter((e) => e.what === 'gun').length;
      boss.ai.guns.forEach((g, i) => {
        if (g.fired === 1 && lit[i] !== null) { assert.ok(lit[i] >= GUNS.lit - 3 * DT, `lit ${lit[i].toFixed(2)} s before it fired`); lit[i] = null; }
        if (g.fired === 0) lit[i] = g.lit > 0 ? (lit[i] ?? 0) + DT : 0;
      });
    });
    assert.ok(goes >= 6, `${goes} goes`);
    if (stage === 1) assert.equal(through, 0, 'a pair opened up in the middle of an attack'); else assert.ok(through >= 2, `${through} goes in the middle of an attack`);
  }
  const { sim, boss } = gate({ stage: 2, at: new Vector3(0, 0, -700) });
  sim.step(DT, controls(sim));
  sim.player.flight.velocity.setScalar(0);
  const wide = [false, true].map((busy) => {
    let most = 0;
    for (let k = 0; k < 40; k++) {
      Object.assign(boss.ai.guns[0], { t: 0, fired: 1, lit: 1 });
      stepGuns(boss, sim, 0, busy, { bolt(ship, from, dir) { most = Math.max(most, dir.angleTo(sim.player.flight.position.clone().sub(from))); }, emit() {} });
    }
    return most;
  });
  assert.ok(wide[0] > 0.02 && wide[1] < 0.5 * wide[0], `${wide.map((a) => a.toFixed(3))} off, between attacks and during one`);
});

test('from stage 2 its next attack is not long in coming, whatever it is, and one who flies straight at it cannot keep its door from beginning', () => {
  for (const stage of [2, 3]) {
    const kit = gate({ stage, seed: 6 });
    let waited = 0, signs = 0;
    kit.sim.plan.arena = BATTLE_ARENA_RADIUS; // (as large as its own sector: at the edge of a small one it could make no room)
    left(kit, 110, (sim, boss, events) => {
      boss.dmg.hull = boss.dmg.hullMax * BOSS_PHASES.greatgate[stage - 1].at;
      signs += events.filter((e) => e.what === 'sign').length;
      if (boss.ai.act === null || boss.ai.act.mode === 'set') waited += DT;
    });
    assert.ok(waited / signs < 4, `stage ${stage}: ${(waited / signs).toFixed(1)} s between them`);
  }
  for (const side of SIDES) {
    const kit = gate({ stage: 2, at: side.clone().multiplyScalar(600) }), to = new Vector3();
    kit.sim.plan.arena = BATTLE_ARENA_RADIUS;
    const r = attacked(kit, 'door', { hands: (boss) => flownBy(kit.sim, to.copy(boss.flight.position).sub(kit.sim.player.flight.position).normalize()) });
    assert.ok(r.began !== null && r.began < 6, `begun after ${r.began?.toFixed(1)} s`);
  }
});

test('its door shut behind you, its face goes out before it turns to its next', () => {
  const kit = gate({ stage: 2 }), { boss } = kit;
  let after = null, lit = null;
  attacked(kit, 'door', { watch({ act, t }) { if (act.fire && boss.ai.act !== act) after ??= t; if (act.fire && boss.ai.fire.includes(act.fire)) lit = t; } });
  assert.ok(lit !== null && after !== null && lit < after + 0.5, `lit till ${lit?.toFixed(1)}, done at ${after?.toFixed(1)}`);
});

test('what it meant to do next goes with its stage; the slot goes with the Hegemony ship\'s great guns', () => {
  const { sim, boss } = gate();
  boss.ai.next = 'lid';
  sim.wearGate(2);
  for (let t = 0; t < 1; t += DT) sim.step(DT, controls(sim));
  assert.equal(boss.ai.next, null);
  const two = gate({ stage: 2 }).boss;
  assert.ok(ATTACKS.slot.needs(two));
  for (const p of two.parts) if (p.role === 'gategun' && partOf(p).arc === HULLS[0]) p.alive = false;
  assert.ok(!ATTACKS.slot.needs(two));
});

test('the wingman a slot is for is told of it till it has burnt out', () => {
  let told = 0;
  for (const seed of [1, 2, 3, 4, 5, 6]) flyBoss({ boss: 'greatgate', number: 12, wing: 3, mates: 3, tier: 'regular', hands: 'average', seed, roster: seed, seconds: 60, level: 3, watch(sim) {
    const { boss } = sim;
    if (!boss?.alive) return;
    if (boss.ai.at === 1 && boss.ai.change === null) sim.wearGate(2, true);
    boss.dmg.hull = Math.max(boss.dmg.hull, (BOSS_PHASES.greatgate[2].at + 0.02) * boss.dmg.hullMax);
    if (!boss.ai.act) boss.ai.next = boss.ai.last === 'slot' ? 'wall' : 'slot'; // (one slot after another takes the mark of the last)
    for (const f of boss.ai.fire) if (f.kind === 'slot' && f.who.wing && f.who.alive && f.t < FIRE.slot.ends - 0.1) { told++; assert.ok(warned(boss, f.who, sim.time), `${f.t.toFixed(2)} s in`); }
  } });
  assert.ok(told > 60, `${told} steps`);
});

test('no attack but its door and its cartwheel, which go over you, takes it out of the sector, however near the edge you are and wherever you fly', () => {
  for (const what of ['lid', 'pinwheel', 'oldwar', 'wall']) {
    const { sim, boss } = gate({ stage: stageOf(what) }), room = 2600, edge = new Vector3(room - 60, 0, 0);
    sim.plan.arena = room;
    boss.flight.position.set(room - 900, 0, 0);
    sim.player.flight.position.copy(edge);
    const act = begin(boss, what, sim.player);
    let most = 0;
    for (let t = 0; t < 16 && boss.ai.act === act; t += DT) { sim.step(DT, controls(sim)); sim.player.flight.position.copy(edge); sim.player.flight.velocity.set(60, 0, 0); most = Math.max(most, boss.flight.position.length()); }
    assert.ok(most < 1.04 * room, `the ${what}: ${most.toFixed(0)} out`);
  }
});

test('with a wing along, some of its aimed attacks are for a squadmate, their sign on them; one for all never is', () => {
  let aimed = 0, mates = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const seen = new Set();
    flyBoss({ boss: 'greatgate', number: 12, hull: 'wayfarer', wing: 3, mates: 3, tier: 'regular', hands: 'average', seed, roster: seed, seconds: 100, level: 3, watch(sim) {
      const { boss } = sim, act = boss?.alive ? boss.ai.act : null;
      if (!act) return;
      boss.dmg.hull = Math.max(boss.dmg.hull, (BOSS_PHASES.greatgate[1].at + 0.02) * boss.dmg.hullMax);
      if (act.mode === 'set' || seen.has(act)) return;
      seen.add(act);
      assert.equal(act.fire.who, act.who);
      if (ATTACKS[act.what].all) return assert.equal(act.who, sim.player, act.what);
      aimed++;
      if (act.who !== sim.player) { mates++; assert.ok(sim.wing.includes(act.who)); }
    } });
  }
  assert.ok(aimed >= 13 && mates >= 3 && mates < aimed, `${mates} of ${aimed}`);
});

test('never two at once from behind you: with one of its fires behind you, no other begins there', () => {
  let begun = 0, back = 0;
  const nose = new Vector3(), to = new Vector3(), behind = (you, at) => nose.set(0, 0, -1).applyQuaternion(you.quaternion).dot(to.copy(at).sub(you.position)) < 0;
  for (const seed of [1, 2, 3, 4]) flyBoss({ boss: 'greatgate', arena: 2600, number: 12, wing: 0, mates: 0, tier: 'regular', hands: 'idle', seed, roster: seed, seconds: 110, level: 3, watch(sim, events) {
    const { boss, player } = sim;
    if (!boss?.alive) return;
    if (boss.ai.at === 1 && boss.ai.change === null) sim.wearGate(2, true);
    boss.dmg.hull = Math.max(boss.dmg.hull, (BOSS_PHASES.greatgate[2].at + 0.02) * boss.dmg.hullMax);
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
  let quiet = 0;
  pass(8, () => { quiet += attacking(boss) ? 0 : DT; });
  assert.ok(quiet > 0 && Math.abs(Math.min(mark, low + quiet * GATE.mends * full) - boss.dmg.hull) < 0.15 * GATE.mends * full, 'and none while it attacks');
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
