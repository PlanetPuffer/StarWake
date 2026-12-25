import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { REACH } from '../src/gen/warships/ovarch.js';
import { createRng } from '../src/core/rng.js';
import { OVARCH_GROWN, ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import {
  ARRIVE_TIME, CLOUD_DPS, FIN_NIP, BOSS_DELAY, BREATHER, EGG_CLUTCH, EGG_HATCH, EGG_MAX, EGG_SPORES, MAX_ENEMIES, POINTS, createSim,
} from '../src/sim/world.js';
import { BOSS_ARMOR, BOSS_PHASES, GUARD_TEARS, SEAT, hullGap } from '../src/sim/boss.js';
import { SEAL_TIME } from '../src/sim/staying.js';
import { ROLE_STATS, SHOAL_RUN, SHOAL_SIZE, targetable } from '../src/sim/ai.js';
import { BROOD_FIRST, CLUTCH_FIRST, GLOB, SAC_TELL } from '../src/sim/ovarchfight.js';
import { CLING, CLOUD_LIFE, LOB_PUFF } from '../src/sim/cloud.js';
import { bossPool } from '../src/sim/run.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls, landed } from './simkit.js';
import { pilot } from './bosskit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const nose = (ship) => new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion);

// ---------- the plan ----------

test('an ovarch plan: a maw before and a sac under it, four plates on its back and flanks, a gland under each', () => {
  for (let seed = 0; seed < 4; seed++) {
    const p = planShip(createRng(seed), 'ovarch');
    assert.equal(p.radius, REACH, 'one size, as it is drawn');
    assert.equal(p.guns.length, 1, 'one gun point: its maw');
    assert.ok(p.guns[0][2] < -p.radius * 0.5, 'the maw is at its front');
    assert.ok(p.sac[1] < 0, 'its bays are under it');
    assert.ok(p.boxes.length > 0, 'it is hit as boxes, not one sphere');
    const plates = p.mounts.filter((m) => m.kind === 'plate'), glands = p.mounts.filter((m) => m.kind === 'gland');
    assert.equal(p.mounts.length, 8);
    assert.deepEqual(p.mounts.map((m) => m.kind), [...Array(4).fill('plate'), ...Array(4).fill('gland')], 'its plates first, then its glands');
    for (const m of plates) {
      assert.ok(Math.abs(Math.hypot(...m.normal) - 1) < 1e-9);
      assert.ok(m.normal[2] > -0.5, `a plate faces up or out, not forward: ${m.normal}`);
    }
    assert.ok(plates.some((m) => m.normal[1] > 0.7), 'plates on its back');
    assert.ok(plates.some((m) => m.normal[0] > 0.7) && plates.some((m) => m.normal[0] < -0.7), 'and on each flank');
    glands.forEach((m, k) => {
      assert.equal(m.under, k, 'each gland lies under its own plate');
      assert.deepEqual(m.pos, plates[k].pos);
      assert.deepEqual(m.normal, plates[k].normal);
    });
  }
});

test("an ovarch's parts: its plates, then its glands, each kind sharing a design", () => {
  const host = planShip(createRng(4), 'ovarch');
  const parts = bossParts(host, 4);
  assert.deepEqual(parts.map((p) => p.role), [...Array(4).fill('plate'), ...Array(4).fill('gland')]);
  assert.deepEqual(parts.slice(4).map((p) => p.mount.under), [0, 1, 2, 3]);
  assert.ok(parts.slice(0, 4).every((p) => p.plan.design === parts[0].plan.design));
});

// ---------- the fight ----------

/** A quiet arena with an ovarch 260 ahead of the player, facing them; the player mortal with a deep hull. */
function ovarchArena({ seed = 5, at = new Vector3(0, 0, -260) } = {}) {
  const sim = arena({}, {}, seed);
  const boss = landed(sim.spawnBoss(at, 'ovarch'));
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  d.shield = d.shieldMax = 0;
  return { sim, boss, plates: boss.parts.filter((p) => p.role === 'plate'), glands: boss.parts.filter((p) => p.role === 'gland') };
}

/** Hold its brood, eggs and acid off, so a test sees only what it asks for. */
const quiet = (boss) => { boss.ai.brood = boss.ai.clutch = boss.ai.next = boss.ai.burst = Infinity; return boss; };

const steps = (sim, seconds, make = () => controls(sim)) => {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) { sim.step(DT, make(i)); events.push(...sim.drainEvents()); }
  return events;
};
const still = (sim) => () => { sim.player.flight.velocity.set(0, 0, 0); return controls(sim); };

/** Fire a player bolt of `damage` from `from` at `at`, and let it land; returns the events. */
function shootAt(sim, from, at, damage, pierce = 1) {
  const dir = at.clone().sub(from).normalize();
  sim.projectiles.spawn({ pos: from.clone(), vel: dir.multiplyScalar(800), damage, owner: 'player', life: 1, radius: 0.6, pierce });
  return steps(sim, 12 * DT);
}

/** A point `out` off a part along its mount's normal. */
const above = (part, out) => part.flight.position.clone().addScaledVector(part.mount.up, out);

