// The navies' destroyers in a fleet battle (battle.js destroyersOf, the destroyers design, §3 and §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { DESTROYERS_AT, DESTROYER_WEIGHT, FLEET_FIRE, destroyersOf } from '../src/sim/battle.js';
import { atCapital } from '../src/sim/destroyer.js';
import { HEAVY, fleetGroups, makeRoom } from '../src/sim/fleetjobs.js';
import { arriving } from '../src/sim/hyperspace.js';
import { WAVE_WEIGHT } from '../src/sim/run.js';
import { DT, arena, controls, openSpace } from './simkit.js';
import { battleSector, capitalsOf, fleetOf, fly } from './battlekit.js';

const weighs = (role) => WAVE_WEIGHT[role] ?? 1, weight = (groups) => groups.flatMap((g) => g.ships).reduce((n, s) => n + weighs(s.role), 0);
const OTHER = { hegemony: 'compact', compact: 'hegemony' };

/** The fleet ships that jump in during `seconds` of a battle: `{ role, side, at, job, far }`, `far` from their capital. */
function comers(seconds, options) {
  const sim = battleSector(options), seen = new Set(), out = [];
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const e of sim.enemies) if (e.task && !seen.has(e.id)) {
      seen.add(e.id);
      const cap = sim.capitals.find((c) => c.id === e.carrier);
      if (arriving(e)) out.push({ role: e.role, side: e.side, at: sim.time, job: e.berth.job, far: e.flight.position.distanceTo(cap.flight.position), friendly: e.friendly });
    }
  }
  return { sim, out };
}
const big = (out, side) => out.filter((c) => c.role === `destroyer${side}`);

test('a rival navy brings two, from sector 9 three, your own one, then two, and the Bloom none', () => {
  assert.deepEqual([1, 8, 9, 12].map((s) => destroyersOf('hegemony', s, false)), [2, 2, 3, 3]);
  assert.deepEqual([1, 8, 9, 12].map((s) => destroyersOf('compact', s, true)), [1, 1, 2, 2]);
  assert.deepEqual([destroyersOf('bloom', 12, false), destroyersOf('bloom', 12, true)], [0, 0]);
});

for (const side of ['compact', 'hegemony']) test(`flying for the ${side}: the first of each comes with its capital, yours beside the gunboat and the frigate, the rival's in their place, the others jump in later, each at its time`, () => {
  const { out } = comers(DESTROYERS_AT[2] + 20, { side, rival: OTHER[side], number: 9 }), ours = big(out, side), theirs = big(out, OTHER[side]);
  assert.deepEqual([ours.length, theirs.length], [2, 3]);
  assert.ok(ours.every((c) => c.friendly) && theirs.every((c) => !c.friendly));
  for (const list of [ours, theirs]) list.forEach((c, i) => assert.ok(i === 0 ? c.at < 10 : c.at >= DESTROYERS_AT[i] && c.at < DESTROYERS_AT[i] + 15, `${i} at ${c.at}`));
  const first = (friendly) => out.filter((c) => c.at < 10 && c.friendly === friendly).map((c) => c.role).sort();
  assert.deepEqual(first(true), [`destroyer${side}`, 'frigate', 'gunboat'], 'you keep your escort');
  assert.deepEqual(first(false), [`destroyer${OTHER[side]}`], 'the rival gives up its own');
  assert.ok([...ours, ...theirs].every((c) => c.far > 300), 'clear of its capital');
});

test('for each later one the weight of one of its side leaves the reserve, gunboats and frigates first, and never of the last twelve', () => {
  for (const side of ['hegemony', 'compact']) for (const takes of Object.values(DESTROYER_WEIGHT)) {
    const groups = fleetGroups(side), was = weight(groups), last = JSON.stringify(groups.filter((g) => g.last)), heavy = () => groups.flatMap((g) => g.ships).filter((s) => HEAVY.has(s.kind)).length, had = heavy();
    for (let n = 1; n <= 2; n++) {
      makeRoom(groups, takes, weighs);
      assert.equal(weight(groups), was - n * takes, side);
    }
    assert.ok(heavy() < had);
    assert.equal(JSON.stringify(groups.filter((g) => g.last)), last);
    assert.ok(groups.every((g) => g.ships.filter((s) => s.lead).length === 1), 'every group has its leader');
  }
});

