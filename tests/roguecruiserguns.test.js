// What the rogues' cruiser fights with (src/sim/roguecruiserguns.js; docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FINS, GUNS, NOSE_BORE, PARTS, PEAKS, PEAK_SWINGS, PRONGS, UNIT, boreOf, clear, muzzleAt, noseAt, noseClear, peakClear, prongEnd } from '../src/gen/roguecruiserplan.js';
import { createRng } from '../src/core/rng.js';
import { toLocal } from '../src/sim/boss.js';
import { BEAM, BOLT, COMBOS, FAN, FLOOR, GREAT, LIGHT, PRESSES, ROCKETS, ROW, SHOCK, SHOOTS_DOWN, SPIT, STAGES, VOLLEY, attacks, stageOf } from '../src/sim/roguecruiserguns.js';
import { FLASH, addLine, stepLines } from '../src/sim/lineshot.js';
import { squadronSim } from './handskit.js';
import { clean, knock, pilot } from './answerkit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const V = (...p) => new Vector3(...p);
/** The Hegemony's two stolen guns: off, for a test of the weapons of the others alone. */
const STEEL = ['gun 2', 'gun 4'];
/** Hard round to your right, at full speed. */
const TURNS = (sim) => ({ throttle: 1, aimDir: V(1, 0, 0).applyQuaternion(sim.player.flight.quaternion) });
/** It gliding open round you in sector `sector` (11: it has all its weapons there), `left` of its hull, `off` shot off it; `each(events, t)` after every step for `s` seconds. */
function fight({ sector = 11, seed = 5, wing = 0, capital = null, left = 1, off = [], s = 60, extra = {}, each = () => {}, hurt = false, empty = false }) {
  const sim = wing || capital ? squadronSim({ wing, seed, ...(capital && { capital }) }) : arena({}, {}, seed);
  sim.invincible = !hurt;
  if (empty) openSpace(sim);
  const c = sim.callRogueCruiser(sector);
  sim.step(DT, controls(sim, typeof extra === 'function' ? extra(sim) : extra));
  const seen = [];
  let open = 0, whole = false;
  for (let t = 0; t < s + open && t < 200; t += DT) {
    c.dmg.hull = left * c.dmg.hullMax;
    c.arms.fought = 0; // (held in the stage of its hull)
    sim.step(DT, controls(sim, typeof extra === 'function' ? extra(sim) : extra));
    let evs = sim.drainEvents();
    if (!open && c.fly.state === 'glide') {
      open = t;
      for (const name of off) { c.dmg.hull = c.dmg.hullMax; knock(sim, c, name); }
      whole = off.length > 0;
      if (whole) { sim.drainEvents(); evs = []; } // (nor is what it said till the last of them was off)
    }
    if (whole &&= c.arms.now.length > 0) continue; // (what it began as it opened, still whole, is none of this fight's)
    for (const e of evs) if (e.type === 'sheath' || e.type === 'lampBurn') seen.push({ ...e, t });
    each({ sim, c, evs, t });
  }
  return { sim, c, seen, warns: seen.filter((e) => e.what === 'warns') };
}

/** `ship` held at `at` in the cruiser's own frame, going `vel` in it. */
function holds(c, ship, at, vel = V()) {
  ship.flight.position.copy(at).applyQuaternion(c.flight.quaternion).add(c.flight.position);
  ship.flight.velocity.copy(vel).applyQuaternion(c.flight.quaternion);
}
/** All of you made whole again. */
function mends(sim) { for (const w of [sim.player, ...sim.wing]) if (w.alive) { w.dmg.hull = w.dmg.hullMax; w.dmg.shield = w.dmg.shieldMax; } }

/** A fight's attacks one by one: when each `begins` (its first warning) and `ends`, how long it still has to glide as it begins (`left`), whether it is at `you`, what is in it (`of`), when each of those first `struck`, and down which `lane` a volley did (the lanes before it had broken off). */
function rounds(o) {
  const all = [];
  let now = null;
  fight({ ...o, each(x) {
    o.each?.(x);
    const { arms } = x.c;
    if (now && now.n === arms.count) for (const a of now.parts) if (a.struck && !(a.name in now.struck)) {
      now.struck[a.name] = x.t;
      if (a.name === 'volley') now.lane = VOLLEY.indexOf(a.lines.find((l) => l.phase === 'burn')?.spec);
    }
    if (now && !arms.now.length) { now.ends = x.t; now = null; }
    if (!arms.now.length || now) return;
    now = { n: arms.count, parts: [...arms.now], of: arms.now.map((a) => a.name), begins: x.t, left: x.c.fly.stay - x.c.fly.since, you: arms.now[0].mark === x.sim.player, struck: {}, lane: 0, ends: null };
    all.push(now);
  } });
  return all.filter((r) => r.ends !== null);
}
/** When the warning of each of a round's was over: a volley's later lanes have the longer ones. */
const ended = (r) => Object.entries(r.struck).map(([name, t]) => t - (name === 'volley' ? VOLLEY[r.lane].hold - VOLLEY[0].hold : 0));

test('nothing it fires crosses its nose, its guns or its fins, however it lies and whatever is off it', () => {
  let shots = 0;
  const off = [[], ['fin 1'], ['fin 2', 'gun 2'], ['fin 3', 'gun 1'], ['prow']];
  off.forEach((gone, k) => fight({ seed: 11 + k, left: k % 2 ? 0.35 : 0.6, off: gone, s: 45, extra: k % 2 ? TURNS : {}, each({ sim, c }) {
    for (const l of sim.lines) {
      if (l.ship.mount?.host !== c) continue;
      shots++;
      const from = toLocal(c, l.from, V()).divideScalar(UNIT), to = toLocal(c, l.to, V()).divideScalar(UNIT), i = GUNS.findIndex((g) => g.name === l.ship.of), peak = PEAKS.findIndex((p) => p.name === l.ship.of);
      const pose = c.arms.pose, lies = l.spec.storm && l.spec.hold > BOLT.hold && l.phase !== 'follow'; // (the thread with a charge is let go of, and the point shuts behind it: the next test feels along it)
      assert.ok(lies || (peak >= 0 ? peakClear(peak, to, pose) : i < 0 ? noseClear(to, pose) : clear(i, to, pose)), `${l.ship.of} at ${to.toArray().map(Math.round)}`);
      const far = to.clone().sub(from).setLength(400).add(from);
      for (let f = 0; f < 3; f++) { // every fin stands behind where it leaves from, and it goes ahead
        if (c.gone.has(FINS[f].name)) continue;
        assert.ok(far.z < from.z && c.parts[f].mount.offset.z / UNIT > from.z, `ahead of the fins: ${l.ship.of} ${from.z} ${far.z} ${c.parts[f].mount.offset.z / UNIT}`);
      }
      assert.ok(l.spec.width <= (peak >= 0 ? PEAKS[peak].r : i < 0 ? NOSE_BORE : boreOf(i)) * UNIT + 1e-9, 'no wider than what it leaves');
    }
  } }));
  assert.ok(shots > 500, `${shots}`);
});

/** Whose each of its solids is: a round part has several. */
const OF = PARTS.flatMap((p) => (p.round ?? [p]).map(() => p.name));
/** How far `at` (in its own frame) is from the nearest of its solids as they stand now, but for `but`, and which that is. */
function fromSolids(c, at, but) {
  const p = V(), q = new Quaternion();
  let near = Infinity, on = null;
  assert.equal(c.hull.solids.length, OF.length);
  c.hull.solids.forEach((s, i) => {
    if (OF[i] === but || c.gone.has(OF[i])) return;
    p.copy(at).sub(s.center).applyQuaternion(q.copy(s.turn).invert());
    const far = Math.hypot(...['x', 'y', 'z'].map((k) => Math.max(0, Math.abs(p[k]) - s.half[k])));
    if (far < near) [near, on] = [far, OF[i]];
  });
  return { near, on };
}

/** Which of its guns `i` and `j` has its mouth nearer to `at` in the world. */
function mouth(c, at, i, j) {
  const p = toLocal(c, at, V()).divideScalar(UNIT);
  return p.distanceTo(muzzleAt(i, 0)) < p.distanceTo(muzzleAt(j, 0)) ? i : j;
}

test('no line, lightning, lamp, thorn, blob or rocket passes through any solid of it, felt for point by point, with each fin off and in every stage', () => {
  const seen = { line: 0, bolt: 0, thread: 0, lamp: 0, rowthorn: 0, rogueacid: 0, slug: 0, laneshell: 0, rocket: 0 }, off = [[], ['fin 1'], ['fin 2'], ['fin 3'], ['prow'], ['gun 1', 'gun 5'], ['gun 3', 'gun 6']];
  /** From `from` to `to` in the world, `half` as wide, out of its part `own`. */
  const passes = (c, what, from, to, half, own) => {
    const a = toLocal(c, from, V()), b = toLocal(c, to, V()), far = a.distanceTo(b), at = V();
    seen[what]++;
    for (let d = 0; d <= Math.min(far, 400); d += 3) {
      const { near, on } = fromSolids(c, at.lerpVectors(a, b, d / (far || 1)), own);
      assert.ok(on.startsWith('gun') ? near > 0 : near >= half, `${what} of ${own} is ${near.toFixed(2)} from ${on}, ${d} on its way`); // (a gun is round: the corners of its box stand out by more than any shot is wide)
    }
  };
  off.forEach((gone, k) => {
    const own = new Map(); // which gun each shot came from: the one whose mouth it is first seen by
    fight({ seed: 21 + k, wing: k % 2 ? 3 : 0, left: [1, 0.6, 0.3][k % 3], off: gone, s: k % 3 === 2 ? 150 : 45, extra: k % 2 ? TURNS : {}, each({ sim, c, evs, t }) {
      if (!c.alive) return;
      const lies = (l) => l.spec.storm && l.spec.hold > BOLT.hold;
      for (const l of sim.lines) if (l.ship.mount?.host === c && (t < 60 || l.spec.storm)) passes(c, lies(l) ? 'thread' : l.spec.storm ? 'bolt' : 'line', l.from, l.to, l.spec.width / 2, l.ship.of);
      if (t >= 60) return; // (on for a charge with the lightning, whose thread comes no sooner)
      for (const e of evs) if (e.type === 'lampBurn') passes(c, 'lamp', e.from, e.to, 0.5, GUNS[mouth(c, e.from, 0, 2)].name);
      sim.ordnance.forEachActive((o) => {
        if (o.source !== c.id) return;
        const id = `rocket ${o.index} ${o.serial}`;
        if (!own.has(id)) own.set(id, GUNS[mouth(c, o.prev, 1, 3)].name);
        if (!o.prev.equals(o.pos)) passes(c, 'rocket', o.prev, o.pos, boreOf(1) * UNIT / 2, own.get(id));
      });
      sim.projectiles.forEachActive((b) => {
        if (b.source !== c.id) return;
        const id = `${b.index} ${b.serial}`;
        if (!own.has(id)) {
          const i = ['slug', 'laneshell'].includes(b.kind) ? mouth(c, b.prev, 1, 3) : mouth(c, b.prev, 4, 5);
          assert.ok(b.radius <= boreOf(i) * UNIT);
          own.set(id, GUNS[i].name);
        }
        if (!b.prev.equals(b.pos)) passes(c, b.kind, b.prev, b.pos, b.radius, own.get(id)); // (a slug is born after the step's shots have flown)
      });
    } });
  });
  for (const [what, n] of Object.entries(seen)) assert.ok(what === 'lamp' || n > 100, `${what}: ${n}`);
});

test('the nose lets its lightning out between its parted prongs, no wider than the gap, and at nobody beside or behind it', () => {
  const at = noseAt(1, V()), ends = PRONGS.map((p) => prongEnd(p, 1, V()));
  assert.ok(NOSE_BORE > 0.2);
  for (const e of ends) assert.ok(Math.hypot(e.x - at.x, e.y - at.y) >= NOSE_BORE * 0.95, 'within them');
  assert.ok(noseClear(V(0, 0, -300)) && noseClear(V(60, 40, -300)) && !noseClear(V(300, 0, -60)) && !noseClear(V(0, 0, 200)));
  assert.ok(!noseClear(V(0, 0, -300), { act: 0.6, gone: [] }) && !noseClear(V(0, 0, -300), { act: 1, gone: ['prow'] }));
});

test('with most of its hull it does one thing at a time, with three and a half seconds between; then oftener and in twos; last only together', () => {
  for (const [left, stage] of [[1, 0], [0.6, 1], [0.3, 2]]) {
    const all = rounds({ seed: 7, left, s: 120 }), twos = all.filter((r) => r.of.length >= 2).length;
    assert.ok(all.length >= 8, `${all.length} attacks`);
    if (stage === 0) assert.equal(twos, 0);
    if (stage === 1) assert.ok(twos >= all.length * 0.3 && twos <= all.length * 0.6, `${twos} of ${all.length}`);
    if (stage === 2) assert.equal(twos, all.length);
    for (let i = 1; i < all.length; i++) {
      const rest = all[i].begins - all[i - 1].ends;
      assert.ok(rest >= STAGES[stage].rest[0] - 0.02, `it rests ${rest}`);
      if (stage === 0) assert.notEqual(all[i].of[0], all[i - 1].of[0], 'never twice running');
    }
  }
});

