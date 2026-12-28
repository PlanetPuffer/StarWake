// A horn or a bow shot off the Gate (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Leave nobody outside"): it drifts, lights
// its engines and flies home along a line, once; what dies on its way never comes back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { GATE, TEARS } from '../src/sim/gatebody.js';
import { STRAY, homing, seatOf } from '../src/sim/gatestray.js';
import { messageFor } from '../src/ui/messages.js';
import { bring, gateFight, partOn, pass, put, shootOff, still } from './gatekit.js';
import { controls, DT } from './simkit.js';

/** The Gate awake, its `role` on arc `i` just shot off. */
function off(role, i, options = {}) {
  const kit = gateFight(), { sim, boss } = kit;
  bring(sim, boss, 2);
  still(boss);
  pass(sim, 0.1);
  const part = partOn(boss, role, i), n = boss.parts.indexOf(part);
  shootOff(sim, boss, part);
  if (options.flies) boss.ai.fly.hold = null;
  return { ...kit, part, n, gap: boss.ai.gaps[n], now: () => boss.parts[n] };
}
const seat = (boss, n) => seatOf(boss, n, new Vector3(), new Quaternion());

for (const [role, i] of [['gatehorn', 3], ['gatebow', 2]]) test(`a ${role} shot off drifts away for ${STRAY.drifts} s, lights its engines, and flies home to sit where it was, at half its strength`, () => {
  const { sim, boss, part, n, gap, now } = off(role, i), full = part.dmg.hullMax, from = part.flight.position.clone(), said = [];
  sim.drainEvents();
  while (gap.stray.t < STRAY.drifts - 0.2) sim.step(DT, controls(sim));
  assert.ok(gap.stray && !homing(gap.stray) && now().alive && now() !== part, 'a thing of its own, that can be shot');
  assert.ok(now().dmg.hullMax <= full / 2 + 0.01);
  assert.ok(now().flight.position.distanceTo(from) > 120, `${now().flight.position.distanceTo(from).toFixed(0)} away`);
  assert.equal(gap.state, 'gap', 'its gap is open meanwhile');
  let near = Infinity, took = 0;
  for (; gap.stray && took < 12; took += DT) {
    sim.step(DT, controls(sim));
    said.push(...sim.drainEvents().filter((e) => e.what === 'homing'));
    const far = now().flight.position.distanceTo(seat(boss, n));
    if (homing(boss.ai.gaps[n].stray ?? { t: 0 }) && gap.stray.t > STRAY.drifts + STRAY.lights + 0.6) { assert.ok(far < near + 0.5, 'straight home'); near = far; }
  }
  assert.equal(gap.state, 'whole');
  assert.ok(took < 5, `home ${took.toFixed(1)} s after it lit its engines`);
  pass(sim, 0.1);
  assert.ok(now().flight.position.distanceTo(seat(boss, n)) < 1 && now().mount.vel === null);
  assert.equal(said.length, 1);
  assert.ok(messageFor(said[0], sim).news && !messageFor(said[0], sim).centre, 'told of in the comms');
  shootOff(sim, boss, now());
  assert.equal(gap.state, 'gone', 'it does so once');
  assert.equal(gap.stray, null);
});

test('it comes home to a Gate that flies, in any stage', () => {
  const { gap, sim } = off('gatehorn', 1, { flies: true });
  pass(sim, STRAY.drifts + 10);
  assert.equal(gap.state, 'whole');
});

test('what dies on its way never comes back, tears nothing more off it, and passes the hull nothing', () => {
  const { sim, boss, n, gap, now } = off('gatehorn', 5);
  pass(sim, 1);
  const { hull } = boss.dmg, at = now().flight.position;
  boss.ai.hitAt = sim.time;
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 0, -300)), vel: new Vector3(0, 0, 900), damage: 40, owner: 'player', life: 1, radius: 3 });
  const was = now().dmg.hull;
  pass(sim, 0.6);
  assert.ok(now().dmg.hull < was - 1, 'hit');
  assert.equal(boss.dmg.hull, hull);
  now().dmg.hull = 0.01;
  sim.projectiles.spawn({ pos: now().flight.position.clone().add(new Vector3(0, 0, -300)), vel: new Vector3(0, 0, 900), damage: 40, owner: 'player', life: 1, radius: 3 });
  pass(sim, 0.6);
  assert.equal(gap.state, 'gone');
  pass(sim, GATE.closes + 5);
  assert.equal(boss.parts[n].alive, false);
  assert.ok(boss.dmg.hull >= hull, `${TEARS.gatehorn} was torn once`);
});

test('whoever is in its way as it flies home is hit, once; whoever is by it as it drifts is not', () => {
  const { sim, boss, gap, now } = off('gatehorn', 3), blow = [];
  const each = () => { put(sim, boss, now().flight.position.clone().sub(boss.flight.position)); blow.push(...sim.drainEvents().filter((e) => e.type === 'greatgate' && e.what === 'hit')); };
  while (gap.stray.t < STRAY.drifts) { each(); sim.step(DT, controls(sim)); }
  assert.equal(blow.length, 0);
  const { hull } = sim.player.dmg;
  while (gap.stray) { each(); sim.step(DT, controls(sim)); }
  each();
  assert.equal(blow.length, 1);
  assert.equal(blow[0].of, 'stray');
  assert.ok(Math.abs(hull - sim.player.dmg.hull - STRAY.takes) < 0.5, `${(hull - sim.player.dmg.hull).toFixed(1)}`);
});

test('when its ring dies what is on its way home dies with it', () => {
  const { sim, boss, n, gap } = off('gatebow', 4);
  bring(sim, boss, 4);
  shootOff(sim, boss, partOn(boss, 'gatehorn', 3));
  pass(sim, 1);
  const horn = boss.ai.gaps.find((g) => g.stray);
  assert.ok(horn);
  sim.wearGate(5, true);
  pass(sim, 0.1);
  assert.ok(horn.stray === null && horn.state === 'gone' && gap.stray === null && !boss.parts[n].alive);
});