test('a battle as on the route brings its destroyers; told to stay away none comes, and the other ships have the same looks', () => {
  assert.ok(comers(50).out.some((c) => c.role.startsWith('destroyer')));
  assert.deepEqual(comers(50, { destroyers: false }).out.filter((c) => c.role.startsWith('destroyer')), []);
  const looks = (destroyers) => { const sim = battleSector({ number: 10, destroyers }); fly(sim, 6); return [capitalsOf(sim).ours.look, capitalsOf(sim).theirs.look, sim.home.fleet.hangar.flatMap((g) => g.ships.map((s) => `${s.role}${s.look}`))]; };
  const [with_, without] = [looks(), looks(false)];
  assert.deepEqual(with_.slice(0, 2), without.slice(0, 2));
  assert.ok(with_[2].every((s) => without[2].includes(s)), 'the same looks, those gone apart');
});

test('the rival gives up more of its reserve for each later one than your side does for yours', () => {
  const at = (destroyers) => { const sim = battleSector({ side: 'hegemony', rival: 'compact', number: 10, destroyers }); fly(sim, DT); return sim; };
  const [without, with_] = [at(false), at()], ships = (groups) => groups.reduce((n, g) => n + g.ships.length, 0);
  const less = (groups, times, takes) => { const left = structuredClone(groups), had = ships(left); for (let i = 0; i < times; i++) makeRoom(left, takes, weighs); return had - ships(left); };
  const gone = (whose) => without.battleStatus()[whose].aboard - with_.battleStatus()[whose].aboard;
  assert.ok(DESTROYER_WEIGHT.theirs > DESTROYER_WEIGHT.ours);
  assert.equal(weight(without.home.fleet.hangar) - weight(with_.home.fleet.hangar), DESTROYER_WEIGHT.ours);
  assert.equal(gone('ours'), less(without.home.fleet.hangar, 1, DESTROYER_WEIGHT.ours));
  assert.equal(gone('theirs'), less(fleetGroups('compact'), 2, DESTROYER_WEIGHT.theirs));
});

/** A battle with the destroyer of `mine` (your side's, or the rival's) alone in it, held `off` from a part standing of the other capital's, `s.step` flying it. */
function alone(side, mine, { spare = [] } = {}) {
  const sim = battleSector({ side: mine ? side : OTHER[side], rival: mine ? OTHER[side] : side, squadron: [] });
  fly(sim, 12);
  const { ours, theirs } = capitalsOf(sim), foe = mine ? theirs : ours, ship = sim.enemies.find((e) => e.role === `destroyer${side}`);
  const s = { sim, ship, foe, events: [], spare: new Set(spare),
    clear() { for (const e of sim.enemies) if (e.carrier !== null && e !== ship && !s.spare.has(e) && !e.mount) e.alive = false; },
    step(seconds, each = () => {}) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        s.clear();
        ship.dmg.hull = ship.dmg.hullMax;
        each();
        sim.step(DT, controls(sim));
        for (const e of sim.drainEvents()) s.events.push(e);
      }
    },
  };
  assert.ok(ship && ship.task);
  return s;
}

for (const side of ['hegemony', 'compact']) test(`one in three of the ${side}'s great attacks is for a part of the enemy capital; its small guns never harm one`, () => {
  const s = alone(side, false), { ship, foe, sim } = s, you = sim.player, went = [];
  const before = ship.attacks.shots;
  let shots = before, other = 0;
  for (const cap of sim.capitals) cap.guns.scale = 0; // (the capitals' own fire aside)
  s.step(150, () => {
    you.dmg.hull = you.dmg.hullMax;
    for (const p of foe.parts) { if (p !== ship.attacks.part) other += p.dmg.hullMax - p.dmg.hull; p.dmg.hull = p.dmg.hullMax; }
    if (ship.attacks.shots > shots) { shots = ship.attacks.shots; went.push(Boolean(ship.attacks.part)); }
  });
  assert.ok(went.length >= 4, `it attacks: ${went.length}`);
  went.forEach((part, i) => assert.equal(part, (before + i) % 3 === 2, `attack ${i + 1} of ${went.length}`));
  assert.equal(other, 0);
});
for (const side of ['hegemony', 'compact']) test(`the ${side}'s attack on a part it sees plainly harms it, and no other`, () => {
  const s = alone(side, false), { ship, foe, sim } = s, over = foe.parts.find((p) => p.alive && p.mount.up.y > 0.5), lost = new Map();
  for (const cap of sim.capitals) cap.guns.scale = 0;
  sim.cruisers.length = 0; // (they burn missiles down)
  ship.attacks.shots = 2; ship.attacks.rest = 4; // (time to find one)
  s.step(20, () => {
    const p = ship.attacks.part ?? over, { position, quaternion, velocity } = ship.flight;
    position.copy(p.flight.position).addScaledVector(p.mount.up, 420); velocity.set(0, 0, 0);
    quaternion.setFromUnitVectors(new Vector3(0, 0, -1), p.mount.up.clone().negate());
    for (const q of foe.parts) { const d = q.dmg.hullMax - q.dmg.hull + q.dmg.shieldMax - q.dmg.shield; if (d > 1e-9) lost.set(q, d); q.dmg.hull = q.dmg.hullMax; q.dmg.shield = q.dmg.shieldMax; }
    if (ship.attacks.shots > 3) ship.attacks.rest = Infinity;
  });
  assert.equal(lost.size, 1, `harmed: ${[...lost.keys()].map((p) => p.role)}`);
});
test('which of its attacks those are, by count alone', () => assert.deepEqual([0, 1, 2, 3, 4, 5].map((shots) => atCapital({ shots })), [false, false, true, false, false, true]));

