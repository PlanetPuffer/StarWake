// A boss fought in stages (the warship bosses design, §4): the Carrier's deck guns guard its hull first and its bays next,
// the Dreadnought's slabs of armour and then its racks. Every other boss is guarded by its roles' guards from first to last.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ROLE_STATS, targetable } from '../src/sim/ai.js';
import { BOSS_ARMOR, BOSS_FORMS, BOSS_PHASES, GUARD_TEARS, bossForm, bossPhase, isShut, shipGap } from '../src/sim/boss.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { SEAL_TIME } from '../src/sim/staying.js';
import { bossStats, guardsNow, isGuarded } from '../src/sim/stages.js';
import { closedWord } from '../src/ui/hud.js';
import { bossSoak } from './curvekit.js';
import { DT, arena, controls, landed, openDoors, openSpace, run } from './simkit.js';

const STAGED = { carrier: ['deckgun', 'hangar'], dreadnought: ['slab', 'rack'] };
const ONE_HULL = ['organ', 'barge']; // a boss with a form for how deep it is met, though none of its parts is a guard
const FORWARD = new Vector3(0, 0, -1);
const ofType = (events, type) => events.filter((e) => e.type === type);

/** `role` alone in open space and all of it asleep, the player far off beside it, with `loadout` and `opts` (see arena). */
function staged(role, loadout = {}, opts = {}) {
  const sim = openSpace(arena(loadout, {}, 3, opts));
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -250), role));
  for (const e of sim.enemies) e.stun = 1000;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  const [first, second] = (STAGED[role] ?? []).map((kind) => boss.parts.filter((p) => p.role === kind));
  return { sim, boss, first, second };
}

/** One shot of the player's, `damage`, landing on `ship` where it is, and what it brought. */
function hit(sim, ship, damage) {
  const at = ship.flight.position.clone();
  sim.projectiles.spawn({ pos: at.clone().addScaledVector(FORWARD, -0.5), vel: FORWARD.clone().multiplyScalar(60), damage, owner: 'player', life: 1, radius: 0.6 });
  return run(sim, 2 * DT, () => controls(sim));
}

/** Break `part` as the player: a last hit on a hull of 1. */
function breakPart(sim, part) {
  part.dmg.shield = 0;
  part.dmg.hull = 1;
  return hit(sim, part, 50);
}

/** Bring `boss` to its hull's `share` by the player's fire. */
function bringTo(sim, boss, share) {
  boss.dmg.shield = 0;
  boss.dmg.hull = share * boss.dmg.hullMax + 0.01;
  return hit(sim, boss, 10);
}

/** A spot clear of `boss`'s hull and of its `part`, and within `reach` of both and of no other part of its. */
function besideBoth(boss, part, reach) {
  const at = new Vector3();
  for (let k = 0; k < 40000; k++) {
    const y = 1 - (2 * (k % 400) + 1) / 400, turn = k * 2.4, off = part.radius + 2 + (k % 7) * 0.5;
    at.set(Math.cos(turn) * Math.sqrt(1 - y * y), y, Math.sin(turn) * Math.sqrt(1 - y * y)).multiplyScalar(off).add(part.flight.position);
    const gaps = [shipGap(boss, at, 1), shipGap(part, at, 1)];
    if (Math.min(...gaps) > 1 && Math.max(...gaps) < reach && boss.parts.every((p) => p === part || shipGap(p, at, 1) > reach + 2)) return at;
  }
  return assert.fail('nowhere touches both');
}

const near = (a, b, label) => assert.ok(Math.abs(a - b) < 1e-6, `${label}: ${a}, not ${b}`);

test('a boss flies the last of its forms from its sector or before; one without any has none', () => {
  const forms = { carrier: [{ from: 1, hull: 1 }, { from: 4, hull: 2 }, { from: 8, hull: 3 }] };
  assert.deepEqual([0, 1, 3, 4, 7, 8, 40].map((s) => bossForm('carrier', s, forms).hull), [1, 1, 1, 2, 2, 3, 3]);
  for (const role of Object.keys(BOSS_PHASES)) assert.equal(bossForm(role, 5) !== null, role in STAGED || ONE_HULL.includes(role), role);
  for (const [role, forms] of Object.entries(BOSS_FORMS)) {
    assert.equal(forms[0].from, 1, role);
    for (const key of ['hull', 'knee', 'free']) assert.equal(ROLE_STATS[role][key], undefined, `${role}'s ${key} is its form's alone`);
    assert.equal(bossStats(role, 1).hull, forms[0].hull);
  }
});

