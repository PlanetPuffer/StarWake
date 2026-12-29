// Their cruiser over your base, seen from the ground: what it marks and when, its marker, what a shot of its does, and what stops one (the home-planet design's §14.1, §14.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Matrix4, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { ABOVE, ABOVE_WORTH } from '../src/sim/cruiserabove.js';
import { MARKER_FIRE } from '../src/sim/baseguns.js';
import { SIZES, breaks, drops, forceAt, guardOf, shieldsAmong } from '../src/sim/baseattack.js';
import { thingAt } from '../src/sim/base.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { createCruiserAboveView } from '../src/render/cruiserabove.js';
import { messageFor } from '../src/ui/messages.js';
import { phaseLabel } from '../src/ui/hud.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, baseWith } from './basefightkit.js';
import { pilotIn } from './basepilots.js';

/** A fight with the cruiser over it, nobody else sent, the pilot held high over it unless `at` says otherwise. */
const over = (o = {}) => baseSim({ kind: 'both', ...o });
/** `sim` flown for `seconds`, all of theirs but the marker taken as it comes, your own guns and ships silent unless `guns`; what was told, `cruiserAbove`'s by `what`. */
function fly(sim, seconds, { until = () => false, each = () => {}, guns = false, at = [0, 840, 0], hand = null } = {}) {
  const events = [], fight = sim.baseFight, f = sim.player.flight;
  for (let i = 0; i < seconds / DT && !until(); i++) {
    if (at) f.position.set(...at);
    for (const e of sim.enemies) if (e.alive && !e.friendly && e.role !== 'marker') { e.alive = false; }
    if (!guns) for (const { ship } of fight.guns.guns) ship.stun = 1;
    if (!guns) for (const w of fight.ships.ships) w.alive = false;
    each();
    sim.step(DT, hand?.(sim) ?? controls(sim));
    events.push(...sim.drainEvents().map((e) => ({ ...e, t: sim.time })));
  }
  return events;
}
const of = (events, what) => events.filter((e) => e.type === 'cruiserAbove' && (!what || e.what === what));
const noDomes = (sim) => { for (const d of sim.domes) Object.assign(d, { up: false, down: 5 }); };
/** What of the base broke but its ships, which `fly` keeps down. */
const things = ({ broken }) => broken.filter((at) => !at.startsWith('ship'));
/** The marker shot down by you. */
const shoot = (sim) => { const m = sim.baseFight.above.marker; sim.projectiles.spawn({ pos: m.flight.position.clone().add(new Vector3(0, 0, 40)), vel: new Vector3(0, 0, -900), damage: 1e6, life: 1, radius: 2, owner: 'player' }); };

test('it is there by its own clock alone: at 60 s, its first shot at 92, eight in an assault, one every 36 s, and five in a siege, one every 54, and an attack without it has none of it', () => {
  assert.equal(baseSim({}).baseFight.above, null);
  for (const [size, shots, every] of [['assault', 8, 36], ['siege', 5, 54]]) {
    const sim = over({ size, base: BASE_STATES.full }), { stands: { tower }, above } = sim.baseFight, events = fly(sim, 420, { until: () => above.settled, each: () => { tower.dmg.hull = tower.dmg.hullMax; } });
    assert.ok(Math.abs(of(events, 'comes')[0].t - 60) < 0.1);
    const lands = of(events, 'lands');
    assert.deepEqual(lands.map((e) => Math.round(e.t)), Array.from({ length: shots }, (_, i) => 92 + every * i));
    assert.equal(of(events, 'leaves').length, 1);
    assert.equal(sim.baseFight.above.left, 0);
  }
});

test('every mark stands as its marker comes down, and is a gun, a generator or a building in turn, never a ship, never the tower; none twice', () => {
  const seen = new Set();
  for (const [by, seed] of [['hegemony', 1], ['compact', 2], ['hegemony', 3]]) {
    const sim = over({ by, seed, side: by === 'compact' ? 'hegemony' : 'compact', base: BASE_STATES.full }), { stands: { tower }, above } = sim.baseFight, kinds = [];
    fly(sim, 400, { until: () => above.settled, each: () => {
      tower.dmg.hull = tower.dmg.hullMax;
      noDomes(sim); // (what stands under one is broken too)
      const { mark } = above;
      if (!mark || kinds.at(-1) === mark) return;
      assert.ok(mark.ship.alive, mark.at);
      assert.ok(!kinds.some((k) => k.at === mark.at), `${mark.at} twice`);
      kinds.push(mark);
    } });
    assert.equal(kinds.length, ABOVE.shots.assault);
    const kindOf = ({ thing, ship }) => (ship.stand ? ship.stand.kind : thing === 'generator' ? 'generator' : 'gun');
    assert.deepEqual(kinds.slice(0, 4).map(kindOf), ['gun', 'generator', 'building', 'gun']);
    for (const k of kinds) { seen.add(kindOf(k)); assert.equal(thingAt(sim.baseFight.base, k.at).id, k.thing); }
  }
  assert.deepEqual([...seen].sort(), ['building', 'generator', 'gun']);
});

