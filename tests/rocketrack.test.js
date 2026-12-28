// The rocket rack (the ground war's design, section 7b): twelve rockets in a ripple over a stretch of ground, or in three lanes at who has
// hit it, by the rule the rocket carrier fires by (src/sim/rocketsalvo.js); from sector 6, in the two armies and not at Cairn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { salvoState, stepSalvo } from '../src/sim/rocketsalvo.js';
import { VEHICLES, squadOf, thirdsAt } from '../src/sim/vehicles.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const ST = VEHICLES.rack;
/** A battle at `sector` on till one of `a`'s racks stands ready with something to shoot at, you far off; `each(events, rack)` a step. */
function battle({ sector = 8, a = 1, seed = 1, ...over } = {}) {
  const sim = warSim({ sector, seed, ...over }), away = new Vector3(0, 900, 0);
  sim.invincible = true;
  const fly = (seconds, each = () => {}, at = away) => { for (let i = 0; i < seconds / DT; i++) { sim.player.flight.position.copy(at); sim.player.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); if (each(sim.drainEvents()) === false) return true; } return false; };
  const racks = () => sim.groundFight.armies[a].driven.list.filter((v) => v.kind === 'rack' && v.ship.alive);
  return { sim, fly, racks };
}
/** Its rocket leaving, among `events`: those of the ordnance that is its own and new. */
const rocketsOf = (sim, id) => { const out = []; sim.ordnance.forEachActive((o) => { if (o.source === id && o.kind === 'missile') out.push(o); }); return out; };

test('a salvo sets for its second, sends its rockets one after another and lies down empty', () => {
  const s = salvoState(0), sent = [];
  s.mode = 'set';
  let t = 0, done = null;
  for (; t < 8 && done === null; t += DT) {
    s.timer = Math.max(0, s.timer - DT);
    const did = stepSalvo(s, ST.salvo, 12, DT);
    if (did === 'rocket' || did === 'last') sent.push(t);
    if (did === 'packed') done = t;
  }
  assert.equal(sent.length, 12);
  assert.ok(Math.abs(sent[0] - 1) < 0.05 && Math.abs(sent[11] - sent[0] - 2.2) < 0.2, `${sent.map((q) => q.toFixed(2))}`);
  assert.ok(done > sent[11] + 0.9 && s.up === 0);
  assert.ok(ST.rest >= 8 && Math.abs(ST.salvo.set + 12 * ST.salvo.every + ST.rest - 14) < 0.2, 'every 14 s, with nothing for 8 at least');
});

test("a squad's third in turn, from sector 6 in a battle; never at Cairn", () => {
  assert.deepEqual([3, 5, 6, 7, 8].map(thirdsAt), [['siegegun', 'flaktank'], ['siegegun', 'shield', 'flaktank'], ['siegegun', 'shield', 'flaktank', 'rack'], ['siegegun', 'shield', 'flaktank', 'greatrockets', 'rack'], ['siegegun', 'shield', 'flaktank', 'greatrockets', 'rack', 'arcgun']]);
  assert.deepEqual([0, 1, 2, 3].map((n) => squadOf(n)[2]), ['siegegun', 'flaktank', 'siegegun', 'flaktank']);
  for (const [sector, some] of [[5, false], [8, true]]) {
    const { sim } = battle({ sector }), { armies, brings } = sim.groundFight;
    if (!some) for (const a of armies) assert.ok(a.driven.list.every((v) => v.kind !== 'rack'), `${sector} ${a.side}`);
    assert.equal(brings.some((b) => b.vehicle === 'rack'), some);
  }
});