test('its stages come by time too: whole, in twos once it has fought 15 s, last only together from 40; its run in counts for nothing, nor does the time it is away', () => {
  assert.deepEqual(STAGES.map((g) => [g.from, g.above]), [[0, 0.7], [15, 0.4], [40, 0]]);
  const sim = openSpace(arena({}, {}, 7)), twos = [0, 0, 0], n = [0, 0, 0];
  sim.invincible = true;
  const c = sim.callRogueCruiser(11);
  let open = null, count = 0;
  for (let t = 0; t < 140; t += DT) {
    c.dmg.hull = c.dmg.hullMax;
    sim.step(DT, controls(sim, { throttle: 1, aimDir: V(Math.sin(t / 3), 0, -Math.cos(t / 3)) }));
    sim.drainEvents();
    if (c.fly.state === 'glide') open ??= t;
    if (open === null) assert.equal(c.arms.fought, 0, 'it is still running in');
    assert.equal(stageOf(c), c.arms.fought >= 40 ? 2 : c.arms.fought >= 15 ? 1 : 0);
    if (c.arms.count !== count) { count = c.arms.count; n[stageOf(c)]++; if (c.arms.last.includes(' ')) twos[stageOf(c)]++; }
    assert.ok(!c.fly.leaving && !c.fly.hurt, 'it leaves and tires by its hull alone');
  }
  assert.ok(open > 5, `open at ${open}`);
  assert.ok(n[0] >= 1 && twos[0] === 0 && twos[1] >= 1 && twos[1] < n[1] && n[2] >= 4 && twos[2] === n[2], `${twos} of ${n}`);
  c.arms.fought = 20;
  for (let t = 0; t < 3; t += DT) { holds(c, sim.player, V(0, 0, 1500)); sim.step(DT, controls(sim, {})); }
  assert.ok(c.arms.fought < 20 + 2 * DT, `it is away from you, and has fought ${c.arms.fought}`);
  c.arms.fought = 0;
  c.dmg.hull = 0.3 * c.dmg.hullMax;
  assert.equal(stageOf(c), 2, 'by its hull, whatever the time');
});

/** A whole cruiser's attacks at you, held in its first stage: each one's name and its rest before. `harm`: whether every one of them is to have hurt you, or none; as it falls out without. */
function pressed(seed, harm) {
  const sim = openSpace(arena({}, {}, seed)), all = [];
  sim.invincible = true;
  const c = sim.callRogueCruiser(11);
  if (harm !== undefined) Object.defineProperties(sim.hurtYou, { by: { get: () => (harm ? c.id : -1), set() {} }, at: { get: () => sim.time, set() {} } });
  let count = 0, over = null;
  for (let t = 0; t < 100; t += DT) {
    c.dmg.hull = c.dmg.hullMax;
    c.arms.fought = 0;
    sim.step(DT, controls(sim, { throttle: 1, aimDir: V(Math.sin(t / 3), 0, -Math.cos(t / 3)) }));
    sim.drainEvents();
    const { arms } = c;
    if (arms.count !== count) { count = arms.count; all.push({ key: arms.last, rest: over === null ? null : sim.time - over, glided: c.fly.since, after: arms.tried.slice(0, -1).map((o) => ({ ...o })) }); over = null; }
    else if (!arms.now.length) over ??= sim.time;
  }
  return all;
}

test('it presses whoever it does not hurt: two attacks at you without harm, and the next comes after the shortest rest and is neither of those', () => {
  assert.equal(PRESSES, 2);
  const again = (all) => all.filter((a, i) => i > 1 && a.key !== 'charge' && [all[i - 1].key, all[i - 2].key].includes(a.key)).length;
  let same = 0;
  for (const seed of [5, 7, 9]) {
    const dry = pressed(seed, false), wet = pressed(seed, true), soon = dry.slice(2).filter((a) => a.rest < FLOOR + 0.05);
    assert.ok(dry.every((a) => a.rest === null || a.rest >= FLOOR - 0.02), 'never sooner than you are given');
    assert.ok(dry[1].rest >= STAGES[0].rest[0] - 0.02, `one alone does not do it: ${dry[1].rest}`);
    assert.ok(soon.length >= 3 && soon.length >= dry.length * 0.3, `${soon.length} of ${dry.length}: ${dry.map((a) => a.rest?.toFixed(1))}`);
    assert.equal(again(dry), 0, `${dry.map((a) => a.key)}`);
    assert.ok(wet.every((a) => a.rest === null || a.rest >= STAGES[0].rest[0] - 0.02), `${wet.map((a) => a.rest?.toFixed(1))}`);
    same += again(wet);
  }
  assert.ok(same > 0, 'having hurt you it may do the last but one again');
});

test('what it lands on you is put down to the attack it came of', () => {
  const was = pressed(7).slice(1).map((a) => a.after.at(-1));
  assert.ok(was.some((o) => o.hurt) && was.some((o) => !o.hurt), `${was.map((o) => o.hurt)}`);
});

const LAST = [['you turn hard with a wing', TURNS, 3], ['you turn hard alone', TURNS, 0], ['you fly straight with a wing', {}, 3]].map(([who, extra, wing]) => ({ who, extra, wing, got: null }));
/** Its last stage against one way of LAST, flown once: every round of fifteen fights, and the `longest` it was idle with one of you near. */
function lasts(way) {
  if (way.got) return way.got;
  const { extra, wing } = way, all = [];
  let idle = 0, longest = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]) all.push(...rounds({ seed, left: 0.3, s: 160, extra, wing, each({ sim, c }) {
    mends(sim);
    const near = [sim.player, ...sim.wing].some((w) => w.alive && w.flight.position.distanceTo(c.flight.position) < ROW.reach);
    idle = c.fly.state === 'glide' && !c.arms.now.length && near ? idle + DT : 0;
    longest = Math.max(longest, idle);
  } }));
  return (way.got = { all, longest });
}
for (const way of LAST) test(`under two fifths of its hull it strikes only with two or three together, all of nearly every such, and is never long idle: ${way.who}`, () => {
  const by = {}, { all, longest } = lasts(way);
  for (const r of all) {
    const at = ended(r), two = (by[r.of.join(' ')] ??= { all: 0, both: 0 });
    assert.ok(COMBOS.some((o) => o.parts.join() === r.of.join()), `${r.of}`);
    two.all++;
    if (at.length === r.of.length) two.both++;
    assert.ok(Math.max(...at) - Math.min(...at) < 0.2 || at.length < 2, `${r.of}: ${at}`); // (a blob whose way is not clear waits for the next)
  }
  assert.deepEqual(Object.keys(by).sort(), COMBOS.map((o) => o.parts.join(' ')).sort());
  for (const [two, n] of Object.entries(by)) assert.ok(n.all >= 10 && (two === 'charge lightning' || n.both >= 0.85 * n.all), `${two}: both of ${n.both} in ${n.all}`); // (that one is the next test's)
  assert.ok(longest < 6.2, `idle for ${longest}`);
});

// Two in three, not nearly every one: it is over two seconds from the choice of a charge till its beams light, and by then a mark that came on is so
// near that the ship bears off from it first. Judged by where they will be when the beams light, it was no better (15 of 18 and 12 of 16, where this has 15 of 18 and 10 of 14).
test('of a charge and the lightning together both come at least two times in three, and the lightning whenever the point can lay it beside them', () => {
  const all = LAST.flatMap((way) => lasts(way).all).filter((r) => r.of.includes('charge')), both = all.filter((r) => ended(r).length === 2).length, none = all.filter((r) => !('lightning' in r.struck));
  const says = `both in ${both} of ${all.length}, no lightning in ${none.length}`;
  assert.ok(all.length >= 40 && both >= (2 / 3) * all.length, says);
  const never = none.filter((r) => !r.parts.find((a) => a.name === 'lightning').strays); // (one that strays is never laid on the other side of them: see the thread's own test)
  assert.ok(never.every((r) => !r.parts.find((a) => a.name === 'lightning').begun) && never.length <= 0.05 * all.length, `${says}, ${never.length} never begun`); // its point not once on them in the time it has to begin
});

test('it begins nothing that it has not the time to end before it glides no more', () => {
  const rows = attacks({});
  let n = 0;
  for (const left of [1, 0.6, 0.3]) for (const seed of [1, 2]) for (const r of rounds({ seed, left, s: 90, extra: TURNS })) {
    n++;
    const tells = Math.max(...r.of.map((k) => rows[k].tell)), needs = r.of.includes('charge') ? tells - rows.charge.tell : tells + Math.max(...r.of.map((k) => rows[k].lasts)); // (a charge ends the glide itself)
    assert.ok(r.left >= needs - DT, `${r.of} with ${r.left} s left`);
  }
  assert.ok(n > 40, `${n}`);
});

test('a mark whose way ahead is past its gun is thrown a row with less lead, not none', () => {
  const rows = [];
  fight({ seed: 3, s: 60, off: ['prow', 'gun 1', 'gun 3', ...STEEL], each({ sim, c, evs }) {
    holds(c, sim.player, V(Math.sin(0.3), 0, -Math.cos(0.3)).multiplyScalar(300), V(150, 0, 0));
    for (const e of evs) if (e.what === 'thorns') rows.push(e.thrown);
  } });
  assert.ok(rows.length >= 3 && rows.every((n) => n > ROW.count / 2), `${rows}`);
});

test('a row held where it last lay, its mark gone close behind the ship, comes no faster for that', () => {
  let rows = 0;
  fight({ seed: 3, s: 90, off: ['prow', 'gun 1', 'gun 3', ...STEEL], each({ sim, c, evs }) {
    const { row } = c.arms;
    if (evs.some((e) => e.what === 'thorns')) { rows++; assert.ok(row.flies >= Math.min(ROW.flies, row.at.distanceTo(c.flight.position) / ROW.speed) - 0.05, `${row.flies} s`); }
    holds(c, sim.player, row.fill > 0 ? V(0, 60, 60) : V(0, 0, -300));
  } });
  assert.ok(rows >= 3, `${rows}`);
});

test('the whole of a row is clear of it from its first light until it is thrown, wherever its mark goes meanwhile', () => {
  let laid = 0, held = 0;
  const thrown = [];
  const at = V(), out = V();
  for (const [seed, round] of [[3, 0.4], [4, 1.9], [5, 3.5], [6, 5]]) fight({ seed, s: 90, off: ['gun 2', 'gun 4'], each({ sim, c, evs }) {
    const { row, pose } = c.arms;
    for (const e of evs) if (e.what === 'thorns') thrown.push(e.thrown);
    if (row.fill > 0 && !evs.some((e) => e.what === 'thorns')) {
      laid++;
      if (row.at.distanceTo(sim.player.flight.position) > 60) held++;
      for (let k = 0; k < ROW.count; k++) for (const wide of [1, ROW.spread]) {
        toLocal(c, at.copy(row.at).addScaledVector(row.across, (k / (ROW.count - 1) - 0.5) * ROW.wide * wide), out).divideScalar(UNIT);
        assert.ok(clear(row.gun, out, pose), `seed ${seed}, ${(100 * row.fill).toFixed(0)} in 100 lit: thorn ${k + 1} of gun ${row.gun + 1}'s, ${wide} wide, at ${out.toArray().map(Math.round)}`);
      }
    }
    const off = row.fill > 0 ? row.fill * 0.8 : 0; // (straight ahead till a row begins, then out of its swing)
    holds(c, sim.player, V(Math.cos(round) * Math.sin(off), Math.sin(round) * Math.sin(off), -Math.cos(off)).multiplyScalar(300));
  } });
  assert.ok(laid > 200 && held > 20, `${laid} steps, ${held} of them held back`);
  assert.ok(thrown.length > 5 && thrown.every((n) => n === ROW.count), `${thrown}`);
  // and with a wing, all you flying on: nine still when it is thrown, after lying still while the ship flies on
  thrown.length = 0;
  for (const [sector, seed] of [[8, 10], [8, 12], [12, 12]]) fight({ sector, seed, wing: 3, s: 150, extra: { throttle: 1 }, each({ evs }) { for (const e of evs) if (e.what === 'thorns') thrown.push(e.thrown); } });
  assert.ok(thrown.length > 8 && thrown.every((n) => n === ROW.count), `${thrown}`);
});

test('the lightning broken off by distance, what it was begun with goes on', () => {
  let was = null, broken = 0;
  const all = rounds({ seed: 5, left: 0.3, s: 160, each({ sim, c }) {
    const follows = sim.lines.some((l) => l.ship.mount?.host === c && l.spec.storm && l.phase === 'follow'), p = sim.player.flight.position;
    if (follows && !was) { was = p.clone(); broken++; holds(c, sim.player, V(0, 0, -BOLT.reach - 60)); }
    else if (was) { p.copy(was); was = null; }
  } }).filter((r) => r.of.includes('lightning'));
  assert.ok(broken >= 3 && all.length >= 3);
  for (const r of all) assert.deepEqual(Object.keys(r.struck).filter((n) => n !== 'charge'), r.of.filter((n) => n !== 'lightning' && n !== 'charge'));
  const charges = all.filter((r) => r.of.includes('charge')); // (one in three bears off before its beams light: see the test of the two)
  assert.ok(charges.every((r) => r.parts.find((a) => a.name === 'charge').begun) && charges.some((r) => r.struck.charge), `${charges.length} charges`);
});

