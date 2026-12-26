// A capital's broadside as you meet it (see src/sim/broadside.js and the fleet war design, §3): a lane glows for two
// seconds before its shell leaves, fixed in space once lit; a shell passing within ten of you hurts and throws you, once
// a broadside, and only down a lane that showed; it touches no other ship.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { createAbility } from '../src/sim/abilities.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { BROADSIDE_DAMAGE, BROADSIDE_EVERY } from '../src/sim/capitalfight.js';
import { hullGap, hullPoint } from '../src/sim/boss.js';
import { LANE_RADIUS, LANE_TIME, SHELL_DAMAGE, SHELL_THROW, inLane, lanePoint, shellAt, shellStrike } from '../src/sim/broadside.js';
import { bears, layOn, mainGuns } from '../src/sim/mainguns.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { broadsideWarning } from '../src/ui/hud.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const DEG = Math.PI / 180;
const typed = (events, type) => events.filter((e) => e.type === type);
const ALONG = new Quaternion();
const SETTLE = 15; // the two are at their fight's steady turn, round each other (s)

/** A Meridian (yours) and a Bastion broadside to broadside, armed, arrived and turning steadily round each other, both about to lay a broadside; you far above, out of it. */
function pair({ gap = 1100, seed = 5 } = {}) {
  const sim = openSpace(arena({}, {}, seed));
  sim.invincible = false;
  const ours = sim.warpCapital(new Vector3(-gap / 2, 0, -900), ALONG, 'meridian', { side: 'compact', hull: 1 });
  const theirs = sim.warpCapital(new Vector3(gap / 2, 0, -900), ALONG, 'bastion', { side: 'hegemony', hull: 1 });
  sim.player.flight.position.set(0, 900, 0);
  for (const c of [ours, theirs]) c.guns.reload = 60;
  run(sim, CAPITAL_ARRIVAL + SETTLE, () => controls(sim));
  for (const c of [ours, theirs]) c.guns.reload = LANE_TIME;
  sim.player.flight.position.set(0, 900, 0);
  return { sim, ours, theirs };
}

/** Steps `sim`, you held still at `at()` (null: left alone), until `until(events of the step)`, or `limit` s: every event, each with its time `t`. */
function hold(sim, at, until, limit = 12) {
  const events = [];
  for (let i = 0; i < limit / DT; i++) {
    const p = at?.();
    if (p) {
      sim.player.flight.position.copy(p);
      sim.player.flight.velocity.set(0, 0, 0);
    }
    sim.step(DT, controls(sim));
    const now = sim.drainEvents().map((e) => ({ ...e, t: sim.time }));
    events.push(...now);
    if (until(now)) return events;
  }
  return events;
}
const health = (sim) => sim.player.dmg.hull + sim.player.dmg.shield + (sim.player.dmg.armor ?? 0);

test('its events are registered', () => {
  for (const t of ['broadside', 'shellAway', 'shellStrike']) assert.ok(EVENT_TYPES.includes(t), t);
});

test('a main battery lies on the point of a rival nearest abeam of it, fires within its arc, and follows no rival its own ship hides', () => {
  const guns = Object.fromEntries(mainGuns(BASTION).map((g) => [g.name, g])), axis = new Vector3(0, 0, -1);
  const starboard = guns['main-shoulder-starboard'];
  const out = layOn(starboard, new Vector3(1100, 0, 0), axis);
  assert.ok(out.clear && out.follows && Math.abs(out.yaw + Math.atan2(starboard.fwd.x, -starboard.fwd.z) - 90 * DEG) < 25 * DEG);
  const hidden = layOn(starboard, new Vector3(-1100, 0, 0), axis);
  assert.ok(!hidden.clear && !hidden.follows, 'the citadel is in its way to port');
  for (const g of mainGuns(MERIDIAN)) {
    const lay = layOn(g, new Vector3(1100 * Math.sign(g.right.x || 1), 0, 0), axis);
    assert.equal(lay.clear, bears(g, lay.yaw, lay.elev));
  }
});

