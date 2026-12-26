// A battle capital's damaged parts heal (src/sim/partsheal.js; the fleet war design, "Built: the parts heal").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { createCrewLook } from '../src/render/capitalcrew.js';
import { messageFor } from '../src/ui/messages.js';
import { HEAL_RATE, HEAL_WAIT } from '../src/sim/partsheal.js';
import { battleDesign } from '../src/sim/battle.js';
import { MENDING, raise } from '../src/sim/battlerepairs.js';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { DT, controls } from './simkit.js';
import { battle, bombed, land } from './baykit.js';
import { battleSector, capitalsOf, launched } from './battlekit.js';
import { breakPart, raidSector } from './capitalkit.js';

/** A battle past its opening in which nobody shoots at a part but the test: every ship and gun is held still. */
function quiet(options) {
  const sim = launched(battleSector(options));
  still(sim);
  return { sim, ...capitalsOf(sim) };
}
const still = (sim) => sim.enemies.forEach((e) => { if (e.role !== 'bay') e.stun = Infinity; });
/** `seconds` on, the ships held still and none sent out; every event. */
function rest(sim, seconds) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    still(sim);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}
const engine = (cap) => cap.parts.find((p) => p.role === 'engine');
const share = (p) => p.dmg.hull / p.dmg.hullMax;
const near = (a, b, what, give = 3 * DT * HEAL_RATE) => assert.ok(Math.abs(a - b) <= give, `${what}: ${a} against ${b}`);
/** Part `p` hit now, by you, and its hull left at `left`. */
function hit(sim, p, left) {
  breakPart(sim, p, 1);
  assert.equal(p.hurtAt > sim.time - 2 * DT, true, 'it was hit');
  p.dmg.hull = left * p.dmg.hullMax;
}

test('a damaged part of either capital waits, then heals slowly, and never past full', () => {
  const { sim, ours, theirs } = quiet(), both = [ours, theirs].map(engine);
  hit(sim, both[1], 0.5);
  Object.assign(both[0], { hurtAt: sim.time }); // yours does not take your own fire
  both[0].dmg.hull = 0.5 * both[0].dmg.hullMax;
  rest(sim, HEAL_WAIT - 1);
  for (const p of both) assert.equal(share(p), 0.5, 'not yet');
  rest(sim, 11);
  for (const p of both) near(share(p), 0.5 + 10 * HEAL_RATE, 'ten seconds of it');
  for (const p of both) p.dmg.hull = p.dmg.hullMax * (1 - HEAL_RATE / 2);
  rest(sim, 2);
  for (const p of both) assert.equal(p.dmg.hull, p.dmg.hullMax, 'full, and no more');
});

test('any hit stops it, and it waits again', () => {
  const { sim, theirs } = quiet(), p = engine(theirs);
  hit(sim, p, 0.5);
  rest(sim, HEAL_WAIT + 5);
  assert.ok(share(p) > 0.5, 'healing');
  breakPart(sim, p, 1);
  const was = p.dmg.hull;
  rest(sim, HEAL_WAIT - 1);
  assert.equal(p.dmg.hull, was, 'stopped');
  rest(sim, 2);
  assert.ok(p.dmg.hull > was, 'and on again');
});

test('a part destroyed never comes back', () => {
  const { sim, theirs } = quiet(), p = engine(theirs);
  breakPart(sim, p);
  assert.equal(p.alive, false);
  rest(sim, 2 * HEAL_WAIT);
  assert.equal(p.alive, false);
  assert.ok(p.dmg.hull <= 0, 'nor its hull');
});

test('a part that came into the battle hurt heals back to what it came with', () => {
  const { sim, ours } = quiet({ broken: ['engines'] }), p = engine(ours), came = share(p);
  assert.ok(came < 1);
  p.dmg.hull = p.dmg.hullMax * (came - HEAL_RATE);
  rest(sim, HEAL_WAIT + 3);
  near(share(p), came, 'as it came');
});

