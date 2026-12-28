// The Gate's third stage (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, attacks 8 to 10): what is its own of the cartwheel, the
// rope and the cuts. That each hits who flies on and has its way out is gatewaysout.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { HORNS, POINTS, UNIT } from '../src/gen/warships/gate/rig.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { begin } from '../src/sim/gateattacks.js';
import { BOSS_PHASES, shipGap } from '../src/sim/boss.js';
import { changeOf } from '../src/sim/gatebody.js';
import { BURNS, CUT, FIRE, SHEETS, cutArm } from '../src/sim/gateshapes.js';
import { warned } from '../src/sim/bossquarry.js';
import { messageFor } from '../src/ui/messages.js';
import { flyBoss } from './bossquarrykit.js';
import { partOn, shootOff, shootOffInFlight, still } from './gatekit.js';
import { ATTACKS, attacked, gate } from './gateways.js';
import { inFire } from './gateout.js';
import { DT, controls } from './simkit.js';

const far = ({ near, far: most }) => (near + most) / 2;
const met = (what, more = {}) => gate({ stage: 3, at: new Vector3(0, 0, -far(ATTACKS[what])), ...more });
/** Point `name` of `boss`, in the world. */
const pointOf = (boss, name) => { const { on, at } = POINTS[name], f = boss.flight; return new Vector3(...at).applyMatrix4(boss.ai.stand[on]).multiplyScalar(UNIT).applyQuaternion(f.quaternion).add(f.position); };

test('the cuts: three slashes, a horn each, one after another; each leaves a sheet that stays where it was made, and each crosses the last', () => {
  const kit = met('cuts'), cuts = new Map(), stood = new Map(), horns = [];
  let together = 0, near = Infinity;
  const { events } = attacked(kit, 'cuts', { watch({ boss, act }) {
    const now = boss.ai.fire.filter((f) => f.kind === 'cut');
    for (const f of now) {
      if (!cuts.has(f)) { cuts.set(f, [f.at.clone(), f.turn.clone()]); horns.push(act.horn); }
      stood.set(f, f.at.distanceTo(cuts.get(f)[0]) + f.turn.angleTo(cuts.get(f)[1]));
      const v = f.t - FIRE.cut.warns;
      if (v > 0.2 && v < 0.32) near = Math.min(near, pointOf(boss, `point${horns[[...cuts.keys()].indexOf(f)]}`).distanceTo(f.at)); // how far out its point is as it goes by
    }
    together = Math.max(together, now.filter((f) => f.t > FIRE.cut.warns).length);
  } });
  assert.equal(cuts.size, 3);
  assert.deepEqual([...horns].sort(), [...HORNS]);
  assert.ok([...stood.values()].every((d) => d < 1e-6), 'a cut does not move');
  assert.ok(together >= 2, `${together} stand at once`);
  assert.ok(near > 600 && near < 900, `its point ${near.toFixed(0)} from the root`);
  const flat = [...cuts.values()].map(([, turn]) => new Vector3(0, 1, 0).applyQuaternion(turn));
  for (let i = 1; i < flat.length; i++) { const a = flat[i].angleTo(flat[i - 1]), off = Math.min(a, Math.PI - a); assert.ok(off > 0.5, `cut ${i} crosses the last at ${(off * 57.3).toFixed(0)} degrees`); }
  assert.equal(events.filter((e) => e.what === 'sign').length, 3, 'a sign for each');
});

test('its horn is drawn, and hit, where what it cuts is: the point of the slashing horn is on the edge of its sheet', () => {
  const kit = met('cuts');
  let looks = 0, f = null, horn = null;
  attacked(kit, 'cuts', { watch({ boss, act }) {
    if (!f && act.fire) [f, horn] = [act.fire, act.horn]; // its first
    const v = f ? f.t - FIRE.cut.warns : 0;
    if (v < 0.1 || v > 0.45) return;
    looks++;
    const p = inFire(f, pointOf(boss, `point${horn}`)), off = p.length() * (Math.asin(p.y / p.length()) - CUT.dish);
    assert.ok(Math.abs(off) < 90, `${off.toFixed(0)} off its sheet`);
  } });
  assert.ok(looks > 10);
});

