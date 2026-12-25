// The side marks (the radar sides design): whose ship it is, on the radar, the HUD's markers, the edge arrows and the
// legend; your side always the ally blue, each other side its own colour and shape.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { ALLY_COLOR, TYPE_COLORS } from '../src/gen/palettes.js';
import { MARK_ORDER, SIDE_MARKS, legendRows, markOf, sidesPresent } from '../src/ui/sidemarks.js';

const flying = (side) => shipStats({ ...startingProgress(1), side });
/** A quiet belt sim flying for `side` (null: unaligned), its holder `raiders`. */
const field = (side, raiders = 'rogue') => createSim({ seed: 5, environment: 'belt', loadout: mergeLoadout({}), ship: flying(side), raiders });
let along = 0;
const spawn = (sim, role, side) => sim.spawnEnemy(role, new Vector3((along += 40), 0, -300), undefined, undefined, { side });
const legend = (sim) => legendRows(sidesPresent(sim), sim.player.side).map((r) => r.label);

test('the table: five marks, each its own colour and shape; your side the ally blue in a dot', () => {
  assert.deepEqual(MARK_ORDER, ['ally', 'compact', 'hegemony', 'bloom', 'rogue']);
  assert.deepEqual(Object.keys(SIDE_MARKS).sort(), [...MARK_ORDER].sort());
  assert.deepEqual([SIDE_MARKS.ally.color, SIDE_MARKS.ally.shape], [ALLY_COLOR, 'dot']);
  const marks = MARK_ORDER.map((k) => SIDE_MARKS[k]);
  assert.equal(new Set(marks.map((m) => m.color)).size, 5, 'five colours');
  assert.equal(new Set(marks.map((m) => m.shape)).size, 5, 'five shapes');
  for (const m of marks) assert.equal(m.css, `#${m.color.toString(16).padStart(6, '0')}`);
  const types = new Set(Object.values(TYPE_COLORS).map((t) => t.hex));
  for (const m of marks) assert.ok(!types.has(m.color), 'no mark is a type colour');
});

test('flying for the Compact: the Hegemony in its colour, the Bloom and rogues in theirs, your wing the ally', () => {
  const sim = field('compact', 'hegemony');
  assert.equal(markOf(spawn(sim, 'dart', 'hegemony'), sim), SIDE_MARKS.hegemony);
  assert.equal(markOf(spawn(sim, 'dart', 'rogue'), sim), SIDE_MARKS.rogue);
  assert.equal(markOf(spawn(sim, 'leech'), sim), SIDE_MARKS.bloom, 'a creature is the Bloom');
  const [w] = sim.callWing();
  assert.equal(markOf(w, sim), SIDE_MARKS.ally);
});

test('flying for the Hegemony: the Compact in its colour, and your own side, whatever it is, the ally', () => {
  const sim = field('hegemony', 'compact');
  assert.equal(markOf(spawn(sim, 'dart', 'compact'), sim), SIDE_MARKS.compact);
  assert.equal(markOf(sim.callWing()[0], sim), SIDE_MARKS.ally);
  const yours = field('compact', 'compact'); // a ship of your own side (none fights you, but the rule holds)
  assert.equal(markOf(spawn(yours, 'dart', 'compact'), yours), SIDE_MARKS.ally);
});

test('an unaligned pilot sees every side in its own colour, and their wing the ally', () => {
  const sim = field(null);
  for (const side of ['compact', 'hegemony', 'rogue']) assert.equal(markOf(spawn(sim, 'dart', side), sim), SIDE_MARKS[side]);
  assert.equal(markOf(spawn(sim, 'jelly'), sim), SIDE_MARKS.bloom);
  assert.equal(markOf(sim.callWing()[0], sim), SIDE_MARKS.ally);
});

