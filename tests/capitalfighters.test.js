// A capital raid's fighters (see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: PR 2"): its
// complement, an escort jumping in beside it and the rest launched from its bays in plain view, never more out than
// the field holds; a fighter hurt to RETREAT_AT flies back into a bay, is repaired aboard and comes out again whole;
// a bay that goes down launches nothing more, takes no one in and loses the fighters aboard it; crippled, it launches
// nothing, and the sector clears.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ENEMIES } from '../src/sim/world.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { LAUNCH_EVERY, REPAIR_TIME, RETREAT_AT, SCRAMBLE } from '../src/sim/capitalraid.js';
import { capitalPay } from '../src/sim/bosspay.js';
import { inBay } from '../src/sim/landing.js';
import { BASTION } from '../src/gen/capitalplan.js';
import { DT, controls } from './simkit.js';
import { alarmed, breakPart, fightersOf, partsOf, raidSector, typed, watch } from './capitalkit.js';

const aboard = (s) => s.aboard + s.repair;

/** A raid sector arrived, its first fighter hurt past RETREAT_AT: the sim, its capital and that fighter. */
function hurtOne(seed = 3) {
  const sim = raidSector(seed);
  watch(sim, CAPITAL_ARRIVAL + 1);
  const cap = sim.capitals[0], f = fightersOf(sim, cap)[0];
  f.dmg.shield = 0;
  f.dmg.hull = f.dmg.hullMax * (RETREAT_AT - 0.1);
  return { sim, cap, f };
}

test('the raid opens as the sector does: the capital with its parts, its patrol jumping in beside it, the rest aboard', () => {
  const sim = raidSector();
  sim.step(DT, controls(sim));
  const events = sim.drainEvents();
  assert.equal(sim.phase, 'raid');
  assert.equal(sim.waveTotal, 0, 'no other waves');
  const [cap] = sim.capitals;
  assert.ok(cap.parts.length > 0 && cap.side === 'compact');
  assert.equal(typed(events, 'capitalRaid').length, 1);
  const escort = fightersOf(sim, cap);
  assert.equal(escort.length, SCRAMBLE[0][0].count);
  for (const e of escort) {
    assert.equal(e.side, 'compact');
    assert.equal(e.fenced, false, 'its fighters fly for its side, as its waves would');
    assert.ok(e.arrival > 0, 'jumping in');
    assert.ok(e.flight.position.distanceTo(cap.flight.position) < 400, 'beside it');
  }
  const s = sim.raidStatus();
  assert.equal(s.out, escort.length);
  assert.ok(s.aboard > escort.length, `most of it aboard: ${s.aboard}`);
  assert.equal(s.job.id, 'shield');
});

test("its capital and its fighters fly for the side holding the space: the Hegemony's sends its own capital, the Bastion", () => {
  const sim = raidSector(3, 8, 'hegemony');
  watch(sim, CAPITAL_ARRIVAL + 1);
  const [cap] = sim.capitals;
  assert.equal(cap.side, 'hegemony');
  assert.equal(cap.plan, BASTION);
  assert.equal(cap.colors, BASTION.colors);
  assert.ok(cap.parts.every((p) => p.side === 'hegemony'));
  assert.ok(fightersOf(sim, cap).every((e) => e.side === 'hegemony'));
});

test('its bays launch the rest out of their mouths, one at a time, never more out than the field holds', () => {
  const sim = raidSector();
  watch(sim, 0.5);
  const cap = sim.capitals[0];
  watch(sim, CAPITAL_ARRIVAL);
  alarmed(sim, cap);
  const known = new Set(sim.enemies.map((e) => e.id));
  let launched = 0, mouths = 0, most = 0, scrambles = 0;
  watch(sim, 60, (ev) => {
    if (ev.type === 'scramble') scrambles++;
    for (const e of fightersOf(sim, cap)) {
      if (known.has(e.id)) continue;
      known.add(e.id);
      launched++;
      if (cap.plan.bays.some((slot) => inBay(cap, slot, e.flight.position, 30))) mouths++;
    }
    most = Math.max(most, fightersOf(sim, cap).length);
  });
  assert.ok(launched >= 3, `${launched} launched`);
  assert.equal(mouths, launched, 'each out of a bay\'s mouth');
  assert.ok(scrambles >= 1);
  assert.ok(most <= MAX_ENEMIES, `${most} out at once`);
});

