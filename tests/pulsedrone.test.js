// The pulse drone (docs/superpowers/specs/2026-11-26-small-machines-design.md, PR 1): a small escort that screens the
// ship it guards and pulses the Ironmaw's shockwave (its `wave` on its `pulse` clock, the shared part) when the player
// or a missile comes near: the wave pops every missile it passes and shoves the player.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { PULSE_SENSE, ROLE_STATS, pulseGlow } from '../src/sim/ai.js';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { WAVE_WEIGHT, extraGroup, planWave, planWaves, roleMix } from '../src/sim/run.js';
import { POINTS, createSim } from '../src/sim/world.js';
import { TYPE_COLORS, typeColor } from '../src/gen/palettes.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { RAIDER_SIDES, planSideShip } from '../src/gen/sidekits.js';
import { dangerous } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { markOf } from '../src/ui/sidemarks.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT, arena, controls, landed } from './simkit.js';

const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;
const STATS = ROLE_STATS.pulsedrone;

/** A quiet arena with a mortal player (a deep hull and shield, no regen) held at the origin facing -Z. */
function quiet(loadout = {}) {
  const sim = arena(loadout);
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1000;
  d.shield = d.shieldMax = 100;
  d.regenTimer = Infinity;
  sim.player.flight.position.set(0, 0, 0);
  return sim;
}
const health = (sim) => sim.player.dmg.shield + sim.player.dmg.hull;

/** Step `seconds`, calling `each(t)` before each step; every event. */
function steps(sim, seconds, each = () => {}, extra = {}) {
  const events = [];
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    each(t);
    sim.step(DT, controls(sim, extra));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** A drone at `at`, held there (it still runs its clock), armed (its clock a tell off, as one long idle), and the hold. */
function heldDrone(sim, at) {
  const e = sim.spawnEnemy('pulsedrone', at.clone());
  e.ai.pulse = STATS.pulse.tell;
  const hold = () => { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); };
  return { e, hold };
}

const stillPlayer = (sim) => () => { sim.player.flight.position.set(0, 0, 0); sim.player.flight.velocity.set(0, 0, 0); };

test("the pulse drone's numbers: light, 35 hull and 15 shield, 180 points, the shared wave (130 at 180, 6, shoving 40, discharging) every 3.5 s after a 0.8 s tell", () => {
  assert.equal(STATS.class, 'light');
  assert.deepEqual([STATS.hull, STATS.shield], [35, 15]);
  assert.equal(POINTS.pulsedrone, 180);
  assert.deepEqual({ ...STATS.wave }, { max: 130, speed: 180, damage: 6, shove: 40, band: 3, discharge: true });
  assert.deepEqual({ ...STATS.pulse }, { every: 3.5, tell: 0.8 });
  assert.ok(Object.isFrozen(STATS.wave) && Object.isFrozen(STATS.pulse));
  assert.equal(PULSE_SENSE, 300);
});

test('it pulses at a player within its reach: the shared shell of its own numbers hurts them once and shoves them out', () => {
  const sim = quiet();
  const { e, hold } = heldDrone(sim, new Vector3(0, 0, -100));
  const keep = stillPlayer(sim);
  const before = health(sim);
  let shoved = null;
  const events = [];
  for (let t = 0; t < STATS.pulse.every + 0.5; t += DT) {
    hold();
    keep();
    sim.step(DT, controls(sim));
    const ev = sim.drainEvents();
    events.push(...ev);
    if (ev.some((v) => v.type === 'shockRing')) {
      assert.deepEqual(Object.fromEntries(Object.keys(STATS.wave).map((k) => [k, sim.rings.at(-1)[k]])), { ...STATS.wave }, "the ring is the drone's wave");
    }
    if (shoved === null && ev.some((v) => v.type === 'playerHit')) shoved = sim.player.flight.velocity.clone();
  }
  const pulses = events.filter((v) => v.type === 'shockRing' && v.id === e.id);
  assert.equal(pulses.length, 1, 'one pulse in its clock: the first a tell in, the next `every` after');
  assert.equal(pulses[0].max, STATS.wave.max);
  assert.ok(Math.abs(before - health(sim) - STATS.wave.damage * sim.difficulty.damage) < 1e-6, `hurt ${before - health(sim)}`);
  assert.ok(shoved && shoved.z > 0.9 * STATS.wave.shove, `shoved out from it (+z): ${shoved?.z.toFixed(1)}`);
});

