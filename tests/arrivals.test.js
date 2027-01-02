// Ships coming in and leaving, and your own jump, as they are heard (the sound design, §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { KINDS, TUNNEL, arriveTime, comingIn, createArrivalEar, createJumpEar } from '../src/audio/arrivals.js';
import { mergeVolume } from '../src/audio/volume.js';
import { createAudio } from '../src/audio/audio.js';
import { BUSES } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { createJump, jumpLook } from '../src/render/jump.js';
import { JUMP, LIGHT, TORN } from '../src/render/jumpbeats.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { HYPERSPACE_TIME } from '../src/sim/hyperspace.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { SIM_SIDES } from '../src/sim/sides.js';
import { createSim } from '../src/sim/world.js';
import { fakeContext, fakeTimer } from './audiokit.js';
import { battleSector } from './battlekit.js';
import { DT, controls } from './simkit.js';

const FRAME = 1 / 60;
const playing = () => {
  const fake = fakeContext(), audio = createAudio(fake.Ctx, { volume: mergeVolume({ music: 1, effects: 1, off: false }), ...fakeTimer() });
  audio.resume();
  return { fake, audio };
};
/** Steps `sim` for `seconds`, its waves shot down every ten; `each` gets every step's events and what is heard of them. */
function watch(sim, seconds, each) {
  sim.invincible = true;
  for (let i = 1; i <= seconds / DT; i++) {
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    each(events, comingIn(events, sim));
    if (i % 600) continue;
    for (const e of sim.enemies) if (e.alive && !e.friendly && e.wave != null) sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: e.flight.velocity.clone(), damage: 1e7, owner: 'player', life: 0.2, radius: 3 });
  }
}
const sector = (side, number, seed, over = {}) => createSim({ ...sectorOptions({ ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, ...over }), ship: shipStats({ ...startingProgress(seed), side }) });

test("every group of a wave is heard once as it comes, its elites heavier, from its side's own ground", () => {
  for (const [side, number, seed] of [['compact', 4, 5], ['hegemony', 8, 7], ['bloom', 6, 9]]) {
    const kinds = {};
    let waves = 0, silent = 0;
    watch(sector(side, number, seed), 70, (events, heard) => {
      waves += events.filter((e) => e.type === 'waveStart').length;
      const sent = events.filter((e) => e.type === 'spawn' && e.ship.wave != null && !e.ship.mount && !e.ship.hidden && e.ship.parent === undefined);
      if (sent.length && heard.size === 0 && !sent.every(({ ship }) => ship.role === 'husk' || ship.woken)) silent++;
      assert.ok(heard.size <= 2, 'at most one for theirs and one for yours');
      for (const [ev, came] of heard) {
        assert.ok(events.includes(ev) && SIM_SIDES.includes(came.side), came.side);
        kinds[came.kind] = (kinds[came.kind] ?? 0) + 1;
      }
    });
    assert.ok(waves >= 2 && kinds.small >= waves && kinds.elite >= 1, JSON.stringify({ waves, kinds }));
    assert.equal(silent, 0, 'a group nobody heard');
  }
});

test('of all that comes at once the biggest is heard, one for theirs and one for yours; a boss or a capital alone', () => {
  const at = { clone() { return this; } }, ship = (id, over) => ({ id, side: 'rogue', wave: 0, arrival: HYPERSPACE_TIME, flight: { position: at }, ...over });
  const enemies = [ship(1), ship(2, { elite: true }), ship(3), ship(4, { friendly: true, side: 'compact' })], boss = ship(9, { side: 'bloom' });
  const sim = { enemies: [...enemies, boss], wing: [ship(5, { wing: true, side: 'compact' })], freighters: [], capitals: [{ id: 20, side: 'compact' }, { id: 21, side: 'hegemony' }], boss };
  const came = (...events) => [...comingIn(events, sim).values()].map(({ kind, side }) => `${kind} ${side}`);
  const jumps = (id) => ({ type: 'warpIn', id, pos: at });
  assert.deepEqual(came(jumps(1), jumps(3)), ['pack rogue']);
  assert.deepEqual(came(jumps(1), jumps(2), jumps(3), jumps(4), jumps(5)), ['elite rogue', 'ally compact']);
  assert.deepEqual(came(jumps(2), jumps(9), jumps(5)), ['boss bloom']);
  assert.deepEqual(came({ type: 'capitalIn', id: 20, pos: at }, { type: 'capitalIn', id: 21, pos: at }, jumps(2), jumps(5)), ['capital compact']);
  assert.deepEqual(came({ type: 'spawn', ship: enemies[1] }), [], 'one that jumps in is heard by its jump');
  assert.deepEqual(came({ type: 'spawn', ship: ship(6, { arrival: 0 }) }), ['small rogue']);
  for (const over of [{ hidden: true }, { parent: 3 }, { woken: true }, { role: 'husk' }, { mount: {} }, { wave: null }]) {
    assert.deepEqual(came({ type: 'spawn', ship: ship(7, { arrival: 0, ...over }) }), [], `${Object.keys(over)}: not come with a wave`);
  }
  assert.deepEqual(came({ type: 'shot' }), []);
});