test(`a fighter hurt to ${RETREAT_AT} of its hull flies back into a bay, is repaired aboard over ${REPAIR_TIME} s and comes out again whole`, () => {
  const { sim, cap, f } = hurtOne();
  let retreat = false, docked = null;
  watch(sim, 45, (ev) => {
    if (ev.type === 'fighterRetreat' && ev.id === f.id) retreat = true;
    if (ev.type === 'fighterDocked' && ev.id === f.id) docked = ev;
    return docked !== null;
  });
  assert.ok(retreat, 'it breaks off');
  assert.ok(docked, 'it docked');
  assert.equal(docked.first, true, 'the first to dock says so (the HUD tells you)');
  assert.ok(!f.alive && !sim.enemies.includes(f), 'gone from the field');
  assert.equal(sim.raidStatus().repair, 1, 'in repair');
  const dockedAt = sim.time, known = new Set(sim.enemies.map((e) => e.id));
  let back = null;
  for (let t = 0; t < REPAIR_TIME + LAUNCH_EVERY * 3 && !back; t += DT) {
    for (const e of fightersOf(sim, cap)) if (e.look !== f.look) breakPart(sim, e); // room in the field for it
    watch(sim, DT);
    back = fightersOf(sim, cap).find((e) => !known.has(e.id) && e.look === f.look && e.role === f.role) ?? null;
  }
  assert.ok(back, 'it comes back out');
  assert.ok(sim.time - dockedAt >= REPAIR_TIME - 1e-6, 'repaired first');
  assert.equal(back.carrier, cap.id);
  assert.equal(back.dmg.hull, back.dmg.hullMax, 'whole');
  assert.equal(sim.raidStatus().repair, 0);
});

test('a bay that goes down takes the fighters aboard it with it, launches nothing more, and those making for it turn for another', () => {
  const { sim, cap, f } = hurtOne();
  let bay = null;
  watch(sim, 45, (ev) => {
    bay ??= f.dock?.bay.part ?? null;
    return ev.type === 'fighterDocked' && ev.id === f.id;
  });
  assert.ok(bay && !f.alive, 'docked');
  for (const em of partsOf(cap, 'emitter').filter((p) => p.mount.shields === bay.mount.section)) breakPart(sim, em);
  const lost = sim.raidStatus().lost, held = aboard(sim.raidStatus());
  const ev = breakPart(sim, bay);
  assert.equal(bay.alive, false);
  assert.equal(sim.raidStatus().lost, lost + 1, 'the fighter aboard it is lost');
  assert.equal(aboard(sim.raidStatus()), held - 1);
  assert.equal(typed(ev, 'fightersLost').length, 1);
  const slot = cap.plan.bays[bay.mount.bay], known = new Set(sim.enemies.map((e) => e.id));
  let out = 0;
  watch(sim, 30, () => {
    for (const e of sim.enemies) {
      if (known.has(e.id)) continue;
      known.add(e.id);
      if (inBay(cap, slot, e.flight.position, 30)) out++;
    }
  });
  assert.equal(out, 0, 'nothing comes out of it');
  const g = fightersOf(sim, cap).find((e) => !e.dock);
  g.flight.position.copy(bay.flight.position);
  g.dmg.shield = 0;
  g.dmg.hull = g.dmg.hullMax * 0.2;
  sim.step(DT, controls(sim));
  assert.ok(g.dock && g.dock.bay.part !== bay && g.dock.bay.part.alive, 'it makes for a bay standing');
});

test('a fighter its bay cannot put on the field stays aboard to launch again: none goes missing from its complement', () => {
  const sim = raidSector();
  watch(sim, CAPITAL_ARRIVAL + 1);
  const total = (s) => s.aboard + s.out + s.repair + s.lost;
  alarmed(sim, sim.capitals[0]);
  const all = total(sim.raidStatus()), spawn = sim.spawnEnemy;
  const cap = sim.capitals[0], flying = new Set(), docked = new Set();
  let refused = 0, died = 0;
  sim.spawnEnemy = (...args) => (refused++ < 40 ? null : spawn(...args));
  for (let i = 0; i < 30 / DT; i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) if (ev.type === 'fighterDocked') docked.add(ev.id);
    const now = new Set(fightersOf(sim, cap).map((e) => e.id));
    for (const id of flying) if (!now.has(id) && !docked.delete(id)) died++; // shot down or crashed: gone for good
    flying.clear();
    for (const id of now) flying.add(id);
    assert.equal(total(sim.raidStatus()) + died, all);
  }
  assert.ok(refused > 40, 'its launches were refused, then went on');
});

test('crippled, it launches nothing, and the sector clears paying the top of its band as a boss of weight 1 would', () => {
  const sim = raidSector();
  watch(sim, CAPITAL_ARRIVAL + 1);
  const cap = sim.capitals[0];
  sim.skipWave();
  assert.equal(cap.crippled, true);
  let clear = null, fresh = 0;
  const seeClear = (ev) => { if (ev.type === 'sectorClear') clear = ev; };
  watch(sim, 0.1, seeClear); // the follower jumps in (see capitalscramble.test.js)
  const known = new Set(sim.enemies.map((e) => e.id));
  watch(sim, LAUNCH_EVERY * 3, (ev) => {
    seeClear(ev);
    for (const e of sim.enemies) if (!known.has(e.id) && e.carrier === cap.id) fresh++;
  });
  assert.equal(fresh, 0, 'launching nothing');
  assert.ok(clear, 'the sector clears');
  assert.equal(clear.role, 'meridian');
  assert.equal(clear.boss, Math.round(10 * capitalPay(8) * 0.5));
  assert.ok(sim.finisher && sim.phase === 'raid', 'its finisher first (see capitalfinisher.test.js)');
});
