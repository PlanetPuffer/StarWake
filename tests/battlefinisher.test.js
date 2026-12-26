// The finishers in a fleet battle (the capital raid design, §6; sim/finisher.js): a capital whose bar is down is
// finished as a raid's is, by you, or by its foe's guns as the window closes; and its shields fail as it dies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { DT, controls } from './simkit.js';
import { battleSector, capitalsOf, fleetOf, fly, launched } from './battlekit.js';
import { breakPart, shootFinisher, standAt, typed } from './capitalkit.js';
import { CORE_WINDOW } from '../src/sim/capitalfight.js';
import { BREAKUP_TIME } from '../src/sim/capitalbreak.js';
import { open, raidMarks, shielded } from '../src/sim/capitalraid.js';
import { hullOf } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { LANE_TIME } from '../src/sim/broadside.js';
import { LAST_SHELLS, STRIKE_GAP, lanePoint } from '../src/sim/finisher.js';
import { createFinisherView } from '../src/render/finisher.js';
import { createShield, FALL_TIME } from '../src/render/shield.js';
import { battleBars, phaseLabel, raidSteps } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';

const AGAINST = { meridian: { side: 'hegemony', rival: 'compact' }, bastion: { side: 'compact', rival: 'hegemony' } };

/** Step `seconds`, the player held at `at` in `cap`'s frame (null: left alone), collecting every event. */
function hold(sim, cap, at, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    if (at) standAt(sim, cap, at);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A battle some seconds in, the capital of `design` (the rival's, or yours with `mine`) with its bar just down. */
function fallen(design, { mine = false, seed = 3 } = {}) {
  const { side, rival } = AGAINST[design], sim = battleSector({ seed, side: mine ? rival : side, rival: mine ? side : rival });
  launched(sim);
  fly(sim, 12);
  const cap = capitalsOf(sim)[mine ? 'ours' : 'theirs'], events = [];
  assert.equal(cap.design, design);
  cap.hullBar.hp = 1;
  assert.ok(fly(sim, 60, (e) => { events.push(e); return e.type === 'coreExposed'; }), 'its bar comes down');
  return { sim, cap, events, fin: sim.finisher };
}

test("the rival's bar at zero opens its finisher whatever its sections, for CORE_WINDOW; it holds still, and pays nothing yet", () => {
  assert.equal(CORE_WINDOW, 30);
  for (const [design, kind, n] of [['meridian', 'shells', 3], ['bastion', 'forge', 1]]) {
    const { sim, cap, events, fin } = fallen(design);
    assert.equal(cap.fallen.size, 0, 'no section down');
    assert.equal(cap.fall, fin);
    assert.equal(fin.kind, kind);
    assert.ok(fin.flown && fin.parts.length === n && fin.parts.every((p) => p.alive));
    assert.equal(typed(events, 'finisherOpen').length, 1);
    assert.equal(raidMarks(cap, sim.player.flight.position).length, n, 'only its finisher is marked');
    const at = cap.flight.position.clone(), turn = cap.flight.quaternion.clone();
    const later = hold(sim, cap, [700, 300, 0], 5);
    assert.ok(cap.flight.position.distanceTo(at) < 1e-6 && cap.flight.quaternion.angleTo(turn) < 1e-6, 'holds still');
    assert.ok(Math.abs(cap.core.left - (CORE_WINDOW - 5)) < 2 * DT, `${cap.core.left}`);
    assert.equal(typed(later, 'sectorClear').length + typed(later, 'battleOver').length + typed(later, 'gateOpen').length, 0);
  }
});

test('taken: yours, with the bonus paid once, by the clear; the fleet warps out, the gate opens and it breaks up', () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap } = fallen(design), score = sim.score;
    shootFinisher(sim, cap);
    const events = hold(sim, cap, null, BREAKUP_TIME + 1);
    assert.equal(cap.finishedBy, 'player');
    assert.deepEqual(typed(events, 'capitalDown').map((e) => [e.by, e.finisher]), [['player', sim.player.id]]);
    assert.equal(typed(events, 'shellTorn').length, design === 'meridian' ? 3 : 0);
    assert.equal(typed(events, 'capitalFinished').length, 0, 'a raid says and pays its own; here the clear does');
    assert.equal(typed(events, 'battleOver')[0].by, 'player');
    const [clear] = typed(events, 'sectorClear');
    assert.ok(clear.finished && sim.score - score >= clear.boss);
    assert.equal(typed(events, 'gateOpen').length, 1);
    assert.equal(typed(events, 'capitalBreak').length, 1);
    assert.ok(!cap.alive && cap.parts.every((p) => !p.alive), 'nothing left mounted');
    hold(sim, null, null, 12);
    assert.equal(fleetOf(sim, cap).length, 0, 'its fleet away');
  }
});

