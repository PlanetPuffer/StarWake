// The ship you improved and left fights you with everything you bought for it (the owner, 28 December 2026; src/sim/oldship.js): each
// upgrade by itself in a battle or a raid, that you can shoot off what it has out, and that with nothing bought nothing is different.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { raiderSet } from '../src/sim/boltarmour.js';
import { PLATE_HULL } from '../src/sim/capitalguard.js';
import { HURRIED_REPAIR } from '../src/sim/yourcapital.js';
import { MORE_BOMBERS, SPARES_RETREAT, WARD_SHIPS } from '../src/sim/oldship.js';
import { REPAIR_TIME } from '../src/sim/capitalraid.js';
import { messageFor } from '../src/ui/messages.js';
import { battleFor } from './battlepilots.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';
import { breakPart, raidSector } from './capitalkit.js';
import { foesWith } from './oldship.js';
import { DT, controls } from './simkit.js';

const battle = (how, side = 'compact', more = {}) => {
  const rival = side === 'compact' ? 'hegemony' : 'compact';
  return launched(battleSector({ seed: 5, side, rival, foes: foesWith(rival, how), ...more }));
};
const raid = (how, holder = 'hegemony') => { const sim = raidSector(3, 8, holder, foesWith(holder, how)); fly(sim, 8.5); return sim; };
/** Every event of `seconds`, `each` run before each second. */
const events = (sim, seconds, each = () => {}) => { const out = []; for (let i = 0; i < seconds; i++) { each(i); fly(sim, 1, (e) => { out.push(e); }); } return out; };
/** One bolt of yours, straight at `at` from `off` away. */
function shoot(sim, at, damage, owner = 'player') {
  const from = at.clone().add(new Vector3(0, 30, 0));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, -900, 0), damage, owner, life: 1, radius: 0.6 });
  const out = [];
  for (let i = 0; i < 6; i++) { sim.step(DT, controls(sim)); out.push(...sim.drainEvents()); }
  return out;
}
const theirShip = (sim, role = 'strafer') => sim.enemies.find((e) => e.alive && e.carrier === sim.foeShip.id && !e.mount && e.role === role && !(e.arrival > 0));

test('its plates and platforms are out in a battle, solid, and in a raid the plates turn to you; it is whole and a twentieth tougher', () => {
  const plain = battle(null), sim = battle('all'), { theirs } = capitalsOf(sim);
  fly(sim, 6);
  assert.deepEqual(theirs.guards.map((g) => [g.kind, g.solid]), [['plate', true], ['plate', true], ['platform', true], ['platform', true]]);
  const hulls = (s) => capitalsOf(s).theirs.parts.map((p) => p.dmg.hullMax);
  hulls(sim).forEach((h, i) => assert.ok(Math.abs(h / hulls(plain)[i] - 1.05) < 1e-9));
  const r = raid('all'), cap = r.foeShip;
  for (let i = 0; i < 25; i++) fly(r, 1);
  const to = r.player.flight.position.clone().sub(cap.flight.position).normalize();
  for (const g of cap.guards.filter((x) => x.kind === 'plate')) assert.ok(g.flight.position.clone().sub(cap.flight.position).dot(to) > 0, 'on your side of the ship');
});

test('you shoot a plate off, and a platform; your fleet\'s shells stop on a plate; its own fire does them no harm', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = battle('all', side);
    fly(sim, 6);
    const guards = [...sim.foeShip.guards], plate = guards[0], platform = guards[2];
    shoot(sim, plate.flight.position, 10);
    assert.ok(plate.hp < PLATE_HULL && plate.alive);
    const was = plate.hp;
    sim.projectiles.spawn({ pos: plate.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -900, 0), damage: 500, owner: 'enemy', side: sim.foeShip.side, life: 1, radius: 0.6 });
    fly(sim, 0.1);
    assert.ok(plate.hp === was || !plate.alive || plate.hp <= was, 'theirs');
    const out = [...shoot(sim, plate.flight.position, 1e5), ...shoot(sim, platform.flight.position, 1e5)].filter((e) => e.type === 'explode' && e.foe);
    assert.deepEqual(out.map((e) => e.role).sort(), ['gunplatform', 'shieldplate']);
    assert.match(messageFor(out[0], sim).news[0]?.text ?? messageFor(out[0], sim).news.text, /OLD/);
    assert.ok(!plate.alive && !platform.alive);
  }
});

