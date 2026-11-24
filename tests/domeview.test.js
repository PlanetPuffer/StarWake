// How a dome is drawn: its ripples and its fall.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { COLLAPSE, MAX_RIPPLES, addRipple, collapse } from '../src/render/domes.js';
import { DOME_DOWN_TEXT } from '../src/ui/hud.js';

test('a dome keeps up to 8 ripples, a new one taking the oldest one\'s place', () => {
  assert.equal(MAX_RIPPLES, 8);
  const ripples = [];
  for (let i = 0; i < MAX_RIPPLES; i++) {
    addRipple(ripples, new Vector3(i, 0, 0));
    for (const r of ripples) r.age += 0.1;
  }
  assert.equal(ripples.length, MAX_RIPPLES);
  addRipple(ripples, new Vector3(99, 0, 0));
  assert.equal(ripples.length, MAX_RIPPLES);
  assert.equal(ripples[0].pos.x, 99, 'the oldest was not the one replaced');
  assert.equal(ripples[0].age, 0);
});

test('a falling dome flares, then shrinks away over 1.5 s', () => {
  assert.equal(COLLAPSE, 1.5);
  const start = collapse(0), mid = collapse(0.75), end = collapse(1.49);
  assert.ok(start.glow > 3 && start.scale === 1);
  assert.ok(mid.glow < start.glow && mid.scale < 1 && mid.scale > end.scale);
  assert.ok(end.scale < 0.05);
  assert.equal(collapse(1.5), null);
  assert.equal(DOME_DOWN_TEXT, 'SHIELD DOME DOWN · ITS TARGET IS OPEN');
});