test('the lanes glow for LANE_TIME before the first shell leaves, one from every battery that bears, and the shells land together the broadside\'s damage', () => {
  const { sim, ours, theirs } = pair();
  let laid = null;
  const events = hold(sim, null, (now) => {
    if (ours.volley && laid === null) laid = sim.time;
    return typed(now, 'broadside').some((e) => e.id === ours.id);
  });
  const fired = typed(events, 'broadside').find((e) => e.id === ours.id);
  assert.ok(fired.t - laid >= LANE_TIME - 1e-6 && fired.t - laid < LANE_TIME + 2 * DT, `${fired.t - laid} s of glow`);
  const n = fired.shots.length;
  assert.ok(n >= 5, `${n} of the Meridian's six main batteries bear`);
  assert.equal(new Set(ours.volley.shells.map((s) => s.gun)).size, n, 'a shell each');
  const volley = ours.volley, before = theirs.hullBar.hp;
  assert.ok(volley.shells.every((s) => Math.abs(s.damage - BROADSIDE_DAMAGE / n) < 1e-9));
  const landed = typed(hold(sim, null, (now) => {
    for (const e of typed(now, 'broadsideHit')) assert.ok(Math.abs(hullGap(sim.capitals.find((c) => c.id === e.id), e.pos)) < 0.5, 'on the hull');
    return ours.volley !== volley;
  }), 'broadsideHit').filter((e) => e.from === ours.id);
  assert.equal(landed.length, n);
  assert.ok(Math.abs(before - theirs.hullBar.hp - BROADSIDE_DAMAGE) < 1e-6);
});

test('a lane does not move once it is lit, though its gun and its mark do; the shell flies down it and lands within a little of its end', () => {
  const { sim, ours, theirs } = pair();
  hold(sim, null, () => ours.volley !== null);
  const volley = ours.volley, was = volley.shells.map((s) => [s.from, s.mid, s.to].map((p) => p.toArray()));
  const events = hold(sim, () => new Vector3(0, 900, 0), () => ours.volley !== volley);
  assert.deepEqual(volley.shells.map((s) => [s.from, s.mid, s.to].map((p) => p.toArray())), was);
  const gun = mainGuns(MERIDIAN);
  for (const e of typed(events, 'broadsideHit').filter((h) => h.from === ours.id)) {
    const off = Math.min(...volley.shells.map((s) => s.to.distanceTo(e.pos)));
    assert.ok(off < LANE_RADIUS, `landed ${off.toFixed(1)} from its lane's end`);
  }
  for (const s of volley.shells) assert.ok(s.gun >= 0 && gun[s.gun]);
  assert.ok(theirs.hullBar.hp < theirs.hullBar.max);
});

test("a shell passing within LANE_RADIUS of you does SHELL_DAMAGE and throws you off its lane, once a broadside; its lane glowed round you for LANE_TIME", () => {
  const { sim, ours, theirs } = pair();
  theirs.guns.reload = 1e6;
  hold(sim, null, () => ours.volley !== null);
  const volley = ours.volley, since = sim.time, spot = lanePoint(volley.shells[0], 0.5, new Vector3()).add(new Vector3(0, LANE_RADIUS - 2, 0));
  const before = health(sim);
  let warned = null;
  const p = sim.player.flight;
  const events = hold(sim, () => spot, (now) => {
    if (warned === null && broadsideWarning(sim) === 'BROADSIDE') warned = sim.time;
    return typed(now, 'shellStrike').length > 0;
  });
  const [strike] = typed(events, 'shellStrike');
  assert.ok(strike, 'it is struck');
  assert.ok(warned - since < 2 * DT && strike.t - warned >= LANE_TIME, `warned ${(strike.t - warned).toFixed(2)} s before`);
  assert.ok(Math.abs(before - health(sim) - SHELL_DAMAGE) < 1e-6 && before > SHELL_DAMAGE, `${before - health(sim)} off`);
  assert.ok(p.velocity.y > SHELL_THROW * 0.6, `thrown up and out at ${p.velocity.y.toFixed(0)}`);
  const more = hold(sim, () => spot, () => ours.volley !== volley);
  assert.equal(typed(more, 'shellStrike').length, 0, 'once a broadside');
  assert.equal(broadsideWarning(sim), '');
});