test('no two of it within reach: it does one alone while it has over two fifths of its hull, and nothing under that', () => {
  const far = (left) => rounds({ seed: 4, left, s: 60, off: STEEL, each: ({ sim, c }) => holds(c, sim.player, V(0, 0, -720)) });
  const some = far(0.6);
  assert.ok(some.length >= 6 && some.every((r) => r.of.join() === 'lamps'), `${some.length}`);
  assert.equal(far(0.3).length, 0);
});

test('a squadmate it has drawn and cannot reach is let go for you, whom it can', () => {
  let idle = 0, longest = 0, at = 0;
  fight({ seed: 2, wing: 3, left: 0.3, s: 90, off: STEEL, each({ sim, c, evs }) {
    mends(sim);
    holds(c, sim.player, V(0, 0, -300));
    sim.wing.forEach((w, i) => holds(c, w, V(60 * (i - 1), 40, -760)));
    for (const e of evs) if (e.what === 'warns') { assert.equal(e.mate, undefined); at++; }
    idle = c.fly.state === 'glide' && !c.arms.now.length ? idle + DT : 0;
    longest = Math.max(longest, idle);
  } });
  assert.ok(at >= 10 && longest < 6.2, `${at} at you, idle for ${longest}`);
});

test('you have two and a half seconds from the end of one at you to the next at you, whatever it did to a squadmate between', () => {
  let mates = 0;
  for (const left of [0.6, 0.3]) for (const seed of [1, 2, 3, 4]) {
    let last = -Infinity;
    for (const r of rounds({ seed, left, wing: 3, s: 90, extra: TURNS, each: ({ sim }) => mends(sim) })) {
      if (!r.you) { mates++; continue; }
      assert.ok(r.begins - last >= FLOOR - 0.02, `${r.begins - last} s`);
      last = r.ends;
    }
  }
  assert.ok(mates > 10, `${mates}`);
});

test('each line follows, stays on the point it was laid on, and only then hurts: whoever flies on straight is hit, whoever breaks up once it lies still is not', () => {
  const hits = (extra) => {
    let harm = 0;
    for (const seed of [7, 8, 9]) fight({ seed, s: 60, hurt: true, empty: true, extra, each({ sim, c }) {
      sim.ordnance.forEachActive((o) => { if (o.source === c.id) sim.ordnance.kill(o); }); // (no line: a rocket comes after whoever turns, see theirs)
      const { dmg } = sim.player;
      harm += dmg.hullMax + dmg.shieldMax - dmg.hull - dmg.shield;
      mends(sim);
    } });
    return harm;
  };
  const straight = hits({}), breaks = hits(pilot('straight', 'breaks up, boosting'));
  assert.ok(straight > 120 && breaks < straight * 0.25, `${straight} and ${breaks}`);
});

test('the lightning shocks whom it hits: two every half second for three seconds, and a second hit only starts it again', () => {
  let at = null, bites = 0;
  const { seen } = fight({ seed: 9, s: 60, hurt: true, off: ['gun 1', 'gun 3', 'gun 5', 'gun 6', ...STEEL], each({ sim, evs, t }) {
    if (evs.some((e) => e.what === 'shocks')) { at = t; bites = 0; }
    assert.ok(sim.shocks.length <= 1);
    if (sim.shocks.length) assert.ok(sim.shocks[0].left <= SHOCK.time + 1e-9);
    const { dmg } = sim.player;
    if (at !== null && t > at && dmg.hull + dmg.shield < dmg.hullMax + dmg.shieldMax - 1e-6 && t < at + SHOCK.time + 0.1) bites++;
    dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
    if (at !== null && t > at + SHOCK.time + 0.1) { assert.equal(bites, 6); at = null; }
  } });
  assert.ok(seen.some((e) => e.what === 'shocks'));
});

test('one whom the lightning cannot hurt is not shocked by it', () => {
  let ran = 0;
  const { seen } = fight({ seed: 9, s: 60, off: ['gun 1', 'gun 3', 'gun 5', 'gun 6', ...STEEL], each({ sim, c }) { if (sim.lines.some((l) => l.ship.mount?.host === c && l.phase === 'burn')) ran++; } });
  assert.ok(ran > 3 && !seen.some((e) => e.what === 'shocks'));
});

test('broken while its lightning still runs over you, it leaves no line and no row, and the shock runs out by itself', () => {
  let at = null, after = 0;
  fight({ seed: 9, s: 60, hurt: true, off: ['gun 1', 'gun 3', ...STEEL], each({ sim, c, evs, t }) {
    mends(sim);
    if (at === null && evs.some((e) => e.what === 'shocks')) {
      at = t;
      sim.projectiles.spawn({ pos: c.flight.position.clone().add(V(0, 300, 0)), vel: V(0, -900, 0), damage: Infinity, owner: 'player', life: 1, radius: 3 });
    }
    if (at === null || t < at + 0.6) return;
    assert.equal(c.alive, false);
    after++;
    assert.ok(!sim.lines.some((l) => l.ship.mount?.host === c) && !evs.some((e) => e.type === 'sheath' && e.what !== 'shocks' && e.id === c.id));
    if (t > at + SHOCK.time + 0.1) assert.equal(sim.shocks.length, 0);
  } });
  assert.ok(after > SHOCK.time / DT);
});

test('each line says so in the step it strikes: which attack, from which gun and where, at whom, and for how long', () => {
  const what = new Set();
  for (const [seed, wing, sector] of [[9, 0], [2, 3], [4, 3], [4, 3, 8]]) for (const off of [['prow'], ['gun 1', 'gun 3']]) {
    const phases = new Map();
    fight({ seed, s: 100, wing, sector, off, each({ sim, c, evs }) {
      if (wing) mends(sim);
      const told = evs.filter((e) => e.type === 'sheath' && e.what === 'strikes'), struck = sim.lines.filter((l) => l.ship.mount?.host === c && l.phase === 'burn' && phases.get(l) !== 'burn').filter((l, i, all) => i === 0 || l.ship.of !== PEAKS[1].name || all[0].ship.of !== PEAKS[0].name); // (a charge's two beams say so once)
      assert.equal(told.length, struck.length);
      for (const l of struck) {
        const peak = PEAKS.some((p) => p.name === l.ship.of), gun = peak ? -2 : GUNS.findIndex((g) => g.name === l.ship.of), e = told.find((x) => x.gun === gun), a = c.arms.now.find((x) => x.lines.includes(l));
        assert.equal(e.attack, peak ? 'charge' : gun < 0 ? 'lightning' : GUNS[gun].kind === 'compact' ? 'lamps' : a.name);
        assert.equal(e.id, c.id);
        assert.equal(e.time, peak ? BEAM.burn : e.attack === 'lamps' ? LIGHT.burn : FLASH);
        assert.ok(e.pos.distanceTo(l.from) < 1e-9);
        assert.equal(e.mate, a.mark === sim.player ? undefined : a.mark.id);
        what.add(`${e.attack} ${e.mate === undefined ? 'you' : 'mate'}`);
      }
      for (const l of sim.lines) phases.set(l, l.phase);
    } });
  }
  assert.deepEqual([...what].sort(), ['charge mate', 'charge you', 'great mate', 'great you', 'lamps mate', 'lamps you', 'lightning mate', 'lightning you', 'volley mate', 'volley you']);
});

test('a warning that comes to nothing says it stops, once, and no other does: its gun lost, its mark gone, or itself broken', () => {
  const CAME = { thorns: 'thorns', spit: 'spit', rockets: 'rockets' }; // (a line's says which attack it was)
  const tale = (o) => {
    const open = new Map(), stops = [];
    fight({ seed: 9, s: 60, ...o, each(x) {
      for (const e of x.evs) {
        if (e.type !== 'sheath') continue;
        if (e.what === 'warns') { assert.ok(!open.get(e.attack), `${e.attack} warned again with no word of the last`); open.set(e.attack, e); }
        const came = e.what === 'strikes' ? e.attack : CAME[e.what];
        if (came) open.delete(came);
        if (e.what !== 'stops') continue;
        assert.ok(open.has(e.attack), `${e.attack} stops with no warning`);
        assert.ok(e.id === x.c.id && e.pos);
        open.delete(e.attack);
        stops.push(e);
      }
      o.each?.(x, open);
    } });
    return { stops, open };
  };
  const lost = (attack, name, off, s = 60) => {
    let gone = false;
    const { stops } = tale({ off, s, each({ sim, c }, open) {
      if (gone || !open.has(attack)) return;
      for (const n of name) knock(sim, c, n);
      gone = true;
    } });
    assert.ok(gone && stops.some((e) => e.attack === attack), attack);
  };
  lost('lightning', ['prow'], ['gun 1', 'gun 3', 'gun 5', 'gun 6', ...STEEL]);
  lost('lamps', ['gun 1', 'gun 3'], ['prow', ...STEEL]);
  lost('thorns', ['gun 5', 'gun 6'], ['prow', ...STEEL]);
  lost('great', STEEL, ['prow'], 150);
  lost('rockets', STEEL, ['prow'], 150);
  let shot = false;
  const mark = tale({ wing: 3, s: 120, each({ sim, c }, open) {
    const a = c.arms.now.find((x) => x.begun && x.mark !== sim.player);
    if (shot || !a || ['spit', 'volley'].includes(a.name) || !open.has(a.name)) return;
    shot = a.mark.id;
    a.mark.alive = false;
  } });
  assert.ok(shot && mark.stops.some((e) => e.mate === shot), 'its mark gone');
  let broken = null;
  const end = tale({ each({ sim, c }, open) {
    if (broken || !open.size) return;
    broken = [...open.keys()];
    sim.projectiles.spawn({ pos: c.flight.position.clone().add(V(0, 300, 0)), vel: V(0, -900, 0), damage: Infinity, owner: 'player', life: 1, radius: 3 });
  } });
  assert.ok(broken && end.open.size === 0, `broken as it warned: ${[...end.open.keys()]}`);
});

test('its lamps burn missiles fired at it, one every three seconds for both together, and with both off none; on a missile a lamp is laid as on a ship', () => {
  let laid = 0;
  const burnt = (off) => {
    let fired = 0;
    const { seen } = fight({ seed: 5, s: 40, off, each({ sim, c, t }) {
      for (const l of c.lamps) {
        if (!l.shot) continue;
        const { own, to } = c.arms.guns[l.gun], apart = own.clone().angleTo(toLocal(c, to, V()));
        assert.ok(apart < 0.03, `${l.part.of} at ${t.toFixed(1)} s: last laid clear ${(apart * 57.3).toFixed(0)} degrees from the missile it burns`);
        laid++;
      }
      if (c.fly.state !== 'glide' || Math.floor(t) === fired) return;
      fired = Math.floor(t);
      const aim = c.parts.find((q) => q.of === 'prow'), { position: p } = sim.player.flight, to = c.flight.position.clone().sub(p).normalize();
      sim.ordnance.spawn({ kind: 'missile', owner: 'player', pos: p.clone().addScaledVector(to, 30), vel: to.multiplyScalar(90), target: aim, targetId: aim.id, damage: 1, life: 9, speed: 90, turnRate: 2 });
    } });
    return seen.filter((e) => e.type === 'lampBurn');
  };
  const both = burnt([]), none = burnt(['gun 1', 'gun 3']);
  assert.ok(both.length >= 3, `${both.length}`);
  for (let i = 1; i < both.length; i++) assert.ok(both[i].t - both[i - 1].t >= SHOOTS_DOWN.every - 0.02, `${both[i].t - both[i - 1].t}`);
  assert.equal(none.length, 0);
  assert.ok(laid > 60, `${laid}`);
});

test('it has what its guns are: no lightning with its point off, one line with one lamp, no row and no spit with both green guns off, and with all of it off it only flies', () => {
  const GREEN = ['gun 5', 'gun 6'], LAMP = ['gun 1', 'gun 3'], names = (...off) => [...new Set(fight({ seed: 4, off, s: 45 }).warns.map((w) => w.attack))].sort();
  assert.deepEqual(names('prow', ...GREEN, ...STEEL), ['lamps']);
  assert.deepEqual(names(...LAMP, ...GREEN, ...STEEL), ['lightning']);
  assert.deepEqual(names('prow', ...LAMP, ...STEEL), ['spit', 'thorns']);
  assert.deepEqual(names('prow', ...LAMP, ...STEEL, 'gun 5'), ['spit', 'thorns']);
  for (const one of [[], ['gun 2'], ['gun 4']]) assert.deepEqual(names('prow', ...LAMP, ...GREEN, ...one), ['great', 'rockets', 'volley']);
  assert.deepEqual(names('prow', ...LAMP, ...GREEN, ...STEEL), []);
  let most = 0;
  fight({ seed: 4, off: ['prow', 'gun 1', ...STEEL], s: 30, each: ({ sim }) => { most = Math.max(most, sim.lines.length); } });
  assert.equal(most, 1);
});