for (const [role, kinds] of Object.entries(STAGED)) {
  test(`the ${role}'s ${kinds[0]}s guard its first stage, its ${kinds[1]}s its second, and nothing its last`, () => {
    const { sim, boss, first, second } = staged(role);
    assert.deepEqual(BOSS_PHASES[role].map((p) => p.at), [1, 0.65, 0.3]);
    assert.ok(first.length > 1 && second.length > 1);
    assert.deepEqual(guardsNow(boss), first);
    bringTo(sim, boss, 0.65);
    assert.equal(boss.phase, 2);
    assert.deepEqual(guardsNow(boss), second);
    run(sim, SEAL_TIME + 0.1, () => controls(sim));
    bringTo(sim, boss, 0.3);
    assert.equal(boss.phase, 3);
    assert.equal(isGuarded(boss), false);
  });

  test(`the ${role}'s ${kinds[1]}s are shut until its second stage: they take nothing, do nothing and are nothing to go for`, () => {
    const { sim, boss, second } = staged(role);
    const [part] = second;
    for (const p of second) { p.stun = 0; p.ai.timer = 0; }
    boss.ai.course.run = true;
    assert.ok(isShut(part) && !targetable(part));
    const was = { hull: part.dmg.hull, shield: part.dmg.shield }, before = boss.dmg.shield;
    hit(sim, part, 20);
    assert.deepEqual({ hull: part.dmg.hull, shield: part.dmg.shield }, was);
    near(before - boss.dmg.shield, 20, 'the shot landed on the hull it is shut into');
    const ev = run(sim, 2, () => controls(sim));
    assert.equal(ofType(ev, 'scramble').length, 0);
    assert.equal(sim.enemies.some((e) => e.carrier === boss.id), false);
    bringTo(sim, boss, 0.65);
    assert.ok(!isShut(part) && targetable(part));
    hit(sim, part, 20);
    assert.ok(part.dmg.shield < was.shield, 'open, it takes what hits it');
  });

  test(`what is left of the ${role}'s ${kinds[0]}s goes at the mark: it tears nothing off the hull and pays`, () => {
    const { sim, boss, first, second } = staged(role);
    breakPart(sim, first[0]);
    run(sim, SEAL_TIME, () => controls(sim));
    const score = sim.score;
    const ev = bringTo(sim, boss, 0.65);
    assert.ok(first.every((p) => !p.alive) && second.every((p) => p.alive));
    const kills = ofType(ev, 'kill').filter((k) => k.role === kinds[0]);
    assert.equal(kills.length, first.length - 1);
    assert.ok(kills.every((k) => k.points > 0));
    assert.ok(sim.score > score);
    near(boss.dmg.hull, 0.65 * boss.dmg.hullMax, 'held at its mark');
    assert.equal(boss.dmg.staying.torn, 0);
  });

  test(`each stage's guards of the ${role} tear 12% of the hull between them`, () => {
    const { sim, boss, first, second } = staged(role);
    boss.dmg.shield = 0;
    for (const p of first) {
      const was = boss.dmg.hull;
      breakPart(sim, p);
      near(was - boss.dmg.hull, (GUARD_TEARS / first.length) * boss.dmg.hullMax, `a ${p.role}`);
    }
    assert.equal(isGuarded(boss), false, 'all broken before the mark, nothing guards it');
    bringTo(sim, boss, 0.65);
    run(sim, SEAL_TIME + 0.1, () => controls(sim));
    for (const p of second) {
      const was = boss.dmg.hull;
      breakPart(sim, p);
      near(was - boss.dmg.hull, (GUARD_TEARS / second.length) * boss.dmg.hullMax, `a ${p.role}`);
    }
  });

  test(`the ${role}'s armour is counted after the hardening, and not on its shield`, () => {
    const { sim, boss, first } = staged(role);
    const shield = boss.dmg.shield;
    hit(sim, boss, 20);
    near(shield - boss.dmg.shield, 20, 'its shield takes it whole');
    const lose = (guards) => {
      for (const p of first) p.alive = guards;
      boss.dmg.shield = 0;
      boss.dmg.hull = boss.dmg.hullMax;
      Object.assign(boss.dmg.staying, { heat: 0, spare: 0 });
      hit(sim, boss, 200); // far past its knee
      return boss.dmg.hullMax - boss.dmg.hull;
    };
    const guarded = lose(true), bare = lose(false);
    assert.ok(bare < 199, `hardened: ${bare}`);
    near(guarded, BOSS_ARMOR * bare, 'the hardened hit, then the armour');
  });
}

