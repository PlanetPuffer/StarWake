// What the comms, the ears and the screen's edge are told of an Organ (docs/superpowers/specs/2026-12-25-organ-design.md §4):
// nothing in the middle of the screen, its first shudder at you said once, a wingman's as theirs, and each thing it does heard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createOrganEar } from '../src/audio/organear.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { soundFor } from '../src/sim/organfront.js';
import { BOSS_PHASE_NOTES, messageFor } from '../src/ui/messages.js';
import { bossSim } from './bossquarrykit.js';
import { DT, arena, controls, landed, openSpace, run } from './simkit.js';

const organs = (events, what) => events.filter((e) => e.type === 'organ' && (!what || e.what === what));
/** An Organ in open space with you held `off` from its middle. */
function met(off = new Vector3(0, 0, -420)) {
  const sim = openSpace(arena({}, {}, 3)), boss = landed(sim.spawnBoss(new Vector3(0, 0, 0), 'organ'));
  sim.invincible = false; // but with hull to spare
  Object.assign(sim.player.dmg, { hull: 1e5, hullMax: 1e5 });
  boss.flight.quaternion.identity();
  return { sim, boss, hold: (seconds, at = off) => run(sim, seconds, () => { sim.player.flight.position.copy(boss.flight.position).add(at); sim.player.flight.velocity.set(0, 0, 0); return controls(sim, { throttle: -1 }); }) };
}
const count = (asked, name) => asked.filter(([n]) => n === name).length;

test('its horns shaking at you is said once a fight, in the comms, and once that your hull rings; nothing else of it is said', () => {
  const { sim, hold } = met(), events = organs(hold(30));
  assert.ok(organs(events, 'shudder').length > 4 && organs(events, 'bite').length > 2);
  const lines = events.map((e) => messageFor(e, sim)).filter(Boolean);
  assert.deepEqual(lines.map((l) => l.news.text), ['ITS HORNS ARE SHAKING · CLIMB OR TURN AWAY · IT GOES PAST SHIELDS', 'YOUR HULL IS RINGING · ANOTHER NOW BITES DEEPER']);
  assert.ok(lines.every((l) => !l.centre && !l.turn), 'never in the middle');
});

test("a wingman's is said as theirs each time, and leaves yours still to be told", () => {
  const sim = bossSim({ boss: 'organ', number: 8, wing: 1, mates: 1, seed: 2 }), [mate] = sim.wing, of = (what, more) => messageFor({ type: 'organ', what, pos: new Vector3(), ...more }, sim);
  assert.equal(of('shudder', { mate: mate.id }).news.text, `SOUND ON ${mate.callsign}`);
  assert.equal(of('sound', { mate: mate.id }), null);
  assert.match(of('shudder', { first: true }).news.text, /SHAKING/);
});

test('its bar names its three stages', () => assert.deepEqual(BOSS_PHASE_NOTES.organ, { 1: 'HORNS', 2: 'SATELLITES OUT', 3: 'KEEL OPEN' }));

test('its satellites leaving is said once, in the comms, and that your hull rings; one singing at a wingman as theirs, at you not at all: that is heard and seen', () => {
  const { sim, boss, hold } = met();
  boss.phase = 2;
  const lines = organs(hold(12)).filter((e) => e.what !== 'shudder').map((e) => messageFor(e, sim)).filter(Boolean);
  assert.deepEqual(lines.map((l) => l.news.text), ['SATELLITES OUT · SOUND FROM THE SIDES', 'YOUR HULL IS RINGING · ANOTHER NOW BITES DEEPER']);
  assert.ok(lines.every((l) => !l.centre && !l.turn));
  const squad = bossSim({ boss: 'organ', number: 8, wing: 1, mates: 1, seed: 2 }), [mate] = squad.wing;
  assert.equal(messageFor({ type: 'organ', what: 'fill', pos: new Vector3(), mate: mate.id }, squad).news.text, `SOUND ON ${mate.callsign}`);
});

