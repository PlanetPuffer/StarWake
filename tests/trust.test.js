// A squadmate's trust in you (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4.4) from the call that earned it to
// the save and back, and the call, the rescue and the warning in the fights that are not a plain squadron sector: a
// planet's legs, an escort, a duel and a fleet battle. How each is flown is in tests/aid.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newBase } from '../src/sim/base.js';
import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { newWar } from '../src/sim/campaign.js';
import { forwardOf } from '../src/sim/flight.js';
import { foldMet, mergePilot, settlePilots } from '../src/sim/pilots.js';
import { mergeProgress, startingProgress } from '../src/sim/progress.js';
import { NO_PERKS } from '../src/sim/ranks.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { squadronFor } from '../src/sim/squadron.js';
import { HELP } from '../src/sim/story.js';
import { createSim } from '../src/sim/world.js';
import { dossier } from '../src/ui/pilotsmodel.js';
import { battleSector, launched } from './battlekit.js';
import { duelSim } from './duelkit.js';
import { flightOf } from './flightkit.js';
import { matesAt, squadronSim } from './handskit.js';
import { DT, controls } from './simkit.js';

const of = (events, type) => events.filter((ev) => ev.type === type);
function step(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each();
    sim.step(DT, controls(sim, { throttle: 0.3 }));
    events.push(...sim.drainEvents());
  }
  return events;
}
const met = (more = {}) => ({ downed: null, killedYou: false, kills: 0, ...more });

test('trust is kept on the pilot: from what the run met, the latest of it, and none is no key', () => {
  const c = newWar(9).campaign, [a, b, d] = c.rosters.compact;
  a.trust = 2;
  b.trust = 1;
  const logs = [{ [a.id]: met({ trust: 3 }), [b.id]: met(), [d.id]: met() }, { [a.id]: met(), [b.id]: met({ trust: 0 }) }].reduce(foldMet, {});
  assert.equal(logs[a.id].trust, 3, 'a sector with nothing new of it leaves it as it was');
  const out = settlePilots(c.rosters, { side: 'compact', rival: 'hegemony', met: logs, squadron: [a.id, b.id, d.id], rng: createRng(1), seed: c.seed, made: c.made, taken: [], perks: NO_PERKS });
  const now = (p) => out.rosters.compact.find((q) => q.id === p.id);
  assert.equal(now(a).trust, 3);
  for (const p of [b, d]) assert.ok(!('trust' in now(p)));
});

test('a saved trust comes back, junk does not, and a save from before it reads unchanged', () => {
  const [p] = newWar(9).campaign.rosters.compact;
  assert.equal(mergePilot({ ...p, trust: 2 }, 'compact').trust, 2);
  assert.equal(mergePilot({ ...p, trust: 40 }, 'compact').trust, 3);
  for (const trust of [undefined, 0, -1, 1.5, 'x', null]) assert.ok(!('trust' in mergePilot({ ...p, trust }, 'compact')), String(trust));
  const saved = JSON.parse(readFileSync(new URL('./fixtures/save-before-memory.json', import.meta.url)));
  assert.deepEqual(JSON.parse(JSON.stringify(mergeProgress(structuredClone(saved), 11))), { ...saved, capitals: {}, warsWon: { compact: 1 }, voyage: { heard: 0, done: 0 }, base: newBase(), sheath: { escapes: 0, plated: null } }); // every capital whole, the war its history holds, none of the story and no take-off flown, the rogues' cruiser never met, from before those were kept
});

test('it launches with them, is kept for the next sector, and goes down to a planet and back with what was used up', () => {
  const { campaign } = newWar(8), [p] = campaign.rosters.compact.filter((q) => campaign.squadron.compact.includes(q.id));
  p.trust = 1;
  const mates = squadronFor(campaign, 'compact', NO_PERKS), run = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: 5, planet: true, mix: { kind: 'squadron', role: 'attack', wing: 2 } };
  const trustIn = (r) => sectorOptions(r).sector.squadron.map((m) => m.trust);
  assert.equal(trustIn(run)[mates.findIndex((m) => m.id === p.id)], 1);
  assert.equal(trustIn({ ...run, war: { ...run.war, met: { [p.id]: met({ trust: 2 }) } } })[mates.findIndex((m) => m.id === p.id)], 2);
  const space = createSim(sectorOptions({ ...run, planet: false }));
  step(space, 3);
  const w = space.wing.find((s) => s.mate?.id === p.id);
  assert.equal(w.mate.trust, 1);
  space.pilotLog[p.id].trust = 2;
  space.player.perkUses.called = [p.id];
  space.player.perkUses.rescue = true;
  const surface = createSim(sectorOptions(foldLeg(run, space, 'surface')));
  assert.equal(surface.wing.find((s) => s.mate?.id === p.id).mate.trust, 2);
  assert.deepEqual([surface.player.perkUses.called, surface.player.perkUses.rescue], [[p.id], true]);
});