test('an ovarch arrives with four plates and a gland under each; the glands are hidden; it reads OVARCH, ARMORED', () => {
  const { sim, boss, plates, glands } = ovarchArena();
  assert.equal(plates.length, 4);
  assert.equal(glands.length, 4);
  glands.forEach((g, k) => {
    assert.equal(g.mount.under, plates[k], 'under its own plate');
    assert.equal(g.hidden, true);
    assert.equal(targetable(g), false, 'never targeted while covered');
    assert.ok(g.flight.position.distanceTo(plates[k].flight.position) + g.radius < plates[k].radius, 'it sits inside its plate');
    assert.ok(hullGap(boss, above(plates[k], 0)) > 0, "its plate stands out of the ovarch's body");
  });
  for (const p of plates) assert.equal(targetable(p), true);
  assert.equal(bossBar(sim).name, 'OVARCH');
  assert.equal(bossBar(sim).armored, true);
  assert.deepEqual(bossBar(sim).marks, [0.6, 0.3]);
  assert.equal(bossBar(sim).shield, 0, 'no shield');
  assert.equal(1 + plates.length + glands.length, 9, 'its draw cost: 9 ships');
  assert.deepEqual([ROLE_STATS.ovarch.class, ROLE_STATS.ovarch.hull, ROLE_STATS.ovarch.shield, POINTS.ovarch], ['creature', 1420, 0, 3500]);
  assert.deepEqual([ROLE_STATS.plate.class, ROLE_STATS.plate.hull, ROLE_STATS.plate.guard, POINTS.plate], ['armoured', 140, undefined, 150]);
  assert.deepEqual([ROLE_STATS.gland.class, ROLE_STATS.gland.hull, ROLE_STATS.gland.guard, POINTS.gland], ['creature', 120, true, 250]);
});

test('a covered gland is never hurt: a bolt, a piercing slug and a blast at it all land once on its plate (a slug piercing on into the body hurts that)', () => {
  const { sim, boss, plates, glands } = ovarchArena();
  quiet(boss);
  const [plate, gland] = [plates[0], glands[0]];
  const hull = () => [plate.dmg.hull, gland.dmg.hull, boss.dmg.hull];
  let [p0, g0, b0] = hull();
  shootAt(sim, above(gland, 40), gland.flight.position, 10);
  assert.deepEqual(hull(), [p0 - 10, g0, b0], 'a bolt');
  [p0, g0, b0] = hull();
  shootAt(sim, above(gland, 40), gland.flight.position, 10, 5);
  assert.deepEqual(hull(), [p0 - 10, g0, b0 - 10 * BOSS_ARMOR], 'a slug hits the plate once, then pierces on into the armoured body');
  [p0, g0, b0] = hull();
  sim.ordnance.spawn({ kind: 'flak', pos: gland.flight.position, vel: new Vector3(0, 0, -1), damage: 10, blast: 4, fuse: 0, life: 0.001, owner: 'player' });
  const events = steps(sim, 3 * DT);
  assert.equal(gland.dmg.hull, g0, 'a blast on the gland itself');
  assert.ok(plate.dmg.hull < p0, 'lands on the plate');
  assert.equal(ofType(events, 'hit').filter((e) => e.targetId === gland.id).length, 0);
  assert.equal(ofType(events, 'hit').filter((e) => e.targetId === plate.id).length, 1, 'once');
});

test('whatever meets a covered gland first still lands on its plate (the plate shrunk inside it, so a blast meets the gland first)', () => {
  const { sim, boss, plates, glands } = ovarchArena();
  quiet(boss);
  const [plate, gland] = [plates[2], glands[2]];
  plate.radius = 0.01; // a shape no ovarch has: the gland now stands out past its plate
  const deep = gland.flight.position.clone().addScaledVector(gland.mount.up, 0.5 * gland.radius); // out of the gland, past its plate's centre
  assert.ok(deep.distanceTo(gland.flight.position) < gland.radius && deep.distanceTo(plate.flight.position) > plate.radius, 'the blast meets the gland first');
  const [p0, g0] = [plate.dmg.hull, gland.dmg.hull];
  sim.ordnance.spawn({ kind: 'flak', pos: deep, vel: new Vector3(0, 0, -1), damage: 10, blast: 0.5, fuse: 0, life: 0.001, owner: 'player' });
  const events = steps(sim, 3 * DT);
  assert.equal(gland.dmg.hull, g0, 'the covered gland was hurt');
  assert.ok(plate.dmg.hull < p0, 'its plate took nothing');
  assert.equal(ofType(events, 'hit').filter((e) => e.targetId === gland.id).length, 0);
});