test("missed or left alone, your capital's guns end it as the window closes: a shell a second on each coupling, bow to stern; into the forge", () => {
  for (const at of [[700, 300, 0], [0, 6000, 0]]) {
    const { sim, cap } = fallen('meridian'), { ours } = capitalsOf(sim), left = cap.core.left;
    const before = hold(sim, cap, at, left - LAST_SHELLS + 0.1);
    assert.equal(ours.volley.shells.length, 3, 'their lanes glow, a shell each');
    ours.volley.shells.forEach((s, k) => {
      assert.ok(s.at >= LANE_TIME, `for ${s.at.toFixed(2)} s before it leaves`);
      assert.ok(Math.abs(s.at + s.travel - LAST_SHELLS - k * STRIKE_GAP) < 2 * DT, `landing ${s.at + s.travel} s on`);
    });
    before.push(...hold(sim, cap, at, LAST_SHELLS - 0.2));
    assert.equal(cap.finishedBy, null);
    const last = typed(before, 'broadside');
    assert.equal(last.length, 1, 'its last shells, once');
    assert.ok(last[0].last && last[0].id === ours.id && last[0].target === cap.id && last[0].shots.length === 3);
    const torn = [];
    for (let i = 0; i < 4 / DT; i++) {
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'shellTorn') torn.push([e.shell, i * DT]);
    }
    assert.deepEqual(torn.map(([r]) => r), [0, 1, 2]);
    assert.ok(Math.abs(torn[1][1] - torn[0][1] - STRIKE_GAP) < 2 * DT);
    assert.equal(cap.finishedBy, 'capital');
    assert.ok(cap.breakup.blasts[0].local.z < cap.breakup.blasts.at(-1).local.z, 'it breaks up behind them, bow to stern');
    const after = hold(sim, cap, null, BREAKUP_TIME);
    assert.ok(!cap.alive);
    assert.equal(sim.battleOver, 'won');
    assert.ok(sim.cleared && sim.gate);
    assert.equal(typed(after, 'capitalBreak').length, 1);
  }
  const { sim, cap } = fallen('bastion');
  const events = hold(sim, cap, [700, 300, 0], cap.core.left + 1);
  assert.equal(typed(events, 'broadside')[0].shots.length, 4);
  assert.equal(cap.finishedBy, 'capital');
  assert.equal(typed(events, 'sectorClear')[0].finished, false, 'no bonus');
});

test('finished by you first, its foe\'s last lanes go dark and what is still in a gun never leaves it', () => {
  const { sim, cap, fin } = fallen('meridian'), { ours } = capitalsOf(sim);
  hold(sim, cap, [0, 6000, 0], cap.core.left - LAST_SHELLS + 0.1);
  assert.ok(ours.volley.shells.every((s) => s.state === 'laid'));
  fin.finish('player');
  const events = hold(sim, cap, [0, 6000, 0], 1);
  assert.equal(ours.volley, null);
  assert.equal(typed(events, 'shellAway').length, 0);
});

