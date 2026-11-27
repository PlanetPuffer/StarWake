// The Bastion's parts (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §1 and "Built: PR 3"): on the
// system the Meridian's use, its point-defence turrets, a terrace battery over each bay, its bays and its engines; no
// ring emitters. A bay behind its shut door takes no damage; a door opened to launch leaves it open to harm a few
// seconds; the battery above a bay destroyed jams its door open for good. The batteries are turrets and count in the
// crippled rule: its plan's `cripple` of its turrets down, with every bay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASTION } from '../src/gen/capitalplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { POINTS } from '../src/sim/world.js';
import { fireKind } from '../src/sim/sides.js';
import { TURRETS, crippled } from '../src/sim/capitalraid.js';
import { DOOR_HOLD, DOOR_OPENING, doorShut, openDoor } from '../src/sim/capitaldoors.js';
import { DT, controls } from './simkit.js';
import { breakPart, partsOf, typed, withParts } from './capitalkit.js';

const of = (kind) => BASTION.partMounts.filter((p) => p.kind === kind);
const hpOf = (p) => p.dmg.hull + p.dmg.shield;

test('its part mounts: a turret on every point-defence mount, a battery over every bay, a bay in each, an engine in each nozzle; no emitters', () => {
  assert.equal(of('pdturret').length, BASTION.mounts.filter((m) => m.kind === 'pd').length);
  const batteries = of('terracegun');
  assert.equal(batteries.length, BASTION.bays.length);
  BASTION.bays.forEach((_, i) => assert.equal(batteries.filter((b) => b.door === i).length, 1, `bay ${i}'s battery`));
  assert.equal(of('bay').length, BASTION.bays.length);
  assert.equal(of('engine').length, BASTION.engines.length);
  assert.equal(of('emitter').length, 0, 'no ring shield: its defence is its doors');
  assert.ok(BASTION.partMounts.every((p) => p.section === undefined || p.section === null), 'no part in a ring\'s section');
  for (const role of ['terracegun']) {
    assert.ok(ROLE_STATS[role] && POINTS[role] > 0, role);
    assert.ok(TURRETS.has(role), 'a terrace battery is a turret');
  }
  assert.ok(TURRETS.has('pdturret'));
});

test('the Hegemony\'s guns: its point defence fires kinetic, its terrace batteries explosive', () => {
  assert.equal(fireKind('hegemony', 'pdturret'), 'kinetic');
  assert.equal(fireKind('hegemony', 'terracegun'), 'explosive');
});

test('its batteries are heavier guns than its point defence, planned from its look as a boss\'s parts are', () => {
  const parts = bossParts(BASTION, 3);
  assert.deepEqual(parts.map((p) => p.role), BASTION.partMounts.map((m) => m.kind));
  const battery = parts.find((p) => p.role === 'terracegun'), pd = parts.find((p) => p.role === 'pdturret');
  assert.ok(battery.plan.radius > 2 * pd.plan.radius, `a battery ${battery.plan.radius} round, a turret ${pd.plan.radius}`);
  assert.ok(battery.plan.pivots?.length > 0, 'an aimed gun');
  assert.ok(ROLE_STATS.terracegun.hull > ROLE_STATS.pdturret.hull, 'tougher');
  assert.ok(ROLE_STATS.terracegun.fireInterval < ROLE_STATS.pdturret.fireInterval, 'firing more often');
});

test('a bay behind its door takes no damage, and shows it, until the door has swung open all the way; then it can be hurt', () => {
  const { sim, cap } = withParts(5, 'bastion');
  const bay = partsOf(cap, 'bay')[2], i = bay.mount.bay;
  assert.ok(doorShut(cap, i));
  const hp = hpOf(bay);
  const ev = breakPart(sim, bay);
  assert.equal(hpOf(bay), hp, 'unhurt behind its door');
  assert.ok(typed(ev, 'hit').some((h) => h.targetId === bay.id && h.effect === 'weak'), 'the hit sparks off its armour');
  openDoor(cap, i);
  for (let t = 0; t < 0.1; t += DT) sim.step(DT, controls(sim));
  assert.ok(cap.doors[i].swing > 0 && doorShut(cap, i), 'its door swinging');
  breakPart(sim, bay, 5);
  assert.equal(hpOf(bay), hp, 'unhurt while its door swings: as it is drawn, still across its mouth');
  for (let t = 0; t < DOOR_OPENING; t += DT) sim.step(DT, controls(sim));
  openDoor(cap, i);
  breakPart(sim, bay, 5);
  assert.ok(hpOf(bay) < hp, 'hurt with its door open');
  for (let t = 0; t < DOOR_HOLD + DOOR_OPENING + 0.5; t += DT) sim.step(DT, controls(sim));
  assert.ok(doorShut(cap, i), 'its door shut again once its hold is up');
  const after = hpOf(bay);
  breakPart(sim, bay, 5);
  assert.equal(hpOf(bay), after);
});

test('the battery above a bay destroyed jams that bay\'s door open for good', () => {
  const { sim, cap } = withParts(5, 'bastion');
  const battery = partsOf(cap, 'terracegun')[4], i = battery.mount.door;
  breakPart(sim, battery);
  assert.equal(battery.alive, false);
  assert.ok(cap.doors[i].jammed, `door ${i} jammed`);
  for (let t = 0; t < 30; t += DT) sim.step(DT, controls(sim));
  assert.equal(doorShut(cap, i), false);
  const bay = partsOf(cap, 'bay').find((b) => b.mount.bay === i);
  breakPart(sim, bay);
  assert.equal(bay.alive, false, 'its bay open to be broken');
  assert.ok(cap.doors.every((d, k) => k === i || !d.jammed), 'the others are not');
});

test('crippled with its plan\'s cripple of its turrets (batteries and point defence alike) down and every bay', () => {
  const { sim, cap } = withParts(5, 'bastion');
  const batteries = partsOf(cap, 'terracegun'), pds = partsOf(cap, 'pdturret');
  assert.ok(BASTION.cripple > batteries.length && BASTION.cripple < batteries.length + pds.length);
  for (const b of batteries) breakPart(sim, b);
  for (let t = 0; t < DOOR_OPENING + 0.1; t += DT) sim.step(DT, controls(sim)); // every door jammed, swinging open
  for (const b of partsOf(cap, 'bay')) breakPart(sim, b);
  assert.ok(partsOf(cap, 'bay').every((b) => !b.alive));
  for (const p of pds.slice(0, BASTION.cripple - batteries.length - 1)) breakPart(sim, p);
  assert.equal(crippled(cap), false, 'one turret short');
  assert.equal(cap.crippled, false);
  const ev = breakPart(sim, pds[BASTION.cripple - batteries.length - 1]);
  assert.ok(cap.crippled && crippled(cap));
  assert.equal(typed(ev, 'capitalCrippled').length, 1);
});
