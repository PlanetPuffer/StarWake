// Two capital ships fighting (see src/sim/capitalfight.js and the fleet battles design, PR 2): each has a side and may
// carry a hull bar (off by default: then nothing hurts it, as before); two hostile armed capitals in range turn slowly
// to bring their flanks to bear and trade broadsides at one base rate, hurting only each other's bar; at zero the core
// is exposed for the player to finish, or the other's guns finish it; then it breaks up into solid sections.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { CAPITAL_ARRIVAL, CAPITAL_TURN, createCapital, stepCapital } from '../src/sim/capital.js';
import {
  BREAKUP_BLASTS, BREAKUP_TIME, BROADSIDE_DAMAGE, BROADSIDE_EVERY, BROADSIDE_GUNS, BROADSIDE_RANGE, CAPITAL_HULL, CORE_HP, CORE_WINDOW,
  GUN_FLOOR, HOLD_RANGE, MAX_CAPITALS, armHull, fightHeading,
} from '../src/sim/capitalfight.js';
import { HULK_FADE, HULK_LIFE, WRECK_CHUNKS } from '../src/sim/wreck.js';
import { hullGap, hullPoint } from '../src/sim/boss.js';
import { CAPITAL_PAINTS, MERIDIAN, capitalPaint } from '../src/gen/capitalplan.js';
import { EVENT_TYPES } from '../src/sim/world.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { DT, arena, controls, run } from './simkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const ALONG = new Quaternion(); // nose along -Z

/**
 * An arena with a capital of each of `sides`, `gap` apart across X (noses along -Z, so flank to flank), with hull bars
 * of `hull`, just arrived: their first step of the fight is the next.
 */
function pair({ sides = ['compact', 'hegemony'], hull = 1, gap = 1100, z = -900, seed = 5 } = {}) {
  const sim = arena({}, {}, seed);
  const caps = sides.map((side, i) => sim.warpCapital(new Vector3((i - 0.5) * gap, 0, z), ALONG, 'meridian', { side, hull }));
  run(sim, CAPITAL_ARRIVAL, () => controls(sim));
  assert.ok(caps.every((c) => c.arrival === 0));
  return { sim, caps };
}

test('two capitals can share a sector, each with a side; a third is refused', () => {
  assert.equal(MAX_CAPITALS, 2);
  const sim = arena();
  const a = sim.warpCapital(new Vector3(-600, 0, -900), ALONG);
  const b = sim.warpCapital(new Vector3(600, 0, -900), ALONG, 'meridian', { side: 'hegemony' });
  assert.ok(a && b);
  assert.equal(a.side, 'compact', "the Meridian's own side by default");
  assert.equal(b.side, 'hegemony');
  assert.equal(sim.warpCapital(new Vector3(0, 0, -2000), ALONG), null, 'a third');
  assert.deepEqual(sim.capitals, [a, b]);
});

test('its hull bar is off by default: no bar, nothing hurts it, as before', () => {
  const sim = arena();
  const cap = sim.warpCapital(new Vector3(0, 0, -900), ALONG);
  assert.equal(cap.hullBar, null);
  assert.equal(cap.dmg, undefined);
  const armed = sim.warpCapital(new Vector3(0, 0, 900), ALONG, 'meridian', { side: 'hegemony', hull: 0.25 });
  assert.deepEqual(armed.hullBar, { hp: CAPITAL_HULL * 0.25, max: CAPITAL_HULL });
  assert.equal(armed.dmg, undefined, 'a hull bar is not a ship\'s damage: no foe list, hurt or score code sees it');
});

