// The Talon's whole death (docs/superpowers/specs/2026-12-24-capital-look-design.md, "Its death, moment by moment"), from its
// third section's fall to its last piece gone, in a raid and in a battle: flown and drawn as the game does both, its couplings
// broken by your own shots, each tearing its shell loose, and what is left breaking in three.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

const { AWAY, shown } = await import('./deathkit.js');
const { MERIDIAN } = await import('../src/gen/capitalplan.js');
const { toLocal } = await import('../src/sim/boss.js');
const { BREAKUP_BLASTS, BREAKUP_TIME, SECTION_KICK } = await import('../src/sim/capitalbreak.js');
const { CORE_WINDOW } = await import('../src/sim/capitalfight.js');
const { JUMP_TIME, RUN_TIME, STRIKE_GAP } = await import('../src/sim/finisher.js');
const { HULK_FADE, HULK_LIFE } = await import('../src/sim/wreck.js');
const { battleSector, capitalsOf, fly, launched } = await import('./battlekit.js');
const { fell, raidSector, typed, watch } = await import('./capitalkit.js');
const { DT } = await import('./simkit.js');

const { Vector3 } = THREE;
const HULL = ['bow', 'middle', 'stern'], SHELLS = ['shell1', 'shell2', 'shell3'];
/** The main batteries that stand on each piece. */
const GUNS = { bow: ['main-keel-1'], middle: [], stern: ['main-keel-2'], shell1: ['main-fore'], shell2: ['main-waist'], shell3: ['main-aft-port', 'main-aft-starboard'] };
const pieceOf = (w) => w.solids[0].piece;

/** Coupling `i` of the finisher open, broken by one shot of yours from close by, a step from its end. */
function shoot(sim, i) {
  const p = sim.finisher.parts[i], up = p.mount.up.clone();
  sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(up, p.radius + 4), vel: up.multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
}
/** Beside coupling `i`, in the slot. */
const beside = (i) => MERIDIAN.shells[i].coupling.pos.map((v, c) => v + [22, -10, 24][c]);
/** The triangles of the ship itself that are drawn (a piece taken out of it has none). */
function hullDrawn(view) {
  let n = 0;
  view.group().traverse((o) => { if (o.userData.pieces) { const { index } = o.geometry; for (let t = 0; t < index.count; t += 3) n += index.getX(t) !== index.getX(t + 1); } });
  return n;
}

/** The shells of `cap` torn loose so far: each once, with all that stood on it, lifting off the hull, drawn, and no longer on the ship. */
function torn(sim, cap, view, n) {
  const loose = sim.capitalWrecks.filter((w) => SHELLS.includes(pieceOf(w)));
  assert.equal(loose.length, n);
  assert.equal(new Set(loose.map(pieceOf)).size, n, 'no shell twice');
  for (const w of loose) {
    assert.ok(w.solid && w.solids.every((s) => s.piece === pieceOf(w)));
    assert.equal(w.solids.length, MERIDIAN.solids.filter((s) => s.piece === pieceOf(w)).length, 'all of it');
    assert.deepEqual([...new Set(w.solids.filter((s) => s.mount && s.mount.startsWith('main')).map((s) => s.mount))].sort(), GUNS[pieceOf(w)]);
    assert.ok(w.flight.velocity.clone().applyQuaternion(cap.flight.quaternion.clone().invert()).y > 0, 'it lifts');
  }
  assert.ok(!cap.solids.some((s) => loose.some((w) => s.piece === pieceOf(w))), 'they have left its hull');
  assert.equal(view.sections().filter((m) => loose.some((w) => w.id === m.userData.id)).length, n, 'each drawn');
}

