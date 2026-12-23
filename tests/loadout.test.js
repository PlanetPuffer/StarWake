import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LOADOUT, MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS, mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { BASE_SHIP, SHIPS, armedLoadout, startingProgress } from '../src/sim/progress.js';
import { statsFor } from '../src/sim/arsenal.js';

// Everything but the secondaries, as a loadout with nothing else saved gets it.
const REST = {
  primary: { id: 'pulse', level: 1 }, shield: { id: 'standard', level: 1 }, moduleSlots: 1, modules: [{ id: 'cloak', level: 1 }, null, null],
  consumables: [null, null, null, null], abilities: { compact: null, hegemony: null, bloom: null },
};
const DEFAULT = { ...REST, secondarySlots: 1, secondaries: [{ id: 'seeker', level: 1 }, null, null, null] };

test('nothing saved gives a mutable copy of the default', () => {
  for (const saved of [undefined, null, 'garbage', 42, [], {}]) {
    const l = mergeLoadout(saved);
    assert.deepEqual(l, DEFAULT, String(saved));
    l.secondaries[0].level = 5;
    l.secondaries[1] = { id: 'emp', level: 2 };
    l.secondarySlots = 3;
    l.primary.level = 4;
    l.shield.id = 'nova';
    l.modules[0].level = 3;
    l.modules[1] = { id: 'drone', level: 1 };
  }
  assert.deepEqual(DEFAULT_LOADOUT, DEFAULT);
  assert.equal(MAX_SECONDARY_SLOTS, 4);
  assert.equal(MAX_MODULE_SLOTS, 3);
});

test("an Arsenal I save keeps its secondaries and gets today's defaults for the rest", () => {
  const old = { secondarySlots: 2, secondaries: [{ id: 'lance', level: 3 }, { id: 'emp', level: 2 }, null] };
  assert.deepEqual(mergeLoadout(old), { ...REST, secondarySlots: 2, secondaries: [{ id: 'lance', level: 3 }, { id: 'emp', level: 2 }, null, null] });
});

test('bad primary, shield and module entries fall back one by one', () => {
  const l = mergeLoadout({
    primary: { id: 'seeker', level: 2 }, shield: { id: 'nova', level: 9 },
    moduleSlots: 2, modules: [{ id: 'drone', level: 0 }, { id: 'drone', level: 4 }],
  });
  assert.deepEqual(l.primary, { id: 'pulse', level: 1 }, 'a secondary is not a primary');
  assert.deepEqual(l.shield, { id: 'nova', level: 5 });
  assert.equal(l.moduleSlots, 2);
  assert.deepEqual(l.modules, [{ id: 'drone', level: 1 }, null, null], 'a repeated module keeps only its first slot');
  assert.deepEqual(mergeLoadout({ primary: { id: 'rail', level: 3.7 } }).primary, { id: 'rail', level: 3 });
  assert.deepEqual(mergeLoadout({ shield: 'bulwark' }).shield, { id: 'standard', level: 1 });
  assert.deepEqual(mergeLoadout({ modules: [null, { id: 'nope', level: 1 }] }).modules, [null, null, null], 'module slots may be empty');
  assert.deepEqual(mergeLoadout({ modules: [{ id: 'cloak', level: 2 }] }).modules, [{ id: 'cloak', level: 2 }, null, null]);
  assert.deepEqual(mergeLoadout({ modules: 'cloak' }).modules, REST.modules, 'not a list: the default modules');
  for (const n of [0, 4, 1.5, '2', null]) assert.equal(mergeLoadout({ moduleSlots: n }).moduleSlots, 1, String(n));
});

