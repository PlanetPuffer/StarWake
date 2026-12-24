import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { FLIGHT_DEFAULTS } from '../src/sim/flight.js';
import { createRng } from '../src/core/rng.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { ARRIVE_TIME, BOSS_DELAY, BREATHER, createSim } from '../src/sim/world.js';
import {
  BEAMS, BOSS_ARMOR, BOSS_PHASES, GUARD_TEARS, emitterOf, shipGap,
} from '../src/sim/boss.js';
import { ROLE_STATS, SALVO_FIRST, SALVO_REACH } from '../src/sim/ai.js';
import { bossBar, incomingMissiles } from '../src/ui/hud.js';
import { barrel, gunPoint } from '../src/sim/pivots.js';
import { DT, arena, controls, inPhase, landed } from './simkit.js';
import { STRUCTURE, checkBoxes, pilot } from './bosskit.js';

const { charge: BEAM_CHARGE, damage: BEAM_DAMAGE, range: BEAM_RANGE, sweep: BEAM_SWEEP, track: BEAM_TRACK, width: BEAM_WIDTH } = BEAMS.dreadnought;
const ofType = (events, type) => events.filter((e) => e.type === type);
const total = (d) => d.hull + d.shield;

// ---------- the plan and the sector ----------

/** The half width and height of tapered part `p` at ship z (its taper runs from its front, -Z, to full at its back). */
function halfOf(p, z) {
  const t = Math.min(1, Math.max(0, (z - p.pos[2]) / p.size[2] + 0.5)), [fx, fy] = p.taper ?? [1, 1];
  return [(p.size[0] / 2) * (fx + (1 - fx) * t), (p.size[1] / 2) * (fy + (1 - fy) * t)];
}

test('a dreadnought plan is a monitor or a trident, with four turrets, two vents and four batteries facing out, and an emitter at its prow', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'dreadnought');
    designs.add(p.design);
    const turrets = p.mounts.filter((m) => m.kind === 'turret'), vents = p.mounts.filter((m) => m.kind === 'vent');
    assert.equal(turrets.length, 4);
    assert.equal(turrets.filter((m) => m.normal[1] === 1).length, 2, 'two on top');
    assert.equal(vents.length, 2);
    assert.deepEqual(vents.map((m) => m.normal[0]).sort(), [-1, 1], 'a vent on each flank, facing out');
    const batteries = p.mounts.filter((m) => m.kind === 'broadside');
    assert.equal(batteries.length, 4);
    for (const side of [-1, 1]) {
      const flank = batteries.filter((m) => m.normal[0] === side && m.normal[1] === 0 && m.normal[2] === 0);
      assert.equal(flank.length, 2, `two on the ${side > 0 ? 'right' : 'left'} flank, facing out`);
      assert.ok(flank.every((m) => Math.sign(m.pos[0]) === side && m.cone === 0.5), 'on that flank, firing within 60° of it');
      const vent = vents.find((m) => m.normal[0] === side);
      assert.ok(flank.every((m) => m.pos[2] < vent.pos[2] - 1.5 * 4.6), 'forward of its vent, clear of it');
      assert.ok(Math.abs(flank[0].pos[2] - flank[1].pos[2]) > 2 * 3.6, 'clear of each other');
    }
    const [x, y, z] = p.emitter;
    assert.ok(Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9, 'on the centre line');
    assert.ok(z <= Math.min(...p.boxes.map((b) => b[2] - b[5])) + 1e-6, 'at the tip of the prow');
    assert.equal(p.guns.length, 3, 'three launch tubes');
    for (const [gx, gy, gz] of p.guns) { // each on its hatch, the hatch lying on the hull's (or a monitor's spine's) top
      assert.ok(Math.abs(gx) < 1e-9, 'along its spine');
      const hatch = p.parts.find((q) => q.kind === 'hatch' && Math.abs(q.pos[2] - gz) < 1e-9);
      const under = p.parts.find((q) => q.kind === (p.design === 'monitor' ? 'spine' : 'hull'));
      const [, hh] = halfOf(under, gz);
      assert.ok(Math.abs(hatch.pos[1] - hatch.size[1] / 2 - (under.pos[1] + hh)) < 0.15, `seed ${seed}: a hatch sits on the top, not over it`);
      assert.ok(gy > hatch.pos[1], 'its tube on the hatch');
    }
    checkBoxes(assert, p, `seed ${seed}`);
  }
  assert.deepEqual([...designs].sort(), ['monitor', 'trident']);
});

