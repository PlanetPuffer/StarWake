// The ship you improved and left fights you with everything you bought for it (the owner, 28 December 2026; src/sim/oldship.js): each
// upgrade by itself in a battle or a raid, that you can shoot off what it has out, and that with nothing bought nothing is different.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { raiderSet } from '../src/sim/boltarmour.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { PLATE_HULL } from '../src/sim/capitalguard.js';
import { SHELTER_RATE } from '../src/sim/capitalown.js';
import { HURRIED_REPAIR } from '../src/sim/yourcapital.js';
import { MORE_BOMBERS, SPARES_RETREAT, bought } from '../src/sim/oldship.js';
import { REPAIR_TIME } from '../src/sim/capitalraid.js';
import { FOES } from '../src/audio/fight.js';
import { messageFor } from '../src/ui/messages.js';
import { battleFor } from './battlepilots.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';
import { breakPart, raidSector } from './capitalkit.js';
import { foesWith } from './oldship.js';
import { DT, controls } from './simkit.js';
import { createSecondary } from '../src/sim/weapons.js';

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
/** The first named pilot's ship to be out in the battle of `sim`. */
function named(sim) {
  sim.invincible = true;
  for (let i = 0; i < 100 && !sim.enemies.some((e) => e.pilot && !(e.arrival > 0)); i++) fly(sim, 1);
  return sim.enemies.find((e) => e.pilot);
}
/** `e` is shot down by you. */
function down(sim, e) {
  const out = [];
  for (let i = 0; i < 40 && e.alive; i++) {
    Object.assign(e.dmg, { hull: 1, shield: 0, flesh: 0 });
    out.push(...shoot(sim, e.flight.position.clone().addScaledVector(e.flight.velocity, 0.03), 1e4));
  }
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

test('you shoot a plate off, and a platform; your fleet\'s fire hurts them too; its own fire does them no harm', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = battle('all', side);
    fly(sim, 6);
    const guards = [...sim.foeShip.guards], plate = guards[0], platform = guards[2];
    shoot(sim, plate.flight.position, 10);
    assert.ok(plate.hp < PLATE_HULL && plate.alive);
    const was = plate.hp;
    sim.projectiles.spawn({ pos: plate.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -900, 0), damage: 500, owner: 'enemy', side: sim.foeShip.side, life: 1, radius: 0.6 });
    fly(sim, 0.1);
    assert.equal(plate.hp, was, 'their own');
    sim.projectiles.spawn({ pos: plate.flight.position.clone().add(new Vector3(0, 60, 0)), vel: new Vector3(0, -900, 0), damage: 5, owner: 'enemy', side, life: 1, radius: 0.6 });
    fly(sim, 0.1);
    assert.ok(plate.hp < was, 'your fleet\'s');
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
  for (const e of shots) if (e.type === 'shot') assert.ok(FOES[e.kind], `a shot heard as ${e.kind}`);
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
  /** How long a named pilot of its is aboard to be mended. */
  const mending = (foe) => {
    const s = battleFor({ side: 'compact', hands: 'average', seed: 3, foe }), e = named(s);
    e.dmg.hull = 0.1 * e.dmg.hullMax;
    for (let i = 0; i < 60 * 60 && e.alive; i++) { e.dmg.shield = 1e4; e.dmg.hull = 0.1 * e.dmg.hullMax; fly(s, DT); }
    assert.ok(!e.alive && !s.pilotLog[e.pilot.id]?.downed, 'aboard, not shot down');
    const from = s.time;
    for (let i = 0; i < 40 * 60 && !e.alive; i++) fly(s, DT);
    assert.ok(e.alive);
    return s.time - from;
  };
  const slow = mending(null), quick = mending('bays:1');
  assert.ok(Math.abs(quick / slow - HURRIED_REPAIR / REPAIR_TIME) < 0.05, `${quick} s for ${slow}`);
});