test('the thorns: nine out of one gun in one flat row across you, spread, then closed on where you would be; a turn out of its plane answers them', () => {
  const thrown = (extra) => {
    const rows = [];
    let hits = 0, was = null;
    fight({ seed: 8, s: 60, hurt: true, extra, off: ['prow', 'gun 1', 'gun 3', ...STEEL], each({ sim, c, evs, t }) {
      const now = [];
      sim.projectiles.forEachActive((b) => { if (b.source === c.id && b.kind === 'rowthorn') now.push(b); });
      if (evs.some((e) => e.what === 'thorns')) rows.push({ t, widest: 0, last: 0, n: now.length, shots: now.map((b) => [b, b.serial]) });
      const r = rows.at(-1);
      if (r && r.shots.every(([b, n]) => b.active && b.serial === n)) {
        const at = r.shots.map(([b]) => b.pos), ends = at.flatMap((p) => at.map((q) => [p, q])).reduce((m, pq) => pq[0].distanceTo(pq[1]) > m[0].distanceTo(m[1]) ? pq : m), span = ends[0].distanceTo(ends[1]), across = ends[1].clone().sub(ends[0]).normalize();
        const way = r.shots[4][0].vel.clone(), up = across.clone().cross(way).normalize();
        if (t > r.t + 0.1) for (const p of at) assert.ok(Math.abs(p.clone().sub(at[4]).dot(up)) < 1.5, 'flat');
        r.widest = Math.max(r.widest, span);
        if (Math.abs(t - r.t - ROW.flies) < DT) r.last = span;
      }
      const { dmg } = sim.player, left = dmg.hull + dmg.shield;
      if (was !== null && was - left > SPIT.damage * 2.5) hits++;
      dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
      was = dmg.hull + dmg.shield;
    } });
    return { rows, hits };
  };
  const on = thrown({}), up = thrown((sim) => ({ throttle: 1, aimDir: V(0, 1, 0).applyQuaternion(sim.player.flight.quaternion) }));
  assert.ok(on.rows.length > 3 && on.rows.every((r) => r.n === ROW.count));
  const whole = [...on.rows, ...up.rows].filter((r) => r.last && r.n === ROW.count);
  assert.ok(whole.length && whole.every((r) => r.widest > r.last * 1.2 && Math.abs(r.last - ROW.wide) < 6), JSON.stringify(whole.map((r) => [r.widest, r.last])));
  assert.ok(on.hits >= 2 && up.hits <= on.hits / 3, `${on.hits} straight on, ${up.hits} pulling up`);
});

test('the spit goes for whoever is nearest, whatever it hunts', () => {
  let blobs = 0;
  fight({ seed: 12, wing: 3, s: 90, each({ sim, c }) {
    const a = c.arms.now.find((n) => n.name === 'spit');
    if (!a?.who?.alive || a.look < SPIT.look - DT * 1.5) return;
    blobs++;
    const far = (f) => f.position.distanceTo(c.flight.position), aim = a.who.flight;
    for (const w of [sim.player, ...sim.wing]) if (w.alive && w !== a.who && c.arms.guns[a.gun].on && far(w.flight) < far(aim) - 5) assert.ok(!clear(a.gun, toLocal(c, w.flight.position, V()).divideScalar(UNIT), c.arms.pose), 'a nearer one it can reach');
  } });
  assert.ok(blobs > 20, `${blobs}`);
});

test('a hit says what kind of projectile did it, for what hears it: a shot\u2019s does, a burning line\u2019s says none', () => {
  const said = (evs, sim) => evs.filter((e) => e.type === 'hit' && e.targetId === sim.player.id).map((e) => e.shot ?? 'none');
  const sim = arena({}, {}, 8), { flight } = sim.player;
  sim.invincible = false;
  sim.projectiles.spawn({ pos: flight.position.clone().add(V(0, 3, 0)), vel: V(0, -200, 0), damage: 1, owner: 'enemy', life: 1, radius: 0.6, kind: 'rogueacid', damageKind: 'acid', source: -1 });
  sim.step(DT, controls(sim));
  assert.deepEqual(said(sim.drainEvents(), sim), ['rogueacid']);

  const lamps = new Set();
  fight({ seed: 8, s: 40, hurt: true, off: ['prow', 'gun 5', 'gun 6', ...STEEL], each({ sim, evs }) {
    for (const k of said(evs, sim)) lamps.add(k);
    mends(sim);
  } });
  assert.deepEqual([...lamps], ['none'], 'its lamps alone');
});

test('its lines, its lightning, its thorns, its spit, its great shot, its volley and its rockets hurt a squadmate, a ship of a navy and one of the Bloom alike', () => {
  const only = { lamps: ['prow', 'gun 5', 'gun 6'], lightning: ['gun 1', 'gun 3', 'gun 5', 'gun 6', ...STEEL], rowthorn: ['prow', 'gun 1', 'gun 3', ...STEEL], rogueacid: ['prow', 'gun 1', 'gun 3', ...STEEL], slug: ['prow', 'gun 1', 'gun 3', 'gun 5', 'gun 6'], laneshell: ['prow', 'gun 1', 'gun 3', 'gun 5', 'gun 6'], rockets: ['prow', 'gun 1', 'gun 3', 'gun 5', 'gun 6'] };
  for (const who of ['mate', 'compact', 'hegemony', 'bloom']) for (const [what, off] of Object.entries(only)) {
    let ship = null, harm = 0, laid = false;
    fight({ seed: 2, wing: who === 'mate' ? 2 : 0, s: what === 'rockets' ? 90 : 40, off, each({ sim, c }) {
      if (c.fly.state !== 'glide') return;
      if (!ship) ship = who === 'mate' ? sim.wing[0] : landed(sim.spawnEnemy(who === 'bloom' ? 'skimmer' : 'dart', c.flight.position.clone().add(V(0, 900, 0)), new Quaternion(), 1, who === 'bloom' ? {} : { side: who }));
      const { dmg } = ship, away = V(0, 9000, 0).add(c.flight.position);
      if (laid) harm += dmg.hullMax + dmg.shieldMax - dmg.hull - dmg.shield;
      dmg.hull = dmg.hullMax = 500;
      dmg.shield = dmg.shieldMax;
      laid = false;
      for (const e of sim.enemies) if (e.ai && e !== ship) e.flight.position.copy(away); // nobody else's shot is counted
      ship.flight.position.copy(away);
      ship.flight.velocity.set(0, 0, 0);
      const lies = (from, to, k) => { ship.flight.position.lerpVectors(from, to, k); laid = true; };
      for (const l of sim.lines) if (l.ship.mount?.host === c && l.phase !== 'follow') lies(l.from, l.to, 0.5);
      sim.projectiles.forEachActive((b) => { if (b.source === c.id && b.kind === what && b.life > 0.3) lies(b.pos, b.pos.clone().addScaledVector(b.vel, DT), 0.5); });
      if (what === 'rockets') sim.ordnance.forEachActive((o) => { if (o.source === c.id && o.life < ROCKETS.life - 1) lies(o.pos, o.pos.clone().addScaledVector(o.vel, DT), 0.5); });
    } });
    assert.ok(harm > 0, `${what} on ${who}`);
  }
});

test('a rock between stops its lamps and its lightning, and whoever gets out of its reach while it follows breaks the lightning off', () => {
  const meets = (rocked, far = false) => {
    let hits = 0, was = null, bolts = 0;
    fight({ seed: 9, s: 60, hurt: true, off: ['gun 5', 'gun 6', ...STEEL], each({ sim, c, evs }) {
      const { dmg } = sim.player, p = sim.player.flight.position, mine = sim.lines.filter((l) => l.ship.mount?.host === c);
      if (was !== null && dmg.hull + dmg.shield < was - 1) hits++;
      if (evs.some((e) => e.what === 'shocks')) bolts++;
      dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
      was = dmg.hull + dmg.shield;
      if (rocked) {
        const rock = sim.asteroids[0], on = mine.some((l) => l.phase !== 'follow');
        rock.alive = true;
        rock.radius = 40;
        rock.pos.copy(p);
        if (on) rock.pos.lerp(c.flight.position, 70 / p.distanceTo(c.flight.position));
        else rock.pos.y += 5000;
        sim.obstacleGrid.clear();
        if (on) sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
      }
      if (far && mine.some((l) => l.spec.storm && l.phase === 'follow')) p.copy(c.flight.position).add(V(0, 0, -BOLT.reach - 60).applyQuaternion(c.flight.quaternion));
    } });
    return { hits, bolts };
  };
  const open = meets(false), rocked = meets(true), far = meets(false, true);
  assert.ok(open.hits > 4 && open.bolts > 0, JSON.stringify(open));
  assert.deepEqual(rocked, { hits: 0, bolts: 0 });
  assert.equal(far.bolts, 0);
});

test('sitting far out does not pay: it comes to you there, and one who holds still takes more than twice what one does who breaks up as it warns', () => {
  const taken = (extra) => {
    let harm = 0;
    fight({ seed: 14, s: 90, hurt: true, extra, each({ sim }) {
      const { dmg } = sim.player;
      harm += dmg.hullMax + dmg.shieldMax - dmg.hull - dmg.shield;
      dmg.hull = dmg.hullMax; dmg.shield = dmg.shieldMax;
    } });
    return harm;
  };
  const still = taken({ throttle: 0 }), breaks = taken(pilot('straight', 'breaks up, boosting'));
  assert.ok(still > 60 && still > breaks * 2, `${still} still, ${breaks} breaking up`);
  let at = 0;
  const spot = V(0, 0, 6000);
  fight({ seed: 15, wing: 3, s: 120, extra: { throttle: 0 }, each({ sim, evs }) {
    sim.player.flight.position.copy(spot);
    sim.player.flight.velocity.set(0, 0, 0);
    for (const e of evs) if (e.what === 'warns' && e.mate === undefined) at++;
  } });
  assert.ok(at > 2, `${at} at you, far from the rest`);
});

test('about a quarter of its attacks are at your squadmates', () => {
  let mates = 0, all = 0;
  for (const seed of [1, 2, 3]) for (const w of fight({ seed, wing: 3, s: 90 }).warns) { all++; if (w.mate !== undefined) mates++; }
  assert.ok(mates / all > 0.1 && mates / all < 0.55, `${mates} of ${all}`);
});

test('the same seed fights the same', () => {
  const run = () => fight({ seed: 6, left: 0.6, s: 40 }).seen.map((e) => `${e.what}${e.attack ?? ''}${e.t.toFixed(3)}`).join();
  assert.equal(run(), run());
});

/** The great shots of a fight: each lane it lays and each slug down one, with the harm done by those to you. */
function greats(o) {
  const slugs = new Set(), got = { slugs: 0, harm: 0, crossed: 0, wide: 0, early: 0 };
  let down = 0;
  fight({ ...o, hurt: true, each(x) {
    const { sim, c, evs } = x;
    for (const e of evs) if (e.what === 'strikes' && e.attack === 'great') down = x.t;
    sim.projectiles.forEachActive((p) => {
      if (p.kind !== 'slug') return;
      if (!slugs.has(p)) {
        slugs.add(p); got.slugs++;
        if (x.t !== down) got.early++;
        got.wide = Math.max(got.wide, p.radius);
        const to = toLocal(c, p.pos.clone().addScaledVector(p.vel, 0.5), V()).divideScalar(UNIT);
        if (!GUNS.some((g, i) => g.kind === 'hegemony' && clear(i, to, c.arms.pose))) got.crossed++;
      }
    });
    for (const p of slugs) if (!p.active) slugs.delete(p);
    for (const e of evs) if (e.shot === 'slug' && e.targetId === x.sim.player.id) got.harm++;
    o.each?.(x);
    mends(sim);
  } });
  return got;
}
test('the great shot: a lane laid nine tenths of a second, then one slug down it, that hits whoever flies on straight and nobody who left the lane once it was laid', () => {
  const sum = (extra) => [21, 22, 23].map((seed) => greats({ seed, s: 180, extra, off: ['prow'] })).reduce((a, b) => ({ slugs: a.slugs + b.slugs, harm: a.harm + b.harm, crossed: a.crossed + b.crossed, early: a.early + b.early, wide: Math.max(a.wide, b.wide) }));
  const straight = sum({}), leaves = sum(pilot('straight', 'breaks up, boosting'));
  assert.ok(straight.slugs >= 4 && leaves.slugs >= 4, JSON.stringify([straight, leaves]));
  assert.equal(straight.crossed + leaves.crossed + straight.early + leaves.early, 0);
  assert.ok(straight.wide <= boreOf(1) * UNIT + 1e-9);
  assert.ok(straight.harm >= straight.slugs * 0.6 && leaves.harm <= leaves.slugs * 0.15, JSON.stringify([straight, leaves]));
  assert.equal(greats({ seed: 21, s: 60, off: ['gun 2', 'gun 4'] }).slugs, 0, 'both its guns off');
});
test('the great shot comes from sector 9 on: before that neither it nor two together that need it', () => {
  const does = (sector) => new Set([0.6, 0.3].flatMap((left) => [3, 4, 5].flatMap((seed) => rounds({ sector, seed, left, s: 120 }).map((r) => r.of.join(' ')))));
  const before = [...does(8)], after = [...does(9)];
  assert.ok(before.length >= 3 && !before.some((k) => k.includes('great')), before.join());
  assert.ok(after.includes('great lamps'), after.join());
});
test('the rockets come from sector 9 on: at sector 8 its two steel guns fire none, together or one alone', () => {
  const does = (sector) => [0.6, 0.3].flatMap((left) => [3, 4, 5].flatMap((seed) => rounds({ sector, seed, left, s: 120 }).flatMap((r) => r.of)));
  const before = does(8), after = does(9);
  assert.ok(before.length > 10 && !before.includes('rockets'), before.join());
  assert.ok(after.includes('rockets'), after.join());
});
test('a line that ends at the first ship on it harms nobody behind that one, and is drawn no farther', () => {
  const ship = (id, z) => ({ id, alive: true, flight: { position: V(0, 0, z) } }), you = ship(1, -300), mate = ship(2, -200), hit = [], lines = [];
  addLine(lines, { ship: { alive: true }, spec: { follow: 0.1, hold: 0.1, burn: 0.5, width: 1, damage: 5, reach: 900 }, muzzle: (out) => out.set(0, 0, 0), dir: V(0, 0, -1), ends: true });
  const io = { player: you, wing: () => [mate], may: (w) => w.alive, at: (w) => w.flight.position, radius: () => 5, stop: () => null, hurt: (w) => hit.push(w.id) };
  for (let i = 0; i < 30; i++) stepLines(lines, DT, io);
  assert.deepEqual(hit, [2]);
  assert.ok(Math.abs(lines[0].to.z + 194) < 0.5, `${lines[0].to.z}`);
});

