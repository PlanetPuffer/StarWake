// Your satellite in an attack on Cairn fought above and below at once, and in one fought on the ground (src/sim/satellite.js createSatelliteFar; docs/superpowers/specs/2026-12-28-satellite-design.md §2, §3 and §5): what it does there,
// and that nobody gains by crossing to and fro. In space alone: tests/satspace.test.js. How often a base with one wins: tests/basebandssat.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { LANDINGS, wallAt } from '../src/gen/baseplan.js';
import { MEDICAL } from '../src/sim/base.js';
import { settleBoth, shotsLeft } from '../src/sim/baseboth.js';
import { GREAT_GUN } from '../src/sim/cruiser.js';
import { ABOVE } from '../src/sim/cruiserabove.js';
import { errandGun } from '../src/sim/cruiserwave.js';
import { DOCK, GREAT_SHOT, HEARD, SAT_LEVELS, shieldBack } from '../src/sim/satellite.js';
import { RETREAT_AT } from '../src/sim/capitalraid.js';
import { rosterRows } from '../src/ui/hud.js';
import { messageFor } from '../src/ui/messages.js';
import { inOneGo } from '../src/core/steps.js';
import { createSkySatellite } from '../src/render/base/satellite.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { DT, controls } from './simkit.js';
import { BARE, BASES, baseSim, crossed } from './basefightkit.js';

const withSat = (level, base = BASES.full, broken = false) => ({ ...base, sat: { level, ...(broken && { broken: true }) } });
const HIGH = [new Vector3(0, 840, 0), new Vector3(0, 700, 0)];
/** `sim` flown for `s` seconds or till `until()`, the pilot held out of it all (`held`), `each()` after every step: what was told. */
function fly(sim, s, { until = () => false, each = () => {}, held = true } = {}) {
  const out = [];
  for (let i = 0; i < Math.round(s / DT) && !until(); i++) {
    if (held) sim.player.flight.position.copy(HIGH[sim.baseFight.inSpace ? 1 : 0]);
    sim.step(DT, controls(sim));
    out.push(...sim.drainEvents());
    each();
  }
  return out;
}
const its = (events, what) => events.filter((e) => e.type === 'yourSat' && e.what === what);
const upNow = ({ ships }) => ships.own.filter((o) => ['up', 'sent'].includes(o.at)).length, flying = ({ ships }) => ships.own.filter((o) => o.at === 'up').length;
const record = (sim) => sim.baseFight.handBack();
/** Both kinds of attack that have a ground, begun on it. */
const KINDS = ['ground', 'both'];
const hurt = (o, share = RETREAT_AT * 0.9) => { o.w.dmg.hull = o.w.dmg.hullMax * share; };

// ---------- the alert ----------

test('the alert: as you arrive on the ground 2, 4, 6 and 8 of your ships are up already by level, none without it, none with it broken, and it is told', () => {
  for (const kind of KINDS) for (const level of [0, 1, 2, 3, 4]) {
    const sim = baseSim({ kind, base: level ? withSat(level) : BASES.full, quiet: true }), events = fly(sim, DT), saw = its(events, 'saw');
    assert.equal(flying(sim.baseFight), level * 2, `${kind} ${level}`);
    assert.deepEqual(saw.map((e) => e.count), level ? [level * 2] : []);
    if (level) assert.equal(messageFor(saw[0], sim).news.text, `THE SATELLITE SAW THEM · ${level * 2} SHIPS OF OURS ARE UP`);
  }
  assert.equal(flying(baseSim({ base: withSat(1, BASES.full, true), quiet: true }).baseFight), 0);
  const few = baseSim({ base: withSat(4, BASES.tenth), quiet: true });
  fly(few, DT);
  assert.equal(flying(few.baseFight), 2, 'never more than there are');
});

test('…once an attack: those already up with you as you first come down count among them, and coming back puts nobody up anew', () => {
  const o = { kind: 'both', base: withSat(3), quiet: true, above: true };
  let sim = baseSim(o);
  fly(sim, 30);
  assert.equal(flying(sim.baseFight), 2);
  sim = crossed(sim, o);
  const events = fly(sim, DT);
  assert.equal(flying(sim.baseFight), 6);
  assert.equal(its(events, 'saw').length, 0, 'its alert was given above');
  sim = crossed(crossed(sim, o), o, (both) => { for (const s of both.ships) if (s.at === 'up') Object.assign(s, { at: 'mends', left: 9 }); });
  const again = fly(sim, DT);
  assert.equal(flying(sim.baseFight), 0);
  assert.equal(its(again, 'saw').length, 0);
});