test('bought repairs stay as they were: a part back at half its hull heals back to half, and one still under repair not at all', () => {
  const sim = battle(), { cap } = sim.home, p = engine(cap);
  bombed(sim, p);
  assert.equal(p.alive, false);
  land(sim);
  assert.equal(sim.mend('engine', 1), true);
  const q = cap.parts.find((x) => x.mending);
  q.dmg.hull = 0.5 * MENDING * q.dmg.hullMax;
  q.hurtAt = -Infinity;
  rest(sim, 5);
  assert.equal(share(q), 0.5 * MENDING, 'the crews have it');
  rest(sim, 30);
  assert.equal(q.mending, false);
  assert.equal(share(q), 0.5, 'half');
  q.dmg.hull = q.dmg.hullMax * (0.5 - HEAL_RATE);
  q.hurtAt = sim.time;
  rest(sim, HEAL_WAIT + 3);
  near(share(q), 0.5, 'back to half', 1e-9);
});

test('a part the drones raised at half its hull heals back to half', () => {
  const { sim, ours } = quiet(), p = engine(ours);
  bombed(sim, p);
  assert.equal(p.alive, false);
  raise(sim, p, 0.5, false, () => {});
  rest(sim, HEAL_WAIT + 5);
  assert.equal(share(p), 0.5, 'no further');
  p.dmg.hull = p.dmg.hullMax * (0.5 - HEAL_RATE);
  rest(sim, 3);
  near(share(p), 0.5, 'back to half', 1e-9);
});

test("once either capital's bar is down nothing heals", () => {
  for (const who of ['ours', 'theirs']) {
    const caps = quiet(), { sim } = caps, both = [caps.ours, caps.theirs].map(engine);
    for (const p of both) p.dmg.hull = 0.5 * p.dmg.hullMax;
    rest(sim, 0.5);
    assert.ok(both.every((p) => p.healing));
    caps[who].hullBar.hp = 0;
    const was = both.map(share);
    rest(sim, 0.5);
    assert.ok(both.every((p) => !p.healing), who);
    assert.deepEqual(both.map(share), was);
  }
});

test("a raid's parts do not heal, and no battle has the Hive-ark in it, which grows back by its own rule", () => {
  const sim = raidSector();
  rest(sim, 3);
  const p = engine(sim.capitals[0]);
  p.dmg.hull = 0.5 * p.dmg.hullMax;
  rest(sim, HEAL_WAIT + 5);
  assert.equal(share(p), 0.5);
  for (const side of SIDE_IDS) assert.ok(!CAPITAL_PLANS[battleDesign(side)].living, side);
});

test('the comms say it once a battle, as a part of theirs first heals; a healing part near you sparks, a waiting or a whole one does not', () => {
  const { sim, theirs } = quiet(), p = engine(theirs), seen = [];
  const look = createCrewLook(new Group(), { bounceSpark: (at) => seen.push(at.distanceTo(p.flight.position)) });
  const sparks = (eye) => { seen.length = 0; look.sync(60, sim.capitals, eye); return seen.length; };
  hit(sim, p, 0.5);
  assert.deepEqual(rest(sim, HEAL_WAIT - 1).filter((e) => e.type === 'rivalHeals'), []);
  assert.equal(sparks(p.flight.position), 0);
  const said = rest(sim, 2).filter((e) => e.type === 'rivalHeals');
  assert.deepEqual(said.map((e) => messageFor(e, sim).news.text), ['THEIR CREWS MEND DAMAGED PARTS']);
  assert.equal(sparks(p.flight.position), 1);
  assert.ok(seen[0] <= p.radius + 0.01, 'on it');
  assert.equal(sparks(sim.home.cap.flight.position), 0, 'far off');
  hit(sim, p, 0.4);
  assert.deepEqual(rest(sim, HEAL_WAIT + 2).filter((e) => e.type === 'rivalHeals'), [], 'once');
  p.dmg.hull = p.dmg.hullMax;
  rest(sim, 0.1);
  assert.equal(sparks(p.flight.position), 0);
});