test('the second capital is another Meridian carrier, painted for its side', () => {
  assert.equal(capitalPaint(MERIDIAN, 'compact'), MERIDIAN.colors);
  const heg = capitalPaint(MERIDIAN, 'hegemony');
  assert.equal(heg, CAPITAL_PAINTS.hegemony);
  assert.notEqual(heg.hull, MERIDIAN.colors.hull);
  for (const key of Object.keys(MERIDIAN.colors)) assert.equal(typeof heg[key], 'number', key);
  assert.equal(capitalPaint(MERIDIAN, 'bloom'), MERIDIAN.colors, 'a side with no capital paint of its own: the plan\'s');
  const { caps } = pair();
  assert.equal(caps[1].colors, CAPITAL_PAINTS.hegemony);
  assert.equal(caps[0].colors, MERIDIAN.colors);
});

test('the fight\'s events are registered', () => {
  for (const t of ['broadside', 'broadsideHit', 'coreExposed', 'coreHit', 'capitalDown', 'capitalBlast', 'capitalBreak', 'sectionGone']) {
    assert.ok(EVENT_TYPES.includes(t), t);
  }
});

/** How many bolts and missiles fly. */
function shotsInFlight(sim) {
  let n = 0;
  sim.projectiles.forEachActive(() => n++);
  sim.ordnance.forEachActive(() => n++);
  return n;
}
const lost = (cap) => cap.hullBar.max - cap.hullBar.hp;

test('with no hull bars two hostile capitals never fire, however near', () => {
  const sim = arena();
  sim.warpCapital(new Vector3(-500, 0, -900), ALONG, 'meridian', { side: 'compact' });
  sim.warpCapital(new Vector3(500, 0, -900), ALONG, 'meridian', { side: 'hegemony' });
  const events = run(sim, 20, () => controls(sim));
  assert.equal(typed(events, 'broadside').length, 0);
  assert.equal(typed(events, 'broadsideHit').length, 0);
});

test("two hostile armed capitals in range trade broadsides at one base rate, a few shells a volley, hurting only each other's bar", () => {
  const { sim, caps } = pair();
  const health = sim.player.dmg.hull + sim.player.dmg.shield;
  const inFlight = shotsInFlight(sim);
  const seconds = BROADSIDE_EVERY * 5 + 3;
  const events = run(sim, seconds, () => controls(sim));
  const volleys = typed(events, 'broadside');
  for (const cap of caps) {
    const own = volleys.filter((v) => v.id === cap.id);
    assert.equal(own.length, 6, `capital ${cap.id} fired ${own.length} broadsides in ${seconds} s`);
    for (const v of own) {
      assert.equal(v.target, caps.find((c) => c !== cap).id);
      assert.equal(v.shots.length, BROADSIDE_GUNS, 'a few large shells, not hundreds');
    }
  }
  const hits = typed(events, 'broadsideHit');
  for (const cap of caps) {
    const on = hits.filter((h) => h.id === cap.id);
    assert.equal(on.length, 6 * BROADSIDE_GUNS, 'every shell lands');
    assert.ok(Math.abs(lost(cap) - 6 * BROADSIDE_DAMAGE) < 1e-6, `capital ${cap.id} lost ${lost(cap)}`);
    assert.ok(on.every((h) => h.from !== cap.id));
  }
  assert.equal(lost(caps[0]), lost(caps[1]), 'the same base rate for both');
  assert.equal(shotsInFlight(sim), inFlight, 'its shells are no projectiles');
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, health, 'nothing else is hurt');
});

test("each shell flies from its gun to the foe's hull and lands on it, not short of it", () => {
  const { sim, caps } = pair();
  const byId = (id) => caps.find((c) => c.id === id);
  let shots = 0, hits = 0;
  for (let i = 0; i < (BROADSIDE_EVERY * 3 + 3) / DT; i++) { // measured as each comes, against the hull where it then is
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) {
      if (e.type === 'broadside') for (const s of e.shots) {
        shots++;
        assert.ok(Math.abs(hullGap(byId(e.target), s.to)) < 0.5, `a shot ends ${hullGap(byId(e.target), s.to).toFixed(1)} off the hull`);
      }
      if (e.type === 'broadsideHit') {
        hits++;
        assert.ok(Math.abs(hullGap(byId(e.id), e.pos)) < 0.5, `a hit ${hullGap(byId(e.id), e.pos).toFixed(1)} off the hull`);
      }
    }
  }
  assert.ok(shots >= 6 * BROADSIDE_GUNS && hits >= 6 * BROADSIDE_GUNS);
  const host = { hull: caps[0].hull, flight: { position: new Vector3(), quaternion: new Quaternion() } };
  for (const [, y, z] of MERIDIAN.guns) for (const shift of [-30, 0, 30]) {
    assert.ok(hullGap(host, new Vector3(0, y, z + shift)) < 0, `every aim point is inside its hull, so every line meets it (z ${z + shift})`);
  }
});