/** `what` of its weapons, with all else `off` it, at you held far down its way: you are not harmed with a small ship, or a great hull, half way. */
function spares(what, off) {
    /** The steps in which one of its lines (`lines` were fired) had struck you, held 320 out on it, and what stood half way, `who`. */
    const run = (who) => {
      const got = { lines: 0, you: 0, first: 0 };
      let ship = null, on = null;
      fight({ seed: 5, s: 60, wing: who === 'capital' ? 1 : 0, capital: who === 'capital' ? 'bastion' : null, hurt: true, off, each({ sim, c, evs, t }) {
        if (c.fly.state !== 'glide') { on = null; return; }
        if (who) ship ??= who === 'capital' ? sim.capitals[0] : landed(sim.spawnEnemy('dart', c.flight.position.clone().add(V(0, 900, 0)), new Quaternion(), 1, { side: 'compact' }));
        for (const e of evs) if (e.type === 'sheath' && e.what === 'strikes' && e.attack === what && e.id === c.id) got.lines++;
        const l = sim.lines.find((k) => k.ship.mount?.host === c && k.phase !== 'follow' && k.spec.shot !== 'laneshell');
        if (l && !(l.spec.speed && l.phase === 'burn')) on = { from: l.from.clone(), dir: l.dir.clone(), t }; // (a slug goes down its lane as that lay then: the ship's kick is after it)
        else if (on && t - on.t > 1) on = null;
        const struck = (who) => (l?.struck.has(who.id) || evs.some((e) => e.type === 'hit' && e.shot === 'slug' && e.targetId === who.id) ? 1 : 0);
        if (on) got.you += struck(sim.player); // (not by a slug the ship fired still whole, before anyone was held on its lane)
        if (on && who === 'dart') got.first += struck(ship);
        mends(sim);
        if (who === 'dart') ship.dmg.hull = ship.dmg.hullMax = 500;
        if (!on) return;
        for (const [s, far] of [[sim.player, 320], [ship, 160]]) if (s) { s.flight.position.copy(on.from).addScaledVector(on.dir, far); s.flight.velocity.set(0, 0, 0); }
      } });
      return got;
    };
    const [bare, behind, hull] = [null, 'dart', 'capital'].map(run), says = `${what} ${JSON.stringify([bare, behind, hull])}`;
    assert.ok(bare.lines && behind.lines && hull.lines && bare.you && behind.first, says);
    assert.equal(behind.you + hull.you, 0, says);
}
test('its lamps harm the first ship on their way and nobody behind that one, a great hull of a navy too', () => spares('lamps', ['prow', 'gun 3', 'gun 5', 'gun 6', ...STEEL]));
test('its lightning strikes the first ship on its way and spares who stands behind that one, a great hull of a navy too', () => spares('lightning', ['gun 1', 'gun 3', 'gun 5', 'gun 6', ...STEEL]));
test('its great shot stops in the first ship on its way, a great hull of a navy too', () => spares('great', ['prow', 'gun 1', 'gun 3', 'gun 5', 'gun 6']));

/** All off it but the Hegemony's two guns: at sector 8, with neither the great shot nor the rockets, it has the volley alone. */
const VOLLEYS = Object.freeze({ sector: 8, off: ['prow', 'gun 1', 'gun 3', 'gun 5', 'gun 6'] });
/** A fifth of a second after the volley's fan is laid: hard round, up or down out of its plane, whichever way you were not going, and on round till it is over. */
const PULLS = () => {
  let seen = 0, axis = null;
  return (sim) => {
    const c = sim.waveCruiser, { velocity, quaternion } = sim.player.flight;
    if (!c.arms.now.some((a) => a.name === 'volley' && a.begun)) { seen = 0; axis = null; return {}; }
    if ((seen += DT) < 0.2) return {};
    const up = V(0, 1, 0).applyQuaternion(c.flight.quaternion), on = V(0, 0, -1).applyQuaternion(quaternion);
    axis ??= on.clone().cross(up).multiplyScalar(velocity.dot(up) > 0 ? -1 : 1).normalize();
    return { throttle: 1, aimDir: axis.clone().cross(on).normalize() };
  };
};
/** The volleys of a fight: for each its lanes, when they were laid and where, its shells and how many of those hit you. */
function volleys(o) {
  const all = [];
  let now = null;
  fight({ ...VOLLEYS, hurt: true, ...o, each(x) {
    const { sim, c, evs, t } = x, mine = sim.lines.filter((l) => l.spec.shot === 'laneshell');
    if (evs.some((e) => e.what === 'warns' && e.attack === 'volley')) all.push(now = { t, lanes: mine.length, at: mine.map((l) => l.at.clone()), near: Math.min(...mine.map((l) => l.dir.clone().cross(sim.player.flight.position.clone().sub(l.from)).length())), shells: [], hits: 0, moved: 0, off: 0, stops: 0 });
    if (now) {
      for (const l of mine) now.moved = Math.max(now.moved, Math.min(...now.at.map((p) => p.distanceTo(l.at))));
      for (const e of evs) {
        if (e.what === 'strikes' && e.attack === 'volley') { now.shells.push(t - now.t); now.off = Math.max(now.off, Math.min(...now.at.map((p) => p.clone().sub(e.pos).normalize().cross(c.arms.guns[e.gun].to.clone().sub(e.pos).normalize()).length()))); }
        if (e.shot === 'laneshell' && e.targetId === sim.player.id) now.hits++;
        if (e.what === 'stops' && e.attack === 'volley') now.stops++;
      }
    }
    o.each?.({ ...x, now });
    mends(sim);
  } });
  return all;
}
const total = (all, of) => all.reduce((n, v) => n + of(v), 0);

test('the volley: four lanes laid at once, still from the first and none on you, then a shell down each by turns; flown on straight one hits, and out of the fan none', () => {
  const many = (extra) => [31, 32, 33].flatMap((seed) => volleys({ seed, s: 60, extra })).filter((v) => v.shells.length), straight = many({}), pulled = many(PULLS());
  assert.ok(straight.length >= 8 && pulled.length >= 8, `${straight.length} ${pulled.length}`);
  assert.ok(straight.some((v) => v.lanes === 4));
  for (const v of [...straight, ...pulled]) {
    assert.ok(v.lanes >= 2 && v.near > FAN.room - 1.5, `${v.lanes} lanes, ${v.near} from the nearest`);
    assert.ok(v.moved < 1e-9 && v.off < 0.03, `${v.moved} ${v.off}`);
    assert.ok(v.shells[0] >= VOLLEY[0].hold - 0.05 && v.shells.every((s, i) => !i || s - v.shells[i - 1] > 0.15), v.shells.join());
  }
  const says = `${total(straight, (v) => v.hits)} of ${straight.length}, ${total(pulled, (v) => v.hits)} of ${pulled.length}`;
  assert.ok(total(straight, (v) => Math.min(1, v.hits)) >= straight.length * 0.6, says);
  assert.ok(total(straight, (v) => v.hits) <= straight.length * 1.25, says);
  assert.ok(total(pulled, (v) => v.hits) <= pulled.length * 0.1, says);
});
test('one gun of the volley shot off as it is warned of, its two lanes go and the other two are fired down; both off, it stops and nothing comes', () => {
  for (const [lose, left] of [[['gun 2'], 2], [STEEL, 0]]) {
    let done = null;
    volleys({ seed: 31, s: 25, extra: {}, each({ sim, c, now }) {
      if (done || !now || now.lanes !== 4) return;
      done = now;
      for (const name of lose) c.parts.find((p) => p.of === name).dmg.hull = 0.01;
      for (const name of lose) knock(sim, c, name);
      for (const e of sim.drainEvents()) if (e.what === 'stops') done.stops++; // (those of the steps in there)
    } });
    assert.deepEqual([done.shells.length, done.stops], [left, left ? 0 : 1], lose.join());
  }
});
test('a rock between stops the great shot and the volley\'s shells', () => {
  for (const [kind, o] of [['slug', { off: ['prow', 'gun 1', 'gun 3', 'gun 5', 'gun 6'] }], ['laneshell', VOLLEYS]]) {
    const hits = [false, true].map((rocked) => {
      let n = 0;
      for (const seed of [21, 31]) fight({ seed, s: 120, ...o, hurt: true, each({ sim, c, evs }) {
        for (const e of evs) if (e.shot === kind && e.targetId === sim.player.id) n++;
        mends(sim);
        if (!rocked) return;
        const [rock] = sim.asteroids, p = sim.player.flight.position;
        sim.obstacleGrid.clear();
        rock.alive = true;
        rock.radius = 40;
        rock.pos.copy(p).lerp(c.flight.position, 75 / p.distanceTo(c.flight.position));
        sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
      } });
      return n;
    });
    assert.ok(hits[0] >= 3 && hits[1] === 0, `${kind}: ${hits}`);
  }
});
/** All off it but the Hegemony's two guns, at sector 9, where they have their rockets too. */
const ROCKETEER = Object.freeze({ sector: 9, off: ['prow', 'gun 1', 'gun 3', 'gun 5', 'gun 6'] });
/** The rockets of a fight: for each salvo when it was warned of (`t`), when it was `loosed`, how many, how wide they came to be from each other, how many hit you, when its attack was `over`, and whether it was told to have stopped. */
function salvoes(o) {
  const all = [];
  let now = null, live = [];
  fight({ ...ROCKETEER, hurt: true, ...o, each(x) {
    const { sim, c, evs, t } = x;
    for (const e of evs) {
      if (e.what === 'warns' && e.attack === 'rockets') all.push(now = { t, glows: e.time, you: c.arms.now[0]?.mark === sim.player, loosed: 0, n: 0, wide: 0, hits: 0, stops: 0, over: 0 });
      if (!now) continue;
      if (e.what === 'rockets') { now.loosed = t; now.n = e.thrown; }
      if (e.what === 'stops' && e.attack === 'rockets') now.stops++;
      if (e.type === 'ordnanceHit' && e.targetId === sim.player.id && live.some((r) => r.at.distanceTo(e.pos) < 6)) now.hits++;
    }
    live = [];
    sim.ordnance.forEachActive((r) => { if (r.source === c.id) live.push({ r, at: r.pos.clone() }); });
    if (now && live.length === 2) now.wide = Math.max(now.wide, live[0].at.distanceTo(live[1].at));
    if (now && !now.over && now.loosed && !c.arms.now.some((a) => a.name === 'rockets')) now.over = t;
    o.each?.({ ...x, now, live });
    mends(sim);
  } });
  return all;
}
/** From when they are loosed: at full boost away from it. */
const FLEES = (sim) => {
  const c = sim.waveCruiser, away = sim.player.flight.position.clone().sub(c.flight.position).normalize();
  return c.arms.now.some((a) => a.name === 'rockets') ? { throttle: 1, boost: true, aimDir: away } : {};
};

test('the two great rockets: both barrels glow, one leaves each to its own side and comes in, and whoever flies on is hit; they are outrun', () => {
  const many = (extra) => [51, 52, 53, 54].flatMap((seed) => salvoes({ seed, s: 60, extra })).filter((v) => v.n), straight = many({}), fled = many(FLEES);
  const says = JSON.stringify([straight, fled].map((l) => l.map((v) => [v.n, Math.round(v.wide), v.hits, +(v.over - v.loosed).toFixed(1)])));
  assert.ok(straight.length >= 6 && fled.length >= 6, says);
  for (const v of [...straight, ...fled]) assert.ok(Math.abs(v.loosed - v.t - ROCKETS.light) < 0.03 && v.glows === ROCKETS.light && v.n <= 2, `${v.t} ${v.loosed}`);
  assert.ok(total(straight, (v) => v.n) >= straight.length * 1.8 && straight.filter((v) => v.wide > 40).length >= straight.length * 0.6, says);
  assert.ok(total(straight, (v) => v.hits) >= straight.length, says);
  assert.ok(total(fled, (v) => v.hits) <= fled.length * 0.1, says);
});

