// The armies of a battle on the ground (src/sim/warforces.js): how many squads, in which waves and of which kinds; and how it ends (src/sim/warend.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { DRY, createReckoning } from '../src/sim/warend.js';
import { DROPS, PACE, SQUAD, createForces, forcesOf } from '../src/sim/warforces.js';
import { warShareOf } from '../src/sim/smallforce.js';
import { VEHICLES, thirdsAt } from '../src/sim/vehicles.js';
import { ARMY, BUNKER, FIRE, LAST_ONES, MORE, OPENED, POSTS, TAKES, TOUGH } from '../src/sim/groundwar.js';
import { SAID } from '../src/sim/warwords.js';
import { clearSky, placesOf, warSim } from './groundwarkit.js';
import { DT, controls, landed } from './simkit.js';

const sum = (list) => list.reduce((a, b) => a + b, 0);

/** The waves of `counts` at `sector`, with an army that loses all of a wave `lives` s after it came: `[{ t, w, kinds }]` as they set out, and when each was told of. */
function flown(counts, sector, { lives = Infinity, room = Infinity, seconds = 600, seed = 1, drops = 0 } = {}) {
  const sent = [], told = [], up = [];
  let t = 0;
  const f = createForces(counts, { drops, thirds: thirdsAt(sector), rng: createRng(seed), has: (kind) => up.some((s) => s.kinds.includes(kind)), told: (w) => told.push({ t, w }), send(kinds, w, down) { sent.push({ t, w, kinds, down }); up.push({ t, kinds }); return true; } });
  f.begin();
  for (; t < seconds; t += 0.1) {
    while (up.length && t - up[0].t > lives) up.shift();
    f.step(0.1, up.length * SQUAD, room - up.length * SQUAD);
  }
  return { sent, told, left: f.left };
}

test('each side has the squads of the table, three of them on the ground as it begins', () => {
  for (const [role, sector, theirs, yours] of [['attack', 3, 12, 10], ['attack', 12, 12, 10], ['push', 5, 12, 10], ['push', 8, 12, 10], ['defend', 12, 11, 8]]) {
    const f = forcesOf(role, sector);
    assert.deepEqual([sum(f.theirs), sum(f.yours)], [theirs, yours], `${role} at ${sector}`);
    assert.equal(f.theirs[0], 3);
    for (const l of [f.theirs, f.yours]) l.forEach((n, i) => assert.ok(i === 0 || n >= l[i - 1], 'no wave smaller than the last'));
  }
  const { armies } = warSim({ forces: null }).groundFight;
  for (const a of armies) assert.equal(placesOf(a), 9);
});

test('a wave comes a minute after the last or once a third of it is left, and there is a breath of 12 to 20 s before it, told as it begins', () => {
  const slow = flown([2, 2, 3], 5), quick = flown([2, 2, 3], 5, { lives: 30 });
  assert.deepEqual(slow.told.map(({ w }) => w), [1, 2]);
  assert.ok(Math.abs(slow.told[0].t - PACE.lasts) < 1);
  for (const { told, sent } of [slow, quick]) for (const { t, w } of told) {
    const first = sent.find((s) => s.w === w).t - t;
    assert.ok(first >= PACE.breath[0] - 0.1 && first <= PACE.breath[1] + 0.2, `a breath of ${first}`);
  }
  assert.ok(quick.told[0].t < 32, 'all of it gone, nobody waits');
  assert.equal(slow.sent.length, 7);
  assert.equal(slow.left, 0);
});

test('of every wave but the first one squad of theirs is flown down, two from sector 8, and one of yours: tanks and a flak tank, set out in the breath, the second a while after', () => {
  assert.deepEqual([3, 5, 8, 12].map((s) => forcesOf('attack', s).drops), [{ theirs: 1, yours: 1 }, { theirs: 1, yours: 1 }, { theirs: 2, yours: 1 }, { theirs: 2, yours: 1 }]);
  for (let seed = 1; seed < 9; seed++) {
    const { sent, told, left } = flown([2, 3, 4], 12, { seed, drops: 2 });
    assert.equal(left, 0);
    assert.deepEqual(sent.map(({ w, down }) => `${w}${down ? ' flown' : ''}`), ['0', '0', '1 flown', '1 flown', '1', '2 flown', '2 flown', '2', '2']);
    for (const { w, t } of told) {
      const [a, b, first] = sent.filter((s) => s.w === w);
      for (const s of [a, b]) assert.deepEqual(s.kinds, ['tank', 'tank', 'flaktank']);
      assert.ok(first.t - a.t > PACE.breath[0] - 0.2 && first.t - a.t < DROPS.ahead + 0.2, `${first.t - a.t} s before the rest`);
      assert.ok(b.t - a.t > 0.9 && first.t - b.t > DROPS.ahead - DROPS.apart - 0.2, 'one after the other');
      assert.ok(first.t - t >= PACE.breath[0] - 0.1 && first.t - t <= PACE.breath[1] + 0.2, 'the breath is as long as without');
    }
  }
});

