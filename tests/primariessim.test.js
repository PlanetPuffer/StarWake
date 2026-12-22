// The new primaries in the sim (docs/superpowers/specs/2026-12-07-new-primaries-design.md §8), shared by their PRs.
// PR 1: the Needle gun's darts (§2), yours and a kit's (§6): each remembers the target its shooter had when it fired and
// curves toward it, a little, while it lies near the dart's heading.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { DT, arena, controls, landed } from './simkit.js';

const DEG = Math.PI / 180;
const NEEDLE = statsFor('needlegun', 1);
const KIT = Object.freeze({ primary: 'needlegun', secondaries: ['mines'], module: 'repair', shield: 'standard', level: 1 });

/** A gunboat held still `ahead` straight ahead of the player (-Z), stunned so it neither moves nor fires. */
function sitting(sim, ahead = 300) {
  const e = landed(sim.spawnEnemy('gunboat', new Vector3(0, 0, -ahead)));
  e.stun = 100;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.dmg.shield = e.dmg.shieldMax = 0;
  const at = e.flight.position.clone();
  const hold = () => { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); };
  return { e, hold };
}

/** One dart of the player's from 20 ahead of them, `off` radians to the right of the line to `e`, aimed at `target`. */
function dart(sim, target, off) {
  const dir = new Vector3(Math.sin(off), 0, -Math.cos(off));
  sim.projectiles.spawn({
    pos: new Vector3(0, 0, -20), vel: dir.multiplyScalar(NEEDLE.speed), damage: 10, owner: 'player', life: NEEDLE.range / NEEDLE.speed,
    radius: 0.6, kind: 'needle', damageKind: 'kinetic', target, turn: NEEDLE.turn, seek: NEEDLE.seekCone * DEG,
  });
  let b = null;
  sim.projectiles.forEachActive((s) => { if (s.kind === 'needle') b = s; });
  return b;
}

/** Step `seconds`, holding `hold` and calling `each` before each step (firing your primary with `fire`); returns every event. */
function fly(sim, seconds, hold = () => {}, each = () => {}, fire = false) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    each(i);
    sim.step(DT, controls(sim, { fire }));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('a dart fired off its target\'s line curves onto it and hits; the same dart with no target flies by', () => {
  for (const [target, hits] of [[true, true], [false, false]]) {
    const sim = arena(), { e, hold } = sitting(sim);
    dart(sim, target ? e : null, 6 * DEG);
    fly(sim, 0.8, hold);
    assert.equal(e.dmg.hull < 1e6, hits, target ? 'the homing dart missed' : 'the straight dart hit');
  }
});

test('a dart turns by at most its turn a second, at its own speed, and never toward a target outside its cone', () => {
  const sim = arena(), { e, hold } = sitting(sim);
  const b = dart(sim, e, 6 * DEG), speed = b.vel.length(), last = b.vel.clone();
  let most = 0;
  fly(sim, 0.4, hold, () => {
    if (!b.active) return;
    most = Math.max(most, last.angleTo(b.vel));
    assert.ok(Math.abs(b.vel.length() - speed) < 1e-6, 'its speed kept');
    last.copy(b.vel);
  });
  assert.ok(most > 0, 'it turned');
  assert.ok(most <= NEEDLE.turn * DT + 1e-9, `${(most / DT).toFixed(3)} rad/s`);

  const wide = arena(), w = sitting(wide);
  const out = dart(wide, w.e, (NEEDLE.seekCone + 5) * DEG), heading = out.vel.clone();
  fly(wide, 0.3, w.hold);
  assert.ok(out.vel.angleTo(heading) < 1e-9, 'it turned toward a target outside its cone');
  assert.equal(out.target, null, 'a target outside its cone is dropped for good');
});

test('a dart whose target dies flies on straight', () => {
  const sim = arena(), { e, hold } = sitting(sim);
  const b = dart(sim, e, 6 * DEG);
  fly(sim, 0.1, hold);
  e.alive = false;
  const heading = b.vel.clone();
  fly(sim, 0.2, hold);
  assert.ok(b.vel.angleTo(heading) < 1e-9);
  assert.equal(b.target, null);
});