test('a rocket is shot down by twenty of your fire and no less, and one that is harms nobody; a flare draws it as it draws any other', () => {
  /** A fight till a salvo is half a second out, then what `does` to its rockets, and two more seconds. */
  const met = (does) => {
    let at = 0, got = null;
    const all = salvoes({ seed: 51, s: 150, each({ sim, c, live, now, t }) {
      // (one still over 300 away: from nearer they are at you within the two seconds)
      if (!got && now?.n === 2 && Math.abs(t - now.loosed - 0.5) < DT && live.every((l) => l.r.pos.distanceTo(sim.player.flight.position) > 300)) { at = t; got = { sim, rockets: live.map((l) => l.r), was: now, left: null }; }
      if (got && got.left === null) { does(sim, got.rockets, t - at, c); if (t > at + 2) got.left = got.rockets.filter((r) => r.active && r.source === c.id && r.target).length; }
    } });
    assert.ok(got && all.length);
    return got;
  };
  /** One shot of yours of `damage` meets each of them. */
  const shoots = (times, damage) => (sim, rockets, t) => {
    if (!times.some((at) => Math.abs(t - at) < DT / 2)) return;
    for (const r of rockets) if (r.active) sim.projectiles.spawn({ pos: r.pos.clone().add(V(0, 6, 0)), vel: V(0, -300, 0).add(r.vel), damage, owner: 'player', life: 0.2, radius: 0.5 });
  };
  assert.equal(met(() => {}).left, 2);
  assert.equal(met(shoots([0], 19)).left, 2, 'nineteen');
  const down = met(shoots([0, 0.5], 10));
  assert.deepEqual([down.left, down.was.hits], [0, 0], 'twice ten');
  let first = true;
  const drawn = met((sim, rockets, t) => {
    if (!first) return;
    first = false;
    for (const r of rockets) sim.flares.spawn({ pos: r.pos.clone().addScaledVector(r.vel, 0.5).add(V(0, 40, 0)), vel: V(), life: 4, from: sim.player, seek: 300, speed: 150, accel: 400, turnRate: 6 });
  });
  assert.equal(drawn.left, 0, 'flares');
});
test('it does not shut its fins on an attack of its own, whatever calls it away: due to go as each begins, it fires that out, open till it has, and shuts the moment it has', () => {
  const held = {}, fires = (c) => c.arms.now.some((a) => !a.shots); // (rockets once out need neither its guns nor its glide)
  for (const seed of [71, 72, 73, 74]) for (const left of [1, 0.6, 0.3]) {
    let of = null, since = 0, over = 0, fired = false, parts = [];
    fight({ seed, left, s: 80, each({ c, t }) {
      const { arms, fly } = c, was = fired;
      fired = fires(c);
      if (of === null && arms.now.length && !arms.last.includes('charge')) { of = arms.last; parts = [...arms.now]; since = t; over = 0; fly.owes = 0; fly.stay = 0; }
      if (of === null) return;
      assert.ok(fly.state === 'glide' || !was && !fired, `${of}: shuts ${(t - since).toFixed(2)} s into it`);
      if (fired) return;
      if (fly.state === 'glide') return assert.ok(++over <= 1, `${of}: over, and still open`);
      const k = (held[of] ??= { n: 0, struck: 0, most: 0 });
      k.n++; if (parts.every((a) => a.struck)) k.struck++; k.most = Math.max(k.most, t - since); of = null;
    } });
  }
  const says = JSON.stringify(held);
  for (const name of ['lamps', 'lightning', 'volley', 'lightning spit', 'lightning volley', 'rockets spit']) assert.ok(held[name]?.n >= 2, `${name}: ${says}`);
  assert.ok(Object.values(held).every((k) => k.most < 7 && k.struck === k.n), says);
});

/** What it does once its hull is down, a battle's attacks each cut short by it, `at` of the way through what they take: how many of each, whoever fired on, and what flew on. */
function hurtAway(at, s = 90) {
  const cut = {}, late = [], flew = new Set();
  for (let seed = 1; seed <= 12; seed++) for (const left of [0.9, 0.5, 0.3]) {
    let of = null, since = 0, down = false, out = 0, c = null;
    fight({ seed, left, s, empty: true, extra(sim) {
      if (sim.projectiles.counts === undefined) for (const pool of [sim.projectiles, sim.ordnance]) {
        const { spawn } = pool;
        pool.counts = true;
        pool.spawn = (o) => { if (o.owner === 'enemy' && c?.fly.leaving) late.push(`${of}: ${o.kind}`); return spawn.call(pool, o); };
      }
      if (down) c.dmg.hull = 0.14 * c.dmg.hullMax;
      return {};
    }, each(x) {
      c = x.c;
      const { arms, fly } = c;
      if (of === null && arms.now.length) { of = arms.last; since = x.t; out = at * (of.includes('rockets') ? 3.2 : 2.6); }
      if (of !== null && !down && !arms.now.length) of = null; // (over before its time: the next, then)
      if (of !== null && !down && x.t - since >= out) { down = true; cut[of] = (cut[of] ?? 0) + 1; return; }
      if (!fly.leaving) return;
      for (const e of x.evs) if (e.what === 'strikes') late.push(`${of}: ${e.attack} strikes`);
      for (const l of x.sim.lines) if (c.parts.includes(l.ship)) { if (l.phase === 'burn') flew.add('line'); else late.push(`${of}: a line in its ${l.phase}`); }
      for (const a of arms.now) if (a.shots) flew.add('rockets');
    } });
  }
  return { cut, late, flew };
}
test('as it turns to leave by its hull it drops what it has not fired yet, whatever it is, and what is in the air flies on', () => {
  const warned = hurtAway(0.5), firing = hurtAway(1);
  for (const { cut, late } of [warned, firing]) {
    for (const name of ['lamps', 'great', 'volley', 'rockets', 'thorns', 'lightning', 'spit']) assert.ok(Object.keys(cut).some((k) => k.split(' ').includes(name)), `${name}: ${JSON.stringify(cut)}`);
    assert.deepEqual([...new Set(late)], []);
  }
  assert.deepEqual([...firing.flew].sort(), ['line', 'rockets']);
});

/** What may come between it and the end of an attack it has begun at you: each done to `sim` once, and, where it goes on (`true`), every step from then. */
const CUTS = {
  'you die': [(sim) => { sim.player.alive = false; }, true],
  'you are far away': [(sim) => sim.player.flight.position.set(30000, 0, 0), true],
  'you cannot be seen, cloaked or landing': [(sim) => Object.defineProperty(sim.player, 'cloaked', { get: () => true, set() {}, configurable: true }), false],
  'its guns are shot off': [(sim, c) => { for (const g of [...GUNS.map((g) => g.name), 'prow']) { const p = c.parts.find((q) => q.of === g); if (p.alive) knock(sim, c, g); } }, false],
  'it is stunned': [(sim, c) => { c.stun = 3; }, true],
  'its fins are shot off': [(sim, c) => { for (const { name } of FINS) knock(sim, c, name); }, false],
};
for (const [how, [cut, on]] of Object.entries(CUTS)) test(`no attack keeps it open for ever: ${how} as it warns, or as it fires`, () => {
  const cuts = {};
  let most = 0, longest = 0;
  for (const left of [0.9, 0.35]) for (const after of [0.2, 1.2, 2.2]) // (its last stage: its guns and its prow are 0.31 of its hull, and it is to live without them)
    for (const seed of [1, 2, 3, 4]) {
    let n = -1, t0 = 0, done = false;
    fight({ seed, left, s: 50, each({ sim, c, t }) {
      const { arms } = c;
      if (!done && arms.now.length) {
        if (arms.count !== n) [n, t0] = [arms.count, t];
        else if (arms.count >= seed && t - t0 >= after) { done = true; cuts[arms.last] = (cuts[arms.last] ?? 0) + 1; cut(sim, c); }
      } else if (done && on) cut(sim, c);
      if (arms.count !== n) return void ([n, t0] = [arms.count, t]);
      if (arms.now.length) longest = Math.max(longest, t - t0);
      if (arms.now.some((a) => !a.shots)) most = Math.max(most, t - t0);
    } });
  }
  const says = `${JSON.stringify(cuts)}, ${most.toFixed(1)} s, ${longest.toFixed(1)} s with its rockets`;
  assert.ok(Object.values(cuts).reduce((a, b) => a + b, 0) >= 12, says);
  assert.ok(most > 1 && most < 7, says);
  assert.ok(longest < ROCKETS.light + ROCKETS.life + 1, says);
});
test('a salvo is over when its rockets are, not when its guns or its glide are: both guns shot off as they fly, or it shut, it warns of nothing with them still after you', () => {
  for (const [how, does] of [['guns', (sim, c) => STEEL.forEach((name) => { const p = c.parts.find((q) => q.of === name); p.dmg.hull = 0; p.alive = false; c.gone.add(name); })], ['shuts', (sim, c) => { c.fly.owes = 0; c.fly.stay = 0; }]]) {
    let done = null, seen = 0, late = 0, over = 0;
    fight({ ...ROCKETEER, seed: 51, s: 60, hurt: true, each({ sim, c, evs, t }) {
      mends(sim);
      if (over) return;
      if (done === null && evs.some((e) => e.what === 'rockets')) { done = t; does(sim, c); }
      if (done === null) return;
      let after = 0;
      sim.ordnance.forEachActive((o) => { if (o.source === c.id && o.target) after++; });
      if (after) { seen++; assert.ok(c.arms.now.some((a) => a.name === 'rockets'), `${how}: ${(t - done).toFixed(2)} s on, ${after} still fly`); } else if (!c.arms.now.length) over = t - done; else if (++late > 1) assert.fail(`${how}: over with none left`);
    } });
    assert.ok(seen > 60 && over, `${how}: ${seen} ${over}`);
  }
});
test('a salvo at one of your wing goes after that one, with the harm of its row', () => {
  let mates = 0;
  for (const seed of [1, 2, 3]) fight({ ...ROCKETEER, seed, wing: 3, s: 90, each({ sim, c, evs }) {
    mends(sim);
    const e = evs.find((x) => x.what === 'rockets');
    if (!e) return;
    const id = e.mate ?? sim.player.id;
    if (e.mate !== undefined) mates++;
    let n = 0;
    sim.ordnance.forEachActive((o) => { if (o.source === c.id && o.life > ROCKETS.life - 2 * DT) { n++; assert.equal(o.targetId, id); assert.equal(o.damage, ROCKETS.damage * sim.difficulty.damage); } });
    assert.equal(n, e.thrown);
  } });
  assert.ok(mates > 0);
});
test('a rock between stops its rockets', () => {
  const hits = [false, true].map((rocked) => total([51, 52].flatMap((seed) => salvoes({ seed, s: 60, each({ sim, c }) {
    if (!rocked) return;
    const [rock] = sim.asteroids, p = sim.player.flight.position;
    sim.obstacleGrid.clear();
    rock.alive = true;
    rock.radius = 75;
    rock.pos.copy(p).lerp(c.flight.position, 90 / p.distanceTo(c.flight.position));
    sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  } })), (v) => v.hits));
  assert.ok(hits[0] >= 3 && hits[1] <= hits[0] * 0.2, `${hits}`);
});