test("a plate's fall bares its gland, which then takes hits as itself; the plate pays its points", () => {
  const { sim, boss, plates, glands } = ovarchArena();
  quiet(boss);
  const [plate, gland] = [plates[1], glands[1]];
  plate.dmg.hull = 1;
  const before = sim.score;
  shootAt(sim, above(plate, 40), plate.flight.position, 10);
  assert.equal(plate.alive, false);
  // outside a run a boss pays as in sector 1: the ovarch 221, half in its kills, 1,105 points split by 3500 : 4 × 150 : 4 × 250
  assert.equal(sim.score - before, 33, 'scored its share');
  assert.equal(gland.hidden, false);
  assert.equal(targetable(gland), true);
  assert.ok(glands.filter((g) => g !== gland).every((g) => g.hidden), 'the others stay covered');
  const g0 = gland.dmg.hull;
  shootAt(sim, above(gland, 40), gland.flight.position, 10);
  assert.equal(gland.dmg.hull, g0 - 10);
});

test('while any gland stands, covered or bare, the ovarch is armoured; each gland destroyed tears its quarter of 12% off it', () => {
  const { sim, boss, plates, glands } = ovarchArena();
  quiet(boss);
  const from = boss.flight.position.clone().addScaledVector(nose(boss), 120);
  let before = boss.dmg.hull;
  shootAt(sim, from, boss.flight.position, 30); // light enough to land in full (see staying.js)
  assert.ok(Math.abs(before - boss.dmg.hull - 30 * BOSS_ARMOR) < 1e-6, `armoured from the start: took ${before - boss.dmg.hull}`);
  for (const p of plates) p.alive = false;
  for (const g of glands) g.hidden = false;
  for (const [k, g] of glands.entries()) {
    before = boss.dmg.hull;
    g.dmg.hull = 1;
    shootAt(sim, above(g, 40), g.flight.position, 10);
    assert.equal(g.alive, false, `gland ${k} fell`);
    assert.ok(Math.abs(before - boss.dmg.hull - (GUARD_TEARS / glands.length) * boss.dmg.hullMax) < 1e-6, `gland ${k} tore ${before - boss.dmg.hull}`);
  }
  assert.equal(bossBar(sim).armored, false);
  before = boss.dmg.hull;
  shootAt(sim, from, boss.flight.position, 10);
  assert.ok(Math.abs(before - boss.dmg.hull - 10) < 1e-6, 'bare once they are gone');
});

test('its phases are announced as its hull falls; at 30% it sheds every plate left, unscored, and every gland is bare', () => {
  const { sim, boss, plates, glands } = ovarchArena();
  quiet(boss);
  for (const g of glands) g.dmg.hull = 1e6; // the tears would end it
  const from = boss.flight.position.clone().addScaledVector(nose(boss), 120);
  boss.dmg.hull = boss.dmg.hullMax * 0.6 + 1;
  let events = shootAt(sim, from, boss.flight.position, 10);
  assert.deepEqual(ofType(events, 'bossPhase').map((e) => [e.role, e.phase]), [['ovarch', 2]]);
  assert.ok(plates.every((p) => p.alive), 'phase 2 keeps its plates');
  plates[0].alive = false; // one already broken
  glands[0].hidden = false;
  steps(sim, SEAL_TIME); // sealed at its mark
  boss.dmg.hull = boss.dmg.hullMax * 0.3 + 1;
  const kills = sim.kills;
  events = shootAt(sim, from, boss.flight.position, 10);
  assert.deepEqual(ofType(events, 'bossPhase').map((e) => [e.role, e.phase]), [['ovarch', 3]]);
  assert.ok(plates.every((p) => !p.alive), 'every plate shed');
  assert.equal(sim.kills, kills, 'unscored');
  assert.ok(glands.every((g) => !g.hidden && targetable(g)), 'every gland bare');
  assert.equal(bossBar(sim).armored, true, 'the glands still armour it');
});

/** The ovarch's own needlefins alive. */
const brood = (sim, boss) => sim.enemies.filter((e) => e.alive && e.role === 'needlefin' && e.parent === boss.id);

test('it births a shoal from its sac BROOD_FIRST in, its sac swelling for SAC_TELL first; the shoal is outside any wave', () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  let swelling = 0;
  const events = [];
  while (ofType(events, 'birth').length === 0 && sim.time < BROOD_FIRST + 0.2) events.push(...steps(sim, DT, () => { if (boss.ai.brood < SAC_TELL) swelling++; return still(sim)(); }));
  const births = ofType(events, 'birth');
  assert.equal(births.length, 1);
  assert.ok(Math.abs(swelling * DT - SAC_TELL) < 0.25, `its sac swelled ${swelling * DT} s`);
  const fins = brood(sim, boss);
  assert.equal(fins.length, 6, 'a whole shoal');
  assert.ok(fins.every((f) => f.wave === null));
  const sac = new Vector3(...boss.plan.sac).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);
  for (const f of fins) {
    assert.ok(f.flight.position.distanceTo(sac) < boss.radius * 1.5, 'out of its sac');
    assert.ok(hullGap(boss, f.flight.position) > 0, 'clear of its body');
  }
});


/** Step `seconds`, each event tagged with the sim's time (`t`). */
function timeline(sim, seconds, make = still(sim)) {
  const out = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make(i));
    for (const e of sim.drainEvents()) out.push({ ...e, t: sim.time });
  }
  return out;
}