test('with nothing near it holds its pulse a tell off, unlit; a stunned drone never pulses', () => {
  const sim = quiet();
  const { e, hold } = heldDrone(sim, new Vector3(0, 0, -500));
  e.ai.pulse = STATS.pulse.every; // as it spawns
  const keep = stillPlayer(sim);
  const events = steps(sim, 12, () => { hold(); keep(); });
  assert.equal(events.filter((v) => v.type === 'shockRing').length, 0, 'never, 500 off');
  assert.ok(Math.abs(e.ai.pulse - STATS.pulse.tell) < 1e-9, `held a tell off: ${e.ai.pulse}`);
  assert.equal(pulseGlow(e.ai, STATS.pulse), 0);

  const near = quiet();
  const d = heldDrone(near, new Vector3(0, 0, -80));
  d.e.stun = 1e3;
  const quietEvents = steps(near, 8, () => { d.hold(); stillPlayer(near)(); });
  assert.equal(quietEvents.filter((v) => v.type === 'shockRing').length, 0, 'stunned, it drifts silent');
});

test('a missile coming into its sense is met by its wave and goes off early, harmlessly, out in its shell', () => {
  const sim = quiet();
  const at = new Vector3(0, 0, -500);
  const { e, hold } = heldDrone(sim, at); // 500 off: the player is out of its reach, so only the missile wakes it
  const keep = stillPlayer(sim);
  const missile = sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(0, 0, -100), vel: new Vector3(0, 0, -150), speed: 150, damage: 50, life: 6, owner: 'player' });
  let popped = null;
  const events = steps(sim, 3, () => {
    hold(); keep();
    if (popped === null && !missile.active) popped = missile.pos.distanceTo(at);
  });
  assert.equal(events.filter((v) => v.type === 'shockRing' && v.id === e.id).length, 1, 'it pulsed');
  const pop = events.find((v) => v.type === 'ordnanceHit' && v.targetId === null);
  assert.ok(pop, 'the missile went off, hitting nothing');
  assert.ok(popped > 20 && popped <= STATS.wave.max + STATS.wave.band, `out in its shell: ${popped?.toFixed(1)} off`);
  assert.equal(e.dmg.hull, e.dmg.hullMax, 'the drone took nothing');
});

test('an enemy missile near it does not wake it, but one its wave passes goes off too (an EMP takes no sides)', () => {
  const sim = quiet();
  const { e, hold } = heldDrone(sim, new Vector3(0, 0, -500));
  const keep = stillPlayer(sim);
  const theirs = sim.ordnance.spawn({ kind: 'missile', pos: new Vector3(40, 0, -500), vel: new Vector3(), speed: 0, damage: 50, life: 30, owner: 'enemy' });
  const events = steps(sim, 6, () => { hold(); keep(); });
  assert.equal(events.filter((v) => v.type === 'shockRing').length, 0, 'not for its own side');
  sim.act(e, 'pulse');
  steps(sim, 0.5, () => { hold(); keep(); });
  assert.equal(theirs.active, false, 'its wave set it off');
});

