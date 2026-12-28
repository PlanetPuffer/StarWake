// Side ships (docs/superpowers/specs/2026-12-07-side-ships-design.md): a ship only its side flies, and the Shepherd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  startingProgress, mergeProgress, buy, chooseShip, chooseSide, choosePerk, flyable, refusalOf, priceOf, shipStats,
  SHIP_IDS, SHARED_SHIPS, SHIPS, TRACKS, trackIds,
} from '../src/sim/progress.js';
import { mateShip } from '../src/sim/squadron.js';
import { planArrival } from '../src/sim/wing.js';
import { createRng } from '../src/core/rng.js';
import { createRun } from '../src/sim/run.js';
import { bayModel } from '../src/sim/landing.js';
import { aboard } from './landingkit.js';
import { hangarSections, shopCategories } from '../src/ui/hangar.js';
import { PERK_CHOICES, figures } from './sidebands.js';
import { BANDS, REFERENCE_SECTOR, STOCK, cost, flying as modelled, racksOf, raidCost } from './curvekit.js';
import { packPips } from '../src/ui/deckmodel.js';
import { masteryPanel, shipSheet, trackEffect, viewAfter } from '../src/ui/dockmodel.js';

const LIEUTENANT = 60;
const BUY = { kind: 'ship', id: 'shepherd' };
/** A rich pilot flying for `side` with `points` of standing with it. */
const pilot = (side = 'compact', points = LIEUTENANT, more = {}) => ({
  ...startingProgress(7), credits: 100000, side, standing: side ? { [side]: { points } } : {}, ...more,
});
/** Progress owning the Shepherd and flying it for the Compact. */
const flying = () => chooseShip(buy(pilot(), BUY).progress, 'shepherd');

test('the Ironclad is the Hegemony\'s, rank 3, 3,000 credits, sold and flown only for it', () => {
  const s = SHIPS.ironclad, buyIt = { kind: 'ship', id: 'ironclad' };
  assert.deepEqual([s.side, s.rank, s.signature, s.milestone, s.speed, s.turn, s.boost, s.hull, s.shield, s.fireRate, s.range, s.damage],
    ['hegemony', 3, 'mounts', null, 0.85, 1, 0.85, 1.07, 1, 1, 1, 0.76]);
  assert.deepEqual(s.slots, { secondary: [1, 3], module: [1, 2] });
  assert.equal(priceOf(pilot('hegemony'), buyIt), 3000);
  assert.equal(refusalOf(pilot('compact'), buyIt), 'side');
  assert.equal(refusalOf(pilot('hegemony', LIEUTENANT - 1), buyIt), 'rank');
  const flown = chooseShip(buy(pilot('hegemony'), buyIt).progress, 'ironclad');
  assert.equal(flown.ship, 'ironclad');
  assert.equal(chooseSide(flown, 'compact').ship, 'wayfarer');
  assert.equal(TRACKS.mounts.step, 0.3);
  for (const id of SHARED_SHIPS) assert.equal(shipStats(flown, id).turrets, null, id);
});