test('a saved loadout keeps valid slots and repairs bad ones one by one', () => {
  const keep = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'lance', level: 4 }, { id: 'flak', level: 1 }, { id: 'emp', level: 5 }] });
  assert.deepEqual(keep, { ...REST, secondarySlots: 3, secondaries: [{ id: 'lance', level: 4 }, { id: 'flak', level: 1 }, { id: 'emp', level: 5 }, null] });

  const fixed = mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'railgun', level: 3 }, { id: 'swarm', level: 9 }, { id: 'mines', level: 2.5 }] });
  assert.deepEqual(fixed.secondaries, [{ id: 'seeker', level: 1 }, { id: 'swarm', level: 5 }, { id: 'mines', level: 2 }, null]);

  const odd = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'flak', level: '3' }, 'emp', { id: 'emp', level: -2 }] });
  assert.deepEqual(odd.secondaries, [{ id: 'flak', level: 1 }, null, { id: 'emp', level: 1 }, null]);

  const noArray = mergeLoadout({ secondarySlots: 2, secondaries: { 0: { id: 'lance', level: 2 } } });
  assert.deepEqual(noArray, { ...REST, secondarySlots: 2, secondaries: [{ id: 'seeker', level: 1 }, null, null, null] });

  const short = mergeLoadout({ secondarySlots: 2, secondaries: [null] });
  assert.deepEqual(short.secondaries, [{ id: 'seeker', level: 1 }, null, null, null]);

  const long = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'emp', level: 1 }, null, null, null, { id: 'flak', level: 1 }] });
  assert.equal(long.secondaries.length, 4);
});

test('a repeated item keeps only its first slot', () => {
  const l = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'flak', level: 2 }, { id: 'flak', level: 5 }, { id: 'lance', level: 1 }] });
  assert.deepEqual(l.secondaries, [{ id: 'flak', level: 2 }, null, { id: 'lance', level: 1 }, null]);
  // Slot 0's fallback seeker counts too.
  const f = mergeLoadout({ secondarySlots: 2, secondaries: [{ id: 'nope', level: 1 }, { id: 'seeker', level: 3 }, null] });
  assert.deepEqual(f.secondaries, [{ id: 'seeker', level: 1 }, null, null, null]);
});

test('slot counts outside 1–4 fall back to 1', () => {
  for (const n of [0, 5, -1, 2.5, '2', null, NaN]) {
    assert.equal(mergeLoadout({ secondarySlots: n, secondaries: [{ id: 'seeker', level: 1 }, null, null] }).secondarySlots, 1, String(n));
  }
  for (const n of [1, 2, 3, 4]) assert.equal(mergeLoadout({ secondarySlots: n }).secondarySlots, n);
});

test('loadoutRows lists primary, secondaries, shield and modules in panel order', async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  assert.deepEqual(loadoutRows(mergeLoadout(null), TUNING_DEFAULTS, BASE_SHIP), [
    { group: 'primary', slot: 0, id: 'pulse', level: 1, name: 'Pulse blasters', stats: [['Fire rate', '8 /s'], ['Damage', '10']] },
    { group: 'secondary', slot: 0, id: 'seeker', level: 1, name: 'Seeker missile', stats: [['Damage', '45'], ['Lock time', '0.8 s'], ['Charges', '2'], ['Recharge', '5 s']] },
    { group: 'shield', slot: 0, id: 'standard', level: 1, name: 'Standard shield', stats: [['Capacity', '100'], ['Recharge delay', '3 s'], ['Recharge rate', '25 /s']] },
    { group: 'module', slot: 0, id: 'cloak', level: 1, name: 'Cloak', stats: [['Duration', '4 s'], ['Cooldown', '20 s']] },
  ]);
  const shown = (loadout, group, slot = 0) => loadoutRows(mergeLoadout(loadout), TUNING_DEFAULTS, BASE_SHIP).find((r) => r.group === group && r.slot === slot);
  assert.deepEqual(shown({ primary: { id: 'scatter', level: 1 } }, 'primary').stats,
    [['Fire rate', '2.2 /s'], ['Pellet damage up close', '6.8'], ['Pellet damage at full reach', '3'], ['Pellets', '8'], ['Range', '400']]);
  assert.deepEqual(shown({ primary: { id: 'rail', level: 5 } }, 'primary').stats, [['Fire rate', '2 /s'], ['Damage', '90'], ['Pierces', '4']]);
  assert.deepEqual(shown({ shield: { id: 'nova', level: 1 } }, 'shield').stats,
    [['Capacity', '90'], ['Recharge delay', '3 s'], ['Recharge rate', '25 /s'], ['Shockwave damage', '40'], ['Shockwave radius', '40']]);
  const modules = (id) => shown({ moduleSlots: 1, modules: [{ id, level: 1 }] }, 'module').stats;
  assert.deepEqual(modules('repair'), [['Hull restored', '25'], ['Over', '3 s'], ['Cooldown', '30 s']]);
  assert.deepEqual(modules('overdrive'), [['Duration', '5 s'], ['Cooldown', '25 s'], ['Fire rate', '×1.6'], ['Damage', '×1.25']]);
  assert.deepEqual(modules('drone'), [['Duration', '15 s'], ['Cooldown', '30 s'], ['Damage', '8'], ['Fire rate', '3 /s']]);
  assert.deepEqual(shown({ moduleSlots: 2, modules: [{ id: 'cloak', level: 1 }, null] }, 'module', 1), { group: 'module', slot: 1, id: null, level: null, name: 'Empty', stats: [] });

  // The numbers are the ship's: the pulse and the shields follow the tuning panel.
  const tuned = { ...TUNING_DEFAULTS, fireRate: 10, playerShield: 150, shieldRegen: 30 };
  const rows = loadoutRows(mergeLoadout(null), tuned, BASE_SHIP);
  assert.deepEqual(rows[0].stats[0], ['Fire rate', '10 /s']);
  assert.deepEqual(rows[2].stats, [['Capacity', '150'], ['Recharge delay', '3 s'], ['Recharge rate', '30 /s']]);
});