/** What follows its last coupling is the same in a raid and a battle: ten blasts, and its hull, with the shells still on it, breaks at its joints; every piece solid, drifting, shrinking away. */
function breaks(sim, cap, view, started) {
  const blasts = typed(view.events, 'capitalBlast');
  assert.equal(blasts.length, BREAKUP_BLASTS);
  assert.ok(blasts[0].size > Math.max(...blasts.slice(1).map((b) => b.size)), 'the first the greatest');
  assert.ok(blasts.at(-1).t - blasts[0].t < 4.6);
  const along = blasts.map((b) => toLocal(cap, b.pos, new Vector3()).z), way = Math.sign(along[1] - along[0]);
  along.reduce((a, b) => (assert.ok((b - a) * way > 0, 'one after another along the hull'), b));
  const [split] = typed(view.events, 'capitalBreak');
  assert.ok(Math.abs(split.t - started - BREAKUP_TIME) < 0.1, `it splits ${(split.t - started).toFixed(2)} s in`);
  assert.equal(cap.alive, false);
  assert.equal(view.whole(), sim.capitals.length, 'its hull is no longer drawn');
  const left = sim.capitalWrecks.filter((w) => split.sections.some((s) => s.id === w.id)), wrecks = sim.capitalWrecks.filter((w) => w.solids[0].design === 'meridian');
  assert.deepEqual(wrecks.map(pieceOf).sort(), [...HULL, ...SHELLS].sort(), 'six pieces, none made twice');
  assert.equal(wrecks.reduce((n, w) => n + w.solids.length, 0), MERIDIAN.solids.length, 'nothing of it made twice or lost');
  for (const w of wrecks) {
    assert.equal(new Set(w.solids.map((s) => s.piece)).size, 1);
    assert.deepEqual([...new Set(w.solids.filter((s) => s.mount?.startsWith('main')).map((s) => s.mount))].sort(), GUNS[pieceOf(w)], pieceOf(w));
  }
  const by = Object.fromEntries(wrecks.map((w) => [pieceOf(w), w]));
  assert.ok(by.bow.mid[2] < -135 && Math.abs(by.middle.mid[2]) < 135 && by.stern.mid[2] > 135, 'cut at its joints');
  for (const w of left) {
    const speed = w.flight.velocity.length();
    assert.ok(w.solid && (pieceOf(w) === 'middle' ? speed < 0.1 : Math.abs(speed - SECTION_KICK) < 0.3), `${pieceOf(w)} drifts at ${speed.toFixed(1)}`);
  }
  const drawn = (list) => view.sections().filter((m) => list.some((w) => w.id === m.userData.id));
  assert.equal(drawn(wrecks).length, 6, 'each drawn');
  const apart = () => by.bow.flight.position.distanceTo(by.middle.flight.position) + by.stern.flight.position.distanceTo(by.middle.flight.position), was = apart();
  view.step(12, AWAY);
  assert.ok(apart() > was + 80, `its bow and stern leave its middle by ${(apart() - was).toFixed(0)}`);
  view.step(HULK_LIFE.capital - HULK_FADE - 12 + 0.5, AWAY);
  assert.ok(left.every((w) => !w.solid) && drawn(left).every((m) => m.scale.x < 1), 'shrinking');
  view.step(HULK_FADE, AWAY);
  assert.equal(drawn(wrecks).length, 0, 'gone');
  assert.equal(typed(view.events, 'sectionGone').filter((e) => wrecks.some((w) => w.id === e.id)).length, 6);
}

test('a raid: its third section falls, its couplings light, each you break tears its shell loose, and the last breaks its hull in three, to the last piece gone', () => {
  const sim = raidSector(3, 8, 'compact');
  watch(sim, 6);
  const cap = sim.capitals[0], view = shown(sim, cap);
  view.step(0.5, AWAY);
  for (const s of [0, 1, 2]) fell(sim, cap, s);
  view.step(8, AWAY);
  assert.ok(cap.crippled && sim.finisher?.cap === cap);
  assert.equal(view.sections().length, 0, 'nothing torn loose before the first coupling');
  assert.ok(sim.finisher.jump <= JUMP_TIME.meridian && sim.finisher.jump > JUMP_TIME.meridian - 9, 'its clock runs');
  const still = cap.flight.position.clone();
  let drawn = hullDrawn(view), started;
  for (const i of [0, 1, 2]) {
    view.step(1, beside(i));
    shoot(sim, i);
    view.step(2 * DT, beside(i));
    started = view.at();
    torn(sim, cap, view, i + 1);
    const now = hullDrawn(view);
    assert.ok(now < drawn - 100, `${drawn - now} triangles leave the ship with shell ${i + 1}`);
    drawn = now;
    assert.equal(sim.finisher.over, i === 2 ? 'finished' : null);
  }
  assert.ok(sim.finisher.run === null && started < RUN_TIME + 10);
  assert.ok(cap.flight.position.distanceTo(still) < 0.1, 'it holds still');
  view.step(BREAKUP_TIME - 5 * DT, AWAY);
  assert.equal(view.sections().length, 3, 'its hull whole until it splits');
  view.step(0.2, AWAY);
  breaks(sim, cap, view, started);
  assert.equal(typed(view.events, 'capitalFinished').length, 1);
});