test('the boss, its parts and a ground target keep their own look: no side mark', () => {
  const sim = field('compact', 'hegemony');
  const boss = sim.spawnBoss(new Vector3(0, 0, -600), 'carrier');
  assert.equal(boss.side, 'hegemony');
  assert.equal(markOf(boss, sim), null);
  const part = boss.parts[0];
  assert.ok(part, 'the carrier has parts');
  assert.equal(markOf(part, sim), null);
  const free = { ...part, mount: { host: boss, free: true } }; // a part flying free, or one of a split boss's ships
  assert.equal(markOf(free, sim), null);
  const gun = { side: 'hegemony', grounded: true };
  assert.equal(markOf(gun, sim), null);
});

test('a part riding a ground target keeps its own look, as its host does', () => {
  const sim = field('compact', 'hegemony');
  const host = { side: 'hegemony', grounded: true, mount: null };
  assert.equal(markOf({ side: 'hegemony', grounded: false, mount: { host, free: false } }, sim), null);
});

test('a part riding any other ship wears its host’s mark', () => {
  const sim = field('compact', 'hegemony');
  const host = spawn(sim, 'dart', 'rogue');
  assert.equal(markOf({ side: 'rogue', grounded: false, mount: { host, free: false } }, sim), SIDE_MARKS.rogue);
});

test('the legend: only the sides present, in a fixed order, coming and going', () => {
  const sim = field('compact', 'hegemony');
  assert.deepEqual(legend(sim), [], 'nothing but you: no rows');
  const dart = spawn(sim, 'dart', 'hegemony');
  assert.deepEqual(legend(sim), ['HEGEMONY']);
  const rogue = spawn(sim, 'dart', 'rogue'); // a raid jumps in
  spawn(sim, 'leech');
  assert.deepEqual(legend(sim), ['HEGEMONY', 'BLOOM', 'ROGUES']);
  sim.callWing();
  assert.deepEqual(legend(sim), ['COMPACT', 'HEGEMONY', 'BLOOM', 'ROGUES'], 'your side under its own name, first');
  dart.alive = false;
  rogue.alive = false;
  assert.deepEqual(legend(sim), ['COMPACT', 'BLOOM']);
  for (const w of sim.wing) w.alive = false;
  assert.deepEqual(legend(sim), ['BLOOM']);
});

test('the legend’s rows: each its mark’s shape and colour', () => {
  const sim = field(null);
  spawn(sim, 'dart', 'compact');
  spawn(sim, 'dart', 'rogue');
  sim.callWing();
  const rows = legendRows(sidesPresent(sim), sim.player.side);
  assert.deepEqual(rows.map((r) => [r.label, r.shape, r.color]), [
    ['ALLIES', 'dot', ALLY_COLOR], ['COMPACT', SIDE_MARKS.compact.shape, SIDE_MARKS.compact.color], ['ROGUES', SIDE_MARKS.rogue.shape, SIDE_MARKS.rogue.color],
  ]);
});

test('the legend never gives a hidden ship away, unless a scan runs; the boss and its parts add no side', () => {
  const sim = field('compact', 'hegemony');
  const hidden = spawn(sim, 'dart', 'rogue');
  hidden.hidden = true;
  sim.spawnBoss(new Vector3(0, 0, -600), 'carrier');
  assert.deepEqual(legend(sim), []);
  sim.scan = 3;
  assert.deepEqual(legend(sim), ['ROGUES']);
});

test('the legend counts the whole sector, not only the radar’s range, and a distress freighter for your side', () => {
  const sim = field('hegemony', 'compact');
  sim.spawnEnemy('dart', new Vector3(0, 0, -5000), undefined, undefined, { side: 'compact' });
  assert.deepEqual(legend(sim), ['COMPACT']);
  sim.freighters = [{ alive: true, side: 'hegemony' }];
  assert.deepEqual(legend(sim), ['HEGEMONY', 'COMPACT']);
});

test('nothing in the legend while your ship is destroyed', () => {
  const sim = field('compact', 'hegemony');
  spawn(sim, 'dart', 'hegemony');
  sim.player.alive = false;
  assert.equal(sidesPresent(sim), 0);
});
