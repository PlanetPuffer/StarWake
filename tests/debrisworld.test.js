// Orbiting debris and the collapse in the world (src/sim/debris.js, src/sim/collapse.js, world.js stepDebrisField and
// stepCollapses), on the maelstrom: its pieces are rocks in the way, it flings them at the player's lead, and in its
// last phase its horizon drags the field in and crumbles it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { FLING_FIRST, ROLE_STATS, leadTarget } from '../src/sim/ai.js';
import { fling } from '../src/sim/debris.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { EVENT_TYPES, createSim } from '../src/sim/world.js';
import { createHulk } from '../src/sim/wreck.js';
import { DT, controls, landed } from './simkit.js';

const SPEC = ROLE_STATS.maelstrom.debris;
const AT = new Vector3(0, 0, -450);

/** A maelstrom (landed unless `arrive`) at AT in a bare field of `rocks`, the player mortal, deep-hulled, unshielded. */
function field({ rocks = [], seed = 5, arrive = false, loadout = {} } = {}) {
  const sim = createSim({ seed, environment: 'belt', bare: { rocks }, loadout: mergeLoadout(loadout) });
  sim.invincible = false;
  const boss = sim.spawnBoss(AT.clone(), 'maelstrom');
  if (!arrive) landed(boss);
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e5;
  d.shield = d.shieldMax = 0;
  sim.drainEvents();
  return { sim, boss };
}
const held = (sim) => sim.debris.pieces.filter((p) => p.alive && p.mode !== 'flung');
/** Step until `until(events)` (or `seconds` run out); returns every event. */
function steps(sim, seconds, until = () => false, make = () => controls(sim)) {
  const all = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make());
    const events = sim.drainEvents();
    all.push(...events);
    if (until(events)) break;
  }
  return all;
}
const has = (type) => (events) => events.some((ev) => ev.type === type);
const shoot = (sim, at, damage) => {
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -800, 0), damage, owner: 'player', life: 1, radius: 0.6 });
};

test('its events are known', () => {
  for (const type of ['debrisFling', 'debrisStrike', 'debrisBreak', 'hulkCrush']) assert.ok(EVENT_TYPES.includes(type), type);
});

test('a landed maelstrom holds its ten pieces in orbit round it, each a rock in the obstacle grid; one jumping in holds none', () => {
  const { sim, boss } = field({ arrive: true });
  steps(sim, DT);
  assert.equal(held(sim).length, 0, 'none while it jumps in');
  landed(boss);
  steps(sim, DT);
  const pieces = held(sim);
  assert.equal(pieces.length, 10);
  for (const p of pieces) {
    const d = p.pos.distanceTo(boss.flight.position);
    assert.ok(d >= 1.7 * boss.radius - 1e-6 && d <= 2.4 * boss.radius + 1e-6, `${d}`);
    const near = [];
    sim.obstacleGrid.query(p.pos, p.radius, near);
    assert.ok(near.includes(p), 'in the grid');
  }
});

test('a ship that flies into a piece is pushed out of it', () => {
  const { sim } = field();
  steps(sim, DT);
  const [p] = held(sim), f = sim.player.flight;
  f.position.copy(p.pos).add(new Vector3(0, p.radius * 0.5, 0));
  f.velocity.set(0, -30, 0);
  steps(sim, DT);
  assert.ok(f.position.distanceTo(p.pos) >= p.radius - 1, `${f.position.distanceTo(p.pos)} of ${p.radius}`);
});

test('the player\'s bolts wear a piece down and break it, unscored', () => {
  const { sim } = field();
  steps(sim, DT);
  const [p] = held(sim), score = sim.score;
  shoot(sim, p.pos, 25);
  steps(sim, DT);
  assert.equal(p.hp, SPEC.hp - 25);
  shoot(sim, p.pos, 25);
  const events = steps(sim, DT);
  assert.ok(!p.alive);
  assert.ok(events.some((ev) => ev.type === 'debrisBreak'));
  assert.ok(!events.some((ev) => ev.type === 'asteroidBreak'), 'it is not a field rock');
  assert.equal(sim.score, score);
});

