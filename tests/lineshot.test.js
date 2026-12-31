// Line shots (src/sim/lineshot.js): the four bosses' design §1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MAX_LINES, addLine, stepLines } from '../src/sim/lineshot.js';
import { createSim } from '../src/sim/world.js';
import { holdDebris } from '../src/sim/debris.js';
import { createRng } from '../src/core/rng.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { lineShotLines } from '../src/render/lines.js';

const DT = 1 / 60;
const spec = { follow: 0.5, hold: 0.5, burn: 0.5, width: 5, damage: 25, reach: 450 };
const ship = { id: 9, alive: true };

/** A world of one target: what it was hurt by, and whatever stops a line (`wall`: a distance along -z). */
function range({ wall = Infinity } = {}) {
  const you = { id: 1, alive: true, at: new Vector3(0, 0, -100) }, mates = [], hits = [];
  const io = {
    player: you, wing: () => mates, may: (w) => w.alive, at: (w) => w.at, radius: () => 3,
    stop: (from, to, out) => (-to.z > wall ? out.set(0, 0, -wall) : null),
    hurt: (w, damage) => hits.push({ w, damage }),
  };
  return { you, mates, hits, io };
}
const run = (lines, io, seconds) => { for (let i = 0; i < Math.round(seconds / DT); i++) stepLines(lines, DT, io); };
/** Aims at where the target is now, and notes how far ahead it was asked for. */
const aimAt = (who, asked = []) => (t, out) => { asked.push(t); return out.copy(who.at); };
const muzzle = (out) => out.set(0, 0, 0);
/** Controls that fly on as it is, at rest. */
const level = (sim) => ({ aimDir: new Vector3(0, 0, -1).applyQuaternion(sim.player.flight.quaternion), aimUp: new Vector3(0, 1, 0).applyQuaternion(sim.player.flight.quaternion), throttle: 0 });

test('it follows you, then holds still, then shoots down the line it held', () => {
  const { you, hits, io } = range(), lines = [], asked = [];
  const shot = addLine(lines, { ship, spec, muzzle, lead: aimAt(you, asked) });
  run(lines, io, 0.25);
  you.at.set(40, 0, -100);
  run(lines, io, 0.2);
  assert.equal(shot.phase, 'follow');
  assert.ok(shot.dir.x > 0.3, 'it has followed you across');
  assert.ok(asked.at(-1) >= spec.hold - 1e-9 && asked[0] > asked.at(-1), 'it aims where you will be at the shot');
  run(lines, io, 0.1);
  assert.equal(shot.phase, 'hold');
  const held = shot.dir.clone();
  you.at.set(-80, 0, -100);
  run(lines, io, 0.4);
  assert.deepEqual(shot.dir.toArray(), held.toArray(), 'held, it never turns');
  assert.equal(hits.length, 0, 'a held line hurts nobody');
  run(lines, io, 0.1);
  assert.equal(shot.phase, 'burn');
  assert.equal(hits.length, 0, 'you left the line');
});

test('burning, it hurts whoever is on it or flies into it, once each', () => {
  const { you, hits, io } = range(), lines = [];
  addLine(lines, { ship, spec, muzzle, dir: new Vector3(0, 0, -1) });
  you.at.set(40, 0, -100);
  run(lines, io, 1.2);
  assert.equal(hits.length, 0);
  you.at.set(0, 7, -200); // within its half-width and your radius
  run(lines, io, 0.2);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].damage, spec.damage);
  run(lines, io, 1);
  assert.equal(hits.length, 1);
  assert.equal(lines.length, 0, 'it is gone when its burn is over');
});

test('told to, it hurts whoever stays in it again every so often, and two that hurt as one count as one', () => {
  const { you, hits, io } = range(), lines = [], struck = new Map(), beam = { ...spec, follow: 0, hold: 0.1, burn: 3, again: 0.7 };
  for (let i = 0; i < 2; i++) addLine(lines, { ship, spec: beam, muzzle, dir: new Vector3(0, 0, -1), struck });
  run(lines, io, 0.15);
  assert.equal(hits.length, 1);
  run(lines, io, 0.6);
  assert.equal(hits.length, 1, 'not yet again');
  run(lines, io, 1.3);
  assert.equal(hits.length, 3, 'at 0.7 and at 1.4');
  you.at.set(40, 0, -100);
  run(lines, io, 0.6);
  you.at.set(0, 0, -100);
  run(lines, io, 0.05);
  assert.equal(hits.length, 4, 'out of it and in again after longer: at once');
});