/** How many of a plan's parts of `kind` are drawn, mirrored ones twice. */
const drawnOf = (plan, kind) => plan.parts.filter((x) => x.kind === kind).reduce((n, x) => n + (x.mirror ? 2 : 1), 0);

test('a dreadnought is detailed: plated and seamed, two rows of windows, a bridge and a mast, and its own prow', () => {
  const designs = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'dreadnought'), at = `seed ${seed} (${p.design})`;
    designs.add(p.design);
    assert.ok(p.parts.length >= 83, `${at}: ${p.parts.length} parts (33 before its detail)`);
    assert.ok(p.parts.find((x) => x.kind === 'hull').size[2] >= 84, `${at}: a hull 56–63 long grown to 84 or more`);
    assert.ok(drawnOf(p, 'plate') >= 12 && drawnOf(p, 'seam') >= 3, `${at}: plating and seams`);
    assert.ok(drawnOf(p, 'eye') >= 40, `${at}: lit windows`);
    assert.ok(drawnOf(p, 'mast') === 1 && drawnOf(p, 'antenna') >= 4 && drawnOf(p, 'dish') === 1 && drawnOf(p, 'beacon') >= 7, `${at}: its mast`);
    assert.ok(drawnOf(p, 'tower') >= 2, `${at}: a bridge on its tower`);
    if (p.design === 'monitor') assert.ok(p.parts.filter((x) => x.kind === 'band' && x.shape === 'ring').length >= 5, `${at}: its barrel's accelerator rings`);
    else assert.ok(drawnOf(p, 'rib') >= 9 && drawnOf(p, 'conduit') === 2, `${at}: ribbed prongs, a conduit down each gap`);
    for (const s of p.parts) if (STRUCTURE.has(s.kind)) assert.deepEqual(s.rot, [0, 0, 0], `${at}: its ${s.kind} is turned, but its hit box isn't`);
  }
  assert.deepEqual([...designs].sort(), ['monitor', 'trident']);
});

test("a dreadnought's detail leaves its missile hatches clear to pop out", () => {
  const under = new Set(['hull', 'spine', 'keel', 'hatch']);
  for (let seed = 0; seed < 30; seed++) {
    const p = planShip(createRng(seed), 'dreadnought'), hatches = p.parts.filter((q) => q.kind === 'hatch');
    assert.equal(hatches.length, 3, `seed ${seed}: a hatch on each tube`);
    for (const h of hatches) for (const q of p.parts) {
      if (under.has(q.kind)) continue;
      const apart = [0, 2].some((k) => Math.abs(q.pos[k] - h.pos[k]) >= (q.size[k] + h.size[k]) / 2);
      const below = q.pos[1] + q.size[1] / 2 <= h.pos[1] - h.size[1] / 2;
      assert.ok(apart || below, `seed ${seed} (${p.design}): its ${q.kind} lies over a hatch`);
    }
  }
});

test('a vent has heat fins along its frame and a bolt at each corner; a battery is plated (or mantled) on its mount, its guns as they were', () => {
  for (let seed = 0; seed < 20; seed++) {
    const v = planShip(createRng(seed), 'vent');
    assert.ok(drawnOf(v, 'heatfin') === 8 && drawnOf(v, 'bolt') === 4, v.design);
    const b = planShip(createRng(seed), 'broadside');
    assert.equal(b.guns.length, b.design === 'casemate' ? 3 : 2);
    const armour = b.parts.filter((x) => x.kind === (b.design === 'casemate' ? 'plate' : 'mantlet'));
    assert.ok(armour.length >= 1 && armour.every((x) => x.pivot === 0 && !x.elevates), `${b.design}: its armour turns with its mount`);
    assert.ok(b.parts.filter((x) => x.kind === 'bolt').every((x) => x.pivot === undefined) && drawnOf(b, 'bolt') === 4, `${b.design}: its bolts stay on the hull`);
  }
});

