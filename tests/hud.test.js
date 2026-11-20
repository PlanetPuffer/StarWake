import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockNotice, secondaryRows, panelLayout, LOCK_NOTICE, RELOCK_NOTICE, CENTRE_HINT } from '../src/ui/hud.js';
import { createSecondary, spendCharge } from '../src/sim/weapons.js';

const state = (over = {}) => ({ locked: false, lockPending: false, lockFailed: true, lockWorked: false, steerArmed: true, ...over });

test('no lock notice while locked, while a request is pending, or before any request failed', () => {
  assert.equal(lockNotice(state({ locked: true })), '');
  assert.equal(lockNotice(state({ lockPending: true })), '');
  assert.equal(lockNotice(state({ lockFailed: false })), '');
});

test('the notice says the page cannot lock only if a lock never worked here; otherwise it asks for a click', () => {
  assert.equal(LOCK_NOTICE, 'MOUSE LOCK UNAVAILABLE HERE · HOLD THE CURSOR OFF-CENTRE TO TURN · CHROME OR EDGE CAN LOCK IT');
  assert.equal(lockNotice(state()), LOCK_NOTICE);
  assert.equal(lockNotice(state({ lockWorked: true })), RELOCK_NOTICE);
});

test('until the cursor has been to the centre, the notice says to bring it there', () => {
  assert.equal(lockNotice(state({ steerArmed: false })), `${LOCK_NOTICE}\n${CENTRE_HINT}`);
});

test('secondaryRows lists each equipped secondary with the key of its slot, charges and recharge progress', () => {
  const seeker = createSecondary('seeker', 1); // 2 charges, 5 s each
  const emp = createSecondary('emp', 5, 2); // in the third slot, the second left empty
  spendCharge(seeker);
  seeker.rechargeT = 1.25;
  const rows = secondaryRows({ secondaries: [seeker, emp], selected: 1 });
  assert.deepEqual(rows, [
    { key: '1', name: 'SEEKER MISSILE', level: 1, charges: 1, max: 2, recharge: 0.25, selected: false },
    { key: '3', name: 'EMP BURST', level: 5, charges: 1, max: 1, recharge: 1, selected: true },
  ]);
});

test('the secondary panel is rebuilt when a weapon moves to another slot, not when charges or the selection change', () => {
  const seeker = createSecondary('seeker', 1, 0);
  const flak = createSecondary('flak', 1, 2);
  const before = panelLayout(secondaryRows({ secondaries: [seeker, flak], selected: 0 }));
  spendCharge(flak);
  flak.rechargeT = 1;
  assert.equal(panelLayout(secondaryRows({ secondaries: [seeker, flak], selected: 1 })), before, 'charges and selection are drawn every frame');
  const moved = panelLayout(secondaryRows({ secondaries: [seeker, createSecondary('flak', 1, 1)], selected: 0 }));
  assert.notEqual(moved, before, 'the same item in another slot shows another key');
});