test('one shoal of its own at a time: while it lives the next waits, held at its tell, and comes SAC_TELL after it is gone', () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  boss.ai.clutch = boss.ai.next = boss.ai.burst = Infinity;
  steps(sim, BROOD_FIRST + 0.2, still(sim));
  assert.equal(brood(sim, boss).length, 6);
  let events = steps(sim, 20, still(sim));
  assert.equal(ofType(events, 'birth').length, 0, 'none while its shoal lives');
  assert.ok(Math.abs(boss.ai.brood - SAC_TELL) < 1e-9, `held just before its tell: ${boss.ai.brood}`);
  for (const f of brood(sim, boss)) f.alive = false;
  events = steps(sim, SAC_TELL - 0.1, still(sim));
  assert.equal(ofType(events, 'birth').length, 0, 'its sac swells first');
  events = steps(sim, 0.2, still(sim));
  assert.equal(ofType(events, 'birth').length, 1, 'then the next');
});

test('the brood follows its phase: with each shoal shot down at once, births come 12, then 10, then 8 s apart', () => {
  assert.deepEqual(BOSS_PHASES.ovarch.map((p) => p.brood), [12, 10, 8]);
  for (const phase of [1, 2, 3]) {
    const { sim, boss } = ovarchArena();
    sim.invincible = true;
    boss.ai.clutch = boss.ai.next = boss.ai.burst = Infinity;
    boss.phase = phase;
    boss.ai.brood = 0.5;
    const every = BOSS_PHASES.ovarch[phase - 1].brood;
    const at = ofType(timeline(sim, 0.5 + 2 * every + 0.2, () => {
      for (const f of brood(sim, boss)) f.alive = false; // shot down at once
      return still(sim)();
    }), 'birth').map((e) => e.t);
    assert.equal(at.length, 3, `phase ${phase}: ${at}`);
    for (let k = 1; k < at.length; k++) assert.ok(Math.abs(at[k] - at[k - 1] - every) < 0.05, `phase ${phase}: ${at}`);
  }
});

/** Its eggs in flight. */
const eggsOf = (sim, boss) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'egg' && o.source === boss.id) out.push(o); });
  return out;
};
const spores = (sim, boss) => sim.enemies.filter((e) => e.alive && e.role === 'spore' && e.parent === boss.id);

test('phase 2 lobs a clutch of 3 eggs CLUTCH_FIRST in, then every 8 s, toward the player; phases 1 and 3 lob none', () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  boss.ai.brood = boss.ai.next = boss.ai.burst = Infinity;
  assert.equal(ofType(timeline(sim, 12), 'clutch').length, 0, 'none in phase 1');
  boss.phase = 2;
  const start = sim.time;
  let laid = 0;
  const at = ofType(timeline(sim, CLUTCH_FIRST + 8 + 0.3, () => { laid = Math.max(laid, eggsOf(sim, boss).length); return still(sim)(); }), 'clutch').map((e) => e.t - start);
  assert.equal(at.length, 2, `${at}`);
  assert.ok(Math.abs(at[0] - CLUTCH_FIRST) < 0.05 && Math.abs(at[1] - at[0] - 8) < 0.05, `${at}`);
  assert.equal(laid, EGG_CLUTCH);
  assert.equal(EGG_CLUTCH, 3);
  assert.deepEqual(BOSS_PHASES.ovarch.map((p) => p.clutch), [Infinity, 8, Infinity]);
  boss.phase = 3;
  for (const p of boss.parts) if (p.role === 'plate') p.alive = false;
  assert.equal(ofType(timeline(sim, 12), 'clutch').length, 0, 'none in phase 3');
});

test("an egg left unshot hatches EGG_HATCH after it is lobbed into EGG_SPORES spores, its mother's, where it lay; one shot first does not", () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  boss.ai.brood = boss.ai.next = boss.ai.burst = Infinity;
  boss.phase = 2;
  boss.ai.clutch = DT / 2;
  steps(sim, DT, still(sim));
  const eggs = eggsOf(sim, boss);
  assert.equal(eggs.length, EGG_CLUTCH);
  const shot = eggs[0];
  shot.vel.set(0, 0, 0);
  shootAt(sim, shot.pos.clone().add(new Vector3(0, 30, 0)), shot.pos, 1);
  assert.equal(shot.active, false, 'shot down');
  const player = sim.player.flight.position, d0 = boss.flight.position.distanceTo(player);
  steps(sim, EGG_HATCH - 14 * DT - 0.05, still(sim));
  const lay = eggsOf(sim, boss).map((o) => o.pos.clone());
  assert.equal(lay.length, EGG_CLUTCH - 1);
  for (const p of lay) assert.ok(p.distanceTo(player) < d0, 'thrown toward the player');
  assert.equal(spores(sim, boss).length, 0, 'not yet');
  steps(sim, 0.1, still(sim));
  const hatched = spores(sim, boss);
  assert.equal(hatched.length, (EGG_CLUTCH - 1) * EGG_SPORES);
  assert.equal(EGG_SPORES, 2);
  assert.equal(EGG_HATCH, 1.5);
  for (const s of hatched) assert.ok(lay.some((p) => p.distanceTo(s.flight.position) < 15), 'where its egg lay');
  assert.equal(eggsOf(sim, boss).length, 0);
});