test("the batteries leave the dreadnought's hull, turrets and vents as they were for every look", () => {
  // Taken before the batteries came: look → hull, turret and vent design, and the hull's radius.
  const was = ['monitor quad louvre', 'trident twin grille', 'monitor quad louvre', 'monitor twin louvre', 'monitor quad louvre', 'monitor twin grille', 'trident twin louvre', 'trident twin louvre', 'monitor twin louvre', 'monitor twin grille', 'trident quad louvre', 'trident twin grille', 'trident quad grille', 'monitor quad louvre', 'trident quad louvre', 'monitor quad grille'];
  const radii = [48.900474, 46.479182, 44.435111, 47.506161, 45.669775, 47.069317, 47.427569, 46.551894, 45.660046, 47.320102, 48.77065, 49.073032, 45.025299, 44.495271, 45.789038, 47.661248];
  was.forEach((designs, look) => {
    const host = planShip(createRng(look), 'dreadnought'), parts = bossParts(host, look);
    const of = (kind) => parts.find((x) => x.role === kind).plan.design;
    assert.equal([host.design, of('turret'), of('vent')].join(' '), designs, `look ${look}`);
    const [lo, hi] = ROLE_RADIUS.dreadnought, drawn = lo + ((radii[look] - 44) / 6) * (hi - lo); // the same draw, in today's range (it was 44–50)
    assert.ok(Math.abs(host.radius - drawn) < 1e-6, `look ${look}: radius ${host.radius}`);
  });
});

test('its distances from its centre keep their gap to a hull grown about 28; its beam widens with its emitter, its reach from the emitter kept', () => {
  const { reach } = ROLE_STATS.dreadnought.course; // one reach in every phase: it flies legs, and keeps no range (see course.js)
  assert.deepEqual([reach, BOSS_PHASES.dreadnought.map((p) => p.range), BOSS_PHASES.dreadnought[2].closes], [440, [undefined, undefined, undefined], 250]);
  assert.equal(SALVO_REACH, 680);
  assert.equal(BEAM_WIDTH, 6.4);
  assert.equal(BEAM_RANGE, 1100);
  assert.equal(BEAM_TRACK, 52); // 55 at the old width: wider, a cruising ship must still get clear (see the cap's test)
});

// ---------- the sweep ----------

/**
 * A quiet arena with a dreadnought 400 ahead of the player, its turrets stunned; `hold` keeps both still (call
 * it before each step). The player is mortal, with a deep hull.
 */
function beamArena({ seed = 5, loadout = {}, at = new Vector3(0, 0, -400) } = {}) {
  const sim = arena(loadout, {}, seed);
  const boss = landed(sim.spawnBoss(at, 'dreadnought'));
  const pose = new Quaternion().copy(boss.flight.quaternion);
  for (const p of boss.parts) p.stun = 1000;
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 10000;
  boss.ai.beam.timer = 0;
  const home = sim.player.flight.position.clone();
  const hold = () => {
    sim.player.flight.position.copy(home);
    sim.player.flight.velocity.set(0, 0, 0);
    boss.flight.position.copy(at);
    boss.flight.velocity.set(0, 0, 0);
    boss.flight.quaternion.copy(pose);
  };
  return { sim, boss, hold };
}

/** Step `seconds`, holding the dreadnought still and calling `each` before every step; returns every event. */
function fly(sim, hold, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    each();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

const arcOf = (phase) => BOSS_PHASES.dreadnought[phase - 1].arc;
const DEG = Math.PI / 180;

test("the dreadnought charges for 2 s with its aim held on a still player, then sweeps its phase's arc in 3 s", () => {
  const { sim, boss, hold } = beamArena();
  let ev = fly(sim, hold, DT);
  assert.equal(ofType(ev, 'beamCharge').length, 1, 'the charge is announced');
  assert.equal(boss.ai.beam.mode, 'charge');
  const start = boss.ai.beam.aims[0].clone();
  fly(sim, hold, BEAM_CHARGE - 0.1);
  assert.equal(boss.ai.beam.mode, 'charge');
  assert.ok(boss.ai.beam.aims[0].angleTo(start) < 1e-9, 'the aim holds through the charge while the player is still');
  assert.ok(boss.ai.beam.reach[0] > 0, 'the line is traced');
  fly(sim, hold, 0.2);
  assert.equal(boss.ai.beam.mode, 'sweep');
  ev = fly(sim, hold, BEAM_SWEEP);
  assert.ok(Math.abs(boss.ai.beam.aims[0].angleTo(start) - arcOf(1)) < 0.02, `swept ${(boss.ai.beam.aims[0].angleTo(start) * 180 / Math.PI).toFixed(1)}°`);
  const toPlayer = sim.player.flight.position.clone().sub(emitterOf(boss, new Vector3())).normalize();
  assert.ok(Math.abs(start.angleTo(toPlayer) - arcOf(1) / 2) < 0.02, 'the arc is centred on the player');
  fly(sim, hold, 0.2);
  assert.equal(boss.ai.beam.mode, 'idle', 'one pass in phase 1');
});

test('a pass that crosses the player hurts once', () => {
  const { sim, hold } = beamArena();
  const before = total(sim.player.dmg);
  const ev = fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 1);
  assert.equal(before - total(sim.player.dmg), BEAM_DAMAGE);
});

