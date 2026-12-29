// A Ghost's false ghosts (src/sim/ghostfalse.js): that it comes out of the dark as three alike, that the two harm nobody and are
// nothing to be warned of, that the first hit tears one, that no aid says which is which, and what does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { targetable } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { FALSE } from '../src/sim/ghostfalse.js';
import { GUN_TELL, STRIKE } from '../src/sim/ghostfight.js';
import { markOf } from '../src/ui/sidemarks.js';
import { messageFor } from '../src/ui/messages.js';
import { radarBlips } from '../src/ui/radarmodel.js';
import { bossSim } from './bossquarrykit.js';
import { met } from './ghostkit.js';
import { DT, arena, controls, landed, openSpace } from './simkit.js';

const SEEDS = [1, 2, 3, 4, 5, 6];
/** A Ghost `off` you, about to come out of the dark; `then(events, t)` after each step, for `seconds` or until it says false. Yours to see from its first step as three. */
function out({ seed = 1, off = 220, phase = 1, sim: given = null, fly = () => ({ throttle: 0.4 }), masts = true, shield = 0 } = {}) {
  const { sim, boss } = given ?? met({ seed }), f = sim.player.flight, { ai } = boss;
  sim.step(DT, controls(sim));
  boss.phase = ai.phase = phase;
  boss.dmg.hull = [1, 0.55, 0.25][phase - 1] * boss.dmg.hullMax;
  boss.dmg.shield = shield;
  boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), off);
  boss.flight.velocity.set(0, 0, 0);
  if (!masts) for (const p of boss.parts) if (p.role === 'veilmast') { p.dmg.hull = 0; p.alive = false; }
  Object.assign(ai, { mode: masts ? 'dark' : 'hunt', t: masts ? 99 : 1, soft: 0, veil: 0 });
  Object.assign(ai.dark, { turnsIn: true, cold: 9, phase: phase - 1 });
  ai.jump.next = 99;
  const all = [], go = (seconds, then = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      sim.step(DT, controls(sim, fly(sim, boss)));
      const events = sim.drainEvents();
      all.push(...events);
      if (then(events, t) === false) break;
    }
  };
  go(1, () => ai.falses.out.length === 0 && ai.mode !== 'strike');
  return { sim, boss, all, go, falses: ai.falses };
}
const ofGhost = (events, what) => events.filter((e) => e.type === 'ghost' && e.what === what);

test('it comes out of the dark as three, as far from you and turned to you as each other, and is each of the three in turn; from no strike in plain sight', () => {
  const places = new Set();
  for (const seed of SEEDS) {
    const { sim, boss, falses, go } = out({ seed }), f = sim.player.flight;
    assert.equal(falses.out.length, 2, `seed ${seed}`);
    const all = [boss, ...falses.out].map((s) => s.flight.position), apart = all.map((p) => all.reduce((sum, q) => sum + p.distanceTo(q), 0));
    places.add(apart[0] === Math.min(...apart) ? 'middle' : 'end');
    assert.ok(all[1].distanceTo(all[2]) > 60 && all[0].distanceTo(all[1]) > 60, 'three ships, not one');
    go(1.5, () => {
      const [d, ...others] = [boss, ...falses.out].map((s) => s.flight.position.distanceTo(f.position));
      for (const o of others) assert.ok(Math.abs(o - d) < 3, `${others} beside ${d}`);
      const [turned, ...theirs] = [boss, ...falses.out].map((s) => forwardOf(s.flight.quaternion, new Vector3()).angleTo(f.position.clone().sub(s.flight.position)));
      for (const o of theirs) assert.ok(Math.abs(o - turned) < 0.03);
    });
  }
  assert.equal(places.size, 2);
  assert.equal(out({ masts: false }).falses.out.length, 0);
});