test('a run left half done: the guns take only the couplings still standing', () => {
  const { sim, cap, fin } = fallen('meridian');
  standAt(sim, cap, [230, 0, 300]);
  const up = fin.parts[1].mount.up.clone();
  sim.projectiles.spawn({ pos: fin.parts[1].flight.position.clone().addScaledVector(up, fin.parts[1].radius + 4), vel: up.multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  hold(sim, cap, [700, 300, 0], 0.2);
  assert.deepEqual(fin.broken, [false, true, false]);
  const events = hold(sim, cap, [700, 300, 0], cap.core.left + STRIKE_GAP + 0.1);
  assert.deepEqual(typed(events, 'shellTorn').map((e) => e.shell), [0, 2]);
  assert.equal(cap.finishedBy, 'capital');
});

test('yours ends the same way, with nothing on it to shoot and nothing of it hurting you', () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap, events } = fallen(design, { mine: true }), { theirs } = capitalsOf(sim);
    assert.equal(sim.battleOver, 'lost');
    assert.equal(typed(events, 'finisherOpen').length, 0);
    assert.ok(!cap.fall.flown && cap.fall.parts.length === 0);
    const near = hold(sim, cap, design === 'meridian' ? lanePoint(cap.plan, cap.plan.shells[0].coupling.pos[2], new Vector3()).toArray() : [0, 100, 42], 5);
    assert.equal(typed(near, 'shellFlash').length + cap.fall.time, 0, 'no shell flashes and no flame rises');
    const seen = hold(sim, cap, [900, 300, 0], cap.core.left + 3 + BREAKUP_TIME);
    assert.ok(typed(seen, 'broadside').some((e) => e.last && e.id === theirs.id));
    assert.equal(typed(seen, 'shellTorn').length, design === 'meridian' ? 3 : 0);
    assert.equal(cap.finishedBy, 'capital');
    assert.ok(!cap.alive);
    assert.equal(sim.phase, 'battle', 'the fight goes on, by the warp hole');
    assert.ok(sim.gate.hole);
  }
});

test("its shields fail as its bar comes down, though their emitters stand: its parts open, its sleeve gone; yours too", () => {
  for (const mine of [false, true]) {
    const { side, rival } = AGAINST.meridian, sim = battleSector({ side: mine ? rival : side, rival: mine ? side : rival });
    launched(sim);
    fly(sim, 12);
    const cap = capitalsOf(sim)[mine ? 'ours' : 'theirs'], sleeve = createShield(cap);
    const shut = cap.parts.filter((p) => p.alive && shielded(p));
    assert.ok(shut.length > 0 && cap.shields.size > 0 && sleeve.mesh.visible, 'shut before');
    cap.hullBar.hp = 1;
    fly(sim, 60, (e) => e.type === 'coreExposed');
    const emitters = cap.parts.filter((p) => p.alive && p.role === 'emitter');
    assert.ok(emitters.length > 0, 'its emitters stand');
    assert.equal(cap.shields.size, 0);
    assert.ok(shut.every((p) => !shielded(p)) && shut.some((p) => p.alive && open(p)));
    sleeve.step(FALL_TIME + 0.1, 0);
    assert.equal(sleeve.mesh.visible, false, 'the sleeve goes with them');
    if (mine) continue;
    breakPart(sim, emitters[0]); // settled again as a part goes
    assert.ok(!emitters[0].alive && cap.shields.size === 0);
  }
});

/** One bolt of `owner`'s (by ship `source`) for 20 into the first part of `cap`'s finisher: the hull it cost. */
function boltAt(sim, cap, owner, source) {
  const p = cap.fall.parts[0], was = p.dmg.hull, up = p.mount.up.clone();
  sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.multiplyScalar(-400), damage: 20, owner, source, life: 1, radius: 0.6, side: sim.ship.side });
  sim.step(DT, controls(sim));
  return was - p.dmg.hull;
}

test("its couplings and forge take all of your fire, as in a raid, and none of anyone else's", () => {
  for (const design of ['meridian', 'bastion']) {
    const { sim, cap } = fallen(design);
    standAt(sim, cap, design === 'meridian' ? [230, 0, 300] : [0, 140, 0]);
    assert.ok(Math.abs(boltAt(sim, cap, 'player', -1) - 20) < 1e-6);
    const bomber = fleetOf(sim, capitalsOf(sim).ours).find((e) => e.bomber) ?? fleetOf(sim, capitalsOf(sim).ours)[0];
    assert.equal(boltAt(sim, cap, 'wing', bomber.id), 0);
    assert.equal(boltAt(sim, cap, 'enemy', bomber.id), 0);
  }
});

