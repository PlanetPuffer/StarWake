// What the rogues' cruiser is heard by (src/audio/sheathear.js) and what the comms say of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSheathEar } from '../src/audio/sheathear.js';
import { messageFor } from '../src/ui/messages.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { SHOCK, attacks } from '../src/sim/roguecruiserguns.js';

function ear() {
  const played = [];
  const audio = new Proxy({}, { get: (_, name) => (...args) => {
    const place = args.at(-1);
    played.push(name === 'cut' ? { name, of: place } : { name, level: place.level, least: place.least, of: place.of, ...(args.length > 1 && { seconds: args[0] }) });
  } });
  const cruiser = { arms: { yours: true } }; // the one rogues' cruiser there is, its id 1
  const hear = createSheathEar(audio, (pos, { least = 0, level = 1, of = null } = {}) => ({ least, level, of }), (id) => (id === 1 ? cruiser : undefined));
  return { played, cruiser, burns: (id) => hear.burns({ type: 'lampBurn', id, from: {}, to: {} }), told: (what, time, more = {}) => hear.told({ type: 'sheath', what, id: 1, pos: {}, ...more }, time) };
}

test('it is heard launching, opening and shutting', () => {
  const { played, told } = ear();
  told('launch', 1); told('opens', 2); told('home', 3);
  assert.deepEqual(played.map((p) => p.name), ['jetLeap', 'cageShuts', 'cageShuts']);
});

test('its jets hiss by how hard they push, one hiss at a time however they flicker', () => {
  const { played, told } = ear();
  for (let i = 0; i < 60; i++) told('jet', 10 + i / 60, { push: i % 2 });
  assert.equal(played.length, 1);
  told('jet', 11.2, { push: 1 });
  assert.equal(played.length, 2);
  assert.ok(played.every((p) => p.name === 'jetsCatch') && played[0].level < played[1].level, JSON.stringify(played));
});

test('a new run, its time begun again, is heard at once', () => {
  const { played, told } = ear();
  told('jet', 40, { push: 1 }); told('jet', 2, { push: 1 });
  assert.equal(played.length, 2);
});

const WARNINGS = { lamps: 'rogueLamps', lightning: 'rogueBolt', thorns: 'rogueThorns', spit: 'rogueSpit' };

test('each attack has a warning of its own, as long as till it strikes', () => {
  assert.deepEqual(Object.keys(WARNINGS).sort(), Object.keys(attacks({})).sort(), 'every attack it has');
  for (const [attack, name] of Object.entries(WARNINGS)) {
    const { played, told } = ear();
    told('warns', 1, { attack, time: 2.5 });
    assert.deepEqual([played[0].name, played[0].seconds, played[0].of], [name, 2.5, 1]);
    const { tell } = attacks({})[attack], { dur } = SOUNDS[name];
    assert.ok(Math.abs((typeof dur === 'function' ? dur(tell) : dur) - tell) < 0.05, `${name} ends as it strikes`);
  }
});

test('a warning at a squadmate, or under a rest, is quieter than one at you; a pair is both heard', () => {
  const { played, told } = ear();
  told('warns', 1, { attack: 'lamps', time: 2 }); told('warns', 1, { attack: 'thorns', time: 1, mate: 7 }); told('warns', 1, { attack: 'spit', time: 1, under: true });
  const [you, mate, under] = played;
  assert.equal(played.length, 3);
  assert.ok(you.least === 1 && you.level === 1, 'yours from however far');
  assert.ok(mate.least === 0 && mate.level < under.level && under.level < you.level && under.least < you.least);
});

test('its thorns leaving and its spit are heard, the spit for as long as it lasts', () => {
  const { played, told } = ear();
  told('thorns', 1, { gun: 4, thrown: 9 }); told('spit', 2, { gun: 5, time: 1.8 });
  assert.deepEqual(played.map((p) => [p.name, p.seconds]), [['rogueThrown', undefined], ['rogueSpits', 1.8]]);
  assert.equal(SOUNDS.rogueSpits.dur(1.8), 1.8);
});

test('a shock crackles for as long as it bites, begun again by a second hit; a squadmate\u2019s from where they are', () => {
  const { played, told } = ear();
  told('shocks', 1, { who: 0 }); told('shocks', 2, { who: 7, mate: 7 });
  assert.deepEqual(played.map((p) => p.name), ['cut', 'rogueShock', 'cut', 'rogueShock']);
  const [cut, you, , mate] = played;
  assert.ok(cut.of === you.of && you.of !== mate.of, 'the one before it ends, and no other');
  assert.ok(you.least === 1 && mate.least === 0 && mate.level < you.level);
  assert.ok(SOUNDS.rogueShock.dur >= SHOCK.time);
});

test('its lamp burning a missile is heard; a navy cruiser\u2019s stays silent', () => {
  const { played, burns } = ear();
  burns(1); // by whose it is, whether or not it has been told of
  burns(2); // a navy's, with an id the rogues' cruiser does not hold
  assert.deepEqual(played.map((p) => p.name), ['rogueBurn']);
});

test('the comms say it comes, that it leaves hurt, and that it breaks up', () => {
  const says = (ev) => messageFor(ev, {})?.news.text;
  assert.match(says({ type: 'sheath', what: 'comes' }), /^A ROGUE CRUISER IS HERE/);
  assert.match(says({ type: 'sheath', what: 'leaves' }), /^THE ROGUE CRUISER IS HURT/);
  assert.equal(says({ type: 'cruiserDown', design: 'sheath' }), 'THE ROGUE CRUISER IS BREAKING UP');
  for (const what of ['opens', 'home', 'launch', 'jet', 'gone']) assert.equal(messageFor({ type: 'sheath', what }, {}), null, what);
});

test('a warning at neither you nor a squadmate is not played as yours', () => {
  const { played, cruiser, told } = ear();
  cruiser.arms.yours = false;
  told('warns', 1, { attack: 'lamps', time: 2.25 });
  assert.ok(played[0].least === 0 && played[0].level < 1, 'only from where it is, and quieter');
});