test('while it is whole the Medical bay is quicker and the Beacon calls sooner on the ground too', () => {
  for (const [level, bay, calls] of [[0, 1, 0.49], [4, SAT_LEVELS[3].bay, 0.64]]) {
    const sim = baseSim({ base: level ? withSat(level) : BASES.full, quiet: true }), { ships, stands } = sim.baseFight;
    fly(sim, 25);
    const o = ships.own.find((k) => k.at === 'up');
    o.w.alive = false;
    fly(sim, DT);
    assert.equal(o.at, 'bay');
    assert.ok(Math.abs(o.left - MEDICAL[3] * bay) < 0.1, `${o.left}`);
    stands.tower.dmg.hull = stands.tower.dmg.hullMax * (calls + 0.02);
    assert.equal(fly(sim, DT).filter((e) => e.type === 'baseShips').length, 0);
    stands.tower.dmg.hull = stands.tower.dmg.hullMax * calls;
    assert.equal(fly(sim, DT).filter((e) => e.type === 'baseShips').length, 1);
  }
});

// ---------- the cruiser over Cairn ----------

test('over the ground the cruiser\'s first shots are for it, with no marker; it makes up for them, and the first marker comes in time to be met', () => {
  const sim = baseSim({ kind: 'both', base: withSat(2, BARE), sector: 8 }), { sat, above } = sim.baseFight, broke = () => !sat.whole;
  const events = fly(sim, 400, { until: broke });
  assert.deepEqual(its(events, 'struck').map((e) => e.left), [2, 1]);
  assert.equal(its(events, 'broken').length, 1);
  assert.equal(above.left, ABOVE.shots.assault);
  assert.equal(events.filter((e) => e.type === 'cruiserAbove' && ['lands', 'lost'].includes(e.what)).length, 0);
  assert.ok(above.marker === null && !sim.enemies.some((e) => e.role === 'marker'));
  assert.deepEqual(events.filter((e) => e.type === 'cruiserAbove' && e.what === 'marks').map((e) => [e.at, e.first]), [['sat', true], ['sat', false], ['sat', false]]);
  assert.ok(sim.baseFight.towerShare() > 0.7, 'none of them hurt the tower');
  let s = 0;
  const after = fly(sim, 60, { until: () => above.marker !== null, each: () => { s += DT; } });
  assert.ok(Math.abs(s - (ABOVE.every.assault - ABOVE.sooner.assault - ABOVE.marks)) < 0.1 && s > 5, `${s}`);
  const [mark] = after.filter((e) => e.type === 'cruiserAbove' && e.what === 'marks');
  assert.ok(mark.first && mark.at !== 'sat', 'and how a marker is met is told with the first of those');
  assert.deepEqual(sim.baseFight.settle().base.sat, { level: 2, broken: true });
});

test('…heard some seconds late, told in the comms and nowhere else', () => {
  const sim = baseSim({ kind: 'both', base: withSat(1, BARE), quiet: true }), { sat } = sim.baseFight;
  sat.strike('bombard');
  const first = fly(sim, HEARD - 0.1), late = fly(sim, 0.2);
  assert.deepEqual([its(first, 'heard').length, its(late, 'heard').map((e) => e.of)], [0, ['struck']]);
  for (const ev of [{ what: 'struck', left: 1 }, { what: 'broken' }, { what: 'heard', of: 'broken' }, { what: 'saw', count: 1 }, { what: 'fires', on: 'vehicle', count: 1 }, { what: 'fires', on: 'vehicle', count: 3 }]) {
    const said = messageFor({ type: 'yourSat', ...ev }, sim);
    if (ev.what === 'heard') assert.equal(said, null);
    else assert.deepEqual(Object.keys(said), ['news']);
  }
  assert.equal(messageFor({ type: 'yourSat', what: 'fires', on: 'vehicle', count: 3 }, sim).news.text, 'YOUR MARK · GREAT GUN HIT 3 VEHICLES');
  assert.equal(messageFor({ type: 'cruiserAbove', what: 'marks', at: 'sat', thing: 'sat', design: 'vigil', first: true }, sim).news.text, 'THE VIGIL AIMS AT THE SATELLITE · CLIMB TO STOP IT');
  assert.equal(messageFor({ type: 'cruiserAbove', what: 'marks', at: 'sat', thing: 'sat', design: 'vigil', first: false }, sim), null);
});

test('its line stands under your squadron\'s wherever it can be hurt: above and below, not in an attack on the ground alone, and not once it is broken', () => {
  const line = (sim) => rosterRows(sim).filter((r) => r.callsign === 'SATELLITE').length;
  assert.equal(line(baseSim({ kind: 'ground', base: withSat(4), quiet: true })), 0);
  const o = { kind: 'both', base: withSat(1, BARE), quiet: true }, sim = baseSim(o);
  assert.equal(line(sim), 1);
  assert.equal(line(crossed(sim, o)), 1);
  for (let i = 0; i < 2; i++) sim.baseFight.sat.strike('bombard');
  assert.equal(line(sim), 0);
  fly(sim, DT);
  assert.equal(line(crossed(sim, o)), 0);
});

test('an attack on the ground alone cannot hurt it: nothing there breaks it, fought or left', () => {
  const sim = baseSim({ kind: 'ground', base: withSat(1), sector: 12 });
  fly(sim, 120);
  assert.ok(sim.baseFight.sat.whole && sim.baseFight.above === null);
  assert.deepEqual(sim.baseFight.settle().base.sat, { level: 1 });
});