test("a battle: its bar comes to nothing, its core opens, and your shots into its couplings end it the same way, or its foe's last shells do, one a second from bow to stern", () => {
  for (const by of ['player', 'capital']) {
    const sim = launched(battleSector({ side: 'hegemony', rival: 'compact' })), { theirs: cap } = capitalsOf(sim), view = shown(sim, cap);
    view.step(0.5, AWAY);
    fly(sim, 12);
    cap.hullBar.hp = 1;
    for (let t = 0; t < 60 && !cap.core; t += 0.5) view.step(0.5, AWAY);
    assert.ok(cap.core, 'its core is open');
    let started;
    if (by === 'player') {
      view.step(4, AWAY);
      for (const i of [0, 1, 2]) {
        view.step(1, beside(i));
        shoot(sim, i);
        view.step(2 * DT, beside(i));
        torn(sim, cap, view, i + 1);
      }
      started = view.at();
    } else {
      for (let t = 0; t < CORE_WINDOW + 2 && !cap.finishedBy; t += DT) view.step(DT, AWAY);
      started = view.at();
      const shells = typed(view.events, 'shellTorn').filter((e) => e.id === cap.id);
      assert.deepEqual(shells.map((e) => e.piece), SHELLS, 'bow to stern');
      for (const k of [1, 2]) assert.ok(Math.abs(shells[k].t - shells[k - 1].t - STRIKE_GAP) < 0.1, 'one a second');
      torn(sim, cap, view, 3);
    }
    assert.equal(cap.finishedBy, by);
    view.step(BREAKUP_TIME + 0.1, AWAY);
    breaks(sim, cap, view, started);
  }
});

test('done for in one go, all six of its pieces are drawn before it splits, a little each frame, so the break holds no frame up', () => {
  const sim = raidSector(3, 8, 'compact');
  watch(sim, 6);
  const cap = sim.capitals[0], view = shown(sim, cap);
  view.step(0.5, AWAY);
  sim.skipWave();
  view.step(2, AWAY);
  sim.finisher.finish();
  let slowest = 0, at = 0;
  for (let t = 0; t < BREAKUP_TIME + 0.3; t += DT) {
    const was = performance.now();
    view.step(DT, AWAY);
    if (view.sections().length && !at) at = performance.now() - was;
    else if (!at) slowest = Math.max(slowest, performance.now() - was);
  }
  assert.equal(view.sections().length, 6);
  assert.ok(at > 0 && at < 2 * slowest + 5, `the frame it splits in took ${at.toFixed(1)} ms, the slowest before it ${slowest.toFixed(1)}`);
});

for (const [open, when] of [[9, 'once its finisher lies open'], [0.5, 'at once as it opens, its guns still sagging']]) test(`its shells are drawn ${when}, a little each frame, so one torn loose holds no frame up either`, () => {
  const sim = raidSector(3, 8, 'compact');
  watch(sim, 6);
  const cap = sim.capitals[0], view = shown(sim, cap), took = [];
  const timed = (at) => { const was = performance.now(); view.step(DT, at); return performance.now() - was; };
  view.step(0.5, AWAY);
  sim.skipWave();
  view.step(2 * DT, AWAY);
  let slowest = 0;
  for (let t = 0; t < open; t += DT) slowest = Math.max(slowest, timed(AWAY));
  for (const i of [0, 1, 2]) {
    view.step(0.5, beside(i));
    shoot(sim, i);
    for (let k = 0; k < 3; k++) {
      const had = view.sections().length, ms = timed(beside(i));
      if (view.sections().length > had) took.push(ms);
    }
  }
  assert.equal(took.length, 3);
  assert.ok(Math.max(...took) < 2 * slowest + 5, `the frames a shell comes away in took ${took.map((t) => t.toFixed(1)).join(', ')} ms, the slowest before them ${slowest.toFixed(1)}`);
});