test('loadoutRows shows each open secondary slot with readable stats at its level', async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  const secondaries = (loadout) => loadoutRows(mergeLoadout(loadout), TUNING_DEFAULTS, BASE_SHIP).filter((r) => r.group === 'secondary');
  assert.deepEqual(secondaries({ secondarySlots: 2, secondaries: [{ id: 'seeker', level: 1 }, { id: 'emp', level: 5 }, { id: 'flak', level: 1 }] }), [
    { group: 'secondary', slot: 0, id: 'seeker', level: 1, name: 'Seeker missile', stats: [['Damage', '45'], ['Lock time', '0.8 s'], ['Charges', '2'], ['Recharge', '5 s']] },
    { group: 'secondary', slot: 1, id: 'emp', level: 5, name: 'EMP burst', stats: [['Radius', '250'], ['Stun', '4 s'], ['Charges', '1'], ['Recharge', '11 s']] },
  ]);
  const swarm = secondaries({ secondarySlots: 3, secondaries: [{ id: 'swarm', level: 3 }, null, { id: 'lance', level: 2 }] });
  assert.deepEqual(swarm[0].stats, [['Damage per missile', '16'], ['Targets', '5'], ['Missiles per target', '2'], ['Charges', '2'], ['Recharge', '7.5 s']]);
  assert.deepEqual(swarm[1], { group: 'secondary', slot: 1, id: null, level: null, name: 'Empty', stats: [] });
  assert.deepEqual(swarm[2].stats, [
    ['Damage', '435'], ['Overcharged', '870'], ['Charge time', '1.08 s'], ['Overcharge time', '1.38 s'], ['Range', '1200'], ['Charges', '1'], ['Recharge', '7.25 s'],
  ]);
});

test('editLoadout applies one secondary pick as closing the panel would save it', async () => {
  const { editLoadout } = await import('../src/ui/loadout.js');
  const start = mergeLoadout({ secondarySlots: 3, secondaries: [{ id: 'seeker', level: 1 }, { id: 'flak', level: 2 }, { id: 'emp', level: 1 }] });
  const l = editLoadout(start, { group: 'secondary', slot: 0, id: 'flak' });
  assert.deepEqual(l.secondaries, [{ id: 'flak', level: 1 }, null, { id: 'emp', level: 1 }, null], 'the duplicate in slot 2 is gone, as it would be on close');
  assert.equal(editLoadout(l, { group: 'secondary', slot: 2, id: '' }).secondaries[2], null, 'the Empty card');
  assert.deepEqual(start.secondaries[1], { id: 'flak', level: 2 }, 'the loadout passed in is not changed');
  const full = mergeLoadout({ primary: { id: 'rail', level: 2 }, shield: { id: 'nova', level: 3 }, moduleSlots: 2, modules: [null, { id: 'drone', level: 4 }] });
  const edited = editLoadout(full, { group: 'secondary', slot: 0, id: 'emp' });
  assert.deepEqual([edited.primary, edited.shield, edited.moduleSlots, edited.modules], [full.primary, full.shield, 2, full.modules], 'a secondary pick keeps the rest');
});