/** The rounds of parts `a` and `b` together, in its last stage: what they did to you, and how far apart their warnings ended. */
function pairs(a, b, o) {
  const got = { n: 0, hurt: 0, apart: 0 }, KINDS = { volley: 'laneshell', thorns: 'rowthorn' };
  for (const seed of [41, 42, 43]) {
    let last = false;
    const all = rounds({ seed, left: 0.3, sector: 8, s: 70, hurt: true, ...o, each({ sim, c, evs }) {
      const { now } = c.arms;
      if (now.length) last = now.some((x) => x.name === a) && now.some((x) => x.name === b) || (last && now.some((x) => [a, b].includes(x.name)));
      for (const e of evs) if (last && ((e.targetId === sim.player.id && [KINDS[a], KINDS[b]].includes(e.shot)) || (e.what === 'shocks' && e.who === sim.player.id))) got.hurt++;
      mends(sim);
    } }).filter((r) => r.of.includes(a) && r.of.includes(b));
    for (const r of all) if (r.struck[a] && r.struck[b]) { got.n++; got.apart = Math.max(got.apart, Math.abs(r.struck[a] - r.struck[b])); }
  }
  return got;
}
test('the rockets and the spit together: one warning, the rockets from either side and the spit between; a break across it on the boost, begun as it shows where it goes, answers both', () => {
  const run = (extra) => {
    const got = { n: 0, late: 0, rockets: 0, blobs: 0, whole: 0 }, tries = [];
    for (const seed of Array.from({ length: 32 }, (_, i) => 41 + i)) {
      let last = false, now = null;
      for (const k of rounds({ seed, left: 0.3, sector: 9, s: 80, hurt: true, empty: true, off: ['prow', 'gun 1', 'gun 3'], extra, each({ sim, c, evs }) {
        if (c.arms.now.length) last = c.arms.now.some((x) => x.name === 'rockets') && !c.arms.now.some((x) => x.name === 'thorns');
        for (const e of evs) if (last && e.targetId === sim.player.id) { if (e.type === 'ordnanceHit') got.rockets++; else if (e.shot === 'rogueacid') got.blobs++; }
        const { dmg } = sim.player;
        if (c.arms.now.length && now?.count !== c.arms.count) { now = { count: c.arms.count, took: 0 }; if (c.arms.last === 'rockets spit') tries.push(now); }
        if (now) now.took += 1 - (dmg.hull + dmg.shield) / (dmg.hullMax + dmg.shieldMax);
        mends(sim);
      } })) if (k.of.join() === 'rockets,spit' && k.struck.rockets && k.struck.spit) { got.n++; got.late += Math.abs(k.struck.rockets - k.struck.spit) > 0.4; }
    }
    got.whole = clean(tries.map((k) => [null, k.took]));
    return got;
  };
  const at = run((sim) => (sim.waveCruiser?.arms ? { throttle: 1, aimDir: sim.waveCruiser.flight.position.clone().sub(sim.player.flight.position).normalize() } : {})), straight = run({}), across = run(pilot('straight', 'breaks aside, boosting')), says = JSON.stringify([at, straight, across]);
  assert.ok(COMBOS.some((k) => k.parts.join() === 'rockets,spit'));
  assert.ok(straight.n >= 4 && across.n >= 4 && straight.late + across.late <= 0.02 * (straight.n + across.n), says);
  assert.ok(straight.rockets >= straight.n * 0.5 && at.blobs >= at.n * 1.4 && straight.blobs >= straight.n * 1.4, says);
  // Whoever breaks across it comes through nine in ten of them with a graze at most (one blob takes less than half a hundredth of a ship), and meets less than a tenth of the blobs of whoever flies on.
  assert.ok(across.rockets <= across.n * 2 * 0.2 && across.whole >= 0.9 && across.blobs / across.n <= 0.1 * straight.blobs / straight.n, says);
});
test('the lightning and the rockets together: whoever breaks aside on the boost once the thread is laid is hit by neither, seven times in eight at least; whoever flies on is hit', () => {
  /** On at cruising speed; `late` s after the thread is laid over to `side` of your own, on the boost. */
  const breaksTo = (side, late = 0.3) => { let laid = 0, to = null; return (sim) => {
    if (sim.lines.some((l) => l.spec.storm && l.phase !== 'follow')) laid += DT;
    else if (!sim.waveCruiser?.arms?.now.length) { laid = 0; to = null; }
    if (!side || laid < late) return { throttle: 1 };
    return { throttle: 1, boost: true, aimDir: to ??= side.clone().applyQuaternion(sim.player.flight.quaternion) };
  }; };
  const run = (side, seeds) => {
    const got = { n: 0, hit: 0 };
    for (const seed of seeds) {
      let hit = null;
      const both = rounds({ seed, left: 0.3, s: 130, hurt: true, off: ['gun 1', 'gun 3', 'gun 5', 'gun 6'], extra: breaksTo(side), each({ sim, c, evs }) {
        if (c.arms.last !== 'lightning rockets') hit = null;
        else if (c.arms.now.length && hit?.count !== c.arms.count) hit = { count: c.arms.count, yes: false };
        if (hit && !hit.yes && evs.some((e) => (e.what === 'shocks' && e.who === sim.player.id) || (e.type === 'ordnanceHit' && e.targetId === sim.player.id))) { hit.yes = true; got.hit++; }
        mends(sim);
      } }).filter((k) => k.of.join() === 'lightning,rockets' && k.struck.lightning && k.struck.rockets);
      got.n += both.length;
    }
    return got;
  };
  const straight = run(null, [61, 62]), aside = [V(0, 1, 0), V(0, -1, 0), V(-1, 0, 0), V(1, 0, 0)].map((side, i) => run(side, [61, 62, 63, 64].map((k) => k + 4 * i))), all = aside.reduce((a, b) => ({ n: a.n + b.n, hit: a.hit + b.hit })), says = JSON.stringify([straight, aside]);
  assert.ok(straight.n >= 4 && straight.hit >= straight.n * 0.8, says);
  assert.ok(all.n >= 30 && all.hit <= all.n / 8, says);
});
test('whoever is at cruising speed and starts to turn within three tenths of a second of the lightning\'s laying is clear of it, alone or with another attack running', () => {
  /** At cruising speed, and hard over `late` s after the thread is laid, across the way it runs. */
  const waits = (late) => { let t = 0; return (sim) => {
    const { quaternion } = sim.player.flight, laid = sim.lines.some((l) => l.spec.storm && l.phase !== 'follow');
    t = laid ? t + DT : 0;
    return t < late ? { throttle: 1 } : { throttle: 1, aimDir: V(0, 1, 0).applyQuaternion(quaternion) };
  }; };
  const run = (late, o) => {
    const got = { n: 0, hits: 0, holds: new Set() };
    for (const seed of [61, 62, 63, 64]) {
      let laid = null, was = null;
      fight({ seed, s: 80, hurt: true, extra: waits(late), ...o, each({ sim, c, evs, t }) {
        const l = sim.lines.find((k) => k.spec.storm);
        if (l && l.phase !== 'follow' && was === 'follow') laid = t;
        was = l?.phase ?? null;
        for (const e of evs) {
          if (e.what === 'strikes' && e.attack === 'lightning' && c.arms.last !== 'charge lightning') { got.n++; // (with a charge its thread lies longer)
            got.holds.add((t - laid).toFixed(1)); }
          if (e.what === 'shocks' && e.who === sim.player.id) got.hits++;
        }
        mends(sim);
      } });
    }
    return { ...got, holds: [...got.holds] };
  };
  const all = {};
  for (const [two, off] of [['volley', ['gun 1', 'gun 3', 'gun 5', 'gun 6']], ['spit', ['gun 1', 'gun 3', ...STEEL]], ['any', []]]) all[two] = run(0.3, { off, left: 0.3 });
  all.alone = run(0.3, { off: ['gun 1', 'gun 3', 'gun 5', 'gun 6', ...STEEL] });
  const says = JSON.stringify(all);
  for (const two of Object.keys(all)) assert.deepEqual(all[two].holds, [BOLT.hold.toFixed(1)], says);
  for (const two of Object.keys(all)) assert.ok(all[two].n >= 5 && all[two].hits <= all[two].n * 0.2, says);
});
for (const [a, b, off] of [['volley', 'thorns', ['prow', 'gun 1', 'gun 3']], ['lightning', 'volley', ['gun 1', 'gun 3', 'gun 5', 'gun 6']]]) {
  test(`the ${a} and the ${b} together: warned of as one, and one pull up or down out of their plane answers both`, () => {
    assert.ok(COMBOS.some((k) => k.parts.join() === [a, b].join()));
    const straight = pairs(a, b, { off }), pulled = pairs(a, b, { off, extra: PULLS() }), says = JSON.stringify([straight, pulled]);
    assert.ok(straight.n >= 4 && pulled.n >= 4 && Math.max(straight.apart, pulled.apart) <= 0.4, says);
    assert.ok(straight.hurt >= straight.n * 0.8 && pulled.hurt <= pulled.n * 0.15, says);
  });
}

/** All its guns and its point: with them off it only charges. */
const ALL = ['prow', ...GUNS.map((g) => g.name)];
/** A fight's charges one by one: when each `warns`, `lights` and is over (`ends`), how many beams it had, the runs before it (`runs`), and when each hit whom (`hits`). */
function charges(o) {
  const all = [];
  let now = null, runs = 0, was = 'run';
  fight({ off: ALL, hurt: true, s: 150, ...o, each({ sim, c, evs, t }) {
    if (c.fly.state === 'run' && was !== 'run' && !c.fly.charging) runs++;
    was = c.fly.state;
    for (const e of evs) if (e.what === 'warns' && e.attack === 'charge') { all.push(now = { warns: t, lights: null, ends: null, beams: 0, runs, hits: [], mate: e.mate }); runs = 0; }
    const lit = sim.lines.filter((l) => l.ship.mount?.host === c && PEAKS.some((p) => p.name === l.ship.of) && l.phase === 'burn');
    if (lit.length) { now.lights ??= t; now.beams = Math.max(now.beams, lit.length); }
    if (now && !c.arms.now.length) { now.ends ??= t; }
    for (const w of lit.length ? [sim.player, ...sim.wing] : []) {
      const at = lit[0].struck.get(w.id), harm = w.dmg.hullMax + w.dmg.shieldMax - w.dmg.hull - w.dmg.shield;
      if (at !== undefined && at === lit[0].t) { now.hits.push({ who: w, t }); assert.ok(harm > BEAM.damage / 2 && harm < BEAM.damage * 1.5, `${harm}: not one beam\u2019s`); }
    }
    mends(sim);
    o.each?.({ sim, c, evs, t, now });
  } });
  return all.filter((k) => k.ends !== null);
}

test('one run in three is a charge, never the one it comes by, and it warns over two seconds before its beams burn', () => {
  for (const [seed, left] of [[1, 1], [2, 1]]) {
    const all = charges({ seed, left, s: 190 });
    assert.ok(all.length >= 2, `${all.length} charges`);
    for (const k of all) {
      assert.ok(k.runs >= STAGES[0].charges - 1 && k.runs <= STAGES[0].charges, `after ${k.runs} runs`); // (one that is due, and that it cannot launch at you from where it is, waits for the next glide)
      if (k.lights !== null) assert.ok(k.lights - k.warns >= attacks({}).charge.tell - 2 * DT && k.beams === 2, `${k.lights - k.warns} s, ${k.beams} beams`);
      assert.ok(k.lights === null || k.ends - k.lights <= BEAM.burn, `${k.ends - k.lights} s`);
    }
  }
});

/** Straight on at full speed; and from `late` s after its charge launches until it is over, over to where `way(sim)` says, once. */
function breaks(way, late = 0.3) {
  let to = null, t = 0;
  return (sim) => {
    const fly = sim.cruisers[0]?.fly;
    t = fly?.charging && fly.state === 'run' ? t + DT : 0;
    to = t > late ? to ?? way(sim) : null;
    return to ? { throttle: 1, aimDir: to } : { throttle: 1 };
  };
}
/** Your own right, or left, of the way you look. */
const SIDE = (by) => (sim) => V(by, 0, 0).applyQuaternion(sim.player.flight.quaternion);

test('the charge\'s beams: whoever flies on is hit, and again every so often while in them; whoever breaks aside once as its line is seen hardly ever', () => {
  const run = (extra, seeds = 6) => Array.from({ length: seeds }, (_, i) => i + 1).flatMap((seed) => charges({ seed, extra: extra(), s: 160 })).filter((k) => k.lights !== null), hit = (all) => all.filter((k) => k.hits.length).length;
  const stay = run(() => ({ throttle: 1 })), aside = [-1, 1].flatMap((by) => run(() => breaks(SIDE(by)), 18)), again = [];
  for (const k of [1, 2, 3, 4, 5].flatMap((seed) => charges({ seed, wing: 3, extra: { throttle: 1 }, s: 160, each({ sim, c }) { // (one it is not at, held half way down a beam: from one it is at it soon bears off, and its beams are over)
    const l = sim.lines.find((q) => q.phase === 'burn' && q.ship.mount?.host === c && PEAKS.some((p) => p.name === q.ship.of)), w = sim.wing.find((q) => q.alive && q !== c.mark);
    if (l && w) w.flight.position.copy(l.from).addScaledVector(l.dir, 180);
  } }))) {
    const last = new Map();
    for (const { who, t } of k.hits) { if (last.has(who)) again.push(t - last.get(who)); last.set(who, t); }
  }
  const says = `${hit(stay)} of ${stay.length} straight, ${stay.reduce((n, k) => n + k.hits.length, 0)} times; ${hit(aside)} of ${aside.length} aside`;
  assert.ok(stay.length >= 10 && hit(stay) >= 0.6 * stay.length, says);
  assert.ok(aside.length >= 40 && hit(aside) <= 0.1 * aside.length, says); // (one in ten, over so many: now and then one drifts back into them)
  assert.ok(again.length > 5 && again.every((s) => Math.abs(s - BEAM.again) < 2 * DT), `${again}`);
});

test('a charge is at one of your wing when it flies round that one, and hurts them as it does you; with one peak off it is one beam, and with both it never charges', () => {
  const all = [1, 2, 3].flatMap((seed) => charges({ seed, wing: 3, off: [], s: 190, each({ sim, c, now }) { // (they break aside of themselves: one who stays half way down a beam)
    const l = sim.lines.find((q) => q.phase === 'burn' && q.ship.mount?.host === c && PEAKS.some((p) => p.name === q.ship.of)), w = sim.wing.find((q) => q.id === now?.mate);
    if (l && w) w.flight.position.copy(l.from).addScaledVector(l.dir, 180);
  } })), at = all.filter((k) => k.mate !== undefined);
  assert.ok(at.some((k) => k.hits.some((h) => h.who.id === k.mate)), `${at.length} of ${all.length} at a mate, ${at.filter((k) => k.hits.length).length} hit`);
  const one = charges({ seed: 1, off: [...ALL, 'peak 1'] });
  assert.ok(one.length >= 2 && one.every((k) => k.beams <= 1) && one.some((k) => k.beams === 1), JSON.stringify(one.map((k) => k.beams)));
  assert.equal(charges({ seed: 1, off: [...ALL, 'peak 1', 'peak 2'] }).length, 0);
});

test('a charge\'s beams burn no farther off its nose than a peak swings, and once over as it bears off do not come back, whatever you do', () => {
  let launched = 0, lit = 0, far = 0, again = 0, alone = 0;
  for (const sector of [8, 12]) for (const seed of [1, 2, 3]) for (const extra of [{ throttle: 1 }, breaks(SIDE(1))]) {
    let ran = false, was = false, over = false;
    charges({ sector, seed, extra, each({ sim, c }) {
      const runs = c.fly.charging && c.fly.state === 'run';
      if (runs && !ran) { launched++; was = over = false; }
      ran = runs;
      const nose = V(0, 0, -1).applyQuaternion(c.flight.quaternion), all = sim.lines.filter((l) => l.phase === 'burn' && l.ship.mount?.host === c && PEAKS.some((p) => p.name === l.ship.of));
      if (all.length && !was) { was = true; lit++; }
      if (all.length && over) again++;
      if (all.length === 1) alone++;
      over ||= was && !all.length;
      for (const l of all) far = Math.max(far, l.dir.angleTo(nose));
    } });
  }
  const says = `${launched} launched, ${lit} lit, ${again} steps lit again, up to ${(far * 57.3).toFixed(0)} degrees off its nose`;
  assert.ok(launched >= 12 && lit >= 0.7 * launched, says);
  assert.ok(again === 0 && far <= PEAK_SWINGS + 0.02, says); // (a step's turn)
  assert.equal(alone, 0, `${alone} steps with one peak\u2019s beam burning and not the other\u2019s`);
});