test('at most EGG_MAX of its eggs at once, an egg hatches only the spores there is room for, and its eggs die with it', () => {
  {
    const { sim, boss } = ovarchArena();
    sim.invincible = true;
    boss.ai.brood = boss.ai.next = boss.ai.burst = Infinity;
    for (let k = 0; k < EGG_MAX - 1; k++) sim.ordnance.spawn({ kind: 'egg', pos: new Vector3(0, 100 + 5 * k, -100), vel: new Vector3(), life: 10, owner: 'enemy', source: boss.id });
    boss.phase = 2;
    boss.ai.clutch = DT / 2;
    steps(sim, DT, still(sim));
    assert.equal(eggsOf(sim, boss).length, EGG_MAX);
    assert.equal(EGG_MAX, 6);
  }
  {
    const { sim, boss } = ovarchArena();
    sim.invincible = true;
    boss.ai.brood = boss.ai.next = boss.ai.burst = Infinity;
    // the ovarch takes one room itself
    for (let k = 0; k < MAX_ENEMIES - 2; k++) sim.spawnEnemy('dart', new Vector3(600 + 30 * k, 0, 0)).stun = 100;
    for (let k = 0; k < 3; k++) sim.ordnance.spawn({ kind: 'egg', pos: new Vector3(0, 60 + 10 * k, -100), vel: new Vector3(), life: 0.05, owner: 'enemy', source: boss.id });
    steps(sim, 0.2, still(sim));
    assert.equal(spores(sim, boss).length, 1, 'room for one');
  }
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  boss.ai.brood = boss.ai.next = boss.ai.burst = Infinity;
  boss.phase = 2;
  boss.ai.clutch = DT / 2;
  steps(sim, DT, still(sim));
  assert.equal(eggsOf(sim, boss).length, EGG_CLUTCH);
  sim.killAllEnemies();
  assert.equal(eggsOf(sim, boss).length, 0, 'gone with it');
  steps(sim, EGG_HATCH + 0.2, still(sim));
  assert.equal(spores(sim, boss).length, 0, 'and none hatch');
});

/** The ovarch's maw in the world. */
const mawOf = (boss) => new Vector3(...boss.plan.guns[0]).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);

test('it hangs its station off, turning its maw slowly onto the player; farther off, it closes', () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  quiet(boss);
  const params = ROLE_STATS.ovarch.flight;
  const p = sim.player.flight;
  p.position.copy(boss.flight.position).add(new Vector3(200, 0, 0));
  const toward = () => p.position.clone().sub(boss.flight.position).normalize();
  let fastest = 0, was = nose(boss);
  steps(sim, 12, () => {
    const now = nose(boss);
    fastest = Math.max(fastest, now.angleTo(was) / DT);
    was = now;
    return still(sim)();
  });
  assert.ok(fastest <= Math.hypot(params.yawRate, params.pitchRate) * 1.05, `turned at most ${fastest} rad/s`);
  assert.ok(nose(boss).angleTo(toward()) < 0.15, `its maw on them: ${nose(boss).angleTo(toward())}`);
  assert.ok(boss.flight.velocity.length() < 1, `holding: ${boss.flight.velocity.length()}`);
  p.position.copy(boss.flight.position).add(new Vector3(900, 0, 0));
  const start = boss.flight.position.clone();
  steps(sim, 20, still(sim));
  assert.ok(boss.flight.position.clone().sub(start).x > 50, 'it closed');
  assert.ok(boss.flight.velocity.length() <= params.maxSpeed + 1e-6);
  assert.deepEqual(BOSS_PHASES.ovarch.map((x) => x.range), Array(3).fill(260 + OVARCH_GROWN), 'the hull stands as far off as it did: its station grows by what its radius does');
});

// ---------- the boss stage ----------

test('the ovarch joins the boss pool from sector 6', () => {
  assert.ok(!bossPool(5).includes('ovarch'));
  for (const s of [6, 9]) assert.ok(bossPool(s).includes('ovarch'), `sector ${s}`);
});

/** A run of sector `n` planned with `boss`, its waves skipped, up to the boss's arrival (invincible). */
function stageSim(n, boss, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: n, boss } });
  sim.invincible = true;
  for (let w = 0; w < sim.waveTotal; w++) {
    steps(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1);
    sim.skipWave();
    steps(sim, DT);
  }
  steps(sim, BOSS_DELAY + 0.1);
  return sim;
}

test('its brood outlives it and never holds the gate', () => {
  const sim = stageSim(6, 'ovarch');
  const boss = landed(sim.boss);
  assert.equal(boss?.role, 'ovarch');
  steps(sim, BROOD_FIRST + 0.2);
  const fins = brood(sim, boss);
  assert.equal(fins.length, 6);
  sim.skipWave(); // the boss goes down
  const events = steps(sim, 0.5);
  assert.equal(ofType(events, 'gateOpen').length, 1, 'the gate opens with its shoal still flying');
  assert.ok(fins.every((f) => f.alive), 'its brood stays');
});