test('it tells its piece nearest the player, then flings it at their lead', () => {
  const { sim } = field();
  const make = () => controls(sim, { throttle: 1 }); // flying straight on, not turning
  let told = null, at = 0;
  for (let i = 0; i < Math.round((FLING_FIRST + 1) / DT) && !told; i++) {
    sim.step(DT, make());
    sim.drainEvents();
    told = sim.debris.pieces.find((p) => p.alive && p.mode === 'tell') ?? null;
    at = sim.time;
  }
  assert.ok(told, 'a piece tells');
  assert.ok(at >= FLING_FIRST - 1e-9 && at <= FLING_FIRST + DT * 2, `told at ${at}`);
  const nearest = held(sim).sort((a, b) => a.pos.distanceTo(sim.player.flight.position) - b.pos.distanceTo(sim.player.flight.position))[0];
  assert.equal(told, nearest);
  const events = steps(sim, 2, has('debrisFling'), make);
  const flung = events.find((ev) => ev.type === 'debrisFling');
  assert.ok(Math.abs(sim.time - at - SPEC.tell) < DT * 1.5, `after its tell: ${sim.time - at}`);
  assert.equal(told.mode, 'flung');
  assert.ok(Math.abs(told.vel.length() - SPEC.speed) < 1e-6);
  const p = sim.player.flight, lead = leadTarget(flung.pos, p.position, p.velocity, SPEC.speed, new Vector3()).sub(flung.pos).normalize();
  assert.ok(flung.dir.angleTo(lead) < 1e-3, `${flung.dir.angleTo(lead)}`);
});

test('a flung piece that reaches the player strikes them for its damage times the damage scale, and breaks', () => {
  const { sim } = field();
  sim.difficulty = { hull: 1, damage: 1.5 };
  const d = sim.player.dmg;
  let struck = null;
  for (let i = 0; i < Math.round(20 / DT) && !struck; i++) {
    const before = d.hull;
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    if (events.some((ev) => ev.type === 'debrisStrike') && events.filter((ev) => ev.type === 'playerHit').length === 1) struck = before - d.hull;
  }
  assert.ok(struck !== null, 'a piece strikes');
  assert.ok(Math.abs(struck - SPEC.damage * 1.5) < 1e-6, `${struck}`);
});

test('a told piece whose mark gets out of reach goes back to its orbit', () => {
  const { sim } = field();
  steps(sim, FLING_FIRST + 1, () => sim.debris.pieces.some((p) => p.alive && p.mode === 'tell'));
  const told = sim.debris.pieces.find((p) => p.alive && p.mode === 'tell');
  assert.ok(told);
  const far = new Vector3(0, 0, 1200);
  const events = steps(sim, 1.5, () => false, () => { sim.player.flight.position.copy(far); return controls(sim); });
  assert.ok(!events.some((ev) => ev.type === 'debrisFling'));
  assert.equal(told.mode, 'orbit');
});

test('a flung piece breaks on a rock in its way, the rock unhurt', () => {
  const { sim, boss } = field({ rocks: [{ pos: [0, 0, -110], radius: 60 }] });
  for (const part of boss.parts) part.alive = false; // its guns reach you level with it, and would hit the rock too
  const rock = sim.asteroids[0], hp = rock.hp, f = sim.player.flight;
  const events = steps(sim, 20, has('debrisBreak'), () => { f.position.set(0, 0, 0); f.velocity.set(0, 0, 0); return controls(sim); }); // held behind the rock
  assert.ok(events.some((ev) => ev.type === 'debrisFling'), 'it flung');
  assert.ok(events.some((ev) => ev.type === 'debrisBreak'), 'it broke');
  assert.ok(!events.some((ev) => ev.type === 'debrisStrike'), 'the rock took it');
  assert.ok(rock.alive && rock.hp === hp);
});

