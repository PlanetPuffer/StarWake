import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { OVARCH_GROWN, OVARCH_SIZE, ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import {
  ARRIVE_TIME, CLOUD_DPS, FIN_NIP, BOSS_DELAY, BREATHER, EGG_CLUTCH, EGG_HATCH, EGG_MAX, EGG_SPORES, MAX_ENEMIES, POINTS, createSim,
} from '../src/sim/world.js';
import { BOSS_ARMOR, BOSS_PHASES, GUARD_TEARS, SEAT, hullGap } from '../src/sim/boss.js';
import { SEAL_TIME } from '../src/sim/staying.js';
import { ACID_FIRST, ACID_LOB, ACID_STREAM, ACID_TELL, BROOD_FIRST, CLUTCH_FIRST, ROLE_STATS, SAC_TELL, SHOAL_RUN, SHOAL_SIZE, targetable } from '../src/sim/ai.js';
import { CLING, CLOUD_LIFE, LOB_PUFF } from '../src/sim/cloud.js';
import { bossPool } from '../src/sim/run.js';
import { bossBar } from '../src/ui/hud.js';
import { DT, arena, controls, landed } from './simkit.js';
import { pilot } from './bosskit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const nose = (ship) => new Vector3(0, 0, -1).applyQuaternion(ship.flight.quaternion);

// ---------- the plan ----------

test('an ovarch plan: a swollen body with a maw before and a sac behind, four plates on its back and flanks, a gland under each', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'ovarch');
    designs.add(p.design);
    assert.ok(p.radius >= 28 * OVARCH_SIZE && p.radius <= 32 * OVARCH_SIZE, `radius ${p.radius}`);
    assert.equal(p.guns.length, 1, 'one gun point: its maw');
    assert.ok(p.guns[0][2] < -p.radius * 0.5, 'the maw is at its front');
    assert.ok(p.sac[2] > 0, 'the sac is behind');
    assert.ok(p.parts.some((x) => x.swells), 'the sac swells');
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
  assert.deepEqual([...designs].sort(), ['slung', 'trailing']);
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
const quiet = (boss) => { boss.ai.brood = boss.ai.clutch = boss.ai.spray = boss.ai.lob = boss.ai.burst = Infinity; return boss; };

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
  assert.deepEqual([ROLE_STATS.ovarch.class, ROLE_STATS.ovarch.hull, ROLE_STATS.ovarch.shield, POINTS.ovarch], ['creature', 1500, 0, 3500]);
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
  const deep = gland.flight.position.clone().addScaledVector(gland.mount.up, -0.9 * gland.radius); // under the gland, past its plate's centre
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
  boss.ai.clutch = boss.ai.spray = boss.ai.burst = Infinity;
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
    boss.ai.clutch = boss.ai.spray = boss.ai.burst = Infinity;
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
  boss.ai.brood = boss.ai.spray = boss.ai.burst = Infinity;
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
  boss.ai.brood = boss.ai.spray = boss.ai.burst = Infinity;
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
    boss.ai.brood = boss.ai.spray = boss.ai.burst = Infinity;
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
    boss.ai.brood = boss.ai.spray = boss.ai.burst = Infinity;
    // the ovarch takes one room itself
    for (let k = 0; k < MAX_ENEMIES - 2; k++) sim.spawnEnemy('dart', new Vector3(600 + 30 * k, 0, 0)).stun = 100;
    for (let k = 0; k < 3; k++) sim.ordnance.spawn({ kind: 'egg', pos: new Vector3(0, 60 + 10 * k, -100), vel: new Vector3(), life: 0.05, owner: 'enemy', source: boss.id });
    steps(sim, 0.2, still(sim));
    assert.equal(spores(sim, boss).length, 1, 'room for one');
  }
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  boss.ai.brood = boss.ai.spray = boss.ai.burst = Infinity;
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

test('one dial sizes it: it stands with the carrier and the dreadnought, its plates and glands grow with it', () => {
  const mid = ([lo, hi]) => (lo + hi) / 2;
  assert.ok(mid(ROLE_RADIUS.ovarch) >= 0.8 * 65.5, `${mid(ROLE_RADIUS.ovarch)} beside the 65.5 carrier it was sized to`); // (the carrier is a warship since)
  assert.ok(mid(ROLE_RADIUS.ovarch) <= mid(ROLE_RADIUS.dreadnought), 'and is no bigger than a dreadnought');
  assert.ok(Math.abs(mid(ROLE_RADIUS.ovarch) - 30 * OVARCH_SIZE) < 1e-9);
  assert.ok(Math.abs(OVARCH_GROWN - 30 * (OVARCH_SIZE - 1)) < 1e-9);
  assert.ok(mid(ROLE_RADIUS.plate) > 1.4 * 7 && mid(ROLE_RADIUS.gland) > 1.4 * 3.8);
});

