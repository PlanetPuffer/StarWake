import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LOADOUT, MAX_SECONDARY_SLOTS, mergeLoadout } from '../src/sim/loadout.js';

test('nothing saved gives a mutable copy of the default', () => {
  for (const saved of [undefined, null, 'garbage', 42, [], {}]) {
    const l = mergeLoadout(saved);
    assert.deepEqual(l, { secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }, null, null] }, String(saved));
    l.secondaries[0].level = 5;
    l.secondaries[1] = { id: 'emp', level: 2 };
    l.secondarySlots = 3;
  }
  assert.deepEqual(DEFAULT_LOADOUT, { secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }, null, null] });
  assert.equal(MAX_SECONDARY_SLOTS, 3);
});

test('a saved loadout keeps valid slots and repairs bad ones one by one', () => {
  const keep = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'lance', level: 4 }, { id: 'flak', level: 1 }, { id: 'emp', level: 5 }] });
  assert.deepEqual(keep, { secondarySlots: 3, secondaries: [{ id: 'lance', level: 4 }, { id: 'flak', level: 1 }, { id: 'emp', level: 5 }] });

  const fixed = mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'railgun', level: 3 }, { id: 'swarm', level: 9 }, { id: 'mines', level: 2.5 }] });
  assert.deepEqual(fixed.secondaries, [{ id: 'seeker', level: 1 }, { id: 'swarm', level: 5 }, { id: 'mines', level: 2 }]);

  const odd = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'flak', level: '3' }, 'emp', { id: 'emp', level: -2 }] });
  assert.deepEqual(odd.secondaries, [{ id: 'flak', level: 1 }, null, { id: 'emp', level: 1 }]);

  const noArray = mergeLoadout({ secondarySlots: 2, secondaries: { 0: { id: 'lance', level: 2 } } });
  assert.deepEqual(noArray, { secondarySlots: 2, secondaries: [{ id: 'seeker', level: 1 }, null, null] });

  const short = mergeLoadout({ secondarySlots: 2, secondaries: [null] });
  assert.deepEqual(short.secondaries, [{ id: 'seeker', level: 1 }, null, null]);

  const long = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'emp', level: 1 }, null, null, { id: 'flak', level: 1 }] });
  assert.equal(long.secondaries.length, 3);
});

test('a repeated item keeps only its first slot', () => {
  const l = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'flak', level: 2 }, { id: 'flak', level: 5 }, { id: 'lance', level: 1 }] });
  assert.deepEqual(l.secondaries, [{ id: 'flak', level: 2 }, null, { id: 'lance', level: 1 }]);
  // Slot 0's fallback seeker counts too.
  const f = mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'nope', level: 1 }, { id: 'seeker', level: 3 }, null] });
  assert.deepEqual(f.secondaries, [{ id: 'seeker', level: 1 }, null, null]);
});

test('slot counts outside 1–3 fall back to 1', () => {
  for (const n of [0, 4, -1, 2.5, '2', null, NaN]) {
    assert.equal(mergeLoadout({ secondarySlots: n, secondaries: [{ id: 'seeker', level: 1 }, null, null] }).secondarySlots, 1, String(n));
  }
  for (const n of [1, 2, 3]) assert.equal(mergeLoadout({ secondarySlots: n }).secondarySlots, n);
});

test('loadoutRows lists each open slot with readable stats at its level', async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  const rows = loadoutRows({ secondarySlots: 2, secondaries: [{ id: 'seeker', level: 1 }, { id: 'emp', level: 5 }, { id: 'flak', level: 1 }] });
  assert.deepEqual(rows, [
    { slot: 0, id: 'seeker', level: 1, name: 'Seeker missile', stats: [['Damage', '45'], ['Lock time', '0.8 s'], ['Charges', '2'], ['Recharge', '5 s']] },
    { slot: 1, id: 'emp', level: 5, name: 'EMP burst', stats: [['Radius', '250'], ['Stun', '4 s'], ['Charges', '1'], ['Recharge', '11 s']] },
  ]);
  const swarm = loadoutRows({ secondarySlots: 3, secondaries: [{ id: 'swarm', level: 3 }, null, { id: 'lance', level: 2 }] });
  assert.deepEqual(swarm[0].stats, [['Damage per missile', '16'], ['Targets', '5'], ['Missiles per target', '2'], ['Charges', '2'], ['Recharge', '7.5 s']]);
  assert.deepEqual(swarm[1], { slot: 1, id: null, level: null, name: 'Empty', stats: [] });
  assert.deepEqual(swarm[2].stats, [['Damage', '145'], ['Charge time', '1.08 s'], ['Range', '1200'], ['Charges', '1'], ['Recharge', '9 s']]);
});

test('editLoadout applies one panel edit as closing the panel would save it', async () => {
  const { editLoadout } = await import('../src/ui/loadout.js');
  const start = { secondarySlots: 3, secondaries: [{ id: 'seeker', level: 1 }, { id: 'flak', level: 2 }, { id: 'emp', level: 1 }] };
  let l = editLoadout(start, { act: 'slots', n: 1 });
  l = editLoadout(l, { act: 'pick', slot: 0, id: 'flak' });
  assert.deepEqual(l.secondaries[0], { id: 'flak', level: 1 }, 'a pick keeps the level already set for that slot');
  l = editLoadout(l, { act: 'slots', n: 3 });
  assert.deepEqual(l.secondaries, [{ id: 'flak', level: 1 }, null, { id: 'emp', level: 1 }], 'the hidden duplicate is gone, as it would be on close');
  assert.deepEqual(editLoadout(l, { act: 'level', slot: 2, lv: 4 }).secondaries[2], { id: 'emp', level: 4 });
  assert.equal(editLoadout(l, { act: 'pick', slot: 1, id: '' }).secondaries[1], null, 'the Empty card');
  assert.deepEqual(start.secondaries[1], { id: 'flak', level: 2 }, 'the loadout passed in is not changed');
});