test('its great attacks do the other fleet FLEET_FIRE of their harm, and its own friends in the lane the same, unwaited for', () => {
  for (const friend of [false, true]) {
    const s = alone('hegemony', false), { ship, sim, foe } = s, side = friend ? 'hegemony' : 'compact', cap = sim.capitals.find((c) => c.side === side);
    const e = sim.spawnEnemy('gunboat', ship.flight.position.clone().add(new Vector3(0, 0, -300).applyQuaternion(ship.flight.quaternion)), new Quaternion(), { side });
    e.carrier = cap.id; e.task = { ...ship.task, kind: 'escort', home: cap, foe }; e.berth = { job: 'escort', kind: 'escort' };
    s.spare.add(e);
    let worst = 0;
    const from = ship.flight.position.clone(), turn = ship.flight.quaternion.clone(), at = e.flight.position.clone(), you = at.clone().add(new Vector3(0, 0, -300).applyQuaternion(turn));
    ship.attacks.rest = 0;
    s.step(8, () => {
      ship.flight.position.copy(from); ship.flight.quaternion.copy(turn); e.flight.position.copy(at); e.fireCooldown = 9;
      sim.player.flight.position.copy(you); sim.player.flight.velocity.set(0, 0, 0);
      if (e.dmg.hull < e.dmg.hullMax) worst = Math.max(worst, e.dmg.hullMax - e.dmg.hull);
      e.dmg.shield = 0; e.dmg.hull = e.dmg.hullMax;
    });
    assert.ok(s.events.some((x) => x.type === 'destroyerSlug'), `it fires: ${friend}`);
    assert.ok(Math.abs(worst - 21 * FLEET_FIRE) < 21 * FLEET_FIRE * 0.6, `${friend}: ${worst}`);
  }
});

test("your own navy's holds its railgun back while you are in the lane, and answers no order", () => {
  const s = alone('hegemony', true), { ship, sim } = s;
  ship.attacks.rest = 0;
  const from = ship.flight.position.clone(), turn = ship.flight.quaternion.clone(), ahead = (far) => from.clone().add(new Vector3(0, 0, -far).applyQuaternion(turn));
  const foe = sim.spawnEnemy('gunboat', ahead(500), new Quaternion(), { side: 'compact' });
  s.spare.add(foe);
  const hold = (you) => () => { ship.flight.position.copy(from); ship.flight.quaternion.copy(turn); foe.flight.position.copy(ahead(500)); foe.fireCooldown = 9; foe.dmg.hull = foe.dmg.hullMax; sim.player.flight.position.copy(you); };
  s.step(8, hold(ahead(250)));
  assert.ok(!s.events.some((x) => x.type === 'destroyerRail'), 'you are in it');
  s.step(20, hold(ahead(250).add(new Vector3(0, 300, 0))));
  assert.ok(s.events.some((x) => x.type === 'destroyerRail'), 'you are out of it');
  assert.ok(!sim.wing.includes(ship));
});

