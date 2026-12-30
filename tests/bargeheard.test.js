// The prison barge's riot line, broadside and fire drums as they are heard (audio/bargeear.js) and said (ui/messages.js): a warning of its own
// for each, before it can hurt, over by the time it does; said for a squadmate when it is his; and nothing in the middle of the screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBargeEar } from '../src/audio/bargeear.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { BREAKS } from '../src/sim/bargebreak.js';
import { STORM } from '../src/sim/bargestorm.js';
import { BROADSIDE } from '../src/sim/bargebroadside.js';
import { FIRE_DRUMS } from '../src/sim/bargefuel.js';
import { RIDES } from '../src/sim/bargehatch.js';
import { messageFor } from '../src/ui/messages.js';
import { V, bolts, meet, on } from './bargelinekit.js';

/** What `ev` is heard as: `[name, args, place]`, each. */
function heard(ev) {
  const played = [], audio = new Proxy({}, { get: (_, name) => (...args) => { assert.ok(SOUNDS[name], `${name} is a sound`); played.push([name, args.slice(0, SOUNDS[name].takes), args[SOUNDS[name].takes]]); } });
  createBargeEar(audio, (pos, how) => ({ least: 0, ...how })).told(ev);
  return played;
}
const lasts = ([name, args]) => (typeof SOUNDS[name].dur === 'function' ? SOUNDS[name].dur(...args) : SOUNDS[name].dur);
/** Each attack: its warning, where one stands for it, from which stage, how long it warns, and whether it has begun to hurt. */
const ATTACKS = {
  line: { warns: 'riot', at: V(620, 60, -420), stage: 2, tell: RIDES.opens, does: ['launch', 'wall'], hurts: (m) => m.ai.line.ships.length > 0 },
  elites: { warns: 'elites', at: V(620, 60, -420), stage: 2, tell: RIDES.opens, does: ['launch'], hurts: (m) => m.ai.elites.ships.length > 0 },
  broadside: { warns: 'lights', at: V(420, -20, 0), stage: 2, tell: BROADSIDE.tell, does: ['window'], hurts: (m) => bolts(m.sim).length > 0 },
  fuel: { warns: 'rattles', at: V(0, 60, 800), stage: 3, tell: FIRE_DRUMS.tell, does: ['rolls'], hurts: (m) => m.ai.fuel.out.length > 0 },
};

for (const [what, { warns, at, stage, tell, does, hurts }] of Object.entries(ATTACKS)) test(`${what}: heard and said as it begins, before anything of it is out`, () => {
  const m = meet(at, { stage, wants: [what] });
  assert.ok(on(m, 25, () => m.events.some((e) => e.what === warns)));
  const from = m.sim.time, ev = m.events.find((e) => e.what === warns);
  assert.ok(!hurts(m), 'nothing yet');
  const [sound] = heard(ev), said = messageFor(ev, m.sim);
  assert.equal(SOUNDS[sound[0]].bus, 'warn');
  assert.ok(lasts(sound) <= tell + 1e-9 && sound[2].least >= 0.5, `${sound[0]}, ${lasts(sound)} s, at least ${sound[2].least}`);
  assert.ok(said.news && !said.centre && !said.turn, 'in the comms');
  assert.equal(said.news.tone, 'bad');
  const again = messageFor({ ...ev, first: undefined }, m.sim);
  assert.ok(again.news.text.length <= said.news.text.length && again.news.text !== said.news.text, 'shorter the next time');
  assert.ok(on(m, 25, () => hurts(m)));
  assert.ok(m.sim.time - from > tell - 0.05, `${m.sim.time - from}`);
  on(m, 12, () => does.every((d) => m.events.some((e) => e.what === d)));
  for (const d of does) assert.ok(heard(m.events.find((e) => e.what === d)).length > 0, d);
});

test('each has a sound of its own; for a squadmate it is no louder than he is near, and says whose it is', () => {
  const signs = new Set(), sim = { wing: [{ id: 7, callsign: 'WREN' }] };
  for (const [what, words] of [['riot', 'RIOT LINE'], ['lights', 'BROADSIDE'], ['rattles', 'FIRE DRUMS']]) {
    const ev = { type: 'barge', what, pos: V(), mate: 7 }, [[name, , place]] = heard(ev);
    signs.add(name);
    assert.equal(place.least, 0);
    assert.equal(messageFor(ev, sim).news.text, `${words} ON WREN`);
  }
  const elites = { type: 'barge', what: 'elites', pos: V(), mate: 7 };
  assert.equal(heard(elites)[0][0], heard({ ...elites, what: 'riot' })[0][0], 'one hatch, one alarm');
  assert.equal(messageFor(elites, sim).news.text, 'ELITES ON WREN');
  for (const what of ['finds', 'winds', 'spins', 'laid']) for (const [name] of heard({ type: 'barge', what, pos: V() })) assert.ok(!signs.has(name), `${what} sounds as another`);
  assert.equal(signs.size, 3);
});

test('the block that tears off her and her storm are heard and said; each arm as it comes at you, before it is there; a squadmate in it by his name', () => {
  const m = meet(V(0, STORM.over + 380, 0), { stage: 4 }), sim = { wing: [{ id: 7, callsign: 'WREN' }] };
  on(m, 20, () => m.events.some((e) => e.what === 'sweeps'));
  for (const [what, tell] of [['tears', BREAKS.tears], ['sweeps', STORM.warns]]) {
    const [sound] = heard(m.events.find((e) => e.what === what));
    assert.equal(SOUNDS[sound[0]].bus, 'warn');
    assert.ok(lasts(sound) <= tell + 0.3 && sound[2].least >= 0.5, `${sound[0]} ${lasts(sound)}`);
  }
  for (const what of ['tears', 'storm']) {
    const said = messageFor(m.events.find((e) => e.what === what), m.sim);
    assert.ok(said.news && !said.centre && !said.turn);
  }
  assert.equal(messageFor({ type: 'barge', what: 'caught', pos: V(), mate: 7 }, sim).news.text, 'SCRAP STORM ON WREN');
});
