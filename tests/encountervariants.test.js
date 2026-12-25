// The Encounters tab's variants: each design of an entry, a Ship's elites once met, and every combination of a
// boss's hull and part designs, each step changing one of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { buildersOf, planRole, planSideShip } from '../src/gen/sidekits.js';
import { SATELLITE_DESIGNS } from '../src/gen/satellites.js';
import { bossParts } from '../src/sim/bossparts.js';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { designLooks, encounterVariants } from '../src/sim/encountervariants.js';
import { ENCOUNTER_PAGES, entrySide } from '../src/sim/encounterpages.js';
import { sideCopy } from '../src/sim/sides.js';
import { KITS } from '../src/sim/kits.js';

const SHIPS = ENCOUNTER_SECTIONS.find((s) => s.title === 'Ships').ids;
const BOSSES = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;

/**
 * The designs a boss's look builds, each tagged with its place (the host's, then each part kind's, in bossParts
 * order), so a look that mounted other kinds, or in another order, builds different strings.
 */
function bossDesigns(role, look) {
  const host = planRole(createRng(look), role);
  const parts = bossParts(host, look);
  const kinds = [...new Set(parts.map((p) => p.role))];
  return [`host:${host.design}`, ...kinds.map((k) => `${k}:${parts.find((p) => p.role === k).plan.design}`)];
}

/** Every entry of every page, with the side it is staged for there. */
const ENTRIES = ENCOUNTER_PAGES.flatMap((p) => p.sections.flatMap((s) => s.ids.map((id) => [id, entrySide(p.id, id)])));

test('every entry of every page has variants, each with its own key, staged for its side', () => {
  for (const [id, side] of ENTRIES) {
    const variants = encounterVariants(id, {}, side);
    assert.ok(variants.length >= 1, id);
    assert.equal(new Set(variants.map((v) => v.key)).size, variants.length, `${id}: a key twice`);
    for (const v of variants) {
      assert.ok(typeof v.label === 'string' && v.label.length > 0, `${id}: no label`);
      assert.equal(v.side, side, `${id}: staged for ${side}`);
    }
  }
  assert.equal(ENTRIES.filter(([id]) => id === 'dart').length, 3, 'a dart entry for each raider side');
});

test("a role no side builds has its own designs as its variants, each built by its look", () => {
  for (const id of ['jelly', 'mimic', 'flak', 'hive', 'relay']) {
    const variants = encounterVariants(id, {});
    assert.deepEqual(variants.map((v) => v.look), designLooks(id), id);
    for (const v of variants) assert.equal(planShip(createRng(v.look), id).design, v.design, `${id}: ${v.key}`);
    assert.equal(new Set(variants.map((v) => v.design)).size, variants.length, `${id}: a design twice`);
  }
  assert.deepEqual(encounterVariants('jelly', {}).map((v) => v.label), ['Bell', 'Lantern']);
});

test("a type a side builds has that side's design as its variant, named for the side", () => {
  for (const id of ['dart', 'strafer', 'gunboat', 'reaver']) {
    for (const side of buildersOf(id)) {
      const variants = encounterVariants(id, {}, side);
      assert.deepEqual(variants.map((v) => v.design), [`${side}-${id}`], `${side} ${id}`);
      assert.deepEqual(variants.map((v) => v.look), designLooks(id, side), `${side} ${id}`);
      assert.equal(planSideShip(createRng(variants[0].look), id, side).design, variants[0].design);
      assert.equal(variants[0].label, sideCopy(side).short);
    }
  }
  // A host is its side's hull with each of its parts' designs, named for the side.
  for (const [id, side, labels] of [['aegis', 'compact', ['Compact · halo ring']], ['tether', 'hegemony', ['Hegemony · claw arms']], ['buzzsaw', 'rogue', ['Rogues · ripper saw', 'Rogues · grinder saw']]]) {
    const variants = encounterVariants(id, {}, side);
    assert.deepEqual(variants.map((v) => v.label), labels, id);
    for (const v of variants) assert.equal(v.design[0], `${side}-${id}`, id);
  }
  assert.throws(() => encounterVariants('dart', {}), /a dart is built by compact, hegemony, rogue/);
  assert.throws(() => encounterVariants('aegis', {}, 'rogue'), /an aegis is built by compact/);
  assert.throws(() => encounterVariants('jelly', {}, 'bloom'), /a jelly is built by no side/);
});