test('its rockets come down one after another along 60 of ground, from the near end to the far, and it stands till it has lain down; then nothing for 8 seconds', () => {
  for (const a of [0, 1]) {
    const { sim, fly, racks } = battle({ a }), down = [], left = [], known = new Set();
    let v = null, spot = null;
    assert.ok(fly(90, () => { v = racks().find((r) => r.salvo.mode === 'set'); return !v; }), 'one begins');
    v.ship.dmg.hull = v.ship.dmg.hullMax = 1e6;
    const from = v.ship.flight.position.clone(), over = v.over.clone();
    for (const o of sim.groundFight.armies[1 - a].driven.list) if (o.ship.flight.position.distanceTo(over) < 90) o.ship.alive = false; // (bare ground: a hull in the way stops those that would come down behind it)
    fly(10, (events) => {
      for (const o of rocketsOf(sim, v.ship.id)) if (!known.has(o.serial * 1000 + o.index)) { known.add(o.serial * 1000 + o.index); left.push(sim.time); }
      for (const ev of events) if (ev.type === 'burst' && ev.kind === 'rocket' && ev.by === v.ship.id) down.push(ev.pos.clone());
      if (v.salvo.mode !== 'pack') spot = v.ship.flight.position.distanceTo(from);
    });
    assert.equal(left.length, 12);
    assert.ok(spot < 0.1, 'it stood');
    assert.ok(down.length >= 9, `${down.length} came down on the ground`); // (one may meet a hull on its way)
    const way = over.clone().sub(from).setY(0).normalize(), on = down.map((p) => p.clone().sub(over).dot(way));
    assert.ok(Math.max(...on) - Math.min(...on) > 40 && on.every((d) => Math.abs(d) < 45), `${on.map(Math.round)}`);
    assert.ok(on.slice(1).filter((d, i) => d > on[i]).length >= on.length - 3, `they walk: ${on.map(Math.round)}`);
    const last = left.at(-1);
    let next = null;
    fly(8 - (sim.time - last), () => { if (rocketsOf(sim, v.ship.id).some((o) => !known.has(o.serial * 1000 + o.index))) next = sim.time; });
    assert.equal(next, null, 'nothing for 8 s');
  }
});

test('at you only within 350 and once you have hit it: three lanes, straight, a third of them where you will be', () => {
  for (const [far, hit, wanted] of [[260, true, true], [260, false, false], [420, true, false]]) {
    const { sim, fly, racks } = battle(), at = new Vector3();
    let v = null;
    assert.ok(fly(120, () => { v = racks().find((r) => r.salvo.mode === 'pack' && r.salvo.timer > 2.5); return !v; }), 'one that is empty');
    v.ship.dmg.hull = v.ship.dmg.hullMax = 1e6;
    const place = () => { const p = v.ship.flight.position; return at.set(p.x, p.y + far * 0.5, p.z + far * Math.cos(Math.PI / 6)); };
    const ways = [], known = new Set();
    fly(16, () => {
      place();
      if (v.salvo.mode === 'pack') v.ship.pivots[0].yaw = Math.atan2(Math.sin(v.yaw), -Math.cos(v.yaw)); // (it faces you already: with half a turn to go its first rocket leaves as it still comes round)
      if (hit && v.salvo.mode === 'pack') v.ship.ai.hitBy = sim.player.id; // (as world.js hurt has it)
      for (const o of rocketsOf(sim, v.ship.id)) if (!known.has(o.serial * 1000 + o.index)) { known.add(o.serial * 1000 + o.index); if (o.blast === 0) { ways.push(o.vel.clone().normalize()); assert.ok(o.size > 1 && !o.rack, 'drawn as large as any missile'); } }
    }, at);
    assert.equal(ways.length, wanted ? 12 : 0, `${far} ${hit}`);
    if (!wanted) continue;
    const to = at.clone().sub(v.ship.flight.position).normalize(), off = ways.map((w) => w.angleTo(to));
    assert.equal(off.filter((o) => o < 0.12).length, 4, `${off.map((o) => o.toFixed(2))}`);
    assert.ok(off.filter((o) => o > 0.25 && o < 0.6).length === 8, 'the rest wide to either side');
  }
});

test('hit once, empty or all but loaded, its next salvo is for you, and only that one; from steep over it, it fires at the ground all the same', () => {
  for (const [up, back, atYou, loaded] of [[110, 190, true, false], [110, 190, true, true], [215, 35, false, false]]) {
    const { sim, fly, racks } = battle(), at = new Vector3();
    let v = null;
    assert.ok(fly(120, () => { v = racks().find((r) => (loaded ? r.salvo.mode === 'pack' && r.salvo.timer < 1 && r.salvo.sent === 12 : r.salvo.mode === 'stow')); return !v; }), 'one that is as it should be');
    v.ship.dmg.hull = v.ship.dmg.hullMax = 1e6;
    v.ship.ai.hitBy = sim.player.id;
    const ways = [];
    let sent = 12;
    fly(50, () => {
      const p = v.ship.flight.position;
      at.set(p.x, p.y + up, p.z + back);
      if (!atYou) v.ship.ai.hitBy = sim.player.id; // (all the time)
      if (v.salvo.mode !== 'pack' && v.salvo.sent !== sent) ways.push(v.foe !== null);
      sent = v.salvo.sent;
      return ways.length < 24;
    }, at);
    assert.deepEqual([ways.length, ways.slice(0, 12).every((w) => w === atYou), ways.slice(12).some((w) => w)], [24, true, false], `${up}`);
  }
});

