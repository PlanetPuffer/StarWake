// The scavenger (docs/superpowers/specs/2026-11-26-small-machines-design.md, PR 2): a small machine that hunts drops
// and small wreckage, its intake (the Ironmaw's, on the Maelstrom's well) dragging them into its maw, and spits what it
// has chewed back as shrapnel (the Ironmaw's spit). Its death spills its hoard, once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { ROLE_STATS, SCAVENGE_RANGE, SCAVENGER_SPEW, SCAVENGER_STAND, spewCount, spitTell } from '../src/sim/ai.js';
import { mawOf } from '../src/sim/boss.js';
import { forwardOf } from '../src/sim/flight.js';
import { ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { WAVE_WEIGHT, extraGroup, planWave, planWaves, roleMix } from '../src/sim/run.js';
import { CHIP_CREDITS, POINTS, createSim } from '../src/sim/world.js';
import { createHulk } from '../src/sim/wreck.js';
import { TYPE_COLORS, typeColor } from '../src/gen/palettes.js';
import { ROLE_RADIUS } from '../src/gen/shipplan.js';
import { RAIDER_SIDES, planSideShip } from '../src/gen/sidekits.js';
import { dangerous } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { markOf } from '../src/ui/sidemarks.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT, arena, controls } from './simkit.js';

const STATS = ROLE_STATS.scavenger;
const DEG = Math.PI / 180;
const share = (mix, role) => mix.find(([r]) => r === role)?.[1] ?? 0;
const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

/** A quiet arena with the player held at the origin, facing -Z. */
function quiet() {
  const sim = arena();
  sim.player.flight.position.set(0, 0, 0);
  return sim;
}

/** Step `seconds` with the player held still at `at`; every event. */
function steps(sim, seconds, at = new Vector3(), each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each(i);
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const live = (sim) => sim.pickups.filter((p) => p.alive);
const spits = (events, e) => events.filter((v) => v.type === 'spew' && v.id === e.id);

test("the scavenger's numbers: armoured, 90 hull and no shield, 220 points; the shared intake and spit, its own clock", () => {
  assert.equal(STATS.class, 'armoured');
  assert.deepEqual([STATS.hull, STATS.shield], [90, 0]);
  assert.equal(POINTS.scavenger, 220);
  const { cone, ...well } = STATS.well;
  assert.deepEqual(well, { strength: 6, core: 20, reach: 220, swirl: 0, bend: 0, at: 'maw', pulse: null, drift: 60, bite: 8, most: 6, hold: 6 });
  assert.ok(near(cone, 60 * DEG));
  const { cone: spitCone, fan, ...spew } = STATS.spew;
  assert.deepEqual(spew, { reach: 260, count: 4, chew: 2, most: 8, speed: 300, damage: 6, life: 1.2, tell: 0.8 });
  assert.ok(near(spitCone, 45 * DEG) && near(fan, 6 * DEG));
  assert.ok(Object.isFrozen(STATS.well) && Object.isFrozen(STATS.spew));
  assert.ok(STATS.well.strength < 0.2 * 40, "a nudge on the player, far under a stock ship's thrust");
  assert.deepEqual([SCAVENGER_SPEW, SCAVENGE_RANGE, SCAVENGER_STAND], [4, 600, 250]);
});

test('it hunts the nearest drop within its range, nose first, and takes it into its hoard', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -500));
  const first = sim.addPickup('credits', new Vector3(200, 0, -650), new Vector3());
  const next = sim.addPickup('hull', new Vector3(-350, 0, -800), new Vector3());
  const beyond = sim.addPickup('credits', new Vector3(0, 0, -1500), new Vector3());
  const events = steps(sim, 12);
  assert.equal(first.alive, false, 'the nearest taken');
  assert.equal(next.alive, false, 'then the next');
  assert.ok(beyond.alive, 'one past its range left be');
  assert.deepEqual(e.ai.hoard.map((h) => h.kind), ['credits', 'hull'], 'nearest first');
  assert.equal(events.filter((v) => v.type === 'chew' && v.id === e.id).length, 2);
});