test('its fighters turn for home sooner with its decks improved', () => {
  for (const [how, home] of [[null, false], ['decks:2', true]]) {
    const sim = battle(how), e = theirShip(sim) ?? sim.enemies.find((x) => x.alive && x.carrier === sim.foeShip.id && !x.mount && !isDestroyer(x.role));
    e.dmg.hull = ((SPARES_RETREAT + 0.4) / 2) * e.dmg.hullMax;
    e.dmg.shield = e.dmg.shieldMax = 0;
    sim.step(DT, controls(sim));
    assert.equal(Boolean(e.dock), home, `${how}`);
  }
});

/** A raid on a ship with its drones, one gun of it broken and the drones out at it. */
function mending() {
  const sim = raid('engines:3'), cap = sim.foeShip, gun = cap.parts.find((p) => { if (p.role === 'pdturret') breakPart(sim, p); return !p.alive; });
  assert.ok(!gun.alive);
  events(sim, 12);
  const drones = cap.crew.filter((c) => c.kind === 'drone');
  assert.equal(drones.length, 3);
  return { sim, gun, drones };
}

test('its drones mend a gun of its; shot down, they do not: by a bolt, a missile or a lance', () => {
  const left = mending();
  assert.ok(events(left.sim, 160).some((e) => e.type === 'dronesMended' && e.foe && e.id === left.gun.id));
  const { sim, gun, drones } = mending(), [a, b, c] = drones;
  shoot(sim, a.flight.position, 5);
  assert.ok(!a.alive, 'a bolt');
  sim.ordnance.spawn({ kind: 'missile', pos: b.flight.position.clone().add(new Vector3(0, 12, 0)), vel: new Vector3(0, -300, 0), life: 2, damage: 40, owner: 'player', target: gun, targetId: gun.id, speed: 300, turnRate: 0, side: 'compact' });
  fly(sim, 0.2);
  assert.ok(!b.alive, 'a missile');
  const f = sim.player.flight, to = new Vector3();
  sim.player.secondaries = [createSecondary('lance', 5, 0)];
  sim.player.selected = 0;
  for (let i = 0; i < 60 * 8 && c.alive; i++) {
    f.position.copy(c.flight.position).add(new Vector3(0, 90, 0.01));
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), to.copy(c.flight.position).sub(f.position).normalize());
    sim.step(DT, controls(sim, { secondary: i % 240 < 200 }));
  }
  assert.ok(!c.alive, 'a lance');
  assert.ok(!events(sim, 60).some((e) => e.type === 'dronesMended' && e.id === gun.id));
});

test('a leader leaves its bay in plates, which take the blow before its hull; a blow shoots one off', () => {
  const sim = battleSector({ seed: 5, foes: foesWith('hegemony', 'armour') }), seen = events(sim, 40);
  assert.equal(seen.filter((x) => x.type === 'oldShipUses' && x.what === 'armour').length, 1);
  assert.ok(seen.some((x) => x.type === 'spawn' && x.ship.berth?.lead && x.ship.fits?.plates.length));
  assert.ok(!seen.some((x) => x.type === 'spawn' && x.ship.berth?.kind === 'swarm' && !x.ship.berth.lead && x.ship.fits?.plates.length));
  const e = sim.enemies.find((x) => x.alive && x.carrier === sim.foeShip.id && !x.mount && !x.dock && !(x.arrival > 0));
  e.fits = { plates: raiderSet(), cell: false };
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 400;
  const out = [];
  for (let i = 0; i < 20 && !out.some((x) => x.type === 'hit' && x.targetId === e.id); i++) out.push(...breakPart(sim, e, 60)); // it flies
  assert.ok(out.some((x) => x.type === 'hit' && x.targetId === e.id));
  assert.ok(e.dmg.hull > 340 && e.fits.plates.some((l) => l < 1), `${e.dmg.hull} ${e.fits.plates}`);
});