test('its warning is longer then, 1.8 s; all three fire their walls, and their bursts, at the same moment and alike', () => {
  const { sim, boss, falses, all, go } = out({ phase: 3 }), from = sim.time, walls = [];
  go(4.5, (events) => {
    const now = ofGhost(events, 'wall');
    if (now.length) walls.push([sim.time - from, now.map((e) => e.id).sort().join()]);
    const shots = events.filter((e) => e.type === 'shot' && e.owner === 'enemy').map((e) => e.id);
    if (falses.out.length === 2) for (const f of falses.out) assert.equal(shots.filter((id) => id === f.id).length, shots.filter((id) => id === boss.id).length);
    if (now.length) assert.equal(sim.falseShots.activeCount, 24 * walls.length, 'twelve shells each');
  });
  assert.equal(walls.length, 2);
  assert.ok(Math.abs(walls[0][0] - FALSE.tell) < 0.1 && Math.abs(walls[1][0] - FALSE.tell - STRIKE.again) < 0.1, `${walls}`);
  for (const [, ids] of walls) assert.equal(ids.split(',').length, 3);
  assert.ok(FALSE.tell > GUN_TELL && all.length > 0);
});

test('what they fire harms nobody, stops at nothing, and is no hit taken: no hurt, no flash, no shield held back', () => {
  let through = 0;
  for (const seed of SEEDS) {
    const { sim, boss, falses, go } = out({ seed, sim: seed % 2 ? null : (() => { const s = bossSim({ boss: 'ghost', seed }); return { sim: s, boss: landed(s.boss) }; })() }), ours = [sim.player, ...sim.wing];
    const waits = new Map(ours.map((s) => [s, Infinity]));
    boss.ai.gun = 99;
    go(FALSE.tell + 2.4, (events) => {
      sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy') sim.projectiles.kill(b); }); // the real one's, none of which is to land
      sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy') sim.ordnance.kill(o); });
      for (const s of ours) s.dmg.shield = Math.min(s.dmg.shield, s.dmg.shieldMax - 1);
      for (const s of ours) assert.ok(s.dmg.regenTimer <= waits.get(s), 'no shield held back');
      for (const s of ours) waits.set(s, s.dmg.regenTimer);
      sim.falseShots?.forEachActive((b) => {
        assert.equal(b.damage, 0);
        for (const s of ours) if (b.pos.distanceTo(s.flight.position) < s.radius + b.radius) through++;
      });
      assert.ok(!events.some((e) => e.type === 'playerHit' || (e.type === 'hit' && ours.some((s) => s.id === e.targetId))), 'no hit');
    });
    assert.ok(falses.times === 1);
  }
  assert.ok(through > 0, 'some did pass through you');
});

test('the first shot that hits one tears it: gone at once, no kill, no pay and no wreck; the other and the real one fly on', () => {
  const { sim, boss, falses, go, all } = out(), [f, other] = falses.out, kills = sim.kills, score = sim.score, hull = boss.dmg.hull;
  sim.projectiles.spawn({ pos: f.flight.position.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, -600, 0).add(f.flight.velocity), damage: 1, owner: 'player', life: 1, radius: 1, source: sim.player.id });
  go(0.2);
  assert.equal(f.alive, false);
  assert.equal(ofGhost(all, 'torn').length, 1);
  assert.deepEqual(falses.out, [other]);
  assert.ok(!sim.enemies.includes(f) && !all.some((e) => e.type === 'explode' || e.type === 'bounty'));
  assert.deepEqual([sim.kills, sim.score, boss.dmg.hull], [kills, score, hull]);
});