test('a bared gland stands out of its body and carapace: its light is there to be seen and hit', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { boss, glands } = ovarchArena({ seed });
    const hull = boss.plan.parts.find((p) => p.kind === 'hull').size, carapace = Math.max(...boss.plan.parts.filter((p) => p.kind === 'carapace').map((p) => p.size[0])) / hull[0];
    for (const [k, g] of glands.entries()) {
      const m = boss.plan.mounts.filter((x) => x.kind === 'gland')[k];
      const out = m.pos.map((v, i) => v + m.normal[i] * SEAT.gland * g.radius); // where it sits, about the boss's middle
      const skin = Math.hypot(...out.map((v, i) => v / ((hull[i] / 2) * carapace)));
      assert.ok(skin > 1.08, `seed ${seed}: it sits ${skin.toFixed(2)} of the way out of its carapace`);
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

test('its plan has the looks its attacks will light: a hinged maw, veins fed by each gland on the body and the sac, tendrils, a see-through sac', () => {
  for (let seed = 0; seed < 8; seed++) {
    const p = planShip(createRng(seed), 'ovarch');
    assert.ok(p.hinge && p.parts.some((x) => x.hinged), 'a lower jaw on a hinge');
    assert.ok(p.hinge[2] < -p.radius * 0.35, 'at its head');
    for (let k = 0; k < 4; k++) {
      assert.ok(p.parts.some((x) => x.feed === k && x.swells), `arc ${k} of the sac`);
      assert.ok(p.parts.some((x) => x.feed === k && !x.swells), `gland ${k}'s duct`);
    }
    assert.ok(p.tendrils.length >= 2 && p.tendrils.every((_, k) => p.parts.some((x) => x.tendril === k)), 'tendrils that move');
    assert.ok(p.parts.some((x) => x.material === 'membrane' && x.swells), 'a skin over its sac');
  }
});

/** An ovarch drawn, as a run draws it. */
// Enough of a 2D canvas for the engine glow texture (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

async function drawn(seed = 2) {
  const { buildShipMesh } = await import('../src/render/ships.js');
  const { pickPalette } = await import('../src/gen/palettes.js');
  const plan = planShip(createRng(seed), 'ovarch');
  return { plan, mesh: buildShipMesh(plan, pickPalette(createRng(seed), 'creature', 'ovarch')) };
}
/** Every mesh of `mesh` wearing material `name`, and that colour's brightness. */
const wearing = (mesh, name) => {
  const out = [];
  mesh.traverse((o) => { if (o.material?.name === name) out.push(o); });
  return out;
};
const light = (m) => m.material.color.r + m.material.color.g + m.material.color.b;

test('drawn, each gland feeds its own veins (dark once it is dead), its sac skin is see-through and brightens as it swells, its jaw and tendrils move', async () => {
  const { plan, mesh } = await drawn();
  for (let k = 0; k < 4; k++) assert.equal(wearing(mesh, `feed${k}`).length, 2, 'its duct and its arc of the sac, one light');
  mesh.userData.setFeed(0, 1);
  mesh.userData.setFeed(1, 0);
  assert.ok(light(wearing(mesh, 'feed0')[0]) > 5 * light(wearing(mesh, 'feed1')[0]), 'lit and dark');
  const [skin] = wearing(mesh, 'membrane');
  assert.ok(skin.material.transparent && !skin.material.depthWrite && skin.material.opacity < 0.7, 'see-through');
  mesh.userData.setSwell(0);
  const rest = skin.material.emissiveIntensity, core = light(wearing(mesh, 'sac')[0]);
  mesh.userData.setSwell(1);
  assert.ok(skin.material.emissiveIntensity > 2 * rest && light(wearing(mesh, 'sac')[0]) > 3 * core, 'it brightens');
  const lid = mesh.getObjectByName('lid');
  assert.deepEqual(lid.position.toArray(), plan.hinge);
  const tendril = mesh.getObjectByName('tendril0');
  assert.deepEqual(tendril.position.toArray(), plan.tendrils[0]);
  mesh.userData.setSway(1);
  const was = tendril.rotation.x;
  mesh.userData.setSway(2);
  assert.notEqual(tendril.rotation.x, was);
  let meshes = 0;
  mesh.traverse((o) => { if (o.isMesh) meshes++; });
  assert.ok(meshes <= 28, `${meshes} draws for its body`);
  mesh.userData.dispose();
});

test('its maw opens over the lob and the stream, and its look lights each gland it still has', async () => {
  const { mawGape } = await import('../src/render/ships.js');
  const ai = (over) => ({ ai: { lob: 9, stream: 0, spray: 9, ...over }, phase: 3, role: 'ovarch' });
  assert.equal(mawGape(ai({})), 0);
  assert.ok(mawGape(ai({ lob: ACID_LOB.tell / 2 })) > 0.4);
  assert.equal(mawGape(ai({ stream: 1 })), 1);
  assert.ok(mawGape(ai({ spray: ACID_TELL / 4 })) > 0.7);
  assert.equal(mawGape({ ...ai({ spray: ACID_TELL / 4 }), phase: 1 }), 0, 'no stream in phase 1');
});

test('drawn, its sac and veins swell together on a glow of their own: SAC_TELL before a birth', async () => {
  const { buildShipMesh, sacSwell } = await import('../src/render/ships.js');
  const { pickPalette } = await import('../src/gen/palettes.js');
  const plan = planShip(createRng(2), 'ovarch');
  const mesh = buildShipMesh(plan, pickPalette(createRng(2), 'creature', 'ovarch'));
  const sac = mesh.getObjectByName('sac');
  assert.ok(sac.children.some((m) => m.material.name === 'membrane') && sac.children.some((m) => m.material.name === 'feed0'), 'its skin and veins swell with it');
  assert.deepEqual(sac.position.toArray(), plan.sac, 'it swells about its own centre');
  const sacGlow = sac.children.find((m) => m.material.name === 'sac').material;
  const glow = mesh.children.find((m) => m.material?.name === 'glow').material;
  mesh.userData.setGlow(0, 0);
  mesh.userData.setSwell(1);
  assert.ok(sac.scale.x > 1.1, 'swollen');
  assert.ok(sacGlow.color.r + sacGlow.color.g + sacGlow.color.b > 0, 'its sac glows…');
  assert.equal(glow.color.r + glow.color.g + glow.color.b, 0, '…and its maw does not');
  mesh.userData.setSwell(0);
  assert.equal(sac.scale.x, 1);
  assert.equal(sacSwell({ ai: { brood: SAC_TELL + 1 } }), 0);
  assert.ok(Math.abs(sacSwell({ ai: { brood: SAC_TELL / 2 } }) - 0.5) < 1e-9);
  assert.equal(sacSwell({ ai: { brood: 0 } }), 1);
  assert.equal(sacSwell({ ai: { brood: Infinity } }), 0);
  mesh.userData.dispose();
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

test('its stream draws as acid droplets along its line, a few each step', async () => {
  const { Group } = await import('three');
  const { createEffects } = await import('../src/render/effects.js');
  const fx = createEffects(new Group());
  fx.acidStream(new Vector3(), new Vector3(0, 0, -1), ACID_STREAM.reach);
  assert.ok(fx.liveParticles > 0 && fx.liveParticles <= 12, `droplets: ${fx.liveParticles}`);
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
  boss.ai.spray = Infinity;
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
    boss.ai.brood = boss.ai.spray = boss.ai.burst = Infinity;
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

test('its hit boxes fill its drawn body: little of its skin stands more than 1 outside them', () => {
  let worst = 0, over = 0, n = 0;
  for (let seed = 0; seed < 6; seed++) {
    const sim = arena({}, {}, seed);
    const boss = landed(sim.spawnBoss(new Vector3(0, 0, -600), 'ovarch'));
    const bulks = [boss.plan.parts.find((p) => p.kind === 'hull'), boss.plan.parts.find((p) => p.kind === 'sac')]; // its thorax and its sac
    for (const bulk of bulks) for (let i = 0; i < 30; i++) for (let j = 0; j < 60; j++) {
      const th = Math.acos(1 - (2 * (i + 0.5)) / 30), ph = (j / 60) * Math.PI * 2, [hx, hy, hz] = bulk.size.map((v) => v / 2);
      const skin = new Vector3(hx * Math.sin(th) * Math.cos(ph), hy * Math.sin(th) * Math.sin(ph), hz * Math.cos(th)).add(new Vector3(...bulk.pos));
      const gap = hullGap(boss, skin.applyQuaternion(boss.flight.quaternion).add(boss.flight.position));
      worst = Math.max(worst, gap);
      if (gap > 1) over++;
      n++;
    }
  }
  assert.ok(over / n < 0.1, `${Math.round((100 * over) / n)}% of its skin more than 1 outside`);
  assert.ok(worst < 2.5, `as much as ${worst.toFixed(2)} outside`);
});

test('in phase 3 its first spray comes ACID_FIRST in, its maw lit for ACID_TELL first', () => {
  const { sim, boss } = ovarchArena();
  sim.invincible = true;
  boss.ai.brood = boss.ai.clutch = Infinity;
  for (const p of boss.parts) if (p.role === 'plate') p.alive = false;
  boss.dmg.hull = boss.dmg.hullMax * 0.31;
  shootAt(sim, nose(boss).multiplyScalar(-1).multiplyScalar(120).add(boss.flight.position), boss.flight.position, boss.dmg.hullMax * 0.05);
  assert.equal(boss.phase, 3);
  const start = sim.time;
  let lit = null;
  const events = timeline(sim, ACID_FIRST + 0.2, () => { if (lit === null && boss.ai.spray < ACID_TELL) lit = sim.time; return still(sim)(); });
  const acid = ofType(events, 'acid');
  assert.equal(acid.length, 1);
  assert.ok(Math.abs(acid[0].t - start - ACID_FIRST) < 0.25, `the first ${acid[0].t - start} s in`);
  assert.ok(Math.abs(acid[0].t - lit - ACID_TELL) < 0.05, `lit ${acid[0].t - lit} s first`);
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

// ---------- the lob ----------

/** Its lobs in flight: the leviathan's globs with a blast. */
const lobsOf = (sim, boss) => {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'glob' && o.blast > 0 && o.source === boss.id) out.push(o); });
  return out;
};
/** Circle round the ovarch at its station (about `axis`), at cruise, steering back onto the ring. */
const circling = (sim, boss, ring = 260, axis = new Vector3(0, 1, 0)) => () => {
  const out = sim.player.flight.position.clone().sub(boss.flight.position);
  const d = out.length();
  out.divideScalar(d);
  return controls(sim, { aimDir: new Vector3().crossVectors(axis, out).normalize().addScaledVector(out, (ring - d) / 100).normalize(), throttle: 1 });
};
/** A lone lob, the rest of its acts quiet: the boss in `phase`, its lob due in `due`. */
function lobArena(phase = 1, due = DT / 2) {
  const { sim, boss } = ovarchArena();
  quiet(boss);
  boss.phase = phase;
  if (phase === 3) for (const p of boss.parts) if (p.role === 'plate') p.alive = false;
  boss.ai.lob = due;
  return { sim, boss };
}

test('it lobs acid every 4, 3.5 and 3.5 s by phase at a player within its reach, its maw lit for ACID_LOB.tell first', () => {
  assert.deepEqual(BOSS_PHASES.ovarch.map((p) => p.lob), [4, 3.5, 3.5]);
  assert.equal(ACID_LOB.reach, 650);
  for (const phase of [1, 2, 3]) {
    const { sim, boss } = lobArena(phase, 1);
    sim.invincible = true;
    const every = BOSS_PHASES.ovarch[phase - 1].lob;
    let lit = 0;
    const at = ofType(timeline(sim, 1 + 2 * every + 0.2, () => { if (boss.ai.lob < ACID_LOB.tell) lit++; return still(sim)(); }), 'spit').map((e) => e.t);
    assert.equal(at.length, 3, `phase ${phase}: ${at}`);
    for (let k = 1; k < at.length; k++) assert.ok(Math.abs(at[k] - at[k - 1] - every) < 0.05, `phase ${phase}: ${at}`);
    assert.ok(Math.abs(lit * DT - 3 * ACID_LOB.tell) < 0.1, `phase ${phase}: lit ${lit * DT} s`);
  }
});

test("a lob flies at its speed for the player's lead along their turn, and bursts on them: a splash of 10 × the damage scale and a cloud of 7 puffs", () => {
  assert.equal(ACID_LOB.speed, 180);
  assert.equal(ACID_LOB.splash, 10);
  const { sim, boss } = lobArena(1, 10); // once they have settled into their circle
  const fly = circling(sim, boss);
  steps(sim, 10 - DT, fly);
  const d = sim.player.dmg;
  let lob = null, burst = null, lost = 0;
  for (let i = 0; i < 4 / DT && !burst; i++) {
    const before = d.hull;
    sim.step(DT, fly());
    const events = sim.drainEvents();
    lob ??= lobsOf(sim, boss)[0] ?? null;
    if (lob?.active) assert.ok(Math.abs(lob.vel.length() - ACID_LOB.speed) < 1e-6, `at ${lob.vel.length()}`);
    burst = events.find((e) => e.type === 'burst' && e.kind === 'acid') ?? null;
    if (burst) lost = before - d.hull;
  }
  assert.ok(burst, 'it burst');
  assert.ok(burst.pos.distanceTo(sim.player.flight.position) < ACID_LOB.fuse + sim.player.radius + 2, `on them: ${burst.pos.distanceTo(sim.player.flight.position)}`);
  const full = ACID_LOB.splash * sim.difficulty.damage;
  assert.ok(lost >= full * 0.5 && lost <= full + 1, `splashed ${lost} (full ${full})`);
  const puffs = [];
  sim.cloud.forEachActive((p) => { puffs.push(p.pos.clone().sub(burst.pos)); assert.equal(p.radius, LOB_PUFF, 'a lob puff'); });
  assert.equal(puffs.length, 7);
  const out = puffs.filter((v) => v.length() > 1e-6);
  assert.equal(out.length, 6, 'one on the point');
  for (const v of out) {
    assert.ok(Math.abs(v.length() - LOB_PUFF) < 1e-6, `${v.length()} out`);
    assert.ok(out.every((w) => w === v || Math.abs(v.dot(w)) < 1e-6 || Math.abs(v.dot(w) + LOB_PUFF ** 2) < 1e-6), 'along the six ways of a frame');
  }
});

test("a lob that meets nothing bursts where it was led, at its life's end, its cloud there", () => {
  const { sim, boss } = lobArena(1, DT / 2);
  const p = sim.player.flight;
  const at = p.position.clone();
  steps(sim, 2 * DT, still(sim));
  const [lob] = lobsOf(sim, boss);
  assert.ok(lob, 'lobbed');
  const life = lob.life;
  p.position.add(new Vector3(120, 0, 0)); // they move off after it leaves
  const hull = sim.player.dmg.hull;
  const events = timeline(sim, life + 0.1, still(sim));
  const burst = events.find((e) => e.type === 'burst' && e.kind === 'acid');
  assert.ok(burst, 'it burst');
  assert.ok(burst.pos.distanceTo(at) < 2, `where they were: ${burst.pos.distanceTo(at)} off`);
  assert.equal(sim.player.dmg.hull, hull, 'clear of it');
  assert.equal(sim.cloud.activeCount, 7);
});

test("a lob shot down, or caught in the player's blast, bursts there, its cloud with it", () => {
  for (const how of ['shot', 'blast']) {
    const { sim, boss } = lobArena(1, DT / 2);
    sim.invincible = true;
    steps(sim, 2 * DT, still(sim));
    const [lob] = lobsOf(sim, boss);
    const at = lob.pos.clone();
    let events;
    if (how === 'shot') {
      const ahead = at.clone().addScaledVector(lob.vel, 1.5 * DT); // where it will be as the bolt arrives
      events = shootAt(sim, ahead.clone().add(new Vector3(0, 20, 0)), ahead, 1);
    } else {
      sim.ordnance.spawn({ kind: 'flak', pos: at.clone().addScaledVector(lob.vel, DT), vel: new Vector3(), life: DT / 2, blast: 20, damage: 5, owner: 'player' });
      events = steps(sim, 2 * DT, still(sim));
    }
    const burst = events.find((e) => e.type === 'burst' && e.kind === 'acid');
    assert.ok(burst, `${how}: it burst`);
    assert.equal(lob.active, false, how);
    assert.ok(burst.pos.distanceTo(at) < ACID_LOB.speed * 0.3, `${how}: near where it was`);
    assert.equal(sim.cloud.activeCount, 7, `${how}: its cloud`);
  }
});

test('a lob that meets a rock on its way bursts there, its cloud with it', () => {
  const place = (sim, boss) => {
    quiet(boss);
    sim.invincible = true;
    sim.player.flight.position.copy(nose(boss).multiplyScalar(300).add(mawOf(boss)));
    boss.ai.lob = DT / 2;
  };
  const open = createSim({ seed: 5, environment: 'belt', bare: { rocks: [] } });
  const b0 = landed(open.spawnBoss(new Vector3(0, 0, -260), 'ovarch'));
  place(open, b0);
  const maw = mawOf(b0), toward = open.player.flight.position.clone().sub(maw).normalize();
  const rock = { pos: maw.clone().addScaledVector(toward, 100), radius: 25 };
  const sim = createSim({ seed: 5, environment: 'belt', bare: { rocks: [{ pos: rock.pos.toArray(), radius: rock.radius }] } });
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -260), 'ovarch'));
  place(sim, boss);
  const events = steps(sim, 1.5, still(sim));
  assert.equal(ofType(events, 'spit').length, 1, 'it lobbed');
  const burst = events.find((e) => e.type === 'burst' && e.kind === 'acid');
  assert.ok(burst, 'it burst');
  assert.ok(Math.abs(burst.pos.distanceTo(rock.pos) - rock.radius) < ACID_LOB.speed * DT + 1, `on the rock: ${burst.pos.distanceTo(rock.pos)} from its middle`);
  assert.equal(sim.cloud.activeCount, 7, 'its cloud');
  assert.equal(lobsOf(sim, boss).length, 0);
});

test('a player past its reach, cloaked, or dead, gets no lob: its clock holds a tell off', () => {
  const { sim, boss } = lobArena(1, 0.3);
  sim.invincible = true;
  sim.player.flight.position.copy(boss.flight.position).add(new Vector3(0, 0, 900));
  let events = steps(sim, 3, still(sim));
  assert.equal(ofType(events, 'spit').length, 0, 'out of reach');
  assert.ok(Math.abs(boss.ai.lob - ACID_LOB.tell) < 1e-9, `held at ${boss.ai.lob}`);
  sim.player.flight.position.copy(boss.flight.position).add(new Vector3(0, 0, 260));
  events = steps(sim, 3, () => { sim.player.cloaked = true; return still(sim)(); });
  assert.equal(ofType(events, 'spit').length, 0, 'cloaked');
  assert.ok(Math.abs(boss.ai.lob - ACID_LOB.tell) < 1e-9, `held at ${boss.ai.lob}`);
  sim.player.alive = false;
  events = steps(sim, 3, still(sim));
  assert.equal(ofType(events, 'spit').length, 0, 'dead');
  assert.ok(boss.ai.lob >= ACID_LOB.tell);
});

test('a player who turned while cloaked is read as flying straight once seen again, as they are: its lead takes no phantom turn', () => {
  const { sim, boss } = ovarchArena();
  quiet(boss);
  sim.invincible = true;
  const p = sim.player.flight;
  const straight = (cloaked) => () => {
    sim.player.cloaked = cloaked;
    const way = new Vector3(0, 0, -1).applyQuaternion(p.quaternion);
    p.velocity.copy(way).multiplyScalar(60);
    return controls(sim, { aimDir: way, throttle: 1 });
  };
  steps(sim, 1, straight(false));
  assert.ok(boss.ai.turn.length() < 1, `straight, seen: ${boss.ai.turn.length()}`);
  steps(sim, 0.2, straight(true));
  p.quaternion.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (160 * Math.PI) / 180)); // it turns round, unseen
  steps(sim, 0.3, straight(true));
  steps(sim, DT, straight(false));
  assert.ok(boss.ai.turn.length() < 1, `straight again, seen: ${boss.ai.turn.length()}`);
});