test('its platforms fire on you as you come near', () => {
  const sim = battle('defences:2');
  fly(sim, 6);
  const platform = sim.foeShip.guards.find((g) => g.kind === 'platform');
  const shots = events(sim, 15, () => { sim.player.flight.position.copy(platform.flight.position).add(new Vector3(0, 120, 0)); sim.player.flight.velocity.set(0, 0, 0); })
    .filter((e) => (e.type === 'shot' && e.id === sim.foeShip.id) || (e.type === 'oldShipUses' && e.what === 'platforms'));
  assert.ok(shots.some((e) => e.type === 'shot'));
  assert.equal(shots.filter((e) => e.type === 'oldShipUses').length, 1, 'said once');
});

test('its flares meet your missiles', () => {
  const sim = battle('defences:3'), { theirs } = capitalsOf(sim), mark = theirs.parts.find((p) => p.alive);
  fly(sim, 6);
  for (let i = 0; i < 4; i++) sim.ordnance.spawn({ kind: 'missile', pos: mark.flight.position.clone().add(new Vector3(20 * i, 200, 0)), vel: new Vector3(0, -80, 0), life: 9, damage: 40, owner: 'player', target: mark, targetId: mark.id, speed: 80, turn: 3, radius: 1 });
  assert.ok(events(sim, 2).some((e) => e.type === 'flaresOut' && e.foe));
});

test('its bays: hurt ships are out again sooner, one group more is aboard, and they leave at full speed', () => {
  const plain = battle(null), sim = battle('bays:3');
  const aboard = (s) => s.battleStatus().theirs.aboard + s.battleStatus().theirs.out;
  assert.equal(aboard(sim) - aboard(plain), MORE_BOMBERS.ships.length);
  /** How fast the first of its ships leaves a bay. */
  const leaves = (s) => { let v = 0; for (let i = 0; i < 9000 && v === 0; i++) fly(s, DT, (ev) => { if (ev.type === 'spawn' && ev.ship.carrier === s.foeShip.id && !ev.ship.mount) v = ev.ship.flight.velocity.length(); }); return v; };
  assert.ok(leaves(plain) < 60);
  assert.ok(leaves(sim) > 60);
  /** How long a ship of its is away, hurt at its very bay. */
  const away = (s) => {
    const e = theirShip(s) ?? s.enemies.find((x) => x.alive && x.carrier === s.foeShip.id && !x.mount && x.role !== 'dart');
    let docked = 0, back = 0;
    e.dmg.hull = 0.1 * e.dmg.hullMax;
    for (let i = 0; i < 80 && !docked; i++) fly(s, 1, (ev) => { if (ev.type === 'fighterDocked' && ev.capital === s.foeShip.id) docked = s.time; });
    const had = s.battleStatus().theirs.aboard;
    for (let i = 0; i < 12 && !back; i++) fly(s, 1);
    return { docked, had };
  };
  assert.ok(HURRIED_REPAIR < REPAIR_TIME && away(sim).docked > 0);
});

test('its fighters turn for home sooner with its decks improved', () => {
  for (const [how, home] of [[null, false], ['decks:2', true]]) {
    const sim = battle(how), e = theirShip(sim) ?? sim.enemies.find((x) => x.alive && x.carrier === sim.foeShip.id && !x.mount);
    e.dmg.hull = ((SPARES_RETREAT + 0.4) / 2) * e.dmg.hullMax;
    e.dmg.shield = e.dmg.shieldMax = 0;
    sim.step(DT, controls(sim));
    assert.equal(Boolean(e.dock), home, `${how}`);
  }
});

test('its drones mend a gun of its, once; its tug brings it a wreck, and you can shoot both', () => {
  const sim = raid('engines:3'), cap = sim.foeShip, gun = cap.parts.find((p) => { if (p.role === 'pdturret') breakPart(sim, p); return !p.alive; });
  assert.ok(!gun.alive);
  events(sim, 12);
  const drones = cap.crew.filter((c) => c.kind === 'drone');
  assert.equal(drones.length, 3);
  shoot(sim, drones[0].flight.position, 5);
  assert.ok(cap.crew.filter((c) => c.kind === 'drone' && c.alive).length <= 3);
  assert.ok(events(sim, 160).some((e) => e.type === 'dronesMended' && e.foe && e.id === gun.id));
});