test('no aid tells them apart: each a target, one mark on the radar and at the edge, no part of the real one marked, and no sound or word says where it is', () => {
  const { sim, boss, falses, all, go } = out(), three = [boss, ...falses.out];
  for (const s of three) {
    assert.ok(targetable(s));
    assert.equal(markOf(s, sim), markOf(boss, sim));
    assert.deepEqual([s.radius, s.plan], [boss.radius, boss.plan]);
  }
  assert.ok(boss.parts.every((p) => !targetable(p)));
  const blips = Array.from({ length: 40 }, () => ({})), n = radarBlips(sim, { position: sim.player.flight.position, quaternion: sim.player.flight.quaternion }, [], blips), marks = blips.slice(0, n).filter((b) => b.shape === 'diamond');
  assert.equal(marks.length, 3);
  for (const m of marks) assert.deepEqual([m.color, m.ring, m.hollow], [marks[0].color, marks[0].ring, marks[0].hollow]);
  go(0.1);
  const [strike] = ofGhost(all, 'strike');
  assert.match(messageFor(strike, sim).news.text, /^THREE GHOSTS · TWO ARE FALSE/);
  assert.match(messageFor({ ...strike, first: false }, sim).news.text, /^THREE GHOSTS · [A-Z ]+$/);
  assert.equal(messageFor(strike, sim).centre, undefined);
  const middle = three.reduce((sum, s) => sum.add(s.flight.position), new Vector3()).divideScalar(3);
  assert.ok(strike.pos.distanceTo(middle) < 8, 'the word says where the three are');
});

test('its shield is spent on them: none as they show, none back while they fly nor for 5 s after; alone it keeps it', () => {
  const { boss, falses, go } = out({ shield: 150 });
  let gone = null, back = null;
  assert.deepEqual([falses.out.length, boss.dmg.shield], [2, 0]);
  go(16, (events, t) => {
    if (gone === null && falses.out.length === 0) gone = t;
    if (boss.dmg.shield > 0) back = t;
    return back === null;
  });
  assert.ok(gone !== null && back - gone > FALSE.dry - 0.1, `back ${back - gone} s after them`);
  assert.ok(out({ shield: 150, masts: false }).boss.dmg.shield >= 150);
});

test('they go out with its strike and what follows it: never longer than 5 s, never beside it as it overshoots, runs, jumps or is stunned, nor once it is down', () => {
  for (const seed of SEEDS) {
    const { boss, falses, go } = out({ seed });
    let t = 0;
    go(8, () => {
      t += DT;
      if (falses.out.length) assert.ok(t <= FALSE.most + 0.1 && !['over', 'run', 'jump', 'landed', 'fade', 'dark'].includes(boss.ai.mode), `${boss.ai.mode} at ${t}`);
    });
    assert.equal(falses.out.length, 0);
  }
  const { sim, boss, falses, go } = out();
  boss.dmg.shield = 0;
  boss.stun = 1;
  go(2 * DT);
  assert.equal(falses.out.length, 0, 'stunned');
  assert.ok(!sim.enemies.some((e) => e.falseOf));
  const last = out();
  last.boss.dmg.hull = 1;
  last.boss.dmg.staying.marks = [];
  last.sim.projectiles.spawn({ pos: last.boss.flight.position.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, -600, 0).add(last.boss.flight.velocity), damage: 500, owner: 'player', life: 1, radius: 1, source: last.sim.player.id });
  last.go(0.3);
  assert.equal(last.boss.alive, false);
  assert.ok(!last.sim.enemies.some((e) => e.falseOf), 'none outlives it');
});

test('a missile of yours takes a false one as readily as the real one, and tears it', () => {
  const { sim, falses, go } = out(), [f] = falses.out, p = sim.player.flight;
  sim.ordnance.spawn({ kind: 'missile', pos: p.position.clone(), vel: f.flight.position.clone().sub(p.position).setLength(300), damage: 20, life: 4, turnRate: 3, speed: 300, target: f, targetId: f.id, owner: 'player', source: sim.player.id });
  go(1.5, () => f.alive);
  assert.equal(f.alive, false);
});

test('an EMP tears both false ones, and leaves none of the three marked as stunned', () => {
  const sim = openSpace(arena({ secondaries: [{ id: 'emp', level: 1 }] })), { boss, falses, go, all } = out({ off: 60, sim: { sim, boss: landed(sim.spawnBoss(new Vector3(0, 0, -60), 'ghost')) }, fly: (s, b) => ({ throttle: -1, secondary: b.ai.falses.out.length > 0 }) }), two = [...falses.out];
  go(0.3);
  assert.equal(two.length, 2);
  assert.equal(ofGhost(all, 'torn').length, 2);
  for (const f of two) assert.ok(!f.alive && !(f.stun > 0));
  assert.ok(boss.alive);
});