test('a flung piece leaving through its own ring does not break on its pieces', () => {
  const { sim, boss } = field();
  steps(sim, DT);
  const [p, q] = held(sim);
  p.pos.copy(q.pos);
  fling(p, q.pos.clone().sub(boss.flight.position).normalize(), SPEC.speed);
  const events = steps(sim, DT);
  assert.ok(p.alive && !events.some((ev) => ev.type === 'debrisBreak'));
});

test('the player\'s bolts and blasts hurt a flung piece', () => {
  const { sim, boss } = field();
  steps(sim, DT);
  const [p, q] = held(sim);
  fling(p, p.pos.clone().sub(boss.flight.position).normalize(), SPEC.speed);
  shoot(sim, p.pos.clone().addScaledVector(p.vel, DT), 15);
  steps(sim, DT);
  assert.equal(p.hp, SPEC.hp - 15, 'a bolt');
  fling(q, q.pos.clone().sub(boss.flight.position).normalize(), SPEC.speed);
  sim.ordnance.spawn({ kind: 'flak', pos: q.pos.clone(), vel: new Vector3(), damage: 30, blast: 20, fuse: 0, life: DT / 2, owner: 'player', source: sim.player.id });
  steps(sim, DT);
  assert.ok(q.hp < SPEC.hp, 'a blast');
});

test("the player's lance burns a held piece and a flung one on its line", () => {
  const { sim, boss } = field({ loadout: { secondarySlots: 1, secondaries: [{ id: 'lance', level: 1 }, null, null] } });
  const f = sim.player.flight, st = sim.player.secondaries[0].stats;
  const open = (piece) => { // whether none of the ship's parts stands near the line to it: the aim assist would take the lance to that part
    const line = piece.pos.clone().sub(f.position).normalize();
    return boss.parts.every((e) => {
      const to = e.flight.position.clone().sub(f.position), far = to.length();
      return line.angleTo(to) > Math.asin(Math.min(1, e.radius / far)) + 0.1;
    });
  };
  const lance = (pick) => { // charged, then let go facing the piece `pick` gives; that piece, and the step's events
    sim.player.secondaries[0].charges = 1;
    steps(sim, st.chargeTime + 0.1, () => false, () => controls(sim, { secondary: true }));
    const p = pick();
    f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, p.pos, new Vector3(0, 1, 0)));
    sim.player.target = null;
    return [p, steps(sim, DT)];
  };
  steps(sim, DT);
  const [p, first] = lance(() => held(sim).find(open));
  assert.ok(!p.alive && first.some((ev) => ev.type === 'debrisBreak'), 'a held piece');
  const q = held(sim).find(open);
  fling(q, q.pos.clone().sub(boss.flight.position).normalize(), SPEC.speed);
  const [, second] = lance(() => q);
  assert.ok(!q.alive && second.some((ev) => ev.type === 'debrisBreak'), 'a flung piece');
});

test('its debris is refilled after a fling', () => {
  const { sim } = field();
  steps(sim, 10, has('debrisFling'));
  assert.equal(held(sim).length, 9);
  steps(sim, SPEC.refill + DT * 2, () => held(sim).length === 10);
  assert.equal(held(sim).length, 10);
});

test('its host destroyed, its held pieces break, and its flung ones fly on', () => {
  const { sim, boss } = field();
  steps(sim, DT);
  const [p] = held(sim);
  fling(p, p.pos.clone().sub(boss.flight.position).normalize(), SPEC.speed);
  sim.killAllEnemies();
  const events = steps(sim, DT);
  assert.equal(events.filter((ev) => ev.type === 'debrisBreak').length, 9);
  assert.equal(held(sim).length, 0);
  assert.ok(p.alive && p.mode === 'flung');
  assert.deepEqual(sim.debris.holds, []);
});