test('the second of its cuts goes at a squadmate beside you, whose sign is told as theirs; the first and the last are yours', () => {
  const order = new Map(), told = [];
  for (const seed of [1, 2, 3]) {
    let k = 0;
    flyBoss({ boss: 'greatgate', number: 12, wing: 3, mates: 3, tier: 'regular', hands: 'average', seed, roster: seed, seconds: 60, level: 3, watch(sim, events) {
      const { boss, player } = sim;
      if (!boss?.alive) return;
      if (k++ === 0) sim.wearGate(3, true);
      boss.dmg.hull = Math.max(boss.dmg.hull, (BOSS_PHASES.greatgate[3].at + 0.02) * boss.dmg.hullMax);
      boss.ai.next = 'cuts';
      for (const e of events) if (e.type === 'greatgate' && e.what === 'sign') told.push(Boolean(e.mate));
      for (const f of boss.ai.fire) if (f.kind === 'cut' && !order.has(f)) order.set(f, { told: f.who === player || warned(boss, f.who, sim.time), n: boss.ai.act.many, mate: f.who !== player, near: f.who.flight.position.distanceTo(player.flight.position) });
    } });
  }
  const cuts = [...order.values()], theirs = cuts.filter((c) => c.mate);
  assert.ok(cuts.length >= 12 && theirs.length >= 2, `${theirs.length} of ${cuts.length} at a squadmate`);
  assert.ok(theirs.every((c) => c.n === 2 && c.near <= 701 && c.told));
  assert.equal(told.filter(Boolean).length, theirs.length);
});

test('a horn shot off slashes no more, and its spoke, its fan and its beam are gone', () => {
  const { sim, boss } = met('cuts');
  still(boss);
  sim.step(DT, controls(sim));
  shootOff(sim, boss, partOn(boss, 'gatehorn', 3));
  boss.ai.fly.hold = null;
  const act = begin(boss, 'cuts', sim.player);
  for (let t = 0; t < 20 && boss.ai.act === act; t += DT) { sim.step(DT, controls(sim)); assert.notEqual(act.horn, 3); }
  assert.equal(act.many, 2);
  const spokes = [true, true, true, false, true, true], r = 8;
  // Behind arc 3's horn, and along its beam, nothing burns any more.
  const [sheet] = SHEETS.rope, out = [0, 0, 0, 0, 0, 0], t = FIRE.rope.warns + 0.6;
  sheet.lay(7 / 14, 0.5, t, out, { spokes: null, deep: 900 });
  const p = new Vector3(...out.slice(0, 3));
  assert.equal(BURNS.rope({ t, deep: 900, spokes: null }, p, r), true);
  assert.equal(BURNS.rope({ t, deep: 900, spokes }, p, r), false);
  SHEETS.wheel[0].lay((3 * 13 + 6) / 77, 0.4, 2, out, { spokes: null });
  p.set(...out.slice(0, 3)).setZ(-FIRE.wheel.ahead);
  assert.equal(BURNS.wheel({ t: 2, ends: 9, spokes: null }, p, r), true);
  assert.equal(BURNS.wheel({ t: 2, ends: 9, spokes }, p, r), false);
});