test('tanks and flak first, guns and rockets with the second, the heavy ones from the third, one of each at a time', () => {
  for (let seed = 1; seed < 9; seed++) {
    const { sent } = flown([2, 2, 3, 3], 12, { seed });
    for (const { w, kinds } of sent) {
      if (w === 0) assert.deepEqual(kinds, ['tank', 'tank', 'flaktank']);
      if (w < 2) assert.equal(kinds.length, 3);
    }
    assert.ok(sent.some(({ w, kinds }) => w === 1 && kinds.some((k) => k === 'siegegun' || k === 'rack')));
    const heavy = sent.filter(({ kinds }) => kinds.length === 2).map(({ kinds }) => kinds[0]);
    assert.ok(heavy.length >= 2 && new Set(heavy).size === heavy.length, `${heavy}`);
  }
});

test('a wave there is no room for goes on arriving as room is made', () => {
  const { sent } = flown([2, 2, 3], 5, { room: 9, lives: 100 });
  assert.ok(sent.length === 7);
});

test('squads more than the waves have come one after another as there is room, whatever wave is on, and count as still to come', () => {
  const sent = [], f = createForces([2, 2], { thirds: thirdsAt(5), rng: createRng(1), has: () => false, told() {}, send: (kinds, w) => { sent.push(w); return true; } });
  let room = 0;
  f.begin();
  f.more(2);
  assert.equal(f.left, 4);
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.1) f.step(0.1, 6, room); };
  run(5);
  assert.deepEqual(sent, [0, 0], 'no room, nobody more');
  room = 6;
  run(5);
  assert.deepEqual([sent.length, f.left], [4, 2]);
});

test('won with no place of theirs left, or their army spent and no gun of theirs standing; lost as your first place falls', () => {
  const yours = 'compact', theirs = 'hegemony', of = () => createReckoning({ yours, theirs, squads: 2, stands: 4 });
  const at = (more) => ({ held: (s) => (s === yours ? 2 : 2), spent: () => false, guarded: true, home: yours, ...more });
  assert.equal(of().settle(1, at()), null);
  assert.equal(of().settle(1, at({ held: (s) => (s === yours ? 5 : 0) })), 'won');
  assert.equal(of().settle(1, at({ spent: (s) => s === theirs })), null, 'their guns stand');
  assert.equal(of().settle(1, at({ spent: (s) => s === theirs, guarded: false })), 'won');
  assert.equal(of().settle(1, at({ home: theirs })), 'lost');
});

test('both armies spent: a minute with nothing broken ends it, for whoever holds more, if you and yours did a fifth of the work', () => {
  const yours = 'compact', theirs = 'hegemony', state = (mine, rest) => ({ held: (s) => (s === yours ? mine : rest), spent: () => true, guarded: true, home: yours });
  const run = (did, mine, rest) => {
    const r = createReckoning({ yours, theirs, squads: 2, stands: 4 }); // ten in all
    for (let i = 0; i < did; i++) r.fell(1, 'player', 5);
    for (let i = 0; i < 4; i++) r.fell(1, null, 6);
    for (let t = 6; t < 6 + DRY.after; t++) assert.equal(r.settle(t, state(mine, rest)), null);
    return r.settle(7 + DRY.after, state(mine, rest));
  };
  assert.equal(run(2, 3, 2), 'won');
  assert.equal(run(1, 3, 2), 'lost', 'who sat out has not won it');
  assert.equal(run(4, 2, 3), 'lost');
});

