import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockNotice, LOCK_NOTICE, RELOCK_NOTICE, CENTRE_HINT } from '../src/ui/hud.js';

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
