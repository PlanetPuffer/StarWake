// The Arsenal's launch doors as rules alone (src/sim/launchdoors.js; the Arsenal design, §2 to §4 and "Decided").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BURST, CAP, DONE, DOORS, EVERY, FIRST, FRAMES, GLOW, JAM_EVERY, MISSILE, OPENS, RELOAD, RIPPLE, SHUT, TEAR,
  createDoors, doorPose, doorsStand, frameOpen, gunSpeaks, gunsGlow, gunsTogether, loseFrame, sideOf, sideToShow, stepDoors,
} from '../src/sim/launchdoors.js';

const DT = 1 / 60;
/** `doors` flown for `seconds`: every event with its time `t`. `each(t, did)` after each step; `flying` a number or a function of the missiles out so far. */
function fly(doors, seconds, { phase = 1, facing = 1, flying = 0, each = null } = {}) {
  const log = [];
  for (let k = 1; k <= Math.round(seconds / DT); k++) {
    const t = k * DT, did = stepDoors(doors, DT, { phase, facing, flying: typeof flying === 'function' ? flying(t, log) : flying });
    for (const e of did) log.push({ ...e, t });
    each?.(t, did);
  }
  return log;
}
const of = (log, type) => log.filter((e) => e.type === type);
const near = (a, b, by = 1.5 * DT) => Math.abs(a - b) <= by;
/** Missiles in flight, each burning out after its life: the most there could be, were none shot down. */
const burning = (t, log) => log.filter((e) => e.type === 'launch' && t - e.t < MISSILE.life).length;

test('one frame at a time on the side that faces you, a wave about every 5 seconds, the next as the last has shut', () => {
  const log = fly(createDoors(), 30), klaxons = of(log, 'klaxon');
  assert.ok(near(klaxons[0].t, FIRST));
  assert.deepEqual(klaxons.map((k) => k.frames), [[0], [1], [2], [0], [1], [2]]);
  for (let i = 1; i < klaxons.length; i++) {
    const gap = klaxons[i].t - klaxons[i - 1].t;
    assert.ok(near(gap, EVERY[1]) && gap >= SHUT && gap < 5.5, `${gap}`);
  }
  assert.deepEqual(of(fly(createDoors(), 12, { facing: -1 }), 'klaxon').map((k) => k.frames), [[3], [4]], 'its left, turned that way');
  assert.deepEqual(Array.from({ length: FRAMES }, (_, i) => sideOf(i)), [1, 1, 1, -1, -1, -1]);
});