/**
 * A charge and its pass with the player moving straight out of the arc's plane (along its axis as the charge began)
 * at `speed` from the first step; the events, and the most the arc's centre turned in one step against the cap there.
 */
function across(speed) {
  const { sim, boss, hold } = beamArena();
  fly(sim, hold, DT); // the charge starts and the arc is set
  const way = boss.ai.beam.arcAxis.clone(), home = sim.player.flight.position.clone();
  let t = 0, worst = 0, was = boss.ai.beam.center.clone(), d = home.distanceTo(emitterOf(boss, new Vector3()));
  const ev = fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP + 0.3, () => { // the turn over the step just taken (at `d`, where the player was), then the move
    if (boss.ai.beam.mode !== 'idle') worst = Math.max(worst, boss.ai.beam.center.angleTo(was) / ((BEAM_TRACK / d) * DT));
    was = boss.ai.beam.center.clone();
    t += DT;
    sim.player.flight.position.copy(home).addScaledVector(way, speed * t);
    d = sim.player.flight.position.distanceTo(emitterOf(boss, new Vector3()));
  });
  return { ev, boss, worst };
}

test("the arc's centre follows a player off its plane, so one drifting slower than BEAM_TRACK across it is hit", () => {
  const { ev } = across(BEAM_TRACK * 0.6);
  assert.equal(ofType(ev, 'playerHit').length, 1);
});

test("a player crossing the arc's plane faster than BEAM_TRACK gets away: the centre turns no faster than the cap", () => {
  const fast = across(BEAM_TRACK * 1.6);
  assert.equal(ofType(fast.ev, 'playerHit').length, 0);
  assert.ok(fast.worst > 0.9 && fast.worst < 1.02, `it turned ${fast.worst.toFixed(3)}× the cap at most`);
  const slow = across(BEAM_TRACK * 0.6);
  assert.ok(slow.boss.ai.beam.center.lengthSq() > 0.999 && slow.boss.ai.beam.center.lengthSq() < 1.001);
  assert.ok(Math.abs(slow.boss.ai.beam.arcAxis.dot(slow.boss.ai.beam.center)) < 1e-9, 'the axis stays square to the centre');
});

test("the cap is under a stock ship's cruise: one cruising square across the line, without boost, gets clear", () => {
  assert.ok(BEAM_TRACK < FLIGHT_DEFAULTS.maxSpeed);
  assert.equal(ofType(across(FLIGHT_DEFAULTS.maxSpeed).ev, 'playerHit').length, 0);
});

test('a rock between the dreadnought and the player shields them, and stops the beam without breaking', () => {
  const { sim, boss, hold } = beamArena();
  const rock = sim.asteroids[0];
  rock.pos.copy(sim.player.flight.position).lerp(emitterOf(boss, new Vector3()), 0.3);
  rock.radius = 20;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  const ev = fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP + 0.3);
  assert.equal(ofType(ev, 'playerHit').length, 0);
  assert.ok(rock.alive && rock.hp === rock.hpMax);
});

test("a beam's arc is set as its charge starts: a phase that changes under it doesn't move its line", () => {
  const { sim, boss, hold } = beamArena();
  fly(sim, hold, DT); // a phase-1 charge starts
  assert.equal(boss.ai.beam.mode, 'charge');
  boss.phase = 3;
  fly(sim, hold, DT);
  assert.ok(Math.abs(boss.ai.beam.aims[0].angleTo(boss.ai.beam.center) - arcOf(1) / 2) < 1e-6, 'still the start of the 80° arc');
});

