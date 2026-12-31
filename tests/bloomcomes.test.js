// The Bloom's attack on your base as a run brings it (its design, section 2): the card's fight is the one that is flown, wherever it is fought; the
// sides it names are those the first pods fall on; a raid goes for an outpost too; what it pays, and what comes of leaving it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attackCard } from '../src/sim/baseattack.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { advanceRun, atWarp, attackBeside, createRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { BASES, withPosts } from './basepacekit.js';
import { DT, controls } from './simkit.js';

/** A run whose next sector is the Bloom's attack of `size` fought in `kind` (the first seed that draws one so, of those `also(card)`), chosen. */
function defending(kind, size, k = 9, base = BASES.usual, also = () => true) {
  for (let seed = 1; ; seed++) {
    const card = attackCard({ seed, k, curve: k, by: 'bloom', last: 'raid' });
    if (card.fight.kind !== kind || card.fight.size !== size || !also(card)) continue;
    const run = { ...createRun(seed, [], 'wayfarer', 'compact'), base: { ...base, last: 'raid' }, sector: k - 1, route: Array.from({ length: k - 2 }, () => 0), boss: null, territory: { kind: 'open', sides: ['rogue'] }, wrath: { by: 'bloom', at: 5 }, due: k };
    const sim = { score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null, battleOver: null, battleStatus: () => null, player: { alive: true, dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 } };
    const at = atWarp(run, sim);
    assert.ok(at.attack, 'it is offered');
    return { offered: at, sim, next: advanceRun(at, sim, attackBeside(at, routeCards(at))) };
  }
}
const flown = (run) => { const sim = createSim(sectorOptions(run)); sim.invincible = true; return sim; };
/** `sim` flown hands off for `seconds`, or till `until()`. */
function fly(sim, seconds, until = () => false) { for (let t = 0; t < seconds && !until(); t += DT) sim.step(DT, controls(sim)); }

const WHERE = [['ground', 'raid'], ['space', 'raid'], ['ground', 'assault'], ['space', 'siege'], ['both', 'assault'], ['both', 'siege']];

test('the card chosen is the attack flown, wherever it is fought: the Bloom, of its size, all its pods to come', () => {
  for (const [kind, size] of WHERE) {
    const { next } = defending(kind, size), sim = flown(next), { baseFight: fight } = sim;
    assert.deepEqual([fight.by, fight.size, Boolean(fight.inSpace), fight.dropsLeft()], ['bloom', size, kind === 'space', next.fight.drops], `${kind} ${size}`);
    assert.equal(sim.raiders, 'rogue', 'the Bloom builds none of the raider roles, on a base it attacks as in its own space');
    fly(sim, 30, () => sim.enemies.some((e) => e.role === 'shellpod'));
    assert.ok(sim.enemies.some((e) => e.role === 'shellpod') && !sim.enemies.some((e) => e.role === 'lander' || e.role === 'dropship'), `${kind} ${size}: pods`);
  }
});

test('the sides its card names are those its first pods fall on, in turn', () => {
  for (const [kind, size] of WHERE.filter(([k]) => k !== 'space')) {
    const { next } = defending(kind, size), sim = flown(next), sides = [];
    for (let t = 0; t < 45 && sides.length < next.fight.from.length; t += DT) {
      sim.step(DT, controls(sim));
      for (const k of sim.baseFight.landings) if (k.wave === 0 && k.on && !sides.some(([n]) => n === k.n)) sides.push([k.n, k.on.id]);
    }
    assert.deepEqual(sides.sort(([a], [b]) => a - b).map(([, side]) => side), next.fight.from, `${kind} ${size}`);
  }
});

test('one attack in two that has the ground in it sends a raid at an outpost, of its own ships and by no pod, told of as a navy\'s', () => {
  const base = withPosts(BASES.usual, 4);
  for (const [kind, size] of [['ground', 'raid'], ['ground', 'assault'], ['both', 'assault']]) {
    const { next } = defending(kind, size, 9, base, ({ fight }) => fight.posts), sim = flown(next), told = [];
    fly(sim, 200, () => {
      for (const e of sim.enemies) if (!e.friendly && !e.grounded && e.role !== 'shellpod' && !e.raid?.far && sim.time % 20 < DT) e.alive = false; // (somebody shoots its fliers: one of each sort is up at once)
      for (const e of sim.drainEvents()) if (e.type === 'postRaid') told.push(e.side);
      return told.length > 0 && sim.enemies.some((e) => e.raid?.far);
    });
    assert.deepEqual(told, [next.fight.posts[0]], `${kind} ${size}`);
    const raiders = sim.enemies.filter((e) => e.raid?.far);
    assert.ok(raiders.length > 0 && raiders.every((e) => ['striker', 'gunner'].includes(e.role)), raiders.map((e) => e.role).join());
    const none = flown(defending(kind, size, 9, base, ({ fight }) => !fight.posts).next);
    fly(none, 100, () => { assert.ok(!none.drainEvents().some((e) => e.type === 'postRaid')); return false; });
  }
});

test('skipped, Cairn holds it off alone and it is told; the run is the same as with a navy but for who came', () => {
  const { offered, sim } = defending('ground', 'assault'), away = advanceRun(offered, sim, routeCards(offered)[0]);
  assert.deepEqual([away.held.by, away.held.fell, away.wrath, away.base.last], ['bloom', false, null, 'assault']);
  assert.ok(away.held.broken > 0 && !away.base.tower.broken);
});
