// What the ears are told of a Ghost (docs/superpowers/specs/2026-12-24-ghost-boss-design.md §7): each of its moments has its
// sound, from where it is, and in the dark they say no more than §6 lets them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera, Vector3 } from 'three';
import { createGhostEar } from '../src/audio/ghostear.js';
import { createHearing } from '../src/audio/hearing.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { forwardOf } from '../src/sim/flight.js';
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

test('a fight is heard: each fade, each kick, each strike and its walls, each chase and each overshoot', () => {
  const { heard, named, hears } = listening(), did = { fade: 0, strike: 0, wall: 0, forced: 0, kick: 0, over: 0 };
  let mode = null, kick = 0, shown = 0;
  dogfight({ seed: 3, seconds: 80, each: (sim, { ai }, lost, events) => {
    for (const e of events) if (e.type === 'ghost' && e.what in did) did[e.what]++;
    did.kick += ai.kick > 0 && kick <= 0;
    did.over += ai.mode === 'over' && mode === 'chase';
    [mode, kick] = [ai.mode, ai.kick];
    const n = heard.length;
    hears(sim, events);
    if (sim.boss?.hidden) for (const [name, { near }] of heard.slice(n)) {
      assert.ok(['ghostHum', 'ghostCough', 'ghostFades'].includes(name), `${name} in the dark`);
      assert.ok(near >= 0.12, 'never out of hearing');
    } else shown += heard.slice(n).filter(([name]) => name === 'ghostHum').length;
  } });
  assert.ok(did.fade > 1 && did.over > 0 && did.kick > 2, JSON.stringify(did));
  for (const [name, n] of [['ghostFades', did.fade], ['ghostRises', did.strike], ['ghostWall', did.wall], ['ghostForced', did.forced], ['ghostCough', did.kick], ['ghostPasses', did.over]]) assert.equal(named(name).length, n, name);
  assert.equal(shown, 0, 'its hum is the dark\'s alone');
  assert.ok(named('ghostBehind').length > 2 && named('ghostWarms').length > 0);
});

test('its hum runs on while it is dark, one into the next, on the side it is', () => {
  const { sim, boss } = met({}), { named, hears } = listening(), f = sim.player.flight;
  sim.step(DT, controls(sim));
  for (let t = 0; t < 5; t += DT) {
    Object.assign(boss.ai, { mode: 'dark', t: 0, kick: 0 });
    boss.flight.position.copy(f.position).add(new Vector3(200, 0, 0));
    sim.step(DT, controls(sim));
    hears(sim, sim.drainEvents());
  }
  const hums = named('ghostHum');
  assert.ok(hums.length >= 4 && hums.length <= 5, `${hums.length}`);
  for (let i = 1; i < hums.length; i++) assert.ok(hums[i][2] - hums[i - 1][2] < SOUNDS.ghostHum.dur, 'no gap between two');
  assert.ok(hums.every(([, { side }]) => side > 0.3), 'to the right');
});

test('on a wingman\'s tail its engines are not at your back, and killed by your shot its end is heard once', () => {
  const { sim, boss } = met({}), { named, hears } = listening(), f = sim.player.flight;
  sim.step(DT, controls(sim));
  hears(sim, sim.drainEvents());
  Object.assign(boss.ai, { mode: 'chase', t: 0 });
  Object.assign(boss.ai.tail, { on: false });
  hears(sim, []);
  assert.equal(named('ghostBehind').length, 0, 'not there yet');
  boss.dmg.shield = 0; boss.dmg.hull = 1;
  boss.flight.position.copy(f.position).addScaledVector(forwardOf(f.quaternion, new Vector3()), 80);
  sim.projectiles.spawn({ pos: boss.flight.position.clone().add(new Vector3(0, -8, 0)), vel: new Vector3(0, 600, 0), damage: 500, owner: 'player', life: 1, radius: 0.6 });
  for (let t = 0; t < 1; t += DT) {
    sim.step(DT, controls(sim));
    hears(sim, sim.drainEvents());
  }
  assert.equal(boss.alive, false);
  assert.equal(named('ghostEnds').length, 1);
});