// ---------- the great gun ----------

/** A fight on the ground with a squad down, `t` s into it; where its first vehicle stands. */
function squadAt(t, { base = withSat(4, BARE), ...o } = {}) {
  const sim = baseSim({ kind: 'ground', base, quiet: true, ...o });
  fly(sim, t);
  const on = LANDINGS.find(({ id }) => id === 'east'), squad = sim.baseFight.driven.setDown('east', on);
  for (const { ship } of squad) ship.dmg.hull = ship.dmg.hullMax = 1e6;
  return { sim, squad, fight: sim.baseFight };
}

test('the great gun comes down where you hit: on that vehicle and those near it, half their hull, never under a quarter, and they stand still', () => {
  const { sim, squad, fight } = squadAt(GREAT_SHOT.at[0] - 4), [a, b] = squad;
  assert.equal(its(fly(sim, 6), 'ready').length, 1);
  assert.equal(its(fly(sim, 5), 'fires').length, 0, 'it waits for you');
  b.ship.dmg.hull = 0.3 * 1e6;
  const near = squad.filter(({ ship }) => ship.flight.position.distanceTo(a.ship.flight.position) < GREAT_SHOT.wide);
  assert.ok(near.includes(b));
  const others = squad.filter((v) => !near.includes(v)).map((v) => v.ship.dmg.hull);
  fight.mark(a.ship);
  const [shot] = its(fly(sim, DT), 'fires');
  assert.deepEqual([shot.on, shot.count, shot.left], ['vehicle', near.length, 2]);
  assert.ok(Math.abs(a.ship.dmg.hull - 0.5e6) < 1e4 && Math.abs(b.ship.dmg.hull - 0.25e6) < 1e4, `${a.ship.dmg.hull} ${b.ship.dmg.hull}`);
  assert.deepEqual(squad.filter((v) => !near.includes(v)).map((v) => v.ship.dmg.hull), others);
  const at = a.ship.flight.position.clone();
  fly(sim, GREAT_SHOT.stops - 0.5);
  assert.ok(a.ship.flight.position.distanceTo(at) < 1.5, 'still');
  fly(sim, 5);
  assert.ok(a.ship.flight.position.distanceTo(at) > 2, 'and on again');
});

test('…not near a ship of yours or the wall, nor for a raider or a dropship; the shot is kept', () => {
  const { sim, squad: [a], fight } = squadAt(GREAT_SHOT.at[0] + 1), p = a.ship.flight.position, tries = (events) => its(events, 'fires').length;
  const by = () => { sim.player.flight.position.copy(p).y += GREAT_SHOT.spares - 5; fight.mark(a.ship); };
  by();
  assert.equal(tries(fly(sim, 2, { held: false, each: by })), 0);
  const wall = new Vector3(1, 0, 0.2).normalize(), r = wallAt(Math.atan2(wall.z, wall.x));
  a.ship.flight.position.copy(wall).multiplyScalar(r + GREAT_SHOT.wall - 10).setY(p.y);
  fight.sat.hit(a.ship);
  fight.sat.step(DT);
  assert.equal(tries(sim.drainEvents()), 0);
  fight.sat.hit({ alive: true, ofLanding: true, role: 'dropship', flight: { position: new Vector3(900, 0, 0) } });
  a.ship.flight.position.copy(wall).multiplyScalar(r + GREAT_SHOT.wall + 200).setY(p.y);
  fight.sat.hit(a.ship);
  fight.sat.step(DT);
  assert.equal(tries(sim.drainEvents()), 1);
});