test('a flare neither seeks a lob nor stops one: the lob flies through it', () => {
  const { sim, boss } = lobArena(1, DT / 2);
  sim.invincible = true;
  steps(sim, 2 * DT, still(sim));
  const [lob] = lobsOf(sim, boss);
  const flare = sim.flares.spawn({ pos: lob.pos.clone().addScaledVector(lob.vel, 0.2), vel: new Vector3(), life: 5, owner: 'player', from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 4 });
  steps(sim, 0.4, still(sim));
  assert.equal(flare.alive, true, 'the flare burns on');
  assert.notEqual(flare.target, lob, 'never its target');
  assert.ok(lob.active, 'the lob flies on');
});

test('no lob while its maw is lit for the spray; a lob due with a birth goes the step after', () => {
  const { sim, boss } = lobArena(3, 0.1);
  sim.invincible = true;
  boss.ai.spray = ACID_TELL - DT;
  steps(sim, ACID_TELL / 2, still(sim));
  assert.ok(boss.ai.lob >= ACID_LOB.tell, `held through the tell: ${boss.ai.lob}`);
  const two = lobArena(1, DT / 2);
  two.boss.ai.brood = DT / 2;
  two.sim.invincible = true;
  const first = steps(two.sim, DT, still(two.sim));
  assert.equal(ofType(first, 'birth').length, 1);
  assert.equal(ofType(first, 'spit').length, 0, 'one act a step');
  assert.equal(ofType(steps(two.sim, DT, still(two.sim)), 'spit').length, 1, 'then the lob');
});