test('neither with a squad to come, and for two minutes nothing broken on either side nor a place taken: it is over by the same count; anything broken starts them again', () => {
  const yours = 'compact', theirs = 'hegemony', state = (more) => ({ held: (s) => (s === yours ? 3 : 2), spent: () => false, guarded: true, home: yours, lasts: true, ...more });
  for (const did of [0, 2]) {
    const r = createReckoning({ yours, theirs, squads: 2, stands: 4 });
    for (let i = 0; i < did; i++) r.fell(1, 'player', 5);
    assert.equal(r.settle(500, state({ lasts: false })), null, 'squads to come: they wait');
    assert.equal(r.settle(500 + DRY.still - 1, state()), null);
    r.stirs(500 + DRY.still - 1);
    assert.equal(r.settle(499 + 2 * DRY.still, state()), null);
    assert.equal(r.settle(501 + 2 * DRY.still, state()), did ? 'won' : 'lost');
    assert.equal(r.dry, true);
  }
});

test('over, nobody on the ground fires or can be shot, who lost drives back, and the way out opens over your end', () => {
  const sim = warSim({ seed: 3, role: 'attack', forces: null }), g = sim.groundFight, { at } = g.field, u = (v) => at.u(v.ship.flight.position.x, v.ship.flight.position.z);
  sim.invincible = true;
  const run = (seconds) => { const all = []; for (let i = 0; i < seconds / DT; i++) { sim.player.flight.position.set(at.x(0, 0), 900, at.z(0, 0)); sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); all.push(...sim.drainEvents()); } return all; };
  run(20);
  for (const p of g.places) p.side = g.yours;
  clearSky(g);
  const first = run(0.1), they = g.armies[1].driven.list.map((v) => [v, u(v)]);
  assert.equal(first.filter((e) => e.type === 'warOver' && e.how === 'won').length, 1);
  assert.equal(g.over, 'won');
  assert.equal(first.filter((e) => e.type === 'gateOpen').length, 1);
  assert.ok(Math.abs(at.u(sim.gate.pos.x, sim.gate.pos.z)) < 60 && sim.phase === 'gate');
  const ground = new Set(g.armies.flatMap((a) => a.driven.list.map((v) => v.ship.id))), was = they[0][0].ship.dmg.hull;
  const later = run(20);
  assert.equal(later.filter((e) => e.type === 'shot' && ground.has(e.id)).length, 0, 'nobody fires');
  assert.ok(they.every(([v]) => v.ship.alive && v.ship.dmg.hull === was || v.ship.dmg.hull > 0));
  assert.ok(they.filter(([v, from]) => u(v) > from + 15).length >= they.length / 2, 'they go back');
  assert.equal(g.air.theirs.filter((e) => e.alive).length, 0, 'their ships are gone');
  assert.ok(g.armies.every((a) => placesOf(a) <= ARMY));
});

test('over, their walker is out of it too, whoever won: it lets you go, walks home, fires no more and takes no harm, so nothing of it starts the battle again', () => {
  for (const won of [true, false]) {
    const sim = warSim({ seed: 3, role: 'attack', sector: 8, walker: 'keep', forces: null }), g = sim.groundFight, w = sim.walker, high = (t) => { for (const all = []; ;) { if (t <= 0) return all; sim.player.flight.position.set(w.body.flight.position.x, w.body.flight.position.y + 250, w.body.flight.position.z); sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); all.push(...sim.drainEvents()); t -= DT; } };
    sim.invincible = true;
    high(5);
    for (const p of g.places.slice(1, 3)) p.side = g.yours; // (two of theirs lost: it sets out)
    high(12);
    w.takes(w.knees[0], 'player', 1e4);
    high(0.1);
    assert.equal(w.mode, 'fight');
    for (const p of g.places) p.side = won ? g.yours : g.theirs;
    clearSky(g);
    high(0.1);
    assert.equal(g.over, won ? 'won' : 'lost');
    assert.equal(w.mode, 'work');
    for (const part of [w.core, ...w.knees, ...w.guns.filter(Boolean)]) assert.ok(part.beaten && !w.takes(part, 'player', 1e4), 'nothing hurts it any more');
    const along = w.along, sides = g.places.map((p) => p.side), after = high(40), own = new Set([w.core, w.body, ...w.guns.filter(Boolean)].map((e) => e.id));
    assert.equal(w.mode, 'work');
    assert.ok(w.along < along || along === 0, 'it goes home');
    assert.equal(after.filter((e) => (e.type === 'walker' && ['lays', 'fired', 'woken'].includes(e.what)) || (e.type === 'shot' && own.has(e.id))).length, 0);
    assert.ok(g.armies.every((a) => a.shaken > 1e6));
    assert.deepEqual(g.places.map((p) => p.side), sides);
  }
  // …and felled by the very shot that ends it, nothing follows from that either.
  const sim = warSim({ seed: 3, role: 'push', sector: 8, walker: 'keep', forces: null }), g = sim.groundFight;
  for (let i = 0; i < 5 / DT; i++) sim.step(DT, controls(sim));
  sim.walker.down(sim.walker.core, 'player');
  for (const p of g.places) p.side = g.theirs;
  g.walker.ends();
  assert.equal(g.walker.step(DT), false);
});

