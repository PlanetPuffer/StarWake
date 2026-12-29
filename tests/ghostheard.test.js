// What the ears are told of a Ghost (docs/superpowers/specs/2026-12-24-ghost-boss-design.md §7): each of its moments has its
// sound, from where it is, and in the dark they say no more than §6 lets them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createGhostEar } from '../src/audio/ghostear.js';
import { createHearing } from '../src/audio/hearing.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { mateOf } from '../src/sim/bossquarry.js';
import { forwardOf } from '../src/sim/flight.js';
import { onYourTail } from '../src/sim/ghostfight.js';
import { dogfight, met } from './ghostkit.js';
import { DT, controls } from './simkit.js';

/** An ear, and what it `heard`, `[name, place, at]` each; `hears(sim, events)`, one frame. */
function listening() {
  const heard = [], camera = new PerspectiveCamera(), place = createHearing(camera);
  let now = 0;
  const audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], name); heard.push([name, { ...args.at(-1) }, now]); } });
  const ear = createGhostEar(audio, place);
  return { heard, named: (name) => heard.filter(([n]) => n === name), hears(sim, events) {
    now = sim.time;
    camera.position.copy(sim.player.flight.position);
    camera.quaternion.copy(sim.player.flight.quaternion);
    for (const e of events) if (e.type === 'ghost') ear.told(e);
    ear.listen(sim);
  } };
}

const DIM = 0.35; // how near its sounds in the dark are, wherever it is

test('a fight is heard: each fade, kick, strike, wall and overshoot, each time its guns warm behind you, and in the dark no more than that', () => {
  const { heard, named, hears } = listening(), did = { fade: 0, strike: 0, wall: 0, forced: 0, kick: 0, over: 0, warm: 0 };
  let mode = null, kick = 0, told = false, behind = null;
  dogfight({ seed: 3, seconds: 120, each: (sim, boss, lost, events) => {
    const { ai } = boss, n = heard.length;
    for (const e of events) if (e.type === 'ghost' && e.what in did) did[e.what]++;
    did.kick += ai.kick > 0 && kick <= 0;
    did.over += ai.mode === 'over' && mode === 'chase';
    if (ai.lay <= 0) told = false;
    else if (onYourTail(boss) && !told) { did.warm++; told = true; }
    [mode, kick] = [ai.mode, ai.kick];
    hears(sim, events);
    const now = heard.slice(n);
    if (onYourTail(boss)) {
      if (now.some(([name]) => name === 'ghostBehind')) behind = sim.time;
      assert.ok(behind !== null && sim.time - behind < 0.6 + 2 * DT, 'its engines from the moment it is there, and all the while');
    } else behind = null;
    for (const [name, { near }] of now) {
      assert.ok(!sim.boss?.hidden || ['ghostHum', 'ghostCough', 'ghostFades'].includes(name), `${name} in the dark`);
      if (name === 'ghostHum' || name === 'ghostCough') assert.deepEqual([ai.mode, near], ['dark', DIM], name);
    }
  } });
  assert.ok(did.fade > 1 && did.over > 2 && did.kick > 5 && did.warm > 1, JSON.stringify(did));
  for (const [name, n] of [['ghostFades', did.fade], ['ghostRises', did.strike], ['ghostWall', did.wall], ['ghostForced', did.forced], ['ghostCough', did.kick], ['ghostPasses', did.over], ['ghostWarms', did.warm]]) assert.equal(named(name).length, n, name);
});

/** An ear at a Ghost held `off` (right, up, back) of you: `holds(seconds, ai)`, what is `heard` with its `ai` as given. */
function held(off) {
  const { sim, boss } = met({}), ear = listening(), { position } = sim.player.flight;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  return { sim, boss, ...ear, holds(seconds, ai) {
    for (let t = 0; t < seconds; t += DT) {
      const { tail, ...rest } = ai;
      Object.assign(boss.ai, rest);
      if (tail) Object.assign(boss.ai.tail, tail);
      boss.flight.position.copy(position).add(off);
      sim.time += DT;
      ear.hears(sim, []);
    }
  } };
}