test("the arc's centre and axis stay unit and square with the player straight behind the emitter, or right at it", () => {
  const ok = (boss, what) => {
    const { center, arcAxis } = boss.ai.beam;
    assert.ok([...center.toArray(), ...arcAxis.toArray()].every(Number.isFinite), `${what}: a NaN`);
    assert.ok(Math.abs(center.length() - 1) < 1e-6 && Math.abs(arcAxis.length() - 1) < 1e-6, `${what}: not unit`);
    assert.ok(Math.abs(center.dot(arcAxis)) < 1e-6, `${what}: not square`);
  };
  for (const [what, place] of [
    ['behind', (boss) => emitterOf(boss, new Vector3()).addScaledVector(boss.ai.beam.center, -400)],
    ['along its axis, right at it', (boss) => emitterOf(boss, new Vector3()).addScaledVector(boss.ai.beam.arcAxis, 0.5)],
  ]) {
    const { sim, boss, hold } = beamArena();
    fly(sim, hold, DT);
    const at = place(boss);
    fly(sim, () => { hold(); sim.player.flight.position.copy(at); }, 0.5);
    ok(boss, what);
  }
});

test('in phase 3 the beam sweeps back across a wider arc, and each pass can hurt', () => {
  assert.ok(arcOf(3) > arcOf(1) + 30 * DEG, 'wider in the last phase');
  assert.equal(arcOf(2), arcOf(1));
  const { sim, boss, hold } = beamArena();
  boss.phase = 3;
  boss.ai.salvo = Infinity; // its missiles would add hits of their own
  fly(sim, hold, DT);
  const start = boss.ai.beam.aims[0].clone();
  fly(sim, hold, BEAM_CHARGE + BEAM_SWEEP);
  assert.ok(Math.abs(boss.ai.beam.aims[0].angleTo(start) - arcOf(3)) < 0.02, `swept ${(boss.ai.beam.aims[0].angleTo(start) / DEG).toFixed(1)}°`);
  const ev = fly(sim, hold, BEAM_SWEEP + 0.3);
  assert.equal(boss.ai.beam.mode, 'idle');
  assert.equal(ofType(ev, 'playerHit').length, 1, 'the pass back hurts again');
});

test('an EMP strips the dreadnought\'s shield but does not stun it: a sweep it catches keeps moving', () => {
  const { sim, boss, hold } = beamArena({ loadout: { secondarySlots: 1, secondaries: [{ id: 'emp', level: 1 }] }, at: new Vector3(0, 0, -100) });
  assert.ok(shipGap(boss, sim.player.flight.position, 0) < 150, 'its hull is in the pulse (150 at level 1)');
  fly(sim, hold, BEAM_CHARGE + 0.5);
  assert.equal(boss.ai.beam.mode, 'sweep');
  const sweep = boss.ai.beam.sweep;
  for (let i = 0; i < 3; i++) {
    hold();
    sim.step(DT, controls(sim, { secondary: true }));
    sim.drainEvents();
  }
  assert.equal(boss.dmg.shield, 0, 'the pulse reached it');
  assert.equal(boss.stun, 0);
  fly(sim, hold, 0.5);
  assert.ok(boss.ai.beam.sweep > sweep + 0.1, `the sweep moved on (${sweep.toFixed(3)} → ${boss.ai.beam.sweep.toFixed(3)})`);
});

// ---------- the salvos ----------

test('no salvo in phase 1; from phase 2 a salvo of three homing missiles every `salvo` seconds, the first SALVO_FIRST in', () => {
  const launches = (phase, seconds) => {
    const { sim, boss, hold } = beamArena();
    boss.phase = phase;
    const times = [];
    let listed = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      hold();
      boss.ai.beam.timer = 1e9; // no beam
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) {
        if (e.type !== 'missile' || e.owner !== 'enemy') continue;
        times.push({ t: sim.time, count: e.count });
        listed = Math.max(listed, incomingMissiles(sim).length);
      }
    }
    return { times, listed };
  };
  assert.equal(launches(1, 20).times.length, 0, 'none in phase 1');
  assert.ok(!Number.isFinite(BOSS_PHASES.dreadnought[0].salvo));
  for (const phase of [2, 3]) {
    const every = BOSS_PHASES.dreadnought[phase - 1].salvo;
    const { times, listed } = launches(phase, SALVO_FIRST + 2 * every + 0.5);
    assert.equal(times.length, 3, `phase ${phase}: ${times.map((x) => x.t.toFixed(2))}`);
    assert.ok(times.every((x) => x.count === 3), 'three missiles a salvo');
    assert.ok(Math.abs(times[0].t - SALVO_FIRST) < 0.05, `the first at ${times[0].t.toFixed(2)}`);
    assert.ok(Math.abs(times[1].t - times[0].t - every) < 0.05 && Math.abs(times[2].t - times[1].t - every) < 0.05);
    assert.equal(listed, 3, 'the missile warning lists all three');
  }
  assert.ok(BOSS_PHASES.dreadnought[2].salvo < BOSS_PHASES.dreadnought[1].salvo, 'faster in phase 3');
});