test('your Needle gun fires darts that carry your target and land on it, two runs of a seed alike, none on your side', () => {
  const once = () => {
    const sim = arena({ primary: { id: 'needlegun', level: 1 } });
    sim.invincible = false;
    const you = sim.player.dmg;
    you.hull = you.hullMax = 1e6;
    const [mate] = landed(sim.callWing({ elite: false }));
    mate.dmg.hull = mate.dmg.hullMax = 1e6;
    const { e, hold } = sitting(sim, 250);
    // a ship moved across your nose (held stunned, so nothing but your darts fires): the darts' target is the aim's
    const carried = new Set();
    const events = fly(sim, 1.5, () => {}, (i) => {
      e.flight.position.set(Math.sin(i * DT * 2) * 25, 0, -250);
      sim.projectiles.forEachActive((s) => { if (s.kind === 'needle' && s.owner === 'player') carried.add(s.target); });
    }, true);
    return { sim, e, carried, events, mate };
  };
  const a = once(), b = once();
  assert.ok(a.carried.has(a.e), 'no dart carried your target');
  assert.ok(a.e.dmg.hull < 1e6, 'no dart landed');
  assert.ok(a.events.some((ev) => ev.type === 'shot' && ev.weapon === 'needlegun'));
  const digest = (r) => r.events.map((ev) => `${ev.type} ${ev.pos ? ev.pos.toArray().join(',') : ''}`).join('|') + r.e.dmg.hull;
  assert.equal(digest(a), digest(b), 'two runs of one seed differ');
  assert.ok(!a.events.some((ev) => ev.type === 'playerHit'), 'a dart hurt you');
  assert.equal(a.sim.player.dmg.hull, 1e6, 'a dart hurt you');
  assert.equal(a.mate.dmg.hull, 1e6, 'a dart hurt your wingman');
});

test("an enemy's Needle darts carry its prey (you), a wingman's its foe, and steer to them", () => {
  const sim = arena();
  const f = sim.player.flight;
  const at = f.position.clone().add(new Vector3(0, 0, -200));
  const e = landed(sim.spawnEnemy('dart', at.clone()));
  e.elite = true;
  sim.armKit(e, KIT);
  e.dmg.hull = e.dmg.hullMax = 1e6;
  const [w] = landed(sim.callWing({ kit: KIT }));
  const owners = { enemy: new Set(), wing: new Set() };
  fly(sim, 4, () => {
    f.velocity.set(0, 0, 0);
    e.flight.position.copy(at);
    e.flight.velocity.set(0, 0, 0);
    e.flight.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), f.position.clone().sub(at).normalize());
  }, () => {
    sim.projectiles.forEachActive((s) => { if (s.kind === 'needle' && owners[s.owner]) owners[s.owner].add(s.target); });
  });
  assert.ok(owners.enemy.has(sim.player), "the enemy's darts never carried you");
  assert.ok(owners.wing.has(e), "the wingman's darts never carried its foe");
  assert.ok(!owners.wing.has(sim.player) && !owners.wing.has(w) && !owners.enemy.has(e), 'a dart carried its own side');
});

test('a mirror plate turns a dart back with no homing', () => {
  const sim = arena();
  sim.invincible = false;
  const at = new Vector3(0, 0, -100), face = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, 0, 1));
  const plate = landed(sim.spawnEnemy('reflector', at.clone(), face));
  const hold = () => { plate.flight.position.copy(at); plate.flight.velocity.set(0, 0, 0); plate.flight.quaternion.copy(face); };
  const b = dart(sim, plate, 0);
  let turned = false, kept = null;
  fly(sim, 0.4, hold, () => {
    if (!turned && b.active && b.owner === 'enemy') { turned = true; kept = b.target; } // the step it turned: before its own step could drop it
  });
  assert.ok(turned, 'the dart was not turned');
  assert.equal(kept, null, 'a turned dart still carries its target');
});

