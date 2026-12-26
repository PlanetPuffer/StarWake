// None of the Organ's warned blows leaves you no way out, nor any two together (docs/superpowers/specs/2026-12-25-organ-design.md, "Can it be dodged"):
// from every start, with no boost, in the slowest ship to turn and the plainest. More of them: node tests/tools/organways.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LONE, SOUND } from '../src/sim/organfight.js';
import { SPEED } from '../src/sim/organfront.js';
import { DOCKED, LOOSE, wayOuts, wayPast, starts, flyer } from './organways.js';

const mouth = () => new Vector3(), great = (sats) => ({ what: 'chord', at: SOUND.tell, from: mouth(), sats }), lone = { what: 'lone', at: SOUND.tell, from: mouth() };
/** Satellite `i`'s sound, due at a ship `far` before the horns `gap` seconds after theirs. */
const with_ = (i, far, gap) => ({ what: 'lone', from: LOOSE[i], at: SOUND.tell + far / SPEED + gap - LOOSE[i].distanceTo(new Vector3(0, 0, -far)) / LONE.speed });
const open = (ship, far, blows, what) => { const { of, out } = wayOuts(ship, far, () => blows); assert.equal(out, of, `${ship}, ${what}, ${far} off`); };

test('one who does nothing is struck by it', () => {
  const { params, radius } = flyer('mattock'), still = starts(params, 300)[0];
  assert.ok(!wayPast(still, params, radius, [great(DOCKED)], []));
});

test('a chord, and a loose satellite\'s sound, leave a way out from wherever they are sung', () => {
  for (const ship of ['mattock', 'wayfarer']) {
    for (const far of [SOUND.near, 450]) open(ship, far, [great(DOCKED)], 'a chord');
    for (const far of [LONE.near, LONE.close + 1]) open(ship, far, [lone], 'a satellite');
  }
});

test('so do the great horns with a satellite as near behind as it may come, and an Anvil\'s shell with them', () => {
  const far = SOUND.near + 50, shell = { what: 'shell', from: new Vector3(180, 60, -far), at: SOUND.tell + far / SPEED - 190 / 150 };
  for (const i of [0, 4]) {
    open('mattock', far, [great([]), with_(i, far, SOUND.apart)], `with satellite ${i + 1}`);
    open('mattock', far, [great([]), with_(i, far, SOUND.apart), shell], `with satellite ${i + 1} and a shell`);
  }
});