test('the hull of every vehicle, gun and bunker is so many times as thick by the sector, and a gun\'s shield never mends', () => {
  for (const [i, sector] of [3, 5, 8, 12].entries()) {
    const sim = warSim({ sector, role: 'attack', forces: null }), { armies, places } = sim.groundFight, { hull } = sim.difficulty;
    for (const a of armies) for (const { ship, kind } of a.driven.list) assert.ok(Math.abs(ship.dmg.hullMax - VEHICLES[kind].hull * warShareOf(kind) * TOUGH[i] * hull) < 1e-6, `${kind} at ${sector}`);
    for (const { bunker } of places) if (bunker) assert.ok(Math.abs(bunker.dmg.hullMax - BUNKER.hull * POSTS[i] * hull) < 1e-6);
    const { gun } = places[1];
    gun.dmg.shield = 1;
    sim.invincible = true;
    for (let t = 0; t < 12; t += DT) { gun.dmg.hull = gun.dmg.hullMax; const was = gun.dmg.shield; sim.step(DT, controls(sim)); assert.ok(gun.dmg.shield <= was); }
  }
});

/** Nobody is to come any more for any of `all`. */
const dry = (...all) => { for (const a of all) Object.defineProperty(a.forces, 'left', { value: 0 }); };

test('with nobody to come on either side what one army hits the other for counts three times, not before', () => {
  assert.ok(LAST_ONES > 1);
  const sim = warSim({ role: 'attack', forces: null }), g = sim.groundFight, [mine, theirs] = g.armies, own = mine.driven.list[0].ship, tank = theirs.driven.list[0].ship;
  tank.ai.war.dug = own.ai.war.dug = false;
  dry(theirs);
  sim.step(DT, controls(sim));
  assert.deepEqual([g.takes(tank, own.id), g.takes(own, tank.id)], [FIRE.yours, FIRE.theirs]);
  dry(mine);
  sim.step(DT, controls(sim));
  tank.ai.war.dug = own.ai.war.dug = false;
  assert.deepEqual([g.takes(tank, own.id), g.takes(own, tank.id)], [FIRE.yours * LAST_ONES, FIRE.theirs * LAST_ONES]);
});

test('with only their last place left their next wave does not wait', () => {
  const sim = warSim({ role: 'attack', forces: null }), g = sim.groundFight, [mine, theirs] = g.armies, { waves } = theirs.forces, { hurry } = waves;
  let hurried = 0;
  waves.hurry = () => { hurried++; hurry(); };
  for (const n of [1, 2, 3]) {
    const p = g.places[n];
    for (const e of [p.gun, p.bunker]) e.alive = false;
    for (const { ship } of theirs.driven.list) if (Math.abs(g.field.at.u(ship.flight.position.x, ship.flight.position.z) - p.u) < TAKES.near + 20) ship.alive = false;
    const { ship } = mine.driven.list.find((v) => v.ship.alive), x = p.mast.x + 12, z = p.mast.z + 12;
    ship.flight.position.set(x, sim.terrain.surfaceAt(x, z) + 2, z);
    Object.assign(p, { by: g.yours, held: TAKES.for });
    sim.step(DT, controls(sim));
    assert.equal(p.side, g.yours, `place ${n}`);
    assert.equal(hurried, n === 3 ? 1 : 0);
  }
});

test('their army spent, their walker walks home', () => {
  const sim = warSim({ seed: 3, role: 'attack', sector: 8, walker: 'keep', forces: null }), g = sim.groundFight, w = sim.walker, [, theirs] = g.armies;
  sim.invincible = true;
  for (const p of g.places.slice(1, 3)) p.side = g.yours;
  for (let t = 0; t < 8; t += DT) sim.step(DT, controls(sim));
  assert.ok(w.army.out && w.army.to() > 0, 'on its way');
  dry(theirs);
  for (const { ship } of theirs.driven.list) ship.alive = false;
  sim.step(DT, controls(sim));
  sim.step(DT, controls(sim));
  assert.equal(g.over, null);
  assert.equal(w.army.to(), 0);
});

