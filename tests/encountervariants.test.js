// The Encounters tab's variants: each design of an entry, a Ship's elites once met, and every combination of a
// boss's hull and part designs, each step changing one of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { SATELLITE_DESIGNS } from '../src/gen/satellites.js';
import { bossParts } from '../src/sim/bossparts.js';
import { ENCOUNTER_IDS, ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { designLooks, encounterVariants } from '../src/sim/encountervariants.js';
import { KITS } from '../src/sim/kits.js';

const SHIPS = ENCOUNTER_SECTIONS.find((s) => s.title === 'Ships').ids;
const BOSSES = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;

/**
 * The designs a boss's look builds, each tagged with its place (the host's, then each part kind's, in bossParts
 * order), so a look that mounted other kinds, or in another order, builds different strings.
 */
function bossDesigns(role, look) {
  const host = planShip(createRng(look), role);
  const parts = bossParts(host, look);
  const kinds = [...new Set(parts.map((p) => p.role))];
  return [`host:${host.design}`, ...kinds.map((k) => `${k}:${parts.find((p) => p.role === k).plan.design}`)];
}

test('every encounter has variants, each with its own key', () => {
  for (const id of ENCOUNTER_IDS) {
    const variants = encounterVariants(id, {});
    assert.ok(variants.length >= 1, id);
    assert.equal(new Set(variants.map((v) => v.key)).size, variants.length, `${id}: a key twice`);
    for (const v of variants) assert.ok(typeof v.label === 'string' && v.label.length > 0, `${id}: no label`);
  }
});

test("a role's variants are its designs, each built by its look", () => {
  for (const id of ['dart', 'strafer', 'sniper', 'jelly', 'mimic', 'flak', 'hive', 'relay']) {
    const variants = encounterVariants(id, {});
    assert.deepEqual(variants.map((v) => v.look), designLooks(id), id);
    for (const v of variants) assert.equal(planShip(createRng(v.look), id).design, v.design, `${id}: ${v.key}`);
    assert.equal(new Set(variants.map((v) => v.design)).size, variants.length, `${id}: a design twice`);
  }
  assert.deepEqual(encounterVariants('dart', {}).map((v) => v.label), ['Arrowhead', 'Needle', 'Crescent']);
});

test("a Ship's elites follow its designs, only once one is met", () => {
  for (const id of SHIPS.filter((s) => Object.hasOwn(KITS, s))) {
    const plain = encounterVariants(id, {});
    assert.ok(plain.every((v) => !v.elite), `${id}: an elite before one is met`);
    const met = encounterVariants(id, { [id]: 2 });
    assert.equal(met.length, plain.length * 2, id);
    assert.deepEqual(met.slice(0, plain.length), plain, id);
    met.slice(plain.length).forEach((v, i) => {
      assert.equal(v.elite, true, id);
      assert.equal(v.look, plain[i].look, id);
      assert.equal(v.label, `${plain[i].label} · elite`, id);
    });
  }
  assert.deepEqual(encounterVariants('dart', { strafer: 1 }), encounterVariants('dart', {}), "another role's elites");
  assert.ok(encounterVariants('jelly', { jelly: 3 }).every((v) => !v.elite), 'a creature has no elites');
});

test("a boss's variants are every combination of its designs, once each, a step changing one", () => {
  const counts = {};
  for (const id of BOSSES) {
    const variants = encounterVariants(id, {});
    const built = variants.map((v) => bossDesigns(id, v.look));
    variants.forEach((v, i) => assert.deepEqual(v.design, built[i].map((d) => d.split(':')[1]), `${id}: ${v.key} builds another`));
    // Every design each place comes in, read from the looks themselves, not from the variants under test.
    const scanned = Array.from({ length: 512 }, (_, look) => bossDesigns(id, look));
    const slots = scanned[0].map((_, k) => new Set(scanned.map((d) => d[k])));
    assert.ok(slots.every((s) => s.size >= 2), `${id}: a kind with one design (${slots.map((s) => s.size)})`);
    slots.forEach((s, k) => assert.deepEqual(new Set(built.map((d) => d[k])), s, `${id}: place ${k}'s designs`));
    assert.equal(variants.length, slots.reduce((a, s) => a * s.size, 1), `${id}: missing combinations`);
    assert.equal(new Set(built.map((d) => d.join())).size, variants.length, `${id}: a combination twice`);
    for (let i = 1; i < built.length; i++) {
      const changed = built[i].filter((d, k) => d !== built[i - 1][k]).length;
      assert.equal(changed, 1, `${id}: step ${i} changes ${changed}`);
    }
    counts[id] = variants.length;
  }
  assert.deepEqual(counts, { carrier: 8, dreadnought: 16, leviathan: 8, ringfort: 16, maelstrom: 8, ovarch: 8, ironmaw: 64, prism: 4 });
  assert.equal(encounterVariants('carrier', {})[0].label.split(' · ').length, 3);
  assert.match(encounterVariants('carrier', {})[0].label, /^[A-Z][a-z]+ hull · [a-z]+ turrets · [a-z]+ bays$/);
  assert.match(encounterVariants('dreadnought', {})[0].label, /^[A-Z][a-z]+ hull · [a-z]+ turrets · [a-z]+ vents · [a-z]+ batteries$/);
  assert.match(encounterVariants('leviathan', {})[0].label, /^[A-Z][a-z]+ head · [a-z]+ body · [a-z]+ nodes$/);
  assert.match(encounterVariants('ringfort', {})[0].label, /^[A-Z][a-z]+ hub · /);
  assert.match(encounterVariants('ovarch', {})[0].label, /^(Slung|Trailing) sac · [a-z]+ plates · [a-z]+ glands$/);
});

test("the derelict's variants are its satellite designs; a structure has one", () => {
  assert.deepEqual(encounterVariants('derelict', {}).map((v) => v.design), [...SATELLITE_DESIGNS]);
  for (const id of ['tank', 'pod', 'mast', 'silo']) {
    assert.deepEqual(encounterVariants(id, {}).map((v) => v.design), [id], id);
  }
});

test("an entry's variants are worked out once for each elite state, and cannot be changed", () => {
  for (const id of ['dart', 'jelly', 'carrier', 'derelict', 'silo']) {
    assert.equal(encounterVariants(id, {}), encounterVariants(id, {}), `${id}: built again`);
    assert.ok(Object.isFrozen(encounterVariants(id, {})) && encounterVariants(id, {}).every(Object.isFrozen), `${id}: can be changed`);
  }
  assert.equal(encounterVariants('dart', { dart: 1 }), encounterVariants('dart', { dart: 7 }), 'built again for another count');
  assert.notEqual(encounterVariants('dart', { dart: 1 }), encounterVariants('dart', {}));
});