test('it hunts a small wreck hulk and chews it up; one bigger than its most it leaves be', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -500));
  const hulk = (pos, radius) => {
    const h = createHulk({ pos, vel: new Vector3(), radius, life: 100 });
    sim.wreckHulks.push(h);
    return h;
  };
  const big = hulk(new Vector3(-150, 0, -560), 12);
  const small = hulk(new Vector3(250, 0, -600), 4);
  sim.obstacleGrid.insert(big, big.pos, big.radius);
  sim.obstacleGrid.insert(small, small.pos, small.radius);
  const bigAt = big.pos.clone();
  const events = steps(sim, 12);
  assert.equal(small.alive, false, 'the small hulk chewed');
  assert.ok(big.alive && big.pos.distanceTo(bigAt) < 1e-9, 'the big one left be');
  assert.ok(e.ai.chewed >= 1 || spits(events, e).some((s) => s.count > STATS.spew.count), 'chewed: its next spit is the bigger');
  assert.deepEqual(e.ai.hoard, [], 'a hulk is chewed, not hoarded');
});

test('with nothing to hunt it keeps 250 off the player, nose on them, spitting every 4 s while they are in its reach and cone', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -500));
  const events = steps(sim, 16);
  const d = e.flight.position.length();
  assert.ok(d > SCAVENGER_STAND - 25 && d < SCAVENGER_STAND + 10, `stands off: ${d.toFixed(0)}`);
  const nose = forwardOf(e.flight.quaternion, new Vector3());
  assert.ok(nose.angleTo(e.flight.position.clone().negate()) < 10 * DEG, 'nose on the player');
  const s = spits(events, e);
  assert.ok(s.length >= 2, `spits ${s.length}`);
  assert.equal(s[0].count, STATS.spew.count, 'nothing chewed: its base count');
  const again = steps(sim, 3 * SCAVENGER_SPEW + 0.1);
  assert.equal(spits(again, e).length, 3, 'one every SCAVENGER_SPEW');
});

test('its spit has a tell: through the last spew.tell of its clock its edge arrow warns, up to the spit; stunned, none', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -240));
  e.ai.spew = STATS.spew.tell + 0.5;
  assert.equal(spitTell(e), 0);
  assert.equal(dangerous(e), false, 'its clock short of its tell: no warning');
  const warned = [];
  const s = spits(steps(sim, 1.5, new Vector3(), () => warned.push([spitTell(e), dangerous(e)])), e);
  assert.equal(s.length, 1, 'it spat');
  const into = warned.filter(([tell]) => tell > 0);
  assert.ok(into.length >= Math.floor(STATS.spew.tell / DT) - 1, `${into.length} steps of tell`);
  assert.ok(into.every(([, warns]) => warns), 'its arrow warns through its tell');
  assert.ok(into.some(([tell]) => tell > 0.9), 'its tell runs to its spit');
  e.ai.spew = STATS.spew.tell / 2;
  assert.ok(near(spitTell(e), 0.5));
  e.stun = 1;
  assert.equal(spitTell(e), 0);
  assert.equal(dangerous(e), false, 'stunned, it warns of nothing');
  assert.equal(spitTell(sim.spawnEnemy('strafer', new Vector3(0, 0, -400))), 0, 'a role with no spit tell has none');
});

test('out of its cone its spit clock holds no lower than its tell: it warns only of a spit it will send, a whole tell before it', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -240));
  const hold = (q) => () => { e.flight.position.set(0, 0, -240); e.flight.velocity.set(0, 0, 0); e.flight.quaternion.copy(q); };
  e.ai.spew = STATS.spew.tell / 4; // into its tell, as the player slips out of its cone: its nose held away from them
  assert.equal(spits(steps(sim, 0.5, new Vector3(), hold(new Quaternion())), e).length, 0);
  assert.equal(spitTell(e), 0, 'out of its cone, no tell');
  assert.equal(dangerous(e), false);
  let first = null;
  const facing = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI); // its nose on them again
  for (let i = 0; i < 2 / DT && first === null; i++) if (spits(steps(sim, DT, new Vector3(), hold(facing)), e).length) first = (i + 1) * DT;
  assert.ok(first !== null && first >= STATS.spew.tell - 1e-9, `back in its cone, it spat ${first} s on: a whole tell first`);
});