test('in the breath between two waves of theirs no more of their fliers come', () => {
  const came = (breath) => {
    const sim = warSim({ sector: 8, seed: 2, forces: null }), g = sim.groundFight, seen = new Set(g.air.theirs);
    Object.defineProperty(g.armies[1].forces.waves, 'breath', { get: () => breath });
    sim.invincible = true;
    let more = 0;
    for (let t = 0; t < 40; t += DT) {
      for (const e of g.air.theirs) { if (!seen.has(e)) { seen.add(e); more++; } if (e.alive) e.alive = false; }
      sim.step(DT, controls(sim));
    }
    return more;
  };
  assert.equal(came(true), 0);
  assert.ok(came(false) > 0);
});

test('won by breaking their army, the places nobody holds turn yours one after another within four seconds, and only then is it said', () => {
  const sim = warSim({ seed: 3, role: 'attack', forces: { yours: [2], theirs: [2] } }), g = sim.groundFight, all = [];
  sim.invincible = true;
  const run = (seconds) => { for (let i = 0; i < seconds / DT; i++) { sim.player.flight.position.set(0, 1100, 0); sim.step(DT, controls(sim)); for (const e of sim.drainEvents()) all.push({ ...e, at: sim.time }); } };
  run(1);
  for (const v of g.armies[1].driven.list) v.ship.alive = false;
  for (const p of g.places) if (p.side === g.theirs) for (const e of [p.gun, p.bunker]) e.alive = false;
  clearSky(g);
  run(20);
  const { at: over, how } = all.find((e) => e.type === 'warOver'), turned = all.filter((e) => e.type === 'placeTaken'), said = all.find((e) => e.type === 'callout' && e.text === SAID.won);
  assert.equal(how, 'won');
  assert.deepEqual(turned.map((e) => [e.n, e.by]), [1, 2, 3, 4].map((n) => [n, g.yours]));
  turned.slice(1).forEach((e, i) => assert.ok(e.at - turned[i].at > 0.7, 'one after another'));
  assert.ok(turned.at(-1).at - over <= 4 && said.at >= turned.at(-1).at, `the last ${turned.at(-1).at - over} s after, said at ${said.at - over}`);
  assert.ok(all.filter((e) => e.type === 'callout').every((e) => !SAID.taken.includes(e.text)), 'none of them is told by itself');
});

test('a post you broke opens its place: theirs falls back from it, yours goes on without a halt and fires harder, one squad more of yours comes, till no such place is before it; one your army broke by itself does nothing of it', () => {
  for (const by of ['player', 'cover']) {
    const sim = warSim({ seed: 3, role: 'attack' }), g = sim.groundFight, [mine, theirs] = g.armies, [, next, after] = g.places, yours = by === 'player';
    sim.invincible = true;
    const run = (seconds, until = () => false) => { for (let i = 0; i < seconds / DT && !until(); i++) { sim.step(DT, controls(sim)); sim.drainEvents(); } };
    run(8);
    const breaks = (p) => { for (const e of [p.gun, p.bunker]) { e.alive = false; g.fell(e, by); } }, shot = () => g.takes(theirs.driven.list.find((v) => v.ship.alive && !(v.ship.spottedAt > 0)).ship, mine.driven.list[0].ship.id);
    const dug = theirs.driven.list.some((v) => v.war.dug);
    const left = mine.forces.left;
    breaks(next);
    assert.equal(mine.forces.left, left + (yours ? MORE : 0), 'a squad more of yours for it');
    assert.equal(theirs.squads.every((s) => s.order === 'yield' && s.left === OPENED), yours, by);
    run(1);
    assert.equal(mine.presses, yours);
    if (!dug) assert.ok([yours ? FIRE.opened : FIRE.yours, (yours ? FIRE.opened : FIRE.yours) * FIRE.dugIn].some((x) => Math.abs(shot() - x) < 1e-9), `${by}: ${shot()}`);
    if (yours) assert.ok(mine.squads.filter((s) => s.left > 0 && s.turns === null).every((s) => s.order === 'rush' || s.order === 'drive'));
    breaks(after); // (before its turn: it counts as the one before it falls)
    run(1);
    for (const s of theirs.squads) s.left = 0;
    for (const v of theirs.driven.list) v.ship.alive = false;
    run(90, () => next.side === mine.side);
    assert.equal(next.side, mine.side, by);
    run(0.1);
    assert.equal(mine.presses, yours, 'and the next stands open too');
  }
});