test('the ovarch fight ends: a pilot that shoots its glands (through their plates), then its body, coming round when close, brings a sector-6 ovarch down', () => {
  for (const seed of [1, 2, 3]) {
    const sim = stageSim(6, 'ovarch', seed);
    assert.equal(sim.boss?.role, 'ovarch');
    let opened = false;
    // It holds still, so the pilot comes round rather than sitting on it. Its lobs fly down the pilot's line of fire
    // and take its bolts, so the pilot is slower than it was before them (seed 3: about 444 s, from 331).
    for (let i = 0; i < 600 / DT && !opened; i++) {
      sim.step(DT, pilot(sim, { close: 80 }));
      opened = ofType(sim.drainEvents(), 'gateOpen').length > 0;
    }
    assert.ok(opened, `seed ${seed}: the ovarch still stands`);
    assert.equal(sim.enemies.filter((e) => e.alive && e.mount).length, 0, 'its parts go with it');
  }
});

// ---------- drawn ----------

test('it stands as big as the old carrier at least, and no bigger than a dreadnought', () => {
  const mid = ([lo, hi]) => (lo + hi) / 2;
  assert.ok(mid(ROLE_RADIUS.ovarch) >= 65.5, `${mid(ROLE_RADIUS.ovarch)} beside the 65.5 carrier it was drawn to stand with`); // (the carrier is a great ship since)
  assert.ok(mid(ROLE_RADIUS.ovarch) <= mid(ROLE_RADIUS.dreadnought));
  assert.ok(mid(ROLE_RADIUS.plate) > 1.4 * 7 && mid(ROLE_RADIUS.gland) > 1.4 * 3.8);
});

test('a bared gland stands clear of the hull: a shot straight down onto it reaches it before any of the ship', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const { boss, glands } = ovarchArena({ seed });
    for (const [k, g] of glands.entries()) {
      const m = boss.plan.mounts.filter((x) => x.kind === 'gland')[k];
      const at = m.pos.map((v, i) => v + m.normal[i] * SEAT.gland * g.radius); // where it sits, about the boss's middle
      const top = at.map((v, i) => v + m.normal[i] * g.radius * 0.8);
      for (const [x, y, z, w, h, l] of boss.plan.boxes) assert.ok(!(Math.abs(top[0] - x) < w && Math.abs(top[1] - y) < h && Math.abs(top[2] - z) < l), `seed ${seed}: the hull swallows gland ${k}`);
    }
  }
});

test('a bared gland is clear of the other plates: a standing neighbour does not wall it off', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { plates, glands } = ovarchArena({ seed });
    for (const g of glands) for (const p of plates) {
      if (p === g.mount.under) continue;
      assert.ok(above(g, g.radius * 0.5).distanceTo(p.flight.position) > p.radius, `seed ${seed}: a neighbour plate covers it`);
    }
  }
});

test('its eggs draw instanced, glowing, apart from the flak shells, and lay no trail', async () => {
  const { Group } = await import('three');
  const { createEffects } = await import('../src/render/effects.js');
  const { createOrdnanceView } = await import('../src/render/ordnance.js');
  const { createOrdnance } = await import('../src/sim/ordnance.js');
  const scene = new Group();
  const fx = createEffects(scene);
  const view = createOrdnanceView(scene, fx, 8);
  const ord = createOrdnance(8);
  for (let k = 0; k < 3; k++) ord.spawn({ kind: 'egg', pos: new Vector3(k * 5, 0, 0), vel: new Vector3(0, 0, -40), life: EGG_HATCH, owner: 'enemy' });
  const lights = fx.liveParticles;
  view.sync(ord, 0);
  ord.forEachActive((o) => o.pos.z -= 20);
  view.sync(ord, 0.5);
  const mesh = (name) => scene.children.find((o) => o.name === name);
  assert.equal(mesh('egg').count, 3);
  assert.equal(mesh('shell').count, 0);
  assert.equal(fx.liveParticles, lights, 'no tracer');
  view.dispose();
});

test('an egg hatching in the step its mother dies hatches nothing', () => {
  const { sim, boss } = ovarchArena();
  quiet(boss);
  for (const p of boss.parts) p.alive = false;
  boss.dmg.hull = 1;
  sim.ordnance.spawn({ kind: 'egg', pos: new Vector3(0, 80, -150), vel: new Vector3(), life: DT / 2, owner: 'enemy', source: boss.id }); // its slot steps first…
  sim.ordnance.spawn({ kind: 'flak', pos: boss.flight.position.clone(), vel: new Vector3(0, 0, -1), damage: 50, blast: 10, fuse: 0, life: DT / 2, owner: 'player' }); // …then this kills her
  steps(sim, DT);
  assert.equal(boss.alive, false);
  assert.equal(spores(sim, boss).length, 0);
});

