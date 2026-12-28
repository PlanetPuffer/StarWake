// The breaking wreck, the last duel's first place (src/sim/starwakewreck.js): its pieces stand clear of each other, the Starwake sews every
// gap without touching one, its wound closes only unhurt, whoever is between two pieces as they shut is caught and whoever left is not, and it ends clean.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { hullGap } from '../src/sim/boss.js';
import { CORNERS, GAPS, NEEDLE, TEAR, WOUND, WRECK } from '../src/sim/starwakewreck.js';
import { throwArc } from '../src/sim/gatebody.js';
import { bring, still } from './gatekit.js';
import { DT, controls, landed } from './simkit.js';
import { starwakeSim } from './starwakekit.js';

/** The duel in the wreck, its pieces come, you still in the open corner and not to be hurt by its guns. */
function laid() {
  const sim = starwakeSim({ dark: false, answers: [] }), { wreck } = sim.starwake;
  sim.starwake.great.nextAt = wreck.needle.nextAt = Infinity;
  run(sim, WRECK.gathers + 0.2);
  return { sim, wreck, foe: sim.starwake.foe };
}
function run(sim, seconds, each = () => {}) {
  const events = [];
  for (let t = 0; t < seconds; t += DT) { each(t); sim.step(DT, controls(sim, { throttle: 0 })); events.push(...sim.drainEvents()); }
  return events;
}
const what = (events) => events.filter((e) => e.type === 'starwakeWreck').map((e) => e.what);
/** A place in the middle of gap `i`: `along` it, `over` it, from its middle; in the world. */
function inGap(wreck, i, along = 0, over = 0) {
  const g = GAPS[i], [a, b] = [g.a, g.b].map((c) => wreck.pieces.find((p) => p.corner === c)), p = a.home.clone().add(b.home).multiplyScalar(0.5).setComponent(g.across, 0);
  p.setComponent(g.along, p.getComponent(g.along) + along).setComponent(g.over, p.getComponent(g.over) + over);
  return p.applyQuaternion(wreck.turn).add(wreck.at);
}
/** You held in gap `i`, the ship by its end, and it sews; `off(t)` where in the gap you are, [along, over]. Its steps are given to `each`. */
function sews(i, { end = 1, off = () => [0, 0], each = () => {} } = {}) {
  const { sim, wreck, foe } = laid(), you = sim.player, n = wreck.needle;
  sim.invincible = true;
  const hold = () => { const t = n.mode === 'tight' ? n.t : 0; you.flight.position.copy(inGap(wreck, i, ...off(t))); you.flight.velocity.set(0, 0, 0); };
  hold();
  foe.flight.position.copy(inGap(wreck, i, end * (NEEDLE.long - 20), 0));
  n.nextAt = 0;
  const events = run(sim, 9, () => { hold(); if (n.mode !== 'none') n.nextAt = Infinity; each(sim, wreck, foe); });
  return { sim, wreck, events, n };
}

test('six pieces, each in a corner of its own, stand 100 and more apart as they turn', () => {
  const { sim, wreck } = laid(), at = new Vector3();
  assert.equal(wreck.pieces.length, 6);
  assert.equal(new Set(wreck.pieces.map((p) => p.corner)).size, 6);
  for (const p of wreck.pieces) assert.equal(CORNERS[p.corner].horn, p.o.arc % 2 === 1);
  let least = Infinity;
  for (let k = 0; k < 5; k++) {
    run(sim, 9, () => { sim.starwake.foe.dmg.hull = sim.starwake.foe.dmg.hullMax; sim.player.dmg.hull = sim.player.dmg.hullMax; });
    for (const { o } of wreck.pieces) for (const s of o.hull.solids) {
      at.copy(s.center).applyQuaternion(o.flight.quaternion).add(o.flight.position);
      for (const other of sim.solidHulls) if (other !== o) least = Math.min(least, hullGap(other, at) - Math.max(s.half.x ?? 0, s.half.y ?? 0, s.half.z ?? 0));
    }
  }
  assert.ok(least > 60, `nearest ${least.toFixed(0)}`);
});

test('it sews every gap from either end and touches no piece', () => {
  for (let i = 0; i < GAPS.length; i++) for (const end of [1, -1]) {
    let least = Infinity, sewn = false;
    const { events } = sews(i, { end, each: (sim, wreck, foe) => { if (!wreck.sewing) return; sewn = true; for (const h of sim.solidHulls) least = Math.min(least, hullGap(h, foe.flight.position)); } });
    assert.ok(sewn, `gap ${i} from ${end} is sewn`);
    assert.ok(least > 9, `gap ${i} from ${end}: ${least.toFixed(1)} from a piece`);
    assert.deepEqual(what(events).filter((w) => ['sews', 'tight', 'shut'].includes(w)), ['sews', 'tight', 'shut']);
  }
});