test('a horn shot off in the middle of the cuts: it cuts no more, whether it waits its turn or winds back, and the next takes it over', () => {
  for (const which of ['waits', 'winds', 'swings']) {
    const { sim, boss } = met('cuts'), act = begin(boss, 'cuts', sim.player);
    let off = null, after = 0;
    for (let t = 0; t < 30 && boss.ai.act === act; t += DT) {
      sim.step(DT, controls(sim));
      if (off === null && act.mode === (which === 'swings' ? 'do' : 'tell') && act.t > (which === 'swings' ? -1 : 0.6)) {
        off = which !== 'waits' ? act.horn : HORNS.find((i) => act.horns.includes(i));
        shootOffInFlight(sim, boss, partOn(boss, 'gatehorn', off));
        after = act.many;
        continue;
      }
      if (off !== null && act.fire && boss.ai.fire.includes(act.fire) && (act.many > after || which !== 'waits')) assert.notEqual(act.horn, off, which);
    }
    assert.notEqual(boss.ai.act, act, 'and it is over');
    assert.ok(off !== null);
    assert.equal(act.many, which === 'waits' ? 2 : 3, `${which}: signs begun`);
  }
});

test('every horn shot off as the first winds back: no cut comes of it, and it is over at once', () => {
  const { sim, boss } = met('cuts'), act = begin(boss, 'cuts', sim.player);
  for (let t = 0; t < 20 && !(act.mode === 'tell' && act.t > 0.6); t += DT) sim.step(DT, controls(sim));
  for (const i of HORNS) shootOffInFlight(sim, boss, partOn(boss, 'gatehorn', i));
  for (let k = 0; k < 3; k++) sim.step(DT, controls(sim));
  assert.notEqual(boss.ai.act, act);
  assert.ok(!boss.ai.fire.some((f) => f.kind === 'cut'));
  assert.ok(boss.ai.body.lash.every((l) => l.fire === null));
});

test('a spoke shot off as it rolls over you has no fan any more', () => {
  const { sim, boss } = met('cartwheel'), act = begin(boss, 'cartwheel', sim.player);
  for (let t = 0; t < 20 && act.mode !== 'do'; t += DT) sim.step(DT, controls(sim));
  shootOffInFlight(sim, boss, partOn(boss, 'gatehorn', 3));
  for (let k = 0; k < 32; k++) sim.step(DT, controls(sim));
  assert.equal(act.fire.spokes[3], false);
});

test('at the very edge of the sector it still rolls over you and is done: nobody is out of its reach there', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { sim, boss } = gate({ stage: 3, seed }), a = seed * 1.1, edge = new Vector3(Math.cos(a), 0.2, Math.sin(a)).setLength(BATTLE_ARENA_RADIUS - 30);
    sim.plan.arena = BATTLE_ARENA_RADIUS;
    boss.flight.position.copy(edge).multiplyScalar(0.4);
    const act = begin(boss, 'cartwheel', sim.player);
    let signed = 0;
    for (let t = 0; t < 40 && boss.ai.act === act; t += DT) {
      sim.step(DT, controls(sim));
      sim.player.flight.position.copy(edge);
      sim.player.flight.velocity.setScalar(0);
      if (act.mode !== 'set') signed += DT;
    }
    assert.ok(act.mode === 'do' && signed < 7.5, `seed ${seed}: ${signed.toFixed(1)} s from its sign till it was over`);
  }
});

test('nobody is shoved along before it: whoever it rolls over, or draws off by, goes through it', () => {
  for (const [what, mode] of [['cartwheel', 'do'], ['cuts', 'set']]) for (let round = 0; round < 6; round += 1) {
    const { sim, boss } = met(what), act = begin(boss, what, sim.player), at = new Vector3(), way = new Vector3();
    let held = 0, longest = 0, put = false;
    for (let t = 0; t < 14 && boss.ai.act === act && !(mode === 'set' && act.mode !== 'set'); t += DT) {
      if (act.mode === mode && !put) { // right before an arc of its ring, on the way it goes
        put = true;
        at.set(480 * Math.cos(round), 480 * Math.sin(round), 0).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
        way.copy(mode === 'do' ? act.way : at.clone().sub(boss.flight.position).normalize());
        sim.player.flight.position.copy(at).addScaledVector(way, 150);
      }
      sim.step(DT, controls(sim, { throttle: 0 }));
      held = put && shipGap(boss, sim.player.flight.position) < 25 ? held + DT : 0;
      longest = Math.max(longest, held);
    }
    assert.ok(put && longest < 1.2, `${what}, ${round}: touched for ${longest.toFixed(1)} s`);
  }
});