test('small ships on the heels of others share their sound, and nothing else is lost to it', () => {
  const at = { clone() { return this; } }, ship = (id, over) => ({ id, side: 'rogue', wave: 0, arrival: HYPERSPACE_TIME, flight: { position: at }, ...over });
  const sim = { time: 50, enemies: [ship(1), ship(2, { elite: true }), ship(4, { friendly: true, side: 'compact' })], wing: [], freighters: [], capitals: [], boss: null };
  const hear = createArrivalEar(), jumps = (...ids) => ids.map((id) => ({ type: 'warpIn', id, pos: at }));
  const came = (time, ...ids) => { sim.time = time; return [...hear(jumps(...ids), sim).values()].map((c) => c.kind); };
  assert.deepEqual(came(50, 4, 1), ['ally', 'pack'], 'a freighter and the raid behind it');
  assert.deepEqual(came(50.5, 1), []);
  assert.deepEqual(came(50.9, 2), ['elite']);
  assert.deepEqual(came(51, 1), ['pack'], 'neither what came between nor what was not heard puts it off');
  assert.deepEqual(came(0.2, 1), ['pack'], 'a new sector, its time begun again');
});

test('a fleet battle opens on your own capital alone', () => {
  const opening = [];
  watch(battleSector(), 1, (events, heard) => opening.push(...heard.values()));
  assert.deepEqual(opening.map((c) => `${c.kind} ${c.side}`), ['capital compact']);
});

test('however many come and go at once, few are heard, a boss or a capital always', () => {
  const { fake, audio } = playing(), place = { near: 0.7, side: 0.3, level: 1, theirs: true };
  let most = 0;
  for (let t = 0; t < 8; t += FRAME) { // far more than ever come
    fake.clock().currentTime = t;
    audio.arrival('small', 'hegemony', place);
    audio.departure('ship', place);
    most = Math.max(most, audio.playing('ships'));
  }
  assert.ok(most <= BUSES.ships.cap + 2, `${most} at once`);
  const open = () => { const were = fake.nodes.length; return () => fake.nodes.length > were; };
  let heard = open();
  audio.departure('ship', place);
  assert.ok(!heard(), 'one that goes on the heels of another shares its sound');
  heard = open();
  audio.departure('capital', { ...place, near: 1 });
  assert.ok(heard(), 'a capital goes unheard behind a ship');
  heard = open();
  audio.arrival('boss', 'hegemony', { ...place, near: 1 });
  assert.ok(heard(), 'a boss comes unheard');
  assert.ok(audio.playing('ships') <= BUSES.ships.cap + 2, 'a boss takes the place of the quietest');
});

test('a ship is heard landing as it arrives, after a breath of nothing', () => {
  assert.deepEqual([KINDS.elite.time, KINDS.boss.time, KINDS.capital.time], [HYPERSPACE_TIME, HYPERSPACE_TIME, CAPITAL_ARRIVAL]);
  for (const kind of Object.keys(KINDS)) for (const side of SIM_SIDES) {
    const { fake, audio } = playing(), { time } = KINDS[kind];
    fake.nodes.length = 0;
    audio.arrival(kind, side);
    const made = fake.nodes.filter((n) => n.began !== undefined), drawn = made.filter((n) => n.began === 0);
    assert.equal(drawn.length, 2, 'the air and the note drawn in');
    assert.ok(drawn.every((n) => n.ends <= time), `${kind}: still drawing in as it lands`);
    assert.ok(made.some((n) => n.type === 'wave' && n.began === time), `${kind}: no weight as it lands`);
    assert.equal(SOUNDS.arrival.dur(kind, side), arriveTime(kind, side));
  }
  assert.ok(arriveTime('capital', 'hegemony') > arriveTime('boss', 'hegemony') && arriveTime('boss', 'hegemony') > arriveTime('small', 'hegemony'));
});

/** A jump flown from `begin` (given the jump), `seconds` long: what it asked of the sound, `[seconds, name, argument]`, the tunnel's hum (whole, under the map's music, or gone) when it changed. */
function ride(begin, seconds, opening = false) {
  const asked = [], camera = new PerspectiveCamera(), jump = createJump({ camera, quality: 'high' }, { now: () => 0 });
  let t = 0, hum = 0;
  const audio = new Proxy({}, { get: (_, name) => (a) => {
    if (name !== 'setTunnel') asked.push([t, name, a]);
    else if (a !== hum) asked.push([t, { 0: 'hush', 1: 'hum', [TUNNEL.under]: 'under' }[hum = a]]);
  } });
  const hear = createJumpEar(audio);
  begin(jump);
  for (; t < seconds; t += FRAME) {
    jump.update(FRAME);
    hear(jump.phase, opening);
  }
  return asked;
}
const land = function* () { yield; return {}; };
const names = (asked) => asked.map(([, name, a]) => (a === undefined ? name : `${name} ${a}`));