test('it does not sew where its way lies in a planet', () => {
  const { sim, wreck, foe } = laid(), n = wreck.needle, [planet] = sim.plan.planets, i = 0;
  const off = inGap(wreck, i, -100).sub(wreck.at); // the planet's edge lies in the gap, between you and its far end
  const by = new Vector3(...planet.pos).addScaledVector(off.clone().normalize(), planet.radius - 40).sub(off);
  for (const p of wreck.pieces) p.from.add(by).sub(wreck.at);
  wreck.at.copy(by);
  n.nextAt = 0;
  sim.player.flight.position.copy(inGap(wreck, i, 100));
  foe.flight.position.copy(inGap(wreck, i, NEEDLE.long - 20));
  assert.equal(wreck.needle.gap === null && n.mode, 'none');
  run(sim, 1, () => { sim.player.flight.position.copy(inGap(wreck, i, 100)); sim.player.flight.velocity.set(0, 0, 0); });
  assert.equal(n.mode, 'none');
});

test('whoever is between them as they shut is caught; up out of the gap they are not; nor at an end whose thread is cut', () => {
  assert.equal(sews(0).n.struck, true);
  assert.equal(sews(0, { off: (t) => [0, Math.min(200, t * 80)] }).n.struck, false, 'up and out, at a stock ship\'s boost and less');
  for (const end of [1, -1]) {
    let cut = 0;
    const { n } = sews(0, { end, off: () => [end * 200, 0], each: (sim, wreck) => { if (wreck.needle.mode === 'tight' && cut === 0) for (const k of [0, 1]) { cut++; sim.ordnance.kill(wreck.needle.knots[k].shell); } } });
    assert.equal(cut, 2);
    assert.equal(n.struck, false, `the end it began at, ${end}, stays open`);
  }
});

test('caught between them, your shield is crushed and stays down; the comms say so, once', () => {
  const { sim, wreck } = laid(), { dmg } = sim.player, n = wreck.needle, i = 0;
  dmg.hull = dmg.hullMax = 1e6;
  const hold = () => { sim.player.flight.position.copy(inGap(wreck, i)); sim.player.flight.velocity.set(0, 0, 0); if (n.mode !== 'none') n.nextAt = Infinity; };
  hold();
  sim.starwake.foe.flight.position.copy(inGap(wreck, i, NEEDLE.long - 20, 0));
  n.nextAt = 0;
  const words = [];
  for (let t = 0; t < 10 && !n.struck; t += DT) words.push(...run(sim, DT, hold));
  assert.ok(n.struck);
  words.push(...run(sim, NEEDLE.crushed - 0.5, () => { hold(); assert.equal(dmg.shield, 0); }));
  assert.equal(words.filter((e) => e.type === 'callout' && e.text.startsWith('They crushed')).length, 1);
});

test('its wound closes when nobody hits it, and any hit holds it', () => {
  const { sim, wreck, foe } = laid(), max = foe.dmg.hullMax;
  sim.invincible = true;
  foe.dmg.hull = 0.9 * max;
  wreck.still = 0;
  const far = () => { sim.player.flight.position.copy(wreck.at).addScaledVector(new Vector3(1, 1, 1).normalize().applyQuaternion(wreck.turn), 600); };
  assert.ok(what(run(sim, WOUND.after + 0.1, far)).includes('mends'));
  assert.ok(Math.abs(foe.dmg.hull - (0.9 + WOUND.back) * max) < 1);
  run(sim, WOUND.after - 1, far);
  assert.ok(wreck.closing > 0.7);
  sim.starwake.struck(1);
  assert.equal(wreck.closing, 0);
  foe.dmg.hull = 0.99 * max;
  run(sim, WOUND.after + 0.1, far);
  assert.equal(foe.dmg.hull, max);
});

test('at its mark it fires nothing, the jump is torn open, and nothing of the wreck is left', () => {
  const { sim, foe } = laid();
  foe.dmg.hull = WRECK.to * foe.dmg.hullMax;
  sim.starwake.gun.next = null;
  const events = run(sim, 0.5);
  assert.notEqual(sim.starwake.wreck.leaving, null);
  assert.ok(!sim.solidHulls.some((h) => h.piece), 'as they fly apart you may go through them');
  events.push(...run(sim, TEAR.through + 4));
  const told = what(events), from = events.findIndex((e) => e.what === 'tears'), to = events.findIndex((e) => e.type === 'starwakeJump' && e.what === 'in');
  assert.deepEqual(told.filter((w) => ['tears', 'in'].includes(w)), ['tears', 'in']);
  assert.ok(to > from && sim.starwake.jump, 'and you are both inside the jump');
  assert.ok(!events.slice(from, to).some((e) => e.type === 'shot' && e.id === foe.id));
  assert.equal(sim.gateWreck, null);
  assert.equal(sim.starwake.wreck, null);
  assert.equal(sim.solidHulls.length, 0);
  assert.equal(foe.hidden, false);
  assert.ok(foe.flight.position.distanceTo(sim.player.flight.position) < 700);
});