test('too far off for its next attack it comes straight in, and stops where it is to begin it', () => {
  for (const [what, stage] of [['slot', 2], ['cuts', 3], ['millstones', 4]]) {
    const row = ATTACKS[what], { sim, boss } = gate({ stage, at: new Vector3(300, 200, -row.far - 700) }), act = begin(boss, what, sim.player), off = () => boss.flight.position.distanceTo(sim.player.flight.position);
    let t = 0;
    for (let was = off(); t < 9 && act.mode === 'set'; t += DT) {
      sim.step(DT, controls(sim, { throttle: 0 }));
      if (t > 0.5 && was > row.far) assert.ok(off() < was, `${what}: nearer all the while`);
      was = off();
    }
    assert.equal(act.mode, 'tell', what);
    assert.ok(t < 2.5 && off() > row.near - 30 && off() < row.far + 30, `${what}: ${off().toFixed(0)} off after ${t.toFixed(1)} s`);
  }
});

test('with next to nothing left to attack with it still attacks: with what it can, and its wall, which needs nothing', () => {
  const HORNLESS = [['gatehorn', 1], ['gatehorn', 3], ['gatehorn', 5], ['gatebow', 0]];
  for (const [gone, comes] of [[HORNLESS, ['cartwheel', 'wall']], [[...HORNLESS, ['gatebow', 2], ['gatebow', 4]], ['wall']]]) {
    const { sim, boss } = met('cuts');
    sim.plan.arena = BATTLE_ARENA_RADIUS;
    for (const [role, i] of gone) { const part = partOn(boss, role, i), gap = boss.ai.gaps[boss.parts.indexOf(part)]; gap.mended = true; shootOffInFlight(sim, boss, part); assert.equal(gap.state, 'gone'); }
    boss.ai.rest = 0;
    const came = [];
    for (let t = 0; t < 70; t += DT) {
      boss.dmg.hull = boss.dmg.hullMax * 0.6;
      sim.step(DT, controls(sim, { throttle: 0 }));
      for (const e of sim.drainEvents()) if (e.type === 'greatgate' && e.what === 'sign') came.push(e.of);
    }
    assert.ok(came.length >= 6, `${came}`);
    assert.deepEqual([...new Set(came)].sort(), comes);
  }
});

test('a horn home again in the middle of a roll or a rope lights no fan and no beam that nobody saw a sign of', () => {
  for (const what of ['cartwheel', 'rope']) {
    const { sim, boss } = met(what), n = boss.parts.indexOf(partOn(boss, 'gatehorn', 3)), gap = boss.ai.gaps[n];
    shootOffInFlight(sim, boss, boss.parts[n]);
    const act = begin(boss, what, sim.player);
    for (let t = 0; t < 20 && act.mode === 'set'; t += DT) { if (gap.stray) gap.stray.t = Math.min(gap.stray.t, 1); sim.step(DT, controls(sim)); }
    assert.equal(act.fire.spokes[3], false, what);
    Object.assign(gap, { state: 'whole', shut: 0, stray: null });
    for (let t = 0; t < 1.5 && boss.ai.act === act; t += DT) { sim.step(DT, controls(sim)); assert.equal(act.fire.spokes[3], false, what); }
  }
});