test('editLoadout handles every group', async () => {
  const { editLoadout } = await import('../src/ui/loadout.js');
  const start = mergeLoadout(null);
  let l = editLoadout(start, { group: 'primary', slot: 0, id: 'rail' });
  assert.deepEqual(l.primary, { id: 'rail', level: 1 });
  l = editLoadout(l, { group: 'shield', slot: 0, id: 'nova' });
  assert.deepEqual(l.shield, { id: 'nova', level: 1 });
  l = editLoadout({ ...l, moduleSlots: 2 }, { group: 'module', slot: 1, id: 'drone' });
  assert.deepEqual(l.modules, [{ id: 'cloak', level: 1 }, { id: 'drone', level: 1 }, null]);
  assert.deepEqual(editLoadout(l, { group: 'module', slot: 1, id: 'cloak' }).modules, [{ id: 'cloak', level: 1 }, null, null],
    'a module already in the other slot is dropped, as a repeated secondary is');
  l = editLoadout(l, { group: 'module', slot: 0, id: '' });
  assert.deepEqual(l.modules, [null, { id: 'drone', level: 1 }, null], 'any module slot may be empty');
  assert.deepEqual(l.secondaries, start.secondaries, 'the secondaries are untouched');
  assert.deepEqual(start, mergeLoadout(null), 'the loadout passed in is not changed');
});

test('editLoadout picks a consumable kind for a kind slot, or none, each kind once', async () => {
  const { editLoadout } = await import('../src/ui/loadout.js');
  const start = mergeLoadout(null);
  let l = editLoadout(start, { group: 'consumable', slot: 1, id: 'scanner' });
  assert.deepEqual(l.consumables, [null, 'scanner', null, null]);
  l = editLoadout(l, { group: 'consumable', slot: 0, id: 'repairkit' });
  assert.deepEqual(l.consumables, ['repairkit', 'scanner', null, null]);
  assert.deepEqual(editLoadout(l, { group: 'consumable', slot: 2, id: 'repairkit' }).consumables, ['repairkit', 'scanner', null, null], 'a kind already carried is not carried twice');
  assert.deepEqual(editLoadout(l, { group: 'consumable', slot: 1, id: '' }).consumables, ['repairkit', null, null, null], 'the Empty card');
  assert.deepEqual([l.primary, l.modules, l.secondaries], [start.primary, start.modules, start.secondaries], 'the rest is untouched');
  assert.deepEqual(start.consumables, [null, null, null, null], 'the loadout passed in is not changed');
});

test("the Consumables row: between runs each kind slot's kind with what you hold and what a run takes; mid-run what is carried", async () => {
  const { consumableSlots } = await import('../src/ui/loadout.js');
  const { shipStats } = await import('../src/sim/progress.js');
  const progress = { ...startingProgress(1), stock: { repairkit: 5, scanner: 1 } };
  const ship = shipStats(progress);
  const l = mergeLoadout({ consumables: ['repairkit', 'overcharge', 'scanner'] });
  assert.deepEqual(consumableSlots(l, progress, ship), [
    { slot: 0, id: 'repairkit', name: 'Repair kit', note: 'Held: 5 · carry 3' },
    { slot: 1, id: 'overcharge', name: 'Overcharge cell', note: 'None held' },
    { slot: 2, id: 'scanner', name: 'Scanner pulse', note: 'Held: 1 · carry 1' },
  ]);
  assert.deepEqual(consumableSlots(mergeLoadout(null), progress, ship).map((s) => [s.id, s.name, s.note]), [[null, 'Empty', ''], [null, 'Empty', ''], [null, 'Empty', '']]);
  const carrying = [{ id: 'scanner', count: 2 }];
  assert.deepEqual(consumableSlots(l, progress, ship, carrying), [
    { slot: 0, id: 'scanner', name: 'Scanner pulse', note: 'Carrying 2' },
    { slot: 1, id: null, name: 'Empty', note: '' },
    { slot: 2, id: null, name: 'Empty', note: '' },
  ], 'mid-run the row shows the run carry, whatever the loadout says');
});