/** The whole last boss: a Gate fought to its `stage`, its warships `thrown` already, dies with you `at` from its middle, and the duel begins; `sim` as it does. */
function fromGate({ stage = 5, thrown = [], at = new Vector3(0, 0, -1100) } = {}) {
  const sim = starwakeSim({ dark: false, gate: true, answers: [] }), you = sim.player.flight, { foe } = sim.starwake;
  run(sim, 2);
  assert.ok(sim.starwake.waits && !sim.enemies.includes(foe) && sim.solidHulls.length === 0, 'it waits, and is nowhere');
  const boss = landed(sim.spawnBoss(you.position.clone().sub(at), 'greatgate')), held = () => { you.position.copy((sim.boss ?? sim.gateWreck).flight.position).add(at); you.velocity.set(0, 0, 0); };
  sim.invincible = true;
  still(boss);
  boss.ai.rest = Infinity;
  bring(sim, boss, Math.min(stage, 4));
  let id = 1e6;
  for (const i of thrown) throwArc(boss, i, { newId: () => id++, drop: (p) => { p.alive = false; } }).alive = false;
  if (stage === 5) bring(sim, boss, 5);
  boss.ai.whole = 'done'; // (it could not be killed as it changes)
  held();
  sim.drainEvents();
  sim.killAllEnemies();
  assert.equal(sim.boss, null);
  const events = [];
  for (let t = 0; t < 12 && sim.starwake.waits; t += DT) { held(); sim.step(DT, controls(sim, { throttle: 0 })); events.push(...sim.drainEvents()); }
  return { sim, foe, events, wreck: sim.starwake.wreck, held };
}

test('the duel waits till the Gate you fought stands broken open, and begins in what is left of it', () => {
  for (const [stage, thrown] of [[5, []], [4, [0]], [5, [2, 4]]]) {
    const { sim, foe, events, wreck } = fromGate({ stage, thrown });
    assert.equal(sim.starwake.waits, false);
    assert.equal(events.filter((e) => e.type === 'greatgate' && e.what === 'open').length, 1);
    assert.equal(sim.enemies.filter((e) => e === foe).length, 1);
    assert.ok(foe.flight.position.distanceTo(sim.gateWreck.flight.position) < 60, 'it comes out of its heart');
    assert.deepEqual(wreck.pieces.map((p) => p.o.arc).sort(), [0, 1, 2, 3, 4, 5].filter((i) => !thrown.includes(i)), 'the arcs that were left, and no other');
    assert.ok(sim.mission.elapsed < 0.1);
    const said = run(sim, WRECK.gathers + 1);
    assert.ok([...events, ...said].some((e) => e.type === 'callout' && e.text === 'Hold still.'));
  }
});

test('its pieces come round you from the Gate without touching you, wherever you stand', () => {
  for (const far of [600, 1100, 1900, 3200]) for (const way of [[0, 0, -1], [0, 0, 1], [1, 0, 0], [0.5, 0.7, 0.4], [-0.3, -0.8, 0.5]]) {
    const { sim, wreck } = fromGate({ at: new Vector3(...way).setLength(far) }), at = sim.player.flight.position.clone();
    let least = Infinity;
    for (const p of wreck.pieces) assert.equal(CORNERS[p.corner].horn, p.o.arc % 2 === 1, `${way} at ${far}: arc ${p.o.arc} in a corner of its kind`);
    run(sim, WRECK.gathers + 0.1, () => { sim.player.flight.position.copy(at); sim.player.flight.velocity.set(0, 0, 0); for (const { o } of wreck.pieces) least = Math.min(least, hullGap(o, at)); });
    assert.ok(least > 20, `${way} at ${far}: ${least.toFixed(0)}`);
    const off = at.distanceTo(wreck.at), heart = sim.gateWreck.flight.position;
    assert.ok(off < (far < 900 ? 200 : 900), `${way} at ${far}: their middle ${off.toFixed(0)} off`);
    assert.ok(Math.abs(heart.distanceTo(wreck.at) - Math.max(970, far - 780)) < 40, `${way} at ${far}: its heart ${heart.distanceTo(wreck.at).toFixed(0)} from their middle`);
  }
});