test('a slug that breaks a plate lands on the plate alone: the gland it bares is not hit by the same shot', () => {
  const { sim, boss, plates, glands } = ovarchArena();
  quiet(boss);
  const [plate, gland] = [plates[2], glands[2]];
  plate.dmg.hull = 5;
  const g0 = gland.dmg.hull;
  shootAt(sim, above(gland, 40), gland.flight.position, 10, 5);
  assert.equal(plate.alive, false, 'the plate breaks');
  assert.equal(gland.hidden, false, 'and bares its gland');
  assert.equal(gland.dmg.hull, g0, 'which that shot does not reach');
});

test('with no room for a shoal its brood waits, sac unswollen, and its clutches keep their time; the shoal comes SAC_TELL after room does', () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  boss.ai.next = Infinity;
  boss.phase = 2;
  const darts = [];
  for (let k = 0; k < MAX_ENEMIES - 1; k++) { const d = sim.spawnEnemy('dart', new Vector3(600 + 30 * k, 0, 0)); d.stun = 1000; darts.push(d); }
  let swelling = 0;
  const events = steps(sim, 12, () => { if (boss.ai.brood < SAC_TELL) swelling++; return still(sim)(); });
  assert.equal(ofType(events, 'birth').length, 0);
  assert.equal(swelling, 0, 'no tell for a shoal it cannot birth');
  assert.equal(ofType(events, 'clutch').length, 2, 'its clutches at CLUTCH_FIRST and 8 s after');
  boss.ai.clutch = Infinity;
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o)); // its eggs would hatch into the room the darts leave
  for (const d of darts) d.alive = false;
  let ev = steps(sim, SAC_TELL - 0.1, still(sim));
  assert.equal(ofType(ev, 'birth').length, 0, 'its sac swells first');
  ev = steps(sim, 0.2, still(sim));
  assert.equal(ofType(ev, 'birth').length, 1);
});

test('an egg hatches 100–170, and what it grew by, from where it was lobbed, the whole span', () => {
  const ds = [];
  for (let seed = 1; seed <= 8; seed++) {
    const { sim, boss } = ovarchArena({ seed });
    sim.invincible = true;
    boss.ai.brood = boss.ai.next = boss.ai.burst = Infinity;
    boss.phase = 2;
    boss.ai.clutch = DT / 2;
    const from = new Vector3().copy(ofType(steps(sim, DT, still(sim)), 'clutch')[0].pos);
    steps(sim, EGG_HATCH - 2 * DT, still(sim));
    const eggs = eggsOf(sim, boss);
    assert.equal(eggs.length, EGG_CLUTCH);
    for (const o of eggs) ds.push(o.pos.distanceTo(from));
  }
  const far = 2 * OVARCH_GROWN; // its station and its vent both stand farther out than they did
  assert.ok(Math.min(...ds) >= 98 + far && Math.max(...ds) <= 171 + far, `hatching ${Math.min(...ds).toFixed(1)}–${Math.max(...ds).toFixed(1)} out`);
  assert.ok(Math.min(...ds) < 115 + far && Math.max(...ds) > 155 + far, 'over the whole span');
});

test('an egg drifts through ships and flares, fusing on nothing; the EMP clears it unhatched', () => {
  const sim = arena({ secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] });
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -300), 'ovarch'));
  quiet(boss);
  const p = sim.player.flight.position;
  const hull = sim.player.dmg.hull;
  const egg = sim.ordnance.spawn({ kind: 'egg', pos: p.clone().add(new Vector3(0, 0, -4)), vel: new Vector3(0, 0, 40), life: 10, owner: 'enemy', source: boss.id });
  steps(sim, 0.3, still(sim));
  assert.equal(egg.active, true, 'it passes through the player');
  assert.equal(sim.player.dmg.hull, hull);
  steps(sim, DT, () => controls(sim, { secondary: true }));
  assert.equal(egg.active, false, 'the EMP clears it');
  assert.equal(spores(sim, boss).length, 0);
});

// ---------- its shoals, sent at the player ----------

test('a shoal it births bursts from its sac already running at the player: every fin nips them in that first run, then the shoal circles', () => {
  const { sim, boss } = ovarchArena();
  quiet(boss);
  boss.ai.brood = DT / 2;
  steps(sim, DT, still(sim));
  const fins = brood(sim, boss), shoal = fins[0].ai.shoal;
  assert.equal(fins.length, SHOAL_SIZE);
  assert.equal(shoal.mode, 'run', 'running as it is born');
  const at = sim.player.flight.position, body = boss.flight.position;
  for (const f of fins) { // at them, turned just clear of its body
    const p = f.flight.position, to = at.clone().sub(p).normalize(), way = nose(f);
    const edge = Math.asin(Math.min(1, (boss.radius + f.radius) / body.distanceTo(p)));
    assert.ok(way.angleTo(to) <= edge + 1e-6, `aimed at them: ${way.angleTo(to)} off, past an edge ${edge}`);
    const along = body.clone().sub(p).dot(way);
    assert.ok(along <= 0 || body.clone().sub(p).addScaledVector(way, -along).length() >= boss.radius + f.radius - 1e-6, 'its line clears the body');
    assert.ok(f.flight.velocity.dot(way) > ROLE_STATS.needlefin.flight.maxSpeed, `leaving fast: ${f.flight.velocity.dot(way)}`);
  }
  const d = sim.player.dmg, hull = d.hull;
  steps(sim, SHOAL_RUN + 0.1, still(sim));
  assert.ok(fins.every((f) => f.ai.nipped === shoal.run), `${fins.filter((f) => f.ai.nipped === shoal.run).length} of ${fins.length} nipped`);
  assert.ok(Math.abs(hull - d.hull - SHOAL_SIZE * FIN_NIP * sim.difficulty.damage) < 1e-6, `nipped for ${hull - d.hull}`);
  assert.equal(shoal.mode, 'circle', 'then it circles as every shoal does');
});