test('the Meridian\'s: one of its leaders you shoot down is in its bay instead, once', () => {
  const sim = battle('pullback', 'hegemony');
  let pulled = null;
  for (let i = 0; i < 90 && !pulled; i++) {
    for (const e of sim.enemies) if (e.alive && e.carrier === sim.foeShip.id && e.berth?.lead && !(e.arrival > 0)) { e.dmg.hull = 1; e.dmg.shield = 0; e.dmg.flesh = 0; shoot(sim, e.flight.position, 1e4); if (e.dock && e.alive) pulled = e; }
    fly(sim, 1);
  }
  assert.ok(pulled, 'pulled in');
  pulled.dock = null;
  down(sim, pulled);
  assert.ok(!pulled.alive, 'once');
});

test('its ward: a named pilot you shoot down is out again in another ship, and your victory over them stays', () => {
  const sim = battleFor({ side: 'compact', hands: 'average', seed: 3, foe: 'decks:1' }), e = named(sim), id = e.pilot.id, was = e.dmg.hullMax;
  Object.assign(e.dmg, { hull: 0.3 * was, shield: 0 });
  fly(sim, DT);
  assert.ok(e.dock, 'on the way home');
  e.dmg.hull = 1;
  shoot(sim, e.flight.position.clone().addScaledVector(e.flight.velocity, 0.03), 1e4);
  for (let i = 0; i < 40 && e.alive; i++) shoot(sim, e.flight.position.clone().addScaledVector(e.flight.velocity, 0.03), 1e4);
  assert.ok(!e.alive, 'down');
  assert.equal(sim.pilotLog[id].downed.by, 'you');
  const elites = { ...sim.elites };
  assert.ok(Object.values(elites).some((n) => n > 0));
  for (let i = 0; i < 40 && !e.alive; i++) fly(sim, 1);
  assert.ok(e.alive && e.dmg.hull > 0.5 * was && !e.dock, 'out to fight');
  down(sim, e);
  assert.ok(!e.alive);
  assert.deepEqual(sim.elites, elites, 'no elite more in your record');
  assert.equal(sim.pilotLog[id].downed.by, 'you');
  events(sim, 30);
  assert.ok(!e.alive, 'once each');
  assert.ok(sim.enemies.filter((x) => x === e).length <= 1);
});

test('nothing it does pays or costs you, and what falls with it goes with it', () => {
  const sim = raid('all'), cap = sim.foeShip, chips = sim.chips;
  events(sim, 5);
  assert.equal(sim.chips, chips);
  assert.ok(cap.guards.length > 0);
  for (let i = 0; i < 40 && !cap.crippled; i++) { for (const p of cap.parts) if (p.alive && p.role !== 'forge') breakPart(sim, p); fly(sim, 1); }
  assert.ok(cap.crippled);
  assert.deepEqual([cap.guards.length, cap.crew.length], [0, 0]);
  assert.ok(!events(sim, 20).some((e) => e.type === 'oldShipUses'), 'nothing more is said of it');
  assert.ok(cap.crippled, 'no drone brings it back');
});

test('a wreck its tug brings home patches its worst hurt gun, for no credits of yours', () => {
  const sim = battle('decks:3'), cap = sim.foeShip, chips = sim.chips;
  const seen = events(sim, 150, () => { for (const p of cap.parts) if (p.alive && p.role === 'pdturret') p.dmg.hull = Math.min(p.dmg.hull, 0.3 * p.dmg.hullMax); });
  assert.ok(seen.some((e) => e.type === 'oldShipUses' && e.what === 'tug'));
  assert.ok(!seen.some((e) => e.type === 'salvaged'));
  assert.ok(sim.chips >= chips);
});