test("it escorts: it holds station 30 past its ward's hull toward the player and 40 aside, keeping that ward", () => {
  const sim = quiet();
  const ward = sim.spawnEnemy('gunboat', new Vector3(0, 0, -400));
  const other = sim.spawnEnemy('sniper', new Vector3(300, 0, -400));
  ward.stun = other.stun = 1e3;
  const drone = sim.spawnEnemy('pulsedrone', new Vector3(-60, 0, -380));
  const keep = stillPlayer(sim);
  const pin = () => { ward.flight.position.set(0, 0, -400); ward.flight.velocity.set(0, 0, 0); other.flight.position.set(300, 0, -400); other.flight.velocity.set(0, 0, 0); };
  steps(sim, 12, () => { pin(); keep(); });
  assert.equal(drone.ai.ward, ward, 'the nearest flier is its ward');
  const station = new Vector3(-40, 0, -400 + ward.radius + 30); // 30 past its hull toward the player (+z) and 40 aside, on the side it came in on (-x)
  assert.ok(drone.flight.position.distanceTo(station) < 20, `at its station: ${drone.flight.position.toArray().map((v) => v.toFixed(0))}`);
  steps(sim, 4, () => { pin(); keep(); other.flight.position.set(-60, 0, -380); });
  assert.equal(drone.ai.ward, ward, 'held while it lives, though another comes nearer');
  ward.alive = false;
  steps(sim, 0.2, () => keep());
  assert.equal(drone.ai.ward, other, 'a new ward when it dies');
});

test('it wards only ships it can keep up with: never a dart, strafer or shield drone, which outfly it', () => {
  const sim = quiet();
  const fast = ['dart', 'strafer', 'shielder'].map((r, i) => sim.spawnEnemy(r, new Vector3(-30 + 30 * i, 0, -320)));
  for (const e of fast) assert.ok(ROLE_STATS[e.role].flight.maxSpeed > STATS.flight.maxSpeed, `${e.role} outflies it`);
  const drone = sim.spawnEnemy('pulsedrone', new Vector3(0, 0, -300));
  fast.forEach((e) => { e.stun = 1e3; });
  steps(sim, 0.5, stillPlayer(sim));
  assert.equal(drone.ai.ward, null, 'none it can screen');
  const frigate = sim.spawnEnemy('frigate', new Vector3(0, 0, -500));
  frigate.stun = 1e3;
  steps(sim, 0.5, stillPlayer(sim));
  assert.equal(drone.ai.ward, frigate, 'the farther frigate, not the nearer darts');
});

test('in real waves it keeps its ward inside its wave most of the time', () => {
  let warded = 0, covered = 0;
  // Forty seeds, as a drone wards in a few of them: twelve held one sector's drone, which a change of its wave's side
  // (territory, §3: a sector no one holds is the rogues') moved from 83% to 71%. Over forty it is 84%.
  for (let seed = 1; seed <= 40; seed++) {
    const sim = createSim({ seed, environment: 'belt', sector: { number: 6, boss: 'carrier' }, tuning: TUNING_DEFAULTS });
    sim.invincible = true;
    for (let i = 0; i < 60 / DT; i++) {
      sim.step(DT, controls(sim, { throttle: 0.5 }));
      sim.drainEvents();
      for (const e of sim.enemies) {
        if (e.role !== 'pulsedrone' || !e.alive || !e.ai.ward) continue;
        warded++;
        if (e.flight.position.distanceTo(e.ai.ward.flight.position) <= STATS.wave.max) covered++;
      }
    }
  }
  assert.ok(warded > 1000, `drones warded ${warded} steps`);
  assert.ok(covered >= 0.8 * warded, `its ward inside its wave ${(100 * covered / warded).toFixed(0)}% of the time`);
});

test("its station clears its ward's hull, however big the ward", () => {
  const sim = quiet();
  const at = new Vector3(0, 0, -400);
  const ward = sim.spawnEnemy('carrier', at.clone());
  ward.stun = 1e3;
  const drone = sim.spawnEnemy('pulsedrone', new Vector3(-80, 0, -330));
  steps(sim, 15, () => { ward.flight.position.copy(at); ward.flight.velocity.set(0, 0, 0); stillPlayer(sim)(); });
  assert.equal(drone.ai.ward, ward);
  const off = drone.flight.position.distanceTo(at);
  assert.ok(off > ward.radius + 20, `${off.toFixed(0)} off a ward ${ward.radius.toFixed(0)} in radius`);
});