test('the dossier says how far a pilot of yours trusts you, and nothing of a rival', () => {
  const progress = { ...startingProgress(3), side: 'compact' }, { rosters } = progress.war.campaign, [p] = rosters.compact;
  const says = (id) => Object.fromEntries(dossier(progress, `pilot:${id}`).lines).Trust;
  assert.equal(says(p.id), 'None yet · come when they call for help');
  p.trust = 1;
  assert.equal(says(p.id), '1 of 3');
  p.trust = 2;
  assert.equal(says(p.id), '2 of 3 · comes for you when your hull is nearly gone');
  assert.equal(says(rosters.hegemony[0].id), undefined);
});

/** Mate `w` of `sim`'s with their shield gone and a dart on them, hit twice: `{ foe, hold, events }`. */
function call(sim, w) {
  const foe = sim.spawnEnemy('dart', w.flight.position.clone().add(new Vector3(0, 150, 0)));
  if (!foe) assert.fail('no room for it');
  foe.arrival = 0;
  const hold = () => {
    if (!foe.alive || !w.alive) return;
    foe.flight.position.copy(w.flight.position).add(new Vector3(0, 150, 0));
    foe.flight.velocity.copy(w.flight.velocity);
    foe.dmg.hull = foe.dmg.hullMax; // whoever else shoots at it
    foe.stun = 1;
  };
  w.flying.traits = { ...w.flying.traits, nerve: 1 };
  w.dmg.shield = 0;
  return { foe, hold, events: [1, 2].flatMap(() => hit(sim, w, foe.id, 1, hold)) };
}
function hit(sim, ship, source, damage = 1, each = () => {}) {
  const owner = source === sim.player.id ? 'player' : 'enemy';
  sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, ship.radius + 3, 0)), vel: new Vector3(0, -420, 0).add(ship.flight.velocity), damage, owner, life: 0.2, radius: 0.6, source });
  return step(sim, 3 * DT, each);
}

/** `sim`'s hull taken under a third by a dart 300 ahead: `{ shooter, events }`. */
function thinned(sim) {
  sim.invincible = false;
  const d = sim.player.dmg, f = sim.player.flight;
  d.shield = 0;
  d.hull = d.hullMax / 3 + 0.5;
  const shooter = sim.spawnEnemy('dart', f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 300));
  shooter.arrival = 0;
  return { shooter, events: hit(sim, sim.player, shooter.id, 2, () => { shooter.stun = 1; }) };
}

test('a duel: a call and its answer work as anywhere; one shot down for want of an answer costs, one who gets out does not', () => {
  const sim = duelSim({ wing: 4, seed: 3 });
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  step(sim, 4);
  for (const e of [...sim.enemies]) e.alive = false;
  const mates = sim.wing.filter((w) => w.mate);
  const how = [];
  for (const w of mates.slice(0, 3)) {
    w.mate.trust = 2;
    const { foe, hold, events } = call(sim, w);
    assert.equal(of(events, 'helpCall').length, 1);
    step(sim, HELP.grace + 1, hold);
    w.dmg.shield = 0;
    const down = of(hit(sim, w, foe.id, 1e6, hold), 'wingDown')[0];
    how.push([down.how === 'gotOut', Boolean(down.unanswered), sim.pilotLog[w.mate.id].trust]);
    foe.alive = false;
    step(sim, DT);
  }
  assert.deepEqual(how, [[false, true, 1], [false, true, 1], [true, false, undefined]], 'a duel puts two a side out, and a third gets out');
  const last = call(sim, mates[3]);
  assert.equal(of(hit(sim, last.foe, sim.player.id, 1, last.hold), 'helped').length, 1);
});

