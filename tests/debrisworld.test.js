// Held pieces in the world (src/sim/debris.js, world.js stepDebrisField), on the maelstrom: its black orbs are rocks in
// the way, it flings them at the player's lead, and they come back as its arms shut.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ROLE_STATS, leadTarget } from '../src/sim/ai.js';
import { fling } from '../src/sim/debris.js';
import { BREATH } from '../src/sim/maelstromfight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { EVENT_TYPES, createSim } from '../src/sim/world.js';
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
  for (const type of ['maelstrom', 'debrisFling', 'debrisStrike', 'debrisBreak', 'hulkCrush']) assert.ok(EVENT_TYPES.includes(type), type);
});

test('a landed maelstrom holds its nine orbs circling its prongs, each a rock in the obstacle grid; one jumping in holds none', () => {
  const { sim, boss } = field({ arrive: true });
  steps(sim, DT);
  assert.equal(held(sim).length, 0, 'none while it jumps in');
  landed(boss);
  steps(sim, DT);
  const pieces = held(sim);
  assert.equal(pieces.length, 9);
  for (const p of pieces) {
    const local = p.pos.clone().sub(boss.flight.position).applyQuaternion(boss.flight.quaternion.clone().invert());
    assert.ok(Math.hypot(local.x, local.y) <= SPEC.orbit[1] + 1e-6 && local.z < 0, `${local.toArray().map(Math.round)}`);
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

test('its orbs nearest the player tell, then are flung at their lead, a string apart', () => {
  const { sim } = field();
  const make = () => controls(sim, { throttle: 1 }); // flying straight on, not turning
  steps(sim, BREATH.flings[0] + 2 * DT, () => false, make);
  const told = sim.debris.pieces.filter((p) => p.alive && p.mode === 'tell').sort((a, b) => a.tell - b.tell), at = sim.time;
  assert.equal(told.length, 2, "its first phase's two");
  assert.ok(Math.abs(told[1].tell - told[0].tell - 0.25) < 0.02, `apart: ${told.map((p) => p.tell)}`);
  const events = steps(sim, 2, has('debrisFling'), make);
  const flung = events.find((ev) => ev.type === 'debrisFling');
  assert.ok(Math.abs(sim.time - at - SPEC.tell) < DT * 3, `after its tell: ${sim.time - at}`);
  assert.equal(told[0].mode, 'flung');
  assert.ok(Math.abs(told[0].vel.length() - SPEC.speed) < 1e-6);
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

test('a told orb whose mark gets out of reach goes back to its round', () => {
  const { sim } = field();
  steps(sim, 2, () => sim.debris.pieces.some((p) => p.alive && p.mode === 'tell'));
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
  const [r] = held(sim).filter((x) => x !== p && x !== q);
  sim.debris.holds[0].draw = 1;
  steps(sim, DT);
  sim.ordnance.spawn({ kind: 'flak', pos: r.pos.clone(), vel: new Vector3(), damage: 30, blast: 20, fuse: 0, life: DT / 2, owner: 'player', source: sim.player.id });
  steps(sim, DT);
  assert.equal(r.hp, SPEC.hp, 'one wholly in the ball is not there to hurt');
});

test("the player's lance burns a held piece and a flung one on its line", () => {
  const { sim, boss } = field({ loadout: { secondarySlots: 1, secondaries: [{ id: 'lance', level: 1 }, null, null] } });
  const f = sim.player.flight, st = sim.player.secondaries[0].stats;
  for (const part of boss.parts) part.alive = false; // the orbs ride among its parts, which the aim assist would take the lance to
  const lance = (pick) => { // charged, then let go facing the piece `pick` gives; that piece, and the step's events
    sim.player.secondaries[0].charges = 1;
    steps(sim, st.chargeTime + 0.1, () => false, () => controls(sim, { secondary: true }));
    const p = pick();
    const out = p.pos.clone().sub(boss.flight.position).applyQuaternion(boss.flight.quaternion.clone().invert()).setZ(0).normalize().applyQuaternion(boss.flight.quaternion);
    const along = new Vector3(0, 0, 1).applyQuaternion(boss.flight.quaternion).cross(out);
    f.position.copy(p.pos).addScaledVector(along, 150); // round from it: clear of the hull, which the assist would take the lance to
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, p.pos, new Vector3(0, 1, 0)));
    sim.player.target = null;
    return [p, steps(sim, DT)];
  };
  steps(sim, DT);
  const [p, first] = lance(() => held(sim)[0]);
  assert.ok(!p.alive && first.some((ev) => ev.type === 'debrisBreak'), 'a held piece');
  const q = held(sim)[0];
  fling(q, q.pos.clone().sub(boss.flight.position).normalize(), SPEC.speed);
  const [, second] = lance(() => q);
  assert.ok(!q.alive && second.some((ev) => ev.type === 'debrisBreak'), 'a flung piece');
});

test('every orb is drawn into the ball before the arms open, and all nine come back out as they shut', () => {
  const { sim, boss } = field();
  steps(sim, 12, () => boss.ai.mode === 'open');
  assert.equal(boss.ai.mode, 'open');
  const grid = (p) => { const near = []; sim.obstacleGrid.query(p.pos, p.radius, near); return near.includes(p); };
  steps(sim, DT);
  assert.ok(held(sim).length < 9 && held(sim).every((p) => !grid(p)), 'nothing there to meet');
  steps(sim, 12, () => boss.ai.mode === 'closed');
  assert.equal(held(sim).filter((p) => p.mode === 'orbit').length, 9);
  steps(sim, DT);
  assert.ok(held(sim).every(grid), 'out on their rounds again');
});

test('its host destroyed, its held pieces break, and its flung ones fly on', () => {
  const { sim, boss } = field();
  steps(sim, DT);
  const [p] = held(sim);
  fling(p, p.pos.clone().sub(boss.flight.position).normalize(), SPEC.speed);
  sim.killAllEnemies();
  const events = steps(sim, DT);
  assert.equal(events.filter((ev) => ev.type === 'debrisBreak').length, 8);
  assert.equal(held(sim).length, 0);
  assert.ok(p.alive && p.mode === 'flung');
  assert.deepEqual(sim.debris.holds, []);
});