test('it changes in the middle of the cuts: its horns and ships swing on from where they are, and the horn that slashed is let go', () => {
  const { sim, boss } = met('cuts'), act = begin(boss, 'cuts', sim.player), { body } = boss.ai;
  for (let t = 0; t < 20 && !(act.many === 2 && act.mode === 'tell' && act.t > 0.3); t += DT) sim.step(DT, controls(sim));
  assert.ok(body.unfold < 0.4 && body.lash.some((l) => l.held > 0.5));
  sim.wearGate(4);
  let was = body.unfold;
  for (let t = 0; t < changeOf(3) - 0.2; t += DT) {
    sim.step(DT, controls(sim));
    assert.ok(body.unfold < was + 1e-6 && was - body.unfold < 0.05, `from ${was.toFixed(2)} to ${body.unfold.toFixed(2)} in a step`);
    was = body.unfold;
  }
  assert.ok(boss.ai.change !== null && body.lash.every((l) => l.held === 0));
});

test('a cut burns where it is drawn, once the horn has been by and no sooner; the horn itself twice as hard', () => {
  const at = (a) => cutArm(a, new Vector3()).multiplyScalar(600), t = FIRE.cut.warns + FIRE.cut.swing, side = new Vector3(0, 60, 0);
  assert.equal(BURNS.cut({ t: FIRE.cut.warns + 0.05 }, at(0), 8, DT), 0);
  let horn = 0;
  for (let u = FIRE.cut.warns; u < t; u += DT) if (BURNS.cut({ t: u }, at(0), 8, DT) === 1) horn++;
  assert.ok(horn >= 1 && horn <= 3, `${horn} steps`);
  assert.equal(BURNS.cut({ t: t + 1 }, at(0), 8, DT), 0.5);
  assert.equal(BURNS.cut({ t: t + 1 }, at(0).add(side), 8, DT), 0);
  assert.equal(BURNS.cut({ t: FIRE.cut.ends }, at(0), 8, DT), 0);
});

test('in the middle of the rope\'s waist nothing burns, all the while', () => {
  for (let t = 0; t < FIRE.rope.ends; t += 0.1) for (const r of [0, 150, 300]) for (let k = 0; k < 8; k++) assert.equal(BURNS.rope({ t, deep: 1100, spokes: null }, new Vector3(r * Math.cos(k), r * Math.sin(k), -1100), 12), false);
});

test('it draws its horns and ships in for the cuts, and swings them out again after', () => {
  const kit = met('cuts'), { sim, boss } = kit;
  let least = 1;
  attacked(kit, 'cuts', { watch: ({ boss: { ai } }) => { least = Math.min(least, ai.body.unfold); } });
  assert.ok(Math.abs(least - ATTACKS.cuts.folds) < 0.03, `${least}`);
  for (let t = 0; t < 2; t += DT) sim.step(DT, controls(sim));
  assert.equal(boss.ai.body.unfold, 1);
  assert.ok(boss.ai.body.lash.every((l) => l.held === 0 && l.fire === null), 'its horns at rest');
});

test('each of the three is named in the comms the first time, none of them in the centre', () => {
  for (const what of ['cartwheel', 'rope', 'cuts']) {
    const kit = met(what), { events } = attacked(kit, what), said = events.filter((e) => e.what === 'sign').map((e) => messageFor(e, kit.sim)).filter(Boolean);
    assert.equal(said.length, 1, what);
    assert.ok(said[0].news && !said[0].centre);
  }
});

test('every horn shot off as it gets into place for the cuts: it gives them up, and takes another attack', () => {
  const { sim, boss } = met('cuts');
  still(boss);
  sim.step(DT, controls(sim));
  for (const i of HORNS) shootOff(sim, boss, partOn(boss, 'gatehorn', i));
  const act = begin(boss, 'cuts', sim.player); // (chosen while it had one)
  Object.assign(boss.ai.body, { unfold: ATTACKS.cuts.folds });
  boss.ai.rest = 0;
  for (let t = 0; t < 4; t += DT) sim.step(DT, controls(sim));
  assert.ok(boss.ai.act !== act && !boss.ai.fire.some((f) => f.kind === 'cut'));
});