test('its Foundry: a fighter that lands comes out with a shield cell, used once its shield is down, and is no elite for it', () => {
  const sim = battle('foundry'), hurt = () => { for (const e of sim.enemies) if (e.alive && e.carrier === sim.foeShip.id && !e.mount && !e.fits?.cell) Object.assign(e.dmg, { hull: 0.2 * e.dmg.hullMax, shield: 1e4 }); };
  sim.invincible = true;
  let e = null;
  for (let i = 0; i < 160 && !e; i++) { hurt(); fly(sim, 1); e = sim.enemies.find((x) => x.alive && x.fits?.cell && !x.dock) ?? null; }
  assert.ok(e && (!e.kit || e.elite || e.pilot));
  const news = [];
  e.dmg.shield = 0;
  fly(sim, DT, (x) => { news.push(x); });
  assert.ok(e.dmg.shield > 0.9 * e.dmg.shieldMax && !e.fits?.cell);
  e.dmg.shield = 0;
  fly(sim, DT);
  assert.ok(e.dmg.shield < 0.1 * e.dmg.shieldMax, 'one');
  assert.ok([...news, ...events(sim, 12)].some((x) => x.type === 'oldShipUses' && x.what === 'foundry'));
});

test('its Shelter: near its hull its ships have their shield back twice as fast', () => {
  /** What the shield of a ship of its gains in half a second, `off` from the hull's middle. */
  const gains = (how, off) => {
    const sim = battle(how), e = theirShip(sim) ?? sim.enemies.find((x) => x.alive && x.carrier === sim.foeShip.id && !x.mount), at = sim.foeShip.flight.position.clone().add(new Vector3(0, off, 0));
    Object.assign(e.dmg, { shield: 1, shieldMax: 1000, regenTimer: 0, regenRate: 25 });
    for (let i = 0; i < 30; i++) { e.flight.position.copy(at); fly(sim, DT); }
    return e.dmg.shield - 1;
  };
  const plain = gains(null, 300);
  assert.ok(Math.abs(gains('shelter', 300) / plain - SHELTER_RATE) < 0.05);
  assert.ok(Math.abs(gains('shelter', 2500) / plain - 1) < 0.05, 'far off, no faster');
});

test('its tug can be shot, and brings nothing more', () => {
  const sim = battle('decks:3'), cap = sim.foeShip;
  let tug = null;
  for (let i = 0; i < 200 && !tug; i++) { fly(sim, 1); tug = cap.crew.find((c) => c.kind === 'tug' && c.alive) ?? null; }
  assert.ok(tug, 'out');
  const out = [];
  for (let i = 0; i < 40 && tug.alive; i++) { fly(sim, 0.5); out.push(...shoot(sim, tug.flight.position, 1e4)); } // clear of its bay's door
  assert.ok(!tug.alive);
  const lost = out.find((x) => x.type === 'explode' && x.role === 'tug' && x.foe);
  assert.match([messageFor(lost, sim).news].flat()[0].text, /OLD TUG/);
  assert.ok(!events(sim, 60).some((x) => x.type === 'oldShipUses' && x.what === 'tug'));
});

test('a missile meets its tug and its decoys, and its tug lost with the ship is no news', () => {
  const sim = battle('decks:3+engines:2'), cap = sim.foeShip, mark = cap.parts.find((p) => p.alive), met = new Set();
  for (let i = 0; i < 400 && met.size < 2; i++) {
    fly(sim, 0.5);
    for (const g of [...cap.guards, ...cap.crew]) {
      if (!g.alive || (g.kind !== 'tug' && g.kind !== 'decoy')) continue;
      sim.ordnance.spawn({ kind: 'missile', pos: g.flight.position.clone().add(new Vector3(0, 20, 0)), vel: new Vector3(0, -300, 0), life: 1, damage: 1e4, owner: 'player', target: mark, targetId: mark.id, speed: 300, turnRate: 0, side: 'compact' });
      fly(sim, 0.12);
      if (!g.alive) met.add(g.kind);
    }
  }
  assert.deepEqual([...met].sort(), ['decoy', 'tug']);
  const said = messageFor({ type: 'explode', role: 'tug', foe: true, pos: new Vector3(), size: 5 }, sim);
  assert.ok(![said?.news ?? []].flat().some((n) => /TUG/.test(n.text)));
});

test('what it will put out is known before the first step, so that it is drawn beforehand', () => {
  assert.ok(bought(battleSector({ seed: 5, foes: foesWith('hegemony', 'all') }).foes.ships.hegemony));
});