test('your jump is heard part by part as it is seen, whichever way it goes', () => {
  const gate = ride((jump) => jump.enter(), 3);
  assert.deepEqual(names(gate), ['hum', 'jumpIn', 'under'], 'the hum swells as the tunnel closes, then lies under the map\'s music');
  assert.ok(Math.abs(gate[2][0] - JUMP.enter) < 0.04, 'it sinks once the tunnel has closed');
  const out = ride((jump) => jump.leave('leave', land(), () => 'drop'), 2);
  assert.deepEqual(names(out), ['hum', 'jumpOut', 'hush', 'dropOut'], 'the hum it was already in, till the sector is there');
  assert.ok(Math.abs(out.at(-1)[0] - JUMP.leave) < 0.04, 'you are heard dropping out as the sector takes the screen');
  const picked = ride((jump) => { jump.enter(); for (let i = 0; i < 60; i++) jump.update(FRAME); jump.leave('leave', land(), () => 'drop'); }, 2);
  assert.deepEqual(names(picked), names(out), 'from the map it comes back up with the quickening');
  assert.deepEqual(names(ride((jump) => jump.leave('leave', land(), () => 'fade'), 2)), ['hum', 'jumpOut', 'hush', 'dropOut'], 'less motion is no less sound');
  assert.deepEqual(names(ride((jump) => jump.leave('leave', land(), () => 'fade'), 2, true)), ['hum', 'jumpOut', 'hush'], "a battle's opening is your capital's own arrival");
  assert.deepEqual(names(ride((jump) => jump.leave('leave', land(), () => null), 2)), ['hum', 'jumpOut', 'hush'], 'paused on the way');
  assert.deepEqual(names(ride((jump) => jump.leave('torn', land(), () => 'drop'), 3)), ['snareTear', 'dropOut']);
  assert.deepEqual(names(ride((jump) => jump.leave('through', land(), () => 'drop'), 4)), ['hum', 'jumpIn', 'jumpOut', 'hush', 'dropOut'], 'no map on the way through: it stays whole');
  assert.ok(TORN.crack < JUMP.torn);
});

test("the tunnel's hum is in the key of its music, slowly beating, and sinks in about 2 s to lie under it", () => {
  for (const hz of TUNNEL.notes) {
    const from = [73.42, 110].map((note) => Math.abs(12 * Math.log2(hz / note))).sort((a, b) => a - b)[0]; // D and A
    assert.ok(from < 0.2, `${hz} Hz is ${from.toFixed(2)} semitones off`);
  }
  const [a, b] = TUNNEL.notes;
  assert.ok(b - a > 0.3 && b - a < 1.5, 'two notes beat');
  const { fake, audio } = playing(), moves = () => fake.nodes.filter((n) => n.kind === 'gain').flatMap((n) => n.gain.events);
  const asked = (level) => { const before = new Set(moves()); audio.setTunnel(level); return moves().filter((e) => !before.has(e)); };
  const [whole] = asked(1), [under] = asked(TUNNEL.under), [back] = asked(1), [gone] = asked(0);
  assert.ok(Math.abs(under.v / whole.v - TUNNEL.under) < 1e-9 && under.v > 0);
  assert.ok(3 * under.over > 1.5 && 3 * under.over < 2.2, `down in ${3 * under.over} s`);
  assert.equal(back.v, whole.v);
  assert.ok(3 * back.over <= 0.7 && gone.v === 0 && 3 * gone.over < 0.2, 'up with the quickening, and gone at once behind the light');
});

test('the light takes every sound but the jump’s own, as it takes the screen', () => {
  const { fake, audio } = playing();
  fake.nodes.length = 0;
  audio.jumpOut();
  const light = JUMP.leave * LIGHT.leave;
  assert.ok(Math.abs(Math.max(...fake.nodes.filter((n) => n.ends).map((n) => n.ends)) - light) < 0.03, 'it stops as the light comes');
  const before = jumpLook('leave', light - FRAME, false).light, after = jumpLook('leave', light + 3 * FRAME, false).light;
  assert.ok(before === 0 && after > 0, `${before}, ${after}`);
  const { kind, wait, hold } = SOUNDS.jumpOut.duck();
  assert.deepEqual([kind, wait, Math.round((wait + hold) * 1e6)], ['light', light, Math.round(JUMP.leave * 1e6)]);
});
