// The Bastion's doors at work (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §1 and "Built: PR 3"):
// a raid's Bastion opens a bay's door to launch a group (the first fighter waits for it to swing open), keeps it open
// while the group goes and a few seconds after, then shuts it; a fighter coming home has its door opened as it turns
// in; and your own side's Bastion opens the door of the bay you are heading for, so you land as on the Meridian.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { RETREAT_AT } from '../src/sim/capitalraid.js';
import { DOOR_HOLD, DOOR_OPENING, doorShut } from '../src/sim/capitaldoors.js';
import { GLIDE_TIME, LAND_SPEED, approachOf, inBay } from '../src/sim/landing.js';
import { DT, controls, run } from './simkit.js';
import { breakPart, fightersOf, opener, raidSector, watch } from './capitalkit.js';
import { ALONG, AT, approach, flyIn, maxedShip, quiet, typed } from './landingkit.js';

test('a Compact pilot\'s raid in Hegemony space meets a Bastion, every door shut as it jumps in and none open but a launching bay\'s', () => {
  const sim = raidSector(3, 8, 'hegemony');
  watch(sim, DT);
  const [cap] = sim.capitals;
  assert.equal(cap.design, 'bastion');
  assert.equal(cap.side, 'hegemony');
  assert.deepEqual(cap.colors, cap.plan.colors, 'in its own colours');
  assert.ok(cap.doors.every((d) => d.swing === 0 && d.hold === 0), 'every door shut as it jumps in');
  const scrambled = new Set();
  watch(sim, CAPITAL_ARRIVAL);
  breakPart(sim, opener(cap, 0), 1);
  watch(sim, 8, (ev) => {
    if (ev.type === 'bayFlare') scrambled.add(cap.parts.find((p) => p.id === ev.id).mount.bay);
  });
  cap.doors.forEach((d, i) => {
    if (d.hold > 0 || d.swing > 0) assert.ok(scrambled.has(i), `door ${i} open only for its bay's launch`);
  });
});

test('a bay opens its door to launch, the first fighter out once it has swung open, and shuts it a few seconds after the last', () => {
  const sim = raidSector(3, 8, 'hegemony');
  watch(sim, CAPITAL_ARRIVAL + DT);
  const [cap] = sim.capitals, known = new Set(sim.enemies.map((e) => e.id));
  breakPart(sim, opener(cap, 0), 1); // the first alarm
  sim.drainEvents();
  let scramble = null, first = null, bay = -1, lastOut = null, shutAt = null;
  for (let i = 0; i < 40 / DT && shutAt === null; i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'bayFlare' || scramble) continue;
      scramble = sim.time;
      bay = cap.parts.find((p) => p.id === ev.id).mount.bay;
      assert.ok(cap.doors[bay].hold > 0, 'its door opens as it starts');
    }
    for (const e of fightersOf(sim, cap)) {
      if (known.has(e.id)) continue;
      known.add(e.id);
      if (bay >= 0 && inBay(cap, cap.plan.bays[bay], e.flight.position, 30)) {
        first ??= sim.time;
        lastOut = sim.time;
        assert.equal(doorShut(cap, bay), false, 'never through a shut door');
      }
    }
    if (first !== null && doorShut(cap, bay)) shutAt = sim.time; // swinging shut, after its group went
  }
  assert.ok(scramble !== null && first !== null, 'a group launched');
  assert.ok(first - scramble >= DOOR_OPENING - 1e-6, `the first out ${(first - scramble).toFixed(2)} s after the door began to open, once it had`);
  assert.ok(shutAt !== null, 'it shut again');
  assert.ok(shutAt - lastOut >= DOOR_HOLD - 0.1 && shutAt - lastOut <= DOOR_HOLD + 0.2, `shut ${(shutAt - lastOut).toFixed(2)} s after the last went out`);
});

test('a fighter coming home has its bay\'s door opened as it turns in, and docks', () => {
  const sim = raidSector(3, 8, 'hegemony');
  watch(sim, CAPITAL_ARRIVAL + 1);
  const [cap] = sim.capitals, f = fightersOf(sim, cap)[0];
  f.dmg.shield = 0;
  f.dmg.hull = f.dmg.hullMax * (RETREAT_AT - 0.1);
  let docked = false, openedIn = false;
  watch(sim, 60, (ev) => {
    if (f.dock && inBay(cap, cap.plan.bays[f.dock.bay.part.mount.bay], f.flight.position, 4) && !doorShut(cap, f.dock.bay.part.mount.bay)) openedIn = true;
    if (ev.type === 'fighterDocked' && ev.id === f.id) docked = true;
    return docked;
  });
  assert.ok(openedIn, 'its door open all the way as it went in');
  assert.ok(docked, 'it docked');
});

/** A quiet arena flown for the Hegemony with its Bastion at AT, arrived. */
function withBastion(ship) {
  const sim = quiet('hegemony', {}, ship);
  const cap = sim.warpCapital(AT, ALONG, 'bastion', { side: 'hegemony' });
  sim.invincible = true;
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  sim.invincible = false;
  return { sim, cap };
}

test('your side\'s Bastion opens the door of the bay you are heading for, so you land at full throttle as on the Meridian', () => {
  for (const id of ['mattock', 'nightjar', 'tendership']) {
    const { sim, cap } = withBastion(maxedShip(id, 'hegemony'));
    const p = sim.playerParams;
    assert.ok(p.maxSpeed < LAND_SPEED, `${id} cruises under the limit`);
    for (const bay of [0, 5]) {
      if (sim.player.landing) break;
      assert.ok(doorShut(cap, bay));
      approach(sim, cap, p.maxSpeed, { bay, out: 200 });
      sim.step(DT, controls(sim));
      assert.equal(approachOf(sim)?.bay, bay, 'the cue names it');
      assert.ok(cap.doors[bay].hold > 0, `${id}: its door opens on the approach`);
      const hp = sim.player.dmg.hull;
      const events = flyIn(sim, 200 / p.maxSpeed + GLIDE_TIME + 0.5);
      assert.equal(sim.player.landing?.phase, 'aboard', `${id} lands in bay ${bay}`);
      assert.equal(typed(events, 'landed').length, 1);
      assert.equal(sim.player.dmg.hull, hp, 'unhurt');
      assert.equal(doorShut(cap, bay), false, 'held open while you are aboard');
      sim.launch();
      run(sim, 1, () => controls(sim));
      assert.equal(doorShut(cap, bay), false, 'open as you leave');
      run(sim, DOOR_HOLD + 0.5, () => controls(sim));
      assert.ok(doorShut(cap, bay), 'and shut behind you');
    }
  }
});

test('a rival\'s Bastion opens nothing for you: its shut doors are hull', () => {
  const sim = quiet('compact');
  const cap = sim.warpCapital(AT, ALONG, 'bastion');
  sim.invincible = true;
  run(sim, CAPITAL_ARRIVAL + DT, () => controls(sim));
  approach(sim, cap, 40, { bay: 0, out: 150 });
  run(sim, 5, () => controls(sim));
  assert.ok(doorShut(cap, 0));
  assert.equal(sim.player.landing, null);
});