test("when both bars are down to one broadside, the first shell to land wins: a downed capital's shells land on nothing", () => {
  const { sim, caps } = pair({ hull: BROADSIDE_DAMAGE / CAPITAL_HULL });
  const events = run(sim, CORE_WINDOW + BREAKUP_TIME + 4, () => controls(sim));
  assert.equal(typed(events, 'coreExposed').length, 1, 'one core exposed');
  const down = typed(events, 'capitalDown');
  assert.equal(down.length, 1);
  assert.ok(sim.capitals.some((c) => c.id === down[0].finisher && c.hullBar.hp > 0), 'finished by a capital still standing');
});

test('capitals of one side, or out of range, never fire on each other', () => {
  const same = pair({ sides: ['compact', 'compact'] });
  assert.equal(typed(run(same.sim, 20, () => controls(same.sim)), 'broadside').length, 0, 'one side');
  const far = pair({ gap: BROADSIDE_RANGE + 600 });
  assert.equal(typed(run(far.sim, 5, () => controls(far.sim)), 'broadside').length, 0, 'out of range');
});

test('nose to nose their guns do not bear: they turn no faster than CAPITAL_TURN to bring a flank round, then fire', () => {
  const sim = arena();
  const a = sim.warpCapital(new Vector3(0, 0, 0), ALONG, 'meridian', { side: 'compact', hull: 1 });
  const b = sim.warpCapital(new Vector3(0, 0, -1200), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI), 'meridian', { side: 'hegemony', hull: 1 });
  run(sim, CAPITAL_ARRIVAL, () => controls(sim));
  const turns = [];
  const first = { [a.id]: null, [b.id]: null };
  let t = 0;
  for (let i = 0; i < 50 / DT; i++) {
    const was = [a.flight.quaternion.clone(), b.flight.quaternion.clone()];
    sim.step(DT, controls(sim));
    t += DT;
    turns.push(was[0].angleTo(a.flight.quaternion), was[1].angleTo(b.flight.quaternion));
    for (const v of typed(sim.drainEvents(), 'broadside')) first[v.id] ??= t;
  }
  assert.ok(Math.max(...turns) <= CAPITAL_TURN * DT + 1e-9, 'slowly');
  for (const id of [a.id, b.id]) {
    assert.ok(first[id] !== null, `capital ${id} brought its guns to bear`);
    assert.ok(first[id] > 20, `capital ${id} fired at ${first[id].toFixed(1)} s: not before it had turned`);
  }
});

test('they close slowly and hold the range broadside to broadside, never ramming', () => {
  const { sim, caps } = pair({ gap: BROADSIDE_RANGE - 100, z: 600 }); // room to crawl three minutes inside the arena
  const gaps = [];
  run(sim, 180, (i) => {
    if (i % 60 === 0) gaps.push(caps[0].flight.position.distanceTo(caps[1].flight.position));
    return controls(sim);
  });
  const end = gaps.at(-1);
  assert.ok(caps.every((c) => c.flight.position.length() < sim.plan.arena - 500), 'the edge never turned them');
  assert.ok(Math.min(...gaps) > HOLD_RANGE * 0.8, `as near as ${Math.min(...gaps).toFixed(0)}`);
  assert.ok(gaps[30] < BROADSIDE_RANGE - 200, `closing: ${gaps[30].toFixed(0)} apart after half a minute`);
  assert.ok(Math.abs(end - HOLD_RANGE) < 150, `${end.toFixed(0)} apart after three minutes`);
});

