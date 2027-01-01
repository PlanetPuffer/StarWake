// How a captured ship reads (render/raiderlook.js, gen/shipkit/captured.js): nothing of it adrift, its struts not the
// sky's black, and the lot of them as light as the Bloom's own flyers. The last is measured in the game's own picture,
// so it needs Chrome (scripts/studio/tones.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { checkModel } from '../scripts/studio/check.js';
import { MODELS } from '../scripts/studio/kitmodels.js';
import { tones } from '../scripts/studio/tones.mjs';
import { CAPTURED_PALETTE } from '../src/gen/fusion.js';

const captured = MODELS.filter((m) => m.name.startsWith('captured '));
const ADRIFT = 0.1; // how far off a lump may stand before it is seen to
const MENDED = /^captured (warden|buzzsaw hegemony|courier rogue)/;

test('no lump of a mended one stands further off than its builder’s own ship has one', () => {
  const most = (m) => Math.max(0, ...checkModel(m).findings.filter((f) => f.kind === 'loose').map((f) => f.by));
  const looked = captured.filter((m) => MENDED.test(m.name));
  assert.ok(looked.length >= 5, `${looked.length} looked at`);
  for (const m of looked) {
    const own = MODELS.find((o) => o.name === m.name.slice('captured '.length, m.name.lastIndexOf(' ')));
    assert.ok(own, `${m.name}: no ship of its builder’s to set it beside`);
    const by = most(m), allowed = Math.max(ADRIFT, most(own) + 0.01);
    assert.ok(by <= allowed, `${m.name}: ${by.toFixed(2)} off, ${allowed.toFixed(2)} at most`);
  }
});

test('its struts are not the black of the sky', () => {
  for (const slot of ['dark', 'metal']) {
    const { r, g, b } = new THREE.Color(CAPTURED_PALETTE[slot]), y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    assert.ok(116 * Math.cbrt(y) - 16 >= 20, `${slot}: L* ${(116 * Math.cbrt(y) - 16).toFixed(1)}`);
  }
});

const SHARE = 0.15; // how far the set's median may stand from the Bloom's own, as a share of it

test('the set reads as light as the Bloom’s striker and gunner, under each sky', async () => {
  const theirs = MODELS.filter((m) => m.name === 'striker bloom' || m.name === 'gunner bloom');
  assert.equal(theirs.length, 2);
  const got = await tones('scripts/studio/kitmodels.js', [...captured, ...theirs]);
  const ours = got.slice(0, captured.length), bloom = got.slice(captured.length);
  for (const sky of ['rose', 'blue', 'dark']) {
    const mid = ours.map((r) => r.half[sky]).sort((a, b) => a - b)[ours.length >> 1], their = (bloom[0].half[sky] + bloom[1].half[sky]) / 2;
    assert.ok(Math.abs(mid / their - 1) <= SHARE, `${sky}: the set ${mid}, the Bloom ${their}`);
  }
});