test('what falls between the naming and the marker is not marked: another is; and with nothing left it is the town', () => {
  const sim = over({ base: baseWith({ o1: 'flak', o2: 'fieldgun', o3: 'flak' }) }), { above, guns } = sim.baseFight;
  fly(sim, 77);
  for (const { ship } of guns.guns.slice(1)) ship.alive = false;
  fly(sim, 3);
  assert.ok(above.mark.ship.alive);
  const left = guns.guns.filter((g) => g.ship.alive);
  assert.equal(above.mark.at, left[0].at);
  fly(sim, 16);
  assert.equal(above.left, ABOVE.shots.assault - 1);
  fly(sim, 20);
  assert.equal(above.mark.at, null);
  assert.ok(above.marker.alive);
});

test('ten seconds of light at the least before a shot, and its marker hangs from eleven before to the end: clear of the ground, of the roof under it and of a dome', () => {
  for (const by of ['hegemony', 'compact']) {
    const sim = over({ by, side: by === 'compact' ? 'hegemony' : 'compact', base: BASE_STATES.full }), { above, stands: { tower } } = sim.baseFight;
    let light = 0, hangs = 0;
    fly(sim, 200, { each: () => {
      tower.dmg.hull = tower.dmg.hullMax;
      if (above.gathered > 0) light += DT;
      if (above.marker && above.due < 11) {
        hangs += DT;
        const p = above.marker.flight.position;
        assert.ok(p.y >= above.mark.pos.y + ABOVE.hangs - 2, `${p.y}`);
        for (const d of sim.domes) assert.ok(p.distanceTo(d.center) > d.radius + 20);
      }
          } });
    assert.ok(light / 4 >= 10 && hangs / 4 >= 10, `${light} ${hangs}`);
  }
});

test('its marker shot down, that shot is lost: nothing breaks, the tower keeps its hull, and the next comes in its time', () => {
  for (const at of [13, 5, 0.8]) { // …as it comes down, as it hangs, and with the shell on its way
    const sim = over({ base: BASE_STATES.full }), { above, stands: { tower } } = sim.baseFight;
    fly(sim, 92 - at);
    const mark = above.mark;
    shoot(sim);
    const events = fly(sim, at + 2);
    assert.equal(of(events, 'lost').length, 1, `${at}`);
    assert.equal(of(events, 'lands').length, 0);
    assert.deepEqual(things(sim.baseFight), []);
    assert.equal(tower.dmg.hull, tower.dmg.hullMax);
    assert.ok(mark.ship.alive);
    assert.equal(above.left, ABOVE.shots.assault - 1);
    assert.equal(of(fly(sim, 36), 'marks').length, 1);
  }
});

test('one that lands breaks what is marked, takes an eighth of the tower, and hurts whoever is in the ring, theirs too: a tank under it is gone, one outside it is not', () => {
  const sim = over({ base: baseWith({ o1: 'flak', o2: 'fieldgun' }), invincible: false }), { above, stands: { tower } } = sim.baseFight;
  fly(sim, 91);
  const { pos, ship, at } = above.mark, tank = (off) => sim.spawnGround('vehicle', pos.x + off, pos.z, 1, { objective: false, side: 'hegemony', body: planVehicle(createRng(1), 'hegemony', 'tank') });
  const near = tank(12), far = tank(60), p = sim.player;
  const before = p.dmg.hull + p.dmg.shield;
  for (let i = 0; i < 1.2 / DT; i++) { p.flight.position.set(pos.x, pos.y + 14, pos.z + 14); sim.step(DT, controls(sim)); }
  assert.equal(ship.alive, false);
  assert.ok(sim.baseFight.broken.includes(at));
  assert.ok(Math.abs(tower.dmg.hull / tower.dmg.hullMax - 7 / 8) < 1e-9);
  assert.equal(near.alive, false);
  assert.equal(far.alive, true);
  assert.ok(p.dmg.hull + p.dmg.shield < before - 40);
});

test('eight that land fell the tower, whatever its level', () => {
  for (const base of [baseWith({ o1: 'flak' }), { ...BASE_STATES.full }]) {
    const sim = over({ base, seed: 5, size: 'assault' }), fight = sim.baseFight;
    const events = fly(sim, 400, { until: () => fight.over !== null, each: () => { noDomes(sim); } });
    assert.equal(fight.over, 'fell');
    assert.equal(of(events, 'lands').length, ABOVE.fells);
  }
});

