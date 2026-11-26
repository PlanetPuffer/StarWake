// A side's raider as drawn (sides spec §4): its engines burn in its side's colour, a rogue's bounty rings in red, while
// its lights and rim stay its role's type colour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { planSideShip } from '../src/gen/sidekits.js';
import { pickSidePalette } from '../src/gen/sidepaints.js';
import { pickPalette, typeColor } from '../src/gen/palettes.js';

// Enough of a canvas for the engine glow texture: a node test has no DOM.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { buildShipMesh } = await import('../src/render/ships.js');

/** The materials of `mesh`'s parts named `name`, and its engine glows' sprite colours. */
const materialsNamed = (mesh, name) => mesh.children.map((m) => m.material).filter((m) => m?.name === name);
const sprites = (mesh) => mesh.children.filter((m) => m.isSprite && m.name !== 'strobe').map((s) => s.material.color);
const hue = (c) => { const h = new THREE.Color(c); const m = Math.max(h.r, h.g, h.b); return [h.r / m, h.g / m, h.b / m].map((v) => v.toFixed(3)).join(); };

test("a side's engines burn in its own colour: their nozzles and their glow, its eyes still its type's", () => {
  for (const side of ['compact', 'hegemony']) {
    const palette = pickSidePalette(createRng(2), side, 'dart');
    const mesh = buildShipMesh(planSideShip(createRng(2), 'dart', side), palette);
    const [nozzle] = materialsNamed(mesh, 'engine');
    assert.ok(nozzle, `${side}: no engine material`);
    assert.equal(hue(nozzle.color), hue(palette.engine), `${side}: its nozzles`);
    assert.ok(sprites(mesh).length > 0 && sprites(mesh).every((c) => hue(c) === hue(palette.engine)), `${side}: its engine glow`);
    assert.equal(hue(materialsNamed(mesh, 'glow')[0].color), hue(typeColor('dart').hex), `${side}: its eyes`);
  }
});

test("a rogue's bounty rings are painted red over its black hull", () => {
  const palette = pickSidePalette(createRng(2), 'rogue', 'gunboat');
  const [mark] = materialsNamed(buildShipMesh(planSideShip(createRng(2), 'gunboat', 'rogue'), palette), 'mark');
  assert.ok(mark, 'no mark material');
  assert.equal(mark.color.getHex(), new THREE.Color(palette.mark).getHex());
});

test("a rogue's replaced panel is painted ivory and its bolted-on plate graphite", () => {
  const palette = pickSidePalette(createRng(2), 'rogue', 'dart'), mesh = buildShipMesh(planSideShip(createRng(2), 'dart', 'rogue'), palette);
  for (const name of ['patch', 'scrap']) {
    const [paint] = materialsNamed(mesh, name);
    assert.ok(paint, `no ${name} material`);
    assert.equal(paint.color.getHex(), new THREE.Color(palette[name]).getHex(), name);
  }
});

test("with no engine colour a ship's engines burn its glow, as they always have", () => {
  const palette = pickPalette(createRng(2), 'raider', 'dart');
  const mesh = buildShipMesh(planShip(createRng(2), 'dart'), palette);
  assert.ok(sprites(mesh).every((c) => hue(c) === hue(palette.glow)));
});