test('of an army one rack at a time fires at the ground, and only while its squad is in an exchange as it begins', () => {
  let begun = 0;
  for (const seed of [1, 2]) {
    const { sim, fly } = battle({ seed }), was = new Map();
    fly(150, () => {
      for (const a of sim.groundFight.armies) {
        let at = 0;
        for (const v of a.driven.list) if (v.kind === 'rack') {
          const { mode } = v.salvo;
          if ((mode === 'set' || mode === 'fire') && v.ship.alive) at++;
          if (mode === 'set' && was.get(v) === 'pack') { begun++; assert.ok(v.war.squad.exchange, 'in an exchange'); }
          was.set(v, mode);
        }
        assert.ok(at <= 1, `${at} at once`);
      }
    });
  }
  assert.ok(begun >= 10, `${begun} salvos`);
});

test('a hit of your own gun is told to the rack it falls on', () => {
  const { sim, racks } = battle(), v = racks()[0], f = sim.player.flight, down = new Vector3();
  for (let i = 0; i < 3 / DT && v.struck === null; i++) {
    const p = v.ship.flight.position;
    f.position.copy(p).add(new Vector3(0, 110, 0));
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), down.copy(p).sub(f.position).normalize());
    sim.step(DT, controls(sim, { fire: true }));
  }
  assert.ok(v.struck === sim.player);
  assert.ok(v.since > sim.time);
});

/** How many stand in `v`'s slab as it is drawn (groundlook.js lights so many of a mount's rounds by its charge). */
const standing = (v) => Math.min(12, Math.floor(v.ship.ai.charge * 12.5));

test('its rockets are back one after another over its rest, from when its slab is down till just before it may fire', () => {
  const { sim, fly, racks } = battle();
  let v = null;
  assert.ok(fly(90, () => { v = racks().find((r) => r.salvo.mode === 'set'); return !v; }), 'one begins');
  v.ship.dmg.hull = v.ship.dmg.hullMax = 1e6;
  assert.equal(standing(v), 12, 'full as it sets');
  fly(12, () => v.salvo.sent < 12 || v.salvo.mode !== 'stow');
  const last = sim.time, seen = [];
  fly(ST.rest - DT, () => void seen.push([sim.time - last, standing(v), v.salvo.mode]));
  const at = (t) => seen.find(([s]) => s >= t)[1], full = seen.find(([, n]) => n === 12)[0];
  assert.ok(seen.every(([, n, mode]) => mode === 'pack' || n === 0), 'none before the slab is down');
  assert.ok(seen.every(([, n], i) => i === 0 || n - seen[i - 1][1] === 0 || n - seen[i - 1][1] === 1), 'one at a time');
  assert.deepEqual([at(1.5), at(3.4), at(5.7), at(7.9)], [0, 3, 6, 9]);
  assert.ok(full > ST.rest - 0.7 && full < ST.rest - 0.3, `the last ${ST.rest - full} s before it may fire`);
});

test('a salvo broken off half way keeps what it has not fired and fills up from there', () => {
  const { sim, fly, racks } = battle(), at = new Vector3();
  let v = null;
  assert.ok(fly(120, () => { v = racks().find((r) => r.salvo.mode === 'stow'); return !v; }));
  v.ship.dmg.hull = v.ship.dmg.hullMax = 1e6;
  v.ship.ai.hitBy = sim.player.id;
  const near = () => { const p = v.ship.flight.position; at.set(p.x, p.y + 110, p.z + 190); };
  near();
  assert.ok(fly(50, () => { near(); return !(v.salvo.mode === 'fire' && v.foe && v.salvo.sent >= 5); }, at), 'one for you');
  const kept = 12 - v.salvo.sent;
  fly(DT, undefined, new Vector3(0, 900, 0)); // (you are out of its reach)
  assert.equal(v.salvo.mode, 'stow', 'broken off');
  assert.equal(standing(v), 12 - v.salvo.sent);
  const seen = [];
  fly(ST.rest - 0.2, () => void seen.push(standing(v)));
  assert.ok(seen.every((n, i) => n >= (seen[i - 1] ?? kept - 1) && n >= 12 - v.salvo.sent), `${[...new Set(seen)]}`);
  assert.ok(seen[0] <= kept && seen.at(-1) === 12);
});