test("its cloud's puffs are as they were (9 across their radius) though the leviathan's wake grew", () => {
  assert.equal(LOB_PUFF, 9);
  assert.equal(CLOUD_LIFE, 5);
  assert.equal(CLOUD_DPS, 12);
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

// ---------- the stream ----------

const DEG = Math.PI / 180;
/** A phase-3 ovarch whose stream starts in `due`, its other acts quiet, and a player `d` before its maw. */
function streamArena({ due = DT / 2, d = 200, rocks } = {}) {
  const sim = rocks ? createSim({ seed: 5, environment: 'belt', bare: { rocks } }) : arena({}, {}, 5);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -260), 'ovarch'));
  sim.invincible = false;
  const dmg = sim.player.dmg;
  dmg.hull = dmg.hullMax = 10000;
  dmg.shield = dmg.shieldMax = 0;
  quiet(boss);
  boss.phase = 3;
  for (const p of boss.parts) if (p.role === 'plate') p.alive = false;
  sim.player.flight.position.copy(nose(boss).multiplyScalar(d).add(mawOf(boss)));
  boss.ai.spray = due;
  return { sim, boss };
}
/** Cruise across the ovarch's view (along `way`) at `speed`, nose along it. */
const cruising = (sim, way = new Vector3(1, 0, 0), speed = 60) => () => {
  const p = sim.player.flight;
  p.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), way);
  p.velocity.copy(way).multiplyScalar(speed);
  return controls(sim, { aimDir: way.clone(), throttle: 1 });
};

