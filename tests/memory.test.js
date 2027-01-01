// What the pilots remember (docs/superpowers/specs/2026-12-21-radio-voices-design.md §3.3): deeds, the war's clock, the side
// last flown for, what is kept in a save and what a save from before it loads as, and the lines the squad says of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBase } from '../src/sim/base.js';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { NO_TALLY, bankWar, castFor, lineFor, newWar, toggleMate } from '../src/sim/campaign.js';
import { DEEDS_MAX, DEED_FADE, FALLEN_RUNS, addDeed, deedWith, flownOf, mergeDeeds, recordDeeds, remembered } from '../src/sim/memory.js';
import { pastFor } from '../src/sim/warpast.js';
import { NAMES, foldMet, mergePilot } from '../src/sim/pilots.js';
import { mergeProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { rankPerks } from '../src/sim/ranks.js';
import { advanceRun, createRun, foldLeg, routeCards, sectorOptions } from '../src/sim/run.js';
import { squadronFor } from '../src/sim/squadron.js';
import { createSim } from '../src/sim/world.js';

const picked = (n, seed = 8) => {
  let c = newWar(seed).campaign;
  c = { ...c, squadron: { ...c.squadron, compact: [] } };
  for (const p of c.rosters.compact.slice(0, n)) c = toggleMate(c, 'compact', p.id, 4);
  return c;
};
const log = (more = {}) => ({ downed: null, killedYou: false, kills: 0, ...more });
const down = (who, more = {}) => ({ downed: { how: 'burned', by: who === 'you' ? 'you' : 'other', who, kind: 'kinetic', sector: 8, ...more } });
const find = (war, side, id) => war.campaign.rosters[side].find((p) => p.id === id);
/** Bank a run for the Compact with squadron `c.squadron` and `met` into `war`. */
function bank(war, met, { side = 'compact', seed = 1 } = {}) {
  const mates = squadronFor(war.campaign, side, rankPerks(9));
  return bankWar(war, { side, sector: 9, seed, war: { line: lineFor(war.campaign, side), squadron: mates } }, NO_TALLY, met).war;
}
const warOf = (n = 2) => ({ ...newWar(8), campaign: picked(n) });
/** `bank` on the first seed where every pilot of `ids` lives (their survival is a roll). */
function bankLiving(war, met, ids) {
  for (let seed = 1; seed < 200; seed++) {
    const next = bank(war, met, { seed });
    if (ids.every(([side, id]) => find(next, side, id))) return next;
  }
  throw new Error('nobody lives');
}

test('the clock counts the runs flown at war; a save from before it starts at its campaign\'s runs and its history\'s', () => {
  const w = warOf();
  assert.equal(flownOf(w), 0);
  assert.equal(flownOf({ ...w, campaign: { ...w.campaign, runs: 4 }, history: [{ runs: 9 }, { runs: 7 }] }), 20);
  const after = bank(w, {});
  assert.equal(after.flown, 1);
  assert.equal(flownOf(bank(after, {})), 2);
});

test('who shot whom down is kept on both, with the run, the front, the sector and what did it', () => {
  const w = warOf(), [a] = w.campaign.squadron.compact, [r, s] = castFor(w.campaign, 'compact');
  const front = w.campaign.front.name;
  const after = bankLiving(w, { [r.id]: log(down(a)), [s.id]: log({ felled: { sector: 3, kind: 'energy' }, killedYou: true }) }, [['hegemony', r.id]]);
  assert.deepEqual(find(after, 'hegemony', r.id).deeds, [{ what: 'fell', who: a, name: find(w, 'compact', a).callsign, at: 1, front, sector: 8, kind: 'kinetic' }]);
  assert.deepEqual(find(after, 'compact', a).deeds, [{ what: 'got', who: r.id, name: r.callsign, at: 1, front, sector: 8, kind: 'kinetic' }]);
  assert.deepEqual(find(after, 'hegemony', s.id).deeds, [{ what: 'got', who: 'you', at: 1, front, sector: 3, kind: 'energy' }]);
});

test('a friend killed is remembered by the squadron, and by the flight; nobody remembers a blow with no name behind it', () => {
  const w = warOf(3), [a, b, c] = w.campaign.squadron.compact, [r, s] = castFor(w.campaign, 'compact');
  for (let seed = 1; ; seed++) {
    assert.ok(seed < 400, 'a seed where a dies and the others live');
    const after = bank(w, { [a]: log(down(r.id)), [b]: log({ downed: { how: 'burned', by: 'other' } }) }, { seed });
    if (find(after, 'compact', a) || !find(after, 'compact', b) || !find(after, 'compact', c)) continue;
    const name = find(w, 'compact', a).callsign;
    for (const id of [b, c]) assert.deepEqual(deedWith(find(after, 'compact', id), 'lost', r.id), { what: 'lost', who: a, name, by: r.id, at: 1, front: w.campaign.front.name, sector: 8 });
    assert.equal(after.campaign.dead.find((d) => d.callsign === name).lost, 1, 'a squadmate lost, and when');
    assert.equal(deedWith(find(after, 'compact', c), 'got', b), undefined);
    break;
  }
  for (let seed = 1; ; seed++) {
    assert.ok(seed < 400, 'a seed where the rival dies');
    const after = bank(w, { [r.id]: log({ ...down('you'), flight: [s.id] }), [s.id]: log({ flight: [r.id] }) }, { seed });
    if (find(after, 'hegemony', r.id) || !find(after, 'hegemony', s.id)) continue;
    assert.equal(deedWith(find(after, 'hegemony', s.id), 'lost', 'you').name, r.callsign);
    break;
  }
});

test('the same deed again raises its count and takes the new date; a fifth pushes out the oldest not about you', () => {
  const deed = (who, at) => ({ what: 'got', who, name: who === 'you' ? undefined : who.toUpperCase(), at });
  let list = [];
  for (const [i, who] of ['you', 'p1', 'p2', 'p3'].entries()) list = addDeed(list, deed(who, i + 1));
  list = addDeed(list, deed('p1', 9));
  assert.deepEqual([list.length, list[0].who, list[0].n, list[0].at], [DEEDS_MAX, 'p1', 2, 9]);
  list = addDeed(list, deed('p4', 10));
  assert.deepEqual(list.map((d) => d.who), ['p4', 'p1', 'p3', 'you'], 'p2 was the oldest not about you');
  let mine = [];
  for (const what of ['got', 'fell', 'lost', 'let']) mine = addDeed(mine, { what, who: 'you', at: 1 });
  assert.equal(addDeed(mine, deed('p9', 2)).map((d) => d.what).join(), 'got,let,lost,fell', 'all about you: the oldest');
});

test('a deed fades after twenty runs, and a dead pilot\'s go with them', () => {
  const rosters = { compact: [{ id: 'a', callsign: 'KITE', deeds: [{ what: 'got', who: 'you', at: 1 }] }], hegemony: [] };
  const at = (n) => recordDeeds(rosters, { met: {}, was: rosters, side: 'compact', squadron: [], at: n, front: 'X' }).compact[0].deeds;
  assert.equal(at(DEED_FADE).length, 1);
  assert.equal(at(1 + DEED_FADE), undefined);
});

test('the side you last flew for is kept, and a squadmate killed in the last three runs is missed', () => {
  const w = warOf();
  assert.deepEqual(pastFor(w, 'compact', 4), { fallen: null, knew: [], changedSides: false }, 'an old save knows neither');
  const after = bank(w, {});
  assert.equal(after.lastSide, 'compact');
  assert.equal(pastFor(after, 'compact', 4).changedSides, false);
  assert.equal(pastFor(after, 'hegemony', 4).changedSides, true);
  const dead = { name: 'A B', callsign: 'NOBODYS', side: 'compact', notable: false, lost: 5 };
  const at = (flown) => pastFor({ ...after, flown, campaign: { ...after.campaign, dead: [dead] } }, 'compact', 4).fallen;
  assert.equal(at(5), 'NOBODYS');
  assert.equal(at(5 + FALLEN_RUNS - 1), 'NOBODYS');
  assert.equal(at(5 + FALLEN_RUNS), null);
  const reused = { ...dead, callsign: after.campaign.rosters.compact[0].callsign };
  assert.equal(pastFor({ ...after, flown: 5, campaign: { ...after.campaign, dead: [reused] } }, 'compact', 4).fallen, null, 'someone else answers to it now');
});

test('a save from before the memory loads unchanged, and remembers nothing', () => {
  const saved = JSON.parse(readFileSync(new URL('./fixtures/save-before-memory.json', import.meta.url)));
  const loaded = mergeProgress(structuredClone(saved), 11);
  assert.deepEqual(JSON.parse(JSON.stringify(loaded)), { ...saved, capitals: {}, warsWon: { compact: 1 }, voyage: { heard: 0, done: 0 }, base: newBase(), sheath: { escapes: 0, plated: null } }); // every capital whole, the war its history holds, none of the story and no take-off flown, the rogues' cruiser never met, from before those were kept
  const pilots = Object.values(loaded.war.campaign.rosters).flat();
  assert.ok(pilots.every((p) => p.deeds === undefined));
  assert.ok(!('flown' in loaded.war) && !('lastSide' in loaded.war));
  const { rivals, ...mine } = pastFor(loaded.war, 'compact', 4);
  assert.deepEqual(mine, { fallen: null, knew: [], changedSides: false });
  assert.ok(Object.values(rivals.foes).every((f) => f.deeds.length === 0), 'of the other side, the counts alone');
  assert.equal(flownOf(loaded.war), loaded.war.campaign.runs + loaded.war.history.reduce((n, h) => n + h.runs, 0));
});

test('what is kept comes back from a save, and junk does not', () => {
  const w = warOf(), [a] = w.campaign.squadron.compact, [r] = castFor(w.campaign, 'compact');
  const after = bankLiving(w, { [r.id]: log(down(a)) }, [['hegemony', r.id]]);
  const loaded = mergeProgress(JSON.parse(JSON.stringify({ ...startingProgress(3), war: after })), 3).war;
  assert.deepEqual(loaded, JSON.parse(JSON.stringify(after)));
  const deed = { what: 'lost', who: 'p1', name: 'KITE', by: 'you', at: 3, front: 'Varga Gulf', sector: 2, kind: 'energy', n: 2 };
  assert.deepEqual(mergeDeeds([deed]), [deed]);
  assert.deepEqual(mergeDeeds([{ ...deed, kind: 'acid', n: 1, sector: -2, front: 7, junk: 1 }]), [{ what: 'lost', who: 'p1', name: 'KITE', by: 'you', at: 3 }]);
  for (const bad of [null, 'x', [], [{ what: 'ate', who: 'p1', at: 1 }], [{ what: 'got', at: 1 }], [{ what: 'got', who: 'you', at: 'x' }], [{ what: 'got', who: 'x'.repeat(99), at: 1 }]]) {
    assert.equal(mergeDeeds(bad), undefined, JSON.stringify(bad));
  }
  assert.equal(mergeDeeds(Array(9).fill(deed)).length, DEEDS_MAX);
  assert.equal(mergeDeeds([{ what: 'lost', who: 'p1', by: 'p2', at: 1 }]), undefined, 'a pilot with no name could not be named');
  assert.ok(!('deeds' in mergePilot(w.campaign.rosters.hegemony[0], 'hegemony')));
});

test('the most the memory adds to a save', () => {
  const long = (list) => list.reduce((a, b) => (b.length > a.length ? b : a));
  const callsign = long([...NAMES.compact.callsigns, ...NAMES.hegemony.callsigns]);
  const id = `p${(2 ** 32 - 1).toString(36)}`;
  const deed = { what: 'lost', who: id, name: callsign, by: id, at: 99999, front: 'X'.repeat(20), sector: 999, kind: 'explosive', n: 999 };
  const perPilot = JSON.stringify({ deeds: Array(DEEDS_MAX).fill(deed) }).length;
  assert.ok(16 * perPilot <= 10000, `${16 * perPilot} bytes`);
});

test('a run tells the dossier what a pilot remembers, up to four lines', () => {
  const w = warOf(), [a] = w.campaign.squadron.compact, [r] = castFor(w.campaign, 'compact');
  const front = w.campaign.front.name;
  let war = bankLiving(w, { [r.id]: log(down('you')) }, [['hegemony', r.id]]);
  const lines = (p) => remembered(p, war);
  assert.deepEqual(lines(find(war, 'hegemony', r.id)), [`Shot down by you at the ${front}, sector 8, last time out`]);
  war = { ...war, flown: 3 };
  assert.deepEqual(lines(find(war, 'hegemony', r.id)), [`Shot down by you at the ${front}, sector 8, three runs back`]);
  const mate = find(war, 'compact', a);
  const deeds = [
    { what: 'got', who: 'you', at: 3, front, sector: 2, n: 2 },
    { what: 'got', who: r.id, name: r.callsign, at: 2, front: 'Gone Reach', sector: 8 },
    { what: 'lost', who: 'pz', name: 'LARK', by: r.id, at: 1 },
    { what: 'lost', who: 'py', name: 'OPAL', by: 'pgone', at: 0, sector: 4 },
  ];
  const Foe = r.callsign[0] + r.callsign.slice(1).toLowerCase();
  war = { ...war, flown: 3 };
  assert.deepEqual(remembered({ ...mate, deeds }, war), [
    `Shot you down twice, last at the ${front}, sector 2, last time out`,
    `Shot ${Foe} down in sector 8, two runs back`,
    `Lost Lark to ${Foe}, three runs back`,
    'Lost Opal in sector 4, four runs back',
  ]);
  assert.deepEqual(remembered(mate, war), []);
});

test('the world says who did it: a mate and a rival each, with what hit them', () => {
  const c = picked(2), side = 'compact', mates = squadronFor(c, side, rankPerks(9)), [pilot] = castFor(c, side);
  const run = createRun(5, [], 'wayfarer', side, {}, 0, castFor(c, side), mates);
  const it = { ...run, sector: 6, planet: false, twist: null, territory: { kind: 'rival', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'attack', wing: 3 } };
  const sim = createSim({ ...sectorOptions(it), ship: shipStats({ ...startingProgress(7), side }) });
  sim.enemies.length = 0;
  const rival = sim.spawnRival(pilot, new Vector3(0, 0, -600));
  const shot = (target, source, owner) => {
    target.arrival = 0;
    target.dmg.shield = 0;
    target.dmg.hull = 1;
    sim.projectiles.spawn({ pos: target.flight.position.clone(), vel: new Vector3(0, -420, 0), damage: 1e6, owner, side: owner === 'enemy' ? 'hegemony' : 'compact', life: 1, radius: 5, damageKind: 'explosive', source });
    for (let i = 0; i < 30 && target.alive; i++) sim.step(1 / 60, { aimDir: new Vector3(0, 0, -1), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, fire: false, secondary: false, roll: 0, strafe: 0 });
    assert.ok(!target.alive, 'the set-up: down');
  };
  const w = sim.wing.find((x) => x.mate);
  shot(w, rival.id, 'enemy');
  assert.deepEqual(sim.pilotLog[w.mate.id].downed, { how: 'burned', by: 'other', who: pilot.id, sector: 6, kind: 'explosive' });
  const other = sim.wing.find((x) => x.mate && x.alive);
  shot(rival, other.id, 'wing');
  assert.deepEqual(sim.pilotLog[pilot.id].downed, { how: 'burned', by: 'other', who: other.mate.id, sector: 6, kind: 'explosive' });
  const second = sim.spawnRival(castFor(c, side)[1], new Vector3(0, 0, -900));
  shot(sim.player, second.id, 'enemy');
  assert.deepEqual(sim.pilotLog[second.pilot.id].felled, { sector: 6, kind: 'explosive' });
});

test('a leg after a leg keeps who downed you', () => {
  const felled = { sector: 4, kind: 'energy' };
  assert.deepEqual(foldMet({ a: log({ felled, killedYou: true }) }, { a: log() }).a.felled, felled);
  assert.deepEqual(foldMet({ a: log() }, { a: log({ felled, killedYou: true }) }).a.felled, felled);
});

test('a squadmate is missed only while their place is unfilled, and only by one who flew with them', () => {
  const w = warOf(3), [a, b, c] = w.campaign.squadron.compact;
  for (let seed = 1; ; seed++) {
    assert.ok(seed < 400, 'a seed where a dies and the others live');
    const after = bank(w, { [a]: log({ downed: { how: 'brokeUp', by: 'other' } }) }, { seed });
    if (find(after, 'compact', a) || !find(after, 'compact', b) || !find(after, 'compact', c)) continue;
    const name = find(w, 'compact', a).callsign;
    const past = pastFor(after, 'compact', 3);
    assert.equal(past.fallen, name);
    assert.deepEqual([...past.knew].sort(), [b, c].sort());
    assert.equal(pastFor(after, 'compact', after.campaign.squadron.compact.length).fallen, null, 'every place taken');
    const loaded = mergeProgress(JSON.parse(JSON.stringify({ ...startingProgress(3), war: after })), 3).war;
    assert.deepEqual(pastFor(loaded, 'compact', 3), past);
    break;
  }
});

test("a mate never names a lost friend whose callsign someone else now flies under", () => {
  const c = picked(2), [first, second] = c.rosters.compact;
  const lost = (name) => ({ what: 'lost', who: 'pdead', by: 'pfoe', name, at: 1 });
  const deeds = [lost(second.callsign), lost('NOBODYS')];
  const campaign = { ...c, rosters: { ...c.rosters, compact: c.rosters.compact.map((p) => (p.id === first.id ? { ...p, deeds } : p)) } };
  assert.deepEqual(squadronFor(campaign, 'compact', rankPerks(9))[0].deeds.map((d) => d.name), ['NOBODYS']);
});

test('the war and what a run takes of it carry through legs, warps and the next front', () => {
  const c = picked(2), past = { fallen: 'LARK', knew: ['x'], changedSides: true };
  const run = createRun(5, [], 'wayfarer', 'compact', {}, 0, [], squadronFor(c, 'compact', rankPerks(9)), '', past);
  const fake = { cleared: true, score: 0, bounty: 0, rescue: 0, chips: 0, kills: 0, ship: shipStats(startingProgress(3), 'wayfarer'), pilotLog: {}, scan: 0, wing: [], beacon: null, combo: 1, comboTimer: 0, flawless: true, loadout: {}, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' }, player: { dmg: { hull: 1, hullMax: 1, shield: 0 }, flight: { boost: 1 }, secondaries: [], modules: [], ability: null, novaArmed: false, overcharge: 0, perkUses: {}, selected: 0, consumables: [], pick: 0 } };
  for (const next of [advanceRun(run, fake, routeCards(run)[0]), foldLeg(run, fake, 'surface')]) {
    assert.deepEqual(sectorOptions(next).sector.radio.knew, ['x']);
  }
  // A front won: the next one keeps the clock, the side, and the deeds of the veterans carried over.
  let war = { ...warOf(), campaign: { ...picked(2), line: 99 } };
  const vet = war.campaign.rosters.compact.find((p) => p.xp >= 12);
  const deeds = [{ what: 'got', who: 'you', at: 1, front: war.campaign.front.name }];
  war = { ...war, campaign: { ...war.campaign, rosters: { ...war.campaign.rosters, compact: war.campaign.rosters.compact.map((p) => (p.id === vet.id ? { ...p, deeds } : p)) } } };
  const before = war.campaign.number;
  for (let seed = 1; war.campaign.number === before || !find(war, 'compact', vet.id); seed++) {
    assert.ok(seed < 100, 'a win the veteran lives through');
    const run2 = { side: 'compact', sector: 20, seed, war: { line: 99, squadron: [] } };
    const out = bankWar({ ...warOf(), campaign: war.campaign }, run2, { ...NO_TALLY, rivalCleared: 20 }, {});
    if (find(out.war, 'compact', vet.id) && out.war.campaign.number > before) war = out.war;
  }
  assert.deepEqual([war.flown, war.lastSide, find(war, 'compact', vet.id).deeds], [1, 'compact', deeds]);
});