test("a salvo's missiles are met by flares, as any enemy missile's", () => {
  const { sim, boss, hold } = beamArena();
  boss.phase = 2;
  boss.ai.salvo = DT / 2;
  fly(sim, hold, 0.1, () => { boss.ai.beam.timer = 1e9; });
  const missiles = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'enemy') missiles.push(o); });
  assert.equal(missiles.length, 3);
  const home = sim.player.flight.position;
  for (const dx of [0, 4, 8]) {
    sim.flares.spawn({ pos: home.clone().add(new Vector3(dx, -10, 0)), vel: new Vector3(), life: 8, from: sim.player, seek: 250, speed: 160, accel: 240, turnRate: 6 });
  }
  const ev = fly(sim, hold, 5, () => { boss.ai.beam.timer = 1e9; });
  for (const m of missiles) assert.ok(!m.active, 'a salvo missile is still flying');
  assert.equal(ev.filter((e) => e.type === 'playerHit').length, 0, 'a salvo missile got past the flares');
  assert.equal(ev.filter((e) => e.type === 'flareOut' && e.soaked).length, 3, 'three flares, three missiles');
});

test("a salvo's missiles leave each hatch straight up its tube, the hatches popping out, and still come down on the player", () => {
  const { sim, boss, hold } = beamArena();
  boss.phase = 2;
  boss.ai.salvo = DT / 2;
  const ev = fly(sim, hold, DT, () => { boss.ai.beam.timer = 1e9; });
  const launch = ofType(ev, 'missile')[0];
  assert.ok(launch, 'it never launched');
  assert.equal(boss.pivots[0].fired, sim.time, 'its hatches stamped');
  assert.equal(launch.mouths.length, 3);
  const tube = barrel(boss, 0, new Vector3());
  assert.ok(tube.angleTo(new Vector3(0, 1, 0).applyQuaternion(boss.flight.quaternion)) < 1e-9, 'its tubes stand up out of its back');
  const missiles = [];
  sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.source === boss.id) missiles.push(o); });
  assert.equal(missiles.length, 3);
  missiles.forEach((o, g) => { // each left its own tube's mouth: a step's flight back, it is there
    const mouth = gunPoint(boss, g, new Vector3()), off = o.pos.clone().addScaledVector(o.vel, -DT).distanceTo(mouth);
    assert.ok(off < 0.1, `tube ${g}'s missile ${off.toFixed(3)} off its mouth`);
  });
  for (const o of missiles) assert.ok(o.vel.angleTo(tube) < 4 * DEG + 1.2 * DT + 1e-6, `${(o.vel.angleTo(tube) / DEG).toFixed(1)}° off its tube`);
  boss.ai.salvo = Infinity; // only this salvo
  const after = fly(sim, hold, 8, () => { boss.ai.beam.timer = 1e9; });
  assert.equal(ofType(after, 'playerHit').length, 3, 'each missile turned over and came down on the player');
});

test('a salvo waits while the player is beyond its reach, and goes as they come back', () => {
  const { sim, boss, hold } = beamArena();
  boss.phase = 2;
  boss.ai.salvo = DT / 2;
  const home = sim.player.flight.position.clone();
  const far = boss.flight.position.clone().add(home.clone().sub(boss.flight.position).setLength(900));
  const away = () => { hold(); boss.ai.beam.timer = 1e9; sim.player.flight.position.copy(far); };
  assert.equal(ofType(fly(sim, away, 1), 'missile').length, 0, 'none at 900');
  assert.ok(boss.ai.salvo <= 0, 'it waits ready');
  const ev = fly(sim, hold, DT, () => { boss.ai.beam.timer = 1e9; });
  assert.equal(ofType(ev, 'missile').length, 1, 'it goes as soon as they are back');
});