test('the Shepherd is a seventh ship, the Compact rank 3, 3,000 credits; the shared ships are the six', () => {
  assert.deepEqual(SHIP_IDS, ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock', 'switchblade', 'shepherd', 'ironclad', 'grafter']);
  assert.deepEqual(SHARED_SHIPS, SHIP_IDS.slice(0, 6));
  for (const id of SHARED_SHIPS) assert.equal(SHIPS[id].side, undefined, id);
  const s = SHIPS.shepherd;
  assert.deepEqual([s.side, s.rank, s.signature, s.milestone, s.speed, s.turn, s.boost, s.hull, s.shield, s.fireRate, s.range, s.damage],
    ['compact', 3, 'hangar', null, 1, 1.05, 1, 0.9, 1, 1, 1, 0.75]);
  assert.deepEqual(s.slots, { secondary: [1, 2], module: [1, 2] });
  assert.equal(priceOf(pilot(), BUY), 3000);
});

test('a side ship is sold only while you fly for its side, from its rank', () => {
  assert.equal(refusalOf(pilot(null), BUY), 'side');
  assert.equal(refusalOf(pilot('hegemony'), BUY), 'side');
  assert.equal(refusalOf(pilot('compact', LIEUTENANT - 1), BUY), 'rank');
  assert.equal(refusalOf(pilot(), BUY), null);
});

test('it is flyable only while you fly for its side; its tracks and slots are sold while it is not', () => {
  const p = flying();
  assert.equal(p.ship, 'shepherd');
  assert.ok(flyable(p, 'shepherd'));
  assert.ok(flyable(p, 'wayfarer'));
  assert.ok(!flyable(p, 'gunship'), 'not owned');
  const away = chooseSide(p, 'hegemony');
  assert.equal(away.ship, 'wayfarer', 'switching sides while flying it puts you in the Wayfarer');
  assert.ok(!flyable(away, 'shepherd'));
  assert.equal(chooseShip(away, 'shepherd'), away, 'refused');
  assert.equal(refusalOf(away, { kind: 'track', ship: 'shepherd', id: 'hangar' }), null);
  assert.equal(refusalOf(away, { kind: 'slot', ship: 'shepherd', group: 'module' }), null);
  const back = chooseSide(away, 'compact');
  assert.equal(back.ship, 'wayfarer', 'switching back does not choose it again');
  assert.ok(flyable(back, 'shepherd'), 'still owned');
});

test('a save flying a side ship it may not fly loads in the Wayfarer, the ship still owned', () => {
  const saved = JSON.parse(JSON.stringify(flying()));
  assert.equal(mergeProgress(saved, 1).ship, 'shepherd');
  for (const side of ['hegemony', null, 'bloom']) {
    const p = mergeProgress({ ...saved, side }, 1);
    assert.equal(p.ship, 'wayfarer', String(side));
    assert.deepEqual(p.fleet.shepherd, saved.fleet.shepherd);
  }
});

/** The pack's record with none of its perks. */
const UNTAUGHT = { finish: false, picket: false, guard: false, hunt: false, mind: false, tactics: false };

test('the Hangar track raises the drones +30% a level and nothing else; only the Shepherd has a pack', () => {
  assert.equal(TRACKS.hangar.step, 0.3);
  assert.deepEqual(trackIds('shepherd').at(-1), 'hangar');
  const stock = shipStats(flying(), 'shepherd');
  assert.deepEqual(stock.pack, { count: 6, rebuild: 5, damage: 1, ...UNTAUGHT });
  const p = flying();
  p.fleet.shepherd.tracks.hangar = 5;
  assert.ok(Math.abs(shipStats(p, 'shepherd').pack.damage - 2.2) < 1e-9);
  assert.equal(shipStats(p, 'shepherd').damage, stock.damage, 'not the gun');
  for (const id of SHARED_SHIPS) assert.equal(shipStats(p, id).pack, null, id);
});

/** The Shepherd owned and mastered with `perks` chosen. */
const mastered = (perks) => ({ ...flying(), mastery: { shepherd: { points: 100, perks } } });

test("each of the Shepherd's perks teaches its pack one thing, at its cost, and they stack", () => {
  const pack = (perks) => shipStats(mastered(perks), 'shepherd').pack;
  const stock = { count: 6, damage: 1, rebuild: 5, ...UNTAUGHT };
  const damage = (choice, i) => SHIPS.shepherd.perks[i][choice === 'b' ? 1 : 0].cost.reduce((n, [path, , v]) => (path === 'pack.damage' ? n * v : n), 1);
  for (const [perks, taught] of [['aaa', ['finish', 'guard', 'mind']], ['bbb', ['picket', 'hunt', 'tactics']]]) {
    const now = pack([...perks]);
    assert.ok(Math.abs(now.damage - [...perks].reduce((n, c, i) => n * damage(c, i), 1)) < 1e-9);
    assert.deepEqual({ ...now, damage: 1 }, { ...stock, rebuild: perks[0] === 'a' ? 6 : 5, ...Object.fromEntries(taught.map((k) => [k, true])) });
  }
});

test("the Shepherd's perks are chosen, kept in the save and shown as every ship's are; its sheet says what the pack does", () => {
  const p = choosePerk(mastered(['a', 'a', 'a']), 'shepherd', 2, 'b');
  assert.deepEqual(p.mastery.shepherd.perks, ['a', 'b', 'a']);
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(p)), 1).mastery.shepherd.perks, ['a', 'b', 'a']);
  const chosen = masteryPanel(p, 'shepherd').ranks.map((r) => r.perks.find((x) => x.chosen).name);
  assert.deepEqual(chosen, ['Finish the job', 'Hunt', "Wingman's mind"]);
  assert.deepEqual(shipSheet(p, 'shepherd').traits.map((t) => t.name), ['Drone bay', ...chosen]);
  assert.deepEqual(shipSheet({ ...p, mastery: {} }, 'shepherd').traits.map((t) => t.name), ['Drone bay']);
  // A save from before its perks (PR 1), mastered already: the first of each until you choose.
  assert.deepEqual(mergeProgress({ ...JSON.parse(JSON.stringify(p)), mastery: { shepherd: { points: 100, perks: [] } } }, 1).mastery.shepherd.perks, ['a', 'a', 'a']);
});


test('no wingman, squadron mate or rival flies a side ship', () => {
  for (let seed = 0; seed < 400; seed++) {
    assert.ok(SHARED_SHIPS.includes(mateShip({ seed })), `mate ${seed}`);
    const rng = createRng(seed);
    for (const w of planArrival(rng, 4)) assert.ok(SHARED_SHIPS.includes(w.ship), `arrival ${seed}`);
  }
});

test("the landing's change of ship offers only ships you can fly", () => {
  const { sim } = aboard();
  const listed = (side) => bayModel(createRun(7, [], 'wayfarer', side), sim, { ...flying(), side, ship: 'wayfarer' }).ships.map((c) => c.id);
  assert.deepEqual(listed('compact'), ['shepherd']);
  assert.deepEqual(listed('hegemony'), []);
});

const ships = (p) => hangarSections(p).find((s) => s.title === 'Ships').cards;
const card = (p) => ships(p).find((c) => c.key === 'ship:shepherd');

