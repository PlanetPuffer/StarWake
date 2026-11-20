import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lockNotice, secondaryRows, panelLayout, moduleRows, moduleLayout, moduleTime, sectorLabel, LOCK_NOTICE, RELOCK_NOTICE, CENTRE_HINT } from '../src/ui/hud.js';
import { createModule } from '../src/sim/modules.js';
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

test("moduleRows reports each module's key, state, time left and cooldown sweep", () => {
  const cloak = createModule('cloak', 1, 0);
  const repair = createModule('repair', 1, 1); // 30 s cooldown
  repair.active = 1.5;
  assert.deepEqual(moduleRows({ modules: [cloak, repair] }), [
    { key: 'E', id: 'cloak', name: 'CLOAK', state: 'ready', left: 0, sweep: 0 },
    { key: 'F', id: 'repair', name: 'REPAIR', state: 'active', left: 1.5, sweep: 0 },
  ]);
  repair.active = 0;
  repair.cooldown = 15;
  assert.deepEqual(moduleRows({ modules: [repair] }), [{ key: 'F', id: 'repair', name: 'REPAIR', state: 'cooling', left: 15, sweep: 0.5 }]);
});

test('the module row is rebuilt only when the equipped modules change', () => {
  const cloak = createModule('cloak', 1, 0);
  const before = moduleLayout(moduleRows({ modules: [cloak] }));
  cloak.active = 3;
  assert.equal(moduleLayout(moduleRows({ modules: [cloak] })), before, 'a running module is not a new layout');
  assert.notEqual(moduleLayout(moduleRows({ modules: [createModule('cloak', 1, 1)] })), before, 'moved to F');
  assert.notEqual(moduleLayout(moduleRows({ modules: [createModule('drone', 1, 0)] })), before, 'another module');
  assert.equal(moduleLayout(moduleRows({ modules: [] })), '');
});

test('module time reads one decimal under 10 s and whole seconds above', () => {
  assert.equal(moduleTime(3.25), '3.3');
  assert.equal(moduleTime(0.04), '0.1', 'never 0.0 while something is still running');
  assert.equal(moduleTime(9.96), '10');
  assert.equal(moduleTime(14.2), '15');
});

test('the status line names the environment', () => {
  assert.equal(sectorLabel({ seed: 12345, plan: { environment: 'wrecks' } }), 'SANDBOX · WRECK FIELD · SEED 12345');
  assert.equal(sectorLabel({ seed: 7, plan: { environment: 'belt' } }), 'SANDBOX · ASTEROID BELT · SEED 7');
});