test('a shell torn off takes what stood on it, its emitters too', () => {
  const { sim, cap } = fallen('meridian');
  const own = hullOf({ solids: cap.plan.solids.filter((s) => s.piece === cap.plan.shells[0].piece) }).solids;
  const on = cap.parts.filter((p) => p.alive && own.some((s) => solidGap(s, p.mount.offset) < 1));
  assert.ok(on.some((p) => p.role === 'emitter') && on.some((p) => p.role === 'pdturret'));
  shootFinisher(sim, cap);
  hold(sim, cap, [700, 300, 0], 0.2);
  assert.ok(on.every((p) => !p.alive));
  assert.ok(on.every((p) => !messageFor({ type: 'explode', id: p.id, role: p.role }, sim)?.news), 'and says nothing of a section opened or lost');
});

test('the goal line, the line under it, the bars and the cards say it, one card at its opening', () => {
  const { sim, cap, events } = fallen('meridian');
  const goal = () => phaseLabel(sim, sim.battleStatus(), null);
  assert.equal(goal(), 'THE SHELL RUN · FOLLOW THE LIGHT · 0 OF 3');
  assert.match(raidSteps(null, sim.finisher)[0].text, /^YOUR GUNS FINISH IT IN 0:(29|30)$/);
  sim.finisher.run = 30; // a run begun: its clock is as long as the whole window, so the one below is the only one that counts
  assert.equal(goal(), 'THE SHELL RUN · 0 OF 3');
  sim.finisher.run = null;
  assert.match(battleBars(sim).theirs.state, /^CORE (29|30)s$/);
  const heads = events.map((e) => messageFor(e, sim)?.turn?.head).filter(Boolean);
  assert.deepEqual(heads.filter((h) => ['CORE EXPOSED', 'SHELLS OVERLOAD'].includes(h)), ['SHELLS OVERLOAD']);
  hold(sim, cap, [700, 300, 0], cap.core.left + 0.5);
  assert.equal(goal(), 'YOUR GUNS FINISH IT');
  assert.equal(battleBars(sim).theirs.state, 'BREAKING UP');
  assert.deepEqual(raidSteps(null, sim.finisher), []);
  const own = fallen('bastion', { mine: true });
  assert.equal(phaseLabel(own.sim, own.sim.battleStatus(), null), 'LEAVE BY THE WARP HOLE');
  assert.deepEqual(raidSteps(null, own.sim.finisher), []);
  assert.ok(own.events.map((e) => messageFor(e, own.sim)?.turn?.head).includes('CORE EXPOSED'));
});

test("the view shows the lane and halos only on one yours to take, the arcs on any ship whose rings are going", () => {
  const seen = (sim) => {
    const root = new Group(), view = createFinisherView(sim, root), ship = root.getObjectByName('finisher'), named = (n) => ship.getObjectByName(n);
    view.sync(DT, new Vector3());
    return { ship: ship.visible, lane: named('finisherlane').visible, arcs: named('finisherarcs').visible, columns: named('finishercolumns').visible, halos: root.getObjectByName('finisherhalos').visible ? root.getObjectByName('finisherhalos').count : 0 };
  };
  const rival = fallen('meridian');
  assert.deepEqual(seen(rival.sim), { ship: true, lane: true, arcs: true, columns: false, halos: 3 });
  hold(rival.sim, rival.cap, [700, 300, 0], rival.cap.core.left + 0.5);
  assert.deepEqual(seen(rival.sim), { ship: true, lane: false, arcs: true, columns: false, halos: 0 });
  assert.deepEqual(seen(fallen('meridian', { mine: true }).sim), { ship: true, lane: false, arcs: true, columns: false, halos: 0 });
  assert.deepEqual(seen(fallen('bastion').sim), { ship: true, lane: false, arcs: false, columns: true, halos: 1 });
  assert.equal(seen(fallen('bastion', { mine: true }).sim).columns, false);
});

test('the same seed ends the same way, and the debug skip takes an open finisher', () => {
  const run = () => {
    const { sim, cap } = fallen('meridian', { seed: 5 });
    const events = hold(sim, cap, [700, 300, 0], cap.core.left + 9);
    return JSON.stringify([sim.score, events.map((e) => e.type), sim.capitalWrecks.map((w) => w.flight.position.toArray())]);
  };
  assert.equal(run(), run());
  const { sim, cap } = fallen('meridian');
  sim.skipWave();
  assert.equal(cap.finishedBy, 'player');
});