test('in phase 3, ACID_TELL after its maw lights, it streams acid for 2.5 s out to 450, sweeping 30°/s from 20° behind the player through them', () => {
  assert.equal(ACID_STREAM.time, 2.5);
  assert.equal(ACID_STREAM.reach, 450);
  assert.ok(Math.abs(ACID_STREAM.behind - 20 * DEG) < 1e-9 && Math.abs(ACID_STREAM.sweep - 30 * DEG) < 1e-9);
  const { sim, boss } = streamArena();
  const fly = cruising(sim);
  fly();
  const events = timeline(sim, ACID_STREAM.time + 0.5, fly);
  assert.equal(ofType(events, 'acid').length, 1, 'it starts once');
  const stream = ofType(events, 'acidStream');
  assert.ok(Math.abs(stream.length * DT - ACID_STREAM.time) < DT * 1.5, `streams ${stream.length * DT} s`);
  assert.ok(stream.every((e) => Math.abs(e.reach - ACID_STREAM.reach) < 1e-6), 'out to its reach');
  const first = ofType(events, 'acid')[0], last = stream.at(-1);
  assert.ok(new Vector3().copy(stream[0].dir).angleTo(first.dir) < 1e-9, 'its first step is along the line it starts on');
  const swept = new Vector3().copy(first.dir).angleTo(last.dir);
  assert.ok(Math.abs(swept - ACID_STREAM.sweep * (ACID_STREAM.time - DT)) < 0.01, `swept ${swept / DEG}°`);
  // As it starts, its line lies 20° behind the player (where they were then: `at`) along their motion across its view.
  const to = sim.player.flight.position.clone(), at = first.at;
  const off = new Vector3().copy(first.dir).angleTo(at.clone().sub(first.pos).normalize());
  assert.ok(Math.abs(off - ACID_STREAM.behind) < 0.01, `${off / DEG}° off them`);
  assert.ok(new Vector3().copy(first.dir).sub(at.clone().sub(first.pos).normalize()).dot(new Vector3(1, 0, 0)) < 0, 'behind them');
  assert.ok(to.x > at.x, 'they were moving along +x');
  assert.equal(boss.ai.stream, 0, 'then it is over');
});