test('left alone it waits, then picks for itself: the heaviest vehicle that a gun or ship of the base has just hit, and says whose mark it was', () => {
  const { sim, squad, fight } = squadAt(GREAT_SHOT.at[0] - 4), [a, b, c] = squad, id = [...fight.ships.own].find((o) => o.w)?.w.id ?? -9;
  const far = new Vector3(400, 0, 0);
  [a, b, c].forEach(({ ship }, i) => { ship.dmg.hull = ship.dmg.hullMax = 1e6 * (1 + (i === 1)); ship.flight.position.add(far.clone().setZ(i * 200)); });
  const stood = [a, b, c].map(({ ship }) => ship.flight.position.clone());
  const all = () => { for (const { ship } of [a, b, c]) fight.takes(ship, id); };
  assert.equal(its(fly(sim, 4 + GREAT_SHOT.waits - 1, { each: all }), 'fires').length, 0, 'it waits for you first');
  [a, b, c].forEach(({ ship }, i) => ship.flight.position.copy(stood[i])); // (apart again)
  const [shot] = its(fly(sim, 2, { each: all }), 'fires');
  assert.deepEqual([shot.own, shot.on], [true, 'vehicle']);
  assert.ok(b.ship.dmg.hull < 1.01e6 && a.ship.dmg.hull > 0.99e6 && c.ship.dmg.hull > 0.99e6, `${[a, b, c].map(({ ship }) => ship.dmg.hull)}`); // (the base's own guns are at them meanwhile)
  assert.match(messageFor(shot, sim).news.text, /^CAIRN'S MARK · GREAT GUN HIT /);
  // hit by you, it is yours at once, whatever the base hits
  fly(sim, GREAT_SHOT.at[1] - GREAT_SHOT.at[0] - GREAT_SHOT.waits, { each: all });
  fight.mark(a.ship);
  const [yours] = its(fly(sim, 1, { each: all }), 'fires');
  assert.equal(yours.own, false);
  assert.ok(a.ship.dmg.hull < 0.51e6);
  assert.match(messageFor(yours, sim).news.text, /^YOUR MARK · GREAT GUN HIT /);
});

test('…not while you hit anything it goes for, nor at what has a quarter of its hull left, nor near a ship of yours, nor with nothing hit', () => {
  const { sim, squad, fight } = squadAt(GREAT_SHOT.at[0]), [a] = squad, p = a.ship.flight.position, fired = (events) => its(events, 'fires').length, { helped } = fight.sat;
  fight.sat.helped = () => {}; // (the base's own hits are let go by: it is hit here)
  assert.equal(fired(fly(sim, GREAT_SHOT.waits + 5)), 0, 'nothing is hit');
  a.ship.dmg.hull = GREAT_SHOT.least * a.ship.dmg.hullMax;
  assert.equal(fired(fly(sim, 1, { each: () => helped(a.ship) })), 0, 'nothing left to take');
  a.ship.dmg.hull = a.ship.dmg.hullMax;
  const by = () => { sim.player.flight.position.copy(p).y += GREAT_SHOT.spares - 5; helped(a.ship); };
  by();
  assert.equal(fired(fly(sim, 1, { held: false, each: by })), 0, 'you are by it');
  const mate = { alive: true, flight: { position: p } };
  sim.wing.push(mate);
  sim.player.flight.position.copy(HIGH[0]);
  helped(a.ship);
  fight.sat.step(DT);
  assert.equal(fired(sim.drainEvents()), 0, 'a ship of the base is by it');
  sim.wing.pop();
  fight.sat.hit(a.ship);
  a.ship.flight.position.y += 1;
  fight.sat.great.mark = null; // (yours is gone, and you hit it this moment)
  assert.equal(fired(fly(sim, GREAT_SHOT.waits - 1, { each: () => helped(a.ship) })), 0, 'you are at it');
  assert.equal(fired(fly(sim, 1.5, { each: () => helped(a.ship) })), 1);
});

test('…nor at what only an outpost\'s guns hit, whose shots do nothing there', () => {
  const { squad: [a], fight } = squadAt(GREAT_SHOT.at[0], { base: { ...withSat(4), posts: { east: { level: 3 } } } }), picks = [], { helped } = fight.sat;
  fight.sat.helped = (ship) => { picks.push(ship); helped(ship); };
  const [{ ship: gun }] = fight.postGuns.all, [{ ship: own }] = fight.guns.guns;
  assert.equal(fight.takes(a.ship, gun.id), 0);
  assert.deepEqual(picks, []);
  assert.ok(fight.takes(a.ship, own.id) > 0);
  assert.deepEqual(picks, [a.ship]);
});

test('it never kills what it picks, nor hits it near the wall, in whole attacks with nobody firing', () => {
  let shots = 0;
  for (const seed of [501, 502]) {
    const sim = baseSim({ kind: 'ground', base: withSat(4), sector: 8, seed }), { sat } = sim.baseFight, fires = sat.step;
    sat.step = (...a) => { // (nothing else takes any hull inside its own step)
      const were = sim.baseFight.vehicles.filter(({ ship }) => ship.alive).map(({ ship }) => [ship, ship.dmg.hull]);
      fires(...a);
      for (const [ship, hull] of were) assert.ok(ship.alive && ship.dmg.hull >= Math.min(hull, GREAT_SHOT.least * ship.dmg.hullMax) - 1e-9);
    };
    for (const e of its(fly(sim, 240, { until: () => sim.baseFight.over !== null }), 'fires')) {
      shots++;
      assert.ok(e.own && e.count > 0);
      assert.ok(Math.abs(Math.hypot(e.pos.x, e.pos.z) - wallAt(Math.atan2(e.pos.z, e.pos.x))) >= GREAT_SHOT.wall);
    }
  }
  assert.ok(shots >= 3, `${shots}`);
});

// ---------- to and fro ----------

test('crossing with nothing done between changes nothing of it', () => {
  const o = { kind: 'both', base: withSat(4), quiet: true };
  let sim = baseSim(o);
  fly(sim, 5);
  sim.baseFight.sat.strike('vigil');
  sim.baseFight.sat.dmg.hull = 1;
  sim.baseFight.sat.dmg.shield = 0.1;
  const was = record(sim).sat;
  for (let i = 0; i < 6; i++) sim = crossed(sim, o);
  assert.deepEqual(record(sim).sat, was);
  assert.deepEqual(JSON.parse(JSON.stringify(was)), was, 'plain');
});

test('broken above and below, their cruiser makes up for what struck it: more shots, sooner each, over in seven minutes, wherever you are and whether you cross', () => {
  for (const [size, above, crosses] of [['assault', false, true], ['assault', true, false], ['siege', false, false], ['siege', true, true]]) {
    const o = { kind: 'both', base: withSat(4), sector: 8, size, above }, pace = ABOVE.every[size] - ABOVE.sooner[size], told = [];
    let sim = baseSim(o), t = 0;
    const pass = (s, more = {}) => { told.push(...fly(sim, s, { ...more, each: () => { t += DT; } })); };
    pass(300, { until: () => !sim.baseFight.sat.whole });
    const { cruiser, sat } = record(sim), left = shotsLeft(record(sim)), at = `${size} ${above ? 'above' : 'below'}`;
    assert.deepEqual([sat.broken, sat.struck, cruiser.gone], [true, 4, 4], at);
    assert.equal(left, { assault: ABOVE.shots.assault, siege: ABOVE.shots.siege - 1 }[size]);
    assert.ok(Math.abs(cruiser.due - pace) < 0.6, `${at} ${cruiser.due}`);
    assert.equal(messageFor(its(told, 'broken')[0], sim).news.text, 'SATELLITE BROKEN · THEY FIRE FASTER ON CAIRN');
    if (crosses) sim = crossed(sim, o);
    assert.equal(shotsLeft(record(sim)), left);
    pass(2 * pace + 1);
    assert.equal(left - shotsLeft(record(sim)), 2, `${at}: two more by then`);
    assert.ok(t + record(sim).cruiser.due + (left - 3) * pace < 420, at);
  }
});

test('…not for those you spoiled, nor with its gun shot off while the last shot was on its way', () => {
  for (const [struck, armed, more] of [[2, true, 2], [2, false, 0]]) {
    const o = { kind: 'both', base: withSat(1, BARE), sector: 8 };
    let sim = baseSim(o);
    fly(sim, ABOVE.at + 1);
    sim.baseFight.sat.strike('bombard');
    sim = crossed(crossed(sim, o), o, (both) => Object.assign(both.cruiser, { gone: armed ? 5 : 7, due: 0.5, armed })); // (one struck, four spoiled)
    const told = fly(sim, 1);
    assert.equal(sim.baseFight.sat.whole, false);
    assert.equal(record(sim).sat.struck, struck);
    assert.equal(shotsLeft(record(sim)), armed ? ABOVE.shots.assault - 6 + more : 0);
    assert.equal(its(told, 'broken')[0].faster, armed);
  }
});

test('…nor with its gun shot off up there while that shot is on its way', () => {
  for (const armed of [true, false]) {
    const sim = baseSim({ kind: 'both', base: withSat(1, BARE), sector: 8, above: true }), { sat } = sim.baseFight, away = () => sim.baseFight.cruiser?.volley?.shells[0].state === 'away';
    sat.strike('bombard');
    fly(sim, 200, { until: away });
    assert.ok(away() && sat.whole);
    errandGun(sim.baseFight.cruiser).alive = armed;
    const [broke] = its(fly(sim, 20, { until: () => !sat.whole }), 'broken');
    assert.equal(broke.faster, armed);
    assert.equal(record(sim).cruiser.more, armed ? 2 : 0);
  }
});

test('to and fro makes no shield, hull or shot anew: it stands as many of the cruiser\'s shots, wherever each of them lands', () => {
  for (const [level, stands] of [[1, 2], [2, 3], [3, 3], [4, 4]]) {
    const o = { kind: 'both', base: withSat(level, BARE), quiet: true };
    let sim = baseSim(o), shots = 0;
    while (sim.baseFight.sat?.whole) {
      sim.baseFight.sat.strike('bombard');
      shots++;
      if (sim.baseFight.sat.whole) sim = crossed(sim, o);
    }
    assert.equal(shots, stands, `${level}`);
  }
});

test('its shield comes back once the cruiser has missed a shot, wherever you were in them, and not sooner', () => {
  const o = { kind: 'both', base: withSat(3, BARE), quiet: true };
  let sim = baseSim(o), told = 0;
  sim.baseFight.sat.strike('bombard');
  for (let i = 0; i < 3; i++) {
    told += its(fly(sim, 11), 'shield').length;
    sim = crossed(sim, o);
  }
  assert.equal(told, 0);
  assert.equal(sim.baseFight.sat.dmg.shield, 0);
  assert.equal(its(fly(sim, shieldBack(ABOVE.every.assault) - 33 + 0.2), 'shield').length, 1);
});

test('the great gun has three shots a fight and no more, 10 s apart at the least, however often you cross, and says once that it is ready', () => {
  const o = { kind: 'both', base: withSat(4, BARE), quiet: true };
  let sim = baseSim(o), ready = 0, t = 0;
  const times = [], mine = () => {
    const f = sim.baseFight;
    if (f.inSpace) return;
    if (f.vehicles.length === 0) for (const { ship } of f.driven.setDown('east', LANDINGS.find(({ id }) => id === 'east'))) ship.dmg.hull = ship.dmg.hullMax = 1e6;
    f.mark(f.vehicles[0].ship);
  };
  while (t < 290) {
    mine();
    const events = fly(sim, 2, { each: mine });
    t += 2;
    times.push(...its(events, 'fires').map(() => t));
    ready += its(events, 'ready').length;
    if (t % 14 === 0) sim = crossed(sim, o);
  }
  assert.equal(times.length, 3, times.join());
  assert.equal(ready, 3);
  assert.ok(times.every((at, i) => at >= GREAT_SHOT.at[i]), times.join());
  assert.equal(record(sim).sat.fired, 3);
});

test('crossing brings its own pick no sooner: it waits as long since you last hit something, wherever that was', () => {
  const o = { kind: 'both', base: withSat(4, BARE), quiet: true };
  let sim = baseSim(o);
  fly(sim, GREAT_SHOT.at[0] + GREAT_SHOT.waits - 1);
  const squad = (f) => f.driven.setDown('east', LANDINGS.find(({ id }) => id === 'east')).map((v) => { v.ship.dmg.hull = v.ship.dmg.hullMax = 1e6; return v.ship; });
  const [ship] = squad(sim.baseFight);
  sim.player.flight.position.copy(ship.flight.position).y += 20; // (too near you to be fired at)
  sim.baseFight.mark(ship);
  sim = crossed(crossed(sim, o), o);
  const [on] = sim.baseFight.vehicles.length ? sim.baseFight.vehicles.map((v) => v.ship) : squad(sim.baseFight), hits = () => sim.baseFight.takes(on, -9);
  on.dmg.hull = on.dmg.hullMax = 1e6;
  assert.equal(its(fly(sim, GREAT_SHOT.waits - 2, { each: hits }), 'fires').length, 0);
  assert.equal(its(fly(sim, 3, { each: hits }), 'fires').length, 1);
});

test('your dock is once a fight, and its missiles wait as long as if you had stayed', () => {
  const o = { kind: 'both', base: withSat(3, BARE), quiet: true, above: true };
  let sim = baseSim(o);
  const { sat } = sim.baseFight, b = sat.berths[0], still = () => { sim.player.flight.position.copy(b.off).lerp(b.pos, 0.6); sim.player.flight.velocity.set(0, 0, 0); sim.player.dmg.hull = Math.min(sim.player.dmg.hull, sim.player.dmg.hullMax * 0.4); };
  still();
  assert.equal(its(fly(sim, DOCK.held + 0.5, { held: false, each: still }), 'docked').length, 1);
  const { salvo } = record(sim).sat;
  sim = crossed(sim, o);
  fly(sim, 2);
  assert.ok(Math.abs(record(sim).sat.salvo - Math.max(0, salvo - 2)) < 0.05);
  sim = crossed(sim, o);
  assert.equal(sim.baseFight.sat.open, false);
});

test('a ship in a berth stays there while you are below: it is none of the two that go with you, comes down whole when its time is up, and no other takes its place meanwhile', () => {
  const o = { kind: 'both', base: withSat(4), quiet: true };
  let sim = baseSim({ ...o, above: true });
  fly(sim, 6);
  const sick = sim.baseFight.ships.own.find((k) => k.at === 'up');
  hurt(sick);
  fly(sim, 30, { until: () => sick.at === 'lies' });
  assert.equal(sick.at, 'lies');
  fly(sim, 2);
  const left = sick.left, kept = record(sim).ships.find((s) => s.i === sick.i);
  assert.deepEqual([kept.at, kept.withYou, kept.left], ['berth', null, left]);
  sim = crossed(sim, o);
  const there = () => sim.baseFight.ships.own.find((k) => k.i === sick.i);
  fly(sim, left / 2);
  assert.equal(there().at, 'berth');
  assert.equal(upNow(sim.baseFight), 7, 'it keeps its place among the eight');
  // Up again: it lies there still, as long as it would have.
  sim = crossed(sim, o);
  fly(sim, DT);
  assert.equal(there().at, 'lies');
  assert.ok(Math.abs(there().left - left / 2) < 0.05, `${there().left} of ${left}`);
  assert.equal(sim.baseFight.sat.berths.filter((b) => b.ship === there().w && b.held).length, 1);
  assert.ok(there().w.dmg.hull < there().w.dmg.hullMax);
  sim = crossed(sim, o);
  fly(sim, left / 2 + 0.1);
  assert.equal(there().at, 'up');
  assert.equal(there().w.dmg.hull, there().w.dmg.hullMax);
});

test('…and as it is seared over the ground, so do they: its berths are out', () => {
  const o = { kind: 'both', base: withSat(4), quiet: true };
  let sim = baseSim({ ...o, above: true });
  fly(sim, 15);
  const sick = sim.baseFight.ships.own.find((k) => k.at === 'up');
  hurt(sick, 0.2);
  fly(sim, 30, { until: () => sick.at === 'lies' });
  sim = crossed(sim, o);
  assert.ok(sim.baseFight.ships.own.some((k) => k.at === 'berth'));
  sim.baseFight.sat.strike('crescent', false, true);
  fly(sim, 0.2);
  assert.ok(sim.baseFight.sat.whole && sim.baseFight.ships.own.every((k) => k.at !== 'berth'));
});

test('…and as it breaks over the ground, they come down as hurt as they are; one on its way to a berth as you cross gets nothing of it', () => {
  const o = { kind: 'both', base: withSat(1), quiet: true };
  let sim = baseSim({ ...o, above: true });
  fly(sim, 15);
  const [sick, other] = sim.baseFight.ships.own.filter((k) => k.at === 'up');
  hurt(sick, 0.2);
  fly(sim, 30, { until: () => sick.at === 'lies' });
  sim = crossed(sim, o, (both) => { both.ships.find((s) => s.i === other.i).hull = 0.9; });
  for (let i = 0; i < 2; i++) sim.baseFight.sat.strike('bombard');
  fly(sim, DT);
  const down = sim.baseFight.ships.own.find((k) => k.i === sick.i);
  assert.ok(['up', 'home'].includes(down.at) && down.w.dmg.hull < 0.3 * down.w.dmg.hullMax, `${down.at}`);
  sim = baseSim({ ...o, above: true });
  fly(sim, 15);
  const far = sim.baseFight.ships.own.find((k) => k.at === 'up');
  hurt(far);
  fly(sim, 2 * DT);
  assert.equal(far.at, 'berths');
  const kept = record(sim).ships.find((s) => s.i === far.i);
  assert.deepEqual([kept.at, kept.withYou, kept.hull < 0.4], ['up', null, true]);
});

test('broken in one place it is broken in the other, out for the fight, and its wreck is drawn at the level it fought at', () => {
  const o = { kind: 'both', base: withSat(2, BARE), quiet: true };
  let sim = baseSim(o);
  for (let i = 0; i < 3; i++) sim.baseFight.sat.strike('bombard');
  fly(sim, DT);
  sim = crossed(sim, o);
  assert.equal(sim.baseFight.sat, null);
  assert.deepEqual([sim.baseFight.satShown.level, sim.baseFight.satShown.broken], [2, true]);
  sim = crossed(sim, o);
  assert.equal(sim.baseFight.sat, null);
  assert.deepEqual(record(sim).broken, ['sat']);
  // One whose top level was broken before fights, and is drawn, as the level under it.
  const old = baseSim({ ...o, base: withSat(3, BARE, true) });
  assert.deepEqual([old.baseFight.sat.level, old.baseFight.satShown.level, old.baseFight.satShown.broken], [2, 2, false]);
  assert.equal(baseSim({ ...o, base: withSat(1, BARE, true) }).baseFight.sat, null);
});

test('above, in an attack fought below as well, their cruiser aims at it first, and goes on at it after a crossing, till it breaks', () => {
  const o = { kind: 'both', base: withSat(1, BARE), sector: 8 };
  let sim = baseSim(o);
  fly(sim, ABOVE.first + 1);
  assert.equal(record(sim).sat.struck, 1);
  sim = crossed(sim, o);
  assert.equal(sim.baseFight.sat.left, 1);
  const events = fly(sim, 90, { until: () => !sim.baseFight.sat.whole });
  assert.equal(its(events, 'broken').length, 1);
  assert.equal(events.filter((e) => ['baseStruck', 'baseSpared'].includes(e.type)).length, 0);
  assert.equal(record(sim).cruiser.gone, 2);
  assert.ok(record(sim).broken.includes('sat'));
});

test('left with it undecided its top level may break in the place of another thing, while the cruiser has a shot left', () => {
  const o = { kind: 'both', base: withSat(1), size: 'siege', sector: 12, quiet: false };
  let broke = 0, none = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const both = record(baseSim({ ...o, seed })), a = settleBoth(both, null), b = settleBoth({ ...both, sat: null }, null);
    assert.equal(a.broken, b.broken, 'no more is broken');
    if (a.base.sat.broken) broke++;
    const spent = { ...both, cruiser: { ...both.cruiser, gone: ABOVE.shots.siege } };
    assert.equal(shotsLeft(spent), 0);
    if (settleBoth(spent, null).base.sat.broken) none++;
  }
  assert.ok(broke >= 8 && broke <= 30, `${broke} of 60`);
  assert.equal(none, 0);
});