test('just outside every lane nothing is said and nothing strikes', () => {
  const { sim, ours, theirs } = pair();
  theirs.guns.reload = 1e6;
  hold(sim, null, () => ours.volley !== null);
  const volley = ours.volley, spot = new Vector3();
  for (let up = 0; ; up += 5) if (!inLane(sim.capitals, lanePoint(volley.shells[0], 0.5, spot).setY(spot.y + up), sim.player.radius + 1)) break;
  const before = health(sim);
  const events = hold(sim, () => spot, () => {
    assert.equal(broadsideWarning(sim), '');
    return ours.volley !== volley;
  });
  assert.equal(typed(events, 'shellStrike').length, 0);
  assert.ok(health(sim) >= before);
});

test('no ship but you is touched: a wingman and an enemy in a lane fly on whole', () => {
  const { sim, ours, theirs } = pair();
  theirs.guns.reload = 1e6;
  const foe = sim.spawnEnemy('gunboat', new Vector3(0, 0, -900)), [mate] = landed(sim.callWing({ elite: false }));
  hold(sim, () => new Vector3(0, 900, 0), () => ours.volley !== null);
  const volley = ours.volley, ships = [foe, mate], was = ships.map((s) => s.dmg.hull + s.dmg.shield);
  let passed = 0;
  for (let i = 0; i < 600 && ours.volley === volley; i++) {
    ships.forEach((s, k) => s.flight.position.copy(lanePoint(volley.shells[k + 1], 0.5, new Vector3())));
    sim.player.flight.position.set(0, 900, 0);
    sim.step(DT, controls(sim));
    if (ships.some((s) => shellStrike([ours], s.flight.position))) passed++;
    volley.struck = false;
    sim.drainEvents();
  }
  assert.ok(passed > 0, 'shells passed them');
  ships.forEach((s, k) => assert.ok(s.alive && s.dmg.hull + s.dmg.shield >= was[k]));
});

test('a shell strikes to the very end of its lane', () => {
  const { sim, ours, theirs } = pair();
  theirs.guns.reload = 1e6;
  hold(sim, null, () => ours.volley !== null);
  const volley = ours.volley, [last] = volley.shells.slice(-1), way = last.to.clone().sub(last.mid).normalize();
  const side = new Vector3(0, 1, 0).addScaledVector(way, -way.y).normalize();
  const spot = last.to.clone().addScaledVector(side, LANE_RADIUS - 0.2);
  const alone = { ...volley, shells: [last] };
  let struck = false;
  hold(sim, null, () => {
    Object.assign(alone, { t: volley.t, step: volley.step, fired: volley.fired });
    struck ||= shellStrike([{ volley: ours.volley === volley ? alone : null }], spot) !== null;
    return ours.volley !== volley;
  });
  assert.ok(struck);
});

test('nothing strikes you docked, under a launch\'s guard, out of phase, arriving or down, and the broadside is not spent on you', () => {
  const spared = {
    'under guard': (p) => { p.guard = 1; },
    'out of phase': (p) => { p.ability = createAbility('phaseblink', 1); p.ability.active = 1; },
    arriving: (p) => { p.arrival = 1; },
    down: (p) => { p.alive = false; },
  };
  for (const [name, spare] of Object.entries({ none: null, ...spared })) {
    const { sim, ours, theirs } = pair();
    theirs.guns.reload = 1e6;
    hold(sim, null, () => ours.volley !== null);
    const volley = ours.volley, spot = lanePoint(volley.shells[0], 0.5, new Vector3());
    const events = hold(sim, () => { spare?.(sim.player); return spot; }, () => ours.volley !== volley);
    assert.equal(typed(events, 'shellStrike').length, spare ? 0 : 1, name);
    assert.equal(volley.struck, !spare, name);
  }
});