test('the dock lists the Shepherd only for the side that flies it, or once owned', () => {
  for (const side of [null, 'hegemony']) assert.equal(card(pilot(side)), undefined, String(side));
  assert.equal(ships(pilot(null)).length, 8); // the six, the Switchblade and the one nobody knows
  assert.equal(ships(pilot()).length, 9);
  const before = card(pilot('compact', 0));
  assert.deepEqual([before.effect, before.label, before.action], ['Lieutenant with the Compact', 'Buy 3000', null]);
  assert.deepEqual([card(pilot()).label, card(pilot()).action], ['Buy 3000', 'buy']);
  const away = card(chooseSide(flying(), 'hegemony'));
  assert.deepEqual([away.label, away.action, away.owned], ['Compact only', null, true]);
  assert.match(away.effect, /Fly for the Compact to fly it/);
});

test("the Shop's Your side category offers the side's ship beside its gear", () => {
  const side = (p) => shopCategories(p).find((c) => c.id === 'side');
  assert.deepEqual(side(pilot()).sections.map((s) => s.title), ['Gear', 'Abilities', 'Ship']);
  assert.deepEqual(side(pilot()).sections.at(-1).cards.map((c) => c.key), ['ship:shepherd']);
  assert.deepEqual(side(pilot('hegemony')).sections.at(-1).cards.map((c) => c.key), ['ship:ironclad']);
  assert.deepEqual(side(pilot('bloom')).sections.at(-2).cards.map((c) => c.key), ['ship:grafter']);
});

test('its sheet shows the trait and the Hangar track; a view of an unlisted ship falls back to the flown one', () => {
  const sheet = shipSheet(flying(), 'shepherd');
  assert.equal(sheet.traits[0].name, 'Drone bay');
  assert.equal(sheet.signature, 'Signature track: Hangar, +30% drone damage');
  assert.equal(trackEffect(flying(), 'shepherd', 'hangar'), 'Hangar 1 → 2 · Drone damage 100% → 130%');
  assert.equal(viewAfter('shepherd', pilot(), pilot('hegemony')), 'wayfarer');
  assert.equal(viewAfter('shepherd', pilot('compact', 0), pilot()), 'shepherd');
});

test("the HUD's drone pips: one a drone, unlit while lost, only on the Shepherd", () => {
  const drones = Array.from({ length: 7 }, (_, i) => ({ alive: i !== 2 && i < 6 }));
  const sim = { ship: shipStats(flying(), 'shepherd'), pack: { drones, rebuild: 2 } };
  assert.deepEqual(packPips(sim), { out: [true, true, false, true, true, true], next: 0.6 });
  assert.equal(packPips({ ship: shipStats(pilot(), 'wayfarer'), pack: sim.pack }), null);
});

// The bands are held with no perks by curve.test.js and squadbands.js (their `flownBy`), and the wave bands with each
// choice of a side ship's perks here.
for (const [side, ship] of [['compact', 'shepherd'], ['hegemony', 'ironclad']]) test(`every wave band holds for the ${SHIPS[ship].name} with each of its eight perk choices`, (t) => {
  for (const perks of PERK_CHOICES) {
    const { worst, least, holds } = figures(side, ship, SHIPS[ship].rank, perks);
    const broken = [...Object.entries(worst).filter(([, [v]]) => v > 1), ...Object.entries(least).filter(([, [v]]) => v < 1)];
    t.diagnostic(`${perks.join('')}: attrition ${worst.attrition[0].toFixed(3)}, gunned ${least.gunned[0].toFixed(3)}`);
    assert.ok(holds, `${perks.join('')}: ${broken.map(([k, [v, where]]) => `${k} ${v.toFixed(3)} ${where}`).join(', ')}`);
  }
});

for (const rack of racksOf('grafter')) test(`every wave band holds for the Grafter with its ${rack} stolen guns, with no perks and with each of its eight choices`, (t) => {
  for (const perks of [[], ...PERK_CHOICES]) {
    const { worst, least, holds } = figures('bloom', 'grafter', SHIPS.grafter.rank, perks, undefined, rack);
    t.diagnostic(`${perks.join('') || 'none'}: ${[...Object.entries(worst), ...Object.entries(least)].map(([k, [v, where]]) => `${k} ${v.toFixed(3)} ${where}`).join(', ')}`);
    assert.ok(holds, perks.join(''));
  }
});

// The raid is outside the wave bands (curve.test.js holds it with no perks), and its gunned floor is the Grafter's tightest.
test('a Compact raid stays above the gunned floor with the best stolen guns and each of the eight choices', (t) => {
  const ref = cost(REFERENCE_SECTOR, STOCK).attrition;
  for (const perks of PERK_CHOICES) {
    const gunned = raidCost(12, modelled('grafter', 5, 5, 'bloom', perks, { rack: 'best' }), 'compact', { side: 'bloom' }).attrition / ref;
    t.diagnostic(`${perks.join('')} ${gunned.toFixed(3)}`);
    assert.ok(gunned >= BANDS.gunned, `${perks.join('')} ${gunned.toFixed(3)}`);
  }
});