/** Points over `plan`'s solids' surfaces, in its own frame: each box's corners, each cylinder's and ring's rims. */
function surface(plan) {
  const out = [];
  for (const s of plan.solids) {
    if (s.type === 'box') {
      const turn = s.turn ?? new Quaternion();
      for (let i = 0; i < 8; i++) out.push(new Vector3(...s.half.map((h, k) => ((i >> k) & 1 ? h : -h))).applyQuaternion(turn).add(new Vector3(...s.center)));
    } else {
      for (let a = 0; a < 16; a++) for (const dz of [-s.half, s.half]) {
        const r = s.outer ?? s.radius, p = new Vector3(Math.cos((a * Math.PI) / 8) * r, Math.sin((a * Math.PI) / 8) * r, dz);
        out.push(s.turn ? p.applyQuaternion(s.turn).add(new Vector3(...s.center)) : p.add(new Vector3(...s.center)));
      }
    }
  }
  return out;
}

test("two fighting at a battle arena's edge turn back in without their hulls touching, each staying inside it", () => {
  const points = surface(MERIDIAN), p = new Vector3(), h = new Vector3();
  const yaw = (r) => new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r);
  // Flank to flank or end on, bound out across the arena, the outer one meeting the edge first; and as the debug
  // exchange warps them in, near the edge and heading out.
  for (const [a0, b0, turn] of [
    [[250, 0, -250], [250, 0, -1350], -Math.PI / 2], [[600, 0, -250], [600, 0, -1150], -Math.PI / 2],
    [[0, 0, -250], [0, 0, -1550], Math.PI / 4], [[-650, 0, 1700], [650, 0, 1700], Math.PI],
  ]) {
    const caps = [['compact', a0], ['hegemony', b0]].map(([side, at], i) => {
      const c = armHull(createCapital(i + 1, MERIDIAN, new Vector3(...at), yaw(turn), side));
      c.arrival = 0;
      return c;
    });
    let nearest = Infinity, farthest = 0, turnedBack = false;
    for (let i = 0; i < 600 * 20; i++) {
      for (const c of caps) stepCapital(c, 1 / 20, BATTLE_ARENA_RADIUS, fightHeading(c, caps, BATTLE_ARENA_RADIUS, h));
      if (i % 20) continue;
      for (const [c, other] of [caps, [...caps].reverse()]) for (const q of points) {
        hullPoint(c, q, p);
        farthest = Math.max(farthest, p.length());
        nearest = Math.min(nearest, hullGap(other, p));
      }
      turnedBack ||= caps.some((c) => c.flight.position.length() > BATTLE_ARENA_RADIUS - 800);
    }
    assert.ok(turnedBack, 'they reached the edge');
    assert.ok(nearest > 100, `from ${a0} and ${b0}: their hulls came within ${nearest.toFixed(0)}`);
    assert.ok(farthest < BATTLE_ARENA_RADIUS, `from ${a0} and ${b0}: a hull reached ${farthest.toFixed(0)} out`);
  }
});

/** The point `local` of `cap`'s own frame in the world. */
const at = (cap, local) => hullPoint(cap, new Vector3(...local), new Vector3());

/** A bolt of `owner` from `local` of `cap`'s frame along its `dir` (its frame's), `damage` strong. */
function boltAt(sim, cap, local, dir, owner, damage) {
  const vel = new Vector3(...dir).applyQuaternion(cap.flight.quaternion).multiplyScalar(900);
  sim.projectiles.spawn({ pos: at(cap, local), vel, damage, owner, life: 1, radius: 0.6 });
}

/**
 * A pair whose first capital's bar is down to one broadside's worth (so the second's first broadside exposes its core),
 * run until its core is exposed; the player parked well off, still.
 */
