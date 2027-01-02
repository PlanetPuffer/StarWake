// The Encounters tab under sides (docs/superpowers/specs/2026-11-26-encounters-sides-design.md): its pages, one per
// side (each opening with the side), then a page for each kind no side builds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NPC_SIDES, OWN_SIDE, PLAYABLE_SIDES, SIDES, SIDE_IDS, SIM_SIDES, sideCopy } from '../src/sim/sides.js';
import { ENCOUNTER_IDS, ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { ENCOUNTER_PAGES, entrySide, pageOf } from '../src/sim/encounterpages.js';
import { RAIDER_SIDES, SIDE_ROLES } from '../src/gen/sidekits.js';
import { KITS } from '../src/sim/kits.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { HULL, LEAVES } from '../src/sim/roguecruiser.js';
import { SHEATH_FROM } from '../src/sim/run.js';
import { foundLine } from '../src/ui/dockmodel.js';
import { SNOW } from '../src/sim/destroyercompact.js';
import { BIG } from '../src/sim/baseraiders.js';
import { BATTLE_FROM } from '../src/sim/battleroute.js';
import { DESTROYER_FROM } from '../src/sim/destroyerwaves.js';
import { RAILGUN } from '../src/sim/hegemonyattacks.js';

const idsOn = (page) => page.sections.flatMap((s) => s.ids);
const sectionIds = (title) => ENCOUNTER_SECTIONS.find((s) => s.title === title).ids;

test("the pages: each side, a side at war's pilots after it, then each kind that no side builds", () => {
  assert.deepEqual(ENCOUNTER_PAGES.map((p) => p.id), ['compact', 'compact-pilots', 'hegemony', 'hegemony-pilots', 'rogue', 'bloom', 'satellites', 'ground', 'ground-war', 'guards', 'bosses', 'capital-ships', 'cruisers']);
  assert.deepEqual(ENCOUNTER_PAGES.map((p) => p.title), ['Compact', 'Compact pilots', 'Hegemony', 'Hegemony pilots', 'Rogues', 'Bloom', 'Satellites', 'Ground', 'Ground war', 'Guards', 'Bosses', 'Capital ships', 'Cruisers']);
  assert.deepEqual(ENCOUNTER_PAGES.map((p) => p.side), ['compact', 'compact', 'hegemony', 'hegemony', 'rogue', 'bloom', null, null, null, null, null, null, null]);
  assert.deepEqual(ENCOUNTER_PAGES.map((p) => p.kind), ['roster', 'pilots', 'roster', 'pilots', 'roster', 'roster', 'roster', 'roster', 'roster', 'roster', 'roster', 'roster', 'roster']);
  for (const p of ENCOUNTER_PAGES) {
    assert.equal(pageOf(p.id), p);
    assert.ok(p.sections.every((s) => s.ids.length > 0), `${p.id}: no empty section`);
  }
  for (const side of SIDE_IDS) assert.deepEqual(pageOf(`${side}-pilots`).sections, [], 'the pilots are the campaign\'s, not the catalogue\'s');
  assert.throws(() => pageOf('crystal'));
});

test("a named pilot's ship is on their side's page, in their side's look", () => {
  for (const side of SIDE_IDS) for (const role of Object.keys(KITS)) assert.equal(entrySide(side, role), side, `${side} ${role}`);
});

test('every encounter is on a page; a shared type on every side that builds it, a side-only one on its own side', () => {
  const where = (id) => ENCOUNTER_PAGES.filter((p) => idsOn(p).includes(id)).map((p) => p.id);
  for (const id of ENCOUNTER_IDS) assert.ok(where(id).length > 0, `${id} is on no page`);
  for (const id of SIDE_ROLES) assert.deepEqual(where(id), RAIDER_SIDES, id);
  for (const [id, side] of Object.entries(OWN_SIDE)) assert.deepEqual(where(id), [side], id);
  for (const id of sectionIds('Creatures')) assert.deepEqual(where(id), ['bloom'], `${id}: the Bloom's creatures, as they are today`);
  for (const title of ['Satellites', 'Ground', 'Ground war', 'Guards', 'Bosses', 'Capital ships', 'Cruisers']) {
    for (const id of sectionIds(title)) assert.deepEqual(where(id), [title.toLowerCase().replace(' ', '-')], id);
  }
});

test("a side's page keeps the catalogue's kinds and order: its shared ships, then its own, then its machines", () => {
  const sections = (id) => pageOf(id).sections.map((s) => [s.title, s.ids]);
  const shared = sectionIds('Ships').filter((id) => SIDE_ROLES.has(id));
  assert.deepEqual(sections('compact'), [['Ships', [...shared, 'aegis', 'destroyercompact']], ['Machines', sectionIds('Machines')]]);
  assert.deepEqual(sections('hegemony'), [['Ships', [...shared, 'tether', 'destroyerhegemony']], ['Machines', sectionIds('Machines')]]);
  assert.deepEqual(sections('rogue'), [['Ships', [...shared, 'reaver']], ['Machines', sectionIds('Machines')]]);
  assert.deepEqual(sections('bloom'), [['Creatures', sectionIds('Creatures')]]);
});

test("an entry's look is its page's side where that side builds it in its own look, else its own", () => {
  assert.equal(entrySide('hegemony', 'dart'), 'hegemony');
  assert.equal(entrySide('rogue', 'reaver'), 'rogue');
  assert.equal(entrySide('bloom', 'jelly'), null);
  assert.equal(entrySide('bosses', 'carrier'), null);
  assert.throws(() => entrySide('compact', 'jelly'), /not on the compact page/);
});

test('every side in the sim has its copy, from one source: who they are, how they fight, what beats them', () => {
  assert.deepEqual(SIM_SIDES, ['compact', 'hegemony', 'rogue', 'bloom']);
  assert.deepEqual(Object.keys(NPC_SIDES).sort(), ['rogue']);
  for (const side of SIM_SIDES) {
    const c = sideCopy(side);
    for (const field of ['name', 'short', 'blurb', 'fights', 'counter']) assert.ok(typeof c[field] === 'string' && c[field].length > 0, `${side}.${field}`);
  }
  for (const side of PLAYABLE_SIDES) assert.equal(sideCopy(side), SIDES[side], 'a playable side is its own record, not a copy');
  assert.match(sideCopy('compact').counter, /Bloom/);
  assert.match(sideCopy('hegemony').counter, /Compact/);
  assert.match(sideCopy('bloom').counter, /Hegemony/);
  assert.match(sideCopy('rogue').counter, /outside the loop/);
  assert.throws(() => sideCopy('crystal'));
});

test("each navy's destroyer has every attack on its page, how to answer it, and what can be shot off it", () => {
  const told = (id) => `${encounterFacts(id).description} ${encounterFacts(id).tip}`;
  const hegemony = told('destroyerhegemony'), compact = told('destroyercompact');
  for (const word of ['Railgun', 'lane', 'Seismic charge', 'ring', 'Big missile', 'opens into six', 'friends', 'gun shot off', 'plate', 'engine']) assert.ok(hegemony.includes(word), word);
  for (const word of ['Eight missiles', 'Penetrating missile', 'past your shield', 'Turned back', 'Jamming', 'snow', 'Drones', 'flares', 'dish shot off', 'rack', 'engine']) assert.ok(compact.includes(word), word);
  assert.ok(hegemony.includes(`${RAILGUN.hold} seconds`) && hegemony.includes(`${RAILGUN.burn} seconds`) && compact.includes(`within ${SNOW.range}`));
  // The slug stops on a great body; one rack of two shot off leaves the other sending.
  assert.ok(hegemony.includes('only planets, moons and great hulls stop its slug') && compact.includes('no more drones come from it'));
  for (const [id, navy] of [['destroyerhegemony', 'Hegemony'], ['destroyercompact', 'Compact']]) {
    assert.equal(foundLine(encounterFacts(id)), `From sector ${DESTROYER_FROM}: ${navy} space · Fleet battles and attacks on your base from sector ${BATTLE_FROM}`);
    assert.equal(BIG.from, BATTLE_FROM, 'the line names one sector for both');
  }
  // No page of a destroyer runs longer than the longest there is, the rogues' cruiser's.
  const long = told('sheath').length;
  assert.ok(hegemony.length <= long && compact.length <= long, `${hegemony.length}, ${compact.length} of ${long}`);
});

test("the rogues' cruiser has a cruiser's page: what it is, its stages, its parts and what each gives, how it runs and comes back", () => {
  const f = encounterFacts('sheath');
  assert.equal(f.section, 'Cruisers');
  assert.deepEqual([f.hull, f.points, f.found.from], [HULL, 600, SHEATH_FROM]);
  assert.deepEqual(f.parts.map((p) => p.role), ['sheathfin', 'sheathgun', 'sheathpoint', 'sheathpeak', 'sheathengine']);
  const told = `${f.description} ${f.tip}`;
  for (const word of ['40%', `${LEAVES * 100}%`, 'combines its attacks', 'fins', 'guns', 'engines', 'stripe', 'armour', 'plate', 'cage', 'bounty']) assert.ok(told.includes(word), word);
  // What shooting each off takes from it is told on the part's own line.
  const gives = [/push is gone/, /their attacks stop/, /lightning is over/, /one beam/, /slower/];
  f.parts.forEach((p, i) => assert.match(p.description, gives[i], p.role));
});