test('a shoal born while the player is cloaked runs at where it last saw them, not where they are', () => {
  const { sim, boss } = ovarchArena();
  quiet(boss);
  steps(sim, DT, still(sim));
  const seen = sim.player.flight.position.clone();
  sim.player.flight.position.add(new Vector3(0, 200, 0));
  boss.ai.brood = DT / 2;
  steps(sim, DT, () => { sim.player.cloaked = true; return still(sim)(); });
  const fins = brood(sim, boss), at = sim.player.flight.position;
  assert.equal(fins.length, SHOAL_SIZE);
  for (const f of fins) {
    const toSeen = nose(f).angleTo(seen.clone().sub(f.flight.position)), toThem = nose(f).angleTo(at.clone().sub(f.flight.position));
    assert.ok(toSeen < toThem, `aimed ${toSeen} off where they were seen, ${toThem} off them`);
  }
});

test('a clutch laid while the player is cloaked is thrown at where it last saw them, not where they are', () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  quiet(boss);
  boss.phase = 2;
  steps(sim, DT, still(sim));
  const seen = sim.player.flight.position.clone();
  sim.player.flight.position.add(new Vector3(0, 200, 0));
  boss.ai.clutch = DT / 2;
  steps(sim, DT, () => { sim.player.cloaked = true; return still(sim)(); });
  const eggs = eggsOf(sim, boss), at = sim.player.flight.position;
  assert.equal(eggs.length, EGG_CLUTCH);
  for (const o of eggs) {
    const toSeen = o.vel.angleTo(seen.clone().sub(o.pos)), toThem = o.vel.angleTo(at.clone().sub(o.pos));
    assert.ok(toSeen < toThem, `thrown ${toSeen.toFixed(3)} off where they were seen, ${toThem.toFixed(3)} off them`);
  }
});

test('a shoal of a wave is born circling, as before', () => {
  const sim = arena();
  const fins = sim.spawnGroup('needlefin', new Vector3(0, 0, -300), Infinity);
  assert.equal(fins[0].ai.shoal.mode, 'circle');
});

// ---------- its globs drawn ----------

test("its glob draws among the leviathan's globs, each about 7 across", async () => {
  const { Group, Matrix4, Vector3: V } = await import('three');
  const { createEffects } = await import('../src/render/effects.js');
  const { createOrdnanceView } = await import('../src/render/ordnance.js');
  const { createOrdnance } = await import('../src/sim/ordnance.js');
  const scene = new Group();
  const view = createOrdnanceView(scene, createEffects(scene), 8);
  const ord = createOrdnance(8);
  const globs = scene.children.find((o) => o.name === 'glob');
  const drawn = (spec) => { // its size drawn, alone in the pool's one slot it takes (so it wobbles the same)
    const o = ord.spawn({ kind: 'glob', pos: new Vector3(), vel: new Vector3(0, 0, -80), life: 3, owner: 'enemy', ...spec });
    view.sync(ord, 0.3);
    assert.equal(globs.count, 1, "in the globs' pool");
    const m = new Matrix4();
    globs.getMatrixAt(0, m);
    ord.kill(o);
    globs.geometry.computeBoundingSphere();
    return globs.geometry.boundingSphere.radius * new V().setFromMatrixScale(m).x;
  };
  const across = 2 * drawn({ fuse: GLOB.fuse, blast: GLOB.blast });
  assert.ok(across > 5.5 && across < 8.7, `${across.toFixed(1)} across`); // it wobbles
  view.dispose();
});

test("a glob's burst splashes acid, with no flak burst's smoke", async () => {
  const { Group } = await import('three');
  const { createEffects } = await import('../src/render/effects.js');
  const { createOrdnanceView } = await import('../src/render/ordnance.js');
  const scene = new Group();
  const fx = createEffects(scene);
  const view = createOrdnanceView(scene, fx, 8);
  const lights = fx.liveParticles, smoke = fx.liveSmoke;
  view.acidBurst(new Vector3(), GLOB.blast);
  assert.ok(fx.liveParticles > lights + 20, `a splash: ${fx.liveParticles - lights}`);
  assert.equal(fx.liveSmoke, smoke, 'no smoke');
  view.dispose();
});
