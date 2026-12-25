// The Carrier's hull (gen/warships/carrier.js): what each of its forms carries, that what the sim hits, aims and fires
// is what is drawn, and what comes off it and how it breaks (render/warship.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CARRIERS, CUTS, FITS } from '../src/gen/warships/carrier.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { buildSlices, get, peek, pending, want } from '../src/render/kitbuild.js';
import { createWarship } from '../src/render/warship.js';
import { DIALS, SITES } from '../src/render/warshipshape.js';
import { PARTS } from '../src/gen/shipkit/kit.js';

const shapeOf = (design) => get({ warship: design }, true);

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const FORMS = [1, 2, 3], V = THREE.Vector3;
const count = (fit, kind) => CARRIERS[fit].fittings.filter((f) => f.kind === kind).length;

test('each form is fitted with more: 4, 6 and 8 deck guns, 2, 4 and 4 bays, always four flak guns and a bridge', () => {
  assert.deepEqual(FORMS.map((f) => count(f, 'turret')), [4, 6, 8]);
  assert.deepEqual(FORMS.map((f) => count(f, 'bay')), [2, 4, 4]);
  assert.deepEqual(FORMS.map((f) => [FITS[f].guns, FITS[f].bays]), [[4, 2], [6, 4], [8, 4]]);
  for (const f of FORMS) assert.deepEqual([count(f, 'flak'), count(f, 'bridge'), count(f, 'prow'), count(f, 'break')], [4, 1, 1, CUTS.length]);
});

test('it is one length in every form, 420, and there is room in the shader for all it carries', () => {
  for (const f of FORMS) {
    const design = CARRIERS[f], { geometry, parts } = shapeOf(design), { position, act } = geometry.attributes, box = new THREE.Box3(), p = new V();
    for (let v = 0; v < position.count; v++) if (act.getY(v) !== WHEN.gone) box.expandByPoint(p.fromBufferAttribute(position, v));
    const long = 10 * (box.max.z - box.min.z);
    assert.ok(Math.abs(long - 420) < 15, `form ${f}: ${long.toFixed(0)} long`);
    assert.ok(design.fittings.length <= DIALS && design.fittings.length + design.scars.length <= SITES && parts.length <= PARTS);
    assert.ok(position.count / 3 < 80000, `form ${f}: ${position.count / 3} triangles`);
  }
});

test('it is made in slices, ready for its fight, and the same as made at once', () => {
  const design = { ...CARRIERS[1] };
  assert.equal(peek({ warship: design }, true), null);
  want({ warship: design }, true);
  let slices = 0;
  for (; pending() > 0; slices++) buildSlices(0);
  assert.ok(slices > 40 && peek({ warship: design }, true), `${slices} slices`);
  assert.equal(shapeOf(design).geometry.attributes.position.count, shapeOf(CARRIERS[1]).geometry.attributes.position.count);
});

test('it breaks in three where it is cut, every plate in one piece', () => {
  const ship = createWarship(CARRIERS[3]);
  ship.hurt('gun-1');
  const pieces = ship.breakUp(), seen = new Uint8Array(ship.hull.geometry.attributes.position.count / 3);
  assert.equal(pieces.length, 3);
  for (const { object } of pieces) { const { index } = object.children[0].geometry; for (let i = 0; i < index.count; i += 3) seen[index.getX(i) / 3]++; }
  assert.ok(seen.every((n) => n === 1));
  ship.dispose();
});