// ---------- seen from the ground ----------

test('from the ground: a flash as it is hit, the light in its great gun and the line from it to what it hits, whoever looks from where; broken it is dark at once, and five pieces fall below the horizon', () => {
  const sky = createSkySatellite(), blasts = [], effects = { explosion: (at) => blasts.push(at.clone()) }, fight = { whole: true, great: { light: 0 } };
  const seen = () => sky.group.children.filter((m) => m.visible), eye = new Vector3(10, 300, 400), at = (n, t = 1 / 60) => { for (let i = 0; i < n; i++) { now += t; sky.sync(now); sky.update(eye); } };
  let now = 0;
  inOneGo(sky.showing({ level: 4 }, true));
  sky.fight(fight);
  at(2);
  const quiet = seen().length;
  assert.equal(quiet, 2, 'its hull and its glow');
  sky.handle({ type: 'yourSat', what: 'struck', shield: true, pos: new Vector3() }, effects);
  at(2);
  sky.fight(fight); // (as the base asks every frame)
  assert.equal(seen().length, quiet + 1);
  at(70);
  fight.great.light = 0.5;
  at(1);
  assert.equal(seen().length, quiet + 1);
  const pos = new Vector3(-300, 190, 80);
  sky.handle({ type: 'yourSat', what: 'fires', on: 'vehicle', pos }, effects);
  at(1);
  assert.ok(blasts[0].equals(pos));
  const beam = seen().find((m) => m.geometry.type === 'CylinderGeometry');
  for (const x of [0, 500]) {
    eye.x = x;
    sky.update(eye);
    sky.group.updateMatrixWorld(true);
    assert.ok(new Vector3(0, 0, 1).applyMatrix4(beam.matrixWorld).distanceTo(pos) < 0.5, 'it ends where it hit');
  }
  at(80);
  fight.whole = false;
  sky.handle({ type: 'yourSat', what: 'broken', pos: new Vector3() }, effects);
  at(150);
  const falls = seen().filter((m) => m.isInstancedMesh);
  assert.deepEqual(falls.map((m) => m.count), [5, 5]);
  assert.equal(seen().length, 3, 'its wreck, and the pieces with their tails: no glow');
  at(240);
  assert.equal(seen().length, 1);
  sky.fight(null);
  inOneGo(sky.showing({ level: 4, broken: true }, true));
  assert.equal(seen().length, 1, 'come back to, its wreck hangs there');
  inOneGo(sky.showing({ level: 3 }));
  assert.equal(seen().length, 2);
});

