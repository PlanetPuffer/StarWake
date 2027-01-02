// What the comms say of a battle on the ground (src/sim/warwords.js), and what else tells it: the marks, the radar's line, a dropship's bracket.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APART, SAID, WAITS, createWords, waveLine } from '../src/sim/warwords.js';
import { groundMark, groundText, lineBefore } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { createFront, radarFront } from '../src/ui/radarmodel.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

test('each line once, at most one in eight seconds, none that has waited too long, and the last before all that waited', () => {
  let t = 0;
  const out = [], w = createWords((text) => out.push([t, text]), () => t), till = (end) => { for (; t < end; t += 0.5) w.step(); };
  w.say('a'); w.say('a'); w.say('b'); w.say('c'); w.say(['b', 'd']);
  till(60);
  assert.deepEqual(out, [[0, 'a'], [APART, 'b']], `the others waited past ${WAITS} s`);
  w.say('a'); w.say(['b', 'd', 'e']);
  till(62);
  w.say('f'); w.say('g', true);
  till(70);
  w.last('end');
  till(90);
  assert.deepEqual(out.slice(2), [[60, 'e'], [68, 'g'], [76, 'end']].map(([at, l]) => [at, l]));
});

test('one that is no longer so as its turn comes is not said, and the next has that turn', () => {
  let t = 0, holds = true;
  const out = [], w = createWords((text) => out.push([t, text]), () => t), till = (end) => { for (; t < end; t += 0.5) w.step(); };
  w.say('a'); w.say('b'); w.say('c', true, WAITS, () => holds); w.say('d', true, WAITS, () => !holds);
  till(4);
  assert.deepEqual(out, [[0, 'c']]);
  w.say('e', true, WAITS, () => holds);
  holds = false;
  till(APART + 4);
  assert.deepEqual(out.slice(1), [[APART, 'a']]);
});

test('a whole battle is told so: the start, every wave of theirs, the dropships, and how it ended with the gate', () => {
  for (const [role, side] of [['attack', 'compact'], ['defend', 'hegemony']]) {
    const sim = warSim({ role, side, sector: 8, seed: 3, forces: null }), said = [];
    sim.invincible = true;
    for (let i = 0; i < 1100 / DT && !(sim.groundFight.over && sim.gate); i++) {
      sim.player.flight.position.set(0, 1100, 0);
      sim.step(DT, controls(sim));
      for (const ev of sim.drainEvents()) if (ev.type === 'callout') said.push({ t: sim.time, text: ev.text });
    }
    for (let i = 0; i < 10 / DT; i++) { sim.step(DT, controls(sim)); for (const ev of sim.drainEvents()) if (ev.type === 'callout') said.push({ t: sim.time, text: ev.text }); }
    const texts = said.map((s) => s.text);
    assert.equal(texts[0], SAID[role]);
    assert.ok(texts.includes(waveLine(1, 2)), `${texts}`);
    assert.ok([SAID.won, SAID.lostAll, SAID.dryLost, SAID.dryWon].includes(texts.at(-1)), texts.at(-1));
    assert.equal(new Set(texts).size, texts.length, 'each once');
    said.slice(1).forEach((s, i) => assert.ok(s.t - said[i].t >= APART - 0.1, `${s.text} ${s.t - said[i].t} s after`));
  }
});

test("a pilot's first battle says how it is won, right after its first line, and no other does", () => {
  for (const first of [true, false]) {
    const sim = warSim({ sector: 3, forces: null, first }), said = [];
    sim.invincible = true;
    for (let i = 0; i < 40 / DT; i++) { sim.step(DT, controls(sim)); for (const ev of sim.drainEvents()) if (ev.type === 'callout') said.push(ev.text); }
    if (first) assert.deepEqual(said.slice(0, 3), [SAID.push, ...SAID.first]);
    else for (const line of SAID.first) assert.ok(!said.includes(line));
  }
});

test('a dropship with its load aboard has its bracket, and is no news of its own', () => {
  const sim = warSim({}), of = (friendly, loaded = true) => ({ alive: true, loaded, friendly, role: 'dropship', dmg: { hull: 1, hullMax: 2 } });
  assert.ok(groundMark(sim, of(false), 'target') && groundMark(sim, of(true), 'nest'));
  assert.ok(!groundMark(sim, of(false, false), 'target') && !groundMark(sim, of(true, false), 'nest'));
  assert.equal(groundText(of(true), 'nest', 312.4), 'DROPSHIP 312');
  assert.equal(messageFor({ type: 'dropship', by: 'compact' }, sim), null);
  assert.ok(messageFor({ type: 'dropship' }, sim).news, 'elsewhere it is');
});

test('the line has a gap among the marks where it runs, and lies across the radar between the armies', () => {
  const gaps = (sides) => sides.map((side, i, all) => lineBefore(all.map((s) => ({ side: s })), i)).flatMap((on, i) => (on ? [i] : []));
  assert.deepEqual(gaps(['a', 'a', null, 'b', 'b']), [2, 3]);
  assert.deepEqual(gaps(['a', 'b', 'b', 'b', 'b']), [1]);
  const sim = warSim({ role: 'push' }), g = sim.groundFight, { at } = g.field, me = { position: sim.player.flight.position.clone().set(at.x(g.front, 0), 300, at.z(g.front, 0)), quaternion: sim.player.flight.quaternion }, f = radarFront(sim, me, createFront());
  assert.ok(g.front >= g.places[1].u && g.front <= g.places[3].u, `${g.front}`);
  assert.ok(Math.hypot(f.x1 + f.x2, f.y1 + f.y2) < 1e-6 && Math.hypot(f.x1, f.y1) > 1, 'it runs through you, as you are over it, from rim to rim');
  assert.equal(radarFront(warSim({}).groundFight ? { ...sim, groundFight: null } : sim, me, createFront()), null);
});