/** A maelstrom held in `phase` for `seconds` in a field of `rocks`; returns the events. */
function collapse(phase, seconds, rocks, setup = () => {}) {
  const { sim, boss } = field({ rocks });
  setup(sim, boss);
  const events = steps(sim, seconds, () => false, () => { boss.phase = phase; return controls(sim); });
  return { sim, boss, events };
}

test('in its last phase its horizon drags the rocks within 1500 in, at up to 25 a second, and crumbles them whole', () => {
  const near = [300, 0, -450], far = [1600, 0, -450];
  const { sim, events } = collapse(3, 1, [{ pos: near, radius: 10 }, { pos: far, radius: 10 }]);
  const [a, b] = sim.asteroids;
  const pulled = 300 - a.pos.distanceTo(AT);
  assert.ok(pulled > 25 * (1 - 300 / 1500) * 0.9 && pulled <= 25, `${pulled}`);
  assert.ok(b.pos.distanceTo(new Vector3(...far)) < 1e-6, 'beyond its reach');
  assert.ok(!events.some((ev) => ev.type === 'asteroidBreak'));
  const later = collapse(3, 12, [{ pos: near, radius: 10 }], (s) => s.player.flight.position.set(0, 0, 1200)); // you far off: none is flung, to break on its broad hull
  assert.ok(!later.sim.asteroids[0].alive, 'crumbled at the horizon');
  assert.equal(later.events.filter((ev) => ev.type === 'asteroidBreak').length, 1);
  assert.ok(!later.events.some((ev) => ev.type === 'asteroidSpawn'), 'whole: no fragments');
  assert.ok(!later.events.some((ev) => ev.type === 'debrisBreak' && ev.pos.distanceTo(AT) < 100), 'its own debris stays in orbit');
});

test('a barbshell clamped to a rock the collapse drags rides it in, seated as it was', () => {
  let shell = null, seat = null;
  const { sim } = collapse(3, 2, [{ pos: [300, 0, -450], radius: 30 }], (s) => {
    [shell] = s.spawnGroup('barbshell');
    seat = shell.flight.position.clone().sub(s.asteroids[0].pos);
  });
  const [rock] = sim.asteroids;
  assert.equal(shell.ai.perch, rock, 'clamped to the rock');
  assert.ok(rock.alive && rock.pos.distanceTo(new Vector3(300, 0, -450)) > 20, `dragged ${rock.pos.distanceTo(new Vector3(300, 0, -450)).toFixed(1)}`);
  assert.ok(shell.flight.position.clone().sub(rock.pos).distanceTo(seat) < 1e-6, 'it went with its rock');
});

test('its horizon grows 3 a second to 2.4 of its radius in the collapse, and not before', () => {
  const before = collapse(2, 5, []);
  assert.ok(Math.abs(before.boss.zone.radius - 1.4 * before.boss.radius) < 1e-6);
  const { boss } = collapse(3, 5, []);
  assert.ok(Math.abs(boss.zone.radius - (1.4 * boss.radius + 15)) < 0.2, `${boss.zone.radius}`);
  const { boss: late } = collapse(3, 60, []);
  assert.ok(Math.abs(late.zone.radius - 2.4 * late.radius) < 1e-6);
});

test('before its last phase nothing drifts; in it a wreck hulk is dragged in and crushed', () => {
  const rock = [300, 0, -450];
  const { sim } = collapse(2, 2, [{ pos: rock, radius: 10 }]);
  assert.ok(sim.asteroids[0].pos.distanceTo(new Vector3(...rock)) < 1e-6);
  const hulk = createHulk({ pos: AT.clone().add(new Vector3(0, 0, 200)), vel: new Vector3(), radius: 12, life: 1e3 });
  const crushed = collapse(3, 10, [], (s) => s.wreckHulks.push(hulk));
  assert.ok(!hulk.alive);
  assert.ok(!crushed.sim.wreckHulks.includes(hulk));
  assert.equal(crushed.events.filter((ev) => ev.type === 'hulkCrush').length, 1);
});