test('the stream hurts a drifter it crosses for as long as it is on them; one who turns square to its plane and boosts is clear', () => {
  {
    const { sim, boss } = streamArena();
    const hull = sim.player.dmg.hull, fly = cruising(sim);
    fly();
    steps(sim, ACID_STREAM.time + 0.2, fly);
    const clung = CLOUD_DPS * CLING.share * (CLING.time - sim.player.acid); // and its acid clings from then on
    assert.ok(sim.player.acid > 0 && clung > 0);
    const stream = boss.ai.dealt;
    assert.ok(stream > 10 && stream <= ACID_STREAM.most + 1e-9, `dealt ${stream}`);
    const hurt = hull - sim.player.dmg.hull; // and a step's cling for each step it was on them
    assert.ok(hurt >= (stream + clung) * sim.difficulty.damage - 1e-6 && hurt < (stream + clung + 2) * sim.difficulty.damage, `hurt ${hurt}`);
    assert.equal(sim.hurtYou.by, boss.id, 'it is who shot you last (a guardian mate\'s charge)');
  }
  {
    const { sim, boss } = streamArena();
    const hull = sim.player.dmg.hull;
    let fly = cruising(sim);
    fly();
    steps(sim, DT, fly); // it starts
    assert.ok(boss.ai.stream > 0);
    fly = cruising(sim, boss.ai.sweep.clone(), 160); // square to its plane, boosting
    steps(sim, ACID_STREAM.time, fly);
    assert.equal(sim.player.dmg.hull, hull, 'clear');
  }
});