function exposed(seed = 5) {
  const { sim, caps } = pair({ seed });
  caps[0].hullBar.hp = BROADSIDE_DAMAGE;
  sim.player.flight.position.set(0, 400, 0);
  const events = [];
  for (let i = 0; i < 6 / DT && !caps[0].core; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  assert.ok(caps[0].core, 'its core is exposed');
  return { sim, caps, events };
}

test('at zero its core is exposed for CORE_WINDOW, and both capitals\' guns fall silent', () => {
  const { sim, caps, events } = exposed();
  const [down, up] = caps;
  assert.equal(down.hullBar.hp, 0);
  assert.deepEqual(typed(events, 'coreExposed').map((e) => e.id), [down.id]);
  assert.equal(down.core.hp, CORE_HP);
  assert.equal(down.core.left, CORE_WINDOW);
  assert.equal(down.core.foe, up.id, 'whose guns exposed it');
  assert.ok(CORE_WINDOW >= 10 && CORE_WINDOW <= 30, 'a short while');
  const later = run(sim, CORE_WINDOW - 1, () => controls(sim));
  assert.equal(typed(later, 'broadside').length, 0, 'nothing to fire at, and nothing to fire with');
  assert.ok(up.hullBar.hp > 0);
});

test("the player's fire on the exposed core finishes it, and says the player did", () => {
  const { sim, caps } = exposed();
  const [down] = caps;
  boltAt(sim, down, [-110, 0, 0], [1, 0, 0], 'enemy', 1e6); // an enemy's: nothing
  boltAt(sim, down, [110, 0, -310], [-1, 0, 0], 'player', 1e6); // the player's, on the fore block, far from the core: nothing
  let events = run(sim, 0.3, () => controls(sim));
  assert.equal(typed(events, 'coreHit').length, 0);
  assert.equal(down.core.hp, CORE_HP);
  boltAt(sim, down, [110, 0, 0], [-1, 0, 0], 'player', CORE_HP / 2); // on the hub
  events = run(sim, 0.3, () => controls(sim));
  assert.equal(typed(events, 'coreHit').length, 1);
  assert.equal(down.core.hp, CORE_HP / 2);
  assert.equal(down.finishedBy, null);
  boltAt(sim, down, [-110, 0, 4], [1, 0, 0], 'player', CORE_HP);
  events = run(sim, 0.3, () => controls(sim));
  const fall = typed(events, 'capitalDown');
  assert.equal(fall.length, 1);
  assert.equal(fall[0].id, down.id);
  assert.equal(fall[0].by, 'player');
  assert.equal(fall[0].finisher, sim.player.id);
  assert.equal(down.finishedBy, 'player');
});

test("before its bar is down the player's fire on the core does nothing", () => {
  const { sim, caps } = pair();
  const bar = caps[0].hullBar.hp;
  boltAt(sim, caps[0], [110, 0, 0], [-1, 0, 0], 'player', 1e6);
  const events = run(sim, 0.3, () => controls(sim));
  assert.equal(typed(events, 'coreHit').length, 0);
  assert.equal(caps[0].hullBar.hp, bar);
  assert.equal(caps[0].core, null);
});

test("a player's missile on the exposed core strikes it", () => {
  const { sim, caps } = exposed();
  const [down] = caps;
  const vel = new Vector3(0, -95, 0).applyQuaternion(down.flight.quaternion);
  sim.ordnance.spawn({ kind: 'missile', pos: at(down, [0, 90, 0]), vel, damage: 50, life: 6, turnRate: 0, speed: 95, target: null, targetId: -1, owner: 'player', source: -1 });
  const events = run(sim, 0.6, () => controls(sim));
  assert.equal(typed(events, 'coreHit').length, 1);
  assert.equal(down.core.hp, CORE_HP - 50);
});

test("the player's lance on the exposed core strikes it", () => {
  const sim = arena({ secondaries: [{ id: 'lance', level: 1 }, null, null] });
  const a = sim.warpCapital(new Vector3(-550, 0, -900), ALONG, 'meridian', { side: 'compact', hull: BROADSIDE_DAMAGE / CAPITAL_HULL });
  sim.warpCapital(new Vector3(550, 0, -900), ALONG, 'meridian', { side: 'hegemony', hull: 1 });
  run(sim, CAPITAL_ARRIVAL + 3, () => controls(sim));
  assert.ok(a.core);
  // Its middle ring shields the hub from straight abeam: in at a slant, between the ring and the bulkheads.
  const f = sim.player.flight, from = at(a, [-150, 0, 60]);
  const aim = { aimDir: at(a, [-60, 0, 0]).sub(from).normalize(), aimUp: new Vector3(0, 1, 0) };
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), aim.aimDir);
  const events = [];
  for (let i = 0; i < Math.round(1.3 / DT) + 1; i++) {
    f.position.copy(from);
    f.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, i < Math.round(1.3 / DT) ? { ...aim, secondary: true } : aim));
    events.push(...sim.drainEvents());
  }
  assert.ok(typed(events, 'beam').some((b) => b.owner === 'player'), 'the lance fired');
  assert.ok(typed(events, 'coreHit').length >= 1);
  assert.ok(a.core === null || a.core.hp < CORE_HP);
});