test('its hum runs on while it is dark, one into the next, as loud from near as from far, on the side it is', () => {
  for (const x of [80, 200, 600]) {
    const { named, holds } = held(new Vector3(x, 0, 0));
    holds(5, { mode: 'dark', kick: 0 });
    const hums = named('ghostHum');
    assert.ok(hums.length >= 4 && hums.length <= 5, `${hums.length}`);
    for (let i = 1; i < hums.length; i++) assert.ok(hums[i][2] - hums[i - 1][2] < SOUNDS.ghostHum.hold, 'no gap between two, and the music stays down');
    assert.ok(hums.every(([, { near, side }]) => near === DIM && side > 0.3), 'to the right');
  }
});

test('on your tail it is heard however far back; on a wingman\'s, or with you dead, not at all', () => {
  const chase = { mode: 'chase', tail: { on: true }, lay: 0.5 };
  const yours = held(new Vector3(0, 0, 500));
  yours.holds(1, chase);
  assert.deepEqual(yours.heard.map(([name, { near }]) => [name, near]), [['ghostBehind', 0.3], ['ghostWarms', 0.3], ['ghostBehind', 0.3]]);
  const theirs = held(new Vector3(0, 0, 100));
  theirs.boss.ai.marks = { chase: { on: { id: 'mate' } } };
  assert.ok(mateOf(theirs.boss, 'chase'), 'after a wingman');
  theirs.holds(1, chase);
  assert.deepEqual(theirs.heard, []);
  const dead = held(new Vector3(0, 0, 100));
  dead.sim.player.alive = false;
  dead.holds(1, chase);
  assert.deepEqual(dead.heard, []);
});

test('a strike at you is heard however far off, one at a wingman only as near as it is', () => {
  const { sim, named, hears } = held(new Vector3()), pos = sim.player.flight.position.clone().add(new Vector3(0, 0, -640));
  hears(sim, [{ type: 'ghost', what: 'strike', pos }, { type: 'ghost', what: 'strike', pos, mate: 'm' }]);
  const [yours, theirs] = named('ghostRises');
  assert.ok(yours[1].near === 0.3 && theirs[1].near < 0.01);
});

test('a jump is heard from where it will come out, then as your own; one broken, as its veil is', () => {
  const { heard, hears } = listening(), { sim, boss } = met({}), pos = new Vector3(0, 0, 900);
  sim.step(DT, controls(sim));
  for (const what of ['opens', 'jumped', 'broken']) hears(sim, [{ type: 'ghost', what, id: boss.id, pos }]);
  assert.deepEqual(heard.map(([name]) => name), ['ghostGathers', 'phaseblink', 'ghostForced']);
  assert.ok(heard[0][1].near >= 0.3 && heard[1][1].near >= 0.3, 'however far off');
});

test('killed by your shot its end is heard once; gone alive, not', () => {
  const { sim, boss } = met({}), { named, hears } = listening(), f = sim.player.flight;
  const steps = (seconds) => { for (let t = 0; t < seconds; t += DT) { sim.step(DT, controls(sim)); hears(sim, sim.drainEvents()); } };
  steps(DT);
  boss.dmg.shield = 0; boss.dmg.hull = 1;
  boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), 80);
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, -8, 0)), vel: new Vector3(0, 600, 0), damage: 500, owner: 'player', life: 1, radius: 0.6 });
  steps(1);
  assert.equal(boss.alive, false);
  assert.equal(named('ghostEnds').length, 1);
  const other = listening(), { sim: next } = met({});
  other.hears(next, []);
  other.hears({ ...next, time: 0, player: next.player, boss: null }, []); // the next sector
  assert.equal(other.named('ghostEnds').length, 0);
});