test('a shut bay your aim rests on is not picked and says SHUT; the hull you held gives way to it', () => {
  const { sim, boss, second: [bay] } = staged('carrier');
  const f = sim.player.flight, out = bay.mount.up.clone().add(new Vector3(0, 0.6, 0)).normalize(); // from over its flank
  const point = (at, seconds) => run(sim, seconds, () => {
    f.position.copy(bay.flight.position).addScaledVector(out, 150);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, at.clone().sub(f.position).normalize());
    return controls(sim);
  });
  const beside = boss.flight.position.clone().lerp(bay.flight.position, -0.2);
  point(beside, 0.5);
  assert.equal(sim.player.target, boss, 'its hull, held');
  point(bay.flight.position, 1);
  assert.equal(sim.player.target, null);
  assert.equal(sim.player.closed, bay);
  assert.equal(closedWord(sim.player.why, bay), 'SHUT');
  point(beside, 0.5);
  assert.equal(sim.player.closed, null);
  assert.ok(sim.player.target, 'looking away, something open again');
  bringTo(sim, boss, 0.65);
  point(bay.flight.position, 1);
  assert.equal(sim.player.target, bay, 'open, it is picked');
});

test('a beam\'s core is not seen through its shut bow, so nothing there says SHUT', () => {
  const { sim, boss } = staged('dreadnought'), core = boss.parts.find((p) => p.role === 'core'), f = sim.player.flight;
  const point = () => run(sim, 1, () => {
    f.position.copy(core.flight.position).addScaledVector(new Vector3(1, 0, 0).applyQuaternion(boss.flight.quaternion), 300);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, core.flight.position.clone().sub(f.position).normalize());
    return controls(sim);
  });
  point();
  assert.equal(sim.player.closed, null);
  assert.notEqual(sim.player.target, core);
  bringTo(sim, boss, 0.3);
  point();
  assert.equal(sim.player.target, core, 'bare, it is picked');
});

test('the bracket stays on a ship you hold in front of a shut bay', () => {
  const { sim, boss, second: [bay] } = staged('carrier');
  const f = sim.player.flight, out = bay.mount.up.clone().add(new Vector3(0, 0.6, 0)).normalize();
  const dart = landed(sim.spawnEnemy('dart', new Vector3()));
  const ahead = (seconds, off) => run(sim, seconds, () => {
    f.position.copy(bay.flight.position).addScaledVector(out, 150);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, out.clone().negate());
    dart.stun = 1000;
    dart.flight.velocity.set(0, 0, 0);
    dart.flight.position.copy(f.position).addScaledVector(out, -70);
    dart.flight.position.y += off;
    return controls(sim);
  });
  ahead(0.5, 0);
  assert.equal(sim.player.target, dart, 'the set-up');
  ahead(1, 9); // a little off your line, which meets the bay
  assert.equal(sim.player.target, dart);
  assert.ok(isShut(bay) && boss.alive);
});

for (const role of Object.keys(STAGED)) {
  test(`an EMP does nothing to what is shut into the ${role}`, () => {
    const { sim, second: [part] } = staged(role, { secondaries: [{ id: 'emp', level: 1 }] });
    part.stun = 0;
    const shield = part.dmg.shield;
    assert.ok(shield > 0);
    sim.player.flight.position.copy(part.flight.position).addScaledVector(part.mount.up, 40);
    const ev = run(sim, 0.1, () => controls(sim, { secondary: true }));
    assert.ok(ofType(ev, 'emp').length > 0);
    assert.deepEqual([part.dmg.shield, part.stun], [shield, 0]);
  });

  test(`acid on what is shut into the ${role} sets its hull burning, as on the hull`, () => {
    const { sim, boss, second: [part] } = staged(role, { primary: { id: 'acidsprayer', level: 1 } });
    boss.dmg.shield = 0;
    boss.dmg.regenTimer = 1e9;
    const pos = part.flight.position.clone().addScaledVector(FORWARD, -0.5);
    sim.projectiles.spawn({ kind: 'spray', pos, vel: FORWARD.clone().multiplyScalar(60), damage: 5, damageKind: 'acid', owner: 'player', life: 1, radius: 0.6 });
    run(sim, 2 * DT, () => controls(sim));
    assert.ok(boss.burn && !part.burn);
  });

  test(`a ram prow strikes the ${role} once where it touches its hull and what is shut into it`, () => {
    const ship = shipStats({ ...startingProgress(1e9), side: 'hegemony', ranks: { hegemony: 6 } });
    const { sim, boss, second: [part] } = staged(role, { abilities: { hegemony: { id: 'ramprow', level: 1 } } }, { ship });
    const at = besideBoth(boss, part, sim.player.radius * 0.8 + 1);
    const ev = run(sim, 0.3, (i) => {
      sim.player.flight.position.copy(at);
      sim.player.flight.velocity.set(0, 0, 0);
      return controls(sim, { ability: i === 2, boost: true, throttle: 1 });
    });
    assert.deepEqual(ofType(ev, 'ram').map((e) => e.id), [boss.id]);
  });
}