test("the loadout panel's draft never holds more than you own", async () => {
  const { editLoadout } = await import('../src/ui/loadout.js');
  const progress = startingProgress(1);
  const draft = armedLoadout(progress, mergeLoadout(null));
  const picked = armedLoadout(progress, editLoadout(draft, { group: 'secondary', slot: 0, id: 'lance' }));
  assert.deepEqual(picked.secondaries, [{ id: 'seeker', level: 1 }, null, null, null], 'the lance is not owned, so the seeker stays');
  const owning = { ...progress, items: { ...progress.items, lance: 3 } };
  const lance = armedLoadout(owning, editLoadout(draft, { group: 'secondary', slot: 0, id: 'lance' }));
  assert.deepEqual(lance.secondaries[0], { id: 'lance', level: 3 }, 'an owned pick comes at its owned level');
});

test("the loadout panel's shield numbers are the ship's", async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  const capacity = (ship) => loadoutRows(mergeLoadout(null), TUNING_DEFAULTS, ship).find((r) => r.group === 'shield').stats[0];
  assert.deepEqual(capacity(BASE_SHIP), ['Capacity', '100']);
  assert.deepEqual(capacity({ ...BASE_SHIP, id: 'gunship', shield: SHIPS.gunship.shield }), ['Capacity', '120'], 'the Gunship carries 1.2× the shield');
});

test('the flares and the penetration missile show their numbers', async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  const l = mergeLoadout({ secondarySlots: 1, secondaries: [{ id: 'penetrator', level: 1 }, null, null], moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] });
  const rows = loadoutRows(l, TUNING_DEFAULTS, BASE_SHIP);
  assert.deepEqual(rows.find((r) => r.id === 'flares').stats, [['Flares', '6'], ['Cooldown', '18 s'], ['Burn time', '4 s'], ['Seek range', '250'], ['Damage', '12']]);
  assert.deepEqual(rows.find((r) => r.id === 'penetrator').stats, [
    ['Damage', '20'], ['Lock time', '0.9 s'], ['Breach', '×1.4'], ['Ships breached', '3'], ['Breach, chained', '×1.2'], ['Chain reach', '150'], ['Breach time (big)', '8 s'], ['Charges', '1'], ['Recharge', '8 s'],
  ]);
});

test("the loadout panel's primary numbers are the ship's gun", async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  const primary = (ship) => loadoutRows(mergeLoadout({ primary: { id: 'scatter', level: 1 } }), TUNING_DEFAULTS, ship).find((r) => r.group === 'primary').stats;
  assert.deepEqual(primary(BASE_SHIP), [['Fire rate', '2.2 /s'], ['Pellet damage up close', '6.8'], ['Pellet damage at full reach', '3'], ['Pellets', '8'], ['Range', '400']]);
  assert.deepEqual(primary({ ...BASE_SHIP, fireRate: 1.5, damage: 2, range: 1.2 }), [['Fire rate', '3.3 /s'], ['Pellet damage up close', '13.6'], ['Pellet damage at full reach', '6'], ['Pellets', '8'], ['Range', '480']]);
});

test("the loadout panel's secondary and module numbers are the ship's, as the sim arms them", async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  const { shipStats } = await import('../src/sim/progress.js');
  const l = mergeLoadout({ secondaries: [{ id: 'seeker', level: 1 }, null, null, null], modules: [{ id: 'cloak', level: 1 }, null, null] });
  const shown = (id) => loadoutRows(l, TUNING_DEFAULTS, shipStats(startingProgress(0), id)).filter((r) => r.id === 'seeker' || r.id === 'cloak').map((r) => r.stats);
  assert.deepEqual(shown('wayfarer'), [[['Damage', '45'], ['Lock time', '0.8 s'], ['Charges', '2'], ['Recharge', '5 s']], [['Duration', '4 s'], ['Cooldown', '20 s']]]);
  assert.deepEqual(shown('mattock')[0], [['Damage', '45'], ['Lock time', '0.8 s'], ['Charges', '3'], ['Recharge', '5 s']], 'Deep racks: one more charge');
  assert.deepEqual(shown('nightjar')[1], [['Duration', '4 s'], ['Cooldown', '10 s']], 'Shade: the cloak cools in half');
});