test('alone, it goes for the player and stands about 90 off them, pulsing', () => {
  const sim = quiet();
  const drone = sim.spawnEnemy('pulsedrone', new Vector3(0, 0, -400));
  const keep = stillPlayer(sim);
  const events = steps(sim, 16, () => keep());
  assert.equal(drone.ai.ward, null);
  const d = drone.flight.position.length();
  assert.ok(d > 60 && d < 120, `stands off: ${d.toFixed(0)}`);
  assert.ok(events.filter((v) => v.type === 'shockRing' && v.id === drone.id).length >= 2, 'and pulses at them');
});

test('it is never a ward of another drone, a grounded ship, a moored satellite or a hidden ship', () => {
  const sim = quiet();
  const a = sim.spawnEnemy('pulsedrone', new Vector3(0, 0, -300));
  const b = sim.spawnEnemy('pulsedrone', new Vector3(20, 0, -300));
  const relay = sim.spawnEnemy('relay', new Vector3(-30, 0, -300));
  const veiled = sim.spawnEnemy('dart', new Vector3(0, 30, -300)); // a ship of its own side, hidden (a dormant mimic is the Bloom's, and wakes for a rival beside it)
  veiled.hidden = true;
  veiled.stun = 1e3;
  const grounded = sim.spawnEnemy('gunboat', new Vector3(0, -30, -300));
  grounded.grounded = true;
  grounded.stun = 1e3;
  steps(sim, 1, stillPlayer(sim));
  assert.equal(a.ai.ward, null);
  assert.equal(b.ai.ward, null);
  assert.ok(relay && veiled && grounded);
});

test("next to a boss it wards the boss, never one of the parts on its hull, though they are nearer", () => {
  const sim = quiet();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'carrier'));
  const drone = sim.spawnEnemy('pulsedrone', new Vector3(0, 0, -500 + boss.radius + 20));
  const nearest = Math.min(...boss.parts.map((p) => p.flight.position.distanceTo(drone.flight.position)));
  assert.ok(boss.parts.length > 0 && nearest < boss.radius + 20, 'a part is nearer than the boss');
  steps(sim, 0.2, stillPlayer(sim));
  assert.equal(drone.ai.ward, boss);
});

/**
 * `shots` stock seekers fired from 250 off at a deep-hulled gunboat, held still, screened by a pulse drone
 * (`withDrone`, armed), each fired as soon as a charge and its lock allow; how many landed on it and how many popped.
 */
function seekersAtWard(withDrone, shots = 6) {
  const sim = quiet({ secondaries: [{ id: 'seeker', level: 1 }, null, null] });
  sim.invincible = true;
  const ward = sim.spawnEnemy('gunboat', new Vector3(0, 0, -250));
  ward.dmg.hull = ward.dmg.hullMax = 1e6;
  ward.stun = 1e6;
  if (withDrone) sim.spawnEnemy('pulsedrone', new Vector3(-40, 0, -220)).ai.pulse = STATS.pulse.tell;
  const seeker = sim.player.secondaries[0];
  let fired = 0, landed = 0, popped = 0, holding = false;
  const flying = () => { let n = 0; sim.ordnance.forEachActive((o) => { if (o.kind === 'missile' && o.owner === 'player') n++; }); return n; };
  for (let t = 0; t < 90 && (fired < shots || flying() > 0); t += DT) {
    ward.flight.position.set(0, 0, -250);
    ward.flight.velocity.set(0, 0, 0);
    stillPlayer(sim)();
    const aimDir = ward.flight.position.clone().sub(sim.player.flight.position).normalize();
    const released = holding && seeker.phase === 'locked';
    holding = fired < shots && seeker.charges > 0 && !released;
    sim.step(DT, controls(sim, { aimDir, secondary: holding }));
    for (const v of sim.drainEvents()) {
      if (v.type === 'missile' && v.owner === 'player') fired++;
      if (v.type === 'ordnanceHit' && v.targetId === ward.id) landed++;
      if (v.type === 'ordnanceHit' && v.targetId === null) popped++;
    }
  }
  return { fired, landed, popped };
}