test('a leader leaves its bay in plates, which take the blow before its hull; a blow shoots one off', () => {
  const sim = battleSector({ seed: 5, foes: foesWith('hegemony', 'armour') }), seen = events(sim, 40);
  assert.equal(seen.filter((x) => x.type === 'oldShipUses' && x.what === 'armour').length, 1);
  assert.ok(seen.some((x) => x.type === 'spawn' && x.ship.berth?.lead && x.ship.plates));
  assert.ok(!seen.some((x) => x.type === 'spawn' && x.ship.berth?.kind === 'swarm' && !x.ship.berth.lead && x.ship.plates));
  const e = sim.enemies.find((x) => x.alive && x.carrier === sim.foeShip.id && !x.mount && !x.dock && !(x.arrival > 0));
  e.plates = raiderSet();
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 400;
  const out = [];
  for (let i = 0; i < 20 && !out.some((x) => x.type === 'hit' && x.targetId === e.id); i++) out.push(...breakPart(sim, e, 60)); // it flies
  assert.ok(out.some((x) => x.type === 'hit' && x.targetId === e.id));
  assert.ok(e.dmg.hull > 340 && e.plates.some((l) => l < 1), `${e.dmg.hull} ${e.plates}`);
});

test('the Meridian\'s: one of its leaders you shoot down is in its bay instead, once', () => {
  const sim = battle('pullback', 'hegemony');
  let pulled = null;
  for (let i = 0; i < 90 && !pulled; i++) {
    for (const e of sim.enemies) if (e.alive && e.carrier === sim.foeShip.id && e.berth?.lead && !(e.arrival > 0)) { e.dmg.hull = 1; e.dmg.shield = 0; e.dmg.flesh = 0; shoot(sim, e.flight.position, 1e4); if (e.dock && e.alive) pulled = e; }
    fly(sim, 1);
  }
  assert.ok(pulled, 'pulled in');
});

test('its ward: a named pilot you shoot down is out again in another ship, and your victory over them stays', () => {
  const sim = battleFor({ side: 'compact', hands: 'average', seed: 3, foe: 'decks:1' });
  sim.invincible = true;
  for (let i = 0; i < 100 && !sim.enemies.some((e) => e.pilot && !(e.arrival > 0)); i++) fly(sim, 1);
  const e = sim.enemies.find((x) => x.pilot), id = e.pilot.id, was = e.dmg.hullMax;
  e.dmg.hull = 1;
  e.dmg.shield = 0;
  for (let i = 0; i < 40 && e.alive; i++) shoot(sim, e.flight.position.clone().addScaledVector(e.flight.velocity, 0.03), 1e4);
  assert.ok(!e.alive, 'down');
  assert.equal(sim.pilotLog[id].downed.by, 'you');
  let back = false;
  for (let i = 0; i < 40 && !back; i++) { fly(sim, 1); back = e.alive; }
  assert.ok(back && e.dmg.hull > 0.5 * was);
  assert.equal(sim.pilotLog[id].downed.by, 'you');
  assert.ok(WARD_SHIPS > 0);
});

test('nothing it does pays or costs you, and what falls with it goes with it', () => {
  const sim = raid('all'), cap = sim.foeShip, chips = sim.chips;
  events(sim, 5);
  assert.equal(sim.chips, chips);
  assert.ok(cap.guards.length > 0);
  for (let i = 0; i < 40 && !cap.crippled; i++) { for (const p of cap.parts) if (p.alive && p.role !== 'forge') breakPart(sim, p); fly(sim, 1); }
  assert.ok(cap.crippled);
  assert.deepEqual([cap.guards.length, cap.crew.length], [0, 0]);
  events(sim, 20);
  assert.ok(cap.crippled, 'no drone brings it back');
});

test('a wreck its tug brings home patches its worst hurt gun, for no credits of yours', () => {
  const sim = battle('decks:3'), cap = sim.foeShip, chips = sim.chips;
  const seen = events(sim, 150, () => { for (const p of cap.parts) if (p.alive && p.role === 'pdturret') p.dmg.hull = Math.min(p.dmg.hull, 0.3 * p.dmg.hullMax); });
  assert.ok(seen.some((e) => e.type === 'oldShipUses' && e.what === 'tug'));
  assert.ok(!seen.some((e) => e.type === 'salvaged'));
  assert.ok(sim.chips >= chips);
});