test('with every warship thrown, two of what is left stand where they can be sewn, and are', () => {
  for (const nth of [0, 1]) {
    const { sim, foe, wreck } = fromGate({ thrown: [0, 2, 4] }), n = wreck.needle;
    run(sim, WRECK.gathers);
    assert.equal(wreck.pieces.length, 3);
    const gaps = GAPS.map((_, i) => i).filter((i) => [GAPS[i].a, GAPS[i].b].every((c) => wreck.pieces.some((p) => p.corner === c)));
    assert.equal(gaps.length, 2);
    let least = Infinity;
    const hold = () => { sim.player.flight.position.copy(inGap(wreck, gaps[nth])); sim.player.flight.velocity.set(0, 0, 0); };
    hold();
    sim.starwake.great.nextAt = Infinity;
    foe.flight.position.copy(inGap(wreck, gaps[nth], NEEDLE.long - 20, 0));
    n.nextAt = 0;
    const told = what(run(sim, 10, () => { hold(); if (n.mode === 'none') return; n.nextAt = Infinity; if (wreck.sewing) for (const h of sim.solidHulls) least = Math.min(least, hullGap(h, foe.flight.position)); }));
    assert.ok(told.includes('sews') && told.includes('shut'), `gap ${gaps[nth]}: ${told}`);
    assert.ok(least > 9, `gap ${gaps[nth]}: ${least.toFixed(1)} from a piece`);
  }
});

/** Its hull at its mark, and it begins to tear the jump open. */
function leaves(sim) {
  sim.starwake.foe.dmg.hull = WRECK.to * sim.starwake.foe.dmg.hullMax;
  sim.starwake.gun.next = null;
  sim.invincible = false;
}
/** A planet of `radius`, `far` along your nose. */
function planet(sim, far, radius) {
  const you = sim.player.flight, pos = new Vector3(0, 0, -1).applyQuaternion(you.quaternion).multiplyScalar(far).add(you.position);
  sim.bodies.push({ kind: 'planet', pos, radius, harm: radius });
  return sim.bodies.at(-1);
}
const harm = (sim) => sim.player.dmg.hull + sim.player.dmg.shield;

test('a planet before you: the jump is torn open clear of it, and the way there costs nothing', () => {
  const { sim } = laid(), body = planet(sim, 400, 200), was = harm(sim);
  leaves(sim);
  let least = Infinity;
  run(sim, TEAR.through + 0.5, () => { const w = sim.starwake.wreck; if (w?.tear.open > 0) least = Math.min(least, w.tear.at.distanceTo(body.pos) - body.radius); });
  assert.ok(least > 40, `the tear stands ${least.toFixed(0)} off it`);
  assert.equal(harm(sim), was);
  assert.equal(sim.starwake.wreck, null);
});

test('drawn into the jump, nothing of the sector hurts you', () => {
  const { sim } = laid(), was = harm(sim);
  leaves(sim);
  run(sim, TEAR.draws + 0.05);
  const you = sim.player.flight.position, to = sim.starwake.wreck.tear.at;
  sim.bodies.push({ kind: 'planet', pos: you.clone().lerp(to, 0.5), radius: 60, harm: 60 }); // you had flown about since it opened
  run(sim, TEAR.through - TEAR.draws + 0.2);
  assert.equal(harm(sim), was);
});

test('as it leaves, its wound is no longer closing', () => {
  const { sim, wreck } = laid();
  wreck.still = WOUND.after - 1;
  leaves(sim);
  const events = run(sim, 0.3);
  assert.equal(wreck.closing, 0);
  assert.ok(!events.some((e) => e.type === 'callout' && /wound/i.test(e.text)));
});

test('J while the Gate is still to be fought leaves the sector to be fought', () => {
  const sim = starwakeSim({ dark: false, gate: true, answers: [] });
  run(sim, 1);
  sim.skipWave();
  run(sim, 0.2);
  assert.equal(sim.mission.done, false);
});

test('J in the wreck, sewing or leaving, clears the place', () => {
  for (const late of [false, true]) {
    const { sim } = late ? laid() : sews(0, { off: () => [0, 0] });
    if (late) { leaves(sim); run(sim, TEAR.through - 0.2); }
    sim.skipWave();
    run(sim, 0.1);
    assert.equal(sim.starwake.wreck, null);
    assert.equal(sim.solidHulls.length, 0);
    assert.equal(sim.starwake.dark, 0);
    assert.equal(sim.starwake.emptied, true, 'the sun and planets are gone from view as they are from the sector');
  }
});
