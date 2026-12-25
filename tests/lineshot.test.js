// Line shots (src/sim/lineshot.js): the four bosses' design §1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MAX_LINES, addLine, stepLines } from '../src/sim/lineshot.js';
import { createSim } from '../src/sim/world.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { lineShotLines } from '../src/render/lines.js';

const DT = 1 / 60;
const spec = { follow: 0.5, hold: 0.5, burn: 0.5, width: 5, damage: 25, reach: 450 };
const ship = { id: 9, alive: true };

/** A world of one target: what it was hurt by, and whatever stops a line (`wall`: a distance along -z). */
function range({ wall = Infinity } = {}) {
  const you = { id: 1, alive: true, at: new Vector3(0, 0, -100) }, hits = [];
  const io = {
    player: you, wing: () => [], may: (w) => w.alive, at: (w) => w.at, radius: () => 3,
    stop: (from, to, out) => (-to.z > wall ? out.set(0, 0, -wall) : null),
    hurt: (w, damage) => hits.push({ w, damage }),
  };
  return { you, hits, io };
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

test('an instant shot hits as it fires, once', () => {
  const { hits, io } = range(), lines = [];
  addLine(lines, { ship, spec: { ...spec, follow: 0, burn: 0 }, muzzle, dir: new Vector3(0, 0, -1) });
  run(lines, io, 2);
  assert.equal(hits.length, 1);
  assert.equal(lines.length, 0);
});

test('what stops it stops the line and the shot', () => {
  const { hits, io } = range({ wall: 60 }), lines = [];
  const shot = addLine(lines, { ship, spec, muzzle, dir: new Vector3(0, 0, -1) });
  run(lines, io, 0.1);
  assert.equal(shot.to.z, -60);
  run(lines, io, 2);
  assert.equal(hits.length, 0);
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

test('in the world: it hurts you by the damage scale, and a rock between stops it', () => {
  const sim = createSim({ seed: 3, environment: 'belt', bare: {}, loadout: mergeLoadout() });
  const p = sim.player, gun = { id: 4242, alive: true, role: 'ovarch' };
  const at = p.flight.position;
  const fire = (from) => {
    const before = p.dmg.shield + p.dmg.hull;
    addLine(sim.lines, { ship: gun, spec: { ...spec, follow: 0, hold: 0.1 }, muzzle: (out) => out.copy(from), lead: (t, out) => out.copy(at) });
    for (let i = 0; i < 30; i++) sim.step(DT, level(sim));
    sim.lines.length = 0;
    return before - (p.dmg.shield + p.dmg.hull);
  };
  assert.ok(fire(at.clone().add(new Vector3(0, 0, -200))) > 0);
  const rocky = createSim({ seed: 3, environment: 'belt', loadout: mergeLoadout() });
  const rock = rocky.asteroids.find((a) => a.alive && a.radius > 10);
  const q = rocky.player, before = () => q.dmg.shield + q.dmg.hull;
  q.flight.position.copy(rock.pos).add(new Vector3(0, 0, rock.radius + 30));
  q.flight.velocity.set(0, 0, 0);
  const had = before();
  addLine(rocky.lines, { ship: gun, spec: { ...spec, follow: 0, hold: 0 }, muzzle: (out) => out.copy(rock.pos).add(new Vector3(0, 0, -rock.radius - 100)), dir: new Vector3(0, 0, 1) });
  rocky.step(DT, level(rocky));
  assert.equal(before(), had);
});

test('drawn: a thin line while it follows, a brighter, thicker one held, and fired a beam as wide as it hurts', () => {
  const { io } = range(), lines = [], drawn = [];
  const sink = { add: (from, to, color, width) => drawn.push({ lum: color.r + color.g + color.b, width, long: from.distanceTo(to) }) };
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
});