test("a pick edits the saved loadout, not the armed one, so another side's gear in another slot survives it", async () => {
  const { pickLoadout } = await import('../src/ui/loadout.js');
  const p = { ...startingProgress(1), side: 'hegemony', items: { ...startingProgress(1).items, beamcarbine: 1, rail: 1 } };
  const saved = { ...DEFAULT_LOADOUT, primary: { id: 'beamcarbine', level: 1 } };
  assert.equal(armedLoadout(p, saved).primary.id, 'pulse', 'flying for the Hegemony, the carbine is not armed');
  const next = pickLoadout(saved, { group: 'shield', slot: 0, id: 'standard' });
  assert.equal(next.primary.id, 'beamcarbine', 'still saved, for when you fly for the Compact again');
  assert.equal(pickLoadout(saved, { group: 'primary', slot: 0, id: 'rail' }).primary.id, 'rail', 'a pick in its own slot replaces it');
  assert.equal(pickLoadout(null, { group: 'primary', slot: 0, id: 'rail' }).secondaries[0].id, 'seeker', 'nothing saved: the default, edited');
});

test("the loadout rows show each side gear item's numbers", async () => {
  const { loadoutRows } = await import('../src/ui/loadout.js');
  const l = {
    ...mergeLoadout(null), primary: { id: 'beamcarbine', level: 1 }, shield: { id: 'refractor', level: 1 },
    secondaries: [{ id: 'siegemortar', level: 1 }, null, null, null],
  };
  const rows = loadoutRows(l, TUNING_DEFAULTS, BASE_SHIP);
  const labels = (id) => rows.find((r) => r.id === id).stats.map(([label]) => label);
  assert.deepEqual(labels('beamcarbine'), ['Fire rate', 'Damage', 'Start damage', 'Warm-up', 'Range']);
  assert.deepEqual(labels('siegemortar'), ['Damage', 'Burst radius', 'Range', 'Charges', 'Recharge']);
  assert.deepEqual(labels('refractor'), ['Capacity', 'Recharge delay', 'Recharge rate', 'Turned back']);
  assert.equal(rows.find((r) => r.id === 'refractor').stats[3][1], '50%');
  assert.deepEqual(rows.find((r) => r.id === 'beamcarbine').stats.map(([, v]) => v), ['10 /s', '8.2', '4.1', '0.6 s', '450']);
  const driver = loadoutRows({ ...l, primary: { id: 'massdriver', level: 1 } }, TUNING_DEFAULTS, BASE_SHIP).find((r) => r.id === 'massdriver');
  assert.deepEqual(driver.stats.map(([label]) => label), ['Fire rate', 'Opening rate', 'Damage', 'Spin-up', 'Range']);
  const bloom = loadoutRows({ ...l, primary: { id: 'acidsprayer', level: 1 }, secondaries: [{ id: 'sporepod', level: 1 }, null, null, null] }, TUNING_DEFAULTS, BASE_SHIP);
  const shown = (id) => Object.fromEntries(bloom.find((r) => r.id === id).stats);
  const sprayer = statsFor('acidsprayer', 1), pod = statsFor('sporepod', 1);
  assert.deepEqual(shown('acidsprayer'), {
    'Fire rate': `${sprayer.rate} /s`, 'Damage per droplet': String(sprayer.damage), Droplets: String(sprayer.pellets),
    Burn: `${sprayer.burn} /s`, 'Burns for': `${sprayer.burnTime} s`, Range: String(sprayer.range),
  });
  assert.deepEqual(shown('sporepod'), {
    'Damage a second inside': String(pod.damage), 'Cloud radius': String(pod.blast), Lingers: `${pod.linger} s`, Range: String(pod.range),
    Charges: String(pod.charges), Recharge: `${pod.recharge} s`,
  });
});