test('an instant shot hits as it fires, once', () => {
  const { hits, io } = range(), lines = [];
  addLine(lines, { ship, spec: { ...spec, follow: 0, burn: 0 }, muzzle, dir: new Vector3(0, 0, -1) });
  run(lines, io, 2);
  assert.equal(hits.length, 1);
  assert.equal(lines.length, 0);
});

test('it tells of whoever it strikes and harms, and of nobody its harm is refused by', () => {
  for (const harms of [true, false]) {
    const { you, io } = range(), lines = [], told = [];
    addLine(lines, { ship, spec, muzzle, lead: aimAt(you), hit: (w) => told.push(w) });
    run(lines, { ...io, hurt: () => harms }, 1.6);
    assert.deepEqual(told, harms ? [you] : []);
  }
});

test('it tells once as it fires, before it harms anybody, and never if it cannot', () => {
  for (const burn of [0, 0.5]) {
    const { io } = range(), lines = [], told = [];
    const hurt = io.hurt;
    io.hurt = (...a) => { told.push('hurt'); return hurt(...a); };
    let ok = true;
    const add = () => addLine(lines, { ship, spec: { ...spec, burn }, muzzle, lead: aimAt(io.player), ok: () => ok, fires: () => told.push('fires') });
    add();
    run(lines, io, 0.9);
    assert.deepEqual(told, []);
    run(lines, io, 1);
    assert.deepEqual(told, ['fires', 'hurt']);
    add();
    run(lines, io, 0.9);
    ok = false;
    run(lines, io, 1);
    assert.equal(told.length, 2);
  }
});

test('a wingman on it is hurt as you are, once', () => {
  const { you, mates, hits, io } = range(), lines = [];
  const mate = { id: 2, alive: true, at: new Vector3(0, 0, -300) };
  mates.push(mate, { id: 3, alive: false, at: new Vector3(0, 0, -200) });
  addLine(lines, { ship, spec, muzzle, dir: new Vector3(0, 0, -1) });
  run(lines, io, 2);
  assert.deepEqual(hits.map((h) => h.w), [you, mate]);
});

test('what stops it stops the line and the shot', () => {
  const { hits, io } = range({ wall: 60 }), lines = [];
  const shot = addLine(lines, { ship, spec, muzzle, dir: new Vector3(0, 0, -1) });
  run(lines, io, 0.1);
  assert.equal(shot.to.z, -60);
  run(lines, io, 2);
  assert.equal(hits.length, 0);
});

test('in the world: the hull it leaves from the inside of does not stop it, told that it is that ship\'s', () => {
  for (const own of [true, false]) {
    const sim = world(), c = sim.callRogueCruiser(11), box = c.hull.solids[0].center.clone().applyQuaternion(c.flight.quaternion).add(c.flight.position);
    assert.ok(c.hull.solids.length > 0);
    const shot = addLine(sim.lines, { ship: { id: 9, alive: true }, spec, muzzle: (out) => out.copy(box), dir: new Vector3(0, 1, 0), clearOf: own ? c : null });
    sim.step(DT, level(sim));
    const long = shot.from.distanceTo(shot.to);
    assert.ok(own ? long > spec.reach - 1 : long < 1, `${long}`);
  }
});

test('it goes with the ship that fires it, and only so many are in the air', () => {
  const { io } = range(), lines = [], from = { id: 3, alive: true };
  addLine(lines, { ship: from, spec, muzzle, dir: new Vector3(0, 0, -1) });
  from.alive = false;
  run(lines, io, DT);
  assert.equal(lines.length, 0);
  for (let i = 0; i < MAX_LINES + 4; i++) addLine(lines, { ship, spec, muzzle, dir: new Vector3(0, 0, -1) });
  assert.equal(lines.length, MAX_LINES);
});

