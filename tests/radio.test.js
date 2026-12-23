// The radio (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2): who of your squadron speaks and what they
// say. A voice of layers, turns, no line twice in a run, a memory over runs, small talk that would rather be quiet, and
// the gaps and priorities that keep the air clear. The lines and their facts are in voices.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BANK, CALLS, CROWDED, CUT_GAP, PILOT_GAP, RADIO_GAP, STREAK_TIME, URGENT, createRadio, nameOf, speaks, temperOf } from '../src/sim/radio.js';
import { HEARD_MAX, bankHeard, heardRuns, lineKey } from '../src/sim/voices/heard.js';

const STEADY = Object.freeze({ accuracy: 0.5, aggression: 0.5, nerve: 0.5, reflexes: 0.5 });
let ids = 0;
/** A wingman as the radio reads one. */
const mate = (callsign = 'KITE', habit = 'stubborn', traits = STEADY, background = 'choir') => ({ pilot: { id: `p${ids++}`, callsign, habit, traits: { ...STEADY, ...traits }, background } });
const radio = (seed = 1, carried) => createRadio(createRng(seed).fork('radio'), carried);
/** Every line said by asking `r` for `what` from `from`, far apart, until it has nothing left or `most` asks. */
function drain(r, what, from, { most = 400, start = 0, ...more } = {}) {
  const said = [];
  for (let i = 0; i < most; i++) {
    const line = r.say({ what, from, ...more }, start + i * 100);
    if (line) said.push(line);
  }
  return said;
}
const keyOf = (what, text) => BANK[what].find((l) => l.text === text).key;

test('every call has a priority and odds, a downing is urgent, and only a downing', () => {
  assert.deepEqual(Object.keys(CALLS).sort(), Object.keys(BANK).sort(), 'every call has its lines, every line its call');
  for (const [what, c] of Object.entries(CALLS)) {
    assert.ok(c.priority >= 1 && c.priority <= URGENT, what);
    assert.ok(c.odds > 0 && c.odds <= 1, what);
    assert.equal(c.priority === URGENT, what === 'down', what);
  }
  const { arrive, wave, clear, kill, guard } = CALLS;
  assert.deepEqual([arrive.odds, wave.odds, clear.odds, kill.odds, guard.odds], [0.7, 0.5, 0.7, 1 / 8, 0.3], 'silence is a choice (§2.3)');
});

test("a guardian turning on the one shooting at you says so three times in ten: with lines enough to say, that keeps it as seldom heard as the owner asked (2026-12-22)", () => {
  let said = 0;
  for (let seed = 0; seed < 1000; seed++) if (radio(seed).say({ what: 'guard', from: [mate('OPAL', 'guardian')] }, 0)) said++;
  assert.ok(said > 250 && said < 350, `${said} in 1000`);
});

test('a voice is layers: anyone\'s lines, their habit\'s, their temper\'s and their background\'s, all together', () => {
  assert.equal(temperOf({ ...STEADY, nerve: 0.2 }), 'shaky');
  assert.equal(temperOf({ ...STEADY, aggression: 0.9 }), 'bold');
  assert.equal(temperOf({ ...STEADY, aggression: 0.9, nerve: 0.1 }), 'shaky', 'the nerve shows first');
  assert.equal(temperOf(STEADY), null);
  const w = mate('KITE', 'hunter', { nerve: 0.1 }, 'cards');
  const said = new Set(drain(radio(3), 'kill', [w], { most: 2000 }).map((l) => keyOf('kill', l.text)));
  const voices = new Set(BANK.kill.filter((l) => said.has(l.key)).map((l) => l.voice));
  assert.deepEqual([...voices].sort(), ['any', 'cards', 'hunter', 'shaky']);
  for (const l of BANK.kill) assert.equal(speaks(w.pilot, l), ['any', 'cards', 'hunter', 'shaky'].includes(l.voice), l.text);
});

