// The escort freighter's two looks (gen/shipkit/freighters.js, render/freighterlook.js): only a look, dealt by seed, both in every convoy, and what each loses as its hull goes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { createRng } from '../src/core/rng.js';
import { wornPalette } from '../src/gen/palettes.js';
import { DRAWN_RADIUS, FREIGHTER_LOOKS } from '../src/gen/shipkit/freighters.js';
import { layoutsOf, altOf } from '../src/gen/shipkit/raiders.js';
import { planShip } from '../src/gen/shipplan.js';
import { LOSES, createFreighterLook } from '../src/render/freighterlook.js';
import { get, raiderSpec } from '../src/render/kitbuild.js';
import { buildShipMesh } from '../src/render/ships.js';
import { CONVOY_SIZE, planEscort } from '../src/sim/escort.js';
import { fillTerritory } from '../src/sim/territory.js';

stubCanvas();
const plan = (look, seed = 3) => planShip(createRng(seed), 'freighter', null, null, 1, look);
const without = ({ design, ...rest }) => rest;

test('its look is its own draw: the size, the solid and the paint of the same seed are what they were', () => {
  const was = [[9.539448, 0.868686], [9.533135, 0.848775], [10.478805, 0.880749], [10.421273, 0.350027], [10.160759, 0.076777], [10.35216, 0.810363]]; // before it had two: its radius, and the next draw, its paint's
  was.forEach(([radius, next], i) => {
    const r = createRng(i + 1), p = planShip(r, 'freighter');
    assert.deepEqual([+p.radius.toFixed(6), +r.next().toFixed(6)], [radius, next]);
    for (const look of FREIGHTER_LOOKS) assert.deepEqual(without(plan(look, i + 1)), without(p));
  });
  const seen = Array.from({ length: 200 }, (_, s) => plan(undefined, s).design), tankers = seen.filter((d) => d === 'tanker').length;
  assert.ok(seen.every((d) => FREIGHTER_LOOKS.includes(d)) && tankers > 70 && tankers < 130, `${tankers} of 200`);
  assert.deepEqual(FREIGHTER_LOOKS.map((look) => altOf('freighter', plan(look))), layoutsOf('freighter'));
});

test('every convoy has both looks, the odd one in any lane, the same for the same seed', () => {
  const convoy = (seed) => planEscort(createRng(seed).fork('convoy'), 5, { territory: fillTerritory('rival1', 'compact', 'hegemony'), mix: { kind: 'escort', wing: 0 } }).kinds, dealt = new Set();
  for (let seed = 0; seed < 80; seed++) {
    const kinds = convoy(seed);
    assert.equal(kinds.length, CONVOY_SIZE);
    assert.equal(new Set(kinds).size, 2, `${seed}: ${kinds}`);
    assert.deepEqual(convoy(seed), kinds);
    dealt.add(kinds.join());
  }
  assert.equal(dealt.size, 2 * CONVOY_SIZE);
});

/** A freighter in `look` at hull share 1, seen by its look with what flies off it and bursts told. */
function flown(look) {
  const p = plan(look), mesh = buildShipMesh(p, wornPalette(createRng(3), 'compact', true)), lost = [], shed = [], bursts = [];
  const tell = createFreighterLook({ pop: (at) => bursts.push(at.clone()), sparks() {}, debris() {} }, { shed: (entry, takes, at) => shed.push(at.clone()) });
  const { lose } = mesh.userData;
  mesh.userData.lose = (names) => { lost.push(...names); lose(names); };
  mesh.position.set(500, 20, -90);
  const entry = { ship: { plan: p, radius: p.radius, dmg: { hull: 100, hullMax: 100 } }, mesh, own: {} };
  return { entry, lost, shed, bursts, at: (hull) => { entry.ship.dmg.hull = hull; tell.update(entry); } };
}

test('as its hull goes it loses its parts in turn, each once, bursting off where it was', () => {
  for (const look of FREIGHTER_LOOKS) {
    const f = flown(look), names = LOSES[look].map((l) => l.name);
    f.at(100); f.at(61);
    assert.deepEqual(f.lost, []);
    for (const [i, { under, name }] of LOSES[look].entries()) {
      f.at(under * 100 + 1);
      assert.equal(f.lost.length, i);
      f.at(under * 100); f.at(under * 100);
      assert.deepEqual(f.lost.slice(i), [name]);
      assert.ok(f.bursts[i].distanceTo(f.entry.mesh.position) < f.entry.ship.radius, 'at the ship');
    }
    f.at(100); // mended: what is gone stays gone
    assert.deepEqual(f.lost, names);
    assert.equal(f.shed.length, names.length);
    f.entry.mesh.userData.dispose();
  }
});

test('one first seen shot up is drawn without what it has lost, and nothing bursts', () => {
  const f = flown('train');
  f.at(5);
  assert.deepEqual([f.lost, f.shed.length, f.bursts.length], [LOSES.train.map((l) => l.name), 0, 0]);
  f.entry.mesh.userData.dispose();
});

test('what it loses is drawn as a part by that name, near and far, about where it is said to be', () => {
  for (const [i, look] of FREIGHTER_LOOKS.entries()) for (const fine of [true, false]) {
    const { geometry: { attributes: { position, part } }, parts } = get(raiderSpec('freighter', 'ally', { alt: i > 0 }), fine);
    for (const { name, at } of LOSES[look]) {
      const k = parts.findIndex((p) => p.name === name), box = new THREE.Box3(), v = new THREE.Vector3();
      assert.ok(k >= 0, `${look} ${name}`);
      for (let n = 0; n < position.count; n++) if (part.getX(n) === k) box.expandByPoint(v.fromBufferAttribute(position, n));
      assert.ok(box.containsPoint(v.fromArray(at)), `${name}: ${JSON.stringify(box)}`);
      assert.ok(v.length() < DRAWN_RADIUS);
    }
  }
});