test('the radar has no mark for it on the ground, where it is no place you could fly to, nor for a shot at it', () => {
  const blips = (sim) => radarBlips(sim, sim.player.flight, [], createBlips());
  const one = baseSim({ kind: 'both', base: withSat(4, BARE), quiet: true }), none = baseSim({ kind: 'both', base: BARE, quiet: true });
  fly(one, DT); fly(none, DT);
  assert.equal(blips(one), blips(none));
});

test('left alone their cruiser breaks it at every level, in an assault and in a siege, with shots left for Cairn: its shield is not back before the next shot, only after one that is spoiled', () => {
  for (const size of ['assault', 'siege']) {
    const every = ABOVE.every[size];
    assert.ok(shieldBack(every) > every + 5 && shieldBack(every) < 2 * every, size);
    for (const [level, takes] of [[1, 2], [2, 3], [3, 3], [4, 4]]) {
      const sim = baseSim({ kind: 'both', base: withSat(level), size }), shots = [];
      while (sim.baseFight.sat.whole && sim.time < ABOVE.first + every * takes) shots.push(...fly(sim, 1).filter((e) => e.type === 'yourSat' && ['struck', 'broken', 'shield'].includes(e.what)).map((e) => e.what));
      assert.deepEqual(shots, [...Array(takes - 1).fill('struck'), 'broken'], `level ${level}, ${size}`);
      assert.equal(sim.baseFight.above.left, ABOVE.shots[size] - takes + Math.min(takes, ABOVE.again[size]));
    }
  }
  assert.ok(shieldBack() > GREAT_GUN.every + 2 * GREAT_GUN.ram && shieldBack() < 2 * GREAT_GUN.every - GREAT_GUN.charge, 'in space: its two rams gone it still breaks, and a shot spoiled as its charge begins gives the shield back');
});

test('a shot at it that you spoil up there is no marker told of: the first marker on Cairn after it still says what to do', () => {
  const o = { kind: 'both', base: withSat(1, BARE), above: true };
  let sim = baseSim(o);
  for (let t = 0; sim.baseFight.handBack().cruiser.gone < 1; t++) {
    assert.ok(t < 2000);
    const c = sim.baseFight.cruiser, gun = c?.alive && c.parts.find((p) => p.role === 'breech' || p.role === 'keellens');
    if (gun && c.volley?.shells[0].state === 'laid') gun.dmg.hull = Math.min(gun.dmg.hull, gun.dmg.hullMax * 0.6);
    fly(sim, 0.1);
  }
  assert.equal(sim.baseFight.cruiser.spoilt, 1);
  assert.equal(sim.baseFight.handBack().cruiser.told, 0);
  sim = crossed(sim, o);
  const marks = fly(sim, 200).filter((e) => e.type === 'cruiserAbove' && e.what === 'marks' && e.at !== 'sat');
  assert.ok(marks.length > 0);
  assert.deepEqual(marks.slice(0, 2).map((e) => e.first), [true, false].slice(0, marks.length));
});