test('a spit spends what it chewed (more bolts for it), but never its hoard', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -240));
  e.ai.hoard.push({ kind: 'credits', item: null, salvage: false }, { kind: 'hull', item: null, salvage: false });
  e.ai.chewed = 3;
  e.ai.spew = 0.1;
  const s = spits(steps(sim, 1), e);
  assert.equal(s.length, 1);
  assert.equal(s[0].count, spewCount(STATS.spew, 3));
  assert.equal(e.ai.chewed, 0, 'spent');
  assert.equal(e.ai.hoard.length, 2, 'its hoard kept');
});

test('its hoard full, it hunts drops no more: it leaves one be and stands off the player', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -500));
  for (let k = 0; k < STATS.well.hold; k++) e.ai.hoard.push({ kind: 'credits', item: null, salvage: false });
  const drop = sim.addPickup('credits', new Vector3(300, 0, -700), new Vector3());
  steps(sim, 12);
  assert.ok(drop.alive, 'left be');
  assert.equal(e.ai.hoard.length, STATS.well.hold);
  assert.ok(Math.abs(e.flight.position.length() - SCAVENGER_STAND) < 25, 'standing off the player');
});

test('kill it and everything it took spills out, once: each chip it took pays once', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -500));
  for (const x of [-60, 0, 60]) sim.addPickup('credits', new Vector3(x, 0, -620), new Vector3());
  steps(sim, 12);
  assert.equal(e.ai.hoard.length, 3, 'it took all three');
  assert.equal(live(sim).length, 0);
  const at = e.flight.position.clone();
  e.dmg.hull = 1;
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, -400, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const death = steps(sim, 0.2);
  assert.equal(e.alive, false);
  const drops = death.filter((v) => v.type === 'drop');
  const ownChip = drops.length === 4 && drops[0].kind === 'credits' ? 1 : 0;
  assert.ok(drops.length === 3 || drops.length === 4, `${drops.length} drops: its hoard and maybe its own`);
  const chips = sim.chips;
  for (let i = 0; i < 900 && live(sim).length; i++) {
    sim.player.flight.position.copy(live(sim)[0].pos);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.equal(live(sim).length, 0, 'gathered');
  assert.equal(sim.chips - chips, (3 + ownChip) * CHIP_CREDITS);
});

test('determinism: a seeded sector-6 fight in a salvage field flies a scavenger the same way, drop for drop and spit for spit', () => {
  const fly = () => {
    const sim = createSim({ seed: 41, environment: 'wrecks', sector: { number: 6, boss: 'carrier', twist: 'salvage' }, tuning: TUNING_DEFAULTS });
    sim.invincible = true;
    const e = sim.spawnEnemy('scavenger', new Vector3(60, 0, -350));
    for (const x of [-80, 40, 160]) sim.addPickup('credits', new Vector3(x, 30, -500), new Vector3()); // wreckage's drops, out past it
    const log = [];
    for (let i = 0; i < 40 / DT; i++) {
      sim.step(DT, controls(sim, { throttle: 0.4, fire: true }));
      for (const v of sim.drainEvents()) {
        if ((v.type === 'chew' || v.type === 'spew') && v.id === e.id) log.push([v.type, Math.round(sim.time * 60), v.pos.toArray().map((x) => x.toFixed(3)).join()]);
        if (v.type === 'drop') log.push(['drop', Math.round(sim.time * 60), v.kind]);
      }
    }
    return { log, hoard: e.ai.hoard.map((h) => h.kind), at: e.flight.position.toArray() };
  };
  const a = fly(), b = fly();
  assert.deepEqual(a, b);
  assert.ok(a.log.some(([type]) => type === 'drop'), 'drops fell');
  assert.ok(a.log.some(([type]) => type === 'chew'), 'it took some');
  assert.ok(a.log.some(([type]) => type === 'spew'), 'it spat');
});