test("a Ship's elites follow its designs, only once one is met", () => {
  for (const id of SHIPS.filter((s) => Object.hasOwn(KITS, s))) for (const side of buildersOf(id)) {
    const plain = encounterVariants(id, {}, side);
    assert.ok(plain.every((v) => !v.elite), `${id}: an elite before one is met`);
    const met = encounterVariants(id, { [id]: 2 }, side);
    assert.equal(met.length, plain.length * 2, id);
    assert.deepEqual(met.slice(0, plain.length), plain, id);
    met.slice(plain.length).forEach((v, i) => {
      assert.equal(v.elite, true, id);
      assert.equal(v.look, plain[i].look, id);
      assert.equal(v.label, `${plain[i].label} · elite`, id);
    });
  }
  assert.deepEqual(encounterVariants('dart', { strafer: 1 }, 'rogue'), encounterVariants('dart', {}, 'rogue'), "another role's elites");
  assert.ok(encounterVariants('jelly', { jelly: 3 }).every((v) => !v.elite), 'a creature has no elites');
});

test("a boss's variants are every combination of its designs, once each, a step changing one (a warship is one design)", () => {
  const counts = {};
  for (const id of BOSSES) {
    const variants = encounterVariants(id, {});
    const built = variants.map((v) => bossDesigns(id, v.look));
    variants.forEach((v, i) => assert.deepEqual(v.design, built[i].map((d) => d.split(':')[1]), `${id}: ${v.key} builds another`));
    // Every design each place comes in, read from the looks themselves, not from the variants under test.
    const scanned = Array.from({ length: 512 }, (_, look) => bossDesigns(id, look));
    const slots = scanned[0].map((_, k) => new Set(scanned.map((d) => d[k])));
    // (The Ironmaw's hull and the launchers let into it are one drawing; the rest it carries comes in two each.)
    if (!['dreadnought', 'arsenal', 'stormfort', 'ghost'].includes(id)) assert.ok(slots.every((s, k) => s.size >= 2 || (id === 'ironmaw' && (k === 0 || k === 4))), `${id}: a kind with one design (${slots.map((s) => s.size)})`);
    slots.forEach((s, k) => assert.deepEqual(new Set(built.map((d) => d[k])), s, `${id}: place ${k}'s designs`));
    assert.equal(variants.length, slots.reduce((a, s) => a * s.size, 1), `${id}: missing combinations`);
    assert.equal(new Set(built.map((d) => d.join())).size, variants.length, `${id}: a combination twice`);
    for (let i = 1; i < built.length; i++) {
      const changed = built[i].filter((d, k) => d !== built[i - 1][k]).length;
      assert.equal(changed, 1, `${id}: step ${i} changes ${changed}`);
    }
    counts[id] = variants.length;
  }
  assert.deepEqual(counts, { carrier: 8, dreadnought: 1, arsenal: 1, leviathan: 8, stormfort: 1, ghost: 1, maelstrom: 8, ovarch: 8, ironmaw: 16, prism: 4 });
  assert.equal(encounterVariants('carrier', {})[0].label.split(' · ').length, 3);
  assert.match(encounterVariants('carrier', {})[0].label, /^[A-Z][a-z]+ hull · [a-z]+ turrets · [a-z]+ bays$/);
  assert.match(encounterVariants('leviathan', {})[0].label, /^[A-Z][a-z]+ head · [a-z]+ body · [a-z]+ nodes$/);
  assert.match(encounterVariants('ovarch', {})[0].label, /^(Slung|Trailing) sac · [a-z]+ plates · [a-z]+ glands$/);
});

test("the derelict's variants are its satellite designs; a structure has one", () => {
  assert.deepEqual(encounterVariants('derelict', {}).map((v) => v.design), [...SATELLITE_DESIGNS]);
  for (const id of ['tank', 'pod', 'mast', 'silo']) {
    assert.deepEqual(encounterVariants(id, {}).map((v) => v.design), [id], id);
  }
});

test("an entry's variants are worked out once for each elite state, and cannot be changed", () => {
  for (const [id, side] of [['dart', 'compact'], ['jelly', null], ['carrier', null], ['derelict', null], ['silo', null]]) {
    assert.equal(encounterVariants(id, {}, side), encounterVariants(id, {}, side), `${id}: built again`);
    assert.ok(Object.isFrozen(encounterVariants(id, {}, side)) && encounterVariants(id, {}, side).every(Object.isFrozen), `${id}: can be changed`);
  }
  assert.equal(encounterVariants('dart', { dart: 1 }, 'compact'), encounterVariants('dart', { dart: 7 }, 'compact'), 'built again for another count');
  assert.notEqual(encounterVariants('dart', { dart: 1 }, 'compact'), encounterVariants('dart', {}, 'compact'));
  assert.notEqual(encounterVariants('dart', {}, 'compact'), encounterVariants('dart', {}, 'hegemony'), "one side's for another's");
});
