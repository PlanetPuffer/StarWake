// What the rogues' cruiser is heard by (src/audio/sheathear.js) and what the comms say of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSheathEar } from '../src/audio/sheathear.js';
import { messageFor } from '../src/ui/messages.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { SHOCK, attacks } from '../src/sim/roguecruiserguns.js';

function ear() {
  const played = [];
  const audio = new Proxy({}, { get: (_, name) => (...args) => {
    const place = args.at(-1);
    played.push(name === 'cut' ? { name, of: place } : { name, level: place.level, least: place.least, of: place.of, ...(args.length > 1 && { seconds: args[0] }), ...(args.length > 2 && { which: args[1] }), ...(place.side !== undefined && { side: place.side }) });
  } });
  const cruiser = { id: 1, arms: { yours: true }, fly: { charging: false, state: 'glide' }, flight: { position: new Vector3(0, 0, -300) } }; // the one rogues' cruiser there is, its id 1
  let there = true;
  const hear = createSheathEar(audio, (pos, { least = 0, level = 1, of = null } = {}) => ({ least, level, of }), (id) => (id === 1 && there ? cruiser : undefined));
  const rockets = [], shots = [], live = (list) => ({ forEachActive: (fn) => list.forEach(fn) });
  const sim = { time: 0, player: { flight: { position: new Vector3() } }, lines: [], ordnance: live(rockets), projectiles: live(shots) };
  /** A frame at the sim's `time`: what was played in it, as names. */
  const listen = (time = sim.time + 1 / 60) => { const from = played.length; sim.time = time; hear.listen(sim); return played.slice(from); };
  return { played, cruiser, sim, rockets, shots, listen, gone: () => { there = false; }, down: (id) => hear.down(id), burns: (id) => hear.burns({ type: 'lampBurn', id, from: {}, to: {} }), told: (what, time, more = {}) => hear.told({ type: 'sheath', what, id: 1, pos: {}, ...more }, time) };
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

const WARNINGS = { lamps: 'rogueLamps', lightning: 'rogueBolt', thorns: 'rogueThorns', spit: 'rogueSpit', great: 'rogueGreat', volley: 'rogueVolley', rockets: 'rogueRockets', charge: 'rogueCharge' };

test('each attack has a warning of its own, as long as till it strikes', () => {
  assert.deepEqual(Object.keys(WARNINGS).sort(), Object.keys(attacks({})).sort(), 'every attack it has');
  for (const [attack, name] of Object.entries(WARNINGS)) {
    const { played, told } = ear();
    told('warns', 1, { attack, time: 2.5 });
    assert.deepEqual([played[0].name, played[0].seconds, played[0].of], [name, 2.5, `1:${attack}`]);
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

test('the lamps\u2019 two strikes at once burn as one, for as long as they burn; the nose\u2019s cracks', () => {
  const { played, cruiser, told } = ear();
  told('strikes', 5, { attack: 'lamps', gun: 0, time: 0.55 }); told('strikes', 5, { attack: 'lamps', gun: 1, time: 0.55 });
  told('strikes', 6, { attack: 'lightning', gun: -1, time: 0.2 });
  told('strikes', 9, { attack: 'lamps', gun: 0, time: 0.55, mate: 7 });
  cruiser.arms.yours = false;
  told('strikes', 12, { attack: 'lightning', gun: -1, time: 0.2 });
  assert.deepEqual(played.map((p) => [p.name, p.seconds]), [['rogueLampsBurn', 0.55], ['rogueBoltStrikes', undefined], ['rogueLampsBurn', 0.55], ['rogueBoltStrikes', undefined]]);
  const [you, bolt, mate, other] = played;
  assert.ok(you.least === 1 && bolt.least === 1 && you.level === 1);
  for (const p of [mate, other]) assert.ok(p.least === 0 && p.level < 1, 'at another, only from where it is, and quieter');
});

test('a warned attack that fires nothing ends its own warning, no other attack\u2019s and no other ship\u2019s', () => {
  const { played, told } = ear();
  told('warns', 1, { attack: 'lamps', time: 2 }); told('warns', 1, { attack: 'thorns', time: 1 }); told('warns', 1, { id: 2, attack: 'lamps', time: 2 });
  told('stops', 2, { attack: 'lamps', gun: -1 });
  const [lamps, thorns, theirs, cut] = played;
  assert.deepEqual([cut.name, cut.of], ['cut', lamps.of]);
  assert.ok(lamps.of !== thorns.of && lamps.of !== theirs.of);
});

test('a cruiser gone takes all it sounded with it', () => {
  const { played, told, down } = ear();
  for (const attack of Object.keys(WARNINGS)) told('warns', 1, { attack, time: 2 });
  told('spit', 1, { gun: 5, time: 1.8 });
  const sounded = new Set(played.map((p) => p.of));
  down(1);
  const cuts = new Set(played.filter((p) => p.name === 'cut').map((p) => p.of));
  assert.deepEqual([...sounded].filter((of) => !cuts.has(of)), []);
});

test('the comms say it comes, that it leaves hurt, and that it breaks up', () => {
  const says = (ev) => messageFor(ev, {})?.news.text;
  assert.match(says({ type: 'sheath', what: 'comes' }), /^A ROGUE CRUISER IS HERE/);
  assert.match(says({ type: 'sheath', what: 'comes', found: true }), /^YOU FOUND A ROGUE CRUISER/);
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

const names = (played) => played.map((p) => p.name);
const at = (x, y, z) => new Vector3(x, y, z);

test('its great shot is one blow; its slug is heard as it goes by you, once', () => {
  const { played, shots, listen, told } = ear();
  const slug = { kind: 'slug', source: 1, pos: at(20, 0, -300), vel: at(0, 0, 700) };
  shots.push({ kind: 'slug', source: 9, pos: at(0, 0, 0), vel: at(0, 0, 700) }, slug);
  told('strikes', 1, { attack: 'great', gun: 1, time: 0.3 });
  assert.deepEqual(names(played), ['rogueGreatFires']);
  assert.deepEqual(listen(), [], 'still far off');
  slug.pos.z = -60;
  assert.deepEqual(names(listen()), ['rogueSlugPasses']);
  slug.pos.z = -30;
  assert.deepEqual(listen(), []);
});

test('a slug that goes wide of you, or ends before it reaches you, is not heard passing', () => {
  const { shots, listen, told } = ear();
  shots.push({ kind: 'slug', source: 1, pos: at(400, 0, -40), vel: at(0, 0, 700) });
  told('strikes', 1, { attack: 'great', gun: 1, time: 0.3 });
  assert.deepEqual(listen(), []);
  told('strikes', 5, { attack: 'great', gun: 1, time: 0.3 });
  shots[0] = { kind: 'slug', source: 1, pos: at(0, 0, -300), vel: at(0, 0, 700) };
  listen(); shots.length = 0; listen();
  shots.push({ kind: 'slug', source: 1, pos: at(0, 0, -40), vel: at(0, 0, 700) });
  assert.deepEqual(listen(), []);
});

test('the volley is four blows, each its own, right gun and left by turns to either side', () => {
  const { played, told } = ear();
  for (let round = 0; round < 2; round++) {
    told('warns', 1, { attack: 'volley', time: 1.5 });
    for (const gun of [3, 1, 3, 1]) told('strikes', 3, { attack: 'volley', gun, time: 0.3 });
  }
  const blows = played.filter((p) => p.name === 'rogueShellFires');
  assert.deepEqual(blows.map((p) => p.seconds), [0, 1, 2, 3, 0, 1, 2, 3]);
  const [left, right, again] = blows;
  assert.ok(left.side > 0.3 && right.side < -0.3 && again.side === left.side, JSON.stringify(blows.slice(0, 3)));
});

test('a volley with a lane never laid keeps each gun its own note', () => {
  const { played, told } = ear();
  told('warns', 1, { attack: 'volley', time: 1.5 });
  for (const gun of [1, 3, 1]) told('strikes', 3, { attack: 'volley', gun, time: 0.3 });
  assert.deepEqual(played.filter((p) => p.name === 'rogueShellFires').map((p) => p.seconds), [1, 0, 3]);
});

test('its great rockets leave, and are heard burning louder as they come, till none is left', () => {
  const { played, rockets, listen, told } = ear();
  const rocket = (x) => ({ kind: 'missile', owner: 'enemy', source: 1, pos: at(x, 0, 0) });
  rockets.push(rocket(500), rocket(600), { ...rocket(10), source: 9 });
  told('rockets', 1, { gun: 1, thrown: 2 });
  assert.deepEqual(played.map((p) => [p.name, p.seconds]), [['rogueRocketsAway', 2]]);
  const [far] = listen(1);
  assert.equal(far.name, 'rogueRocketBurns');
  assert.deepEqual(listen(1.05), [], 'one stretch at a time');
  rockets[0].pos.x = 80;
  const [near] = listen(1.3);
  assert.ok(near.level > far.level, `${near.level} over ${far.level}`);
  rockets.length = 0;
  assert.deepEqual(listen(1.6), [{ name: 'cut', of: far.of }]);
  assert.deepEqual(listen(1.9), []);
});

test('its charge: the engines from its launch, each beam for as long as it burns, cut at once as a peak goes or it ends', () => {
  const { cruiser, sim, listen, told } = ear();
  const beam = (peak) => ({ clearOf: cruiser, ship: { of: peak }, phase: 'hold', t: 7, from: at(0, 0, -200) });
  told('warns', 1, { attack: 'charge', time: 2.35 });
  Object.assign(cruiser.fly, { charging: true, state: 'shuts' });
  assert.deepEqual(listen(), [], 'not before it launches');
  cruiser.fly.state = 'run';
  sim.lines.push(beam('peak 1'), beam('peak 2'));
  assert.deepEqual(names(listen()), ['rogueEngines'], 'the beams are not burning yet');
  for (const l of sim.lines) l.phase = 'burn';
  const burns = listen();
  assert.deepEqual(burns.map((p) => [p.name, p.seconds, p.which]), [['rogueBeamBurns', 7, 0], ['rogueBeamBurns', 7, 1]]);
  assert.deepEqual(listen(), []);
  sim.lines.splice(0, 1);
  assert.deepEqual(listen(), [{ name: 'cut', of: burns[0].of }], 'the peak that went, and not the other');
  cruiser.fly.charging = false;
  sim.lines.length = 0;
  const over = listen();
  assert.equal(over.length, 2);
  assert.ok(over.every((p) => p.name === 'cut') && over.some((p) => p.of === burns[1].of), JSON.stringify(over));
  assert.ok(SOUNDS.rogueEngines.dur(8) >= 8 && SOUNDS.rogueBeamBurns.dur(7, 0) >= 7);
});

test('a cruiser out of the sim, or gone from the fight, takes what lasts with it, but not its rockets still flying', () => {
  for (const end of ['out', 'gone']) {
    const { played, cruiser, sim, rockets, listen, told, gone } = ear();
    Object.assign(cruiser.fly, { charging: true, state: 'run' });
    sim.lines.push({ clearOf: cruiser, ship: { of: 'peak 1' }, phase: 'burn', t: 7, from: at(0, 0, -200) });
    rockets.push({ kind: 'missile', owner: 'enemy', source: 1, pos: at(99, 0, 0) });
    told('jet', 1, { push: 1 });
    const sounded = listen(1).map((p) => p.of);
    assert.equal(sounded.length, 3);
    const from = played.length;
    if (end === 'gone') told('gone', 2);
    else { gone(); listen(2); }
    const cuts = played.slice(from).filter((p) => p.name === 'cut').map((p) => p.of);
    const rocket = sounded.find((of) => of.endsWith(':burning'));
    assert.deepEqual(sounded.filter((of) => !cuts.includes(of)), [rocket], end);
    assert.deepEqual(listen(3).map((p) => p.of), [rocket], `${end}: its rocket flies on, and is still heard`);
    rockets.length = 0;
    assert.deepEqual(listen(4), [{ name: 'cut', of: rocket }], end);
    assert.deepEqual(listen(5), [], end);
  }
});