test("the waves: scavengers join the mix from sector 6 at 0.04 (from the heavier raiders), at most one a wave", () => {
  for (let s = 1; s <= 5; s++) assert.equal(share(roleMix(s), 'scavenger'), 0, `sector ${s}`);
  for (const s of [6, 9]) {
    const mix = roleMix(s);
    assert.equal(share(mix, 'scavenger'), 0.04);
    assert.deepEqual(['dart', 'strafer'].map((r) => share(mix, r)), [0.3, 0.2], "the darts' and strafers' room stays the creatures' (see mixShift)");
    assert.ok(near(mix.reduce((n, [, p]) => n + p, 0), 1));
  }
  assert.deepEqual(['minelayer', 'frigate'].map((r) => share(roleMix(6), r)), [0.04, 0.06], 'from the minelayers and frigates (the minelayers give the buzzsaw some too)');
  assert.deepEqual(['minelayer', 'frigate'].map((r) => share(roleMix(5), r)), [0.08, 0.08], 'sector 5 as it was');
  assert.equal(WAVE_WEIGHT.scavenger ?? 1, 1);
  let seen = 0;
  for (let seed = 1; seed <= 400; seed++) {
    for (const wave of planWaves(createRng(seed), 6, 'belt')) {
      const n = wave.filter((g) => g.role === 'scavenger').length;
      assert.ok(n <= 1, `${n} scavengers in a wave`);
      seen += n;
    }
  }
  assert.ok(seen > 20, `scavengers fly: ${seen}`);
  const only = [['scavenger', 1]];
  assert.deepEqual(planWave(createRng(1), only, 3).map((g) => g.role), ['scavenger', 'dart'], 'past its cap, a dart pack');
  assert.equal(extraGroup(createRng(1), only, [{ role: 'scavenger', count: 1 }]).role, 'dart', "a relay's call keeps the cap");
});

test("its look: each side's in its radius, with a glowing maw at its nose and an engine; red", () => {
  for (const side of RAIDER_SIDES) for (let seed = 1; seed <= 20; seed++) {
    const plan = planSideShip(createRng(seed), 'scavenger', side), at = `${side} ${seed}`;
    const [lo, hi] = ROLE_RADIUS.scavenger;
    assert.ok(plan.radius >= lo && plan.radius <= hi, at);
    assert.ok(plan.maw && plan.maw[2] < -0.5 * plan.radius, `${at}: its maw at its nose`);
    assert.ok(plan.parts.some((p) => p.kind === 'maw' && p.material === 'heat'), `${at}: a glowing maw`);
    assert.ok(plan.engines.length >= 1, at);
  }
  assert.deepEqual(ROLE_RADIUS.scavenger, [3.6, 4.4]);
  assert.equal(typeColor('scavenger'), TYPE_COLORS.red);
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -300));
  assert.deepEqual(e.well.at, e.plan.maw, "its well's centre is its maw");
});

test('its Encounters entry: in Machines after the pulse drone, with its tip, its weakness (armour) and where it is found', () => {
  const machines = ENCOUNTER_SECTIONS.find((s) => s.title === 'Machines');
  assert.deepEqual(machines.ids.slice(0, 2), ['pulsedrone', 'scavenger']);
  assert.equal(ENCOUNTER_SECTIONS[0].title, 'Ships', 'Ships stays first');
  const f = encounterFacts('scavenger');
  assert.equal(f.name, 'Scavenger');
  assert.equal(f.section, 'Machines');
  assert.equal(f.description, 'A small machine that sucks up drops and wreckage before you reach them, and spits what it has chewed back at you as shrapnel. Destroy it and everything it took spills out again.');
  assert.match(f.tip, /drops first/);
  assert.deepEqual(f.weaknesses.map((w) => w.layer), ['armoured']);
  assert.deepEqual([f.hull, f.shield, f.points], [90, 0, 220]);
  assert.equal(f.found.from, 6);
  assert.deepEqual(f.found.places, ['Every environment']);
  assert.equal(f.elite, null, 'no kit, no elites');
  assert.equal(f.color, TYPE_COLORS.red);
});

test('the radar shows it in its side’s mark, its red on its lights', () => {
  const sim = quiet();
  const e = sim.spawnEnemy('scavenger', new Vector3(0, 0, -300));
  const out = createBlips();
  const n = radarBlips(sim, { position: sim.player.flight.position, quaternion: sim.player.flight.quaternion }, [], out);
  const mark = markOf(e, sim);
  assert.ok(out.slice(0, n).some((b) => b.shape === mark.shape && b.color === mark.color), 'its side’s mark');
  assert.equal(e.palette.glow, TYPE_COLORS.red.hex);
});