test('…and with a place before it that has no guns, nobody\'s or one theirs only stand at, the post behind that opens the way', () => {
  for (const by of ['player', 'cover']) {
    const sim = warSim({ seed: 3, role: 'push' }), g = sim.groundFight, [mine, theirs] = g.armies, [, , middle, post] = g.places, yours = by === 'player';
    sim.invincible = true;
    const run = (seconds) => { for (let i = 0; i < seconds / DT; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); } };
    run(1);
    assert.deepEqual([middle.side, middle.gun, mine.presses], [null, null, false]);
    for (const e of [post.gun, post.bunker]) { e.alive = false; g.fell(e, by); }
    assert.equal(theirs.squads.every((s) => s.order === 'yield' && s.left === OPENED), yours, by);
    run(0.1);
    assert.equal(mine.presses, yours, by);
    middle.side = theirs.side;
    run(0.1);
    assert.equal(mine.presses, yours, `${by}, theirs at it`);
  }
});

test('your wing leaves the ground alone till you hit something there, then goes for that for eight seconds, fliers first; it marks nothing for the army', () => {
  const sim = warSim({ seed: 2, sector: 5, side: 'compact' }), g = sim.groundFight, [, they] = g.armies;
  sim.invincible = true;
  const wing = landed(sim.callWing({ elite: false, ship: 'wayfarer' })), v = they.driven.list[0], e = v.ship;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  for (const o of sim.enemies) if (!o.grounded && !o.friendly) o.alive = false;
  g.air.step = () => {};
  const over = () => { const q = e.flight.position; sim.player.flight.position.set(q.x, q.y + 160, q.z + 120); sim.player.flight.velocity.set(0, 0, 0); for (const w of wing) w.dmg.hull = w.dmg.hullMax; };
  const run = (seconds, each = () => {}) => { for (let i = 0; i < seconds / DT; i++) { over(); each(); sim.step(DT, controls(sim)); sim.drainEvents(); } };
  run(6);
  assert.ok(!e.forWing && wing.every((w) => w.mind.foe !== e), 'nobody asked them to');
  const was = e.dmg.hull;
  let on = 0, low = Infinity;
  e.spottedAt = -1e9;
  run(12, () => { if (Math.floor(sim.time * 2) % 4 === 0) g.mark(e); if (wing.some((w) => w.mind.foe === e)) on += DT; for (const w of wing) low = Math.min(low, w.flight.position.y - sim.terrain.surfaceAt(w.flight.position.x, w.flight.position.z)); });
  assert.ok(e.forWing && on > 4, `on it for ${on} s`);
  assert.ok(e.dmg.hull < was, 'and hit it');
  assert.ok(low > 3 && wing.every((w) => w.alive), `as low as ${low}`);
  run(9);
  assert.ok(!e.forWing, 'eight seconds after your last hit it is the army\'s again');
  assert.ok(sim.time - e.spottedAt > 8);
});

/** A battle in which `role` leaves you out of it and your army dead, theirs the first wave of `squads` alone and nobody in the air. */
function unopposed(seed, squads, more = {}) {
  const sim = warSim({ role: 'defend', sector: 5, seed, forces: { yours: [1], theirs: [squads], ...more } }), g = sim.groundFight;
  sim.invincible = true;
  for (const v of g.armies[0].driven.list) v.ship.alive = false;
  for (const p of g.places) if (p.side === g.yours) p.bunker.alive = false; // (whoever fires at them)
  g.air.step = () => {};
  const fly = (seconds, until = () => g.over) => { for (let i = 0; i < seconds / DT && !until(); i++) { sim.player.flight.position.set(0, 1100, 0); sim.step(DT, controls(sim)); sim.drainEvents(); } };
  return { sim, g, theirs: g.armies[1], fly };
}

test('an army that nobody stands up to takes every place: it finds its way to a gun it has gone by, and none of it is shut in for good', () => {
  for (const seed of [1, 2, 3, 7, 9]) {
    const { g, sim, fly } = unopposed(seed, 2);
    fly(700);
    assert.equal(g.over, 'lost', `seed ${seed}: ${g.places.map((p) => (p.side === g.yours ? 'yours' : 'theirs'))} after ${Math.round(sim.time)} s`);
  }
});