test('a fleet battle: your squadron calls and comes for you there too', () => {
  const sim = launched(battleSector({ squadron: matesAt('compact', 'regular', 3) }));
  step(sim, 4);
  const mates = sim.wing.filter((w) => w.mate && w.alive);
  assert.ok(mates.length >= 2, 'the set-up');
  const [w, other] = mates;
  const { foe, hold, events } = call(sim, w);
  assert.equal(of(events, 'helpCall').length, 1);
  assert.deepEqual(of(hit(sim, foe, sim.player.id, 1, hold), 'helped').map((ev) => ev.trust), [1]);
  foe.alive = false;
  other.mate.trust = 3;
  const d = sim.player.dmg, { shooter, events: hurt } = thinned(sim);
  assert.deepEqual(of(hurt, 'rescue').map((ev) => ev.id), [other.id]);
  let on = 0, alive = 0;
  step(sim, 1.5, () => { shooter.dmg.hull = shooter.dmg.hullMax; shooter.stun = 1; d.hull = d.hullMax; Object.assign(sim.hurtYou, { by: shooter.id, at: sim.time }); if (other.mind.foe === shooter) on++; if (shooter.alive) alive++; });
  assert.ok(alive > 20 && on >= alive, `${on} steps of ${alive} on whoever is shooting at you, whatever else is about`);
});

test('an escort: they call, but nobody leaves the convoy for you, and it is not used up', () => {
  const { campaign } = newWar(8), mates = squadronFor(campaign, 'compact', NO_PERKS).map((m) => ({ ...m, trust: 3 }));
  const run = { ...createRun(7, [], 'wayfarer', 'compact', {}, 0, [], mates), sector: 5, planet: false, twist: null, mix: { kind: 'escort', wing: 2 } };
  const sim = createSim(sectorOptions(run));
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  step(sim, 6);
  assert.ok(sim.freighters.some((s) => s.alive && s.convoy !== undefined), 'the set-up');
  assert.equal(of(call(sim, sim.wing.find((w) => w.mate)).events, 'helpCall').length, 1);
  assert.equal(of(thinned(sim).events, 'rescue').length, 0);
  assert.ok(!sim.player.perkUses.rescue);
});

test('one with a score to settle leaves it to come for you, and goes back to it', () => {
  const sim = squadronSim({ wing: 1, seed: 1 });
  sim.phaseTimer = Infinity;
  sim.invincible = true;
  step(sim, 3);
  const [w] = sim.wing.filter((s) => s.mate), f = sim.player.flight;
  w.mate.trust = 2;
  w.temper.roam = 5000;
  sim.lead.shotAt = 1e9; // you lead, so they hunt
  const [rival] = sim.spawnFlight(flightOf('compact', 1, 1).map((p) => ({ ...p })), f.position.clone().addScaledVector(forwardOf(f.quaternion, new Vector3()), 500));
  w.pilot.sworn = { to: rival.pilot.id, name: rival.pilot.callsign };
  step(sim, 3, () => { sim.player.dmg.hull = sim.player.dmg.hullMax; });
  assert.equal(w.mind.foe, rival, 'the set-up');
  const { shooter, events } = thinned(sim);
  assert.equal(of(events, 'rescue').length, 1);
  const on = [];
  const keep = () => {
    for (const s of [shooter, rival, w]) s.dmg.hull = s.dmg.hullMax;
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    shooter.stun = 1;
    Object.assign(sim.hurtYou, { by: shooter.id, at: sim.time });
    on.push(w.mind.foe);
  };
  step(sim, 2, keep);
  assert.ok(on.slice(5).every((e) => e === shooter));
  step(sim, 6, keep);
  assert.equal(w.mind.foe, rival);
});

test('with no squadmate flying, nobody calls, comes or warns, and the only mark that moves a ship is never up', () => {
  for (const wing of [0, 3]) {
    const sim = squadronSim({ wing, mates: 0, seed: 5 });
    sim.player.dmg.floor = 0.1;
    let guarded = 0;
    const events = [];
    for (let i = 0; i < 60 / DT; i++) {
      sim.step(DT, controls(sim, { throttle: 0.5, fire: i % 90 < 45 }));
      events.push(...sim.drainEvents());
      if (sim.aid.guard) guarded++;
    }
    assert.equal(guarded, 0);
    assert.deepEqual(events.filter((ev) => ['helpCall', 'helped', 'rescue', 'tailWarned'].includes(ev.type)), []);
  }
});