for (const [role, [first, second]] of Object.entries(STAGED)) {
  test(`the ${role} pays the same whether its guards are broken or fall at its marks`, () => {
    const paid = (broken) => {
      const { sim, boss } = staged(role);
      const score = sim.score;
      const to = (share, guards) => {
        if (broken) for (const p of boss.parts.filter((q) => q.role === guards)) breakPart(sim, p);
        bringTo(sim, boss, share);
        run(sim, SEAL_TIME + 0.1, () => controls(sim));
      };
      to(0.65, first);
      to(0.3, second);
      assert.ok(boss.parts.filter((p) => [first, second].includes(p.role)).every((p) => !p.alive));
      return sim.score - score;
    };
    const broken = paid(true);
    assert.ok(broken > 0);
    assert.equal(paid(false), broken);
  });
}

test("the Dreadnought's turrets, no guards, fire on through its stages and faster in its last", () => {
  const { sim, boss } = staged('dreadnought');
  const turrets = boss.parts.filter((p) => p.role === 'turret');
  assert.ok(turrets.every((t) => t.mount.stage === null));
  const shots = (seconds) => {
    for (const t of turrets) t.stun = 0;
    const ev = run(sim, seconds, () => {
      sim.player.flight.position.copy(boss.flight.position).y += 150; // over it as it flies
      sim.player.flight.velocity.set(0, 0, 0);
      return controls(sim);
    });
    return ofType(ev, 'shot').filter((s) => s.owner === 'enemy').length;
  };
  shots(3); // round on you
  const slow = shots(9);
  bringTo(sim, boss, 0.65);
  run(sim, SEAL_TIME + 0.1, () => controls(sim));
  bringTo(sim, boss, 0.3);
  assert.ok(turrets.every((t) => t.alive));
  const fast = shots(9);
  assert.ok(slow > 0 && fast > 1.5 * slow, `${slow} shots, then ${fast}`);
});

test('a hull stopped at a mark is in the next stage, whatever its size', () => {
  for (const at of [0.65, 0.3]) for (let full = 1000; full < 6000; full++) {
    const want = at === 0.65 ? 2 : 3;
    if (bossPhase('carrier', at * full, full) !== want) assert.fail(`${at} of ${full}`);
  }
  assert.equal(bossPhase('carrier', 0.651 * 3243, 3243), 1);
});

test('every other boss is guarded by the same parts from first to last, and armoured before its shield', () => {
  for (const role of Object.keys(BOSS_PHASES)) {
    if (role in STAGED) continue;
    const { sim, boss } = staged(role), guards = boss.parts.filter((p) => ROLE_STATS[p.role].guard);
    openDoors(boss);
    if (!ONE_HULL.includes(role)) assert.equal(boss.form, undefined, role);
    if (role !== 'greatgate') assert.ok(boss.parts.every((p) => !isShut(p)), role); // (what of a Gate lies under its hoods and its door is its stage's: gate.test.js)
    for (const phase of [1, 2, 3]) {
      boss.phase = phase;
      assert.deepEqual(guardsNow(boss), guards, `${role}, phase ${phase}`);
    }
    if (role === 'ironmaw') {
      boss.phase = 1;
      const was = boss.dmg.shield;
      hit(sim, boss, 20);
      near(was - boss.dmg.shield, 20 * BOSS_ARMOR, 'its shield too');
    }
  }
});

test("the model reads a staged boss's hull and knee from its form at the sector", () => {
  const was = BOSS_FORMS.carrier;
  const before = [1, 6].map((s) => bossSoak(s).work);
  try {
    BOSS_FORMS.carrier = [was[0], { ...was[0], from: 6, hull: was[0].hull * 3 }];
    const after = [1, 6].map((s) => bossSoak(s).work);
    near(after[0], before[0], 'sector 1');
    assert.ok(after[1] > before[1] * 1.05, `sector 6: ${before[1]}, then ${after[1]}`);
  } finally {
    BOSS_FORMS.carrier = was;
  }
});