test('with their tanks gone and none to come, a siege gun or a rack goes on by itself; flak tanks alone are an army spent', () => {
  let went = 0;
  for (let seed = 1; seed < 12 && went < 2; seed++) {
    const { theirs, fly } = unopposed(seed, 3, { comesIn: {} }), it = theirs.driven.list.find((v) => v.kind === 'siegegun');
    if (!it) continue;
    went++;
    for (const v of theirs.driven.list) if (v !== it) v.ship.alive = false;
    const from = it.war.u;
    fly(60);
    assert.ok(it.war.u > from + 60, `seed ${seed}: from ${from} to ${it.war.u}`);
  }
  assert.equal(went, 2);
  const { g, theirs, fly } = unopposed(2, 2);
  for (const v of theirs.driven.list) if (v.kind !== 'flaktank') v.ship.alive = false;
  for (const p of g.places) if (p.side === g.theirs) for (const e of [p.gun, p.bunker]) e.alive = false;
  fly(1);
  assert.equal(g.over, 'won');
});

test('one that was barred as its squad turned back keeps its way back: with another it would stand at the head of that and shut the rest in', () => {
  const sim = warSim({ seed: 3 }), [a] = sim.groundFight.armies;
  sim.invincible = true;
  for (let i = 0; i < 12 / DT; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  const squad = a.squads.find((s) => s.all.length === 3), lanes = squad.all.map((v) => v.lane);
  Object.assign(squad, { order: 'yield', turns: 0, left: 30 });
  for (const v of squad.all) { v.ship.dmg.hull = v.ship.dmg.hullMax = 1e6; v.war.backs = 3; v.war.hurt = false; }
  for (let i = 0; i < 2 / DT; i++) { sim.step(DT, controls(sim)); sim.drainEvents(); }
  assert.ok(squad.all.every((v) => v.war.backs <= 0));
  assert.deepEqual(squad.all.map((v, i) => v.lane === lanes[i]), [true, true, true]);
});

test('the last tank of each army, gone by one another on the two sides of the strip, turn and fight it out', () => {
  for (const seed of [1, 2, 4]) {
    const { sim, g, theirs, fly } = unopposed(seed, 2), [mine] = g.armies, tank = (a) => a.driven.list.filter((v) => v.kind === 'tank');
    for (const v of mine.driven.list) v.ship.alive = true;
    fly(1);
    const [a] = tank(mine), [b] = tank(theirs);
    if (!a || !b) continue;
    for (const v of [...mine.driven.list, ...theirs.driven.list]) if (v !== a && v !== b) v.ship.alive = false;
    fly(900, () => g.over || !a.ship.alive || !b.ship.alive);
    assert.ok(g.over || !a.ship.alive || !b.ship.alive, `seed ${seed}: at ${Math.round(a.war.u)} and ${Math.round(b.war.u)} after ${Math.round(sim.time)} s`);
  }
});

test('a tank stops for one of theirs only where it can hit it: for one abreast of it but too far aside it does not, and goes on; of the last two it turns its gun on it', () => {
  for (const aside of [150, 200, 250]) {
    const { g, theirs, fly } = unopposed(2, 2), [mine] = g.armies, { at } = g.field, tank = (a) => a.driven.list.find((v) => v.kind === 'tank');
    for (const v of mine.driven.list) v.ship.alive = true;
    fly(1);
    const [a, b] = [tank(mine), tank(theirs)];
    for (const v of [...mine.driven.list, ...theirs.driven.list]) if (v !== a && v !== b) v.ship.alive = false;
    const p = a.ship.flight.position, side = at.v(p.x, p.z) > 0 ? -aside : aside, q = b.ship.flight.position, from = a.war.u, keeps = () => { const u = from + 70, v = at.v(p.x, p.z) + side; q.x = at.x(u, v); q.z = at.z(u, v); };
    b.war.holds = Infinity;
    fly(30, () => { keeps(); return a.war.u > from + 60 || b.ship.dmg.hull < b.ship.dmg.hullMax; });
    assert.ok(a.war.u > from + 60 || b.ship.dmg.hull < b.ship.dmg.hullMax, `${aside} aside: ${Math.round(a.war.u - from)} on in 30 s`);
  }
});