test('a line about a fact is said only while it holds, and is likelier than the general ones', () => {
  const w = mate();
  const first = (is, seed) => {
    for (let t = 0; ; t += 100) {
      const line = radio(seed + t).say({ what: 'arrive', from: [w], is }, 0);
      if (line) return line.text;
    }
  };
  const about = BANK.arrive.filter((l) => l.needs.includes('ion')).map((l) => l.text);
  let ion = 0;
  for (let s = 0; s < 300; s++) {
    assert.ok(!about.includes(first((f) => f[0] === '!', s)), 'no storm, no word of one');
    if (about.includes(first((f) => f === 'ion', s))) ion++;
  }
  // Two storm lines at 3 each; anyone's two that need nothing... at 1, their habit's four and background's two at 2.
  const others = BANK.arrive.filter((l) => l.voice !== null && l.needs.length === 0 && speaks(w.pilot, l)).reduce((n, l) => n + l.weight, 0);
  const storm = BANK.arrive.filter((l) => l.needs.includes('ion')).reduce((n, l) => n + l.weight, 0);
  const share = storm / (storm + others);
  assert.ok(Math.abs(ion / 300 - share) < 0.09, `${ion / 300} against ${share}`);
});

test("a pilot's own line is twice as likely as one anyone might say", () => {
  const w = mate(), fits = BANK.hurt.filter((l) => l.needs.length === 0 && speaks(w.pilot, l));
  const own = new Set(fits.filter((l) => l.voice !== 'any').map((l) => l.text)), all = fits.length - own.size;
  assert.ok(own.size > 0 && all > 0, 'the set-up');
  let said = 0, mine = 0;
  for (let s = 0; s < 3000; s++) {
    const line = radio(s).say({ what: 'hurt', from: [w], is: () => false }, 0);
    if (!line) continue;
    said++;
    if (own.has(line.text)) mine++;
  }
  const share = (2 * own.size) / (2 * own.size + all);
  assert.ok(Math.abs(mine / said - share) < 0.04, `${mine / said} against ${share}`);
});

test('a line says who speaks, and fills in who is down, which rival fell and a count', () => {
  assert.equal(nameOf('KITE'), 'Kite');
  assert.equal(nameOf('SEAGLASS'), 'Seaglass');
  const r = radio();
  const down = r.say({ what: 'down', from: [mate('LARK')], who: 'MOTH' }, 0);
  assert.equal(down.name, 'Lark');
  assert.equal(down.what, 'down');
  assert.match(down.text, /Moth/);
  assert.match(r.say({ what: 'rival', from: [mate('WREN')], foe: 'ANVIL' }, 100).text, /Anvil/);
  assert.match(r.say({ what: 'count', from: [mate('WREN')], n: 'fifty' }, 200).text, /\bfifty\b/i);
});

test('no line is said twice in a run, whoever would say it; with nothing left nobody speaks, but of a mate down, one calling for help and one coming for you', () => {
  for (const what of Object.keys(CALLS)) {
    const said = drain(radio(5), what, [mate('KITE'), mate('LARK', 'hunter', {}, 'cards')], { most: 600, who: 'MOTH', foe: 'ANVIL', n: 'fifty', is: () => true }).map((l) => l.text);
    if (CALLS[what].again) {
      assert.equal(said.length, 600, `${what} is always heard`);
      const fresh = new Set(said).size;
      assert.equal(new Set(said.slice(0, fresh)).size, fresh, 'each line once first');
      for (let i = 1; i < said.length; i++) assert.notEqual(said[i], said[i - 1], 'then the one heard longest ago');
    } else {
      assert.ok(said.length > 0, what);
      assert.equal(new Set(said).size, said.length, what);
    }
  }
});

test('what was heard, and who has spoken, carry from sector to sector; the clocks do not', () => {
  const pair = [mate('KITE'), mate('LARK', 'hunter', {}, 'cards')];
  let carried = { heard: '', said: '', turns: {} };
  const said = [];
  for (let sector = 0; sector < 12; sector++) {
    const r = radio(sector, carried);
    const line = r.say({ what: 'break', from: pair }, 0); // at 0 again: the last sector's gap is over
    if (line) said.push(line);
    carried = { ...carried, ...r.carried };
  }
  assert.ok(said.length >= 4);
  assert.equal(new Set(said.map((l) => l.text)).size, said.length);
  const by = pair.map((w) => said.filter((l) => l.id === w.pilot.id).length);
  assert.deepEqual(by, pair.map((w) => carried.turns[w.pilot.id] ?? 0));
  assert.equal(carried.said.length, 4 * said.length, 'four characters a line');
});