test('kill it first: with it screening, most seekers at its ward pop; with none, they all land', () => {
  const screened = seekersAtWard(true);
  const clear = seekersAtWard(false);
  assert.equal(screened.fired, 6);
  assert.ok(screened.popped >= 4, `popped ${screened.popped} of ${screened.fired}`);
  assert.equal(clear.fired, 6);
  assert.equal(clear.landed, clear.fired, `landed ${clear.landed} of ${clear.fired}`);
});

test('the waves: pulse drones join the mix from sector 5 at 0.04 (from the rammers and snipers), at most one a wave, never a wave\'s first group', () => {
  for (let s = 1; s <= 4; s++) assert.equal(share(roleMix(s), 'pulsedrone'), 0, `sector ${s}`);
  for (const s of [5, 9]) {
    assert.equal(share(roleMix(s), 'pulsedrone'), 0.04);
    assert.deepEqual(['dart', 'strafer'].map((r) => share(roleMix(s), r)), [0.3, 0.2], "the darts' and strafers' room stays the creatures' (see mixShift)");
    assert.ok(Math.abs(roleMix(s).reduce((n, [, p]) => n + p, 0) - 1) < 1e-9);
  }
  assert.deepEqual(['rammer', 'sniper'].map((r) => share(roleMix(5), r)), [0.08, 0.08], 'from the rammers and snipers (sector 6 on, the later machines take more)');
  assert.equal(WAVE_WEIGHT.pulsedrone ?? 1, 1);
  let seen = 0;
  for (let seed = 1; seed <= 400; seed++) {
    for (const wave of planWaves(createRng(seed), 6, 'belt')) {
      const n = wave.filter((g) => g.role === 'pulsedrone').length;
      assert.ok(n <= 1, `${n} drones in a wave`);
      if (wave.length > 1) assert.notEqual(wave[0].role, 'pulsedrone', 'it flies with someone to screen');
      seen += n;
    }
  }
  assert.ok(seen > 20, `drones fly: ${seen}`);
  const only = [['pulsedrone', 1]];
  assert.deepEqual(planWave(createRng(1), only, 3).map((g) => g.role), ['dart', 'pulsedrone'], 'past its cap, a dart pack; it goes behind it');
  assert.equal(extraGroup(createRng(1), only, [{ role: 'pulsedrone', count: 1 }]).role, 'dart', "a relay's call keeps the cap");
});

test('determinism: a seeded sector-6 run brings a drone in its waves and flies it the same way, pulse for pulse', () => {
  const fly = () => {
    const sim = createSim({ seed: 26, environment: 'belt', sector: { number: 6, boss: 'carrier' }, tuning: TUNING_DEFAULTS });
    sim.invincible = true;
    const log = [];
    let drone = null;
    for (let i = 0; i < 40 / DT; i++) {
      drone = drone?.alive ? drone : sim.enemies.find((e) => e.alive && e.role === 'pulsedrone') ?? drone;
      const aimDir = drone?.alive ? drone.flight.position.clone().sub(sim.player.flight.position).normalize() : undefined;
      sim.step(DT, controls(sim, { throttle: 0.6, fire: true, ...(aimDir && { aimDir }) })); // at the drone, shooting
      const tick = Math.round(sim.time * 60);
      for (const v of sim.drainEvents()) {
        if (v.type === 'spawn') log.push(['spawn', tick, v.ship.role]);
        if (v.type === 'shockRing') log.push(['ring', tick, v.pos.toArray().map((x) => x.toFixed(3)).join()]);
        if (v.type === 'kill') log.push(['kill', tick, v.role]);
      }
    }
    return { log, at: drone?.flight.position.toArray() ?? null };
  };
  const a = fly(), b = fly();
  assert.ok(a.log.some(([type, , role]) => type === 'spawn' && role === 'pulsedrone'), 'a wave brought a drone');
  assert.ok(a.log.filter(([type]) => type === 'ring').length >= 3, 'it pulsed');
  assert.deepEqual(a, b);
});