test('a dome that is up takes it all for what is under it, and is down till it has recharged', () => {
  const sim = over({ base: BASE_STATES.full }), { above, stands: { tower } } = sim.baseFight, n = () => things(sim.baseFight).length;
  fly(sim, 127); // the second is for the generator, under its own dome
  assert.equal(above.mark.thing, 'generator');
  const hull = tower.dmg.hull, had = n(), dome = sim.domes.find((d) => above.mark.pos.distanceTo(d.center) < d.radius);
  assert.ok(dome.up);
  const events = fly(sim, 1.5);
  assert.equal(of(events, 'lands')[0].dome, true);
  assert.equal(dome.up, false);
  assert.ok(events.some((e) => e.type === 'domeBreak'));
  assert.deepEqual([tower.dmg.hull, n(), above.landed.dome], [hull, had, dome]);
  fly(sim, 12);
  assert.equal(dome.up, true);
});

test('it is out of reach: nothing of it can be hit, and nobody fires at it; the ground held to the end wins, for its shots run out', () => {
  const sim = over({ base: BASE_STATES.full }), fight = sim.baseFight, { above, stands: { tower } } = fight;
  const all = drops(8) - ABOVE_WORTH;
  const events = fly(sim, 420, { until: () => fight.over, each: () => {
    tower.dmg.hull = tower.dmg.hullMax;
    assert.ok(sim.enemies.every((e) => !e.cruiser) && !sim.waveCruiser && sim.cruisers.length === 0);
  } });
  assert.equal(fight.over, 'won');
  assert.equal(fight.landings.length, all);
  assert.ok(sim.time > 307 && above.settled);
  assert.ok(events.every((e) => e.type !== 'kill' || e.role !== 'cruiser'));
});

test('its last shot can fell the tower too: then the base has fallen, and nothing is won', () => {
  const sim = over({ base: BASE_STATES.full }), fight = sim.baseFight, { above, stands: { tower } } = fight;
  noDomes(sim);
  const events = fly(sim, 400, { until: () => fight.over, each: () => { noDomes(sim); if (above.left > 1) tower.dmg.hull = 0.1 * tower.dmg.hullMax + tower.dmg.hullMax / ABOVE.fells; } });
  assert.equal(above.settled, true);
  assert.equal(fight.over, 'fell');
  assert.equal(events.filter((e) => e.type === 'towerDown').length, 1);
  assert.equal(events.filter((e) => e.type === 'sectorClear').length, 0);
  assert.equal(fight.settle().fell, true);
});

test('left undecided it counts as two dropships more to come', () => {
  const sim = over({ base: BASES.small }), fight = sim.baseFight, { above, stands: { tower } } = fight;
  fly(sim, 330, { until: () => fight.dropsLeft() === 0 && fight.vehicles.length === 0, each: () => { tower.dmg.hull = tower.dmg.hullMax; for (const { ship } of fight.guns.guns) ship.dmg.hull = ship.dmg.hullMax; } });
  assert.equal(above.settled, false);
  const { broken } = fight.settle();
  assert.ok(breaks((forceAt(8) * ABOVE_WORTH) / drops(8), guardOf(fight.base)) >= 1);
  assert.ok(broken > fight.broken.length, `${broken}`);
  assert.equal(fight.over, null);
});

test('two of the base\'s ships keep by you, the first in line, and the rest hold the ground; in an attack without it nobody is told off', () => {
  const sim = over({ base: BASE_STATES.full }), { ships } = sim.baseFight;
  const mates = () => ships.ships.filter((w) => w.withYou);
  for (let i = 0; i < 40 / DT; i++) { sim.player.flight.position.set(0, 500, 500); for (const e of sim.enemies) if (!e.friendly) e.alive = false; sim.step(DT, controls(sim)); }
  assert.equal(mates().length, 2);
  assert.ok(mates().every((w) => w.flight.position.distanceTo(sim.player.flight.position) < 200), mates().map((w) => w.flight.position.distanceTo(sim.player.flight.position)).join());
  assert.ok(ships.ships.length > 4);
  assert.ok(ships.ships.every((w) => !w.firstFor && !w.guards)); // (over the ground nobody goes for dropships first)
  const plain = baseSim({ base: BASE_STATES.full });
  for (let i = 0; i < 30 / DT; i++) plain.step(DT, controls(plain));
  assert.ok(plain.baseFight.ships.ships.every((w) => !w.withYou));
});

test('any stock gun has the marker in time: an average pilot who turns to it from 600 off as it comes', () => {
  for (const gun of ['pulse', 'scatter', 'rail']) for (const sector of [8, 14]) for (const seed of [1, 2]) {
    const { sim, fly: hand } = pilotIn({ sector, seed, gun, level: 1, base: baseWith({ o1: 'flak' }), kind: 'both', invincible: true }), { above } = sim.baseFight;
    fly(sim, 78.2);
    const { pos } = above.mark, out = pos.clone().setY(0).normalize(), f = sim.player.flight;
    f.position.copy(pos).addScaledVector(out, 600).setY(pos.y + 120);
    f.velocity.copy(out).multiplyScalar(-60);
    f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, pos, new Vector3(0, 1, 0)));
    const events = fly(sim, above.due + 0.1, { at: null, hand });
    assert.equal(of(events, 'lost').length, 1, `${gun} at ${sector}, seed ${seed}`);
  }
});