/** The compact's destroyer, friendly or not, and a missile at it from `sender` of `side`, or you, a mate: whether its dish turns it. */
function turns(friendly, side, { role = 'gunboat', from = null } = {}) {
  const sim = openSpace(arena({}, {}, 5)), me = sim.player, home = me.flight.position.clone();
  me.side = friendly ? 'compact' : 'hegemony';
  const ship = sim.spawnEnemy('destroyercompact', home.clone().add(new Vector3(0, 0, -700)), new Quaternion(), { side: 'compact' });
  ship.friendly = friendly; ship.attacks.rest = Infinity; ship.small.left.fill(Infinity); ship.attacks.turnback.wait = 0;
  const sender = from === 'you' ? me : sim.spawnEnemy(role, home.clone().add(new Vector3(0, 250, -300)), new Quaternion(), { side });
  sender.side = side;
  if (sender !== me) { sender.friendly = side === me.side; sender.fireCooldown = 99; }
  const o = sim.ordnance.spawn({ kind: 'missile', pos: ship.flight.position.clone().add(new Vector3(0, 0, 450)), vel: new Vector3(0, 0, -145), speed: 145, turnRate: 2, life: 8, damage: 40, target: ship, targetId: ship.id, owner: sender === me ? 'player' : 'enemy', source: sender.id, side });
  for (let t = 0; t < 1.6; t += DT) { sim.step(DT, controls(sim)); sim.drainEvents(); if (o.turned) return o.target === sender; }
  return false;
}
test("the dish of one of yours turns the missiles of the other side's small ships and destroyers; an enemy's turns yours and your side's ships'; neither the Bloom's", () => {
  assert.equal(turns(true, 'hegemony'), true, 'a gunboat of theirs');
  assert.equal(turns(true, 'hegemony', { role: 'destroyerhegemony' }), true, 'a destroyer of theirs');
  assert.equal(turns(false, 'hegemony', { from: 'you' }), true, 'yours');
  assert.equal(turns(false, 'hegemony'), true, "your side's");
  assert.equal(turns(true, 'bloom', { role: 'strafer' }), false);
  assert.equal(turns(false, 'bloom', { role: 'strafer' }), false);
});

test("no capital's missile is turned in a battle, whoever's dish it is", () => {
  const turned = (small) => {
    const s = alone('compact', false), { ship, sim, foe } = s, sender = small ? sim.enemies.find((e) => e.alive && e.side === foe.side && e.task) ?? sim.spawnEnemy('gunboat', foe.flight.position.clone(), new Quaternion(), { side: foe.side }) : foe;
    s.spare.add(sender);
    if (small) sender.friendly = true; // (yours, and so is the capital)
    ship.attacks.rest = Infinity; ship.attacks.turnback.wait = 0;
    const out = ship.flight.position.clone().sub(capitalsOf(sim).theirs.flight.position).normalize(); // from the side away from its capital, whose guns would shoot it down
    sim.ordnance.spawn({ kind: 'missile', pos: ship.flight.position.clone().addScaledVector(out, 400), vel: out.clone().multiplyScalar(-145), speed: 145, turnRate: 2, life: 8, damage: 40, target: ship, targetId: ship.id, owner: 'enemy', source: sender.id, side: foe.side });
    let was = false;
    s.step(1.6, () => sim.ordnance.forEachActive((o) => { was ||= Boolean(o.turned); }));
    return was;
  };
  assert.equal(turned(true), true, "a small ship's, from the same place");
  assert.equal(turned(false), false);
});

test('only an enemy destroyer jams your radar in a battle', () => {
  for (const mine of [true, false]) {
    const s = alone('compact', mine), { ship, sim } = s;
    s.step(0.2, () => { ship.flight.position.copy(sim.player.flight.position).add(new Vector3(0, 300, 0)); });
    assert.equal(sim.snow?.id ?? null, mine ? null : ship.id);
  }
});

/** How many ships fly free in a battle once no more may come, with what stands on or rides another ship, and a destroyer's drones, apart. */
function filled(sim) {
  while (sim.spawnEnemy('dart', new Vector3(0, 5000, 0), new Quaternion(), { side: 'compact' }));
  return sim.enemies.filter((e) => e.alive && !e.mount && e.role !== 'deckdrone').length;
}
test('the field holds as many other ships with the destroyers as without, their drones out or not', () => {
  const of = (destroyers) => { const sim = battleSector({ side: 'hegemony', rival: 'compact', number: 10, destroyers }); fly(sim, 1); return sim; };
  const without = filled(of(undefined)), drones = (sim) => sim.enemies.filter((e) => e.alive && e.role === 'deckdrone').length;
  assert.equal(filled(of(true)), without);
  const sim = of(true);
  for (let t = 0; t < 120 && drones(sim) < 6; t++) { // (you stay by the rival's: a rack opens for who comes near)
    const ship = sim.enemies.find((e) => e.role === 'destroyercompact' && e.alive);
    if (ship) sim.player.flight.position.copy(ship.flight.position).add(new Vector3(0, 0, 250));
    sim.player.dmg.hull = sim.player.dmg.hullMax;
    fly(sim, 1);
  }
  assert.ok(drones(sim) >= 6, 'six drones are out');
  assert.equal(filled(sim), without);
});

test('once a battle is decided no place is kept for a destroyer that has not come', () => {
  const sim = battleSector({ number: 9 });
  fly(sim, 12);
  const { fleet } = sim.home;
  assert.equal(fleet.destroyers.length, 1);
  capitalsOf(sim).theirs.hullBar.hp = 0;
  fly(sim, 0.1);
  assert.equal(fleet.destroyers.length, 0);
});