test("at a player sitting still its plane is drawn from the ovarch's own fork, and it still crosses them", () => {
  /** Its sweep at a still player: a step in phase 2 (laying a clutch first, from the ovarch's fork, or not), then its stream. */
  const sweepOf = ({ clutch = false, dart = false } = {}) => {
    const { sim, boss } = streamArena({ due: Infinity });
    if (dart) sim.spawnEnemy('dart', new Vector3(900, 0, 0)).stun = 100; // its look a draw from the sim's own stream
    boss.phase = 2;
    boss.ai.clutch = clutch ? DT / 2 : Infinity;
    steps(sim, DT, still(sim));
    assert.equal(eggsOf(sim, boss).length, clutch ? EGG_CLUTCH : 0);
    boss.phase = 3;
    boss.ai.spray = DT / 2;
    const hull = sim.player.dmg.hull;
    steps(sim, ACID_STREAM.time + 0.2, still(sim));
    assert.ok(hull - sim.player.dmg.hull > 0, 'it crossed them');
    return boss.ai.sweep.clone();
  };
  const plain = sweepOf();
  assert.ok(sweepOf().distanceTo(plain) < 1e-12, 'not the same each time');
  assert.ok(sweepOf({ dart: true }).distanceTo(plain) < 1e-12, "a draw from the sim's own stream moved it");
  assert.ok(sweepOf({ clutch: true }).distanceTo(plain) > 1e-3, "a draw from the ovarch's fork did not move it: not its draw");
});

test('a rock on its line stops the stream: it reaches the rock, not the player past it', () => {
  const { sim, boss } = streamArena({ d: 300, rocks: [] });
  const maw = mawOf(boss), toward = sim.player.flight.position.clone().sub(maw).normalize();
  const { sim: rocky, boss: b2 } = streamArena({ d: 300, rocks: [{ pos: maw.clone().addScaledVector(toward, 120).toArray(), radius: 40 }] });
  for (const [s, label] of [[sim, 'open'], [rocky, 'rock']]) {
    const hull = s.player.dmg.hull;
    const events = steps(s, ACID_STREAM.time + 0.2, still(s));
    const shortest = Math.min(...ofType(events, 'acidStream').map((e) => e.reach));
    if (label === 'open') assert.ok(hull > s.player.dmg.hull, 'open: it crossed them');
    else {
      assert.ok(shortest < 120, `stopped at the rock: ${shortest}`);
      assert.equal(s.player.dmg.hull, hull, 'nothing past it');
    }
  }
  assert.ok(b2);
});