test("its look: each side's in its radius, wearing the emitter (a dish or a horn) and an engine; pink", () => {
  const machines = new Set();
  for (const side of RAIDER_SIDES) for (let seed = 1; seed <= 20; seed++) {
    const plan = planSideShip(createRng(seed), 'pulsedrone', side), at = `${side} ${seed}`;
    const [lo, hi] = ROLE_RADIUS.pulsedrone;
    assert.ok(plan.radius >= lo && plan.radius <= hi, at);
    assert.ok(plan.parts.some((p) => p.kind === 'core' && p.material === 'glow'), `${at}: a glowing emitter core`);
    const machine = plan.parts.find((p) => p.kind === 'dish' || p.kind === 'horn');
    assert.ok(machine, `${at}: the shock machine's dish or horn`);
    machines.add(machine.kind);
    assert.equal(plan.engines.length, 1, at);
  }
  assert.deepEqual([...machines].sort(), ['dish', 'horn']);
  assert.deepEqual(ROLE_RADIUS.pulsedrone, [2.4, 3]);
  assert.equal(typeColor('pulsedrone'), TYPE_COLORS.pink);
});

test('its Encounters entry: in Machines, with its tip, its weaknesses (shield, then light) and where it is found', () => {
  const machines = ENCOUNTER_SECTIONS.find((s) => s.title === 'Machines');
  assert.ok(machines.ids.includes('pulsedrone'));
  assert.equal(ENCOUNTER_SECTIONS[0].title, 'Ships', 'Ships stays first');
  const f = encounterFacts('pulsedrone');
  assert.equal(f.name, 'Pulse drone');
  assert.equal(f.section, 'Machines');
  assert.match(f.description, /missile/);
  assert.match(f.tip, /first/);
  assert.deepEqual(f.weaknesses.map((w) => w.layer), ['shield', 'light']);
  assert.deepEqual([f.hull, f.shield, f.points], [35, 15, 180]);
  assert.equal(f.found.from, 5);
  assert.deepEqual(f.found.places, ['Every environment']);
  assert.equal(f.elite, null, 'no kit, no elites');
  assert.equal(f.color, TYPE_COLORS.pink);
});

test('the radar shows it in its side’s mark, its pink on its lights; its edge arrow warns through its tell, not while stunned', () => {
  const sim = quiet();
  const drone = sim.spawnEnemy('pulsedrone', new Vector3(0, 0, -300));
  const out = createBlips();
  const n = radarBlips(sim, { position: sim.player.flight.position, quaternion: sim.player.flight.quaternion }, [], out);
  const mark = markOf(drone, sim);
  const blip = out.slice(0, n).find((b) => b.shape === mark.shape && b.color === mark.color);
  assert.ok(blip, 'its side’s mark');
  assert.equal(drone.palette.glow, TYPE_COLORS.pink.hex);
  drone.ai.pulse = STATS.pulse.tell;
  assert.equal(dangerous(drone), false, 'held a tell off: no tell');
  drone.ai.pulse = STATS.pulse.tell / 2;
  assert.equal(dangerous(drone), true, 'glowing: about to pulse');
  drone.stun = 2;
  assert.equal(dangerous(drone), false, 'stunned mid-tell: its clock stopped, it cannot pulse');
});
