// The ship nobody knows, in the dock (docs/superpowers/specs/2026-12-28-starwake-own-ability-design.md): what the Shop and
// the Loadout say of the story's ship until it is won and unveiled, and that its name is nowhere until then.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FLOWN_IDS, GIVEN_SHIP, SHIPS, mergeProgress, startingProgress } from '../src/sim/progress.js';
import { bankVoyage, giveShip, mergeVoyage } from '../src/sim/voyage.js';
import { PLAYABLE_SIDES } from '../src/sim/sides.js';
import { shopCategories, hangarSections } from '../src/ui/hangar.js';
import { masteryPanel, paneCaption, shipChoices, shipSheet, viewAfter } from '../src/ui/dockmodel.js';
import { MARKS, MYSTERY_LINES, UNKNOWN, linesOf, stageOf, toUnveil, unveiled, veiled } from '../src/ui/mystery.js';
import { peeled } from '../src/render/mysteryship.js';

const at = (done, side = null) => ({ ...startingProgress(3), side, voyage: { heard: 4 * done, done } });
const won = (side = null) => ({ ...at(5, side), voyage: giveShip({ heard: 20, done: 5 }) });
const NAMES = /star\s*wake/i;

test('until it is won, the last ship of the Shop and the Loadout is ???, every figure of it too, at no price and with no button', () => {
  for (const side of [null, ...PLAYABLE_SIDES]) for (const done of [0, 2, 4]) {
    const p = at(done, side), ships = hangarSections(p, UNKNOWN).find((s) => s.title === 'Ships').cards, card = ships.at(-1);
    assert.deepEqual([card.name, card.price, card.label, card.action, card.purchase, card.owned], [MARKS, null, null, null, null, false]);
    assert.equal(card.blurb, done ? MYSTERY_LINES[done - 1] : '');
    const choice = shipChoices(p, p.ship).at(-1);
    assert.deepEqual([choice.name, choice.flying], [MARKS, false]);
    assert.notEqual(choice.refused, null, 'never to be chosen');
    assert.ok(choice.differs.length === 9 && choice.differs.every((d) => d.value === MARKS) && choice.differs.at(-1).label === 'Ability');
    const sheet = shipSheet(p, UNKNOWN);
    assert.ok(sheet.rows.length === 8 && sheet.rows.every((r) => r.value === MARKS && r.now === 0));
    assert.equal(masteryPanel(p, UNKNOWN), null);
  }
});

test('its name is nowhere in what the dock draws of it, nor in an id', () => {
  for (const done of [0, 1, 2, 3, 4, 5]) {
    const p = at(done, 'compact');
    for (const drawn of [shopCategories(p, UNKNOWN), shipSheet(p, UNKNOWN), shipChoices(p, p.ship), paneCaption(p, UNKNOWN)]) assert.doesNotMatch(JSON.stringify(drawn), NAMES);
  }
  assert.doesNotMatch(MYSTERY_LINES.join(' ') + MARKS + UNKNOWN, NAMES);
  assert.ok(!FLOWN_IDS.includes(UNKNOWN) && !(UNKNOWN in SHIPS));
});

test('a line comes with each chapter done, read from the save as it is', () => {
  assert.equal(MYSTERY_LINES.length, 5);
  assert.deepEqual([0, 3].map((n) => linesOf(at(n)).length), [0, 3]);
  const old = mergeProgress({ voyage: { heard: 9, done: 2 } }, 1);
  assert.equal(stageOf(old), 2);
});

test('won, it is unveiled once: until then it is still ???, after it is a ship like the others', () => {
  const p = won('hegemony');
  assert.ok(toUnveil(p) && veiled(p) && !toUnveil(at(4)));
  assert.equal(stageOf(p), 5);
  const after = unveiled(p);
  assert.ok(!veiled(after) && !toUnveil(after));
  assert.equal(viewAfter(UNKNOWN, p, after), GIVEN_SHIP);
  const card = hangarSections(after, GIVEN_SHIP).find((s) => s.title === 'Ships').cards.at(-1);
  assert.deepEqual([card.name, card.owned, card.price, card.action], ['Starwake', true, null, 'loadout-ships']);
  const sold = shopCategories(after, GIVEN_SHIP).find((c) => c.id === 'upgrades').sections.flatMap((s) => s.cards.map((c) => c.key));
  assert.deepEqual(sold, ['item:starfall'], 'its own ability\'s levels, and no track or slot');
  assert.equal(shipChoices(after, after.ship).at(-1).id, GIVEN_SHIP);
  assert.match(shipSheet(after, GIVEN_SHIP).traits.at(-1).name, /Starfall/);
  assert.equal(mergeVoyage(after.voyage).seen, true, 'kept in the save');
  assert.equal(bankVoyage(after.voyage, { heard: 20, done: 5 }).seen, true, 'and through a run');
  assert.equal(mergeVoyage({ heard: 0, done: 0, seen: true }).seen, undefined, 'not without the ship');
});

test('the black is held a moment, then peels all the way off in three seconds', () => {
  assert.equal(peeled(0.4), 0);
  assert.ok(peeled(1.8) > 0.2 && peeled(1.8) < 0.8);
  assert.equal(peeled(3), 1);
});