test('at a cloaked player it streams from 20° behind where it last saw them, not where they are', () => {
  const { sim } = streamArena({ due: 0.3 });
  steps(sim, 0.1, still(sim));
  const seen = sim.player.flight.position.clone();
  sim.player.flight.position.add(new Vector3(150, 0, 0));
  const events = timeline(sim, 0.4, () => { sim.player.cloaked = true; return still(sim)(); });
  const [start] = ofType(events, 'acid');
  assert.ok(start, 'it streamed');
  assert.ok(start.at.distanceTo(seen) < 1e-9, `at ${start.at.toArray()}, seen at ${seen.toArray()}`);
  const off = new Vector3().copy(start.dir).angleTo(seen.clone().sub(start.pos).normalize());
  assert.ok(Math.abs(off - ACID_STREAM.behind) < 0.01, `${off / DEG}° off where they were seen`);
});

test('it holds still through its stream, and no lob leaves its maw', () => {
  const { sim, boss } = streamArena({ due: ACID_TELL + DT });
  steps(sim, ACID_TELL + 2 * DT, still(sim)); // its tell, then its stream starts
  assert.ok(boss.ai.stream > 0);
  boss.ai.lob = 0.1;
  const was = nose(boss), at = boss.flight.position.clone();
  const events = steps(sim, ACID_STREAM.time - 0.1, still(sim));
  assert.ok(nose(boss).angleTo(was) < 1e-3, `turned ${nose(boss).angleTo(was)}`);
  assert.ok(boss.flight.position.distanceTo(at) < 1, 'held');
  assert.equal(ofType(events, 'spit').length, 0, 'no lob');
});

test('killed mid-stream, its stream ends, and its lobs in flight go with it unburst', () => {
  const { sim, boss } = streamArena();
  steps(sim, 0.5, still(sim));
  assert.ok(boss.ai.stream > 0);
  sim.ordnance.spawn({ kind: 'glob', pos: mawOf(boss), vel: new Vector3(0, 0, 180), life: 2, fuse: ACID_LOB.fuse, blast: ACID_LOB.blast, damage: 13, owner: 'enemy', source: boss.id });
  sim.killAllEnemies();
  const events = steps(sim, 1, still(sim));
  assert.equal(ofType(events, 'acidStream').length, 0, 'no more stream');
  assert.equal(ofType(events, 'burst').filter((e) => e.kind === 'acid').length, 0, 'no lob bursts');
  assert.equal(lobsOf(sim, boss).length, 0);
});

// ---------- its lobs and stream drawn ----------

test("its lob draws among the leviathan's globs, each about 7 across", async () => {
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
  const across = 2 * drawn({ fuse: ACID_LOB.fuse, blast: ACID_LOB.blast });
  assert.ok(across > 5.5 && across < 8.7, `${across.toFixed(1)} across`); // it wobbles
  view.dispose();
});

test("a lob's burst splashes acid, with no flak burst's smoke", async () => {
  const { Group } = await import('three');
  const { createEffects } = await import('../src/render/effects.js');
  const { createOrdnanceView } = await import('../src/render/ordnance.js');
  const scene = new Group();
  const fx = createEffects(scene);
  const view = createOrdnanceView(scene, fx, 8);
  const lights = fx.liveParticles, smoke = fx.liveSmoke;
  view.acidBurst(new Vector3(), ACID_LOB.blast);
  assert.ok(fx.liveParticles > lights + 20, `a splash: ${fx.liveParticles - lights}`);
  assert.equal(fx.liveSmoke, smoke, 'no smoke');
  view.dispose();
});

test('drawn, its maw is lit before a lob and through a stream, as before a stream', async () => {
  const { mawLit } = await import('../src/render/ships.js');
  const ship = (phase, ai) => ({ role: 'ovarch', phase, ai: { spray: Infinity, lob: Infinity, stream: 0, ...ai } });
  assert.equal(mawLit(ship(1, { lob: ACID_LOB.tell - 0.1 })), true, 'before a lob');
  assert.equal(mawLit(ship(1, { lob: ACID_LOB.tell + 0.1 })), false);
  assert.equal(mawLit(ship(3, { spray: ACID_TELL - 0.1 })), true, 'before a stream');
  assert.equal(mawLit(ship(3, { spray: 5, stream: 1 })), true, 'through it');
  assert.equal(mawLit(ship(2, { spray: 0.5 })), true, 'phase 2 streams too');
  assert.equal(mawLit(ship(1, { spray: 0.5 })), false, 'only in the phases that stream');
});

test('a gland is not drawn while its plate covers it, so none of it shows through the plate, and is drawn once it is bared', async () => {
  const THREE = await import('three');
  const { createActors } = await import('../src/render/actors.js');
  const { sim, plates, glands } = ovarchArena();
  const actors = createActors(sim, new THREE.Group()), shown = () => (actors.sync(DT, 1, sim.time), glands.map((g) => actors.meshOf(g).visible));
  assert.deepEqual(shown(), [false, false, false, false]);
  plates[1].alive = false;
  assert.deepEqual(shown(), [false, true, false, false]);
});

test('drawn, its egg clusters ride its sac as it swells', async () => {
  const { plan } = await drawn();
  const clutches = plan.parts.filter((p) => p.kind === 'clutch');
  assert.ok(clutches.length > 0 && clutches.every((p) => p.swells), 'left on the hull, a swollen sac covers them');
});