test('left unfinished for CORE_WINDOW, the guns that exposed it finish it, and say so', () => {
  const { sim, caps } = exposed();
  const [down, up] = caps;
  const events = run(sim, CORE_WINDOW + 0.1, () => controls(sim));
  const fall = typed(events, 'capitalDown');
  assert.equal(fall.length, 1);
  assert.equal(fall[0].by, 'capital');
  assert.equal(fall[0].finisher, up.id);
  assert.equal(down.finishedBy, 'capital');
});

/** An exposed pair whose first capital the player has just finished; returns the finishing step's events too. */
function finished(seed = 5) {
  const { sim, caps } = exposed(seed);
  boltAt(sim, caps[0], [110, 0, 0], [-1, 0, 0], 'player', CORE_HP);
  const events = run(sim, 0.2, () => controls(sim));
  assert.equal(caps[0].finishedBy, 'player');
  return { sim, caps, events };
}

test('once finished it breaks up: blasts from its core outward, then its hull splits into sections along its length', () => {
  const { sim, caps, events: first } = finished();
  const [down] = caps;
  const events = [...first, ...run(sim, BREAKUP_TIME + 0.1, () => controls(sim))];
  const blasts = typed(events, 'capitalBlast');
  assert.equal(blasts.length, BREAKUP_BLASTS);
  const core = typed(events, 'capitalDown')[0].pos, along = (b) => Math.abs(b.pos.clone().sub(core).dot(new Vector3(0, 0, 1).applyQuaternion(down.flight.quaternion)));
  assert.ok(blasts[0].pos.distanceTo(core) < 1, 'the first at its core');
  assert.ok(along(blasts.at(-1)) > MERIDIAN.length * 0.3, 'the last out toward an end');
  assert.ok(blasts.every((b) => b.size > 0));
  const split = typed(events, 'capitalBreak');
  assert.equal(split.length, 1);
  assert.equal(split[0].id, down.id);
  assert.ok(!sim.capitals.includes(down), 'the capital is gone…');
  assert.ok(sim.capitals.includes(caps[1]));
  const sections = sim.capitalWrecks;
  assert.ok(sections.length >= 3 && sections.length <= WRECK_CHUNKS.capital, `…into ${sections.length} sections`);
  assert.deepEqual(split[0].sections.map((s) => s.id), sections.map((s) => s.id));
  assert.equal(sections.reduce((n, s) => n + s.solids.length, 0), MERIDIAN.solids.length, 'every solid of its hull in one section');
  const ends = sections.map((s) => s.flight.position.clone().sub(down.flight.position).dot(new Vector3(0, 0, 1).applyQuaternion(down.flight.quaternion)));
  assert.ok(Math.max(...ends) - Math.min(...ends) > MERIDIAN.length * 0.5, 'laid along its length');
});