test("the Needle gun's look: thin silver darts, the enemy's and the wing's in their own colours, a white muzzle flash", async () => {
  const { boltShape, muzzleColor } = await import('../src/render/effects.js');
  const mine = boltShape('needle', 'player'), enemy = boltShape('needle', 'enemy'), wing = boltShape('needle', 'wing');
  assert.notEqual(mine, boltShape('bolt', 'player'));
  assert.ok(mine.scale[2] / mine.scale[0] >= 10, 'a needle: long and thin');
  assert.notEqual(enemy.color.getHex(), mine.color.getHex(), "an enemy's dart in the enemy colour");
  assert.notEqual(wing.color.getHex(), mine.color.getHex(), "a wingman's dart in the ally colour");
  assert.deepEqual(enemy.scale, mine.scale);
  assert.ok(muzzleColor('player', 'needlegun').r > 0.9 && muzzleColor('player', 'needlegun').b > 0.9, 'a white flash');
});

test("a wingman's darts hit as hard as its kit's budget allows by its pilot's aim: an elite's uncut, a mate's cut by their stray", async () => {
  const { pilotFlying } = await import('../src/sim/pilots.js');
  const { createFlying } = await import('../src/sim/wing.js');
  const { KIT_HOMING_ALLY } = await import('../src/sim/kits.js');
  const dartOf = (accuracy) => {
    const sim = arena();
    const e = landed(sim.spawnEnemy('gunboat', sim.player.flight.position.clone().add(new Vector3(0, 0, -250))));
    e.stun = 100;
    e.dmg.hull = e.dmg.hullMax = 1e6;
    const [w] = landed(sim.callWing({ kit: KIT }));
    if (accuracy !== null) {
      const traits = { accuracy, aggression: 1, nerve: 1, reflexes: 1 };
      w.pilot = { id: 'm', broke: false, breakT: 0 };
      w.flying = createFlying({ traits, habit: 'stubborn' }, pilotFlying, null);
    }
    let damage = null;
    for (let i = 0; i < 600 && damage === null; i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      sim.projectiles.forEachActive((s) => { if (s.kind === 'needle' && s.owner === 'wing' && damage === null) damage = s.damage; });
    }
    assert.ok(damage !== null, `no dart at accuracy ${accuracy}`);
    return damage;
  };
  const elite = dartOf(null);
  assert.ok(Math.abs(dartOf(1) - elite) < 1e-9, 'a pilot of perfect aim: no cut');
  const stray = pilotFlying({ accuracy: 0.4, aggression: 1, nerve: 1, reflexes: 1 }).spread - 1;
  assert.ok(Math.abs(dartOf(0.4) * (1 + KIT_HOMING_ALLY.needlegun * stray ** 2) - elite) < 1e-9);
});

test("a dart drops a target whose id is no longer the one it fired at (a recycled ship), and a reused slot carries none", () => {
  const sim = arena(), { e, hold } = sitting(sim);
  const b = dart(sim, e, 6 * DEG);
  fly(sim, 0.05, hold);
  assert.equal(b.target, e, 'it lost its target too soon');
  e.id += 100000; // the same object, now another ship
  const heading = b.vel.clone();
  fly(sim, 0.1, hold);
  assert.equal(b.target, null, 'it kept a recycled target');
  assert.ok(b.vel.angleTo(heading) < 1e-9, 'it turned toward a recycled target');

  const again = arena(), s2 = sitting(again);
  const d = dart(again, s2.e, 6 * DEG);
  fly(again, 1.2, s2.hold); // it hits or runs out: its slot freed
  assert.ok(!d.active && d.target === null, 'a spent dart keeps its target');
  again.projectiles.spawn({ pos: new Vector3(0, 0, -20), vel: new Vector3(0, 0, -400), damage: 1, owner: 'player', life: 1, radius: 0.6, kind: 'bolt' });
  let plain = null;
  again.projectiles.forEachActive((s) => { if (s.kind === 'bolt') plain = s; });
  assert.equal(plain.target, null);
  assert.equal(plain.turn, 0);
});
