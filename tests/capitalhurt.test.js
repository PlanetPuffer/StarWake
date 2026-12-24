// What a broken part of your capital does in a sector (see docs/superpowers/specs/2026-12-23-capital-tab-design.md, §3):
// a battle opens with it at the floor, one order fewer goes out, the decks charge more, and what a battle leaves is kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PART_FLOOR, TOUGHER, battleEnd, brokenBy, homeAfter, launchHome, partOf } from '../src/sim/capitalstate.js';
import { BAY } from '../src/sim/capitalraid.js';
import { bayModel, hullPointPrice, hurryPrice, orderPrice, rearmPrice } from '../src/sim/landing.js';
import { DT } from './simkit.js';
import { bank, battle, land, send, squadron, status, toHire } from './baykit.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';

const ALL = ['bays', 'defences', 'engines', 'decks'];

test("a battle opens with a broken part's own at three quarters of their hull, the bar full, the rival's whole", () => {
  for (const side of ['compact', 'hegemony']) for (const broken of [[], ['bays'], ['defences'], ['engines'], ['decks'], ALL]) {
    const sim = battleSector({ side, rival: side === 'compact' ? 'hegemony' : 'compact', broken });
    fly(sim, 2 * DT);
    const { ours, theirs } = capitalsOf(sim);
    for (const p of ours.parts) assert.equal(p.dmg.hull, p.dmg.hullMax * (broken.includes(partOf(p)) ? PART_FLOOR : 1), `${side} ${broken}: ${p.role}`);
    for (const p of theirs.parts) assert.equal(p.dmg.hull, p.dmg.hullMax);
    assert.equal(ours.hullBar.hp, ours.hullBar.max);
  }
});

test("its engines improved, every working part of it has a tenth more hit points, its hull bar no more; none while they are broken, and not the rival's", () => {
  const more = 1 + TOUGHER, near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6 * b, `${what}: ${a}, not ${b}`);
  for (const side of ['compact', 'hegemony']) {
    const open = (over) => { const sim = battleSector({ side, rival: side === 'compact' ? 'hegemony' : 'compact', ...over }); fly(sim, 2 * DT); return capitalsOf(sim); };
    const built = open({}).ours;
    for (const [over, times, hurt] of [
      [{ levels: { engines: 1 } }, more, []], [{ levels: { engines: 2 }, broken: ['bays'] }, more, ['bays']],
      [{ levels: { engines: 2 }, broken: ['engines'] }, 1, ['engines']], [{ levels: { defences: 2, bays: 2, decks: 2 } }, 1, []],
    ]) {
      const { ours, theirs } = open(over), what = `${side} ${JSON.stringify(over)}`;
      ours.parts.forEach((p, i) => {
        near(p.dmg.hullMax, built.parts[i].dmg.hullMax * times, `${what} ${p.role}`);
        near(p.dmg.hull, p.dmg.hullMax * (hurt.includes(partOf(p)) ? PART_FLOOR : 1), `${what} ${p.role} enters`);
      });
      assert.deepEqual([ours.hullBar.hp, ours.hullBar.max], [built.hullBar.max, built.hullBar.max]);
      assert.equal(theirs.hullBar.max, built.hullBar.max);
      for (const p of theirs.parts) assert.ok(p.dmg.hull === p.dmg.hullMax && !p.dmg.dead);
    }
  }
});

test('with its bays broken it sends one order fewer: two in a battle, one elsewhere, and says so', () => {
  const said = (sim, id) => {
    const model = bayModel(...[bank(sim)[0], sim, bank(sim)[1]]);
    return model.send.orders.find((o) => o.id === id);
  };
  const fight = battle({ rank: 3, broken: ['bays'] });
  land(fight);
  assert.ok(send(fight, 'bombers'));
  assert.equal(status(fight, 'elite').reason, null);
  assert.ok(send(fight, 'elite'));
  assert.equal(status(fight, 'fighters').reason, 'bays');
  assert.deepEqual([said(fight, 'fighters').price, said(fight, 'fighters').disabled], ['Bays broken', true]);
  assert.equal(said(fight, 'bombers').price, 'Already sent');
  const squad = squadron({ wing: 1, rank: 3, broken: ['bays'] });
  land(squad);
  assert.ok(send(squad, 'elite'));
  assert.equal(status(squad, 'fighters').reason, 'bays');
  const whole = squadron({ wing: 1, rank: 3, broken: ['defences', 'engines', 'decks'] });
  land(whole);
  assert.ok(send(whole, 'elite'));
  assert.equal(status(whole, 'fighters').reason, null, 'no other part changes what it sends');
});

test('with its decks broken repair and rearm aboard cost half as much again, and nothing else there does', () => {
  const at = (broken) => {
    const sim = squadron({ broken, hires: toHire('compact', ['regular']) });
    land(sim);
    return { hull: hullPointPrice(sim), rearm: rearmPrice(sim), hurry: hurryPrice(sim), fighters: orderPrice(sim, 'fighters') };
  };
  const whole = at(['bays', 'defences', 'engines']), hurt = at(['decks']);
  assert.ok(Math.abs(hurt.hull / whole.hull - 1.5) < 1e-9);
  assert.ok(Math.abs(hurt.rearm - 1.5 * whole.rearm) <= 1);
  assert.deepEqual([hurt.hurry, hurt.fighters], [whole.hurry, whole.fighters]);
});

test('what a battle leaves is read as a bar falls, not as you leave', () => {
  const won = launched(battleSector()), { ours, theirs } = capitalsOf(won);
  assert.equal(won.battleLeft, null, 'not decided');
  for (const p of ours.parts.filter((q) => q.role === BAY)) p.alive = false;
  theirs.hullBar.hp = 1e-6;
  fly(won, 60, () => theirs.hullBar.hp <= 0);
  fly(won, DT);
  assert.ok(won.battleLeft.includes('bays'));
  const left = won.battleLeft;
  for (const p of ours.parts) p.alive = false;
  fly(won, 90, (e) => e.type === 'battleOver');
  assert.equal(won.battleOver, 'won', 'finished later');
  assert.equal(won.battleLeft, left, 'as it was then');
  const lost = launched(battleSector());
  capitalsOf(lost).ours.hullBar.hp = 1;
  fly(lost, 60, (e) => e.type === 'battleOver');
  assert.deepEqual([lost.battleOver, lost.battleLeft], ['lost', ALL]);
  assert.deepEqual(brokenBy(capitalsOf(lost).ours), ALL);
});

test('a battle left with your bar the further down is settled as a lost one, read from the sim as it flies', () => {
  assert.equal(battleEnd(battleSector()), null, 'left before the capitals stand');
  const sim = launched(battleSector()), { ours } = capitalsOf(sim), home = launchHome({ broken: [], levels: {} });
  assert.equal(battleEnd(sim), null, 'both bars full');
  ours.hullBar.hp = 0.5 * ours.hullBar.max;
  assert.equal(battleEnd(sim), 'lost');
  assert.deepEqual(homeAfter(home, { rival: 'hegemony' }, sim), { broken: ALL, hit: ALL, lost: true, levels: {} });
  assert.equal(sim.battleOver, null, 'the sim itself is not told');
});