test('its sections are solid as drawn: a ship in one is pushed out, a bolt stops on one', () => {
  const { sim } = finished();
  run(sim, BREAKUP_TIME + 0.1, () => controls(sim));
  const s = sim.capitalWrecks.reduce((a, b) => (b.hull.reach > a.hull.reach ? b : a));
  const solid = s.solids.find((x) => x.type === 'box');
  const inside = at(s, solid.center);
  sim.player.flight.position.copy(inside);
  sim.player.flight.velocity.set(0, 0, 0);
  assert.ok(hullGap(s, inside) < 0);
  run(sim, DT * 3, () => controls(sim));
  assert.ok(hullGap(s, sim.player.flight.position) >= -1e-6, 'pushed out');
  sim.player.flight.position.set(0, 2000, 0);
  const from = inside.clone().add(new Vector3(0, 300, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -900, 0), damage: 10, owner: 'player', life: 1, radius: 0.6 });
  const before = shotsInFlight(sim);
  run(sim, 0.4, () => controls(sim));
  assert.equal(shotsInFlight(sim), before - 1, 'the bolt stopped on it');
});

test("its sections drift apart, tumble slowly, and are gone after a hulk's life, no longer solid over its last fade", () => {
  const { sim } = finished();
  const split = typed(run(sim, BREAKUP_TIME + 0.1, () => controls(sim)), 'capitalBreak')[0];
  const sections = [...sim.capitalWrecks];
  const spread = () => Math.max(...sections.map((s) => s.flight.position.distanceTo(sections[0].flight.position)));
  const at0 = spread(), q0 = sections.map((s) => s.flight.quaternion.clone());
  run(sim, 10, () => controls(sim));
  assert.ok(spread() > at0 + 20, `drifting apart: ${at0.toFixed(0)} → ${spread().toFixed(0)}`);
  sections.forEach((s, i) => {
    const turned = q0[i].angleTo(s.flight.quaternion);
    assert.ok(turned > 0 && turned < 1, `section ${s.id} tumbled ${turned.toFixed(2)} rad in 10 s`);
  });
  run(sim, HULK_LIFE.capital - 10 - HULK_FADE + 0.2, () => controls(sim));
  assert.ok(sim.capitalWrecks.length > 0 && sim.capitalWrecks.every((s) => !s.solid), 'fading: no longer solid');
  const gone = typed(run(sim, HULK_FADE, () => controls(sim)), 'sectionGone').map((e) => e.id);
  assert.deepEqual(gone.sort(), split.sections.map((s) => s.id).sort());
  assert.equal(sim.capitalWrecks.length, 0);
});

test('the exchange and the break-up are the same every run of a seed', () => {
  const trace = () => {
    const { sim, events } = finished(9);
    const all = [...events, ...run(sim, BREAKUP_TIME + 3, () => controls(sim))];
    return JSON.stringify(all.filter((e) => ['broadside', 'broadsideHit', 'capitalBlast', 'capitalBreak'].includes(e.type)).map((e) => ({ ...e, sections: e.sections?.map((s) => s.position) })))
      + JSON.stringify(sim.capitalWrecks.map((s) => [s.flight.position, s.flight.quaternion]));
  };
  assert.equal(trace(), trace());
});

test("each capital's guns scale by its own multiplier, which the battle will drive, never below the floor", () => {
  assert.equal(GUN_FLOOR, 0.5);
  const { sim, caps } = pair();
  caps[0].guns.scale = 1.6;
  caps[1].guns.scale = 0.1;
  run(sim, BROADSIDE_EVERY + 3, () => controls(sim));
  assert.ok(Math.abs(lost(caps[1]) - 2 * 1.6 * BROADSIDE_DAMAGE) < 1e-6, `the stronger guns took ${lost(caps[1])}`);
  assert.ok(Math.abs(lost(caps[0]) - 2 * GUN_FLOOR * BROADSIDE_DAMAGE) < 1e-6, `the weakened, at the floor, took ${lost(caps[0])}`);
});