test('for the wing it is whoever has spoken least, and of the able', () => {
  const [a, b, c] = [mate('KITE'), mate('LARK'), mate('WREN')];
  const r = radio(2, { turns: { [a.pilot.id]: 3, [b.pilot.id]: 1, [c.pilot.id]: 2 } });
  const order = [];
  for (let t = 0; order.length < 4; t += 100) {
    const line = r.say({ what: 'clear', from: [a, b, c] }, t);
    if (line) order.push(line.name);
  }
  assert.equal(order[0], 'Lark', 'the quietest first');
  assert.ok(!order.slice(0, 3).includes('Kite'));
  const near = radio(2, { turns: { [a.pilot.id]: 3 } });
  assert.ok(near.say({ what: 'break', from: [b] }, 0));
  assert.equal(near.say({ what: 'relaunch', from: [a, b] }, RADIO_GAP).name, 'Kite', 'Lark has just spoken');
});

test('across runs: what you have not heard goes first, then what you heard longest ago; small talk keeps quiet instead for three runs', () => {
  const w = mate('KITE', 'stubborn', {}, 'charts');
  const lines = BANK.clear.filter((l) => speaks(w.pilot, l) && l.needs.length === 0);
  const [old, older] = lines, rest = lines.slice(2).map((l) => l.key);
  const heard = [older.key, old.key, rest.slice(0, 2).join(''), rest.slice(2).join('')].filter(Boolean).join('|');
  const [first, second] = drain(radio(4, { heard }), 'clear', [w]);
  assert.equal(first.text, older.text, 'all heard: the one heard longest ago');
  assert.equal(second.text, old.text);
  const unheard = drain(radio(4, { heard: older.key }), 'clear', [w]);
  assert.equal(unheard.at(-1).text, older.text, 'the one heard comes last');

  const small = BANK.kill.filter((l) => speaks(w.pilot, l) && l.needs.length === 0).map((l) => l.key);
  assert.ok(CALLS.kill.small && !CALLS.clear.small);
  assert.deepEqual(drain(radio(4, { heard: small.join('') }), 'kill', [w]), [], 'all heard last run: nobody says a word');
  assert.ok(drain(radio(4, { heard: [small.join(''), 'AAAA', 'BBBB', 'CCCC'].join('|') }), 'kill', [w]).length > 0, 'three runs on they may again');
});

test('what is remembered: run by run, a line heard again counted once and as new, the last HEARD_MAX', () => {
  assert.equal(bankHeard('', 'AAAABBBB'), 'AAAABBBB');
  assert.equal(bankHeard('AAAABBBB', 'CCCCAAAA'), 'BBBB|CCCCAAAA');
  assert.equal(bankHeard('AAAA|BBBB', ''), 'AAAA|BBBB', 'a run that heard nothing pushes nothing out');
  let heard = '';
  for (let r = 0; r < 60; r++) heard = bankHeard(heard, Array.from({ length: 20 }, (_, i) => lineKey(`${r} ${i}`)).join(''));
  assert.equal(heardRuns(heard).flat().length, HEARD_MAX);
  assert.ok(heardRuns(heard).at(-1).includes(lineKey('59 19')));
  assert.ok(heard.length <= 4 * HEARD_MAX + 60, `${heard.length} characters`);
});

