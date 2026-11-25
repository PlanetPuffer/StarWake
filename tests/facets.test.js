// Faceted parts (a cylinder or cone with `sides`, drawn flat-shaded) and the crystal palette the prism wears.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { part } from '../src/gen/parts.js';
import { factionOf, pickPalette } from '../src/gen/palettes.js';

const { partGeometries } = await import('../src/render/ships.js');

/** The distinct directions among a geometry's side normals (those square to its axis, Z), to 1e-6. */
function sideNormals(g) {
  const n = g.attributes.normal, seen = new Set();
  for (let i = 0; i < n.count; i++) if (Math.abs(n.getZ(i)) < 0.5) seen.add([n.getX(i), n.getY(i)].map((v) => v.toFixed(6)).join());
  return seen;
}

test('a part can carry sides; one without keeps none', () => {
  assert.equal(part('hull', 'cylinder', [1, 1, 1], [0, 0, 0], { sides: 6 }).sides, 6);
  assert.equal(part('hull', 'cylinder', [1, 1, 1], [0, 0, 0]).sides, undefined);
});

test('a six-sided cylinder is drawn as six flat faces round its axis', () => {
  const [g] = partGeometries(part('hull', 'cylinder', [2, 2, 3], [0, 0, 0], { sides: 6 }));
  assert.equal(sideNormals(g).size, 6);
});

test('a six-sided cone is drawn as six flat facets', () => {
  const [g] = partGeometries(part('tip', 'cone', [2, 2, 3], [0, 0, 0], { sides: 6 }));
  const n = g.attributes.normal, seen = new Set();
  for (let i = 0; i < n.count; i++) if (n.getZ(i) < 0.99) seen.add([n.getX(i), n.getY(i), n.getZ(i)].map((v) => v.toFixed(6)).join());
  assert.equal(seen.size, 6, 'one normal per facet');
});

test('the prism and its shards are crystal; creatures and raiders keep their factions', () => {
  assert.equal(factionOf('prism', false), 'crystal');
  assert.equal(factionOf('shard', false), 'crystal');
  assert.equal(factionOf('leech', true), 'creature');
  assert.equal(factionOf('dart', false), 'raider');
});

test('a crystal palette has purple body facets, blue facets, pale mirrors and the boss rim', () => {
  for (let seed = 0; seed < 8; seed++) {
    const p = pickPalette(createRng(seed), 'crystal', 'prism');
    const rgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
    const [br, bg, bb] = rgb(p.body), [dr, dg, db] = rgb(p.dark), [ar, ag, ab] = rgb(p.accent);
    assert.ok(br > bg && bb > bg, 'purple body');
    assert.ok(db > dr && db > dg, 'blue facets');
    assert.ok(Math.min(ar, ag, ab) > 180, 'pale mirrors');
    assert.equal(p.rim, 0xffe6a0, 'the pale gold boss rim on its edges');
    assert.equal(p.finish, 'clean');
  }
});