test('a broadside is called off, its lanes dark, when its capital or its mark falls before the first shell leaves', () => {
  const { sim, ours, theirs } = pair();
  hold(sim, null, () => ours.volley !== null && theirs.volley !== null);
  theirs.hullBar.hp = 0;
  const events = hold(sim, null, () => sim.time > 60, LANE_TIME + 0.5);
  assert.equal(ours.volley, null);
  assert.equal(theirs.volley, null);
  assert.equal(typed(events, 'broadside').length, 0);
});

test('once the first shell is away the broadside flies on, whoever falls, and strikes you still', () => {
  const { sim, ours, theirs } = pair();
  theirs.guns.reload = 1e6;
  hold(sim, null, (now) => typed(now, 'broadside').length > 0);
  const volley = ours.volley, spot = lanePoint(volley.shells.at(-1), 0.7, new Vector3());
  theirs.hullBar.hp = 0;
  const events = hold(sim, () => spot, () => ours.volley !== volley);
  assert.equal(typed(events, 'shellStrike').length, 1);
  assert.equal(typed(events, 'broadsideHit').length, 0, 'the fallen take no more');
});

test('a battery whose section falls before the first shell leaves never fires, and the rest carry its share', () => {
  const { sim, ours, theirs } = pair();
  hold(sim, null, () => ours.volley !== null);
  const laid = ours.volley.shells.length;
  ours.fallen.add(0);
  const was = theirs.hullBar.hp, volley = ours.volley;
  const fired = typed(hold(sim, null, (now) => typed(now, 'broadside').some((e) => e.id === ours.id)), 'broadside').find((e) => e.id === ours.id);
  assert.ok(fired.shots.length > 0 && fired.shots.length < laid, `${fired.shots.length} of the ${laid} laid`);
  assert.ok(volley.shells.every((s) => mainGuns(MERIDIAN)[s.gun].section !== 0));
  hold(sim, null, () => ours.volley !== volley);
  assert.ok(Math.abs(was - theirs.hullBar.hp - BROADSIDE_DAMAGE) < 1e-6);
});

test('the broadsides keep their beat: one every BROADSIDE_EVERY, warning and all', () => {
  const { sim, ours } = pair();
  const times = typed(hold(sim, () => new Vector3(0, 900, 0), () => false, BROADSIDE_EVERY * 2 + 3), 'broadside').filter((e) => e.id === ours.id).map((e) => e.t);
  assert.ok(times.length >= 3, `at ${times}`);
  times.slice(1).forEach((t, i) => assert.ok(Math.abs(t - times[i] - BROADSIDE_EVERY) < DT / 2, `${(t - times[i]).toFixed(3)} s apart`));
});

test('every lane of a battle shows LANE_TIME before its shell leaves and is flown by a shell drawn along it', () => {
  const { sim, ours, theirs } = pair();
  const seen = new Map(), p = new Vector3();
  for (let i = 0; i < 20 / DT; i++) {
    sim.step(DT, controls(sim));
    for (const c of [ours, theirs]) for (const s of c.volley?.shells ?? []) if (!seen.has(s)) seen.set(s, sim.time);
    for (const e of sim.drainEvents()) {
      if (e.type !== 'shellAway') continue;
      assert.ok(sim.time - seen.get(e.shell) >= LANE_TIME - 1e-6, 'its lane glowed first');
      const cap = sim.capitals.find((c) => c.id === e.id);
      lanePoint(e.shell, shellAt(cap.volley, e.shell), p);
      assert.ok(p.distanceTo(e.shell.from) < 12, 'it starts at its lane\'s end');
      const muzzle = mainGuns(cap.plan)[e.shell.gun], pivot = hullPoint(cap, muzzle.pivot, new Vector3());
      assert.ok(Math.abs(pivot.distanceTo(e.shell.from) - muzzle.length) < 4, 'at its muzzle');
    }
  }
  assert.ok(seen.size > 30);
});