test('it is all drawn as the view is made ready, before it comes, and hidden from the first step on', () => {
  const sim = over({ base: BASE_STATES.full }), view = createCruiserAboveView(sim, new Group(), { explosion() {} }, () => null), shown = () => view.group.children.filter((o) => o.visible).length;
  view.sync(0, 0);
  assert.equal(shown(), view.group.children.length);
  view.sync(DT, DT);
  assert.equal(shown(), 0);
  fly(sim, 90.8);
  view.sync(DT, 1);
  assert.ok(shown() >= 6, `${shown()}`); // the cruiser, its light, its marker, cone and ring, the shell with its tail
  const { object, hull } = view.cruiser, across = (Math.atan(new Box3().setFromObject(hull).getSize(new Vector3()).length() / object.position.length()) * 180) / Math.PI;
  assert.ok(across > 12 && across < 32, `it is ${across.toFixed(1)} degrees from corner to corner, its parts as they are drawn: far off, and still a shape`);
  assert.ok(hull.material.userData.u.uThick.value > 0.5, 'and more of the sky than of itself');
  view.dispose();
});

test('a siege with it brings its two shield vehicles still', () => {
  for (let seed = 1; seed <= 40; seed++) assert.equal(shieldsAmong(createRng(seed), 12, 'siege', new Set(), drops(12, 'siege') - ABOVE_WORTH).size, SIZES.siege.shields);
  for (let seed = 1; seed <= 40; seed++) assert.ok([...shieldsAmong(createRng(seed), 12, 'siege', new Set(), drops(12, 'siege') - ABOVE_WORTH)].every((n) => n < drops(12, 'siege') - ABOVE_WORTH));
});

test('a gun of the base\'s does little to a marker, and more to one you have hit', () => {
  const sim = over({ base: baseWith({ o1: 'flak' }) }), { above, guns } = sim.baseFight, gun = guns.guns[0].ship.id;
  fly(sim, 80);
  const m = above.marker, by = sim.baseFight.takes(m, gun);
  assert.ok(Math.abs(by - MARKER_FIRE * sim.difficulty.hull) < 1e-9);
  sim.baseFight.mark(m);
  assert.ok(sim.baseFight.takes(m, gun) > 2 * by);
});

test('no line of it takes another\'s place in the step both are said', () => {
  const key = (what, more = {}) => messageFor({ type: 'cruiserAbove', what, design: 'bombard', thing: 'flak', nth: 1, ...more }, {}).news.key;
  assert.equal(new Set([key('comes'), key('next')]).size, 2);
  assert.equal(new Set([key('lands', { dome: true }), key('next'), key('leaves')]).size, 3);
  assert.equal(key('next'), key('marks'));
});

test('told in the comms alone: who comes, the first mark with what to do, then the mark alone; its next by a Radar station at II', () => {
  const base = { ...BASE_STATES.full }, sim = over({ base }), { stands: { tower } } = sim.baseFight;
  const events = fly(sim, 160, { each: () => { tower.dmg.hull = tower.dmg.hullMax; } }), text = (e) => messageFor(e, sim)?.news?.text;
  assert.match(text(of(events, 'comes')[0]), /^THE BOMBARD IS OVER CAIRN/);
  const [first, second] = of(events, 'marks');
  assert.match(text(first), /^THE BOMBARD MARKS .+ · SHOOT ITS MARKER DOWN$/);
  assert.match(text(second), /^MARKED: /);
  const next = of(events, 'next');
  assert.ok(next.length >= 2 && next[1].t < second.t - 15);
  assert.match(text(next[1]), /^NEXT MARK: /);
  for (const e of of(events)) assert.deepEqual(Object.keys(messageFor(e, sim) ?? { news: 1 }), ['news']);
  const none = over({ base: baseWith({ o1: 'flak' }) });
  assert.equal(of(fly(none, 100), 'next').length, 0);
});

test('the goal line counts it, and the radar rings what is marked', () => {
  const sim = over({ base: BASE_STATES.full }), { above } = sim.baseFight;
  assert.match(phaseLabel(sim), /1 CRUISER/);
  fly(sim, 82);
  const blips = createBlips(), n = radarBlips(sim, sim.player.flight, [], blips), ringed = blips.slice(0, n).filter((b) => b.ring && b.warned);
  assert.ok(ringed.length >= 1, 'ringed');
  assert.ok(ringed.some((b) => b.shape === 'square'));
});