/** What `sim`'s player loses to one shot fired past `rock` at it (or with nothing between, `rock` null). */
function lost(sim, from, { role = 'ovarch' } = {}) {
  const p = sim.player, had = p.dmg.shield + p.dmg.hull, gun = { id: 4242, alive: true, role };
  addLine(sim.lines, { ship: gun, spec: { ...spec, follow: 0, hold: 0 }, muzzle: (out) => out.copy(from), lead: (t, out) => out.copy(p.flight.position) });
  sim.step(DT, level(sim));
  sim.lines.length = 0;
  return had - (p.dmg.shield + p.dmg.hull);
}
const world = (extra = { bare: {} }) => createSim({ seed: 3, environment: 'belt', loadout: mergeLoadout(), ...extra });

test('in the world: it hurts you, a boss\'s by its damage scale', () => {
  const sim = world(), base = spec.damage * sim.difficulty.damage;
  const from = sim.player.flight.position.clone().add(new Vector3(0, 0, -200));
  const plain = lost(sim, from, { role: 'gunboat' });
  assert.ok(Math.abs(plain - base) < 1e-6, `${plain}, ${base}`);
  sim.curve = 40; // deep enough that a boss hits harder than its sector
  assert.ok(lost(sim, from) > plain);
});

test('in the world: a rock between stops it, and a boss\'s held orbs do not', () => {
  const at = (sim) => {
    const rock = sim.asteroids.find((a) => a.alive && a.radius > 10), p = sim.player.flight;
    p.position.copy(rock.pos).add(new Vector3(0, 0, rock.radius + 30));
    p.velocity.set(0, 0, 0);
    return { rock, from: rock.pos.clone().add(new Vector3(0, 0, -rock.radius - 100)) };
  };
  const clear = world({}), there = at(clear);
  there.rock.alive = false;
  assert.ok(lost(clear, there.from) > 0, 'the shot reaches you with the rock gone');
  const rocky = world({}), here = at(rocky);
  assert.equal(lost(rocky, here.from), 0);

  const orbed = world(), p = orbed.player.flight.position;
  const host = { alive: true, radius: 10, flight: { position: p.clone().add(new Vector3(0, 0, -150)), quaternion: orbed.player.flight.quaternion.clone() } };
  holdDebris(orbed.debris, host, { count: 1, size: [20, 20], hp: 500, orbit: [60, 60], along: 0, at: [0, 0, 0], into: [0, 0, 0], tilt: 0, turn: 0, tell: 1 }, createRng(1));
  const orb = orbed.debris.pieces.find((q) => q.alive);
  const from = orb.pos.clone().multiplyScalar(2).sub(p); // the orb midway between the muzzle and you
  orbed.step(DT, level(orbed)); // the grid takes it
  assert.ok(orb.alive && orb.pos.distanceTo(from) < p.distanceTo(from), 'the orb is between');
  assert.ok(lost(orbed, from) > 0);
});

test('drawn: a thin line while it follows, a brighter, thicker one held, and fired a beam as wide as it hurts', () => {
  const { io } = range(), lines = [], drawn = [];
  const sink = { add: (from, to, color, width, near = 0) => drawn.push({ lum: color.r + color.g + color.b, width, near, long: from.distanceTo(to) }) };
  addLine(lines, { ship, spec, muzzle, dir: new Vector3(0, 0, -1) });
  const draw = () => { drawn.length = 0; lineShotLines(sink, lines, 0); return drawn.map((d) => ({ ...d })); };
  const [following] = draw();
  run(lines, io, 0.6);
  const [held] = draw();
  run(lines, io, 0.5);
  const fired = draw();
  assert.ok(held.lum > following.lum && held.width > following.width && following.width < 0.5);
  assert.equal(fired.length, 2);
  assert.ok(fired[0].width > held.width && fired[0].width <= spec.width && fired[0].long === spec.reach);
  assert.ok(following.near === 0 && held.near === 0 && fired.every((d) => d.near > 4 * spec.width), 'fired on you it thins away toward your eye, glow and core: whole there, it whites out the screen');
});