/** Its charges with the lightning one by one, in the last stage: `laid` when the thread is, `ran` and `lit` when the lightning and the beams do, whether you were `hit` by either, and how far `aside` of where you would have been the thread lies, the way you drifted. */
function threads(o) {
  const all = [];
  let now = null;
  fight({ left: 0.3, off: ['gun 1', 'gun 3', ...STEEL], hurt: true, s: 160, ...o, each({ sim, c, evs, t }) {
    const p = sim.player, l = sim.lines.find((k) => k.spec.storm), { arms } = c;
    if (arms.now.length && !now && arms.last === 'charge lightning') now = { begins: t, laid: null, ran: null, lit: null, hit: false, aside: null, dir: null };
    if (now) {
      if (l && l.phase !== 'follow' && now.laid === null) {
        const way = p.flight.position.clone().sub(c.flight.position).normalize(), drift = p.flight.velocity.clone().projectOnPlane(way);
        const will = p.flight.position.clone().addScaledVector(p.flight.velocity, l.t).sub(l.from), off = l.dir.clone().multiplyScalar(will.dot(l.dir)).sub(will);
        Object.assign(now, { laid: t, aside: drift.length() > 6 ? off.dot(drift.normalize()) : null, far: off.length(), dir: l.dir.clone() });
      }
      if (l && now.laid !== null) assert.ok(l.dir.equals(now.dir) && (t === now.laid || !arms.parts), 'it lies in the world, and the point shuts');
      for (const e of evs) {
        if (e.what === 'strikes' && e.attack === 'lightning') now.ran = t;
        if (e.what === 'strikes' && e.attack === 'charge') now.lit = t;
        if (e.what === 'shocks' && e.who === p.id) now.hit = true;
      }
      if (sim.lines.some((k) => k.phase === 'burn' && k.ship.mount?.host === c && k.struck.has(p.id))) now.hit = true;
      o.each?.({ sim, c, evs, t, now });
      if (!arms.now.length) { all.push(now); now = null; }
    }
    mends(sim);
  } });
  return all;
}
test('the charge and the lightning together: the thread is laid before it launches, forty to the side you drift to, and runs as the beams light; one break to the other side answers both', () => {
  assert.ok(COMBOS.some((k) => k.parts.join() === 'charge,lightning'));
  const other = (sim) => sim.player.flight.velocity.clone().projectOnPlane(sim.player.flight.position.clone().sub(sim.cruisers[0].flight.position).normalize()).negate().normalize(), run = (extra) => [1, 2, 3, 4, 5, 6].flatMap((seed) => threads({ seed, extra: extra() }));
  const stay = run(() => ({ throttle: 1 })), aside = run(() => breaks(other)), both = [...stay, ...aside].filter((k) => k.ran !== null && k.lit !== null), hit = (all) => all.filter((k) => k.hit).length;
  const says = `${hit(stay)} of ${stay.length} straight, ${hit(aside)} of ${aside.length} to the other side, ${both.length} both, ${both.map((k) => [k.ran - k.laid, k.ran - k.lit, k.aside].map((n) => n?.toFixed(2)).join('/')).join(' ')}`;
  assert.ok(stay.length >= 8 && hit(stay) >= 0.6 * stay.length, says);
  assert.ok(aside.length >= 8 && hit(aside) <= 0.2 * aside.length, says);
  assert.ok(both.length >= 0.85 * (stay.length + aside.length), says);
  for (const k of both) assert.ok(Math.abs(k.ran - k.lit) <= 2 * DT && k.ran - k.laid >= attacks({}).charge.tell - 2 * DT, says);
  const lie = both.filter((k) => k.aside !== null).map((k) => k.aside);
  assert.ok(lie.length > 5 && lie.every((w) => w > 28 && w < 41), says); // (forty across the way from the ship to you: less, seen square to a thread that leans)
});
test('the thread goes with a charge only where the point can lay it: at those whose way leads out of its swing it never lies on the other side of them', () => {
  const lie = [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24].flatMap((seed) => threads({ seed, extra: { throttle: 1 } })).filter((k) => k.ran !== null && k.aside !== null).map((k) => k.aside);
  assert.ok(lie.length >= 12 && lie.every((w) => w > 28 && w < 41), lie.map(Math.round).join(' '));
});
test('of a charge and the lightning, each goes on without the other: whoever stays on the thread is hit by it, its point shot off as it lies it still charges, and its peaks shot off it still strikes', () => {
  const run = (what) => [1, 2, 3].flatMap((seed) => { let done = null; return threads({ seed, extra: { throttle: 1 }, each({ sim, c, now }) {
    const l = sim.lines.find((k) => k.spec.storm);
    if (now.laid === null || now === done) return;
    if (what === 'stays') { if (l) sim.player.flight.position.copy(l.from).addScaledVector(l.dir, 200); return; }
    done = now;
    for (const p of c.parts) if (p.alive && (what === 'prow' ? p.of === 'prow' : p.of.startsWith('peak'))) { p.dmg.hull = 0; p.alive = false; c.gone.add(p.of); }
  } }).slice(0, 1); });
  const stays = run('stays'), point = run('prow'), peaks = run('peak');
  assert.ok(stays.length && stays.every((k) => k.ran !== null && k.hit), JSON.stringify(stays));
  assert.ok(point.length && point.every((k) => k.ran === null) && point.some((k) => k.lit !== null), JSON.stringify(point));
  assert.ok(peaks.length && peaks.every((k) => k.lit === null && k.ran !== null), JSON.stringify(peaks));
});

const GREEN = ['gun 5', 'gun 6'], LAMP = ['gun 1', 'gun 3'];
/** What it does in the last stage of sector `sector`, `off` shot off it: how often each, the longest it glides idle, and its shortest rest. */
function lastly(sector, off, seeds = [1, 2], extra = { throttle: 1 }) {
  const got = { by: {}, idle: 0, rest: Infinity };
  let idle = 0;
  for (const seed of seeds) {
    let was = null;
    for (const r of rounds({ seed, sector, off, left: 0.3, s: 160, extra, each({ sim, c }) {
      mends(sim);
      idle = c.fly.state === 'glide' && !c.arms.now.length ? idle + DT : 0;
      got.idle = Math.max(got.idle, idle);
    } })) {
      const key = r.of.join(' ');
      got.by[key] = (got.by[key] ?? 0) + 1;
      if (was !== null) got.rest = Math.min(got.rest, r.begins - was);
      was = r.ends;
    }
  }
  return got;
}
for (const sector of [7, 9, 11]) test(`under two fifths of its hull it does nothing alone in sector ${sector} while it has two left to go together, whatever is shot off it, and a charge only with the lightning`, () => {
  for (const off of [[], STEEL, ['prow'], ['prow', ...STEEL], [...LAMP, ...STEEL, 'gun 5'], [...LAMP, ...STEEL, ...GREEN]]) {
    const { by, idle, rest } = lastly(sector, off), says = `${off}: ${JSON.stringify(by)}, idle ${idle}, rests ${rest}`;
    assert.ok(Object.keys(by).length && Object.keys(by).every((k) => k.includes(' ')), says);
    assert.ok(rest >= FLOOR - 0.02, says);
    if (off.includes('prow')) assert.ok(!Object.keys(by).some((k) => k.includes('charge')), says);
    else assert.ok(by['charge lightning'] >= 1, says);
    assert.ok(idle < 6.5, says);
  }
});
test('with none left to go together it does in the last stage whatever it still has, one at a time, two and a half seconds between, the charge too', () => {
  for (const [off, does] of [[['prow', ...STEEL, ...GREEN], ['charge', 'lamps']], [['prow', ...STEEL, ...LAMP, 'gun 5'], ['charge', 'spit', 'thorns']], [ALL, ['charge']], [[...ALL, 'peak 1', 'peak 2'], []], [[...STEEL, ...LAMP, ...GREEN, 'peak 1', 'peak 2'], ['lightning']]]) {
    const { by, idle, rest } = lastly(11, off), says = `${off}: ${JSON.stringify(by)}, idle ${idle}, rests ${rest}`;
    assert.deepEqual(Object.keys(by).sort(), does, says);
    if (does.length) assert.ok(idle < 6.5, says);
    if (does.length > 1) assert.ok(rest >= FLOOR - 0.02 && rest < FLOOR + 0.1, says);
  }
});

/** Round it at full speed, `far` off. */
const CIRCLES = (far) => (sim) => {
  const c = sim.waveCruiser, out = sim.player.flight.position.clone().sub(c.flight.position), more = (far - out.length()) / 100;
  return { throttle: 1, aimDir: V(0, 1, 0).cross(out.normalize()).normalize().addScaledVector(out, Math.max(-0.7, Math.min(0.7, more))).normalize() };
};
test('gone round close under two fifths of its hull, whatever is shot off it, it never glides idle past the least of a glide: it charges or goes round again; with nothing left to fight with it glides as ever', () => {
  const PEAKED = ['peak 1', 'peak 2'];
  for (const off of [[], ['prow', ...STEEL, ...GREEN, 'gun 3'], ['prow', ...LAMP, ...GREEN, 'gun 4'], [...LAMP, ...STEEL, ...GREEN], ALL, [...LAMP, ...STEEL, ...GREEN, ...PEAKED], ['prow', ...STEEL, ...GREEN, ...PEAKED]]) for (const far of [130, 260]) {
    const { by, idle } = lastly(8, off, [1, 2], CIRCLES(far)), says = `${off} at ${far}: ${JSON.stringify(by)}, idle ${idle}`;
    assert.ok(idle < 6.5 && Object.keys(by).length, says);
  }
  assert.ok(lastly(8, [...ALL, ...PEAKED], [1, 2], CIRCLES(260)).idle > 11);
});

/** Its rounds of the lamps, the volley and the thorns at once, each with whether anything of them `hit` you. */
function threes(o) {
  return [1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => {
    const hits = new Map();
    return rounds({ seed, left: 0.3, s: 160, hurt: true, ...o, each(x) {
      const { sim, c, evs } = x;
      if (evs.some((e) => e.targetId === sim.player.id && ['laneshell', 'rowthorn'].includes(e.shot)) || sim.lines.some((l) => l.ship.mount?.host === c && l.phase === 'burn' && l.struck.has(sim.player.id))) hits.set(c.arms.count, true);
      o.each?.(x);
      mends(sim);
    } }).map((r) => ({ ...r, hit: hits.has(r.n) })).filter((r) => r.of.join() === 'lamps,volley,thorns');
  });
}
test('from the eleventh sector the lamps, the volley and the thorns go together, warned of as one: whoever flies on is hit, and one break up, begun as they lie still, answers all three', () => {
  for (const sector of [7, 9, 10]) assert.equal(threes({ sector }).length, 0, `sector ${sector}`);
  const straight = threes({ extra: { throttle: 1 } }), pulled = threes({ extra: pilot('straight', 'breaks up, boosting') }), hit = (all) => all.filter((r) => r.hit).length;
  const says = `${hit(straight)} of ${straight.length} straight, ${hit(pulled)} of ${pulled.length} pulled; ${straight.map((r) => Object.values(r.struck).map((t) => (t - r.begins).toFixed(2)).join('/')).join(' ')}`;
  assert.ok(straight.length >= 6 && hit(straight) >= 0.8 * straight.length, says);
  assert.ok(pulled.length >= 6 && hit(pulled) <= 0.2 * pulled.length, says);
  for (const r of [...straight, ...pulled]) { const at = ended(r); assert.ok((at.length || !r.hit && pulled.includes(r)) && (at.length < 2 || Math.max(...at) - Math.min(...at) < 0.1), says); } // (whoever broke up so far that it shut its fins over it has had nothing of it)
});
test('of the three together the others go on when one\'s guns are shot off as it warns', () => {
  for (const [guns, gone] of [[LAMP, 'lamps'], [STEEL, 'volley'], [GREEN, 'thorns']]) {
    let n = 0, of = null; // (whose round: two seeds may come to theirs at the same count)
    const all = threes({ extra: { throttle: 1 }, each({ c }) {
      if (c.arms.now.length < 3 || c.arms.last !== 'lamps volley thorns' || (of === c && n === c.arms.count)) return;
      of = c; n = c.arms.count;
      for (const p of c.parts) if (p.alive && guns.includes(p.of)) { p.dmg.hull = 0; p.alive = false; c.gone.add(p.of); }
    } });
    assert.ok(all.length >= 2 && all.every((r) => !(gone in r.struck)), `${gone}: ${JSON.stringify(all.map((r) => r.struck))}`);
    for (const other of ['lamps', 'volley', 'thorns']) if (other !== gone) assert.ok(all.some((r) => other in r.struck), `${other} without the ${gone}`);
  }
});