test('a frame opens for 1.6 s, then its eight go one after another, a door each, and all are away by 2.8', () => {
  const log = fly(createDoors(), FIRST + EVERY[1]), out = of(log, 'launch').map((e) => ({ ...e, t: e.t - FIRST }));
  assert.equal(out.length, DOORS);
  assert.deepEqual(out.map((e) => e.cell), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.ok(near(out[0].t, OPENS) && out.at(-1).t <= DONE);
  for (let i = 1; i < out.length; i++) assert.ok(near(out[i].t - out[i - 1].t, RIPPLE), 'a ripple, not a volley');
  assert.ok(out.every((e) => e.frame === 0 && !e.over && e.turn === 1));
});

test('it can be hit from the first instant it opens until its lids are down, and shut it is hull', () => {
  const doors = createDoors(), open = [];
  fly(doors, FIRST + EVERY[1] - 0.2, { each: (t) => { if (frameOpen(doors, 0)) open.push(t - FIRST); assert.ok(!frameOpen(doors, 1)); } });
  assert.ok(near(open[0], 0) && near(open.at(-1), SHUT), `${open[0]} to ${open.at(-1)}`);
});

test('its lids, lamps and missiles are drawn as it goes: up over 1.6 s, its noses gone one by one, down with new ones inside', () => {
  const doors = createDoors(), at = {};
  const times = { half: OPENS / 2, up: OPENS - DT, sent: 2.2, empty: 3, closing: 3.8, shut: SHUT + 0.1 };
  fly(doors, FIRST + SHUT + 0.2, { each: (t) => { for (const [k, s] of Object.entries(times)) if (near(t - FIRST, s, DT / 2 + 1e-9)) at[k] ??= doorPose(doors, 0); } });
  assert.ok(Math.abs(at.half.open - 0.5) < 0.03 && at.half.heat > 0.9 && at.half.spent === 0);
  assert.ok(at.up.open > 0.95 && at.up.spent === 0);
  assert.ok(at.sent.open === 1 && at.sent.spent > 0.3 && at.sent.spent < 0.9);
  assert.deepEqual(at.empty, { open: 1, heat: 1, spent: 1 });
  assert.ok(at.closing.open > 0.2 && at.closing.open < 0.8);
  assert.deepEqual(at.shut, { open: 0, heat: 0, spent: 0 });
});

test('in its second phase two open together, 16 missiles: one wave over the top, one straight at you', () => {
  const log = fly(createDoors(), 20, { phase: 2 }), klaxons = of(log, 'klaxon');
  assert.deepEqual(klaxons.map((k) => k.frames), [[0, 1], [2, 0], [1, 2]]);
  assert.ok(near(klaxons[1].t - klaxons[0].t, EVERY[2]));
  const first = of(log, 'launch').filter((e) => e.t < klaxons[1].t);
  assert.equal(first.length, 2 * DOORS);
  assert.deepEqual([0, 1].map((f) => new Set(first.filter((e) => e.frame === f).map((e) => e.over)).size), [1, 1]);
  assert.deepEqual([first.filter((e) => e.over).length, first.filter((e) => !e.over).length], [DOORS, DOORS]);
});

test('two frames of the side facing it if it has them, else one of each; its last alone comes straight', () => {
  const doors = createDoors();
  loseFrame(doors, 0);
  loseFrame(doors, 1);
  assert.deepEqual(of(fly(doors, FIRST + DT, { phase: 2 }), 'klaxon')[0].frames, [2, 3]);
  const one = createDoors();
  for (const i of [0, 1, 2, 3, 4]) loseFrame(one, i);
  const log = fly(one, 6, { phase: 2 });
  assert.deepEqual(of(log, 'klaxon')[0].frames, [5]);
  assert.ok(of(log, 'launch').length === DOORS && of(log, 'launch').every((e) => !e.over));
});

test('a frame blown up never opens or fires again, and the rest go on in their turn', () => {
  const doors = createDoors();
  fly(doors, FIRST + 2);
  loseFrame(doors, 0);
  const log = fly(doors, 25);
  assert.ok([...of(log, 'launch')].every((e) => e.frame !== 0) && of(log, 'klaxon').every((k) => !k.frames.includes(0)));
  assert.deepEqual(of(log, 'klaxon').slice(0, 4).map((k) => k.frames), [[1], [2], [1], [2]]);
  assert.equal(frameOpen(doors, 0), false);
});

test('it puts to you a side with frames left, and in its second phase the fresher one', () => {
  const doors = createDoors();
  assert.equal(sideToShow(doors, 1), 1);
  for (const i of [0, 1]) loseFrame(doors, i);
  assert.equal(sideToShow(doors, 1), 1, 'one left there: it stays, in its first phase');
  doors.phase = 2;
  assert.equal(sideToShow(doors, 1), -1, 'three on the other: it rolls, in its second');
  assert.equal(sideToShow(doors, -1), -1);
  doors.phase = 1;
  loseFrame(doors, 2);
  assert.equal(sideToShow(doors, 1), -1, 'none left there: it rolls early');
  for (const i of [3, 4, 5]) loseFrame(doors, i);
  assert.deepEqual([sideToShow(doors, 1), sideToShow(doors, -1)], [1, -1], 'none left at all: it stays as it is');
});

test('blown up full it tears twice what an empty one does: full with four of its eight still inside', () => {
  assert.equal(TEAR.full, 2 * TEAR.empty);
  assert.ok(Math.abs(FRAMES * TEAR.full - 0.45) < 1e-9, 'all six full are 45% of its hull');
  const early = createDoors(), late = createDoors();
  fly(early, FIRST + 1);
  assert.deepEqual(loseFrame(early, 0), { full: true, tears: TEAR.full });
  fly(late, FIRST + 3);
  assert.deepEqual(loseFrame(late, 0), { full: false, tears: TEAR.empty });
  for (const [left, full] of [[4, true], [3, false]]) {
    const doors = createDoors();
    fly(doors, FIRST + 1);
    doors.frames[0].rounds = left;
    assert.equal(loseFrame(doors, 0).full, full, `${left} left`);
  }
});

test('in its third phase every frame left jams open for good, counts as full, and one missile goes every half second, turning a third slower', () => {
  const doors = createDoors();
  loseFrame(doors, 1);
  fly(doors, FIRST + 3); // the first of them empty, and open
  const log = fly(doors, 20, { phase: 3 });
  assert.deepEqual(log[0].type, 'jam');
  assert.deepEqual(log[0].frames, [0, 2, 3, 4, 5]);
  assert.equal(of(log, 'klaxon').length, 0);
  const out = of(log, 'launch');
  assert.ok(near(out[0].t, OPENS) || out[0].t < OPENS + 2 * DT, 'once the lids are up');
  for (let i = 1; i < out.length; i++) assert.ok(near(out[i].t - out[i - 1].t, JAM_EVERY));
  assert.ok(near(out.at(-1).t - out[0].t, JAM_EVERY * (out.length - 1)), 'and at that rate over all of them: no part of a step is lost');
  assert.deepEqual(out.slice(0, 6).map((e) => e.frame), [0, 2, 3, 4, 5, 0], 'from each in its turn');
  assert.deepEqual(out.filter((e) => e.frame === 0).map((e) => e.cell), out.filter((e) => e.frame === 0).map((_, i) => i % DOORS), 'and each of its doors');
  assert.ok(out.every((e) => e.turn === MISSILE.bent) && MISSILE.bent === 0.7 * MISSILE.turn);
  for (const i of [0, 2, 3, 4, 5]) assert.ok(frameOpen(doors, i) && doorPose(doors, i).open === 1);
  assert.deepEqual(loseFrame(doors, 0), { full: true, tears: TEAR.full });
});

test('a frame caught shutting as it jams swings back from where it is', () => {
  const doors = createDoors();
  fly(doors, FIRST + 3.8);
  const was = doorPose(doors, 0).open;
  assert.ok(was > 0.3 && was < 0.7);
  fly(doors, DT, { phase: 3 });
  assert.ok(Math.abs(doorPose(doors, 0).open - was) < 0.05);
});

test('with every frame gone the reload hatch takes over: four missiles every four seconds, the first within three', () => {
  for (const phase of [1, 2, 3]) {
    const doors = createDoors();
    fly(doors, 5, { phase });
    for (let i = 0; i < FRAMES; i++) loseFrame(doors, i);
    assert.equal(doorsStand(doors), false);
    const log = fly(doors, 21, { phase }), out = of(log, 'launch'), klaxons = of(log, 'klaxon');
    assert.ok(out[0].t < 3, `phase ${phase}: ${out[0].t}`);
    assert.ok(out.every((e) => e.frame === null && e.turn === MISSILE.turn));
    assert.equal(out.length, RELOAD.rounds * 5);
    for (let i = 1; i < klaxons.length; i++) assert.ok(near(klaxons[i].t - klaxons[i - 1].t, RELOAD.every));
    assert.ok(near(out[0].t - klaxons[0].t, OPENS), 'its lid lifts 1.6 s before');
    assert.equal(doorPose(doors, null).open >= 0, true);
  }
});

test('never more than 24 of its missiles fly: at the cap a door holds its missile back, and shuts on what it could not send', () => {
  for (const phase of [1, 2, 3]) {
    let most = 0;
    fly(createDoors(), 60, { phase, flying: (t, log) => { const n = burning(t, log); most = Math.max(most, n); return n; } });
    assert.ok(most <= CAP, `phase ${phase}: ${most}`);
    if (phase === 2) assert.equal(most, CAP, 'and two frames together reach it');
  }
  const held = createDoors(), none = fly(held, FIRST + DONE + 0.1, { flying: CAP });
  assert.equal(of(none, 'launch').length, 0);
  assert.deepEqual(loseFrame(held, 0), { full: true, tears: TEAR.full }, 'what it held is still in it');
  const freed = createDoors(), log = fly(freed, FIRST + SHUT + 0.1, { flying: (t) => (t < FIRST + 2.2 ? CAP : CAP - 6) }), out = of(log, 'launch');
  for (let i = 1; i < out.length; i++) assert.ok(out[i].t - out[i - 1].t > RIPPLE - 1.5 * DT, 'freed, they still go one by one');
  assert.ok(out.length >= 4 && out.length <= 5 && out.at(-1).t <= FIRST + DONE + DT);
  assert.equal(freed.frames[0].rounds, DOORS, 'loaded afresh once shut');
});

test('the deck guns: one at a time while missiles are to come, then half a second of glow and two seconds together, and never quiet', () => {
  for (const [phase, every] of [[1, EVERY[1]], [2, EVERY[2]]]) {
    const doors = createDoors(), rows = [];
    fly(doors, FIRST + 4 * every - DT, { phase, each: (t, did) => rows.push({ t, together: gunsTogether(doors), glow: gunsGlow(doors), launched: did.some((e) => e.type === 'launch'), speak: [0, 1, 2].filter((g) => gunSpeaks(doors, g, 3)).length }) });
    assert.ok(rows.every((r) => r.speak === (r.together ? 3 : 1)), 'one, or all: someone always');
    assert.ok(!rows.some((r) => r.together && r.launched), 'never together while missiles go out');
    for (let k = 0; k < 4; k++) {
      const wave = rows.filter((r) => r.t >= FIRST + k * every && r.t < FIRST + (k + 1) * every), last = wave.findLast((r) => r.launched).t;
      const burst = wave.filter((r) => r.together), glow = wave.filter((r) => r.glow > 0 && r.glow < 1);
      assert.ok(near(burst[0].t - last, GLOW, 3 * DT), `phase ${phase}: ${burst[0].t - last} after the last missile`);
      assert.ok(near(burst.length * DT, BURST, 3 * DT), `phase ${phase}: ${burst.length * DT} long`);
      assert.ok(glow.length > 0.8 * GLOW / DT && glow.every((r) => r.t < burst[0].t));
    }
  }
});

test('a frame blown up before it fires brings the guns in at once, not at the end of its time', () => {
  const doors = createDoors();
  fly(doors, FIRST + 0.5);
  loseFrame(doors, 0);
  let together = null;
  fly(doors, 3, { each: (t) => { if (gunsTogether(doors)) together ??= t; } });
  assert.ok(near(together, GLOW, 3 * DT), `${together}`);
});

test('while its doors are jammed its guns fire one at a time, each that bears in its turn; alone, one never stops', () => {
  const doors = createDoors(), spoke = new Set();
  fly(doors, 10, { phase: 3, each: () => { for (let g = 0; g < 4; g++) if (gunSpeaks(doors, g, 4)) spoke.add(g); assert.ok(!gunsTogether(doors) && gunSpeaks(doors, 0, 1)); } });
  assert.equal(spoke.size, 4);
});

test('nothing is drawn by lot: the same steps give the same waves', () => {
  const twice = [0, 1].map(() => fly(createDoors(), 40, { phase: 2, flying: burning }));
  assert.deepEqual(twice[0], twice[1]);
});
