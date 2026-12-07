// Squad voices (docs/superpowers/specs/2026-12-07-squad-voices-design.md): your named squadron mates call out what
// happens on the wing. A pure radio: the lines, drawn from small pools by the speaker's habit or temper, the gaps that
// keep it from chattering, and the priority that lets a downing through.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { CALLS, CUT_GAP, LINES, PILOT_GAP, RADIO_GAP, URGENT, createRadio, nameOf, poolFor } from '../src/sim/radio.js';
import { HABIT_IDS } from '../src/sim/pilots.js';

const STEADY = Object.freeze({ accuracy: 0.5, aggression: 0.5, nerve: 0.5, reflexes: 0.5 });
let ids = 0;
const mate = (habit = 'stubborn', traits = STEADY, callsign = 'KITE') => ({ id: `p${ids++}`, callsign, habit, traits });
const radio = (seed = 1) => createRadio(createRng(seed).fork('radio'));

test('every call has a priority, odds and a base pool; every pool two lines or more, each short; a downing is urgent', () => {
  for (const [what, c] of Object.entries(CALLS)) {
    assert.ok(c.priority >= 1 && c.priority <= URGENT, what);
    assert.ok(c.odds > 0 && c.odds <= 1, what);
    assert.ok(LINES[what]?.base?.length >= 2, `${what} has a base pool`);
    for (const [pool, lines] of Object.entries(LINES[what])) {
      assert.ok(pool === 'base' || pool === 'bold' || pool === 'shaky' || HABIT_IDS.includes(pool), `${what}.${pool}`);
      assert.ok(lines.length >= 2, `${what}.${pool}: two lines or more, so none is said twice running`);
      for (const l of lines) assert.ok(l.length > 0 && l.length <= 40, `${what}.${pool}: "${l}"`);
    }
  }
  assert.equal(CALLS.down.priority, URGENT);
  assert.ok(Object.keys(LINES).every((w) => Object.hasOwn(CALLS, w)));
});

test("the owner's lines are there: breaking off, the one on your six, a mate down", () => {
  assert.ok(LINES.break.base.includes("breaking off, hull's gone"));
  assert.ok(LINES.save.base.includes('got the one on your six'));
  assert.ok(LINES.down.base.includes('{who} is down!'));
});

test("a mate speaks their habit's lines where it has them, else their temper's, else the base", () => {
  assert.equal(poolFor('arrive', mate('guardian')), LINES.arrive.guardian);
  assert.equal(poolFor('break', mate('guardian')), LINES.break.base, 'a guardian has no breaking-off lines of their own');
  assert.equal(poolFor('break', mate('stubborn', { ...STEADY, nerve: 0.2 })), LINES.break.shaky, 'low nerve: shaky');
  assert.equal(poolFor('kill', mate('stubborn', { ...STEADY, aggression: 0.9 })), LINES.kill.bold, 'aggressive: bold');
  assert.equal(poolFor('kill', mate('stubborn', { ...STEADY, aggression: 0.9, nerve: 0.1 })), LINES.kill.shaky, 'shaky wins over bold');
  assert.equal(poolFor('kill', mate('hunter', { ...STEADY, nerve: 0.1 })), LINES.kill.hunter, 'the habit over the temper');
  for (const what of Object.keys(CALLS)) assert.ok(poolFor(what, mate()).length > 0, what);
});

test("a line says who speaks (their callsign as a name), and fills in who is down and which rival fell", () => {
  assert.equal(nameOf('KITE'), 'Kite');
  assert.equal(nameOf('SEAGLASS'), 'Seaglass');
  const r = radio();
  const down = r.say({ what: 'down', by: mate('stubborn', STEADY, 'LARK'), who: 'MOTH' }, 0);
  assert.equal(down.name, 'Lark');
  assert.equal(down.what, 'down');
  assert.match(down.text, /Moth/);
  assert.doesNotMatch(down.text, /\{|\}/);
  const fell = r.say({ what: 'rival', by: mate('stubborn', STEADY, 'WREN'), foe: 'ANVIL' }, 100);
  assert.match(fell.text, /Anvil/);
});

test('the radio keeps a gap between lines, and longer between one pilot\'s; a weightier line cuts in; a downing is always heard', () => {
  const r = radio(), a = mate('stubborn', STEADY, 'KITE'), b = mate('stubborn', STEADY, 'WREN');
  assert.ok(r.say({ what: 'arrive', by: a }, 10));
  assert.equal(r.say({ what: 'back', by: b }, 10 + RADIO_GAP - 0.1), null, 'too soon after the last');
  assert.ok(r.say({ what: 'back', by: b }, 10 + RADIO_GAP));
  assert.equal(r.say({ what: 'hurt', by: a }, 10 + PILOT_GAP - 0.1), null, 'too soon for that pilot');
  assert.ok(r.say({ what: 'hurt', by: a }, 10 + PILOT_GAP));
  const t = 10 + PILOT_GAP;
  assert.equal(r.say({ what: 'break', by: b }, t + CUT_GAP - 0.1), null, 'even a weightier line waits a moment');
  assert.ok(r.say({ what: 'break', by: a }, t + CUT_GAP), 'a weightier line cuts in, even the same pilot\'s');
  assert.equal(r.say({ what: 'back', by: b }, t + CUT_GAP + 0.5), null, 'chatter waits on it');
  assert.ok(r.say({ what: 'down', by: b, who: 'KITE' }, t + CUT_GAP + 0.1), 'a downing is heard at once');
  assert.ok(r.say({ what: 'down', by: b, who: 'ORCA' }, t + CUT_GAP + 0.2), 'and another');
});

test("coming back answers breaking off: heard whatever the pilot's gap, once the air is clear", () => {
  const r = radio(), a = mate();
  assert.ok(r.say({ what: 'break', by: a }, 0));
  assert.equal(r.say({ what: 'back', by: a }, RADIO_GAP - 0.1), null, 'the radio gap still holds');
  assert.ok(r.say({ what: 'back', by: a }, RADIO_GAP));
  assert.equal(r.say({ what: 'hurt', by: a }, 2 * RADIO_GAP), null, 'anything else waits on the pilot gap');
});

test("a plain kill is called only at its odds, a pilot never says the same line twice running, and it's all deterministic", () => {
  const heard = (seed) => {
    const r = radio(seed), a = mate();
    return Array.from({ length: 200 }, (_, i) => r.say({ what: 'kill', by: a }, i * 100)?.text ?? null);
  };
  const lines = heard(3);
  const share = lines.filter(Boolean).length / lines.length;
  assert.ok(Math.abs(share - CALLS.kill.odds) < 0.1, `${share}`);
  const said = lines.filter(Boolean);
  for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1]);
  assert.deepEqual(heard(3), lines, 'the same seed, the same radio');
  assert.notDeepEqual(heard(4), lines);
});

test('the voice for the wing is drawn from the mates there are, and none with none', () => {
  const r = radio(), ms = [mate(), mate(), mate()];
  assert.ok(ms.includes(r.pick(ms)));
  assert.equal(r.pick([]), null);
});