test('a loose satellite is heard to seek, to have its aim, and to sing, in that order and in time with it', () => {
  const { sim, boss, hold } = met(), asked = [], ear = createOrganEar(new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], name); asked.push([name, args[0]]); } }), () => ({ near: 1 }));
  boss.phase = 2;
  hold(3);
  boss.ai.wait = Infinity;
  for (const e of organs(hold(4))) ear.told(e, sim);
  const at = asked.findIndex(([n]) => n === 'satelliteSeeks');
  assert.deepEqual(asked.slice(at).filter(([n]) => n !== 'hullRings').slice(0, 3).map(([n]) => n), ['satelliteSeeks', 'satelliteAims', 'soundLeaves']);
  assert.ok(asked[at][1] === 0.5 && Math.abs(asked.find(([n]) => n === 'satelliteAims')[1] - 0.5) < 0.02);
});

test('each thing it does is heard, yours louder than a wingman\'s; the chord, its horns and its satellites each in their own voice', () => {
  const { sim, hold } = met(), asked = [], loud = [];
  const audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], `no sound ${name}`); asked.push([name, args]); } });
  const ear = createOrganEar(audio, (pos, how) => { assert.ok(pos.isVector3); loud.push(how?.least ?? 0); return { near: 1 }; });
  for (const e of organs(hold(20))) ear.told(e, sim);
  assert.ok(count(asked, 'hornsSwell') > 2 && count(asked, 'soundLeaves') > 2 && count(asked, 'jetsCatch') > 2 && count(asked, 'hullRings') > 0);
  const rings = asked.filter(([n]) => n === 'hullRings').map(([, [deep]]) => deep);
  assert.ok(rings.every((deep, i) => deep === Math.min(i + 1, 2)), `the second of its horns' rings harder: ${rings}`);
  assert.ok(asked.filter(([n]) => n === 'hornsSwell').every(([, [voice]]) => voice === 'chord'));
  assert.ok(loud[0] > 0.3);
  loud.length = 0;
  ear.told({ type: 'organ', what: 'shudder', pos: new Vector3(), mate: 7, great: true }, sim);
  ear.told({ type: 'organ', what: 'shudder', pos: new Vector3(), great: false, many: true }, sim);
  assert.deepEqual([loud[0], ...asked.slice(-2).map(([, [voice]]) => voice)], [0, 'horns', 'satellites']);
  const rung = count(asked, 'hullRings');
  ear.told({ type: 'organ', what: 'bite', pos: new Vector3(), id: 'another' }, sim);
  assert.equal(count(asked, 'hullRings'), rung, 'only your own hull rings');
});

test('a front coming at you hums, higher as it nears, and not once it is past or far to one side', () => {
  const { sim, boss, hold } = met(), steps = [], ear = createOrganEar({ soundNears: (step) => steps.push(step) }, () => ({ near: 1 }));
  while (!boss.ai.fronts.length) hold(DT);
  for (let i = 0; i < 160; i++) { hold(DT); ear.listen(sim); }
  assert.ok(steps.length >= 4 && steps.every((s, i) => !i || s >= steps[i - 1]) && steps.at(-1) >= 4, `${steps}`);
  boss.ai.fronts.splice(1);
  const [f] = boss.ai.fronts, had = steps.length;
  sim.player.flight.position.copy(f.from).addScaledVector(f.dir, f.flown - 20);
  for (let i = 0; i < 20; i++) { sim.time += 0.1; ear.listen(sim); }
  sim.player.flight.position.copy(f.from).addScaledVector(f.dir, f.flown + 60).add(new Vector3(200, 0, 0));
  for (let i = 0; i < 20; i++) { sim.time += 0.1; ear.listen(sim); }
  assert.equal(steps.length, had);
});

test('the arrow at the edge is for a sound that chose you: at its mouth as that shudders, then with the front, till it is past', () => {
  const { sim, boss, hold } = met(), out = new Vector3(), me = sim.player;
  while (!boss.ai.song) hold(DT);
  assert.equal(boss.ai.song.who, me);
  assert.ok(soundFor(sim, me, out).distanceTo(boss.ai.song.from) < 1e-6);
  assert.equal(soundFor(sim, { ...me }, out), null, 'none for another');
  while (!boss.ai.fronts.length) hold(DT);
  hold(1);
  assert.ok(soundFor(sim, me, out).distanceTo(me.flight.position) < 300);
  for (const f of boss.ai.fronts) f.flown = 900;
  boss.ai.song = null;
  assert.equal(soundFor(sim, me, out), null);
});