test('the radio keeps a gap between lines, and longer between one pilot\'s; a weightier line cuts in; a downing is always heard', () => {
  const r = radio(1), a = mate('KITE'), b = mate('WREN');
  const say = (what, w, t, more) => r.say({ what, from: [w], ...more }, t);
  assert.ok(say('relaunch', a, 10));
  assert.equal(say('relaunch', b, 10 + RADIO_GAP - 0.1), null, 'too soon after the last');
  assert.ok(say('relaunch', b, 10 + RADIO_GAP));
  assert.equal(say('relaunch', a, 10 + PILOT_GAP - 0.1), null, 'too soon for that pilot');
  assert.ok(say('relaunch', a, 10 + PILOT_GAP));
  const t = 10 + PILOT_GAP;
  assert.equal(say('rival', b, t + CUT_GAP - 0.1, { foe: 'ANVIL' }), null, 'even a weightier line waits a moment');
  assert.ok(say('rival', a, t + CUT_GAP, { foe: 'ANVIL' }), 'a weightier line cuts in, even the same pilot\'s');
  assert.equal(say('guard', b, t + CUT_GAP + 0.5), null, 'chatter waits on it');
  assert.ok(say('down', b, t + CUT_GAP + 0.1, { who: 'KITE' }), 'a downing is heard at once');
  assert.ok(say('down', b, t + CUT_GAP + 0.2, { who: 'ORCA' }), 'and another');
});

test('never over three lines in ten seconds or eight in a minute, a downing aside', () => {
  assert.deepEqual(CROWDED, [[3, 10], [8, 60]]);
  for (const seed of [1, 2, 3]) {
    const r = radio(seed), wing = ['KITE', 'WREN', 'LARK', 'OPAL'].map((c, i) => mate(c, ['hunter', 'grudge', 'jinker', 'guardian'][i]));
    const calls = ['kill', 'save', 'hurt', 'break', 'rival', 'clear', 'wave', 'guard'], times = [];
    for (let t = 0; t < 600; t += 0.25) if (r.say({ what: calls[Math.round(t * 4) % calls.length], from: wing, foe: 'ANVIL', is: () => true }, t)) times.push(t);
    for (const t of times) {
      assert.ok(times.filter((u) => u <= t && t - u < 10).length <= 3, `${t}`);
      assert.ok(times.filter((u) => u <= t && t - u < 60).length <= 8, `${t}`);
    }
  }
});

test("coming back answers breaking off: heard whatever the pilot's gap, once the air is clear", () => {
  let heard = 0;
  for (let seed = 0; seed < 40; seed++) {
    const r = radio(seed), a = mate();
    if (!r.say({ what: 'break', from: [a] }, 0)) continue;
    assert.equal(r.say({ what: 'back', from: [a] }, RADIO_GAP - 0.1), null, 'the radio gap still holds');
    if (!r.say({ what: 'back', from: [a] }, RADIO_GAP)) continue;
    heard++;
    assert.equal(r.say({ what: 'guard', from: [a] }, 2 * RADIO_GAP), null, 'anything else waits on the pilot gap');
  }
  assert.ok(heard > 10, `${heard}`);
});

test('a call is said at its odds, and the same seed says the same', () => {
  let said = 0;
  for (let seed = 0; seed < 800; seed++) if (radio(seed).say({ what: 'kill', from: [mate()] }, 0)) said++;
  assert.ok(Math.abs(said / 800 - CALLS.kill.odds) < 0.04, `${said / 800}`);
  const wing = [mate('KITE'), mate('LARK', 'hunter')];
  const flown = (seed) => ['arrive', 'wave', 'kill', 'save', 'kill', 'hurt', 'clear'].map((what, i) => radio(seed).say({ what, from: wing }, i * 60));
  assert.deepEqual(flown(3), flown(3));
});

test('the third kill within fifteen seconds is a streak, and starts the count again', () => {
  const r = radio();
  assert.deepEqual([0, 5, STREAK_TIME].map((t) => r.third('a', t)), [false, false, true]);
  assert.deepEqual([16, 17, 18].map((t) => r.third('a', t)), [false, false, true]);
  assert.deepEqual([100, 110, 116, 120].map((t) => r.third('a', t)), [false, false, false, true]);
  assert.equal(r.third('b', 120), false, 'each their own');
});

test('nobody to speak: nobody does', () => {
  assert.equal(radio().say({ what: 'down', from: [], who: 'KITE' }, 0), null);
});