test('a salvo due on the step a charge starts goes the step after', () => {
  const { sim, boss, hold } = beamArena();
  boss.phase = 2;
  boss.ai.salvo = DT / 2;
  hold();
  boss.ai.beam.timer = 0;
  sim.step(DT, controls(sim));
  let ev = sim.drainEvents();
  assert.equal(ofType(ev, 'beamCharge').length, 1);
  assert.equal(ofType(ev, 'missile').length, 0);
  hold();
  sim.step(DT, controls(sim));
  ev = sim.drainEvents();
  assert.equal(ofType(ev, 'missile').length, 1);
});

// ---------- the guards ----------

test('while a vent stands the hull takes 40% of the damage; each vent destroyed tears its half of 12% off it; the bar shows ARMORED until both are gone', () => {
  const { sim, boss } = beamArena();
  inPhase(boss, 2);
  boss.dmg.shield = 0;
  boss.dmg.regenTimer = Infinity; // no shield comes back to soak a hit
  const vents = boss.parts.filter((p) => p.role === 'vent');
  assert.equal(vents.length, 2);
  assert.equal(bossBar(sim).armored, true);
  assert.equal(bossBar(sim).name, 'DREADNOUGHT');
  const shoot = (at, damage) => {
    const up = new Vector3(0, 1, 0);
    sim.projectiles.spawn({ pos: at.clone().addScaledVector(up, 60), vel: up.clone().multiplyScalar(-500), damage, owner: 'player', life: 1, radius: 0.6 });
    for (let i = 0; i < 20; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  };
  const max = boss.dmg.hullMax;
  let before = total(boss.dmg);
  shoot(boss.flight.position, 10); // light enough to land in full (see staying.js)
  assert.ok(Math.abs(before - total(boss.dmg) - 10 * BOSS_ARMOR) < 1e-6, `took ${before - total(boss.dmg)}`);
  for (const [i, v] of vents.entries()) {
    before = boss.dmg.hull;
    v.dmg.shield = 0;
    v.dmg.hull = 1;
    shoot(v.flight.position, 10);
    assert.equal(v.alive, false);
    assert.ok(Math.abs(before - boss.dmg.hull - (GUARD_TEARS / vents.length) * max) < 1e-6, `vent ${i} breached ${before - boss.dmg.hull}`);
  }
  assert.equal(bossBar(sim).armored, false);
  before = total(boss.dmg);
  shoot(boss.flight.position, 10);
  assert.ok(Math.abs(before - total(boss.dmg) - 10) < 1e-6, 'full damage once the vents are gone');
});

// ---------- the boss stage ----------

/** A run of sector `n` planned with `boss`, its waves skipped, up to the boss's arrival (invincible). */
function stageSim(n, boss, seed = 3) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: n, boss } });
  sim.invincible = true;
  const events = [];
  for (let w = 0; w < sim.waveTotal; w++) {
    for (let i = 0; i < Math.round(((w === 0 ? ARRIVE_TIME : BREATHER) + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
    sim.skipWave();
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  for (let i = 0; i < Math.round((BOSS_DELAY + 0.1) / DT); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); }
  return { sim, events };
}

test('a sector ends with the boss it was planned with, named in its warning and its clear', () => {
  const three = stageSim(3, 'dreadnought');
  assert.deepEqual(ofType(three.events, 'bossWarning').map((e) => e.role), ['dreadnought']);
  assert.equal(three.sim.boss?.role, 'dreadnought');
  three.sim.skipWave();
  const ev = [];
  for (let i = 0; i < 3; i++) { three.sim.step(DT, controls(three.sim)); ev.push(...three.sim.drainEvents()); }
  assert.deepEqual(ofType(ev, 'sectorClear').map((e) => e.role), ['dreadnought']);
  assert.equal(ofType(ev, 'gateOpen').length, 1);
  const other = stageSim(3, 'carrier');
  assert.equal(other.sim.boss?.role, 'carrier');
});

test('the dreadnought fight ends: a pilot that shoots the vents, then the hull, brings a sector-3 dreadnought down', () => {
  for (const seed of [1, 2, 3]) {
    const { sim } = stageSim(3, 'dreadnought', seed);
    assert.equal(sim.boss?.role, 'dreadnought');
    let opened = false;
    for (let i = 0; i < 420 / DT && !opened; i++) {
      sim.step(DT, pilot(sim));
      opened = ofType(sim.drainEvents(), 'gateOpen').length > 0;
    }
    assert.ok(opened, `seed ${seed}: the dreadnought still flies`);
  }
});
